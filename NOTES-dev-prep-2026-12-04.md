# Branch refresh/dev-prep-2026-12-03: notes for Abbas / deploy (2026-12-04)

LOCAL ONLY. Nothing here is pushed or deployed. Push to main auto-deploys kinetixkw.com, so merging needs an
approval id from scripts/company/approval.py, plus answers to the CONFIRM list below.
This file and tests/ are excluded from deploys by .vercelignore.

## 1. Apex redirect: needs Vercel + Cloudflare (cannot be done in code)

What happens today (curl 2026-12-04):
- `http://kinetixkw.com/` -> 308 -> `https://kinetixkw.com/` (Cloudflare "Always Use HTTPS")
- `https://kinetixkw.com/about.html` -> **307** -> `https://www.kinetixkw.com/about.html` (Vercel domain setting)
So the apex takes up to 2 hops and the last one is a temporary 307. The host rule in vercel.json never fires,
because the Vercel domain-level redirect runs first.

Steps (about 5 minutes, free):
1. Vercel: Project Kinetix-Website > Settings > Domains > `kinetixkw.com` > Edit.
   Keep "Redirect to www.kinetixkw.com" but change the status code from 307 to **308 Permanent Redirect**. Save.
   (Alternative: set it to "Connect to an environment: Production" instead of redirect; then the vercel.json
   host rule does the 308. Pick one, not both.)
2. Cloudflare: zone kinetixkw.com > Rules > Redirect Rules > Create rule (Single Redirect).
   - Name: apex to www
   - When incoming requests match: Custom filter expression: `(http.host eq "kinetixkw.com")`
   - Then: Static/Dynamic redirect, type **Dynamic**, expression:
     `concat("https://www.kinetixkw.com", http.request.uri.path)`
   - Status code **301** (or 308), **Preserve query string** ON. Deploy.
   - The apex DNS record must stay Proxied (orange cloud). It is today.
3. Verify (each must be ONE hop to a 200):
   - `curl -sI http://kinetixkw.com/about.html` -> 301/308, location `https://www.kinetixkw.com/about.html`
   - `curl -sI https://kinetixkw.com/start?x=1` -> 301/308, location `https://www.kinetixkw.com/start?x=1`
   - `curl -sI https://www.kinetixkw.com/about.html` -> 200
   If the http URL still goes to https apex first, Cloudflare is applying Always Use HTTPS before the rule:
   that leaves 2 permanent hops, acceptable; leave it.
4. Google Search Console: no action needed; the www property is canonical already.

## 2. Reviewer fixes from 2026-12-03 16:23 (dev-reviewer PASS WITH FIXES)
- (a) CMS orphaned: homepage is static HTML now. CMS panels for homepage sections carry a notice that edits
  save to content.json only; articles still go live. Save now merges into the loaded content.json, so `work`,
  `business` and any unknown key survive (pre-existing bug fixed). Proof: `node tests/cms-roundtrip.mjs`.
  Later option if Abbas wants CMS-editable homepage text again: a bake script that writes content.json into
  index.html at build time (needs a Vercel build command; not done).
- (b) noscript: `<noscript><style>` in index.html stacks all three service chapters when JS is off.
- (c) apex redirect: section 1 above.

## 3. CONFIRM list (inserted as written, tags stripped; HTML comment `<!-- CONFIRM Cn -->` marks each spot)

Inserted as written (Abbas confirms or the line is cut before merge):
- C1 remote clients outside Kuwait/GCC: home JSON-LD areaServed = Kuwait + "Worldwide" only, about 01 body, llms.txt "Based in" line.
- C3 founder line "Kinetix is run by Abbas, founder. You speak to him on the intro call.": about.html.
- C4 Brand Sprint scope/turnaround: home card 2, /ar/ card 2, brand page sub.
- C5 care plan inclusions: home card 3, /ar/ card 3, web-development "After launch." line.
- C6 Al Jadad OK to name/show/link: home proof card + case, /ar/ proof card, about 02, web-development proof strip,
  portfolio intro/card 1/meta, aljadad.html (title, H1, intro, fact strip, before line, Visit aljadad.com, JSON-LD),
  articles website-cost + web-design proof links, llms.txt Proof.
- C7 "Before the platform, Al Jadad had an audience and no way to sell a course online.": aljadad.html.
- C9 "The platform takes real, paid orders." kept on aljadad.html 04. The second sentence ("Those orders came
  from organic reach, with no ad spend behind them.") was CUT on mkt-reviewer's call: ads ran from 2026-11-13.
  Re-add only with a dated period that ends before 2026-11-13.
- C12 free preview lesson wording: aljadad.html 02 body.
- C13 "Brand concept: billboard." caption: aljadad.html.
- C14 tracking wording (Meta only, no GA4 claim anywhere): home + /ar/ Al Jadad card, aljadad.html 03.
- C15 Roselle OK as Brand Sprint proof: home proof card + case kicker, /ar/ card, about 02, brand page meta + proof
  line, portfolio intro/card 2/meta, articles web-design + brand-identity links, llms.txt Proof.
Not inserted (need Abbas's input first):
- C2 about "eight years / 200+ companies": Option B used (no numbers).
- C8 "Paid orders so far: N orders between X and Y": omitted, needs the number and dates.
- C10 Al Jadad booking line: cut (Bookly had 0 appointments on 2026-11-26).
- C11 "Checkout takes ...": omitted, needs Sadad vs "online payment".
Meta/og/JSON-LD strings that carry C6/C15 content have no HTML marker (markers cannot go in attributes).

## 4. Designer images (current image kept, needs a new one)

- brand_assets/og-cover.png (EN share image, most pages): new image, text "Websites and online stores built to sell. Projects from 750 KD."
- brand_assets/og-cover-ar.png (now also used by /ar/): new image, text «مواقع ومتاجر إلكترونية تبيع لك. المشاريع تبدأ من 750 د.ك.»
- images/chapters/ai-automation.jpg + -m.jpg: home + /ar/ care-plan card background, needs a non-AI care-plan image.
- images/brand-identity.jpeg: brand page OG image (AI-made "AURORA"), replace with a real Roselle sheet (C15).
- about.html hero (Kuwait Towers skyline stock look): replace with a real build screenshot.
- portfolio/aljadad.html hero: the background image carries its own text, which sits behind the new longer H1.

## 5. Copy leftovers not covered by the copy file (for Marketing)
- about.html hero meta "What we are: Product studio".
- "app icon" in services/brand-identity.html item 02 and portfolio/roselle.html.
- articles/data.json brand-identity excerpt "website, app and store"; brand-identity-kuwait.html og/twitter
  description "website or app", heading "How the identity carries into your website, app and store" + TOC + body.
- website-cost-kuwait.html "Booking, logins, dashboards"; web-design-kuwait-that-converts.html booking mentions
  (intro, section 5 "Forms and booking", TOC).
- n8n article sidebar label "Automate Smarter".
- Brand page process "2–3 distinct visual directions" (pre-existing en dash).

## 6. Builder judgement calls (reviewed)
- articles/data.json brand-identity category kept "Branding" so the Brand Identity filter tab is not empty.
- AR /start and EN /start option values: "Website or store", "Brand Sprint", "Not sure yet".
- Home proof cards show "Course platform" / "Brand Sprint" as the large line.
