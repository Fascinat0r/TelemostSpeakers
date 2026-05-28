import { useState, useEffect } from 'react';
import type { ActiveTabSession } from '../browser/runtimeMessages';
import { useTabSessions } from './useTabSessions';

export interface ExtensionStatus {
  enabled: boolean;
  onTelemostPage: boolean;
  isRecording: boolean;
  eventsCount: number;
}

export function useExtensionStatus(): ExtensionStatus {
  const [currentTabId, setCurrentTabId] = useState<number | null>(null);
  const sessions = useTabSessions();

  useEffect(() => {
    browser.tabs
      .query({ active: true, currentWindow: true })
      .then((tabs) => setCurrentTabId(tabs[0]?.id ?? null))
      .catch(() => {});
  }, []);

  const current = currentTabId != null
    ? sessions.find((s) => s.tabId === currentTabId)
    : null;

  return {
    enabled: true,
    onTelemostPage: current != null,
    isRecording: current?.isRecording ?? false,
    eventsCount: current?.eventsCount ?? 0,
  };
}
