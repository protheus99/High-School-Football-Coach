# Football classification review (December 2026)

Every state's football classes in the game, checked against the state associations for the 2026 season, ahead of the
2027 state and class pages (`/georgia/class-7a/`). Alabama is reviewed separately and is not covered here.

What was checked, per state: the class list and names, the best-known programs at the top of each class, the word for the
subgroup (region, district, conference, league), and the rules in `src/data/stateClassRules.ts` (school counts,
governing body, championship titles).

Where the data lives: the game files are generated from the research folder `expansion/` beside the repo (outside git):
`final/<state>.csv` builds `src/data/teams/*.json` (`scripts/build-all-teams.mjs`) and `rules/<state>.json` builds
`src/data/stateClassRules.ts` (`scripts/build-state-rules.mjs`). Fixes below were made at the source, then regenerated.

## Open questions (need a decision)

1. **Scenario programs sit in the wrong class on purpose.** `expansion/overrides/class-moves.csv` moves 26 famous
   programs into their state's top class so they can be played there: e.g. Southern Columbia (PIAA 2A) and Berwick
   (4A) in Pennsylvania 6A, DeMatha (WCAC) in Maryland 4A, Alcoa (4A) and Brentwood Academy (DII-AAA) in Tennessee 6A,
   IMG Academy, American Heritage, Chaminade-Madonna and others in Florida 6A, Archbishop Hoban (D2) in Ohio D1,
   Reidsville, Shelby, Pisgah in North Carolina 8A, Clarke Central in Georgia 7A. That's fine for the game but wrong on
   a public class page: a fan of Southern Columbia will know it plays 2A. **Decision:** should the state and class
   pages list these schools under their real class (the "was ..." in `class-moves.csv`), or keep the game's class?
2. **New Jersey: Non-Public A plays inside Group 5.** Decided 2026-12-11: Non-Public A is its own class, with all
   eight schools, the four scenario programs included (see "What was fixed"). Side effects to know: the game's
   background national world plays each state's top class, so New Jersey's national presence is now Group 5 without
   its four powerhouses; and a career started at one of them shows the default blue on the career card (the card's
   color lookup reads top classes only, as for every non-top-class school since 1.27). The eight keep their planned school
   pages: the site map takes New Jersey's Non-Public A as well as its top class (`EXTRA_CLASSES` in
   `scripts/site-map/pages.mjs`).
3. **Georgia: the GHSA's Private championship is missing.** Decided 2026-12-11: added as a "Private" class (see
   "What was fixed"). Still open: in reality these schools play their regular season in their enrollment regions with
   public schools; in the game the Private class schedules itself, so four of them sit alone in their region (Hebron
   Christian 8-3A, Aquinas 4-2A, Darlington 6-2A, Christian Heritage 7-2A) and region 5-2A keeps only two public
   schools. Revisit if the GHSA publishes private regions or the class pages need it.
4. **Nevada: the "Independent" class gets a state title that doesn't exist.** Decided 2026-12-11: retitled (see
   "What was fixed"); a class with no playoffs is parked in `docs/BACKLOG.md` (engine work). Still open: the game's
   Independent class holds 33 schools, the 30 Clark County public schools plus The Meadows School (Las Vegas),
   Silver Stage (Silver Springs) and Sierra Lutheran (Carson City), which MaxPreps also lists as independent. Whether
   those three belong in an NIAA class (and which) is unchecked.
5. **South Carolina: Class A splits into two divisions in the playoffs.** The SCHSL's own 2026-28 documents spell the
   classes "Class AAAAA" to "Class A" (the game matches), but the A playoffs crown Division I and Division II champions
   (2026 finals: Fairfield Central vs. Bamberg-Ehrhardt in Division I, Lamar vs. Cross in Division II, per SI). Media
   write "5A ... 1A". (b) Decided 2026-12-11: A's playoffs are split (see "What was fixed"). Still open: (a) whether
   the pages use the SCHSL spelling (`class-aaaaa`) or the searched one (`class-5a`).
