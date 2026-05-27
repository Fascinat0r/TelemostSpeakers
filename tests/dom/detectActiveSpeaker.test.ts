import { describe, it, expect } from 'vitest';
import { readFileSync } from 'fs';
import { resolve } from 'path';
import { getCurrentSpeakers } from '../../src/telemost/detectActiveSpeaker';
import { takeDomSnapshot } from '../../src/telemost/domSnapshot';

function loadFixture(name: string): Document {
  const html = readFileSync(
    resolve(__dirname, `../fixtures/telemost/${name}`),
    'utf-8'
  );
  const doc = document.implementation.createHTMLDocument();
  doc.documentElement.innerHTML = html.replace(/^<!DOCTYPE[^>]*>/i, '');
  return doc;
}

describe('getCurrentSpeakers', () => {
  it('returns empty array when nobody is speaking', () => {
    const doc = loadFixture('no-active-speaker.html');
    expect(getCurrentSpeakers(doc)).toEqual([]);
  });

  it('returns one speaker when one participant is active', () => {
    const doc = loadFixture('active-speaker-one.html');
    const speakers = getCurrentSpeakers(doc);
    expect(speakers).toHaveLength(1);
    expect(speakers[0]).toBe('Диана Курзакова');
  });

  it('returns correct speaker after switch (recording-off has no speakers)', () => {
    const doc = loadFixture('recording-off.html');
    expect(getCurrentSpeakers(doc)).toEqual([]);
  });

  it('returns switched speaker from active-speaker-switch fixture', () => {
    const doc = loadFixture('active-speaker-switch.html');
    const speakers = getCurrentSpeakers(doc);
    expect(speakers).toHaveLength(1);
    expect(speakers[0]).toBe('Никита Кулаков');
  });

  it('returns two speakers when both speak simultaneously', () => {
    const doc = loadFixture('active-speaker-two-simultaneous.html');
    const speakers = getCurrentSpeakers(doc);
    expect(speakers).toHaveLength(2);
    expect(speakers).toContain('Диана Курзакова');
    expect(speakers).toContain('Никита Кулаков');
  });

  it('deduplicates featured-speaker tile (same name appears twice in DOM)', () => {
    const doc = loadFixture('featured-speaker-duplicate-tile.html');
    const speakers = getCurrentSpeakers(doc);
    // Диана has 2 tiles but should only appear once
    expect(speakers).toHaveLength(1);
    expect(speakers[0]).toBe('Диана Курзакова');
  });
});

describe('takeDomSnapshot', () => {
  it('returns recording=true and speakers when recording with active speaker', () => {
    const doc = loadFixture('active-speaker-one.html');
    const snap = takeDomSnapshot(doc);
    expect(snap.isRecording).toBe(true);
    expect(snap.activeSpeakers).toContain('Диана Курзакова');
    expect(typeof snap.timestamp).toBe('number');
  });

  it('returns recording=false and no speakers on recording-off fixture', () => {
    const doc = loadFixture('recording-off.html');
    const snap = takeDomSnapshot(doc);
    expect(snap.isRecording).toBe(false);
    expect(snap.activeSpeakers).toHaveLength(0);
  });
});
