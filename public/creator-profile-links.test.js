import { describe, it, expect } from 'vitest';
import { indexCreatorProfiles } from './creator-profile-links.js';

describe('Discover account links', () => {
  it('connects a named person to an account-owned profile', () => {
    const profile = { display_name: 'Sample Artist', slug: 'sample-artist', user_id: 'owner' };
    expect(indexCreatorProfiles([profile]).byName['sample artist']).toEqual(profile);
  });
  it('does not link accountless creators', () => {
    expect(indexCreatorProfiles([{ display_name: 'Unclaimed', slug: 'unclaimed', user_id: null }]).byName.unclaimed).toBeUndefined();
  });
  it('does not choose between accounts with the same name', () => {
    const profiles = ['one', 'two'].map(user_id => ({ display_name: 'Sample Artist', slug: user_id, user_id }));
    expect(indexCreatorProfiles(profiles).byName['sample artist']).toBeNull();
    expect(indexCreatorProfiles(profiles).byUser.two.slug).toBe('two');
  });
});