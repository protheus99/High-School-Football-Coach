// Writes the two shared pages that serve every school (docs/DYNAMIC-SCHOOL-PAGES-PLAN.md): public/team_page/index.html
// ("Can you help ... win state?") and public/start/index.html ("what to expect", then New Game). They hold only what is
// the same for every school; public/team-pages/school.js fills them in the visitor's browser from public/school-data/,
// and public/team-pages/team.js runs the buttons' test, the events and the cookie question.
// Run it after changing team.css or school.js: `node scripts/team-pages/build.mjs` (scripts/hub-pages/build.mjs runs it too).
import { execFileSync } from 'child_process';
import { createHash } from 'crypto';
import { mkdirSync, readFileSync, writeFileSync } from 'fs';
import { dirname, join } from 'path';
import { fileURLToPath } from 'url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const SITE = 'https://footballcoachgame.com';

// A file's address changes with its content, so a returning visitor never keeps an old copy
const version = (file) => createHash('sha1').update(readFileSync(join(root, 'public', 'team-pages', file), 'utf8').replace(/\r\n/g, '\n')).digest('hex').slice(0, 8);
const CSS_VERSION = version('team.css');
const JS_VERSION = version('school.js');

// The picture search engines should show for the page: square, so a thumbnail crop keeps the whole logo
const PRIMARY_IMAGE = '<script type="application/ld+json">{"@context":"https://schema.org","@type":"WebPage","primaryImageOfPage":{"@type":"ImageObject","url":"https://footballcoachgame.com/og-image-square.jpg","width":1200,"height":1200}}</script>';

// No canonical, no robots tag and no og:url on the school page: a fixed one would tell search engines and Facebook that
// every school is the same page. school.js adds the school's own. Link previews run no scripts, so every school shares
// one neutral preview. The two data requests start here, before the stylesheet, so the page fills as early as it can.
const ASK = `(function () {
  var q = new URLSearchParams(location.search);
  var clean = function (k) { return (q.get(k) || '').toLowerCase().replace(/[^a-z0-9-]/g, ''); };
  var state = clean('state'), address = clean('school');
  // A missing state's file comes back as a 404, or as the game's own page: both mean there is no such state
  var read = function (file) {
    return fetch('/school-data/' + state + '/' + file + '.json?v=${JS_VERSION}').then(function (r) {
      if (r.status === 404 || !/json/.test(r.headers.get('content-type') || '')) return null;
      if (!r.ok) throw new Error(r.status);
      return r.json();
    });
  };
  window.schoolPage = { state: state, address: address, data: !state ? Promise.resolve({ index: null, cls: null }) : read('index').then(function (index) {
    var file = index && index.schools[address];
    return file ? read(file).then(function (cls) { if (!cls) throw new Error('no class file'); return { index: index, cls: cls }; }) : { index: index, cls: null };
  }) };
  window.schoolPage.data.catch(function () {}); // school.js shows the message
})();`;
const PREVIEW = 'Find your school in Football Coach High School Edition';
const PREVIEW_LINE = 'A high school football video game: take over any program in the country, call the plays on Friday night and win state.';

function shell(start) {
  const title = start ? 'Get ready to coach · Football Coach' : 'Football Coach High School Edition';
  return `<!doctype html>
<html lang="en" data-school-page="${start ? 'start' : 'team'}">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
<title>${title}</title>
<script>
${ASK}
</script>
<meta name="description" content="${PREVIEW_LINE}" />
${start ? '<meta name="robots" content="noindex, follow" />\n' : ''}<link rel="icon" href="/favicon.ico" />
<meta name="theme-color" content="#1E293B" />
<meta property="og:type" content="website" />
<meta property="og:site_name" content="Football Coach High School Edition" />
<meta property="og:title" content="${PREVIEW}" />
<meta property="og:description" content="${PREVIEW_LINE}" />
<meta property="og:image" content="${SITE}/og-image.jpg" />
<meta property="og:image:width" content="1200" />
<meta property="og:image:height" content="630" />
<meta name="twitter:card" content="summary_large_image" />
${PRIMARY_IMAGE}
<link rel="stylesheet" href="/team-pages/team.css?v=${CSS_VERSION}" />
<script type="module" src="/team-pages/school.js?v=${JS_VERSION}"></script>
</head>
<body${start ? ' class="start"' : ''} style="--sc:#334155;--field:#1E293B;--accent:#FBBF24;--edge:#B45309">
<main aria-busy="true">
  <section class="hero wait">
    <p class="hold" role="status"><span>Loading the school…</span></p>
  </section>
  <noscript><p class="why">Football Coach is a high school football video game. This page needs JavaScript. <a href="/">Open Football Coach</a></p></noscript>
</main>
</body>
</html>
`;
}
for (const [dir, start] of [['team_page', false], ['start', true]]) {
  mkdirSync(join(root, 'public', dir), { recursive: true });
  writeFileSync(join(root, 'public', dir, 'index.html'), shell(start));
  console.log(`/${dir}/  (shared)`);
}

// The sitemap and the vendor list follow
execFileSync(process.execPath, [join(root, 'scripts', 'site-map', 'build.mjs')], { stdio: 'inherit' });
