# A school page for every school, without a file per school

Status: plan only (2026-12-12). Nothing is built. Branch `claude/dynamic-school-pages-plan`, based on
`claude/state-class-pages` (v1.28.3, the approved school page layout).

Goal: every school in Football Coach gets its school page (the approved layout of the 5 live pages), at a dynamic
address, because Cloudflare's static hosting allows 20,000 files per deploy and a page plus a start page for every
school would be about 27,000 files.

This plan replaces the address and serving parts of `docs/SCHOOL-CONTENT-PLAN.md` (§3.3, branch
`claude/school-content-plan-a37f31`) and decisions D1–D4 of `docs/SCHOOL-PAGES-SCALE-REVIEW.md` (v1.21 working tree).
The outlook page (`/forecast/`) and in-season results stay in those documents; they are not part of this plan.

## The recommendation in one paragraph

Keep the addresses the site already uses (`/texas/cypress-lakes/`) and let a small Worker script inside the game's
own Cloudflare Worker draw the page whenever no file matches. The page comes out as finished HTML, the same as the
5 live pages, so search engines and link previews read it without running scripts. The numbers come from one data
file per class, written by the same weekly build that writes the class pages, from the same 10,000-season run, and
deployed with them, so a school page can never disagree with its class page. Static files keep winning: the game,
the state pages and the class pages are served exactly as today, and the Worker only runs for school pages. The 5
live pages keep their addresses. Every school is linked and reachable as soon as this ships; search engines are let
in by waves of whole classes.

---

## 0. Where things stand (measured 2026-12-12)

| Fact | Value |
| --- | --- |
| Schools in the game's data (`src/data/teams/*.json`) | **13,487** in 51 files (the brief's 13,385 is from November) |
| Files in `dist` today | 559 |
| Static file limit per deploy | 20,000 on the free plan, 100,000 on paid (Cloudflare limits page, checked today) |
| Live school pages | 5 static folders: `/alabama/thompson/`, `/georgia/valdosta/`, `/california/folsom/`, `/florida/jupiter/`, `/texas/cypress-lakes/`, each with `start/` |
| School pages listed as planned (`scripts/site-map/pages.mjs`) | 1,232: the top classes plus New Jersey's Non-Public A |
| Schools the class pages already name | 7,212 (bold text, a link only for the 5 live pages); 6,275 appear on no class page |
| Schools in a class with no districts on file | 1,152 (Colorado, Iowa, Maine, …) |
| Names that clash inside a state | **79 schools in 35 groups** (Ohio's four Springfields, Iowa's Wests, Easts and Norths) |
| School name slug equal to the id tail (`team_<state>_` removed) | 13,408; of the other 79, 73 are clashing schools and 6 are odd ids |
| Ids without the state in them (`team_garland_high`) | 925 (the original Texas and early state worlds) |
| No mascot / no short name / no city / colors not confirmed | 458 / 6,446 / 292 / see the scale review |
| Button names over 16 letters, after dropping " High" and " High School" when there's no short name | 0 |
| Schools in classes too small for a class page (under 6 schools) | 23 |

How New Game opens a school today: `parseTeamLink` (`src/sim/teamLink.ts`) only accepts schools from the bundled top
classes, the scenario programs and the 5 team pages. Everyone else falls back to the title screen. But New Game
itself already loads every school in the country (`loadProgramIndex`, `src/data/schoolIndex.json`) and opens the
linked school from that list by state and name (`NewGameScreen.tsx`, the `link` effect), with the right job from
`groupOf()`. So the reach problem sits in one function, not in New Game.

How Cloudflare routes today (`wrangler.jsonc`: assets only, `not_found_handling: single-page-application`): a file
that matches is served; anything else gets the game's `index.html` with a 200. Checked in Cloudflare's docs today: if
a Worker script is added while that setting stays, **browser visits** (navigation requests) to a missing path still get
`index.html` without the Worker running, while crawlers' requests reach the Worker. Visitors and search engines
would see different pages. So the setting has to change with the Worker (§1.3).

---

## 1. The address

### 1.1 Two ways compared

