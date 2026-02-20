import React from 'react';
import type { PinAssignment } from '../types';
import { getStringColor } from '../utils/colors';

interface ArduinoBoardProps {
  activePins: PinAssignment[];
}

// Map logical pins to SVG coordinates (x, y) 
// Added label anchoring sides ('top' or 'bottom') to know which way the wire should route
const PIN_MAP: Record<string | number, { x: number, y: number, label: string, side: 'top' | 'bottom' }> = {
  // Digital Pins (Top header, right to left)
  0: { x: 440, y: 35, label: 'D0/RX', side: 'top' },
  1: { x: 425, y: 35, label: 'D1/TX', side: 'top' },
  2: { x: 410, y: 35, label: 'D2',    side: 'top' },
  3: { x: 395, y: 35, label: 'D3~',   side: 'top' },
  4: { x: 380, y: 35, label: 'D4',    side: 'top' },
  5: { x: 365, y: 35, label: 'D5~',   side: 'top' },
  6: { x: 350, y: 35, label: 'D6~',   side: 'top' },
  7: { x: 335, y: 35, label: 'D7',    side: 'top' },
  
  // Gap
  8:  { x: 305, y: 35, label: 'D8',    side: 'top' },
  9:  { x: 290, y: 35, label: 'D9~',   side: 'top' },
  10: { x: 275, y: 35, label: 'D10~',  side: 'top' },
  11: { x: 260, y: 35, label: 'D11~',  side: 'top' },
  12: { x: 245, y: 35, label: 'D12',   side: 'top' },
  13: { x: 230, y: 35, label: 'D13',   side: 'top' },
  
  // Analog Pins (Bottom header, right to left)
  'A0': { x: 360, y: 265, label: 'A0', side: 'bottom' },
  'A1': { x: 375, y: 265, label: 'A1', side: 'bottom' },
  'A2': { x: 390, y: 265, label: 'A2', side: 'bottom' },
  'A3': { x: 405, y: 265, label: 'A3', side: 'bottom' },
  'A4': { x: 420, y: 265, label: 'A4', side: 'bottom' },
  'A5': { x: 435, y: 265, label: 'A5', side: 'bottom' },
  
  // Power Pins (Bottom header, left side)
  '5V':  { x: 305, y: 265, label: '5V', side: 'bottom' },
  'GND': { x: 275, y: 265, label: 'GND', side: 'bottom' } // There are multiple GNDs, we pick one for visualization
};

