import { sendToBackground } from './runtimeMessages';

export async function getCurrentTabId(): Promise<number | null> {
  try {
    const response = await sendToBackground<{ tabId: number | null }>({ type: 'TAB_ID_REQUEST' });
    return response?.tabId ?? null;
  } catch {
    return null;
  }
}

export function getMeetingFingerprint(url: string): string {
  const m = url.match(/\/j\/(\d+)/);
  return m ? m[1] : url;
}