6. **Oregon: league names don't match the classes.** After the 2026 reclassification, schools that changed class kept
   their old special-district name: 4A holds "3A-SD5" (Cascade Christian and two others), "3A-SD1", "3A-SD2", "3A-SD4"
   and "5A-SD3"; 5A holds "6A-3", "6A-4", "4A-SD1", "4A-SD3"; 6A holds "5A-SD2". The game then plays one-school
   "districts". Needs the OSAA's 2026-28 league lists to fix (a source-data job, not a label fix). Related, not a
   classification issue: Lake Oswego (2025 champion, 2026 finalist) is rated 52 and West Linn 43.
7. **Delaware: the subgroups aren't real.** The game splits each class into "District 1/2/3". The DIAA has no football
   districts; schools play in conferences (Blue Hen Flight A/B, Henlopen North/South, DSAC, independents). Fixing it
   needs each school's conference.
8. **New York: Roosevelt's 2026 Long Island class.** Fixed from PSAL 2A to Long Island Class II (see below), on
   Patch's report of Nassau Conference AA-II in 2025; the older data had Class III. Confirm against the Section VIII
   2026 alignment if a page will name it.
9. **Classes the game leaves out.** Small-school and 8/9/6-man classes are not in the game (e.g. Idaho 2A/1A, Iowa
   8-Player, Kansas 8-man, Nebraska D1/D2/D6, Washington 1B, Wyoming 1A, Colorado 8-man/6-man, Montana C, North Dakota
   9-man, Minnesota 9-man, Texas 1A six-man, Nevada 1A, Florida's Open Division). Fine for the game; the pages should
   not claim to list every class.
10. **Oklahoma's split classes are written "6A-1", "2A-1", "A-1".** The OSSAA writes "Class 6A Div 1" / "6A-I",
    "2A-I", "A-I" (and the game's own titles say "6A-I"). Renaming is cosmetic but changes the class name stored in
    saves; leave unless the pages need it, and then map the URL slug instead.

## What was fixed

- **Rules school counts now come from the team data.** `build-state-rules.mjs` took each class's `schools` from the
  research files, which often held the association's whole membership (65 classes disagreed with the data, e.g. CIF
  Southern Section 301 vs. 377, Ohio D1 77 vs. 81, South Dakota blank). It now counts the schools the game plays.
- **California:** the Central Coast Section's title said "CIF Central Section"; now "CIF Central Coast Section
  Football Championship".
- **District of Columbia:** the WCAC's title was generated as "DCIAA WCAC State Championship" (the WCAC is not part of
  the DCIAA); now "WCAC Football Championship".
- **Georgia:** Class A's title was "Class A Private", but the class holds the public A schools (Bowdon, Lincoln County,
  Clinch County...); now "Class A".
