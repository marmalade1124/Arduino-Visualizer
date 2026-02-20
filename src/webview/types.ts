export interface PinAssignment {
  pin: number | string;
  name: string; // The primary or combined name to display
  hasConflict?: boolean;
  conflictVariables?: string[];
  componentType?: 'generic' | 'servo' | 'led' | 'button';
  hasWarning?: boolean;
  warningMessage?: string;
}
