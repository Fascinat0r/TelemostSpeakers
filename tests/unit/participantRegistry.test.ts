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
});
