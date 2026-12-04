import fs from 'node:fs';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const html = fs.readFileSync(path.join(root, 'dashboard/cms/index.html'), 'utf8');
const m = html.match(/\/\* cms-merge:start \*\/([\s\S]*?)\/\* cms-merge:end \*\//);
assert.ok(m, 'merge markers not found');
// Same realm as the test, so deepStrictEqual does not trip on foreign prototypes.
const mergeContent = new Function(m[1] + '; return mergeContent;')();

const content = JSON.parse(fs.readFileSync(path.join(root, 'content.json'), 'utf8'));
const clone = v => JSON.parse(JSON.stringify(v));

// Mirrors collectFormData(): text inputs hold '' when the key is absent (set() leaves them blank).
const v = x => (x === undefined || x === null ? '' : x);
function collect(d) {
  const h = d.hero || {}, a = d.about || {}, s = d.services || {}, p = d.process || {}, c = d.contact || {}, f = d.footer || {};
  return {
    hero: {
      eyebrow: v(h.eyebrow), headline_line1: v(h.headline_line1), headline_line2: v(h.headline_line2),
      headline_accent: v(h.headline_accent), subtext: v(h.subtext),
      cta_primary_text: v(h.cta_primary_text), cta_primary_href: v(h.cta_primary_href),
      cta_secondary_text: v(h.cta_secondary_text), cta_secondary_href: v(h.cta_secondary_href),
      stat_roi: v(h.stat_roi), stat_roi_label: v(h.stat_roi_label), stat_brands: v(h.stat_brands),
      stat_brands_label: v(h.stat_brands_label), stat_satisfaction: v(h.stat_satisfaction), stat_rating: v(h.stat_rating),
      bars: clone(h.bars || []),
    },
    marquee: clone(d.marquee || []),
    about: { label: v(a.label), headline: v(a.headline), headline_em: v(a.headline_em), desc: v(a.desc),
      pillars: (a.pillars || []).map(x => ({ icon: v(x.icon), name: v(x.name), desc: v(x.desc) })) },
    services: { label: v(s.label), headline: v(s.headline), headline_em: v(s.headline_em), desc: v(s.desc),
      items: (s.items || []).map(x => ({ name: v(x.name), desc: v(x.desc), tags: clone(x.tags || []) })) },
    process: { label: v(p.label), headline: v(p.headline), headline_em: v(p.headline_em), desc: v(p.desc),
      timeline: v(p.timeline), timeline_sub: v(p.timeline_sub),
      steps: (p.steps || []).map(x => ({ name: v(x.name), desc: v(x.desc) })) },
    contact: { accepting_label: v(c.accepting_label), headline: v(c.headline), headline_em: v(c.headline_em),
      sub: v(c.sub), whatsapp_href: v(c.whatsapp_href), instagram_href: v(c.instagram_href),
      phone: v(c.phone), instagram_handle: v(c.instagram_handle) },
    footer: { tagline: v(f.tagline), copyright: v(f.copyright), social_instagram: v(f.social_instagram),
      social_tiktok: v(f.social_tiktok), social_linkedin: v(f.social_linkedin), social_twitter: v(f.social_twitter),
      location: v(f.location) },
  };
}

function paths(o, pre = '', out = []) {
  if (o && typeof o === 'object' && !Array.isArray(o)) for (const k of Object.keys(o)) { out.push(pre + k); paths(o[k], pre + k + '.', out); }
  return out;
}

// Case 1: real content.json, unchanged form
{
  const before = clone(content);
  const merged = mergeContent(content, collect(content));
  assert.deepStrictEqual(content, before, 'mergeContent must not mutate its input');
  assert.deepStrictEqual(merged, content, 'round trip must be identical');
  for (const k of Object.keys(content)) assert.ok(k in merged, 'top-level key lost: ' + k);
  const mp = new Set(paths(merged));
  for (const p of paths(content)) assert.ok(mp.has(p), 'path lost: ' + p);
  for (const p of mp) assert.ok(paths(content).includes(p), 'new key appeared: ' + p);
  for (const k of ['work', 'business']) if (k in content) assert.ok(k in merged, k + ' dropped');
  console.log('ok  real content.json round trip (' + paths(content).length + ' paths)');
}

// Case 2: an edit changes only that field
{
  const col = collect(content);
  col.hero.eyebrow = 'EDITED EYEBROW';
  const merged = mergeContent(content, col);
  assert.equal(merged.hero.eyebrow, 'EDITED EYEBROW');
  const expected = clone(content); expected.hero.eyebrow = 'EDITED EYEBROW';
  assert.deepStrictEqual(merged, expected);
  console.log('ok  edited field changes, nothing else does');
}

// Case 3: synthetic content with unknown keys, undefined and empty-string handling
{
  const orig = { hero: { eyebrow: 'a', keep: 'x' }, secret: { n: 1, list: [1, 2] }, contact: { start_href: '/start', phone: '' }, tags: ['a', 'b'] };
  const col = { hero: { eyebrow: 'b', stat_roi: '', gone: undefined, bars: [] }, contact: { phone: '', whatsapp_href: '' }, tags: ['c'] };
  const merged = mergeContent(orig, col);
  assert.deepStrictEqual(merged, {
    hero: { eyebrow: 'b', keep: 'x' },
    secret: { n: 1, list: [1, 2] },
    contact: { start_href: '/start', phone: '' },
    tags: ['c'],
  });
  // object items keep per-item keys the form lacks; length follows the form
  const m2 = mergeContent({ items: [{ name: 'a', slug: 's1' }, { name: 'b', slug: 's2' }] }, { items: [{ name: 'a2' }] });
  assert.deepStrictEqual(m2, { items: [{ name: 'a2', slug: 's1' }] });
  console.log('ok  synthetic: unknown keys kept, undefined/empty skipped, arrays replaced');
}
console.log('all passed');
