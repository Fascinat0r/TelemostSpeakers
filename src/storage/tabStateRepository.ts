import { TabSession } from '../telemost/tabSession';

export class TabStateRepository {
  async saveTabSession(session: TabSession): Promise<void> {}
  async loadTabSession(tabId: number): Promise<TabSession | null> { return null; }
  async removeTabSession(tabId: number): Promise<void> {}
  async listTabSessions(): Promise<TabSession[]> { return []; }
}
