export type MessageType =
  | 'TAB_ID_REQUEST'
  | 'RECORDING_STARTED'
  | 'RECORDING_STOPPED'
  | 'SESSION_HEARTBEAT'
  | 'GET_ALL_SESSIONS';

export interface SessionHeartbeatPayload {
  sessionId: string;
  meetingUrl: string;
  isRecording: boolean;
  eventsCount: number;
  startedAt: number | null;
}

export interface ActiveTabSession {
  tabId: number;
  meetingUrl: string;
  sessionId: string;
  isRecording: boolean;
  eventsCount: number;
  startedAt: number | null;
  lastHeartbeatAt: number;
}

export interface AllSessionsResponse {
  sessions: ActiveTabSession[];
}

export interface RuntimeMessage {
  type: MessageType;
  payload?: unknown;
}

export function sendToBackground<T = unknown>(message: RuntimeMessage): Promise<T> {
  return browser.runtime.sendMessage(message) as Promise<T>;
}