export default function ArduinoBoard({ activePins }: ArduinoBoardProps) {
  
  // Calculate dynamic layout offsets for physical components to prevent SVG visual collision
  const layoutTargetY: Record<string, number> = {};
  const START_Y = 50;
  const SPACING_Y = 120; // 120 pixels of vertical space per component
  
  const physicalComponents = activePins.filter(p => !p.hasConflict && ['servo', 'led', 'button'].includes(p.componentType || ''));
  physicalComponents.forEach((comp, index) => {
      layoutTargetY[comp.pin.toString()] = START_Y + (index * SPACING_Y);
  });

  // Calculate a smooth bezier curve for the wire
  // To avoid wires overlapping directly, we stagger their vertical position slightly based on their X coordinate
  const generateWirePath = (
    startX: number, 
    startY: number, 
    side: 'top' | 'bottom', 
    color: string, 
    targetX?: number, 
    targetY?: number
  ) => {
    
    // Y-direction logic
    const wireLengthY = side === 'top' ? -80 : 80;
    const endY = startY + wireLengthY;
    
    // We'll fan them all out to the right side off the board to look like breadboard cables
    // The further left the pin, the further "up/down" it gets pushed to avoid collisions
    const staggerOffset = Math.abs(250 - startX) * 0.3; 
    const finalY = targetY !== undefined ? targetY : (side === 'top' ? endY - staggerOffset : endY + staggerOffset);
    
    // X-direction logic
    const endX = targetX !== undefined ? targetX : 550; // Pin label target position X (off the board)
    
    // SVG Cubic Bezier Curve: M startX startY C cp1X cp1Y, cp2X cp2Y, endX endY
    // Control point 1 goes straight up/down from the pin
    // Control point 2 curves towards the label target
    const cp1Y = startY + (wireLengthY * 0.8);
    const cp2X = endX - 100;
    const cp2Y = finalY;

    const path = `M ${startX} ${startY} C ${startX} ${cp1Y}, ${cp2X} ${cp2Y}, ${endX} ${finalY}`;
    
    return { path, finalX: endX, finalY };
  }

  const renderPins = () => {
    return Object.entries(PIN_MAP).map(([pinKey, coords]) => {
      // Check if this pin is currently assigned in the code
      const assigned = activePins.find(p => p.pin.toString() === pinKey.toString());
      const isActive = !!assigned;
      const hasConflict = assigned?.hasConflict;
      
      // Turn the wire bright red if there's a hardware conflict, or orange for a warning
      let wireColor = 'transparent';
      if (isActive) {
          if (hasConflict) {
              wireColor = '#ef4444'; // Red
          } else if (assigned?.hasWarning) {
              wireColor = '#f97316'; // Orange
          } else {
              wireColor = getStringColor(assigned.name);
          }
      }
      
      let wireObj = null;
      if(isActive) {
         wireObj = generateWirePath(coords.x, coords.y, coords.side, wireColor, undefined, layoutTargetY[pinKey]);
      }
      // Special logic for power/ground routing (fan-out)
      // Only draw power wires if this pin is attached to a powered component
      let powerWires: any = null;
      if (isActive && !hasConflict && wireObj && ['servo', 'led', 'button'].includes(assigned?.componentType || '')) {
          powerWires = {};
          
          // Servo and standard sensors get 5V
          if (assigned!.componentType === 'servo') {
              const fiveVCoords = PIN_MAP['5V'];
              const fiveVWire = generateWirePath(fiveVCoords.x, fiveVCoords.y, fiveVCoords.side, '#ef4444', wireObj.finalX, wireObj.finalY + 8);
              powerWires.vcc = fiveVWire;
          }

          // Servo, LED, and Button get GND
          const gndCoords = PIN_MAP['GND'];
          const gndOffset = assigned!.componentType === 'servo' ? 16 : 8;
          const gndWire = generateWirePath(gndCoords.x, gndCoords.y, gndCoords.side, '#1f2937', wireObj.finalX, wireObj.finalY + gndOffset);
          powerWires.gnd = gndWire;
      }

       return (
        <g key={pinKey}>
          {/* Glowing Power/GND Wire Paths (if applicable) */}
          {powerWires && assigned && (
              <g className="animate-in fade-in ease-out duration-700 delay-200">
                  {/* 5V Wire */}
                  {powerWires.vcc && (
                    <g>
                      <path d={powerWires.vcc.path} fill="none" stroke="rgba(0,0,0,0.5)" strokeWidth="5" strokeLinecap="round" transform="translate(0, 3)"/>
                      <path id={`vcc-path-${pinKey}`} d={powerWires.vcc.path} fill="none" stroke="#ef4444" strokeWidth="3.5" strokeLinecap="round"/>
                      {/* 5V connection point and tiny label */}
                      <circle cx={powerWires.vcc.finalX} cy={powerWires.vcc.finalY} r="2" fill="#ef4444" />
                      <text x={powerWires.vcc.finalX - 5} y={powerWires.vcc.finalY + 3} fill="#fca5a5" fontSize="8" fontWeight="bold" fontFamily="monospace" textAnchor="end">
                        5V
                      </text>
                    </g>
                  )}
                  
                  {/* GND Wire */}
                  {powerWires.gnd && (
                    <g>
                      <path d={powerWires.gnd.path} fill="none" stroke="rgba(0,0,0,0.5)" strokeWidth="5" strokeLinecap="round" transform="translate(0, 3)"/>
                      <path id={`gnd-path-${pinKey}`} d={powerWires.gnd.path} fill="none" stroke="#1f2937" strokeWidth="3.5" strokeLinecap="round"/>
                      {/* GND connection point and tiny label */}
                      <circle cx={powerWires.gnd.finalX} cy={powerWires.gnd.finalY} r="2" fill="#1f2937" />
                      <text x={powerWires.gnd.finalX - 5} y={powerWires.gnd.finalY + 3} fill="#9ca3af" fontSize="8" fontWeight="bold" fontFamily="monospace" textAnchor="end">
                        GND
                      </text>
                    </g>
                  )}
              </g>
          )}

          {/* Glowing Signal Wire Path connecting to variable */}
          {isActive && wireObj && pinKey !== '5V' && pinKey !== 'GND' && (
             <g className={`animate-in fade-in ease-out duration-700 ${hasConflict ? 'animate-pulse' : ''}`}>
               {/* 3D Wire Shadow */}
               <path 
                  d={wireObj.path} 
                  fill="none" 
                  stroke="rgba(0,0,0,0.5)" 
                  strokeWidth="5" 
                  strokeLinecap="round"
                  transform="translate(0, 3)"
               />
               {/* Actual Wire */}
               <path 
                  d={wireObj.path} 
                  fill="none" 
                  stroke={wireColor} 
                  strokeWidth={hasConflict ? "4.5" : "3.5"} 
                  strokeLinecap="round"
               />
             </g>
          )}

          {/* The physical pin hole on the header housing */}
          <rect 
            x={coords.x - 5} 
            y={coords.y - 5} 
            width={10} 
            height={10} 
            fill={isActive ? (pinKey === '5V' ? '#ef4444' : pinKey === 'GND' ? '#1f2937' : wireColor) : "#1f2937"} 
            stroke={isActive ? "#fff" : "#4b5563"}
            strokeWidth="1"
            rx="1"
            className={`transition-colors duration-300 relative z-10 ${hasConflict ? 'animate-ping' : ''}`}
          />
          
          {/* Silkscreen pin identifier text on the board */}
           <text 
            x={coords.x} 
            y={coords.y + (coords.side === 'top' ? 20 : -15)} 
            fill="white" 
            fontSize="8" 
            fontFamily="monospace"
            textAnchor="middle"
            className="opacity-70"
          >
            {coords.label}
          </text>

          {/* Variable Label or Component rendering at end of signal wire */}
          {isActive && wireObj && assigned && pinKey !== '5V' && pinKey !== 'GND' && (
            <g className="animate-in fade-in slide-in-from-left duration-500 delay-100" transform={`translate(${wireObj.finalX}, ${wireObj.finalY})`}>
                
                {/* Connector point to wire */}
                <circle cx="0" cy="0" r="3" fill="#fff" stroke={wireColor} strokeWidth="2" />
                
                {assigned.componentType === 'led' && !hasConflict ? (
                  // Render a stylized 5mm LED
                  <g transform="translate(15, -15)">
                     {/* LED bulb */}
                     <path d="M 0 10 Q 5 -5 10 10 Z" fill={wireColor} className="opacity-80" />
                     <rect x="0" y="10" width="10" height="4" fill={wireColor} rx="1" />
                     {/* Base rim */}
                     <rect x="-1" y="14" width="12" height="2" fill={wireColor} rx="1" />
                     {/* Legs */}
                     <line x1="3" y1="16" x2="3" y2="25" stroke="#9ca3af" strokeWidth="1.5" />
                     <line x1="7" y1="16" x2="7" y2="30" stroke="#9ca3af" strokeWidth="1.5" />
                     {/* Highlight */}
                     <circle cx="3" cy="5" r="1.5" fill="#fff" className="opacity-60" />
                     
                     {/* Variable Name underneath */}
                     <text x="5" y="45" fill="#cbd5e1" fontSize="10" fontWeight="bold" fontFamily="monospace" textAnchor="middle">
                        {assigned.name}
                     </text>
                  </g>
                ) : assigned.componentType === 'button' && !hasConflict ? (
                  // Render a stylized Pushbutton
                  <g transform="translate(10, -10)">
                     {/* Metal legs */}
                     <line x1="2" y1="15" x2="2" y2="25" stroke="#9ca3af" strokeWidth="1.5" />
                     <line x1="18" y1="15" x2="18" y2="25" stroke="#9ca3af" strokeWidth="1.5" />
                     {/* Plastic housing */}
                     <rect x="0" y="0" width="20" height="15" fill="#334155" rx="2" />
                     <rect x="1" y="1" width="18" height="13" fill="#1e293b" rx="1" />
                     {/* The movable button itself */}
                     <circle cx="10" cy="7.5" r="5" fill="#ef4444" />
                     <circle cx="9" cy="6.5" r="2" fill="#fca5a5" className="opacity-50" />
                     
                     {/* Variable Name underneath */}
                      <text x="10" y="40" fill="#cbd5e1" fontSize="10" fontWeight="bold" fontFamily="monospace" textAnchor="middle">
                        {assigned.name}
                     </text>
                  </g>
                ) : assigned.componentType === 'servo' && !hasConflict ? (
                  // Render a stylized 2D SG90 Servo
                  <g transform="translate(15, -20)">
                    {/* Mounting brackets */}
                    <rect x="-5" y="15" width="50" height="8" fill="#1e3a8a" rx="1" />
                    <circle cx="-1" cy="19" r="2" fill="#0f172a" />
                    <circle cx="41" cy="19" r="2" fill="#0f172a" />
                    
                    {/* Main chassis (translucent blue) */}
                    <rect x="5" y="5" width="30" height="30" fill="#2563eb" rx="2" className="opacity-90" />
                    
                    {/* Top casing */}
                    <rect x="5" y="-5" width="30" height="10" fill="#1d4ed8" rx="2" />
                    
                    {/* Shaft housing */}
                    <circle cx="15" cy="-5" r="8" fill="#1e3a8a" />
                    <circle cx="15" cy="-5" r="4" fill="#64748b" />
                    
                    {/* Servo arm/horn */}
                    <rect x="2" y="-7" width="26" height="4" fill="#f8fafc" rx="2" />
                    <circle cx="4" cy="-5" r="1.5" fill="#cbd5e1" />
                    <circle cx="26" cy="-5" r="1.5" fill="#cbd5e1" />
                    
                    {/* Wire input stub */}
                    <rect x="15" y="35" width="10" height="4" fill="#020617" />
                    
                    {/* Variable Name underneath servo */}
                     <text 
                        x="20" 
                        y="50" 
                        fill="#cbd5e1" 
                        fontSize="10" 
                        fontWeight="bold"
                        fontFamily="monospace"
                        textAnchor="middle"
                      >
                        {assigned.name}
                      </text>
                  </g>
                ) : (
                  // Standard Tag for normal variables or conflicts
                  <g>
                    {/* Tag Box */}
                    <rect 
                      x="8" 
                      y="-12" 
                      width={assigned.name.length * 8 + 24} 
                      height="24" 
                      fill={wireColor} 
                      rx="6" 
                      filter="drop-shadow(0px 4px 6px rgba(0,0,0,0.4))"
                    />
                    
                    {/* Text inside tag */}
                    <text 
                      x={assigned.name.length * 4 + 20} 
                      y="4" 
                      fill={hasConflict || assigned.hasWarning ? "#fff" : "#0f172a"} 
                      fontSize="12" 
                      fontWeight="bold"
                      fontFamily="monospace"
                      textAnchor="middle"
                    >
                      {assigned.hasWarning ? `${assigned.name} ⚠️` : assigned.name}
                    </text>
                  </g>
                )}
            </g>
          )}
        </g>
      );
    });
  };

  return (
    <div className="w-full relative shadow-2xl rounded-xl bg-slate-900 overflow-visible p-8">
      {/* We use a much wider viewBox so the wires can extend freely off the actual board shape */}
      {/* The board sits on the left side (0 to 500), wires extend to the right (up to 800) */}
      <svg viewBox="-50 -100 800 500" className="w-full h-auto drop-shadow-2xl overflow-visible">
        
        {/* Shadow under the board */}
        <path 
           d="M 23,23 L 483,23 L 483,283 L 153,283 L 143,298 L 23,298 Z" 
           fill="rgba(0,0,0,0.3)" 
           filter="blur(8px)"
        />

        {/* Arduino Board Base PCB */}
        <path 
           d="M 20,20 L 480,20 L 480,280 L 150,280 L 140,295 L 20,295 Z" 
           fill="#006468" 
           stroke="#004d50" 
           strokeWidth="2" 
        />
        
        {/* USB Port */}
        <rect x="5" y="40" width="30" height="40" fill="#cbd5e1" rx="2" stroke="#94a3b8" />
        
        {/* Power Jack */}
        <rect x="5" y="220" width="35" height="40" fill="#1e293b" rx="2" />
        
        {/* Microcontroller Chip (ATmega328P) */}
        <rect x="250" y="150" width="120" height="40" fill="#0f172a" rx="2" />
        <text x="310" y="175" fill="#475569" fontSize="10" fontFamily="monospace" textAnchor="middle">ATMEGA328P</text>
        
        {/* Top Header Plastic Housing */}
        <rect x="220" y="25" width="235" height="20" fill="#0f172a" rx="1" />
        
        {/* Bottom Header Plastic Housing */}
        <rect x="350" y="255" width="95" height="20" fill="#0f172a" rx="1" />

        {/* UNO Logo */}
        <text x="140" y="150" fill="white" fontSize="30" fontWeight="bold" fontFamily="sans-serif" className="opacity-80">
          UNO
        </text>

        {/* Call the function that generates all pins + their attached wires */}
        {renderPins()}
      </svg>
    </div>
  );
}
