import { RECORDING_ACTIVE_SELECTOR } from './selectors';

export function isOfficialRecordingActive(document: Document): boolean {
  return !!document.querySelector(RECORDING_ACTIVE_SELECTOR);
}
