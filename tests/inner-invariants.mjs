// Phase 3 invariants: inner pages moved to the editorial system must keep meta, canonical, JSON-LD,
// links, forms, analytics and article body copy. Compares working copy against BASE.
// Run: node tests/inner-invariants.mjs   (needs git)
import { execSync } from 'child_process';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const BASE = process.env.BASE || '28778bb';
const pages = ['about.html', 'services/web-development.html', 'services/brand-identity.html', 'portfolio/index.html',
  'portfolio/aljadad.html', 'portfolio/roselle.html', 'start/index.html', 'join/index.html', 'ar/start/index.html',
  'ar/join/index.html', 'articles/index.html',
  ...fs.readdirSync(path.join(root, 'articles')).filter(f => f.endsWith('.html') && f !== 'index.html').map(f => 'articles/' + f)];

// links that are allowed to disappear (old chrome only)
const ALLOW_GONE = [/^\/portfolio\/aljadad\.html$/, /^\/services\/ai-automation\.html$/, /^https:\/\/www\.kinetixkw\.com\/$/, /^\/#contact$/, /^\/#work$/, /^\/images\/brand\//, /^\/articles\/theme\.js/, /^\/assets\/studio\.css/, /^\/ar\/#build$/, /^https:\/\/fonts\./];

const old = p => execSync(`git show ${BASE}:${p}`, { cwd: root, encoding: 'utf8', maxBuffer: 1 << 26 });
const cur = p => fs.readFileSync(path.join(root, p), 'utf8');
const norm = s => s.replace(/\s+/g, ' ').trim();
const head = s => (s.match(/<head[\s\S]*?<\/head>/i) || [''])[0];
const metas = s => new Set([...head(s).matchAll(/<meta\b[^>]*>/gi)].map(m => norm(m[0])));
const canon = s => new Set([...head(s).matchAll(/<link\b[^>]*rel="(?:canonical|alternate)"[^>]*>/gi)].map(m => norm(m[0])));
const ld = s => new Set([...s.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map(m => norm(m[1])));
const hrefs = (s, p) => {
  const b = s.replace(/<script(?![^>]*src)[\s\S]*?<\/script>/g, '').replace(/<style[\s\S]*?<\/style>/g, '');
  const out = new Set();
  for (const m of b.matchAll(/\b(?:href|src)="([^"]+)"/g)) {
    try { const u = new URL(m[1], 'https://x.test/' + p.replace(/index\.html$/, '')); out.add(u.origin === 'https://x.test' ? u.pathname + u.search + u.hash : u.href); } catch {}
  }
  return out;
};
const forms = s => {
  const f = s.match(/<form\b[\s\S]*?<\/form>/);
  if (!f) return null;
  const tag = f[0].match(/<form\b[^>]*>/)[0];
  const inputs = [...f[0].matchAll(/<(?:input|textarea|select|button)\b[^>]*>/g)].map(m => {
    const a = m[0]; const g = k => (a.match(new RegExp('\\b' + k + '="([^"]*)"')) || [])[1] || '';
    return ['name', 'type', 'value', 'id', 'required'].map(g).join('|') + (/\brequired\b/.test(a) ? '|req' : '');
  }).sort();
  const attrs = [...tag.matchAll(/(action|method|data-[\w-]+)="([^"]*)"/g)].map(m => m[1] + '=' + m[2]).sort();
  return JSON.stringify({ attrs, inputs });
};
const stripLime = x => x.replace(/ style="[^"]*lime[^"]*"/g, '');
const body = s => { const i = s.indexOf('<article class="article-body">'); return i < 0 ? null : stripLime(norm(s.slice(i, s.indexOf('</article>', i)))); };
const scripts = s => [...s.matchAll(/<script\b[^>]*\bsrc="([^"]+)"/g)].map(m => m[1].split('?')[0]).filter(x => /analytics|studio-form/.test(x));

let fail = 0; const bad = (p, m) => { fail++; console.log('FAIL', p, m); };
for (const p of pages) {
  let o = old(p); const n = cur(p);
  if (p === 'about.html') o = o.replace('Based in Kuwait, working in Arabic and English.', 'Working in Arabic and English.'); // rule-forced 2026-12-11 (no Kuwait-based)
  for (const [name, fn] of [['meta', metas], ['canonical/hreflang', canon], ['json-ld', ld]]) {
    const miss = [...fn(o)].filter(x => !fn(n).has(x));
    if (miss.length) bad(p, `${name} missing: ${miss.map(x => x.slice(0, 90)).join(' || ')}`);
  }
  const hn = hrefs(n, p);
  const gone = [...hrefs(o, p)].filter(h => !hn.has(h) && !ALLOW_GONE.some(r => r.test(h)));
  if (gone.length) bad(p, 'links gone: ' + gone.join(', '));
  if (forms(o) !== forms(n)) bad(p, 'form changed');
  const so = scripts(o), sn = scripts(n);
  if (so.some(x => !sn.includes(x))) bad(p, 'analytics/form script missing');
  if (p.startsWith('articles/') && p !== 'articles/index.html' && body(o) !== body(n)) bad(p, 'article body changed');
  if (/based in Kuwait|Kuwait-based|care plan/i.test(n.replace(/<script type="application\/ld\+json">[\s\S]*?<\/script>/g, ''))) bad(p, 'banned phrase');
  if (/wordmark-(white|dark)\.png|<img[^>]*kinetix-k-mark|K<span>INETIX/.test(n)) bad(p, 'old logo image/lockup');
  if (!/editorial\.css/.test(n) || !/class="wm"/.test(n)) bad(p, 'missing editorial chrome');
  if (/<style/.test(n) && !/\.json|ld\+json/.test('')) { if (/<style/.test(n)) bad(p, 'inline <style> left'); }
  if (/fonts\.googleapis/.test(n)) bad(p, 'google fonts still linked');
  if (p.startsWith('ar/') && !/editorial-ar\.css/.test(n)) bad(p, 'AR page without editorial-ar.css');
}
const pc = path.join(root, 'assets/editorial-pages.css');
if (fs.existsSync(pc)) {
  const c = fs.readFileSync(pc, 'utf8');
  if (/backdrop-filter|radial-gradient|linear-gradient|text-fill-color|box-shadow\s*:\s*[^;]*rgba/.test(c)) bad('editorial-pages.css', 'banned effect (gradient/glow/glass/tinted shadow)');
}
console.log(fail ? `${fail} failure(s)` : `OK: ${pages.length} pages pass invariants`);
process.exit(fail ? 1 : 0);
