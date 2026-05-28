import { TimelineSession } from './TimelineSession';
import { SpeakerInterval } from './TimelineEvent';

export class TimelineRecorder {
  private session: TimelineSession;
  /** Maps speaker name → startMs of their currently open interval */
  private openSpeakers: Map<string, number> = new Map();

  constructor(session: TimelineSession) {
    this.session = session;
  }

  startRecording(timestamp?: number): void {
    if (this.session.status !== 'idle' && this.session.status !== 'partial') {
      return;
    }
    const ts = timestamp ?? Date.now();
    this.session.status = 'recording';
    this.session.startedAt = ts;
  }

  stopRecording(timestamp?: number): void {
    if (this.session.status !== 'recording') {
      return;
    }
    const ts = timestamp ?? Date.now();
    // Close all open speaker intervals
    for (const [speaker, startMs] of this.openSpeakers) {
      this.session.intervals.push({ speaker, startMs, endMs: ts });
    }
    this.openSpeakers.clear();
    this.session.status = 'stopped';
    this.session.stoppedAt = ts;
  }

  onSpeakerStart(name: string, timestamp?: number): void {
    if (this.session.status !== 'recording') {
      return;
    }
    if (this.openSpeakers.has(name)) {
      // Idempotent — speaker already active, preserve original startMs
      return;
    }
    const ts = timestamp ?? Date.now();
    this.openSpeakers.set(name, ts);
  }

  onSpeakerStop(name: string, timestamp?: number): void {
    if (this.session.status !== 'recording') {
      return;
    }
    if (!this.openSpeakers.has(name)) {
      // Unknown speaker — no-op, no error
      return;
    }
    const ts = timestamp ?? Date.now();
    const startMs = this.openSpeakers.get(name)!;
    this.openSpeakers.delete(name);
    this.session.intervals.push({ speaker: name, startMs, endMs: ts });
  }

  getOpenIntervals(): SpeakerInterval[] {
    const result: SpeakerInterval[] = [];
    for (const [speaker, startMs] of this.openSpeakers) {
      result.push({ speaker, startMs, endMs: null });
    }
    return result;
  }

  getSession(): TimelineSession {
    return this.session;
  }

  // Swaps in a fresh session so the recorder is ready for a new recording
  // after a previous one has already stopped.
  resetSession(newSession: TimelineSession): void {
    this.session = newSession;
    this.openSpeakers.clear();
  }

  markPartial(reason: 'tab_closed' | 'page_unloaded' | 'recording_state_lost' | 'manual_export'): void {
    void reason; // stored for potential future use / logging
    const ts = Date.now();
    // Close all open speaker intervals
    for (const [speaker, startMs] of this.openSpeakers) {
      this.session.intervals.push({ speaker, startMs, endMs: ts });
    }
    this.openSpeakers.clear();
    this.session.status = 'partial';
    this.session.stoppedAt = ts;
  }
}
