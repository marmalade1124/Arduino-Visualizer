// Hashes a string and generates a random but consistent pleasing HSL color

export function getStringColor(str: string): string {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    hash = str.charCodeAt(i) + ((hash << 5) - hash);
  }
  
  // HSL: 
  // Hue is 0-360 mapped from hash
  // Saturation strictly high (60-90%) for vibrancy
  // Lightness moderate-high (50-70%) for visibility against dark backgrounds
  
  const h = Math.abs(hash) % 360;
  const s = 65 + (Math.abs(hash) % 25); 
  const l = 55 + (Math.abs(hash) % 15);
  
  return `hsl(${h}, ${s}%, ${l}%)`;
}
