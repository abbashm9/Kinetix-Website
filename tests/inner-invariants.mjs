// Phase 3 invariants: inner pages moved to the editorial system must keep meta, canonical, JSON-LD,
// links, forms, analytics and article body copy. Compares working copy against BASE.
// Run: node tests/inner-invariants.mjs   (needs git)
import { execSync } from 'child_process';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const BASE = process.env.BASE || '2bf82dd';
const pages = ['about.html', 'services/web-development.html', 'services/brand-identity.html', 'portfolio/index.html',
  'portfolio/aljadad.html', 'portfolio/roselle.html', 'start/index.html', 'join/index.html', 'ar/start/index.html',
  'ar/join/index.html', 'articles/index.html',
  ...fs.readdirSync(path.join(root, 'articles')).filter(f => f.endsWith('.html') && f !== 'index.html').map(f => 'articles/' + f)];

// links that are allowed to disappear (old chrome only)
const ALLOW_GONE = [/^\/ar\/#work$/, /^\/portfolio\/aljadad\.html$/, /^\/services\/ai-automation\.html$/, /^https:\/\/www\.kinetixkw\.com\/$/, /^\/#contact$/, /^\/#work$/, /^\/images\/brand\//, /^\/articles\/theme\.js/, /^\/assets\/studio\.css/, /^\/ar\/#build$/, /^https:\/\/fonts\./];

// pages whose arabic switch now points at the page's own AR twin instead of /ar/
const AR_TWIN = { 'about.html': '/ar/about.html', 'services/web-development.html': '/ar/services/web-development.html',
  'services/brand-identity.html': '/ar/services/brand-identity.html', 'portfolio/index.html': '/ar/portfolio/' };
const old = p => execSync(`git show ${BASE}:${p}`, { cwd: root, encoding: 'utf8', maxBuffer: 1 << 26 });
const cur = p => fs.readFileSync(path.join(root, p), 'utf8');
const norm = s => s.replace(/\s+/g, ' ').trim();
const head = s => (s.match(/<head[\s\S]*?<\/head>/i) || [''])[0];
const metas = s => new Set([...head(s).matchAll(/<meta\b[^>]*>/gi)].map(m => norm(m[0])));
const canon = s => new Set([...head(s).matchAll(/<link\b[^>]*rel="(?:canonical|alternate)"[^>]*>/gi)].map(m => norm(m[0])));
// areaServed is compared separately (reposition 2026-12-30: must match the homepage list, no Kuwait-only)
const dropArea = j => j.replace(/"areaServed":\s*\[[\s\S]*?\]\s*,?/g, '');
const ld = s => new Set([...s.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map(m => norm(dropArea(m[1]))));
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
// non-diff checks shared by old and new pages
function common(p, n) {
  if (/based in Kuwait|Kuwait-based|care plan/i.test(n.replace(/<script type="application\/ld\+json">[\s\S]*?<\/script>/g, ''))) bad(p, 'banned phrase');
  if (/wordmark-(white|dark)\.png|<img[^>]*kinetix-k-mark|K<span>INETIX/.test(n)) bad(p, 'old logo image/lockup');
  if (!/editorial\.css/.test(n) || !/class="wm"/.test(n)) bad(p, 'missing editorial chrome');
  if (/<style/.test(n) && !/\.json|ld\+json/.test('')) { if (/<style/.test(n)) bad(p, 'inline <style> left'); }
  if (/fonts\.googleapis/.test(n)) bad(p, 'google fonts still linked');
  if (p.startsWith('ar/') && !/editorial-ar\.css/.test(n)) bad(p, 'AR page without editorial-ar.css');
}
for (const p of pages) {
  let o = old(p); const n = cur(p);
  if (p === 'about.html') o = o.replace('Based in Kuwait, working in Arabic and English.', 'Working in Arabic and English.'); // rule-forced 2026-12-11 (no Kuwait-based)
  for (const [name, fn] of [['meta', metas], ['canonical/hreflang', canon], ['json-ld', ld]]) {
    const miss = [...fn(o)].filter(x => !fn(n).has(x));
    if (miss.length) bad(p, `${name} missing: ${miss.map(x => x.slice(0, 90)).join(' || ')}`);
  }
  const hn = hrefs(n, p);
  const gone = [...hrefs(o, p)].filter(h => !hn.has(h) && !ALLOW_GONE.some(r => r.test(h)));
  const gone2 = AR_TWIN[p] && hn.has(AR_TWIN[p]) ? gone.filter(h => h !== '/ar/') : gone;
  if (gone2.length) bad(p, 'links gone: ' + gone2.join(', '));
  if (forms(o) !== forms(n)) bad(p, 'form changed');
  const so = scripts(o), sn = scripts(n);
  if (so.some(x => !sn.includes(x))) bad(p, 'analytics/form script missing');
  if (p.startsWith('articles/') && p !== 'articles/index.html' && body(o) !== body(n)) bad(p, 'article body changed');
  common(p, n);
}

// New pages (no BASE to diff against): non-diff checks plus canonical, hreflang, FAQ equality, copy hygiene
const NEW_PAGES = ['services/ai-automation.html', 'services/custom-software.html', 'ar/about.html', 'ar/services/web-development.html',
  'ar/services/brand-identity.html', 'ar/services/ai-automation.html', 'ar/services/custom-software.html', 'ar/portfolio/index.html'];
const plain = h => h.replace(/<[^>]+>/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim();
for (const p of NEW_PAGES) {
  if (!fs.existsSync(path.join(root, p))) { bad(p, 'MISSING (new page not created yet)'); continue; }
  const n = cur(p);
  common(p, n);
  if (!/<link\b[^>]*rel="canonical"[^>]*>/.test(head(n))) bad(p, 'canonical missing');
  for (const l of ['en', 'ar', 'x-default']) if (!new RegExp('<link\\b[^>]*rel="alternate"[^>]*hreflang="' + l + '"').test(head(n)) && !new RegExp('<link\\b[^>]*hreflang="' + l + '"[^>]*rel="alternate"').test(head(n))) bad(p, 'hreflang ' + l + ' missing');
  if (/\[CLIENT OK/.test(n)) bad(p, '[CLIENT OK text present');
  const vis = n.replace(/<script[\s\S]*?<\/script>/g, '').replace(/<style[\s\S]*?<\/style>/g, '');
  if (/[\u2014\u2013]/.test(plain(vis))) bad(p, 'em/en dash in visible text');
  const faqs = [...n.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].flatMap(m => { try { const j = JSON.parse(m[1]); return [].concat(j['@graph'] || j).filter(x => x['@type'] === 'FAQPage'); } catch { bad(p, 'invalid JSON-LD'); return []; } });
  if (!faqs.length) bad(p, 'FAQPage JSON-LD missing');
  const shown = [...n.matchAll(/<details\b[^>]*>([\s\S]*?)<\/details>/g)].map(m => [plain((m[1].match(/<summary[^>]*>([\s\S]*?)<\/summary>/) || [])[1] || ''), plain((m[1].match(/<p[^>]*>([\s\S]*?)<\/p>/) || [])[1] || '')]);
  for (const f of faqs) {
    const ents = f.mainEntity || [];
    if (ents.length !== shown.length) bad(p, `FAQ count: JSON-LD ${ents.length} vs visible ${shown.length}`);
    ents.forEach((q, i) => {
      if (!shown[i] || norm(q.name) !== shown[i][0] || norm(q.acceptedAnswer.text) !== shown[i][1]) bad(p, 'FAQ mismatch at Q' + (i + 1) + ': ' + String(q.name).slice(0, 50));
    });
  }
}
// Reposition 2026-12-30: canonical self-ref, reciprocal hreflang, redirects, sitemap/llms, banned copy, client names
const SITE = 'https://www.kinetixkw.com/';
const urlOf = p => SITE + p.replace(/index\.html$/, '');
const alt = (s, l) => ((head(s).match(new RegExp('<link\\b[^>]*hreflang="' + l + '"[^>]*href="([^"]+)"')) || [])[1]);
const PAIRS = [['index.html', 'ar/index.html'], ['about.html', 'ar/about.html'], ['portfolio/index.html', 'ar/portfolio/index.html'],
  ...['web-development', 'brand-identity', 'ai-automation', 'custom-software'].map(s => [`services/${s}.html`, `ar/services/${s}.html`])];
const sitemap = cur('sitemap.xml'), llms = cur('llms.txt'), vercel = JSON.parse(cur('vercel.json'));
for (const [en, ar] of PAIRS) {
  const E = cur(en), A = cur(ar);
  for (const [p, s] of [[en, E], [ar, A]]) {
    const c = (head(s).match(/<link\b[^>]*rel="canonical"[^>]*href="([^"]+)"/) || [])[1];
    if (c !== urlOf(p)) bad(p, `canonical ${c} != ${urlOf(p)}`);
    if (alt(s, 'en') !== urlOf(en) || alt(s, 'ar') !== urlOf(ar) || alt(s, 'x-default') !== urlOf(en)) bad(p, 'hreflang pair not reciprocal');
    if (!sitemap.includes('<loc>' + urlOf(p) + '</loc>')) bad(p, 'not in sitemap.xml');
    if (!llms.includes('(' + urlOf(p) + ')')) bad(p, 'not in llms.txt');
  }
  if (!/<html[^>]*lang="ar"[^>]*dir="rtl"/.test(A)) bad(ar, 'html lang/dir not ar/rtl');
}
for (const r of vercel.redirects || []) if (/^\/services\/(ai-automation|custom-software)\.html$/.test(r.source)) bad('vercel.json', 'redirect still set on ' + r.source);
const SWEEP = [...new Set([...pages, ...NEW_PAGES, 'index.html', 'ar/index.html'])];
for (const p of SWEEP) {
  const n = cur(p);
  for (const b of ['lead and order routing', 'توزيع الطلبات والعملاء المحتملين', 'built to sell', 'Websites and stores', 'stores and brand</span>', 'مواقع ومتاجر وهوية تجارية'])
    if (n.includes(b)) bad(p, 'stale copy: ' + b);
  const foot = (n.match(/<footer[\s\S]*?<\/footer>/) || [''])[0];
  const fh = [...foot.matchAll(/<li><a href="([^"#]+)"/g)].map(m => m[1]);
  const dup = fh.filter((h, i) => fh.indexOf(h) !== i);
  if (dup.length) bad(p, 'duplicate footer links: ' + dup.join(', '));
}
// areaServed on every page must equal the homepage list
const areaNames = s => [...s.matchAll(/"areaServed":\s*(\[[\s\S]*?\])/g)].map(m => JSON.stringify(JSON.parse(m[1]).map(a => typeof a === 'string' ? a : a.name)));
const homeArea = areaNames(cur('index.html'))[0];
for (const p of SWEEP) for (const a of areaNames(cur(p))) if (a !== homeArea) bad(p, 'areaServed ' + a + ' != homepage ' + homeArea);
// unnamed fallback: no client names in visible text or alt on the repositioned pages (case-study URLs are allowed)
const UNNAMED = ['about.html', 'portfolio/index.html', 'services/web-development.html', 'services/brand-identity.html', ...NEW_PAGES];
for (const p of UNNAMED) {
  const n = cur(p).replace(/<script[\s\S]*?<\/script>/g, '').replace(/\b(href|src|srcset)="[^"]*"/g, '');
  const m = n.match(/Al[- ]?Jadad|Shahrayar|Roselle|الجديد|شهريار|روزيل/i);
  if (m) bad(p, 'client name in unnamed page: ' + m[0]);
}
const pc = path.join(root, 'assets/editorial-pages.css');
if (fs.existsSync(pc)) {
  const c = fs.readFileSync(pc, 'utf8');
  if (/backdrop-filter|radial-gradient|linear-gradient|text-fill-color|box-shadow\s*:\s*[^;]*rgba/.test(c)) bad('editorial-pages.css', 'banned effect (gradient/glow/glass/tinted shadow)');
}
console.log(fail ? `${fail} failure(s)` : `OK: ${pages.length} pages + ${NEW_PAGES.length} new pages pass invariants`);
process.exit(fail ? 1 : 0);
