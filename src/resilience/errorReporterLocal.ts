export type ErrorCategory = 'dom_detection' | 'storage' | 'export' | 'recovery' | 'unknown';

export function reportError(category: ErrorCategory, message: string, _details?: unknown): void {
  console.error(`[TelemostSpeakers:${category}]`, message);
}
