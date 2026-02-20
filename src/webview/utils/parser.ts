import type { PinAssignment } from '../types';

export function parseArduinoCode(code: string): PinAssignment[] {
  // 0. Pre-process: Strip single-line and multi-line C++ comments to prevent false parsing
  const cleanCode = code.replace(/\/\/.*|\/\*[\s\S]*?\*\//g, '');

  // Temporary map to collect all variable names assigned to a specific pin
  // Key: Pin (e.g., '13' or 'A0'), Value: Array of assigned object info
  const pinMap = new Map<string, {name: string, type: 'generic' | 'servo' | 'led' | 'button'}[]>();

  // 1. Matches: int myLed = 13; or const int sensorPin = A0;
  const varRegex = /(?:const\s+)?(?:int|uint8_t|byte)\s+([a-zA-Z0-9_]+)\s*=\s*([a-zA-Z0-9]+)\s*;/g;
  
  // 2. Matches: #define RX_PIN 0
  const defineRegex = /#define\s+([a-zA-Z0-9_]+)\s+([a-zA-Z0-9]+)/g;

  // 3. Matches: Servo myServo;
  const servoObjectRegex = /Servo\s+([a-zA-Z0-9_]+)\s*;/g;
  const servoNames = new Set<string>();

  let match;

  // Extract Servo Objects first
  while ((match = servoObjectRegex.exec(cleanCode)) !== null) {
      servoNames.add(match[1]);
  }

  // 4. Matches: myServo.attach(9);
  // Iterate through all known servo names to find their attach points
  servoNames.forEach(servoName => {
      // Create a dynamic regex for each servo name: servoName.attach(pin)
      const attachRegex = new RegExp(`${servoName}\\.attach\\s*\\(\\s*([a-zA-Z0-9]+)\\s*(?:,.*)?\\)`, 'g');
      let attachMatch;
      while ((attachMatch = attachRegex.exec(cleanCode)) !== null) {
          let pin: string = attachMatch[1];
          if (/^\d+$/.test(pin)) {
              pin = parseInt(pin, 10).toString();
          }
          const existing = pinMap.get(pin) || [];
          existing.push({ name: servoName, type: 'servo' });
          pinMap.set(pin, existing);
      }
  });

  // Extract variables
  while ((match = varRegex.exec(cleanCode)) !== null) {
    const name = match[1];
    let pin: string = match[2];
    
    if (/^\d+$/.test(pin)) {
        pin = parseInt(pin, 10).toString();
    }
    
    const existing = pinMap.get(pin) || [];
    existing.push({ name, type: 'generic' });
    pinMap.set(pin, existing);
  }

  // Extract macros
  while ((match = defineRegex.exec(cleanCode)) !== null) {
    const name = match[1];
    let pin: string = match[2];
    
    if (/^\d+$/.test(pin)) {
        pin = parseInt(pin, 10).toString();
    }
    
    const existing = pinMap.get(pin) || [];
    existing.push({ name, type: 'generic' });
    pinMap.set(pin, existing);
  }

  // 5. Matches: pinMode(pin, OUTPUT) or pinMode(pin, INPUT_PULLUP)
  const pinModeRegex = /pinMode\s*\(\s*([a-zA-Z0-9_]+)\s*,\s*(OUTPUT|INPUT_PULLUP|INPUT)\s*\)/g;
  while ((match = pinModeRegex.exec(cleanCode)) !== null) {
      const pinOrVar = match[1];
      const mode = match[2];
      
      let targetComponentType: 'led' | 'button' | 'generic' = 'generic';
      if (mode === 'OUTPUT') targetComponentType = 'led';
      if (mode === 'INPUT' || mode === 'INPUT_PULLUP') targetComponentType = 'button';

      // Find the pin(s) this variable is attached to, or if it's a direct pin number
      let pinTarget = pinOrVar;
      if (/^\d+$/.test(pinTarget)) {
        pinTarget = parseInt(pinTarget, 10).toString();
      }

      // Check if pinTarget is a known variable alias in pinMap
      // (If it is, update its type. If it's a direct pin number, update the generic assignment on that pin)
      pinMap.forEach((assignments, pinKey) => {
          assignments.forEach(assignment => {
              if (assignment.name === pinOrVar || pinKey === pinTarget) {
                  // Only upgrade from generic, don't overwrite a servo
                  if (assignment.type === 'generic') {
                      assignment.type = targetComponentType;
                  }
              }
          });
      });
  }

  // 6. Matches: analogWrite(pin, value)
  const analogWriteRegex = /analogWrite\s*\(\s*([a-zA-Z0-9_]+)\s*,\s*[^)]+\)/g;
  // Standard Arduino Uno PWM pins
  const pwmPins = new Set(['3', '5', '6', '9', '10', '11']);
  const warningPins = new Set<string>();

  while ((match = analogWriteRegex.exec(cleanCode)) !== null) {
      const pinOrVar = match[1];
      
      // Determine actual pin
      let pinTarget = pinOrVar;
      if (/^\d+$/.test(pinTarget)) {
        pinTarget = parseInt(pinTarget, 10).toString();
      } else {
         // lookup in pinMap
         pinMap.forEach((assignments, pinKey) => {
             assignments.forEach(assignment => {
                 if (assignment.name === pinOrVar) {
                     pinTarget = pinKey;
                 }
             });
         });
      }

      if (!pwmPins.has(pinTarget.toString())) {
          warningPins.add(pinTarget.toString());
      }
  }

  // Convert the map back into our PinAssignment array format
  const assignments: PinAssignment[] = [];
  
  pinMap.forEach((assignmentsInfo, pinKey) => {
      const finalPin = /^\d+$/.test(pinKey) ? parseInt(pinKey, 10) : pinKey;
      
      // I2C Pins (A4/SDA, A5/SCL) are allowed to have multiple connections without hardware conflict
      const isI2CPin = pinKey.toString() === 'A4' || pinKey.toString() === 'A5' || pinKey.toString() === '18' || pinKey.toString() === '19';

      if (assignmentsInfo.length > 1 && !isI2CPin) {
          // Conflict detected on this pin!
          assignments.push({
              pin: finalPin,
              name: `CONFLICT!`, 
              hasConflict: true,
              conflictVariables: assignmentsInfo.map(a => a.name),
              hasWarning: warningPins.has(pinKey.toString()),
              warningMessage: warningPins.has(pinKey.toString()) ? 'Invalid PWM Pin' : undefined
          });
      } else {
          // Normal, safe assignment (or safely shared I2C bus)
          // If it's a shared I2C bus, combine names
          const nameToDisplay = isI2CPin && assignmentsInfo.length > 1 
              ? `I2C Bus (${assignmentsInfo.length} devices)` 
              : assignmentsInfo[0].name;

          assignments.push({
              pin: finalPin,
              name: nameToDisplay,
              hasConflict: false,
              componentType: assignmentsInfo[0].type,
              hasWarning: warningPins.has(pinKey.toString()),
              warningMessage: warningPins.has(pinKey.toString()) ? 'Invalid PWM Pin' : undefined
          });
      }
  });

  return assignments;
}
