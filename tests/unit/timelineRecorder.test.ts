import { describe, it, expect, beforeEach } from 'vitest';
import { TimelineRecorder } from '../../src/timeline/TimelineRecorder';
import { createTimelineSession } from '../../src/timeline/TimelineSession';

const T0 = 1_000_000; // base timestamp for determinism

describe('TimelineRecorder', () => {
  let recorder: TimelineRecorder;

  beforeEach(() => {
    recorder = new TimelineRecorder(createTimelineSession(1, 'https://telemost.yandex.ru/j/test'));
  });

  // ─── Recording lifecycle ──────────────────────────────────────────────────

  it('startRecording transitions status idle → recording', () => {
    recorder.startRecording(T0);
    expect(recorder.getSession().status).toBe('recording');
  });

  it('startRecording sets startedAt to provided timestamp', () => {
    recorder.startRecording(T0 + 500);
    expect(recorder.getSession().startedAt).toBe(T0 + 500);
  });

  it('startRecording is a no-op when already recording', () => {
    recorder.startRecording(T0);
    recorder.startRecording(T0 + 1000); // second call should be ignored
    expect(recorder.getSession().status).toBe('recording');
    expect(recorder.getSession().startedAt).toBe(T0); // original timestamp preserved
  });

  it('stopRecording transitions recording → stopped', () => {
    recorder.startRecording(T0);
    recorder.stopRecording(T0 + 5000);
    expect(recorder.getSession().status).toBe('stopped');
  });

  it('stopRecording sets stoppedAt to provided timestamp', () => {
    recorder.startRecording(T0);
    recorder.stopRecording(T0 + 5000);
    expect(recorder.getSession().stoppedAt).toBe(T0 + 5000);
  });

  it('stopRecording is a no-op when not recording (idle)', () => {
    recorder.stopRecording(T0);
    expect(recorder.getSession().status).toBe('idle');
    expect(recorder.getSession().stoppedAt).toBeNull();
  });

  it('stopRecording is a no-op when not recording (stopped)', () => {
    recorder.startRecording(T0);
    recorder.stopRecording(T0 + 1000);
    recorder.stopRecording(T0 + 2000); // second stop — no-op
    expect(recorder.getSession().stoppedAt).toBe(T0 + 1000); // unchanged
  });

  // ─── Recording gate ───────────────────────────────────────────────────────

  it('onSpeakerStart before recording → no interval created, session unchanged', () => {
    recorder.onSpeakerStart('Alice', T0);
    expect(recorder.getOpenIntervals()).toHaveLength(0);
    expect(recorder.getSession().intervals).toHaveLength(0);
  });

  it('onSpeakerStop before recording → no-op, no error', () => {
    expect(() => recorder.onSpeakerStop('Alice', T0)).not.toThrow();
    expect(recorder.getSession().intervals).toHaveLength(0);
  });

  it('onSpeakerStart after stopRecording → no interval created', () => {
    recorder.startRecording(T0);
    recorder.stopRecording(T0 + 1000);
    recorder.onSpeakerStart('Alice', T0 + 2000);
    expect(recorder.getOpenIntervals()).toHaveLength(0);
    expect(recorder.getSession().intervals).toHaveLength(0);
  });

  // ─── Speaker tracking ─────────────────────────────────────────────────────

  it('onSpeakerStart creates open interval (endMs: null) visible via getOpenIntervals()', () => {
    recorder.startRecording(T0);
    recorder.onSpeakerStart('Alice', T0 + 100);
    const open = recorder.getOpenIntervals();
    expect(open).toHaveLength(1);
    expect(open[0]).toEqual({ speaker: 'Alice', startMs: T0 + 100, endMs: null });
  });

  it('onSpeakerStop closes interval → pushed to session.intervals with correct startMs/endMs', () => {
    recorder.startRecording(T0);
    recorder.onSpeakerStart('Alice', T0 + 100);
    recorder.onSpeakerStop('Alice', T0 + 500);
    expect(recorder.getOpenIntervals()).toHaveLength(0);
    const intervals = recorder.getSession().intervals;
    expect(intervals).toHaveLength(1);
    expect(intervals[0]).toEqual({ speaker: 'Alice', startMs: T0 + 100, endMs: T0 + 500 });
  });

  it('onSpeakerStop for unknown speaker → no-op, no error, no interval created', () => {
    recorder.startRecording(T0);
    expect(() => recorder.onSpeakerStop('Unknown', T0 + 100)).not.toThrow();
    expect(recorder.getSession().intervals).toHaveLength(0);
  });

  it('onSpeakerStart same speaker twice → idempotent (no duplicate interval, original startMs preserved)', () => {
    recorder.startRecording(T0);
    recorder.onSpeakerStart('Alice', T0 + 100);
    recorder.onSpeakerStart('Alice', T0 + 200); // second call — should be ignored
    const open = recorder.getOpenIntervals();
    expect(open).toHaveLength(1);
    expect(open[0].startMs).toBe(T0 + 100); // original startMs preserved
  });

  // ─── Multiple speakers (simultaneous speech) ──────────────────────────────

  it('two speakers active at same time → two open intervals', () => {
    recorder.startRecording(T0);
    recorder.onSpeakerStart('Alice', T0 + 100);
    recorder.onSpeakerStart('Bob', T0 + 150);
    const open = recorder.getOpenIntervals();
    expect(open).toHaveLength(2);
    const speakers = open.map((i) => i.speaker).sort();
    expect(speakers).toEqual(['Alice', 'Bob']);
  });

  it('stopping one speaker does not affect the other', () => {
    recorder.startRecording(T0);
    recorder.onSpeakerStart('Alice', T0 + 100);
    recorder.onSpeakerStart('Bob', T0 + 150);
    recorder.onSpeakerStop('Alice', T0 + 300);
    const open = recorder.getOpenIntervals();
    expect(open).toHaveLength(1);
    expect(open[0].speaker).toBe('Bob');
    expect(open[0].endMs).toBeNull();
  });

  it('stopRecording closes all remaining open intervals', () => {
    recorder.startRecording(T0);
    recorder.onSpeakerStart('Alice', T0 + 100);
    recorder.onSpeakerStart('Bob', T0 + 150);
    recorder.stopRecording(T0 + 1000);
    expect(recorder.getOpenIntervals()).toHaveLength(0);
    const intervals = recorder.getSession().intervals;
    expect(intervals).toHaveLength(2);
    for (const interval of intervals) {
      expect(interval.endMs).toBe(T0 + 1000);
    }
  });

  // ─── Short intervals ──────────────────────────────────────────────────────

  it('interval with startMs == endMs is valid (zero-length, still recorded)', () => {
    recorder.startRecording(T0);
    recorder.onSpeakerStart('Alice', T0 + 500);
    recorder.onSpeakerStop('Alice', T0 + 500); // same timestamp
    const intervals = recorder.getSession().intervals;
    expect(intervals).toHaveLength(1);
    expect(intervals[0].startMs).toBe(T0 + 500);
    expect(intervals[0].endMs).toBe(T0 + 500);
  });

  // ─── markPartial ──────────────────────────────────────────────────────────

  it('markPartial closes open intervals with non-null endMs', () => {
    recorder.startRecording(T0);
    recorder.onSpeakerStart('Alice', T0 + 100);
    recorder.markPartial('tab_closed');
    expect(recorder.getOpenIntervals()).toHaveLength(0);
    const intervals = recorder.getSession().intervals;
    expect(intervals).toHaveLength(1);
    expect(intervals[0].endMs).not.toBeNull();
  });

  it('markPartial sets status to partial', () => {
    recorder.startRecording(T0);
    recorder.markPartial('page_unloaded');
    expect(recorder.getSession().status).toBe('partial');
  });

  it('markPartial sets stoppedAt', () => {
    recorder.startRecording(T0);
    recorder.markPartial('recording_state_lost');
    expect(recorder.getSession().stoppedAt).not.toBeNull();
  });

  // ─── startRecording from partial status ───────────────────────────────────

  it('startRecording transitions partial → recording', () => {
    recorder.startRecording(T0);
    recorder.markPartial('manual_export');
    expect(recorder.getSession().status).toBe('partial');
    recorder.startRecording(T0 + 10000);
    expect(recorder.getSession().status).toBe('recording');
  });
});
