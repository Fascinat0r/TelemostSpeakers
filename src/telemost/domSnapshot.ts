export interface DomSnapshot {
  isRecording: boolean;
  activeSpeakers: string[];
  timestamp: number;
}

export function takeDomSnapshot(document: Document): DomSnapshot {
  return { isRecording: false, activeSpeakers: [], timestamp: Date.now() };
}