- **Georgia Private:** the GHSA's 2026-28 Private championship (AJC: "Class 4A-2A Private") takes the private schools
  of 4A to 2A; 5A-7A private schools stay in their classes and Class A is public. The game's 27 private 4A-2A schools
  were exactly the 2026 Private playoff field (Prince Avenue Christian, Holy Innocents', Aquinas, Lovett, Mount Vernon,
  Wesleyan, Fellowship Christian, Greater Atlanta Christian, Calvary Day, Whitefield Academy, Christian Heritage,
  Providence Christian, North Cobb Christian, King's Ridge, Eagle's Landing Christian, Mt. Bethel Christian,
  Darlington, Hebron Christian, Athens Academy, Trinity Christian, Savannah Christian, Pace Academy, Mt. Pisgah
  Christian, Westminster, Mt. Paran Christian, Landmark Christian, Walker). They now form a "Private" class, each keeping
  its region as its district, with a statewide bracket of up to 32 seeded by rating (the PSR) and no region-champion
  seeds, for the "GHSA Football State Championship (Private)" at Mercedes-Benz Stadium (2026 final: Prince Avenue
  Christian vs. Holy Innocents', Dec 15). 4A, 3A and 2A now hold 57, 56 and 45 public schools; 2A's all-private region
  9-2A is gone. School ids are unchanged; old saves keep the classes they were built with.
- **Maryland:** the subgroup word was "County / Athletic District"; the data's subgroups are the MPSSAA's playoff
  regions (4A West, 4A North...), so it's now "Region". The private leagues' titles were generated as "MPSSAA WCAC /
  MIAA A / MIAA B / IAC / IND State Championship"; now "WCAC Football Championship", "MIAA A Conference Championship",
  "MIAA B Conference Championship", "IAC Football Championship" and "Independent schedule (no league title)".
- **Michigan:** the subgroup word was "Region", but the data's subgroups are leagues (OK-Red, CHSL-Central, TVC...);
  now "League".
- **Virginia:** the subgroup word was "District", but the data's subgroups are the VHSL regions (R6A = Region 6A);
  now "Region".
- **New York:** Roosevelt High (Roosevelt, Nassau County, Section 8) was in the PSAL's Class 2A, alone in a "Sec 8"
  district. The 2026 MaxPreps import had matched Brooklyn's Roosevelt (a PSAL 2A team) to it. It now plays in Long
  Island Class II with the other Section 8 schools; its id is unchanged. Fixed in `retrieved/new-york-full.csv` (with a
  note: rerunning `new_york_2026.py` would bring the error back until it keeps "Roosevelt|Brooklyn" apart) and patched
  into `master/` and `final/` by hand, because a full `derive_fields.py` rerun reshuffles the generated offense and
  defense schemes of about 20 states whenever one school changes class (the scheme pools are counted per class tier).

- **Nevada:** the Independent class (the Clark County public schools, independent for 2026-28 with no NIAA
  playoffs) was crowned "NIAA Independent State Championship", a title that doesn't exist. The engine can't yet play a
  class with no playoffs, so the class keeps its fallback bracket, now titled "Independent schedule (no NIAA state
  title)" (as Maryland's independents read). The no-playoffs class is in `docs/BACKLOG.md`.

- **South Carolina:** Class A (70 SCHSL members for 2026-28) crowns two champions, Division I (the larger schools)
  and Division II, with shared regions; the class keeps its name. The game now plays it so: the class is split at the
  median of the game's enrollment figures (larger half to Division I, as Texas 6A), each division a statewide-seeded
  field of 20 with region champions seeded in the top half (2026: 18 and 22 teams), titled "SCHSL Class A Division I
  and Division II State Championships". The SCHSL's exact cut between the divisions wasn't found. AAAAA is one bracket
  again in 2026 (the 2024-26 split ended), as the game already had it.

- **New Jersey:** Non-Public A is now a class of its own, as the NJSIAA plays it: Bergen Catholic, Don Bosco Prep,
  St. Joseph Regional, St. Peter's Prep, Delbarton, Seton Hall Prep, St. Augustine Prep and St. Joseph (Metuchen) left
  Group 5 (they had played there as a "Non-Public A" district through `overrides/class-moves.csv`) and play an 8-team
  statewide bracket (quarterfinal, semifinal, final at MetLife) for the "NJSIAA Non-Public A State Championship". The
  2026 Non-Public A bracket was exactly these eight. School ids are unchanged; old saves keep their Group 5 as it was.
  Group 5 now holds its 62 public schools. New Jersey's Powerhouses and Reclaiming the Crown programs (Bergen Catholic,
  St. Joseph Regional, Don Bosco, St. Peter's) start in Non-Public A.

How to rebuild: `node scripts/build-all-teams.mjs` and `node scripts/build-state-rules.mjs` reproduce the committed
files from `expansion/` as it stands (checked 2026-12-11; only line endings differ). Don't rerun `derive_fields.py` for
a small fix unless the scheme churn is wanted.

Alabama's lines in `stateClassRules.ts` were left exactly as committed (another session owns them), so its school
counts still read the old numbers until that session regenerates.

## State by state

Sources: the association's site first (the URL each class was built from is in `expansion/overrides/class-order.csv`),
2026 season coverage (MaxPreps, SI High School, AJC, Review-Journal...) where the association site doesn't answer.

