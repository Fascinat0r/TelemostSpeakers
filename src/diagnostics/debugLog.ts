const DEBUG = process.env.NODE_ENV === 'development';

export function debugLog(module: string, message: string, data?: unknown): void {
  if (!DEBUG) return;
  console.log(`[TelemostSpeakers:${module}]`, message, data ?? '');
}
