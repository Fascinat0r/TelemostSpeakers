export type SpeakerEventType = 'start' | 'stop';

export interface TimelineEvent {
  speaker: string;
  type: SpeakerEventType;
  timestamp: number;
}

export interface SpeakerInterval {
  speaker: string;
  startMs: number;
  endMs: number | null;
}
