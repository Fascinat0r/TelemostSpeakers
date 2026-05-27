import { TimelineSession, SessionStatus } from './TimelineSession';

export interface TimelineExport {
  schemaVersion: '1.0';
  sessionId: string;
  meetingUrl: string;
  startedAt: number | null;
  stoppedAt: number | null;
  status: SessionStatus;
  intervals: Array<{ speaker: string; startMs: number; endMs: number | null }>;
  exportedAt: number;
}

export function sessionToExport(session: TimelineSession): TimelineExport {
  return {
    schemaVersion: '1.0',
    sessionId: session.sessionId,
    meetingUrl: session.meetingUrl,
    startedAt: session.startedAt,
    stoppedAt: session.stoppedAt,
    status: session.status,
    intervals: session.intervals,
    exportedAt: Date.now(),
  };
}