| | **A. Clean path drawn by a Worker** (recommended) | B. One shared page filled in the browser |
| --- | --- | --- |
| Address | `/texas/cypress-lakes/` (same as today) | `/team_page/?state=texas&school=cypress-lakes` |
| What answers | A Worker script in the game's own Worker, only when no file matches | One static HTML file; its script reads the address and fetches the class's data |
| What search engines get | The finished page: title, description, canonical, robots tag, breadcrumbs, links | An empty shell first. Google renders scripts later and less often; other engines less reliably |
| Staged indexing | Per school: the Worker writes `noindex, follow` until the school's wave opens | Weak: one file carries one robots tag for 13,487 schools; Google warns against changing robots tags with scripts |
| Link previews (iMessage, Facebook, X, Discord) | The school's own title and description | The same generic preview for every school (previews run no scripts) |
| Wrong school | A real 404 | A 200 "not found" message, which search engines count as a soft 404 |
| The 5 live pages | Same addresses, nothing to redirect | 301 redirects to new addresses; already-indexed pages start over |
| Class page links | Unchanged form (`/texas/<school>/`), already in `pages.mjs` and the breadcrumbs | All change to the query form |
| Cost | Worker requests: free plan 100,000 a day; only school pages count | None |
| Risk | Server code: a bug breaks school pages (not the game, state or class pages, which stay static files) | A script bug blanks every school page for every visitor |

A third shape, a Worker drawing the query address (`/team_page/?…`), gets A's search benefits but keeps B's address
change and the redirects of the 5 live pages, for no gain.

**Recommendation: A.** The point of these pages is search visibility; B gives that up for every school. A keeps the
address style the site already ranks with, and the 5 indexed pages don't move. The earlier plan picked the query
form (2026-11-20) when school pages and their data were thought of as a separate "landing page" for ads. Since then
the approved school page carries the 2027 preview and links, and it is the page meant for search, so path addresses
fit better. The earlier plan itself recommended that a Worker, not the browser, fill the pages.

### 1.2 The school part of the address, and the 79 clashes

Rule (recommended): **the school's name slug** (`cypress-lakes`), as today. When the name clashes inside its state,
**the school's id tail** (`springfield-holland`, `booker-t-washington-pensacola`), which already carries its city.
Written once into a frozen list, `scripts/data/school-slugs.json` (id → address, about 75 entries: only the schools
whose address isn't their name slug), so an address never changes once published: a school added later with a
clashing name takes the city, never the school that was there first.

Why not the pure id tail (scale review D1): the two agree for 13,408 schools. Where they differ, the id tail is worse:
925 ids have no state in them, which gives one real collision (Florida's two Seminoles: `team_seminole` and
`team_florida_seminole` both become `seminole`), and some ids are odd (`/california/high/` for California High,
`/new-jersey/west-orange-high-school/`). The name slug is also what fans type.

- In 4 of the 35 clash groups one school's id has no city; it keeps the plain address (`/ohio/springfield/` =
  Springfield, Springfield; `/iowa/washington/` = the 3A Washington, which has no city on file) and the others take
  their city. In the other 30 groups (Iowa's Wests, Easts and Norths, 27 Ohio names) every id already carries the city,
  so every school takes it and nobody holds the plain address. Florida's two Seminoles (whose ids both end in
  `seminole`) both take their city by hand in the frozen list: 73 + 2 schools off their name slug.
