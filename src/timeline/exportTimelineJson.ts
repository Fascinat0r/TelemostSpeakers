import { TimelineExport } from './timelineSchema';

export function exportToJson(data: TimelineExport): string {
  return JSON.stringify(data, null, 2);
}
