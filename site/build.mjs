// Builds the static site into site/dist: one page per language (nl at /, en at /en/), assets
// with a content hash in their name so they can be cached forever. No dependencies.
//   node site/build.mjs
import { createHash } from 'node:crypto';
import {
  cpSync,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { dirname, extname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { config } from './src/config.mjs';
import en from './src/content/en.mjs';
import nl from './src/content/nl.mjs';
import guideEn from './src/content/photo-guide.en.mjs';
import guideNl from './src/content/photo-guide.nl.mjs';

const root = dirname(fileURLToPath(import.meta.url));
const src = join(root, 'src');
const dist = join(root, 'dist');
rmSync(dist, { recursive: true, force: true });
mkdirSync(join(dist, 'assets'), { recursive: true });

// ---------------------------------------------------------------- assets

const assets = new Map(); // 'img/desk.jpg' -> '/assets/desk.3f2a9c1b.jpg'
function addAsset(relative, from = join(src, relative)) {
  const body = readFileSync(from);
  const hash = createHash('sha256').update(body).digest('hex').slice(0, 10);
  const ext = extname(relative);
  const name = `${relative.split('/').pop().slice(0, -ext.length)}.${hash}${ext}`;
  writeFileSync(join(dist, 'assets', name), body);
  assets.set(relative, `/assets/${name}`);
}
for (const dir of ['img']) {
  if (!existsSync(join(src, dir))) continue;
  for (const file of readdirSync(join(src, dir))) addAsset(`${dir}/${file}`);
}
// The app's own typefaces, served from this site (no third party).
const fonts = join(root, '..', 'node_modules', '@fontsource-variable');
addAsset('fonts/fraunces.woff2', join(fonts, 'fraunces/files/fraunces-latin-wght-normal.woff2'));
addAsset('fonts/nunito.woff2', join(fonts, 'nunito/files/nunito-latin-wght-normal.woff2'));
addAsset('icon.svg');
// CSS last: it refers to the fonts by their hashed names.
const css = readFileSync(join(src, 'styles.css'), 'utf8').replace(
  /url\('\.\/(fonts\/[^']+)'\)/g,
  (_, file) => `url('${assets.get(file)}')`,
);
writeFileSync(join(src, '.styles.build.css'), css);
addAsset('styles.css', join(src, '.styles.build.css'));
rmSync(join(src, '.styles.build.css'));
addAsset('main.js');

const asset = (path) => {
  const url = assets.get(path);
  if (!url) throw new Error(`Missing asset ${path}`);
  return url;
};
const has = (path) => assets.has(path);

// ---------------------------------------------------------------- page

const esc = (text) =>
  String(text)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');

const icon = {
  logo: '<path d="m16 6 4 14"/><path d="M12 6v14"/><path d="M8 8v12"/><path d="M4 4v16"/>',
  check: '<path d="M20 6 9 17l-5-5"/>',
  arrow: '<path d="M5 12h14"/><path d="m12 5 7 7-7 7"/>',
  play: '<polygon points="7 4 20 12 7 20 7 4"/>',
  mail: '<rect width="20" height="16" x="2" y="4" rx="2"/><path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7"/>',
  code: '<path d="m16 18 6-6-6-6"/><path d="m8 6-6 6 6 6"/>',
  globe:
    '<circle cx="12" cy="12" r="10"/><path d="M12 2a14.5 14.5 0 0 0 0 20 14.5 14.5 0 0 0 0-20"/><path d="M2 12h20"/>',
  menu: '<path d="M4 6h16"/><path d="M4 12h16"/><path d="M4 18h16"/>',
  bulb: '<path d="M15 14c.2-1 .7-1.7 1.5-2.5 1-.9 1.5-2.2 1.5-3.5A6 6 0 0 0 6 8c0 1 .2 2.2 1.5 3.5.7.7 1.3 1.5 1.5 2.5"/><path d="M9 18h6"/><path d="M10 22h4"/>',
  info: '<circle cx="12" cy="12" r="10"/><path d="M12 16v-4"/><path d="M12 8h.01"/>',
  x: '<path d="M18 6 6 18"/><path d="m6 6 12 12"/>',
  print:
    '<path d="M6 9V2h12v7"/><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><rect width="12" height="8" x="6" y="14"/>',
  camera:
    '<path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3z"/><circle cx="12" cy="13" r="3"/>',
  book: '<path d="M12 7v14"/><path d="M3 18a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h5a4 4 0 0 1 4 4 4 4 0 0 1 4-4h5a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1h-6a3 3 0 0 0-3 3 3 3 0 0 0-3-3z"/>',
  laptop:
    '<path d="M18 5a2 2 0 0 1 2 2v8.526a2 2 0 0 0 .212.897l1.068 2.127a1 1 0 0 1-.9 1.45H3.62a1 1 0 0 1-.9-1.45l1.068-2.127A2 2 0 0 0 4 15.526V7a2 2 0 0 1 2-2z"/><path d="M20.054 15.987H3.946"/>',
  shirt:
    '<path d="M20.38 3.46 16 2a4 4 0 0 1-8 0L3.62 3.46a2 2 0 0 0-1.34 2.23l.58 3.47a1 1 0 0 0 .99.84H6v10c0 1.1.9 2 2 2h8a2 2 0 0 0 2-2V10h2.15a1 1 0 0 0 .99-.84l.58-3.47a2 2 0 0 0-1.34-2.23z"/>',
  siren:
    '<path d="M7 18v-6a5 5 0 1 1 10 0v6"/><path d="M5 21a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-1a2 2 0 0 0-2-2H7a2 2 0 0 0-2 2z"/><path d="M21 12h1"/><path d="M18.5 4.5 18 5"/><path d="M2 12h1"/><path d="M12 2v1"/><path d="m4.929 4.929.707.707"/><path d="M12 12v6"/>',
  copy: '<rect width="14" height="14" x="8" y="8" rx="2"/><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"/>',
};
const svg = (name, cls = 'icon') =>
  `<svg class="${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icon[name]}</svg>`;

/** A screenshot in a browser window, at its real size so the page doesn't jump while loading. */
const shot = (image, alt, lang, { eager = false, cls = '' } = {}) => {
  const path = `img/${image}${lang === 'en' && has(`img/${image}-en.jpg`) ? '-en' : ''}.jpg`;
  const [w, h] = sizes[path] ?? [1280, 800];
  return `<figure class="window ${cls}"><div class="window-bar" aria-hidden="true"><span></span><span></span><span></span></div><img src="${asset(path)}" alt="${esc(alt)}" width="${w}" height="${h}" ${eager ? 'fetchpriority="high"' : 'loading="lazy"'} decoding="async"></figure>`;
};
const sizes = Object.fromEntries(
  [...assets.keys()].filter((k) => k.endsWith('.jpg')).map((k) => [k, jpegSize(join(src, k))]),
);

const home = (lang) => (lang === 'nl' ? '/' : '/en/');
const mailto = () => `mailto:${config.email}?subject=${encodeURIComponent('Klasbak')}`;

/** <head> and the top bar, the same on every page. `alternates` are this page in nl and en. */
function top(t, lang, { title, description, alternates, current }) {
  const other = lang === 'nl' ? { lang: 'en', label: 'en' } : { lang: 'nl-BE', label: 'nl' };
  const url = `${config.siteUrl}${alternates[lang]}`;
  const og = has('img/og.jpg') ? `${config.siteUrl}${asset('img/og.jpg')}` : '';
  const base = home(lang);
  return `<!doctype html>
<html lang="${t.lang}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}">
<link rel="canonical" href="${url}">
<link rel="alternate" hreflang="nl-BE" href="${config.siteUrl}${alternates.nl}">
<link rel="alternate" hreflang="en" href="${config.siteUrl}${alternates.en}">
<link rel="alternate" hreflang="x-default" href="${config.siteUrl}${alternates.nl}">
<meta property="og:type" content="website">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(description)}">
<meta property="og:url" content="${url}">
${og ? `<meta property="og:image" content="${og}"><meta name="twitter:card" content="summary_large_image">` : ''}
<meta name="theme-color" content="#0f6e66">
<link rel="icon" href="${asset('icon.svg')}" type="image/svg+xml">
<link rel="preload" href="${asset('fonts/fraunces.woff2')}" as="font" type="font/woff2" crossorigin>
<link rel="preload" href="${asset('fonts/nunito.woff2')}" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="${asset('styles.css')}">
<script src="${asset('main.js')}" defer></script>
</head>
<body>
<a class="skip" href="#main">${esc(t.nav.skip)}</a>

<header class="top">
  <div class="wrap top-inner">
    <a class="brand" href="${base}">${svg('logo', 'brand-mark')}<span>Klasbak</span></a>
    <nav class="nav" aria-label="${esc(t.nav.menu)}">
      <a href="${current ? '' : base}#functies">${esc(t.nav.features)}</a>
      <a href="${current ? '' : base}#video">${esc(t.nav.video)}</a>
      <a href="${current ? '' : base}#privacy">${esc(t.nav.privacy)}</a>
      <a href="${current ? '' : base}#prijs">${esc(t.nav.price)}</a>
      <a href="${current ? '' : base}#vragen">${esc(t.nav.faq)}</a>
    </nav>
    <div class="top-actions">
      <a class="lang" href="${alternates[other.label]}" hreflang="${other.lang}" lang="${other.lang}">${svg('globe')}<span>${esc(t.nav.switchLabel)}</span></a>
      <a class="button button-small" href="${current ? '' : base}#starten">${esc(t.nav.contact)}</a>
    </div>
  </div>
</header>
`;
}

/** The footer, the same on every page. */
function bottom(t, lang, guide, alternates) {
  const other = lang === 'nl' ? { lang: 'en', label: 'en' } : { lang: 'nl-BE', label: 'nl' };
  return `<footer class="footer">
  <div class="wrap footer-inner">
    <div>
      <a class="brand" href="${home(lang)}">${svg('logo', 'brand-mark')}<span>Klasbak</span></a>
      <p>${esc(t.footer.tagline)}</p>
    </div>
    <div>
      <p>${esc(t.footer.by)} ${esc(config.company.name)}<br>${esc(config.company.address)}<br>${esc(t.footer.vat)} ${esc(config.company.vat)}</p>
    </div>
    <div class="footer-links">
      <a href="mailto:${config.email}">${svg('mail')}${esc(config.email)}</a>
      <a href="${guide.path}">${svg('camera')}${esc(guide.link)}</a>
      <a href="${config.github}">${svg('code')}${esc(t.footer.source)}</a>
      <a href="${alternates[other.label]}" hreflang="${other.lang}" lang="${other.lang}">${svg('globe')}${esc(t.nav.switchLabel)}</a>
    </div>
  </div>
  <p class="wrap small footer-note">${esc(t.footer.privacy)}</p>
</footer>
</body>
</html>
`;
}

function homePage(t, guide, lang) {
  const repo = config.github;
  const mail = mailto();
  const alternates = { nl: '/', en: '/en/' };

  const feature = (f, i) => `
    <article class="feature ${i % 2 ? 'feature-flip' : ''}" id="${f.id}">
      <div class="feature-text">
        <p class="kicker">${esc(f.kicker)}</p>
        <h3>${esc(f.title)}</h3>
        <p>${esc(f.text)}</p>
        <ul class="checks">${f.points.map((p) => `<li>${svg('check')}${esc(p)}</li>`).join('')}</ul>
        ${f.video && config[f.video.config] ? `<p class="feature-video"><a href="#${f.video.target}">${svg('play')}${esc(f.video.label)}</a></p>` : ''}${f.guide ? `<p class="feature-video"><a href="${guide.path}">${svg('camera')}${esc(f.guide)}</a></p>` : ''}
      </div>
      <div class="feature-shot">${shot(f.image, f.alt, lang)}</div>
    </article>${f.more ? cards(f.more) : ''}`;

  // Smaller things of one module, as cards below its features.
  const cards = (more) => `
    <h3 class="more-title">${esc(more.title)}</h3>
    <div class="cards cards-${more.items.length % 3 === 0 ? 3 : 4}">
      ${more.items
        .map(
          (m) => `<article class="card">
            <div class="card-shot"><img src="${asset(`img/${m.image}${lang === 'en' && has(`img/${m.image}-en.jpg`) ? '-en' : ''}.jpg`)}" alt="${esc(m.alt)}" loading="lazy" decoding="async"></div>
            <h4>${esc(m.title)}</h4>
            <p>${esc(m.text)}</p>
          </article>`,
        )
        .join('')}
    </div>`;

  // One tile per module, linking to its part of the page.
  const tile = (m) => `<li><a class="module" href="#${m.target}">
      <span class="module-icon">${svg(m.icon)}</span>
      <strong>${esc(m.name)}</strong>
      <span class="module-text">${esc(m.text)}</span>
      <span class="module-tag${m.tag ? ' module-tag-extra' : ''}">${esc(m.tag ?? t.modules.included)}</span>
    </a></li>`;

  // A YouTube video behind a play button with its still (img/<still>.jpg); left out without an id.
  const video = (v) => {
    const id = config[v.config];
    if (!id) return '';
    const image = has(`img/${v.still}.jpg`)
      ? `<img src="${asset(`img/${v.still}.jpg`)}" alt="" loading="lazy" decoding="async">`
      : '';
    return `<figure class="video-card" id="${v.target}">
      <button type="button" class="play" data-youtube="${esc(id)}" data-title="${esc(v.play)}" aria-label="${esc(v.play)}">
        ${image}
        <span class="play-button">${svg('play')}<span>${esc(t.video.playShort)}</span></span>
      </button>
      <figcaption><h3>${esc(v.title)} <span>${esc(v.minutes)}</span></h3><p>${esc(v.text)}</p></figcaption>
    </figure>`;
  };

  return `${top(t, lang, { title: t.meta.title, description: t.meta.description, alternates, current: true })}
<main id="main">
  <section class="hero">
    <div class="wrap hero-inner">
      <div class="hero-text">
        <p class="eyebrow">${esc(t.hero.eyebrow)}</p>
        <h1>${esc(t.hero.title)}</h1>
        <p class="lead">${esc(t.hero.lead)}</p>
        <div class="actions">
          <a class="button" href="${mail}">${svg('mail')}${esc(t.hero.primary)}</a>
          <a class="button button-ghost" href="#video">${svg('play')}${esc(t.hero.secondary)}</a>
        </div>
        <ul class="facts">${t.hero.facts.map((f) => `<li>${svg('check')}${esc(f)}</li>`).join('')}</ul>
      </div>
      <div class="hero-visual">
        ${shot('hero', t.hero.heroAlt, lang, { eager: true, cls: 'hero-desk' })}
        <figure class="phone"><img src="${asset(`img/phone${lang === 'en' && has('img/phone-en.jpg') ? '-en' : ''}.jpg`)}" alt="${esc(t.hero.phoneAlt)}" width="1170" height="2532" fetchpriority="high" decoding="async"></figure>
        <div class="badge" aria-hidden="true">${svg('check')}<div><strong>${esc(t.hero.badge)}</strong><span>${esc(t.hero.badgeText)}</span></div></div>
      </div>
    </div>
  </section>

  <section class="strip" aria-label="Klasbak">
    <ul class="wrap strip-inner">
      ${t.strip.map((s) => `<li><strong>${esc(s.value)}</strong><span>${esc(s.label)}</span></li>`).join('')}
    </ul>
  </section>

  <section class="section" id="functies">
    <div class="wrap">
      <header class="section-head">
        <p class="kicker">${esc(t.modules.kicker)}</p>
        <h2>${esc(t.modules.title)}</h2>
        <p class="lead">${esc(t.modules.lead)}</p>
      </header>
      <ul class="modules">${t.modules.items.map(tile).join('')}</ul>
      ${t.features.map(feature).join('')}
    </div>
  </section>

  <section class="section section-sunken" id="video">
    <div class="wrap">
      <header class="section-head">
        <p class="kicker">${esc(t.video.kicker)}</p>
        <h2>${esc(t.video.title)}</h2>
        <p class="lead">${esc(t.video.lead)}</p>
      </header>
      <div class="videos">${t.video.items.map(video).join('')}</div>
      <p class="small video-note">${esc(t.video.playNote)}</p>
    </div>
  </section>

  <section class="section section-dark" id="privacy">
    <div class="wrap">
      <header class="section-head">
        <p class="kicker">${esc(t.privacy.kicker)}</p>
        <h2>${esc(t.privacy.title)}</h2>
      </header>
      <ul class="privacy">
        ${t.privacy.points.map((p) => `<li><h3>${esc(p.title)}</h3><p>${esc(p.text)}</p></li>`).join('')}
      </ul>
    </div>
  </section>

  <section class="section" id="prijs">
    <div class="wrap">
      <header class="section-head">
        <p class="kicker">${esc(t.price.kicker)}</p>
        <h2>${esc(t.price.title)}</h2>
      </header>
      <div class="prices">
        <article class="price price-main">
          <h3>${esc(t.price.hosted.name)}</h3>
          <p class="amount"><strong>${esc(config.price)}</strong><span>${esc(t.price.hosted.per)}</span></p>
          <p class="small">${esc(t.price.hosted.note)}</p>
          <ul class="checks">${t.price.hosted.points.map((p) => `<li>${svg('check')}${esc(p)}</li>`).join('')}</ul>
          <a class="button" href="${mail}">${svg('mail')}${esc(t.price.hosted.cta)}</a>
        </article>
        <article class="price">
          <h3>${esc(t.price.self.name)}</h3>
          <p class="amount"><strong>${esc(t.price.self.amount)}</strong><span>${esc(t.price.self.per)}</span></p>
          <p>${esc(t.price.self.text)}</p>
          <a class="button button-ghost" href="${repo}">${svg('code')}${esc(t.price.self.cta)}</a>
        </article>
      </div>
    </div>
  </section>

  <section class="section section-sunken" id="starten">
    <div class="wrap">
      <header class="section-head">
        <p class="kicker">${esc(t.start.kicker)}</p>
        <h2>${esc(t.start.title)}</h2>
      </header>
      <ol class="steps">
        ${t.start.steps.map((s) => `<li><h3>${esc(s.title)}</h3><p>${esc(s.text)}</p></li>`).join('')}
      </ol>
      <div class="needs">
        <h3>${esc(t.start.needs)}</h3>
        <ul class="checks">${t.start.needsList.map((n) => `<li>${svg('check')}${esc(n)}</li>`).join('')}</ul>
      </div>
    </div>
  </section>

  <section class="section" id="vragen">
    <div class="wrap narrow">
      <h2>${esc(t.faq.title)}</h2>
      <div class="faq">
        ${t.faq.items.map((f) => `<details><summary>${esc(f.q)}</summary><p>${esc(f.a)}${f.guide ? ` <a href="${guide.path}">${esc(f.guide)}</a>` : ''}</p></details>`).join('')}
      </div>
    </div>
  </section>

  <section class="cta">
    <div class="wrap cta-inner">
      <h2>${esc(t.cta.title)}</h2>
      <p>${esc(t.cta.text)}</p>
      <a class="button button-light" href="${mail}">${svg('mail')}${esc(t.cta.button)} ${esc(config.email)}</a>
    </div>
  </section>
</main>

${bottom(t, lang, guide, alternates)}`;
}

// ---------------------------------------------------------------- the photo guide

/** Text with **bold**; [fields] in the letter are marked to be filled in. */
const rich = (text) => esc(text).replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
/** A numbered marker on the diagram, matching the legend next to it. */
const marker = (n, x, y) =>
  `<g class="dg-marker"><circle cx="${x}" cy="${y}" r="15"/><text x="${x}" y="${y + 6}">${n}</text></g>`;

/**
 * The portrait set-up seen from above. Numbers instead of labels, so the drawing stays readable
 * on a phone; the legend beside it says what they are.
 */
const setupDiagram = (
  b,
) => `<svg class="diagram" viewBox="120 0 400 444" role="img" aria-label="${esc(`${b.caption}: ${b.legend.join(', ')}`)}">
  <rect class="dg-bg" x="140" y="40" width="360" height="18" rx="4"/>
  <polygon class="dg-beam" points="182,230 260,308 320,170"/>
  <polygon class="dg-beam dg-beam-soft" points="465,237 387,315 320,170"/>
  <g transform="translate(221 269) rotate(45)"><rect class="dg-light" x="-55" y="-9" width="110" height="18" rx="4"/><rect class="dg-face" x="-50" y="-9" width="100" height="5" rx="2"/></g>
  <g transform="translate(426 276) rotate(-45)"><rect class="dg-reflector" x="-55" y="-6" width="110" height="12" rx="4"/></g>
  <circle class="dg-stool" cx="320" cy="170" r="24"/><circle class="dg-head" cx="320" cy="170" r="11"/>
  <rect class="dg-cam" x="296" y="378" width="48" height="30" rx="5"/><rect class="dg-cam" x="308" y="364" width="24" height="16" rx="3"/>
  <path class="dg-leg" d="M320 400 284 430M320 400 356 430M320 400v36"/>
  <path class="dg-dim" d="M372 62v80M268 198v170"/>
  <path class="dg-tick" d="M364 62h16M364 142h16M260 198h16M260 368h16"/>
  <text class="dg-dim-label" x="384" y="108">${esc(b.labels.toBackground)}</text>
  <text class="dg-dim-label dg-end" x="256" y="350">${esc(b.labels.toCamera)}</text>
  ${[
    [176, 49],
    [356, 150],
    [164, 212],
    [484, 220],
    [376, 392],
  ]
    .map(([x, y], i) => marker(i + 1, x, y))
    .join('')}
</svg>`;

const blocks = {
  rules: (b) =>
    `<ol class="rules">${b.items.map((r) => `<li><h3>${esc(r.title)}</h3><p>${rich(r.text)}</p></li>`).join('')}</ol>`,
  kit: (b) =>
    `<ul class="kit">${b.items.map((k) => `<li><div><h3>${esc(k.name)}</h3><p>${rich(k.text)}</p></div><span class="kit-price">${esc(k.price)}</span></li>`).join('')}</ul>`,
  tip: (b) =>
    `<aside class="callout callout-tip">${svg('bulb')}<div><h3>${esc(b.title)}</h3><p>${rich(b.text)}</p></div></aside>`,
  note: (b) =>
    `<aside class="callout callout-note">${svg('info')}<div><h3>${esc(b.title)}</h3><p>${rich(b.text)}</p></div></aside>`,
  list: (b) => `<ul class="points">${b.items.map((p) => `<li>${rich(p)}</li>`).join('')}</ul>`,
  settings: (b) =>
    `<figure class="lcd"><dl>${b.items.map((s) => `<div><dt>${esc(s.label)}</dt><dd>${esc(s.value)}</dd></div>`).join('')}</dl><figcaption>${svg('camera')}${esc(b.caption)}</figcaption></figure>`,
  diagram: (b) =>
    `<figure class="diagram-figure">${setupDiagram(b)}<figcaption><p>${esc(b.caption)}</p><ol class="diagram-legend">${b.legend.map((l) => `<li>${esc(l)}</li>`).join('')}</ol></figcaption></figure>`,
  roles: (b) =>
    `<ul class="roles">${b.items.map((r) => `<li><h3>${esc(r.title)}</h3><p>${rich(r.text)}</p></li>`).join('')}</ul>`,
  timeline: (b) =>
    `<ol class="timeline">${b.items.map((s) => `<li><span class="time">${esc(s.time)}</span><p>${rich(s.text)}</p></li>`).join('')}</ol>`,
  steps: (b) =>
    `<ol class="guide-steps">${b.items.map((s) => `<li><h3>${esc(s.title)}</h3><p>${rich(s.text)}</p></li>`).join('')}</ol>`,
  dodont: (b) =>
    `<div class="dodont">${[
      ['do', 'check', b.do],
      ['dont', 'x', b.dont],
    ]
      .map(
        ([cls, mark, side]) =>
          `<section class="${cls}"><h3>${svg(mark)}${esc(side.title)}</h3><ul>${side.items.map((i) => `<li>${rich(i)}</li>`).join('')}</ul></section>`,
      )
      .join('')}</div>`,
  letter: (b, id) =>
    `<figure class="letter"><figcaption><h3>${esc(b.title)}</h3><button type="button" class="copy" data-copy="${id}" data-copied="${esc(b.copied)}">${svg('copy')}<span>${esc(b.copy)}</span></button></figcaption><div class="letter-text" id="${id}">${esc(b.text).replace(/\[([^\]]+)\]/g, '<mark>[$1]</mark>')}</div></figure>`,
  checklist: (b) =>
    `<div class="checklist"><h3>${esc(b.title)}</h3><div class="checklist-groups">${b.groups
      .map(
        (g) =>
          `<section><h4>${esc(g.title)}</h4><ul>${g.items.map((i) => `<li><label><input type="checkbox"><span>${rich(i)}</span></label></li>`).join('')}</ul></section>`,
      )
      .join('')}</div></div>`,
};

function guidePage(t, g, lang) {
  const alternates = { nl: guideNl.path, en: guideEn.path };
  const number = (i) => String(i + 1).padStart(2, '0');
  const section = (s, i) => `
      <section class="guide-section" id="${s.id}" aria-labelledby="${s.id}-title">
        <p class="kicker">${number(i)}</p>
        <h2 id="${s.id}-title">${esc(s.title)}</h2>
        <p class="guide-intro">${rich(s.intro)}</p>
        ${s.blocks.map((b, j) => blocks[b.type](b, `${s.id}-${j}`)).join('\n        ')}
      </section>`;

  return `${top(t, lang, { title: g.meta.title, description: g.meta.description, alternates })}
<main id="main">
  <section class="guide-hero">
    <div class="wrap">
      <p class="eyebrow">${esc(g.hero.eyebrow)}</p>
      <h1>${esc(g.hero.title)}</h1>
      <p class="lead">${esc(g.hero.lead)}</p>
      <ul class="guide-facts">${g.hero.facts.map((f) => `<li><strong>${esc(f.value)}</strong><span>${esc(f.label)}</span></li>`).join('')}</ul>
      <button type="button" class="button button-ghost print">${svg('print')}${esc(g.hero.print)}</button>
    </div>
  </section>

  <div class="wrap guide-layout">
    <nav class="toc" aria-label="${esc(g.toc)}">
      <p class="toc-title">${esc(g.toc)}</p>
      <ol>${g.sections.map((s, i) => `<li><a href="#${s.id}"><span>${number(i)}</span>${esc(s.title)}</a></li>`).join('')}</ol>
    </nav>
    <article class="guide">${g.sections.map(section).join('')}
    </article>
  </div>

  <section class="cta">
    <div class="wrap cta-inner">
      <h2>${esc(g.cta.title)}</h2>
      <p>${esc(g.cta.text)}</p>
      <div class="actions">
        <a class="button button-light" href="${mailto()}">${svg('mail')}${esc(g.cta.button)} ${esc(config.email)}</a>
        <a class="button button-outline-light" href="${home(lang)}#schoolfotos">${esc(g.cta.back)}${svg('arrow')}</a>
      </div>
    </div>
  </section>
</main>

${bottom(t, lang, g, alternates)}`;
}

const pages = [
  ['index.html', homePage(nl, guideNl, 'nl')],
  ['en/index.html', homePage(en, guideEn, 'en')],
  [`${guideNl.path.slice(1)}index.html`, guidePage(nl, guideNl, 'nl')],
  [`${guideEn.path.slice(1)}index.html`, guidePage(en, guideEn, 'en')],
  ['404.html', homePage(nl, guideNl, 'nl')],
];
for (const [file, html] of pages) {
  mkdirSync(dirname(join(dist, file)), { recursive: true });
  writeFileSync(join(dist, file), html);
}
writeFileSync(
  join(dist, 'robots.txt'),
  `User-agent: *\nAllow: /\nSitemap: ${config.siteUrl}/sitemap.xml\n`,
);
writeFileSync(
  join(dist, 'sitemap.xml'),
  `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <url><loc>${config.siteUrl}/</loc></url>
  <url><loc>${config.siteUrl}/en/</loc></url>
  <url><loc>${config.siteUrl}${guideNl.path}</loc></url>
  <url><loc>${config.siteUrl}${guideEn.path}</loc></url>
</urlset>
`,
);
cpSync(join(src, 'icon.svg'), join(dist, 'favicon.svg'));
console.log(`site/dist: ${assets.size} assets, ${pages.length - 1} pages`);

/** Width and height of a JPEG, read from its header. */
function jpegSize(file) {
  const b = readFileSync(file);
  let i = 2;
  while (i < b.length) {
    const marker = b[i + 1];
    const length = b.readUInt16BE(i + 2);
    if (marker >= 0xc0 && marker <= 0xc3) return [b.readUInt16BE(i + 7), b.readUInt16BE(i + 5)];
    i += 2 + length;
  }
  return [1280, 800];
}
