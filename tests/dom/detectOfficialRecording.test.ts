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
});