| State | Result | Classes in the game | What was wrong / notes | Source |
|---|---|---|---|---|
| Alaska | OK | DI, DII, DIII | Conference label right (Cook Inlet, Railbelt, Mid Alaska). | asaa.org |
| Arizona | OK | 6A-1A | Region label right. AIA Open Division is a cross-class playoff, not a class. | aiaonline.org |
| Arkansas | OK | 7A-2A | 2026-28 conferences (7A Central/West...). Pulaski Academy, Shiloh Christian, Little Rock Christian in 7A per the 2026-28 alignment. 8-man not in game. | AAA 2026-28 conferences (hootens.com, KTLO) |
| California | Fixed | 10 CIF sections | CCS title named the Central Section (fixed). Sections as classes is a game simplification (engine note). | cifstate.org, cifss.org |
| Colorado | OK | 5A-1A | No leagues in the data (one statewide group per class). 8-man/6-man not in game. | chsaa.org, CHSAA Now 2025 recap |
| Connecticut | OK | LL, L, MM, M, S, SS | Names and order right. 42 schools have a blank conference (spread into the smallest conference by the engine). | ciacsports.com |
| Delaware | Needs a decision | 3A, 2A, 1A | Classes right. "District 1/2/3" are not DIAA subgroups (open question 7). | diaa.org |
| District of Columbia | Fixed | Stars, Stripes, WCAC, Private/Charter | WCAC title fixed. Stars and Private/Charter both carry "DCSAA Class AA" (Stars feeds the Turkey Bowl and DCSAA AA, per WTOP/Informer). | dcsaasports.com, WTOP |
| Florida | OK | 6A-1A + independents, SSAA | FHSAA dropped 7A for 2026-28 (6A top); 2026 playoffs run 1A-6A plus Open Division and Independent League. SSAA classes carry "FHSAA" as governing body (state-wide field). | fhsaa.com 2026-28 classifications |
| Georgia | Fixed | 7A-2A, A, Private | 2026-28 is seven classes again (7A top: Buford, Carrollton, Grayson, Newton in the 2026 semis; 6A: Thomas County Central, Milton). Class A title fixed. Private class added (27 schools from 4A-2A; open question 3 for their regions). | ghsa.net, AJC 2026 semifinals and Private bracket |
| Hawaii | OK | Open, Division I, Division II | League label right (OIA, ILH, BIIF, MIL, KIF). | hhsaa.org |
| Idaho | OK | 6A-3A | District label right. 2A/1A (8-man) not in game. | idhsaa.org |
| Illinois | OK | 8A-1A | Conference label right; conferences span classes, as in the IHSA. | ihsa.org |
| Indiana | OK | 6A-1A | Sectional label right. | ihsaa.org |
| Iowa | OK | 5A-1A, A | Classes right. No districts in the data. 8-Player not in game. | iahsaa.org |
| Kansas | OK | 6A-1A | District label right (6A-4A self-schedule, 3A-1A districts). 8-man not in game. | kshsaa.org |
| Kentucky | OK | 6A-1A | District label right. | khsaa.org |
| Louisiana | OK | 5A-1A | District label right; titles name the LHSAA Division I-IV select / non-select championships. | lhsaa.org |
| Maine | OK | A, B, C, D | Classes right; 8-man not in game. Class D has 7 schools with no region. | mpa.cc |
| Maryland | Fixed | 4A, 4A/3A, 3A, 2A, 2A/1A, 1A + WCAC, MIAA A/B, IAC, IND | Label and private-league titles fixed. DeMatha in 4A is a scenario program (open question 1). | mpssaa.org, SI 2026 brackets |
| Massachusetts | OK | D1-D8 | Divisions right. Subgroup is "District" but the data has no leagues (statewide power rankings). | miaa.net |
| Michigan | Fixed | D1-D8 (11-player) | Subgroup word fixed to League. 8-player not in game. | mhsaa.com |
| Minnesota | OK | 6A-1A | District label right (MSHSL football scheduling districts). 9-man not in game. | mshsl.org |
| Mississippi | OK | 7A-1A | Region label right. | misshsaa.com |
| Missouri | OK | Class 1-6 | District label right. | mshsaa.org |
| Montana | OK | AA, A, B | 8-man C and 6-man not in game. | mhsa.org |
| Nebraska | OK | A, B, C1, C2 | District label right. D1/D2/D6 not in game. | nsaahome.org |
| Nevada | Fixed | 5A, 4A, 3A, 2A, Independent | Classes right for 2026 (Clark County independence). Independent's made-up NIAA title replaced by "Independent schedule (no NIAA state title)"; no-playoffs class parked (open question 4). | Review-Journal Aug 2026, Record-Courier Mar 2026 |
| New Hampshire | OK | Division I-IV | Classes right. | nhiaa.org |
| New Jersey | Fixed | Groups 5-1, Non-Public A, Non-Public B | Non-Public A made its own class (8 schools, from inside Group 5). Section label right. | njsiaa.org, SI / NorthJersey.com 2026 Non-Public A bracket |
| New Mexico | OK | 6A-2A | District label right. | nmact.org |
| New York | Fixed | AA-D, LI Class I-IV, PSAL 4A-1A, CHSFL AAA/AA-I, MMAA, Prep | Roosevelt (Nassau) moved from PSAL 2A to Long Island Class II (open question 8 for the exact class). | nysphsaa.org, MaxPreps 2026 import, Patch |
| North Carolina | OK | 8A-1A | 2025-29 eight classes; conference label right. Reidsville/Shelby/Pisgah/Weddington in 8A are scenario programs. | nchsaa.org |
| North Dakota | OK | AAA, AA, A | NDHSAA writes Division AAA, AA, A (no "11"); 9-man not in game. 2026 Dakota Bowl A final: Harvey/Wells County vs. Langdon Area-Munich. | ndhsaa.com, Valley News Live |
| Ohio | OK | D1-D7 | Region label right. Hoban in D1 is a scenario program. | ohsaa.org |
| Oklahoma | OK (note) | 6A-1, 6A-2, 5A-3A, 2A-1, 2A-2, A-1, A-2 | Classes match the 2026 playoffs (12 classes; B-I, B-II, C not in game). Name spelling (open question 10). | ossaa.com, News 9 |
| Oregon | Needs a decision | 6A-3A | Stale league names after reclassification (open question 6). 2A/1A not in game. | osaa.org, KATU |
| Pennsylvania | OK | 6A-1A | District label right. Southern Columbia and Berwick in 6A are scenario programs (Southern Columbia plays PIAA 2A, District 4). | piaa.org, MaxPreps |
| Rhode Island | OK | Division I-IV | Classes right. | riil.org |
| South Carolina | Fixed | AAAAA-A (A: Division I / II playoffs) | Matches the SCHSL's own 2026-28 spelling; Class A has 10 regions in both. Class A's playoffs now split into Division I and II; URL spelling still open (open question 5). | schsl.org region placement memo, Jan 22 2026 |
| South Dakota | Fixed | 11AAA, 11AA, 11A, 11B | Rules had no school counts (generator fix). 9-man not in game. | sdhsaa.com |
| Tennessee | OK | 6A-1A, DII-AAA/AA/A | Region label right. Alcoa and Brentwood Academy in 6A are scenario programs. | tssaa.org |
| Texas | OK | 6A, 5A-4A-3A-2A D1/D2, TAPPS, SPC, IND | District label right; 6A splits D1/D2 in the playoffs as UIL does. 1A six-man not in game. | uiltexas.org |
| Utah | OK | 6A-1A | Region label right. | uhsaa.org |
| Vermont | OK | Division I-III | Classes right. | vpaonline.org |
| Virginia | Fixed | Class 6-1, VISAA I, II-AA, II-A | Subgroup word fixed to Region. VISAA classes show "VHSL" as governing body (state-wide field; titles name VISAA). | vhsl.org, Cardinal News Nov 2026 |
| Washington | OK | 4A-1A, 2B | League label right. 1B not in game. Titles are generic "State Football Finals". | wiaa.com |
| West Virginia | OK | AAAA-A | Four classes; Martinsburg/Morgantown in AAAA, Bluefield/Frankfort in AA, Wheeling Central/Clay-Battelle in A all match. Data has no regions. | wvssac.org, WV MetroNews |
| Wisconsin | OK | D1-D7 | Conference label right. 8-player not in game. | wiaawi.org |
| Wyoming | OK | 4A-2A | Conference label right. 1A 11-man and 6-man not in game. | whsaa.org |
