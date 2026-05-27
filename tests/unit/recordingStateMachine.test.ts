import { describe, it, expect } from 'vitest';
import { TimelineRecorder } from '../../src/timeline/TimelineRecorder';
import { createTimelineSession } from '../../src/timeline/TimelineSession';
import { sessionToExport } from '../../src/timeline/timelineSchema';
import { validateTimeline } from '../../src/timeline/validateTimeline';

const T = (offset: number) => 1_000_000 + offset;

function makeRecorder() {
  return new TimelineRecorder(createTimelineSession(42, 'https://telemost.yandex.ru/j/test'));
}

describe('Recording state machine — full flow', () => {
  it('full session: start → speakers → stop produces valid exportable timeline', () => {
    const r = makeRecorder();
    r.startRecording(T(0));
    r.onSpeakerStart('Alice', T(100));
    r.onSpeakerStop('Alice', T(500));
    r.onSpeakerStart('Bob', T(600));
    r.onSpeakerStop('Bob', T(900));
    r.stopRecording(T(1000));

    const exported = sessionToExport(r.getSession());
    const validation = validateTimeline(exported);

    expect(validation.valid).toBe(true);
    expect(exported.intervals).toHaveLength(2);
    expect(exported.intervals[0]).toEqual({ speaker: 'Alice', startMs: T(100), endMs: T(500) });
    expect(exported.intervals[1]).toEqual({ speaker: 'Bob', startMs: T(600), endMs: T(900) });
  });

  it('stopRecording closes all open intervals', () => {
    const r = makeRecorder();
    r.startRecording(T(0));
    r.onSpeakerStart('Alice', T(100));
    r.onSpeakerStart('Bob', T(200));
    r.stopRecording(T(500));

    const session = r.getSession();
    expect(session.intervals).toHaveLength(2);
    expect(session.intervals.every(iv => iv.endMs === T(500))).toBe(true);
    expect(r.getOpenIntervals()).toHaveLength(0);
  });

  it('events before recording are silently ignored (recording gate)', () => {
    const r = makeRecorder();
    r.onSpeakerStart('Alice', T(0));
    r.onSpeakerStop('Alice', T(100));
    r.startRecording(T(200));
    r.stopRecording(T(300));

    expect(r.getSession().intervals).toHaveLength(0);
  });

  it('events after stopRecording are silently ignored', () => {
    const r = makeRecorder();
    r.startRecording(T(0));
    r.stopRecording(T(100));
    r.onSpeakerStart('Alice', T(200));

    expect(r.getSession().intervals).toHaveLength(0);
  });

  it('overlapping speakers produce independent intervals', () => {
    const r = makeRecorder();
    r.startRecording(T(0));
    r.onSpeakerStart('Alice', T(100));
    r.onSpeakerStart('Bob', T(200));
    r.onSpeakerStop('Alice', T(400));
    r.onSpeakerStop('Bob', T(500));

    const intervals = r.getSession().intervals;
    expect(intervals).toHaveLength(2);
    const alice = intervals.find(iv => iv.speaker === 'Alice')!;
    const bob = intervals.find(iv => iv.speaker === 'Bob')!;
    expect(alice.startMs).toBe(T(100));
    expect(alice.endMs).toBe(T(400));
    expect(bob.startMs).toBe(T(200));
    expect(bob.endMs).toBe(T(500));
  });

  it('markPartial produces valid partial export', () => {
    const r = makeRecorder();
    r.startRecording(T(0));
    r.onSpeakerStart('Alice', T(100));
    r.markPartial('tab_closed');

    const exported = sessionToExport(r.getSession());
    expect(exported.status).toBe('partial');
    expect(exported.intervals).toHaveLength(1);
    expect(exported.intervals[0].speaker).toBe('Alice');
    expect(exported.intervals[0].endMs).not.toBeNull();
    const validation = validateTimeline(exported);
    expect(validation.valid).toBe(true);
  });
});
