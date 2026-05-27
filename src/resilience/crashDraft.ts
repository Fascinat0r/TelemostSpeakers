import { TimelineSession } from '../timeline/TimelineSession';

export function saveCrashDraft(_session: TimelineSession): void {}
export function loadCrashDraft(_sessionId: string): TimelineSession | null { return null; }
export function clearCrashDraft(_sessionId: string): void {}
