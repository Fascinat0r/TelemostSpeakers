import { RECORDING_ACTIVE_SELECTOR } from './selectors';

export type RecordingState = 'active' | 'inactive';

export class RecordingWatcher {
  private lastState: RecordingState = 'inactive';
  private intervalId: ReturnType<typeof setInterval> | null = null;

  start(
    intervalMs: number,
    onChange: (state: RecordingState) => void
  ): void {
    if (this.intervalId !== null) return;
    this.intervalId = setInterval(() => {
      const current = document.querySelector(RECORDING_ACTIVE_SELECTOR)
        ? 'active'
        : 'inactive';
      if (current !== this.lastState) {
        this.lastState = current;
        onChange(current);
      }
    }, intervalMs);
  }

  stop(): void {
    if (this.intervalId !== null) {
      clearInterval(this.intervalId);
      this.intervalId = null;
    }
  }

  getCurrentState(): RecordingState {
    return document.querySelector(RECORDING_ACTIVE_SELECTOR) ? 'active' : 'inactive';
  }
}
