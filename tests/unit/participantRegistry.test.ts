import { describe, it, expect, beforeEach } from 'vitest';
import { ParticipantRegistry } from '../../src/telemost/participantRegistry';

describe('ParticipantRegistry', () => {
  let registry: ParticipantRegistry;

  beforeEach(() => {
    registry = new ParticipantRegistry();
  });

  it('starts empty', () => {
    expect(registry.getAll()).toHaveLength(0);
  });

  it('registers a participant', () => {
    registry.register('Alice');
    expect(registry.getAll()).toHaveLength(1);
    expect(registry.getAll()[0].name).toBe('Alice');
  });

  it('does not duplicate registrations', () => {
    registry.register('Alice');
    registry.register('Alice');
    expect(registry.getAll()).toHaveLength(1);
  });

  it('removes a participant', () => {
    registry.register('Alice');
    registry.remove('Alice');
    expect(registry.getAll()).toHaveLength(0);
  });

  it('clears all participants', () => {
    registry.register('Alice');
    registry.register('Bob');
    registry.clear();
    expect(registry.getAll()).toHaveLength(0);
  });

  it('renames a participant', () => {
    registry.register('Alice');
    registry.rename('Alice', 'Alicia');
    const all = registry.getAll();
    expect(all).toHaveLength(1);
    expect(all[0].name).toBe('Alicia');
  });

  it('rename of unknown participant is a no-op', () => {
    registry.register('Alice');
    registry.rename('Unknown', 'Other');
    expect(registry.getAll()).toHaveLength(1);
    expect(registry.getAll()[0].name).toBe('Alice');
  });

  it('preserves firstSeenAt on rename', () => {
    registry.register('Alice');
    const before = registry.getAll()[0].firstSeenAt;
    registry.rename('Alice', 'Alicia');
    expect(registry.getAll()[0].firstSeenAt).toBe(before);
  });

  it('handles two participants with registration then removal', () => {
    registry.register('Alice');
    registry.register('Bob');
    registry.remove('Alice');
    const all = registry.getAll();
    expect(all).toHaveLength(1);
    expect(all[0].name).toBe('Bob');
  });

  it('remove of unknown participant is a no-op', () => {
    registry.register('Alice');
    registry.remove('Unknown');
    expect(registry.getAll()).toHaveLength(1);
  });
});
