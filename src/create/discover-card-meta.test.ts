import { describe, expect, it } from 'vitest';
import { projectCardMeta } from '../../public/discover-card-meta.js';

describe('Discover public project metadata', () => {
  it('recognizes delivered archive work without treating an ongoing series as completed', () => {
    expect(projectCardMeta({ tag: 'Music Video', date: 'Jul 2026', categories: 'visual,audio', artist: 'Cozal' }, true).status).toBe('Completed');
    expect(projectCardMeta({ tag: 'Web Series', date: 'Jun 2024 — Present' }, true).status).toBe('Ongoing');
  });
  it('does not confuse publication with completion or invent a solo credit', () => {
    const result = projectCardMeta({ status: 'published', creator_name: 'Creator', answers: {} });
    expect(result.status).toBe('Status not listed');
    expect(result.collaboration).toBe('Credits not listed');
  });
  it('distinguishes recorded collaborators from unfilled roles', () => {
    expect(projectCardMeta({ artist: 'Straightdizzy,MARV' }, true).collaboration).toBe('Collaborative');
    expect(projectCardMeta({ answers: { makers: ['own_team'] } }).collaboration).toBe('Collaborative');
    expect(projectCardMeta({ answers: { makers: ['open_roles'], roles: [{ name: 'Designer' }] } }).collaboration).toBe('Seeking collaborators');
  });
  it('never discloses hidden team selections', () => {
    expect(projectCardMeta({ answers: { makers: ['rhozeland'], public_sections: { team: false } } }).collaboration).toBe('Credits not listed');
  });
});