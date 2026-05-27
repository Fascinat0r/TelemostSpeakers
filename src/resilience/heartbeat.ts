export class Heartbeat {
  private intervalId: ReturnType<typeof setInterval> | null = null;

  start(_intervalMs: number, _onBeat: () => void): void {}
  stop(): void {
    if (this.intervalId !== null) {
      clearInterval(this.intervalId);
      this.intervalId = null;
    }
  }
  isRunning(): boolean { return this.intervalId !== null; }
}