- A plain address nobody holds (`/ohio/north/`) answers with the 404 page, which lists the state's schools of that
  name (part of the 404 page's mockup). Search engines only ever see the full addresses.
- One check, in a test run by CI: every address is unique in its state, never equal to a class page's folder
  (`class-6a`, `tapps-division-i`) or a reserved word (`start`, `school-data`), and lowercase letters, digits and
  hyphens only. `pages.mjs` already throws on a school/class clash; the same rule moves into the shared module.
- The game, the page builder and the Worker all read the address from one shared function
  (`addressSlug(state, name, id)`, in a plain JS module both Node and the game can import).

### 1.3 How the Worker fits into the deploy

- `wrangler.jsonc` gets `"main": "worker/index.js"` and `not_found_handling` changes from `single-page-application`
  to the default (`none`), so every request that matches no file reaches the Worker, browsers and crawlers alike.
- Files still win: a request that matches a file never runs the Worker (Cloudflare's default). The game (`/`), its
  assets, the state and class pages, the sitemaps and the data files stay static and free.
- The Worker answers:
  - `/<state>/<school>/`: the school page (§2). `/<state>/<school>/start/`: its "what to expect" step (`noindex`).
  - `/<state>/<school>` without the slash, or with capitals: 301 to the clean address.
  - A state folder with an unknown school: a real 404 page (`noindex`) with a link to the state page. Needs a mockup.
  - Any other unknown path: the game's `index.html`, as today (decision 9).
- Pages carry `Cache-Control` for a day at the edge plus the build id in an `ETag`; the weekly deploy changes the
  build id, so no cache purge is needed.
- The 5 static school folders are deleted in the same release (a static file would hide the Worker's page). A test
  compares the Worker's HTML for those 5 with the last static build, so nothing changes by accident.
- Local preview: `npx wrangler dev` serves `dist` plus the Worker (the Vite dev server doesn't run it); a
  `.claude/launch.json` entry for it, for the phone-width browser checks.

---

## 2. Where each page's content comes from

### 2.1 The layout: the approved one, unchanged

The same page as the 5 live ones (approved 2026-12-12): no logo, the headline and the "Coach X now" button on the
first screen, the story card, "You can do it.", "Where the {mascot} play", "2027 preview" (label, lead-in, four
tiles, the note in the user's words), "Beat the odds." with the second button, the fine print. Same `team.css` and
`team.js`.

### 2.2 The numbers: one file per class, from the class pages' run

`scripts/hub-pages/build.mjs` already plays every class 10,000 times and already holds every school's playoff, district
title and state title chances, rank and typical record (`c.teams`). Today it writes cards for the 5 pages only
(`scripts/team-pages/cards.json`). Instead it writes them for every school:

- `public/school-data/<state>/<class-folder>.json`, one per class (321 files): the class's names and link, its
  districts, and per school: address, name, headline name, button name, city, mascot, colors, job group, legend
  marker, and the four tile numbers. About 250 bytes a school: the biggest file (California's Southern Section, 377
  schools) is near 100 KB.
- `public/school-data/<state>/index.json` (51 files): address → class file, plus which classes are open to search
  engines (§3.3).
- `public/school-data/meta.json`: the build day and the stylesheet's version, the only thing that changes every week
  when the data doesn't (so the weekly commit stays small).
- About 373 new files in all: `dist` goes from 559 to about 930, far under 20,000, and adding a school adds none.

The weekly job (`.github/workflows/state-pages.yml`) needs no change: it runs the same build, which writes these
files with the class pages, commits to `main`, and Cloudflare deploys the data and the Worker together. A school
page and its class page always come from the same run and the same deploy.

Why not D1, the database the scale review recommended: it was sized for outlook pages that change every weekend in
season without a game release. These pages change when the class pages do, and the class pages are already static
files rebuilt by the weekly job. Shipping the data with the site keeps one pipeline and no extra secrets. D1 comes
back if the in-season outlook needs updates between deploys.

### 2.3 How the Worker draws a page

1. Look up the state from the first path part (the 51 state folders), then the school in the state's `index.json`.
2. Read the class file through the assets binding. Both files are kept in memory for the life of the Worker
   instance, so most requests read nothing. The largest parse is about 100 KB, around 1 ms, well within the free
   plan's 10 ms of CPU per request.
3. Fill the template. The HTML builder moves out of `scripts/team-pages/build.mjs` into `worker/schoolPage.js`, a
   plain module with no Node calls, used by the Worker and by the tests. The 5 hand-written stories (the `TEAMS` list)
   move into `worker/stories.js` as overrides.

### 2.4 The words on 13,482 pages without hand-written stories

The headline, the story card (heading, legacy line, push line) and the button need words for every school. Built from
the same `groupOf()` the game uses to open the school (Powerhouse, Contender, Reclaiming the Crown, Rebuild), so a page
never pitches a different job from the one New Game opens (the Cypress Lakes and Jupiter mismatch in the scale review).
Line sets per group rotate by school, like New Game's descriptions (`src/sim/schoolDescription.ts`,
`src/data/schoolDescriptionLines.ts`), so neighbors in a district don't read alike. The legends (the scenario programs) keep their
hand-written lines.

| Gap | Page fallback |
| --- | --- |
| No mascot (458) | "Where {short} plays" instead of "Where the {mascot} play"; the headline uses the school name |
| Colors not confirmed | The neutral theme; never invented colors |
| No short name (6,446) | The name without " High" / " High School" (0 are over 16 letters after that) |
| No district (1,152) | "Where they play" names the class and the classmates nearest in the forecast (decision 6) |
| No class page (23 schools in classes under 6) | No class link; the state page link instead, and `noindex` |
| Likely duplicate (Evergreen Park, listed in two Illinois classes) | `noindex` until a person checks it |

These words appear on thousands of pages, so they need a mockup with real samples from each group and each gap
before building. The layout itself is already approved.

---

## 3. Links and search engines

### 3.1 Class pages link every school

`schoolLink` in `scripts/hub-pages/build.mjs` links only schools with a static page (`teamPageExists`). It changes to
link every school by its address from §1.2. That turns the 7,212 bold names on class pages (top 25, district races,
most likely playoff teams, the comparison paragraphs) into links. The homepage → state → class → school order stays:
the homepage and state pages still don't link schools.

### 3.2 "Where they play" links the whole district

The card's district list already links each school that has a page. With every school served, every district mate is
a link. Between the two, every school in a district is at most two clicks from its class page (a named school, then
its district card), which reaches the 6,275 schools no class page names. The 267 schools that are in no district and
on no class page are reached through their classmates' cards (decision 6) and the sitemap.

### 3.3 Search engines let in by waves, the same way the class pages were

The user's worry is a spam or scaled-content penalty for 13,487 similar pages. The safeguards:

- **Every school page is served and linked at once, but carries `noindex, follow`** until its class's wave opens.
  Visitors and players can use every page; search engines follow the links but leave the pages out of results.
- **Waves open whole classes**, so a class page's links lead to pages that are all in, or all out. The list lives in
  `scripts/hub-pages/indexing.json` as a second block (`schools`: `everyDays`, `waveSize`, `opened`, `next`, plus a
  `hold` switch that stops the waves). The weekly job opens the next wave when it's due, as it does for states.
- **Suggested pace:** wave 1 is the top classes (about 1,230 schools, the planned list in `pages.mjs`). Then a 4-week
  watch in Search Console (Pages report: indexed vs "Crawled - currently not indexed"). If most are indexed, about 1,500
  schools every 14 days, bigger classes first: all classes in by early July 2027 if wave 1 opens in February, ahead
  of preseason searches. If many sit in "Crawled - currently not indexed", set `hold` and add content before going on.
- **Sitemaps** list only opened school pages, in the state sitemaps that exist (`public/sitemaps/<state>.xml`;
  Texas at 1,190 schools is far under the 50,000 limit). `pages.mjs` takes the school list from the data files
  instead of looking for folders: a school is live once it's in the data, indexed once its class is opened.
  `docs/site-pages.csv` grows to about 27,000 rows; `public/vendor-pages.json` lists indexed pages only, so it doesn't
  carry 13,000 noindex entries.
- **Start steps** (`/<state>/<school>/start/`) stay `noindex` and out of the sitemap, as today.
- **Different facts on each page:** the four tiles, the district paragraph and the job group differ per school; the
  copy rotation (§2.4) keeps neighbors apart. A test fails the build if two schools in one class get the same story
  lines.

---

## 4. New Game opens any school from its page

- `parseTeamLink` stops checking schools against the bundled top classes. It checks the state (the 51 state slugs,
  plus two-letter codes for later), keeps the `src` and `v` tracking values, and returns the school's address.
- `NewGameScreen`'s `link` effect finds the school in the program index it already loads by
  `addressSlug(state, name, id)` instead of the exact name. The job comes from `groupOf()` as it does today, and
  `startCareer` already loads the state's team file before building the world.
- Old links keep working: their slugs are the same addresses (`?state=texas&school=cypress-lakes`).
- An address that matches no school opens New Game's home with nothing picked, instead of the title screen.
- The 5 live pages and the scenario lists no longer need to be bundled into the link reader (`teamPages.json`,
  `TOP_CLASSES` imports leave `teamLink.ts`).
- Tests: every one of the 13,487 schools' button addresses resolves back to that school, and its job matches the
  group the page pitched.

---

## 5. Build order

1. **Addresses:** `addressSlug` and the frozen `school-slugs.json`, with the uniqueness test. Behind the scenes, no
   visible change.
2. **New Game reach** (§4). Can ship on its own: links to any school work before the pages exist.
3. **Data files** written by the hub build (§2.2), replacing `cards.json`.
4. **Template module and the Worker** (§1.3, §2.3), with tests that draw every school's page: unique addresses, no
   "undefined", button names within 16 letters, robots tag per wave, the 5 pages unchanged.
5. **Copy for every school** (§2.4), after its mockup is approved.
6. **Links and waves** (§3): class pages and district cards link every school; the `schools` waves block; sitemaps.
7. **Release:** delete the 5 static folders in the same version. On the live site check: the 5 old addresses, 50
   random schools in 10 states (200, right school, right numbers against the class page), an unknown school (404),
   a missing slash (301), and the Worker's request count in the Cloudflare dashboard after a week.

Rollback: revert the release. The class pages and the game are untouched static files either way.

## 6. Costs and limits

- Worker requests: only school pages, start steps and unknown paths count. Free plan: 100,000 a day. Crawling
  13,487 pages over weeks plus visitors stays far under that at first. Workers Paid ($5 a month, 10 million requests)
  when daily requests pass about 50,000 (decision 10).
- CPU: about 1–2 ms on a cold instance, less after; the free plan allows 10 ms.
- Files: about 930 per deploy, whatever the number of schools.

## 7. Not in this plan

The outlook page (`/forecast/`, game-by-game forecasts, the preview cover), share images, real schedules and in-season
results stay in `docs/SCHOOL-CONTENT-PLAN.md` and the scale review. The same Worker can draw them later at an address
under the school's (for example `/texas/cypress-lakes/2027/`), decided then.

---

## Decisions for you

Asked one at a time, in this order (1–3 settle the foundation; the others can wait until their step).

1. **Address and who draws the page:** clean paths drawn by a Worker inside the game's own Worker
   (`/texas/cypress-lakes/`, recommended), or one shared page filled in the browser (`/team_page/?state=…&school=…`)?
2. **Clashing names:** the name slug, and for the 79 clashing schools the id tail with the city
   (`/ohio/springfield-holland/`), frozen once published (recommended); in the 4 groups where one id has no city, that
   school keeps the plain address, and an unclaimed plain address shows the 404 page listing the namesakes. Or every
   clashing school takes its city, even those 4?
3. **Where the numbers live:** data files shipped with the site, refreshed by the weekly job with the class pages
   (recommended), or a database (D1) refreshed apart from deploys?
4. **Words for 13,482 schools:** generated per job group with rotating lines, the legends hand-written
   (recommended; mockup of samples before building)?
5. **Class pages link every school as soon as the pages exist,** noindex ones included (recommended), or only schools
   whose class is open to search engines?
6. **Schools with no district (1,152):** "Where they play" names the class and its 4–6 nearest classmates in the
   forecast (recommended), or the class only?
7. **Waves for school pages:** top classes first (about 1,230), a 4-week Search Console watch, then about 1,500
   schools every 14 days, whole classes, with a `hold` switch (recommended)? Or another size or pace, or each wave
   opened by hand?
8. **The start step for every school** (`/<state>/<school>/start/`, keeps the running page-or-direct test,
   recommended), or end that test and send the button straight to New Game?
9. **Unknown addresses outside the state folders:** keep serving the game, as today (recommended for now), or a real
   404 page?
10. **Workers Paid ($5 a month):** stay on the free plan and switch when daily Worker requests pass about 50,000
    (recommended), or switch at release?
