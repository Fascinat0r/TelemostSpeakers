export interface TabSession {
  tabId: number;
  meetingUrl: string;
  sessionId: string;
  startedAt: number;
  isRecording: boolean;
}

export function createTabSession(tabId: number, meetingUrl: string): TabSession {
  return {
    tabId,
    meetingUrl,
    sessionId: `${tabId}-${Date.now()}`,
    startedAt: Date.now(),
    isRecording: false,
  };
}
