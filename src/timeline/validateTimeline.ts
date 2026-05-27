import { TimelineExport } from './timelineSchema';

export interface ValidationResult {
  valid: boolean;
  errors: string[];
}

export function validateTimeline(data: unknown): ValidationResult {
  const errors: string[] = [];

  if (!data || typeof data !== 'object' || Array.isArray(data)) {
    return { valid: false, errors: ['Data must be a non-null object'] };
  }

  const d = data as Record<string, unknown>;

  if (d['schemaVersion'] !== '1.0') {
    errors.push('schemaVersion must be "1.0"');
  }
  if (typeof d['sessionId'] !== 'string' || d['sessionId'] === '') {
    errors.push('sessionId must be a non-empty string');
  }
  if (typeof d['meetingUrl'] !== 'string' || d['meetingUrl'] === '') {
    errors.push('meetingUrl must be a non-empty string');
  }
  if (!Array.isArray(d['intervals'])) {
    errors.push('intervals must be an array');
  } else {
    (d['intervals'] as unknown[]).forEach((interval, i) => {
      if (!interval || typeof interval !== 'object') {
        errors.push(`intervals[${i}] must be an object`);
        return;
      }
      const iv = interval as Record<string, unknown>;
      if (typeof iv['speaker'] !== 'string' || iv['speaker'] === '') {
        errors.push(`intervals[${i}].speaker must be a non-empty string`);
      }
      if (typeof iv['startMs'] !== 'number') {
        errors.push(`intervals[${i}].startMs must be a number`);
      }
      if (iv['endMs'] !== null && typeof iv['endMs'] !== 'number') {
        errors.push(`intervals[${i}].endMs must be a number or null`);
      }
    });
  }

  return { valid: errors.length === 0, errors };
}
