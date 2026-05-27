export type MessageType =
  | 'RECORDING_STARTED'
  | 'RECORDING_STOPPED'
  | 'SPEAKER_CHANGED'
  | 'SESSION_STATUS'
  | 'GET_STATUS';

export interface RuntimeMessage {
  type: MessageType;
  tabId?: number;
  payload?: unknown;
}

export function sendMessage(message: RuntimeMessage): Promise<unknown> {
  return Promise.resolve(null); // stub
}
