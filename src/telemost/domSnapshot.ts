import { isOfficialRecordingActive } from './detectOfficialRecording';
import { getCurrentSpeakers } from './detectActiveSpeaker';

export interface DomSnapshot {
  isRecording: boolean;
  activeSpeakers: string[];
  timestamp: number;
}

export function takeDomSnapshot(document: Document): DomSnapshot {
  return {
    isRecording: isOfficialRecordingActive(document),
    activeSpeakers: getCurrentSpeakers(document),
    timestamp: Date.now(),
  };
}
