export interface DiagnosticSnapshot {
  timestamp: number;
  activeSessions: number;
  lastError: string | null;
  domHealthy: boolean;
}

export function takeDiagnosticSnapshot(): DiagnosticSnapshot {
  return { timestamp: Date.now(), activeSessions: 0, lastError: null, domHealthy: true };
}
