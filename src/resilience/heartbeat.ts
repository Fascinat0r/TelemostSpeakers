export class Heartbeat {
  private intervalId: ReturnType<typeof setInterval> | null = null;

  start(intervalMs: number, onBeat: () => void): void {
    if (this.intervalId !== null) return;
    this.intervalId = setInterval(onBeat, intervalMs);
  }

  stop(): void {
    if (this.intervalId !== null) {
      clearInterval(this.intervalId);
      this.intervalId = null;
    }
  }

  isRunning(): boolean { return this.intervalId !== null; }
}
