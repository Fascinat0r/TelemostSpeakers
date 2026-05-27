import { getCurrentSpeakers } from './detectActiveSpeaker';

export class SpeakerWatcher {
  private observer: MutationObserver | null = null;
  private previousSpeakers: Set<string> = new Set();
  private debounceId: ReturnType<typeof setTimeout> | null = null;

  start(
    debounceMs: number,
    onStart: (name: string) => void,
    onStop: (name: string) => void
  ): void {
    if (this.observer) return;

    const snapshot = () => {
      const current = new Set(getCurrentSpeakers(document));

      // Speakers who started
      for (const name of current) {
        if (!this.previousSpeakers.has(name)) {
          onStart(name);
        }
      }
      // Speakers who stopped
      for (const name of this.previousSpeakers) {
        if (!current.has(name)) {
          onStop(name);
        }
      }
      this.previousSpeakers = current;
    };

    this.observer = new MutationObserver(() => {
      if (this.debounceId !== null) clearTimeout(this.debounceId);
      this.debounceId = setTimeout(snapshot, debounceMs);
    });

    this.observer.observe(document.body, {
      attributes: true,
      subtree: true,
      attributeFilter: ['class'],
    });

    // Initial snapshot
    snapshot();
  }

  stop(): void {
    if (this.observer) {
      this.observer.disconnect();
      this.observer = null;
    }
    if (this.debounceId !== null) {
      clearTimeout(this.debounceId);
      this.debounceId = null;
    }
    this.previousSpeakers.clear();
  }
}
