import { TimelineSession } from './TimelineSession';
import { SpeakerInterval } from './TimelineEvent';

export class TimelineRecorder {
  private session: TimelineSession;

  constructor(session: TimelineSession) {
    this.session = session;
  }

  startRecording(): void {}
  stopRecording(): void {}
  onSpeakerStart(name: string): void {}
  onSpeakerStop(name: string): void {}
  getOpenIntervals(): SpeakerInterval[] { return []; }
  getSession(): TimelineSession { return this.session; }
}
