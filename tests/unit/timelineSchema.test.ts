import { describe, it, expect } from 'vitest';
import { sessionToExport } from '../../src/timeline/timelineSchema';
import { createTimelineSession } from '../../src/timeline/TimelineSession';

describe('sessionToExport', () => {
  it('converts a session to export format', () => {
    const session = createTimelineSession(1, 'https://telemost.yandex.ru/j/123');
    const exported = sessionToExport(session);

    expect(exported.schemaVersion).toBe('1.0');
    expect(exported.sessionId).toBe(session.sessionId);
    expect(exported.meetingUrl).toBe(session.meetingUrl);
    expect(exported.status).toBe('idle');
    expect(exported.intervals).toEqual([]);
    expect(typeof exported.exportedAt).toBe('number');
  });

  it('includes all interval fields', () => {
    const session = createTimelineSession(2, 'https://telemost.yandex.ru/j/456');
    session.intervals = [{ speaker: 'Alice', startMs: 1000, endMs: 5000 }];
    const exported = sessionToExport(session);

    expect(exported.intervals).toHaveLength(1);
    expect(exported.intervals[0].speaker).toBe('Alice');
    expect(exported.intervals[0].startMs).toBe(1000);
    expect(exported.intervals[0].endMs).toBe(5000);
  });
});
