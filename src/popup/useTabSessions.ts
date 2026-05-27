import { useState } from 'react';
import { TabSession } from '../telemost/tabSession';

export function useTabSessions(): TabSession[] {
  const [sessions] = useState<TabSession[]>([]);
  return sessions;
}
