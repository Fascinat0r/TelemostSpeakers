export type SessionStatus = 'idle' | 'recording' | 'stopped' | 'partial';

export interface TimelineSession {
  sessionId: string;
  tabId: number;
  meetingUrl: string;
  startedAt: number | null;
  stoppedAt: number | null;
  status: SessionStatus;
  intervals: import('./TimelineEvent').SpeakerInterval[];
}

export function createTimelineSession(tabId: number, meetingUrl: string): TimelineSession {
  return {
    sessionId: `${tabId}-${Date.now()}`,
    tabId,
    meetingUrl,
    startedAt: null,
    stoppedAt: null,
    status: 'idle',
    intervals: [],
  };
}
