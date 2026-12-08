// Local preview of the hidden drafts in docs/plan/ (privacy-draft, terms-draft, consent-drafts; ?doc=privacy|terms|consent). Not part of site/, never deployed. Renders headings, bullets and
// paragraphs only, with textContent (no HTML from the file is ever interpreted).
(async () => {
  const root = document.getElementById('doc');
  // Only these files can be shown: the page name picks one from this list, never a path.
  const DOCS = { privacy: 'privacy-draft', terms: 'terms-draft', consent: 'consent-drafts' };
  const name = new URLSearchParams(location.search).get('doc');
  const file = Object.prototype.hasOwnProperty.call(DOCS, name) ? DOCS[name] : DOCS.privacy;
  const text = await (await fetch('/docs/plan/' + file + '.md')).text();
  const body = text.slice(text.indexOf('\n## ') + 1);
  const note = document.createElement('p');
  note.className = 'draft-note';
  note.textContent = 'DRAFT. Not published, not linked. Legal item, owner decision, not reviewed by a lawyer.';
  root.replaceChildren(note);
  let list = null;
  for (const line of body.split('\n')) {
    if (!line.trim()) { list = null; continue; }
    const h = /^(#{2,3}) (.*)$/.exec(line);
    if (h) {
      list = null;
      const el = document.createElement(h[1].length === 2 ? 'h1' : 'h3');
      el.textContent = h[2];
      root.append(el);
    } else if (line.startsWith('- ')) {
      if (!list) { list = document.createElement('ul'); root.append(list); }
      const li = document.createElement('li');
      li.textContent = line.slice(2);
      list.append(li);
    } else if (line.startsWith('  ') && list && list.lastChild) {
      list.lastChild.textContent += ' ' + line.trim();
    } else {
      list = null;
      const p = document.createElement('p');
      p.textContent = line;
      root.append(p);
    }
  }
})();
