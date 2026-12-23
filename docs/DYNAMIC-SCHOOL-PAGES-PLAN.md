# A school page for every school, without a file per school

Status: plan only (2026-12-12, finished 2026-12-14), every decision made, the words mockup approved (choices A–H) and
each page's metadata decided (§3.4). Nothing is built. Branch `claude/dynamic-school-pages-plan`, based on
`claude/state-class-pages` (v1.28.3, the approved school page layout).

Goal: every school in Football Coach gets its school page (the approved layout of the 5 live pages), at a dynamic
address, because Cloudflare's static hosting allows 20,000 files per deploy and a page plus a start page for every
school would be about 27,000 files.

This plan replaces the address and serving parts of `docs/SCHOOL-CONTENT-PLAN.md` (§3.3, branch
`claude/school-content-plan-a37f31`) and decisions D1–D4 of `docs/SCHOOL-PAGES-SCALE-REVIEW.md` (v1.21 working tree).
The outlook page (`/forecast/`) and in-season results stay in those documents; they are not part of this plan.

**Decided (user, 2026-12-12): the query page.** Every school's page is one shared page, `/team_page/`, and the address
says which school it shows: `/team_page/?state=texas&school=cypress-lakes`. The page fills itself in the browser. No
server code: the site stays a plain static deploy. (The other option, clean paths like `/texas/cypress-lakes/` drawn
by a Worker, was turned down; the comparison is kept in §1.1 for the record.)

## The plan in one paragraph

One static page, `/team_page/index.html`, holds the approved layout. Its script reads `state` and `school` from the
address, fetches that class's data file, and fills in the school: headline, button, story, "Where they play", the
2027 preview. The numbers come from one data file per class, written by the same weekly build that writes the class
pages, from the same 10,000-season run, and deployed with them, so a school page never disagrees with its class page.
A shared start step, `/start/`, works the same way. The 5 live pages move to their new addresses with permanent
redirects. Every school page is open to search engines from the release: linked from the class pages and district
cards, and listed in the sitemaps (user, 2026-12-12: no waves).

---

## 0. Where things stand (measured 2026-12-12)

| Fact | Value |
| --- | --- |
| Schools in the game's data (`src/data/teams/*.json`) | **13,487** in 51 files (the brief's 13,385 is from November) |
| Files in `dist` today | 559 |
| Static file limit per deploy | 20,000 on the free plan, 100,000 on paid (Cloudflare limits page, checked today) |
| Live school pages | 5 static folders: `/alabama/thompson/`, `/georgia/valdosta/`, `/california/folsom/`, `/florida/jupiter/`, `/texas/cypress-lakes/`, each with `start/` |
| School pages listed as planned (`scripts/site-map/pages.mjs`) | 1,232 at path addresses: the top classes plus New Jersey's Non-Public A |
| Schools the class pages already name | 7,212 (bold text, a link only for the 5 live pages); 6,275 appear on no class page |
| Schools in a class with no districts on file | 1,152 (Colorado, Iowa, Maine, …) |
| Names that clash inside a state | **79 schools in 35 groups** (Ohio's four Springfields, Iowa's Wests, Easts and Norths) |
| School name slug equal to the id tail (`team_<state>_` removed) | 13,408; of the other 79, 73 are clashing schools and 6 are odd ids |
| Ids without the state in them (`team_garland_high`) | 925 (the original Texas and early state worlds) |
| No mascot / no short name / no city | 458 / 6,446 / 292 |
| Button names over 16 letters, after dropping " High" and " High School" when there's no short name | 0 |
| Schools in classes too small for a class page (under 6 schools) | 23 |

How New Game opens a school today: `parseTeamLink` (`src/sim/teamLink.ts`) only accepts schools from the bundled top
classes, the scenario programs and the 5 team pages. Everyone else falls back to the title screen. But New Game
itself already loads every school in the country (`loadProgramIndex`, `src/data/schoolIndex.json`) and opens the
linked school from that list by state and name (`NewGameScreen.tsx`, the `link` effect), with the right job from
`groupOf()`. So the reach problem sits in one function, not in New Game.

How Cloudflare serves it: static files ignore everything after the `?`, so `/team_page/?state=…&school=…` always
serves `public/team_page/index.html`. `wrangler.jsonc` doesn't change (assets only,
`not_found_handling: single-page-application`).

---

## 1. The address

### 1.1 The two options (decided: B)

