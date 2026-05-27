export interface Participant {
  name: string;
  firstSeenAt: number;
}

export class ParticipantRegistry {
  private participants = new Map<string, Participant>();

  register(name: string): void {
    if (!this.participants.has(name)) {
      this.participants.set(name, { name, firstSeenAt: Date.now() });
    }
  }
  rename(oldName: string, newName: string): void {
    const p = this.participants.get(oldName);
    if (p) {
      this.participants.delete(oldName);
      this.participants.set(newName, { ...p, name: newName });
    }
  }
  remove(name: string): void {
    this.participants.delete(name);
  }
  getAll(): Participant[] { return Array.from(this.participants.values()); }
  clear(): void { this.participants.clear(); }
}
