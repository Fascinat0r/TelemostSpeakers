import { describe, it, expect } from 'vitest';
import { isOfficialRecordingActive } from '../../src/telemost/detectOfficialRecording';

describe('isOfficialRecordingActive', () => {
  function makeDocument(html: string): Document {
    const doc = document.implementation.createHTMLDocument();
    doc.body.innerHTML = html;
    return doc;
  }

  it('returns false when stop button is absent', () => {
    const doc = makeDocument('<div>no recording</div>');
    expect(isOfficialRecordingActive(doc)).toBe(false);
  });

  it('returns true when stop button is present', () => {
    const doc = makeDocument(
      '<button data-testid="local-recording-stop-button">Stop</button>'
    );
    expect(isOfficialRecordingActive(doc)).toBe(true);
  });

  it('returns false when toolbar has other buttons but not stop button', () => {
    const doc = makeDocument(
      '<button data-testid="turn-off-mic-button">Mic</button>' +
      '<button data-testid="more-popup-alt-button">More</button>'
    );
    expect(isOfficialRecordingActive(doc)).toBe(false);
  });

  it('returns true when stop button has correct aria-label', () => {
    const doc = makeDocument(
      '<button data-testid="local-recording-stop-button" aria-label="Остановить запись на компьютер">Stop</button>'
    );
    expect(isOfficialRecordingActive(doc)).toBe(true);
  });

  it('returns false when only the START button is present (not stop)', () => {
    const doc = makeDocument(
      '<button data-testid="local-recording-start-button">Start</button>'
    );
    expect(isOfficialRecordingActive(doc)).toBe(false);
  });
});
