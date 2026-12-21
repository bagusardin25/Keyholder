import { describe, expect, it } from 'vitest';
import { roleForKey } from '../src/powers.ts';

describe('roleForKey', () => {
  it('recognises the names contracts give to their roles', () => {
    expect(roleForKey('Admin')).toBe('admin');
    expect(roleForKey('OwnableStorageKey::Owner')).toBe('owner');
    expect(roleForKey('EmergencyManager')).toBe('guardian');
    expect(roleForKey('Token')).toBeUndefined();
  });

  it('does not give a role to someone who was only offered it', () => {
    for (const key of ['PendingAdmin', 'pending_owner', 'ProposedAdmin', 'NewOwner', 'NextGovernor']) {
      expect(roleForKey(key), key).toBeUndefined();
    }
  });
});
