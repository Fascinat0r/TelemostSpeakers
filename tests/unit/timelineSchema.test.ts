import { describe, it, expect } from 'vitest';
import { sessionToExport } from '../../src/timeline/timelineSchema';
import { createTimelineSession } from '../../src/timeline/TimelineSession';
import { validateTimeline } from '../../src/timeline/validateTimeline';
import { exportToJson } from '../../src/timeline/exportTimelineJson';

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

describe('validateTimeline', () => {
  const validExport = {
    schemaVersion: '1.0',
    sessionId: 'session-1',
    meetingUrl: 'https://telemost.yandex.ru/j/123',
    startedAt: 1000,
    stoppedAt: 5000,
    status: 'stopped',
    intervals: [{ speaker: 'Alice', startMs: 1000, endMs: 3000 }],
    exportedAt: 5001,
  };

  it('validates a correct timeline', () => {
    const result = validateTimeline(validExport);
    expect(result.valid).toBe(true);
    expect(result.errors).toHaveLength(0);
  });

  it('validates an empty intervals array (no speakers spoke)', () => {
    const result = validateTimeline({ ...validExport, intervals: [] });
    expect(result.valid).toBe(true);
  });

  it('validates a partial timeline (status: partial, open interval endMs: null)', () => {
    const partial = {
      ...validExport,
      status: 'partial',
      stoppedAt: null,
      intervals: [{ speaker: 'Bob', startMs: 1000, endMs: null }],
    };
    const result = validateTimeline(partial);
    expect(result.valid).toBe(true);
  });

  it('rejects null input', () => {
    const result = validateTimeline(null);
    expect(result.valid).toBe(false);
    expect(result.errors.length).toBeGreaterThan(0);
  });

  it('rejects missing schemaVersion', () => {
    const { schemaVersion: _, ...noVersion } = validExport;
    const result = validateTimeline(noVersion);
    expect(result.valid).toBe(false);
    expect(result.errors.some(e => e.includes('schemaVersion'))).toBe(true);
  });

  it('rejects corrupted intervals (not an array)', () => {
    const result = validateTimeline({ ...validExport, intervals: 'corrupted' });
    expect(result.valid).toBe(false);
    expect(result.errors.some(e => e.includes('intervals'))).toBe(true);
  });

  it('rejects interval with missing startMs', () => {
    const result = validateTimeline({
      ...validExport,
      intervals: [{ speaker: 'Alice', endMs: 3000 }],
    });
    expect(result.valid).toBe(false);
    expect(result.errors.some(e => e.includes('startMs'))).toBe(true);
  });

  it('rejects interval with invalid endMs (not number and not null)', () => {
    const result = validateTimeline({
      ...validExport,
      intervals: [{ speaker: 'Alice', startMs: 1000, endMs: 'bad' }],
    });
    expect(result.valid).toBe(false);
    expect(result.errors.some(e => e.includes('endMs'))).toBe(true);
  });
});

describe('exportToJson', () => {
  it('produces valid JSON string', () => {
    const data = {
      schemaVersion: '1.0' as const,
      sessionId: 'test',
      meetingUrl: 'https://telemost.yandex.ru/j/1',
      startedAt: 1000,
      stoppedAt: 5000,
      status: 'stopped' as const,
      intervals: [],
      exportedAt: 5001,
    };
    const json = exportToJson(data);
    const parsed = JSON.parse(json);
    expect(parsed.schemaVersion).toBe('1.0');
    expect(parsed.intervals).toEqual([]);
  });
});
