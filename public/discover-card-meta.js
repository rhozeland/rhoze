// Enrich the existing artwork cards using their own public records, never private team lists.
const text = value => typeof value === 'string' ? value.trim() : '';
// Archive tags used on Discover, including Music and Event, count as delivered once a date is on the card.
const deliveredTypes = new Set(['film', 'ep', 'album', 'single', 'song & artwork', 'artwork', 'reel', 'visualizer', 'photography', 'commercial', 'documentary', 'art installation', 'live performance', 'full release', 'rebrand', 'music', 'event', 'brand film', 'live']);

export function projectCardMeta(record = {}, archive = false) {
  const answers = record.answers || {};
  const type = text(record.tag) || text(answers.category) || 'Project';
  const categories = text(record.categories).split(',').map(s => s.trim()).filter(Boolean);
  const category = categories.map(s => s.charAt(0).toUpperCase() + s.slice(1)).join(' / ') || '';
  const explicit = text(answers.project_status || record.project_status).toLowerCase();
  const date = text(record.date);
  const status = ['completed', 'complete', 'finished'].includes(explicit) ? 'Completed'
    : ['ongoing', 'in_progress', 'in progress'].includes(explicit) || /present|ongoing/i.test(date) ? 'Ongoing'
    : archive && !!date && deliveredTypes.has(type.toLowerCase()) ? 'Completed' : '';
  const artists = text(record.artist || record.creator_name).split(',').map(s => s.trim()).filter(Boolean);
  const makers = Array.isArray(answers.makers) ? answers.makers : [];
  // An open role is a request, not evidence that a collaborator has joined.
  const openRoles = Array.isArray(answers.roles) && answers.roles.some(r => text(r?.name)) && (!Array.isArray(answers.makers) || makers.includes('open_roles'));
  const teamPublic = answers.public_sections?.team !== false;
  const collaboration = artists.length > 1 ? 'Collaborative'
    : openRoles ? 'Seeking collaborators'
    : teamPublic && makers.includes('rhozeland') ? 'With Rhozeland'
    : teamPublic && makers.includes('own_team') ? 'Collaborative' : '';
  return { type, category, status, collaboration };
}

export function applyProjectCardMeta(root, records = []) {
  if (!root) return;
  const byHref = new Map(records.map(r => [r.href || '/release/' + encodeURIComponent(r.slug), r]));
  root.querySelectorAll('.work-card').forEach(card => {
    const body = card.querySelector('.work-body');
    if (!body) return;
    const archive = (card.getAttribute('href') || '').startsWith('/project/');
    const record = byHref.get(card.getAttribute('href')) || {
      tag: card.querySelector('.work-type-tag')?.textContent,
      artist: card.getAttribute('data-artist'),
      date: card.querySelector('.work-date')?.textContent,
      categories: card.getAttribute('data-category'),
    };
    const meta = projectCardMeta({ ...record, categories: record.categories || card.getAttribute('data-category') }, archive);
    let details = body.querySelector('.work-card-details');
    if (!details) { details = document.createElement('div'); details.className = 'work-card-details'; body.appendChild(details); }
    details.replaceChildren();
    // Unknown details are omitted entirely; a card never shows a blank or placeholder label.
    // One category label. Stacked type · category · status strings clutter the card.
    for (const [className, parts] of [['work-card-kind', [meta.type]], ['work-card-progress', []]]) {
      const value = parts.filter(Boolean).join(' · ');
      if (!value) continue;
      const line = document.createElement('span'); line.className = className; line.textContent = value; line.title = value; details.appendChild(line);
    }
    if (meta.status) card.dataset.projectStatus = meta.status; else delete card.dataset.projectStatus;
    if (meta.collaboration) card.dataset.collaboration = meta.collaboration; else delete card.dataset.collaboration;
    body.querySelectorAll('h3, p').forEach(el => { el.title = el.textContent || ''; });
  });
}