| | A. Clean path drawn by a Worker | **B. One shared page filled in the browser** (chosen) |
| --- | --- | --- |
| Address | `/texas/cypress-lakes/` | `/team_page/?state=texas&school=cypress-lakes` |
| What answers | A Worker script, when no file matches | One static HTML file; its script reads the address and fetches the class's data |
| Server code | Yes | None |
| What search engines get | The finished page | The shell first; Google runs the script and indexes the filled page later; other engines less reliably |
| Per-school robots tag | In the HTML | Only through the script (§3.3) |
| Link previews (iMessage, Facebook, X, Discord) | The school's own title | The same preview for every school (previews run no scripts) |
| Wrong school | A real 404 | A "not found" message on a 200 page, with `noindex` added by the script |
| The 5 live pages | Same addresses | 301 redirects to the new addresses |
| Cost | Worker requests (free plan 100,000 a day) | None |

**Later, without changing any address:** if link previews or slow indexing turn out to matter, a Worker can be put in
front of `/team_page/*` (`run_worker_first`) to send the same page already filled. The addresses, data files and
template stay as they are. Not part of this plan.

### 1.2 The parts of the address

`/team_page/?state=texas&school=cypress-lakes`, plus optional tracking values the page and the game already use
(`src` is set by the page itself; `v` and `flow` as today's `team.js`).

- **`state`:** the state's folder name, the same as the state pages and today's game links (`texas`,
  `north-carolina`, `district-of-columbia`). Not two-letter codes (user, 2026-12-12).
- **`school`:** the school's name slug (`cypress-lakes`), as today. When the name clashes inside its state, the
  school's id tail, which already carries its city (`springfield-holland`, `booker-t-washington-pensacola`). Written
  once into a frozen list, `scripts/data/school-slugs.json` (id → address, about 75 entries: only the schools whose
  address isn't their name slug), so an address never changes once published: a school added later with a clashing
  name takes the city, never the school that was there first.
- **One address per school for search engines:** the page's canonical is always `state` then `school`, nothing else,
  in that order. Ads and posts can add tags (`v=ig_clip_0907`) without making copies. The shell itself has **no**
  canonical in its HTML (a fixed one would tell search engines that every school is the same page); the script adds
  the school's own.

Why the name slug and not the pure id tail (scale review D1): the two agree for 13,408 schools. Where they differ, the
id tail is worse: 925 ids have no state in them, which gives one real collision (Florida's two Seminoles:
`team_seminole` and `team_florida_seminole` both become `seminole`), and some ids are odd (`high` for California High,
`west-orange-high-school`). The name slug is also what fans type.

- In 4 of the 35 clash groups one school's id has no city; it keeps the plain name (`school=springfield` = Springfield,
  Springfield; Iowa's `school=washington` = the 3A Washington, which has no city on file) and the others take their
  city. In the other 30 groups (Iowa's Wests, Easts and Norths, 27 Ohio names) every id already carries the city, so
  every school takes it and nobody holds the plain name. Florida's two Seminoles both take their city by hand in the
  frozen list: 73 + 2 schools off their name slug.
- A plain name nobody holds (`state=ohio&school=north`) shows the "not found" message listing the state's schools of
  that name.
- One check, in a test run by CI: every address is unique in its state and uses lowercase letters, digits and hyphens
  only.
- The game, the page builder and the page's script read the address from one shared function
  (`addressSlug(state, name, id)`), in a plain JS module that Node, the game and the browser page can all import.

### 1.3 The files

- `public/team_page/index.html`: the shell. It carries the layout's frame, the stylesheet, a neutral title
  ("Football Coach High School Edition"), no canonical, and the script. The first data request starts in the
  `<head>`, so the page fills as early as possible.
- `public/start/index.html`: the shared "what to expect" step (`/start/?state=…&school=…`), always `noindex`.
- `public/team-pages/school.js`: the template (a function from a school's data to the page's HTML, no browser calls
  inside it, so the tests run it in Node) plus the code that fetches the data and puts the page in place.
- `team.css` and `team.js` stay. `team.js` reads its values (state, school, job) from the filled page as it does now.
- `public/_redirects` (Cloudflare reads it for static sites; check that it works with this Worker assets setup before
  relying on it): `/georgia/valdosta/` → `/team_page/?state=georgia&school=valdosta` (301), the same for the other 4 and
  their `start/` steps. The 5 static folders are deleted in the same release.
- `robots.txt` must keep `/team_page/`, `/team-pages/` and `/school-data/` open: Google needs the script and the data
  files to see the filled page.

### 1.4 The first screen

The approved rule is that the button shows as the page opens on a phone. With the page filled by a script there is a
short wait for the data. To keep that wait short: the data request starts in the `<head>`; the shell already shows the
frame (the field color stays neutral until the school's colors arrive, the headline space is held so nothing jumps);
the class's data file is small (§2.2) and cached by the browser for the day. Measured at build on a throttled phone
profile, with a target of under half a second on 4G. If the data fails to load, the page says so and offers the
button to New Game anyway.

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
  schools) is near 100 KB before compression.
- `public/school-data/<state>/index.json` (51 files): address → class file, plus any class closed to search engines
  (empty unless the safety switch in §3.3 is used). Texas, the biggest, is about 25 KB.
- `public/school-data/meta.json`: the build day and the stylesheet's version, the only thing that changes every week
  when the data doesn't (so the weekly commit stays small).
- About 373 new files plus the two shared pages: `dist` goes from 559 to about 930, far under 20,000, and adding a
  school adds none.

The weekly job (`.github/workflows/state-pages.yml`) needs no change: it runs the same build, which writes these
files with the class pages, commits to `main`, and Cloudflare deploys them together. A school page and its class page
always come from the same run and the same deploy.

The scale review's database (D1) needed a Worker to read it; with the page filled in the browser, data files are the
only fit, and they keep one pipeline with no extra secrets.

### 2.3 How the page fills itself

1. Read `state` and `school` from the address (lowercased). Unknown state: the "not found" message.
2. Fetch the state's `index.json`, find the class file, fetch it. (Both are cached by the browser.)
3. Fill the template: the title, description, canonical, robots tag (§3.3), the breadcrumbs for search engines, the
   page itself. The 5 hand-written stories (today's `TEAMS` list in `scripts/team-pages/build.mjs`) move into the data
   as overrides; `scripts/team-pages/build.mjs` no longer writes pages.
4. Unknown school: the "not found" message with a link to the state page (and the namesakes, §1.2), plus `noindex`.
   Needs a mockup.

### 2.4 The words on 13,482 pages without hand-written stories

The headline, the story card (heading, legacy line, push line) and the button need words for every school. Built from
the same `groupOf()` the game uses to open the school (Powerhouse, Contender, Reclaiming the Crown, Rebuild), so a page
never pitches a different job from the one New Game opens (the Cypress Lakes and Jupiter mismatch in the scale review).
Line sets per group rotate by school, like New Game's descriptions (`src/sim/schoolDescription.ts`,
`src/data/schoolDescriptionLines.ts`), so neighbors in a district don't read alike. The legends (the scenario
programs) keep their hand-written lines.

| Gap | Page fallback |
| --- | --- |
| No mascot (458) | "Where {short} plays" instead of "Where the {mascot} play"; the headline uses the school name |
| Colors not confirmed | The neutral theme; never invented colors |
| No short name (6,446) | The name without " High" / " High School" (0 are over 16 letters after that); every longer name has a short name (choice D) |
| No district (1,152) | "Where they play" names the class and its 4–6 classmates nearest in the forecast (decision 6) |
| No class page (23 schools in classes under 6) | No class link; the state page link instead |
| Likely duplicate (Evergreen Park, listed in two Illinois classes) | Kept out of search until a person checks it |

These words appear on thousands of pages, so they need a mockup with real samples from each group and each gap
before building. The layout itself is already approved.

Mockup (2026-12-12, approved 2026-12-14 with choices A–H below): canvas "School page words for every school (mockup)",
https://claude.ai/artifact/QdWSqV8Ybyc4VJxRSBQ6tS. Seven real schools (Powerhouse, Contender, Reclaim, Rebuild, no
mascot/colors/city, no district, clashing name), one district's eight story cards side by side, and the "not found"
page, all filled from the game's data and the class pages' run. Found while making it:

- 1,679 Contenders are Long shots in the 2027 forecast, so the mockup takes the story heading from the 2027 label
  and the closing question from the job (21 new heading lines; the opening, local-fact and job lines are New Game's).
- 2,697 names are over 16 letters, and the data's short names are scoreboard abbreviations ("Cent. Tusc."), so the
  button uses the mascot instead ("Coach the Bears now"), or "Coach them now". (Changed by choice D: the short name.)
- About 199 mascots are singular or cut off in the data ("Blue Devil", "Golden Torn.", "Flying Dutchm").
- Ohio's playoff regions list up to 24 schools; the mockup names 8 and counts the rest.
- Today's cards say "the Region 6" for Ohio; the mockup writes "Region 6".

Mockup choices (A–H on the canvas's note), decided one at a time:

- **A (user, 2026-12-12):** the story heading follows the school's 2027 label (Favorite, Contender, Dark horse, Long
  shot); the closing question follows the job the game opens. So the page never argues with its preview card or with
  New Game.
- **B (user, 2026-12-12):** the story reuses New Game's lines (`src/data/schoolDescriptionLines.ts`: opening, one local
  fact, the job question), so a school reads the same on its page and its New Game card. The only new lines are the
  21 headings (5–6 per 2027 label), kept beside them in the same file.
- **C (user, 2026-12-12):** a district with more than 8 other schools names 8 of them and counts the rest ("and 16
  more schools"). The 8 are the district mates nearest the school in the 2027 forecast, not the first 8 in the list
  (the mockup shows the first 8): that way each card names a different 8 and every school in a long district is
  still linked from some of its mates' cards (§3.2).
- **D (user, 2026-12-12):** the button names the school up to 16 letters ("Coach Forney now"); a longer name uses the
  data's short name ("Coach Cent. Tusc. now", "Coach Hewitt-T now"), not the mascot. All 2,697 long names have a short
  name of 16 letters or fewer, so no other fallback is needed. The story text keeps the full name.
- **E (user, 2026-12-12):** a school whose name clashes in its state puts its town in the headline ("Can you help
  Springfield High School in Holland win state?") and in the page title, so a visitor from search sees which one it
  is. A clashing school with no town on file (Iowa's 3A Washington, which holds the plain address) keeps the name
  alone.
- **F (user, 2026-12-12):** the Cypress Lakes and Jupiter pages get new hand-written stories that pitch the job the
  game opens them as (Reclaiming the Crown), and a test fails any page whose pitch differs from `groupOf()`. Approved
  by the user on 2026-12-12 (no claims about real seasons; the game's view only):
  - Cypress Lakes: "Cypress Lakes has the numbers. Now it needs the wins." / "The Spartans line up in Class 6A, the
    biggest stage in Texas, at a school big enough to take on anyone. Friday nights haven't caught up yet." /
    "Wake up the Spartans."
  - Jupiter: "Jupiter is too big to stay quiet." / "The Warriors play in Florida's biggest class, with the hallways
    and the crowd to match anyone in the state. In Football Coach, they're a giant waiting to wake up." /
    "Make the Warriors the team everyone fears."
- **G (user, 2026-12-12):** the about 199 singular or cut-off mascots are fixed in the school data before launch
  ("Blue Devil" → "Blue Devils", "Golden Torn." → "Golden Tornadoes", "Flying Dutchm" → "Flying Dutchmen"), with a
  test that flags a mascot ending in "." or not ending in a plural form unless it's on a short allow list (true
  singulars such as "Heat", "Storm", "Crimson Tide"). New Game's cards get the fix too. Build step 3.
- **H (user, 2026-12-14):** the "not found" page as drawn: "We couldn't find that school.", the state's schools that
  share the name listed with their towns (Ohio's two Norths), a "🏈 Find a school" button to the state's page (the
  home page when the state is unknown too), and `noindex`.

---

## 3. Links and search engines

### 3.1 Class pages link schools at their new addresses

`schoolLink` in `scripts/hub-pages/build.mjs` links only schools with a static page (`teamPageExists`). It changes to
link schools at `/team_page/?state=…&amp;school=…`. That can turn the 7,212 bold names on class pages (top 25,
district races, most likely playoff teams, the comparison paragraphs) into links, every one of them from the release (decisions 5 and 7). The homepage → state → class → school order stays: the homepage and state pages still don't link schools.
The breadcrumbs' and `pages.mjs`'s school paths change to the query form.

### 3.2 "Where they play" links the whole district

The card's district list links each school that has a page. With every school served, every district mate can be a
link, from the release. Between the class page and the district cards, every school in a district is at most two
clicks from its class page, which reaches the 6,275 schools no class page names. The 267 schools that are in no
district and on no class page are reached through their classmates' cards (decision 6) and the sitemap.

### 3.3 Search engines: every school at once

The user's decision (2026-12-12): no waves. Every school page is open to search engines from the release.

- **Links:** every school is linked from its class page (where named) and from its district mates' cards (§3.1, §3.2).
- **Sitemaps:** every school page is listed in its state's sitemap (`public/sitemaps/<state>.xml`, with `&` written
  `&amp;`; Texas at 1,190 schools is far under the 50,000 limit). `pages.mjs` takes the school list from the data files
  instead of looking for folders: a school is live, and indexed, once it's in the data. `docs/site-pages.csv` grows to
  about 13,500 school rows; `public/vendor-pages.json` grows with it.
- **No `noindex`** on school pages, except the likely duplicates (Evergreen Park, two Illinois listings) until a person
  checks them, and "not found" pages.
- **Watch after release in Search Console** (Pages report): indexed vs "Crawled - currently not indexed", and
  "Duplicate, Google chose different canonical", the sign that Google sees the shell instead of the school. Check
  weekly for the first two months.
- **Safety switch (unused unless needed):** a `closed` list of classes in `scripts/hub-pages/closed.json`, empty at
  release. A class put there drops out of the sitemaps, its schools become plain text on class pages and cards, and
  the page's script adds `noindex` for its schools. Google reads robots tags added by scripts, though it doesn't promise
  to. It doesn't work the other way round, so the shell itself never carries `noindex`.
- **The start step** (`/start/`) is always `noindex` and out of the sitemap.
- **Different facts on each page:** the four tiles, the district paragraph and the job group differ per school; the
  copy rotation (§2.4) keeps neighbors apart. A test fails the build if two schools in one class get the same story
  lines.

---

### 3.4 Each page's metadata (options, 2026-12-13)

Today's 5 pages write every tag into the HTML (`head()` in `scripts/team-pages/build.mjs`). On the shared page the
shell carries what is the same for every school; the script writes the rest after it reads the address. Google
indexes what the script writes (it renders the page); link previews (iMessage, Facebook, X, Discord, Slack) and
most other engines read only the shell. Measured on all 13,487 schools.

| Tag | Where | Options | Recommended |
| --- | --- | --- | --- |
| `<title>` | Script | **T0 today:** "Can you help Cypress Lakes High School win state? · Football Coach High School Edition": median 84 characters, all 13,487 over Google's ~60, so the brand is always cut and every title starts with the same 13 characters. **T1:** "Can you help Cypress Lakes win state? \| Football Coach": median 53, 2,507 over 60. **T2:** "Cypress Lakes Spartans: win state in Football Coach": median 50, 1,404 over 60; the school comes first, where searches for it match, and the brand still says it's a game | **Decided (user, 2026-12-13/14):** "high school" always in it; the name may come first or after a few words; built to draw the click; ending "\| Football Coach Game" or "Football Coach High School Edition", so no one reads it as a real coaching job. Six lines rotate by school (list under this table). "Auburn High" becomes "Auburn High School"; clashing names add the town (choice E). Length doesn't matter (user) |
| `meta description` | Script | **D0 today:** "Can you help the Cypress Lakes Spartans win state? Take over the program in Football Coach High School Edition." The same for every school apart from the name. **D1:** the page's own number: "Football Coach's 2027 sim gives Alma Bryant a 1 in 5,000 shot at the Alabama Class 6A title. Take over the Hurricanes and change that." Median 133 characters, 283 over 155 (those drop the class's state). Changes weekly with the forecast; Google may show an older one | **Decided (user, 2026-12-13): D1.** Each snippet differs, and says "sim" before any number (rule: sim-only value) |
| `canonical` | Script | Decided (§1.2): `/team_page/?state=…&school=…`, nothing else, absolute | As decided |
| `robots` | Script | Decided (§3.3): none, except `noindex` on duplicates and "not found" | As decided |
| `og:title`, `og:description`, `og:image`, `twitter:card` | Shell | Previews run no script, so every school shares one preview. **P1:** a neutral one: "Find your school in Football Coach High School Edition", today's `og-image.jpg`. **P2:** leave them out and let each app guess. A school's own preview needs the Worker (§1.1, later) | **Decided (user, 2026-12-14): P1.** "Find your school in Football Coach High School Edition", today's `og-image.jpg`, and no `og:url` (a fixed one would make Facebook treat every school as one link) |
| Share text | Script | The page's share action (`navigator.share`, copy link) sends the school's own words with the link: "Can you help Cypress Lakes win state?". The preview stays neutral; the message doesn't | Add it, if the layout's mockup gets a share button (not in the approved layout today) |
| `theme-color` | Shell, then script | The shell has the game's color; the script sets the school's field color (today's pages do it in the HTML) | Script sets it |
| Breadcrumbs (JSON-LD `BreadcrumbList`) | Script | Today's: Football Coach › Texas › Class 6A › school, the school's item at its new address | Keep |
| `primaryImageOfPage` (JSON-LD) | Shell | Today's square image, the same for every school | Keep |
| More structured data | — | `SportsTeam` would tell search engines the page is the real team's, with game numbers as its facts, which breaks "clearly a game". `VideoGame` / `SoftwareApplication` earn no rich result without ratings and price. `FAQPage` results are no longer shown for sites like this | None |
| `<h1>` | Script | The headline: "Can you help Cypress Lakes High School win state?" (already in the layout) | As is |
| "Not found" | Script | Title "School not found · Football Coach", the neutral description, `noindex` | As drawn (choice H) |
| `/start/` | Shell | Title "Get ready to coach · Football Coach", always `noindex` | As decided |

**Title lines (decided, user 2026-12-14).** `{School}` is the name with "High School" (rules in the table). Each
school draws one of the lines it qualifies for, rotating by school so a district's results don't read alike:

| # | Line | Which schools |
| --- | --- | --- |
| 1 | "Can you help {School} win a {State} state title? \| Football Coach Game" (Can you help Forney High School win a Texas state title?) | Any |
| 2 | "{School} hasn't won {Class} in 10K simulated seasons. Can you help? \| Football Coach Game" (Brookwood High School hasn't won Alabama Class 5A in 10K simulated seasons.) | The 657 with no title in the sim |
| 3 | "{School} is a {State} powerhouse. Can you help them win a national title? \| Football Coach Game" (Thompson High School is an Alabama powerhouse.) No number: the forecast has no national odds | The POWER job and the 2027 Favorites |
| 4 | "In the sim, {School} wins state {odds} times. Can you do better? \| Football Coach Game" (In the sim, Alma Bryant High School wins state 1 in 5,000 times.) | At least one title in the sim |
| 5 | "Can you help {School} win state? · Football Coach High School Edition" (today's title) | Any |
| 6 | "Coach {School} to a state title? \| Football Coach High School Edition" | Any |

Dropped: the other proposed lines, and "needs a coach". Names with their own school word ("Faith Academy") use
lines 5 and 6, whose ending says "High School". Tests: every school has at least two lines it qualifies for, and
the drought line never names real years.

**Changed 2026-12-23 (owner: the description must clearly show this is a game).** Google drops the brand from the
title in results, so the description now opens with it: "High school football video game: coach the Padua Franciscan
Bruins. Football Coach's 2027 sim gives them a 1 in 3,300 shot at the Ohio Division III title." The story card and
"Where they play" also say video game, since Google quotes them. State, class, home and about descriptions follow
the same rule.

Every metadata choice is decided (2026-12-14).
(build step 5): every title, description and canonical is unique per school, and none has "undefined", a number
without "sim" or "sims" in the same sentence, or the words "hiring", "apply", "vacancy" or "position" (no reading as a real opening).

## 4. New Game opens any school from its page

- `parseTeamLink` stops checking schools against the bundled top classes. It checks the state (the 51 state folder
  names), keeps the `src` and `v` tracking values, and returns the
  school's address.
- `NewGameScreen`'s `link` effect finds the school in the program index it already loads by
  `addressSlug(state, name, id)` instead of the exact name. The job comes from `groupOf()` as it does today, and
  `startCareer` already loads the state's team file before building the world.
- Old links keep working: their slugs are the same addresses (`/?state=texas&school=cypress-lakes`).
- An address that matches no school opens New Game's home with nothing picked, instead of the title screen.
- The 5 live pages and the scenario lists no longer need to be bundled into the link reader (`teamPages.json`,
  `TOP_CLASSES` imports leave `teamLink.ts`).
- Tests: every one of the 13,487 schools' button addresses resolves back to that school, and its job matches the
  group the page pitched.

---

## 5. Build order

1. **Addresses:** `addressSlug` and the frozen `school-slugs.json`, with the uniqueness test. Behind the scenes, no
   visible change. **Built 2026-12-14:** `scripts/lib/schoolSlugs.mjs` (run by `scripts/build-all-teams.mjs`) freezes
   every school's address in `scripts/data/school-slugs.json` ({ state: { id: address } }, all 13,487, not only the
   exceptions: with only the exceptions frozen, a school unique today could lose its plain address when a namesake is
   added later); `src/data/schoolSlugs.json` holds the 75 that aren't the name slug, for the game;
   `src/sim/schoolAddress.ts` (`schoolAddress`, `schoolPagePath`) is the game's side, checked against the lock by
   `src/sim/tests/schoolAddress.test.ts`. The page's script needs no copy: the data files (step 4) carry each address.
2. **New Game reach** (§4). Can ship on its own: links to any school work before the pages exist. **Built 2026-12-14:**
   `parseTeamLink` reads any of the 51 states and returns the school's address; New Game finds the school with
   `linkedProgram` (`src/sim/schoolAddress.ts`); an address no school holds opens New Game's home. `teamLink.test.ts`
   checks all 13,487 addresses and the 5 pages' jobs (Cypress Lakes and Jupiter listed as waiting for choice F's stories).
3. **Mascot fix** (choice G): the list reviewed once, the data corrected, the mascot test added. Can ship on its own;
   New Game's cards read better at once. **Built 2026-12-14:** `scripts/data/mascot-fixes.json` (applied last by
   `scripts/build-all-teams.mjs`) fixes 167 schools; 6 whose mascot was a school name or junk are left blank until a
   person fills them in; `src/sim/tests/mascots.test.ts`.
4. **Data files** written by the hub build (§2.2), replacing `cards.json`. **Built 2026-12-14:** the block "The school
   data files" in `scripts/hub-pages/build.mjs`, with the words from `scripts/lib/schoolWords.mjs` (headline and button
   names, the job by the same rule as `groupOf()`), the empty `scripts/hub-pages/closed.json` switch, and
   `src/sim/tests/schoolData.test.ts`. `cards.json` stays until the 5 static pages are replaced (step 5). Ohio's
   "Region 6" no longer reads "the Region 6".
5. **The shared pages** (`/team_page/`, `/start/`, `school.js`), with tests that run the template for every school:
   unique addresses, no "undefined", button names within 16 letters, the robots tag (duplicates and "not found" only), the canonical form, and
   the 5 pages' text unchanged from today's static versions except the two rewritten stories (choice F), and every
   page's pitch matching the job New Game opens. **Built 2026-12-15, with step 6:** the shells are written by
   `scripts/team-pages/build.mjs` (which also still writes the 5 static pages until step 8, now with choice F's two
   stories); `public/team-pages/school.js` holds the template, the titles and the loader;
   `src/sim/tests/schoolPages.test.ts` runs it for every school.
6. **Copy for every school** (§2.4) and the "not found" message, approved in the words mockup (2026-12-14). **Built
   2026-12-15:** each school's story card and title line are picked in the hub build and stored in the data files
   (`scripts/lib/schoolStories.mjs`; the headings are `HEADING_LINES` in `src/data/schoolDescriptionLines.ts`; the 5
   hand-written stories are in `scripts/data/school-stories.json`). Settled while building:
   - The legends open with their history from `src/data/scenarios.ts`, as on their New Game cards.
   - New Game's lines that say "opening" or "job" stay off the pages, so none reads like a real coaching job.
   - The data's shorthand is written out on the pages only (`scripts/lib/schoolWords.mjs`): "Nashoba Reg." is Nashoba
     Regional, "San Luis Ob." San Luis Obispo, "Freedom (South Riding)" Freedom High School in South Riding.
   - A name other states use too adds its state in title lines 4 to 6, so no two pages share a title.
   - A school alone in its district names its nearest classmates, like a school with no district.
   - Rivalries are stored by school name, so a name two schools share gets no rivalry line.
   - A class's stadium is named only when it is confirmed and the class plays for a state title.
   - Evergreen Park is now in one Illinois class only, so no page needs `noindex` today (a school's `noindex` field in
     the data files still turns it on).
7. **Links and sitemaps** (§3): class pages and district cards link every school; the sitemaps list them all; the
   empty `closed` switch. **Built 2026-12-15:** class pages link 13,169 schools directly (the top 25, the district
   lists, the playoff list and the comparison paragraph); every other school of a class with a page is reached from
   there through the schools' cards, and 25 schools in classes too small for a page are in the sitemaps only.
   `scripts/site-map/pages.mjs` reads the schools from `public/school-data/`; the 5 old pages stay out of the sitemaps
   until step 8 redirects them. Settled while building:
   - State pages name their top three in bold, without links (they linked Thompson and Folsom by accident).
   - A name a class has twice shows its town on the class page: "West (Iowa City)".
   - Schools are matched by id, not name. Same-named schools had shared one school's numbers, colors and rating, which
     also moved Florida's, Ohio's and Iowa's class strengths, so some comparison paragraphs read differently.
   - A wrong class name in `closed.json` stops the build. Closing a class keeps its schools' pages open to visitors.
8. **Release:** the 5 redirects, the static folders deleted. **Released 2026-12-15 in v1.28.4:** `public/_redirects`
   sends the 5 old pages and their `start/` steps to the new addresses (301, with and without the last slash; checked in
   Cloudflare's local runner, `wrangler dev` on `dist`). A tag on an old link (`?utm_source=...`) doesn't come along. The
   static folders are gone, and with them `teamPages.json`, `cards.json` and the code that wrote them. The go-live steps:
   1. Rebuild the pages if `main` had a weekly rebuild since: merge it, then `node scripts/hub-pages/build.mjs`.
   2. Release as in CLAUDE.md (version, merge into `main`, push, tag, compare the live `assets/index-*.js`).
   3. On the live site: the 10 old addresses redirect; 50 random schools in 10 states fill correctly (right school,
      numbers match the class page) at 375px with the button on the first screen; an unknown school shows "not found"
      with `noindex`; the load time on a phone.
   4. In Search Console: submit `sitemap.xml` again, and see in URL Inspection that a few schools show the filled page,
      not the shell. Then weekly for two months (§3.3).

Rollback: revert the release. The class pages and the game are untouched static files either way.

## 6. Costs and limits

- No Worker, so no request limits beyond static hosting.
- Files: about 930 per deploy, whatever the number of schools.
- Visitors download the class's data file once a day: up to about 100 KB before compression, far less after.

## 7. Not in this plan

The outlook page (`/forecast/`, game-by-game forecasts, the preview cover), share images, real schedules and in-season
results stay in `docs/SCHOOL-CONTENT-PLAN.md` and the scale review. A Worker in front of `/team_page/*` (§1.1, for
link previews and real 404s) can come later at the same addresses.

---

## Decisions

Settled:

1. **Address and who fills the page (user, 2026-12-12):** the query page, `/team_page/?state=…&school=…`, filled in
   the browser. No Worker.

2. **Clashing names (user, 2026-12-12):** the name slug; for the 79 clashing schools the id tail with the city
   (`school=springfield-holland`), frozen once published. In the 4 groups where one id has no city, that school keeps
   the plain name; an unclaimed plain name shows "not found" listing the namesakes (§1.2).

3. **The state in the address (user, 2026-12-12):** its folder name, `state=texas` (`north-carolina`,
   `district-of-columbia`), the same as the state pages and today's game links. No two-letter codes.

4. **Words for 13,482 schools (user, 2026-12-12):** generated from the job group `groupOf()` gives (the one New Game
   opens), with line sets per group that rotate by school; the legends keep their hand-written lines. A mockup with
   real samples from each group and each data gap (§2.4) comes first and must be approved before building.

5. **Which schools are links (user, 2026-12-12):** only schools whose class is open to search engines, on class pages,
   in "Where they play" and in the sitemaps. With decision 7 every class is open from the release, so every school is
   a link; the rule only matters for a class put on the `closed` switch (§3.3).

6. **Schools with no district (1,152) (user, 2026-12-12):** "Where they play" names the class and its 4–6 classmates
   nearest in the forecast (by title-chance rank), linked (§2.4, §3.2). Part of the words
   mockup (decision 4).

7. **No waves (user, 2026-12-12):** every school page is open to search engines from the release: linked, in the
   sitemaps, no `noindex`. Search Console is watched weekly for two months; a `closed` switch per class exists for
   emergencies, empty at release (§3.3).

8. **The start step (user, 2026-12-12):** one shared `/start/?state=…&school=…` page, always `noindex`, filled the same
   way as the school page; today's page-or-direct test keeps running (`team.js`, `flow`).

9. **The 5 live pages' redirects (user, 2026-12-12):** permanent (301) redirects to the plain new address, no tag:
   `/georgia/valdosta/` → `/team_page/?state=georgia&school=valdosta`, and each `start/` to `/start/?state=…&school=…`
   (§1.3).

All nine decisions are made. Before building: the words mockup (decision 4, with decision 6's classmates line and the
"not found" message).
