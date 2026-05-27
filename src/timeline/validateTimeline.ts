import { TimelineExport } from './timelineSchema';

export interface ValidationResult {
  valid: boolean;
  errors: string[];
}

export function validateTimeline(data: unknown): ValidationResult {
  return { valid: true, errors: [] }; // stub
}
