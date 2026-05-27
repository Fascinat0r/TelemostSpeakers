import { PARTICIPANT_ROOT_PREFIX, SPEAKING_CLASS_PREFIX, NAME_CLASS_PREFIX } from './selectors';

export function getCurrentSpeakers(document: Document): string[] {
  const seen = new Set<string>();
  const speakers: string[] = [];

  for (const el of document.querySelectorAll(`[class*="${PARTICIPANT_ROOT_PREFIX}"]`)) {
    // Only tiles with the speaking indicator class
    if (!Array.from(el.classList).some(c => c.startsWith(SPEAKING_CLASS_PREFIX))) {
      continue;
    }
    // Extract speaker name from child element
    const nameEl = el.querySelector(`[class*="${NAME_CLASS_PREFIX}"]`);
    const name = nameEl?.textContent?.trim();
    if (!name || seen.has(name)) continue; // skip empty and duplicates
    seen.add(name);
    speakers.push(name);
  }

  return speakers;
}
