# Site map

Written by `node scripts/site-map/build.mjs` from `scripts/site-map/pages.mjs`. Don't edit this file by hand.

The game is one address (`/`). Its screens (Hub, Team, Rankings, Leaders, Prospects, News) have no addresses of
their own, so the sitemap lists the game once. Everything else is a static page in `public/`.

## The rules, by kind of page

Index: listed in the sitemap and open to search engines. Vendors: outside vendors may link to it, send traffic or ads
to it, or feature it.

| Kind | Index | Vendors | What it is |
| --- | --- | --- | --- |
| game | yes | yes | The game itself (one address; its screens have no addresses of their own) |
| info | yes | yes | About the game |
| legal | yes | no | Privacy and terms: open to read, not for promotion |
| state | yes | yes | One page per state: its classes and the game's 2027 predictions (scripts/hub-pages/build.mjs); a state not yet opened to search engines carries noindex |
| class | yes | yes | One page per class in a state: its districts and the game's 2027 predictions (scripts/hub-pages/build.mjs); noindex like its state page |
| school | yes | yes | One page per school: "Can you help ... win state?" |
| start | no | no | The school pages' shared "what to expect" step: reached only from a school page (and part of a test); it carries noindex |
| private | no | no | Test tools and match data: blocked in robots.txt |

Exceptions (`OVERRIDES` in `pages.mjs`): 
- `/alabama/thompson/`: index no, vendors no (old address: the release redirects it to the shared school page)
- `/georgia/valdosta/`: index no, vendors no (old address: the release redirects it to the shared school page)
- `/california/folsom/`: index no, vendors no (old address: the release redirects it to the shared school page)
- `/florida/jupiter/`: index no, vendors no (old address: the release redirects it to the shared school page)
- `/texas/cypress-lakes/`: index no, vendors no (old address: the release redirects it to the shared school page)

## What vendors get

- `https://footballcoachgame.com/vendor-pages.json`: every page they may use, with the rules (13854 pages today).
- `https://footballcoachgame.com/sitemap.xml`: what search engines may list, split into one file per state.
- `docs/site-pages.csv` (not on the site): every page, for a spreadsheet.

## Pages (377, without the schools)

| Address | Title | Kind | Index | Vendors |
| --- | --- | --- | --- | --- |
| `/` | Football Coach High School Football Sim | game | yes | yes |
| `/about` | About the Game | info | yes | yes |
| `/privacy` | Privacy Policy | legal | yes | no |
| `/terms` | Terms of Service | legal | yes | no |
| `/start/` | Get ready to coach · Football Coach | start | no | no |
| `/replay-data/` | Match field play data | private | no | no |
| `/playtest/` | Playtest pages | private | no | no |
| `/alabama/thompson/` | Can you help Thompson High School build a dynasty? | school | no | no |
| `/georgia/valdosta/` | Can you help Valdosta High School win state? | school | no | no |
| `/california/folsom/` | Can you help Folsom High School win state? | school | no | no |
| `/florida/jupiter/` | Can you help Jupiter High School win state? | school | no | no |
| `/texas/cypress-lakes/` | Can you help Cypress Lakes High School win state? | school | no | no |
| `/alabama/` | Alabama High School Football 2027 Predictions \| Football Coach | state | yes | yes |
| `/alabama/class-1a/` | Alabama Class 1A Football 2027 Predictions & Top 25 \| Football Coach | class | yes | yes |
| `/alabama/class-2a/` | Alabama Class 2A (AA) Football 2027 Predictions & Top 25 \| Football Coach | class | yes | yes |
| `/alabama/class-3a/` | Alabama Class 3A (AAA) Football 2027 Predictions & Top 25 \| Football Coach | class | yes | yes |
| `/alabama/class-4a/` | Alabama Class 4A (AAAA) Football 2027 Predictions & Top 25 \| Football Coach | class | yes | yes |
| `/alabama/class-5a/` | Alabama Class 5A (AAAAA) Football 2027 Predictions & Top 25 \| Football Coach | class | yes | yes |
| `/alabama/class-6a/` | Alabama Class 6A (AAAAAA) Football 2027 Predictions & Top 25 \| Football Coach | class | yes | yes |
| `/alabama/private-class-a/` | Alabama Private Class A Football 2027 Predictions & Top 25 \| Football Coach | class | yes | yes |
| `/alabama/private-class-aa/` | Alabama Private Class AA Football 2027 Predictions & Top 25 \| Football Coach | class | yes | yes |
| `/alaska/` | Alaska High School Football 2027 Predictions \| Football Coach | state | yes | yes |
| `/alaska/division-i/` | Alaska Division I Football 2027 Predictions & Top 25 \| Football Coach | class | yes | yes |
| `/alaska/division-ii/` | Alaska Division II Football 2027 Predictions & Top 25 \| Football Coach | class | yes | yes |
| `/arizona/` | Arizona High School Football 2027 Predictions \| Football Coach | state | yes | yes |
| `/arizona/class-1a/` | Arizona Class 1A Football 2027 Predictions & Top 25 \| Football Coach | class | yes | yes |
| `/arizona/class-2a/` | Arizona Class 2A (AA) Football 2027 Predictions & Top 25 \| Football Coach | class | yes | yes |
| `/arizona/class-3a/` | Arizona Class 3A (AAA) Football 2027 Predictions & Top 25 \| Football Coach | class | yes | yes |
| `/arizona/class-4a/` | Arizona Class 4A (AAAA) Football 2027 Predictions & Top 25 \| Football Coach | class | yes | yes |
| `/arizona/class-5a/` | Arizona Class 5A (AAAAA) Football 2027 Predictions & Top 25 \| Football Coach | class | yes | yes |
| `/arizona/class-6a/` | Arizona Class 6A (AAAAAA) Football 2027 Predictions & Top 25 \| Football Coach | class | yes | yes |
| `/arkansas/` | Arkansas High School Football 2027 Predictions \| Football Coach | state | yes | yes |
| `/arkansas/class-2a/` | Arkansas Class 2A (AA) Football 2027 Predictions & Top 25 \| Football Coach | class | yes | yes |
| `/arkansas/class-3a/` | Arkansas Class 3A (AAA) Football 2027 Predictions & Top 25 \| Football Coach | class | yes | yes |
| `/arkansas/class-4a/` | Arkansas Class 4A (AAAA) Football 2027 Predictions & Top 25 \| Football Coach | class | yes | yes |
| `/arkansas/class-5a/` | Arkansas Class 5A (AAAAA) Football 2027 Predictions & Top 25 \| Football Coach | class | yes | yes |
| `/arkansas/class-6a/` | Arkansas Class 6A (AAAAAA) Football 2027 Predictions & Top 25 \| Football Coach | class | yes | yes |
| `/arkansas/class-7a/` | Arkansas Class 7A (AAAAAAA) Football 2027 Predictions & Top 25 \| Football Coach | class | yes | yes |
| `/california/` | California High School Football 2027 Predictions \| Football Coach | state | yes | yes |
| `/california/cif-central-coast-section/` | California CIF Central Coast Section Football 2027 Predictions & Top 25 \| Football Coach | class | yes | yes |
| `/california/cif-central-section/` | California CIF Central Section Football 2027 Predictions & Top 25 \| Football Coach | class | yes | yes |
| `/california/cif-los-angeles-city-section/` | California CIF Los Angeles City Section Football 2027 Predictions & Top 25 \| Football Coach | class | yes | yes |
| `/california/cif-north-coast-section/` | California CIF North Coast Section Football 2027 Predictions & Top 25 \| Football Coach | class | yes | yes |
| `/california/cif-northern-section/` | California CIF Northern Section Football 2027 Predictions & Top 25 \| Football Coach | class | yes | yes |
| `/california/cif-oakland-section/` | California CIF Oakland Section Football 2027 Predictions & Top 25 \| Football Coach | class | yes | yes |
| `/california/cif-sac-joaquin-section/` | California CIF Sac-Joaquin Section Football 2027 Predictions & Top 25 \| Football Coach | class | yes | yes |
| `/california/cif-san-diego-section/` | California CIF San Diego Section Football 2027 Predictions & Top 25 \| Football Coach | class | yes | yes |
| `/california/cif-san-francisco-section/` | California CIF San Francisco Section Football 2027 Predictions & Top 25 \| Football Coach | class | yes | yes |
| `/california/cif-southern-section/` | California CIF Southern Section Football 2027 Predictions & Top 25 \| Football Coach | class | yes | yes |
| `/colorado/` | Colorado High School Football 2027 Predictions \| Football Coach | state | yes | yes |
| `/colorado/class-1a/` | Colorado Class 1A Football 2027 Predictions & Top 25 \| Football Coach | class | yes | yes |
| `/colorado/class-2a/` | Colorado Class 2A (AA) Football 2027 Predictions & Top 25 \| Football Coach | class | yes | yes |
| `/colorado/class-3a/` | Colorado Class 3A (AAA) Football 2027 Predictions & Top 25 \| Football Coach | class | yes | yes |
| `/colorado/class-4a/` | Colorado Class 4A (AAAA) Football 2027 Predictions & Top 25 \| Football Coach | class | yes | yes |
| `/colorado/class-5a/` | Colorado Class 5A (AAAAA) Football 2027 Predictions & Top 25 \| Football Coach | class | yes | yes |
| `/connecticut/` | Connecticut High School Football 2027 Predictions \| Football Coach | state | yes | yes |
| `/connecticut/class-l/` | Connecticut Class L Football 2027 Predictions & Top 25 \| Football Coach | class | yes | yes |
| `/connecticut/class-ll/` | Connecticut Class LL Football 2027 Predictions & Top 25 \| Football Coach | class | yes | yes |
| `/connecticut/class-m/` | Connecticut Class M Football 2027 Predictions & Top 25 \| Football Coach | class | yes | yes |
| `/connecticut/class-mm/` | Connecticut Class MM Football 2027 Predictions & Top 25 \| Football Coach | class | yes | yes |
| `/connecticut/class-s/` | Connecticut Class S Football 2027 Predictions & Top 25 \| Football Coach | class | yes | yes |
| `/connecticut/class-ss/` | Connecticut Class SS Football 2027 Predictions & Top 25 \| Football Coach | class | yes | yes |
| `/delaware/` | Delaware High School Football 2027 Predictions \| Football Coach | state | yes | yes |
| `/delaware/class-1a/` | Delaware Class 1A Football 2027 Predictions & Top 25 \| Football Coach | class | yes | yes |
| `/delaware/class-2a/` | Delaware Class 2A (AA) Football 2027 Predictions & Top 25 \| Football Coach | class | yes | yes |
| `/delaware/class-3a/` | Delaware Class 3A (AAA) Football 2027 Predictions & Top 25 \| Football Coach | class | yes | yes |
| `/district-of-columbia/` | District of Columbia High School Football 2027 Predictions \| Football Coach | state | yes | yes |
| `/district-of-columbia/private-charter/` | District of Columbia Private/Charter Football 2027 Predictions & Top 25 \| Football Coach | class | yes | yes |
| `/district-of-columbia/stars/` | District of Columbia Stars Football 2027 Predictions & Top 25 \| Football Coach | class | yes | yes |
| `/district-of-columbia/stripes/` | District of Columbia Stripes Football 2027 Predictions & Top 25 \| Football Coach | class | yes | yes |
| `/florida/` | Florida High School Football 2027 Predictions \| Football Coach | state | yes | yes |
| `/florida/class-1a/` | Florida Class 1A Football 2027 Predictions & Top 25 \| Football Coach | class | yes | yes |
| `/florida/class-2a/` | Florida Class 2A (AA) Football 2027 Predictions & Top 25 \| Football Coach | class | yes | yes |
| `/florida/class-3a/` | Florida Class 3A (AAA) Football 2027 Predictions & Top 25 \| Football Coach | class | yes | yes |
| `/florida/class-4a/` | Florida Class 4A (AAAA) Football 2027 Predictions & Top 25 \| Football Coach | class | yes | yes |
| `/florida/class-5a/` | Florida Class 5A (AAAAA) Football 2027 Predictions & Top 25 \| Football Coach | class | yes | yes |
| `/florida/class-6a/` | Florida Class 6A (AAAAAA) Football 2027 Predictions & Top 25 \| Football Coach | class | yes | yes |
| `/florida/independent-no-league/` | Florida Independent (No League) Football 2027 Predictions & Top 25 \| Football Coach | class | yes | yes |
| `/florida/independent-pool-a/` | Florida Independent Pool A Football 2027 Predictions & Top 25 \| Football Coach | class | yes | yes |
| `/florida/independent-pool-b/` | Florida Independent Pool B Football 2027 Predictions & Top 25 \| Football Coach | class | yes | yes |
| `/florida/ssaa-11-man/` | Florida SSAA 11-Man Football 2027 Predictions & Top 25 \| Football Coach | class | yes | yes |
| `/florida/ssaa-atlantic/` | Florida SSAA Atlantic Football 2027 Predictions & Top 25 \| Football Coach | class | yes | yes |
| `/georgia/` | Georgia High School Football 2027 Predictions \| Football Coach | state | yes | yes |
| `/georgia/class-2a/` | Georgia Class 2A (AA) Football 2027 Predictions & Top 25 \| Football Coach | class | yes | yes |
| `/georgia/class-3a/` | Georgia Class 3A (AAA) Football 2027 Predictions & Top 25 \| Football Coach | class | yes | yes |
| `/georgia/class-4a/` | Georgia Class 4A (AAAA) Football 2027 Predictions & Top 25 \| Football Coach | class | yes | yes |
| `/georgia/class-5a/` | Georgia Class 5A (AAAAA) Football 2027 Predictions & Top 25 \| Football Coach | class | yes | yes |
| `/georgia/class-6a/` | Georgia Class 6A (AAAAAA) Football 2027 Predictions & Top 25 \| Football Coach | class | yes | yes |
| `/georgia/class-7a/` | Georgia Class 7A (AAAAAAA) Football 2027 Predictions & Top 25 \| Football Coach | class | yes | yes |
| `/georgia/class-a/` | Georgia Class A Football 2027 Predictions & Top 25 \| Football Coach | class | yes | yes |
| `/georgia/private-class/` | Georgia Private Class Football 2027 Predictions & Top 25 \| Football Coach | class | yes | yes |
| `/hawaii/` | Hawaii High School Football 2027 Predictions \| Football Coach | state | yes | yes |
| `/hawaii/division-i/` | Hawaii Division I Football 2027 Predictions & Top 25 \| Football Coach | class | yes | yes |
| `/hawaii/division-ii/` | Hawaii Division II Football 2027 Predictions & Top 25 \| Football Coach | class | yes | yes |
| `/hawaii/open-division/` | Hawaii Open Division Football 2027 Predictions & Top 25 \| Football Coach | class | yes | yes |
| `/idaho/` | Idaho High School Football 2027 Predictions \| Football Coach | state | yes | yes |
| `/idaho/class-3a/` | Idaho Class 3A (AAA) Football 2027 Predictions & Top 25 \| Football Coach | class | yes | yes |
| `/idaho/class-4a/` | Idaho Class 4A (AAAA) Football 2027 Predictions & Top 25 \| Football Coach | class | yes | yes |
| `/idaho/class-5a/` | Idaho Class 5A (AAAAA) Football 2027 Predictions & Top 25 \| Football Coach | class | yes | yes |
| `/idaho/class-6a/` | Idaho Class 6A (AAAAAA) Football 2027 Predictions & Top 25 \| Football Coach | class | yes | yes |
| `/illinois/` | Illinois High School Football 2027 Predictions \| Football Coach | state | yes | yes |
| `/illinois/class-1a/` | Illinois Class 1A Football 2027 Predictions & Top 25 \| Football Coach | class | yes | yes |
| `/illinois/class-2a/` | Illinois Class 2A (AA) Football 2027 Predictions & Top 25 \| Football Coach | class | yes | yes |
| `/illinois/class-3a/` | Illinois Class 3A (AAA) Football 2027 Predictions & Top 25 \| Football Coach | class | yes | yes |
| `/illinois/class-4a/` | Illinois Class 4A (AAAA) Football 2027 Predictions & Top 25 \| Football Coach | class | yes | yes |
| `/illinois/class-5a/` | Illinois Class 5A (AAAAA) Football 2027 Predictions & Top 25 \| Football Coach | class | yes | yes |
| `/illinois/class-6a/` | Illinois Class 6A (AAAAAA) Football 2027 Predictions & Top 25 \| Football Coach | class | yes | yes |
| `/illinois/class-7a/` | Illinois Class 7A (AAAAAAA) Football 2027 Predictions & Top 25 \| Football Coach | class | yes | yes |
| `/illinois/class-8a/` | Illinois Class 8A Football 2027 Predictions & Top 25 \| Football Coach | class | yes | yes |
| `/indiana/` | Indiana High School Football 2027 Predictions \| Football Coach | state | yes | yes |
| `/indiana/class-1a/` | Indiana Class 1A Football 2027 Predictions & Top 25 \| Football Coach | class | yes | yes |
| `/indiana/class-2a/` | Indiana Class 2A (AA) Football 2027 Predictions & Top 25 \| Football Coach | class | yes | yes |
| `/indiana/class-3a/` | Indiana Class 3A (AAA) Football 2027 Predictions & Top 25 \| Football Coach | class | yes | yes |
| `/indiana/class-4a/` | Indiana Class 4A (AAAA) Football 2027 Predictions & Top 25 \| Football Coach | class | yes | yes |
| `/indiana/class-5a/` | Indiana Class 5A (AAAAA) Football 2027 Predictions & Top 25 \| Football Coach | class | yes | yes |
| `/indiana/class-6a/` | Indiana Class 6A (AAAAAA) Football 2027 Predictions & Top 25 \| Football Coach | class | yes | yes |
| `/iowa/` | Iowa High School Football 2027 Predictions \| Football Coach | state | yes | yes |
| `/iowa/class-1a/` | Iowa Class 1A Football 2027 Predictions & Top 25 \| Football Coach | class | yes | yes |
| `/iowa/class-2a/` | Iowa Class 2A (AA) Football 2027 Predictions & Top 25 \| Football Coach | class | yes | yes |
| `/iowa/class-3a/` | Iowa Class 3A (AAA) Football 2027 Predictions & Top 25 \| Football Coach | class | yes | yes |
| `/iowa/class-4a/` | Iowa Class 4A (AAAA) Football 2027 Predictions & Top 25 \| Football Coach | class | yes | yes |
| `/iowa/class-5a/` | Iowa Class 5A (AAAAA) Football 2027 Predictions & Top 25 \| Football Coach | class | yes | yes |
| `/iowa/class-a/` | Iowa Class A Football 2027 Predictions & Top 25 \| Football Coach | class | yes | yes |
| `/kansas/` | Kansas High School Football 2027 Predictions \| Football Coach | state | yes | yes |
| `/kansas/class-1a/` | Kansas Class 1A Football 2027 Predictions & Top 25 \| Football Coach | class | yes | yes |
| `/kansas/class-2a/` | Kansas Class 2A (AA) Football 2027 Predictions & Top 25 \| Football Coach | class | yes | yes |
| `/kansas/class-3a/` | Kansas Class 3A (AAA) Football 2027 Predictions & Top 25 \| Football Coach | class | yes | yes |
| `/kansas/class-4a/` | Kansas Class 4A (AAAA) Football 2027 Predictions & Top 25 \| Football Coach | class | yes | yes |
| `/kansas/class-5a/` | Kansas Class 5A (AAAAA) Football 2027 Predictions & Top 25 \| Football Coach | class | yes | yes |
| `/kansas/class-6a/` | Kansas Class 6A (AAAAAA) Football 2027 Predictions & Top 25 \| Football Coach | class | yes | yes |
| `/kentucky/` | Kentucky High School Football 2027 Predictions \| Football Coach | state | yes | yes |
| `/kentucky/class-1a/` | Kentucky Class 1A Football 2027 Predictions & Top 25 \| Football Coach | class | yes | yes |
| `/kentucky/class-2a/` | Kentucky Class 2A (AA) Football 2027 Predictions & Top 25 \| Football Coach | class | yes | yes |
| `/kentucky/class-3a/` | Kentucky Class 3A (AAA) Football 2027 Predictions & Top 25 \| Football Coach | class | yes | yes |
| `/kentucky/class-4a/` | Kentucky Class 4A (AAAA) Football 2027 Predictions & Top 25 \| Football Coach | class | yes | yes |
| `/kentucky/class-5a/` | Kentucky Class 5A (AAAAA) Football 2027 Predictions & Top 25 \| Football Coach | class | yes | yes |
| `/kentucky/class-6a/` | Kentucky Class 6A (AAAAAA) Football 2027 Predictions & Top 25 \| Football Coach | class | yes | yes |
| `/louisiana/` | Louisiana High School Football 2027 Predictions \| Football Coach | state | yes | yes |
| `/louisiana/class-1a/` | Louisiana Class 1A Football 2027 Predictions & Top 25 \| Football Coach | class | yes | yes |
| `/louisiana/class-2a/` | Louisiana Class 2A (AA) Football 2027 Predictions & Top 25 \| Football Coach | class | yes | yes |
| `/louisiana/class-3a/` | Louisiana Class 3A (AAA) Football 2027 Predictions & Top 25 \| Football Coach | class | yes | yes |
| `/louisiana/class-4a/` | Louisiana Class 4A (AAAA) Football 2027 Predictions & Top 25 \| Football Coach | class | yes | yes |
| `/louisiana/class-5a/` | Louisiana Class 5A (AAAAA) Football 2027 Predictions & Top 25 \| Football Coach | class | yes | yes |
| `/maine/` | Maine High School Football 2027 Predictions \| Football Coach | state | yes | yes |
| `/maine/class-a/` | Maine Class A Football 2027 Predictions & Top 25 \| Football Coach | class | yes | yes |
| `/maine/class-b/` | Maine Class B Football 2027 Predictions & Top 25 \| Football Coach | class | yes | yes |
| `/maine/class-c/` | Maine Class C Football 2027 Predictions & Top 25 \| Football Coach | class | yes | yes |
| `/maine/class-d/` | Maine Class D Football 2027 Predictions & Top 25 \| Football Coach | class | yes | yes |
| `/maryland/` | Maryland High School Football 2027 Predictions \| Football Coach | state | yes | yes |
| `/maryland/class-1a/` | Maryland Class 1A Football 2027 Predictions & Top 25 \| Football Coach | class | yes | yes |
| `/maryland/class-2a-1a/` | Maryland Class 2A/1A Football 2027 Predictions & Top 25 \| Football Coach | class | yes | yes |
| `/maryland/class-2a/` | Maryland Class 2A (AA) Football 2027 Predictions & Top 25 \| Football Coach | class | yes | yes |
| `/maryland/class-3a/` | Maryland Class 3A (AAA) Football 2027 Predictions & Top 25 \| Football Coach | class | yes | yes |
| `/maryland/class-4a-3a/` | Maryland Class 4A/3A Football 2027 Predictions & Top 25 \| Football Coach | class | yes | yes |
| `/maryland/class-4a/` | Maryland Class 4A (AAAA) Football 2027 Predictions & Top 25 \| Football Coach | class | yes | yes |
| `/maryland/miaa-a/` | Maryland MIAA A Football 2027 Predictions & Top 25 \| Football Coach | class | yes | yes |
| `/maryland/miaa-b/` | Maryland MIAA B Football 2027 Predictions & Top 25 \| Football Coach | class | yes | yes |
| `/massachusetts/` | Massachusetts High School Football 2027 Predictions \| Football Coach | state | yes | yes |
| `/massachusetts/division-1/` | Massachusetts Division 1 Football 2027 Predictions & Top 25 \| Football Coach | class | yes | yes |
| `/massachusetts/division-2/` | Massachusetts Division 2 Football 2027 Predictions & Top 25 \| Football Coach | class | yes | yes |
| `/massachusetts/division-3/` | Massachusetts Division 3 Football 2027 Predictions & Top 25 \| Football Coach | class | yes | yes |
| `/massachusetts/division-4/` | Massachusetts Division 4 Football 2027 Predictions & Top 25 \| Football Coach | class | yes | yes |
| `/massachusetts/division-5/` | Massachusetts Division 5 Football 2027 Predictions & Top 25 \| Football Coach | class | yes | yes |
| `/massachusetts/division-6/` | Massachusetts Division 6 Football 2027 Predictions & Top 25 \| Football Coach | class | yes | yes |
| `/massachusetts/division-7/` | Massachusetts Division 7 Football 2027 Predictions & Top 25 \| Football Coach | class | yes | yes |
| `/massachusetts/division-8/` | Massachusetts Division 8 Football 2027 Predictions & Top 25 \| Football Coach | class | yes | yes |
| `/michigan/` | Michigan High School Football 2027 Predictions \| Football Coach | state | yes | yes |
| `/michigan/division-1/` | Michigan Division 1 Football 2027 Predictions & Top 25 \| Football Coach | class | yes | yes |
| `/michigan/division-2/` | Michigan Division 2 Football 2027 Predictions & Top 25 \| Football Coach | class | yes | yes |
| `/michigan/division-3/` | Michigan Division 3 Football 2027 Predictions & Top 25 \| Football Coach | class | yes | yes |
| `/michigan/division-4/` | Michigan Division 4 Football 2027 Predictions & Top 25 \| Football Coach | class | yes | yes |
| `/michigan/division-5/` | Michigan Division 5 Football 2027 Predictions & Top 25 \| Football Coach | class | yes | yes |
| `/michigan/division-6/` | Michigan Division 6 Football 2027 Predictions & Top 25 \| Football Coach | class | yes | yes |
| `/michigan/division-7/` | Michigan Division 7 Football 2027 Predictions & Top 25 \| Football Coach | class | yes | yes |
| `/michigan/division-8/` | Michigan Division 8 Football 2027 Predictions & Top 25 \| Football Coach | class | yes | yes |
| `/minnesota/` | Minnesota High School Football 2027 Predictions \| Football Coach | state | yes | yes |
| `/minnesota/class-1a/` | Minnesota Class 1A Football 2027 Predictions & Top 25 \| Football Coach | class | yes | yes |
| `/minnesota/class-2a/` | Minnesota Class 2A (AA) Football 2027 Predictions & Top 25 \| Football Coach | class | yes | yes |
| `/minnesota/class-3a/` | Minnesota Class 3A (AAA) Football 2027 Predictions & Top 25 \| Football Coach | class | yes | yes |
| `/minnesota/class-4a/` | Minnesota Class 4A (AAAA) Football 2027 Predictions & Top 25 \| Football Coach | class | yes | yes |
| `/minnesota/class-5a/` | Minnesota Class 5A (AAAAA) Football 2027 Predictions & Top 25 \| Football Coach | class | yes | yes |
| `/minnesota/class-6a/` | Minnesota Class 6A (AAAAAA) Football 2027 Predictions & Top 25 \| Football Coach | class | yes | yes |
| `/mississippi/` | Mississippi High School Football 2027 Predictions \| Football Coach | state | yes | yes |
| `/mississippi/class-1a/` | Mississippi Class 1A Football 2027 Predictions & Top 25 \| Football Coach | class | yes | yes |
| `/mississippi/class-2a/` | Mississippi Class 2A (AA) Football 2027 Predictions & Top 25 \| Football Coach | class | yes | yes |
| `/mississippi/class-3a/` | Mississippi Class 3A (AAA) Football 2027 Predictions & Top 25 \| Football Coach | class | yes | yes |
| `/mississippi/class-4a/` | Mississippi Class 4A (AAAA) Football 2027 Predictions & Top 25 \| Football Coach | class | yes | yes |
| `/mississippi/class-5a/` | Mississippi Class 5A (AAAAA) Football 2027 Predictions & Top 25 \| Football Coach | class | yes | yes |
| `/mississippi/class-6a/` | Mississippi Class 6A (AAAAAA) Football 2027 Predictions & Top 25 \| Football Coach | class | yes | yes |
| `/mississippi/class-7a/` | Mississippi Class 7A (AAAAAAA) Football 2027 Predictions & Top 25 \| Football Coach | class | yes | yes |
| `/missouri/` | Missouri High School Football 2027 Predictions \| Football Coach | state | yes | yes |
| `/missouri/class-1/` | Missouri Class 1 Football 2027 Predictions & Top 25 \| Football Coach | class | yes | yes |
| `/missouri/class-2/` | Missouri Class 2 Football 2027 Predictions & Top 25 \| Football Coach | class | yes | yes |
| `/missouri/class-3/` | Missouri Class 3 Football 2027 Predictions & Top 25 \| Football Coach | class | yes | yes |
| `/missouri/class-4/` | Missouri Class 4 Football 2027 Predictions & Top 25 \| Football Coach | class | yes | yes |
| `/missouri/class-5/` | Missouri Class 5 Football 2027 Predictions & Top 25 \| Football Coach | class | yes | yes |
| `/missouri/class-6/` | Missouri Class 6 Football 2027 Predictions & Top 25 \| Football Coach | class | yes | yes |
| `/montana/` | Montana High School Football 2027 Predictions \| Football Coach | state | yes | yes |
| `/montana/class-a/` | Montana Class A Football 2027 Predictions & Top 25 \| Football Coach | class | yes | yes |
| `/montana/class-aa/` | Montana Class AA Football 2027 Predictions & Top 25 \| Football Coach | class | yes | yes |
| `/montana/class-b/` | Montana Class B Football 2027 Predictions & Top 25 \| Football Coach | class | yes | yes |
| `/nebraska/` | Nebraska High School Football 2027 Predictions \| Football Coach | state | yes | yes |
| `/nebraska/class-a/` | Nebraska Class A Football 2027 Predictions & Top 25 \| Football Coach | class | yes | yes |
| `/nebraska/class-b/` | Nebraska Class B Football 2027 Predictions & Top 25 \| Football Coach | class | yes | yes |
| `/nebraska/class-c-1/` | Nebraska Class C-1 Football 2027 Predictions & Top 25 \| Football Coach | class | yes | yes |
| `/nebraska/class-c-2/` | Nebraska Class C-2 Football 2027 Predictions & Top 25 \| Football Coach | class | yes | yes |
| `/nevada/` | Nevada High School Football 2027 Predictions \| Football Coach | state | yes | yes |
| `/nevada/class-2a/` | Nevada Class 2A (AA) Football 2027 Predictions & Top 25 \| Football Coach | class | yes | yes |
| `/nevada/class-3a/` | Nevada Class 3A (AAA) Football 2027 Predictions & Top 25 \| Football Coach | class | yes | yes |
| `/nevada/class-4a/` | Nevada Class 4A (AAAA) Football 2027 Predictions & Top 25 \| Football Coach | class | yes | yes |
| `/nevada/class-5a/` | Nevada Class 5A (AAAAA) Football 2027 Predictions & Top 25 \| Football Coach | class | yes | yes |
| `/nevada/independent/` | Nevada Independent Football 2027 Predictions & Top 25 \| Football Coach | class | yes | yes |
| `/new-hampshire/` | New Hampshire High School Football 2027 Predictions \| Football Coach | state | yes | yes |
| `/new-hampshire/division-i/` | New Hampshire Division I Football 2027 Predictions & Top 25 \| Football Coach | class | yes | yes |
| `/new-hampshire/division-ii/` | New Hampshire Division II Football 2027 Predictions & Top 25 \| Football Coach | class | yes | yes |
| `/new-hampshire/division-iii/` | New Hampshire Division III Football 2027 Predictions & Top 25 \| Football Coach | class | yes | yes |
| `/new-hampshire/division-iv/` | New Hampshire Division IV Football 2027 Predictions & Top 25 \| Football Coach | class | yes | yes |
| `/new-jersey/` | New Jersey High School Football 2027 Predictions \| Football Coach | state | yes | yes |
| `/new-jersey/group-1/` | New Jersey Group 1 Football 2027 Predictions & Top 25 \| Football Coach | class | yes | yes |
| `/new-jersey/group-2/` | New Jersey Group 2 Football 2027 Predictions & Top 25 \| Football Coach | class | yes | yes |
| `/new-jersey/group-3/` | New Jersey Group 3 Football 2027 Predictions & Top 25 \| Football Coach | class | yes | yes |
| `/new-jersey/group-4/` | New Jersey Group 4 Football 2027 Predictions & Top 25 \| Football Coach | class | yes | yes |
| `/new-jersey/group-5/` | New Jersey Group 5 Football 2027 Predictions & Top 25 \| Football Coach | class | yes | yes |
| `/new-jersey/non-public-a/` | New Jersey Non-Public A Football 2027 Predictions & Top 25 \| Football Coach | class | yes | yes |
| `/new-jersey/non-public-b/` | New Jersey Non-Public B Football 2027 Predictions & Top 25 \| Football Coach | class | yes | yes |
| `/new-mexico/` | New Mexico High School Football 2027 Predictions \| Football Coach | state | yes | yes |
| `/new-mexico/class-2a/` | New Mexico Class 2A (AA) Football 2027 Predictions & Top 25 \| Football Coach | class | yes | yes |
| `/new-mexico/class-3a/` | New Mexico Class 3A (AAA) Football 2027 Predictions & Top 25 \| Football Coach | class | yes | yes |
| `/new-mexico/class-4a/` | New Mexico Class 4A (AAAA) Football 2027 Predictions & Top 25 \| Football Coach | class | yes | yes |
| `/new-mexico/class-5a/` | New Mexico Class 5A (AAAAA) Football 2027 Predictions & Top 25 \| Football Coach | class | yes | yes |
| `/new-mexico/class-6a/` | New Mexico Class 6A (AAAAAA) Football 2027 Predictions & Top 25 \| Football Coach | class | yes | yes |
| `/new-york/` | New York High School Football 2027 Predictions \| Football Coach | state | yes | yes |
| `/new-york/class-1a/` | New York Class 1A Football 2027 Predictions & Top 25 \| Football Coach | class | yes | yes |
| `/new-york/class-2a/` | New York Class 2A Football 2027 Predictions & Top 25 \| Football Coach | class | yes | yes |
| `/new-york/class-3a/` | New York Class 3A Football 2027 Predictions & Top 25 \| Football Coach | class | yes | yes |
| `/new-york/class-4a/` | New York Class 4A Football 2027 Predictions & Top 25 \| Football Coach | class | yes | yes |
| `/new-york/class-a/` | New York Class A Football 2027 Predictions & Top 25 \| Football Coach | class | yes | yes |
| `/new-york/class-aa-i/` | New York Class AA-I Football 2027 Predictions & Top 25 \| Football Coach | class | yes | yes |
| `/new-york/class-aa/` | New York Class AA Football 2027 Predictions & Top 25 \| Football Coach | class | yes | yes |
| `/new-york/class-aaa/` | New York Class AAA Football 2027 Predictions & Top 25 \| Football Coach | class | yes | yes |
| `/new-york/class-b/` | New York Class B Football 2027 Predictions & Top 25 \| Football Coach | class | yes | yes |
| `/new-york/class-c/` | New York Class C Football 2027 Predictions & Top 25 \| Football Coach | class | yes | yes |
| `/new-york/class-d/` | New York Class D Football 2027 Predictions & Top 25 \| Football Coach | class | yes | yes |
| `/new-york/class-i/` | New York Class I Football 2027 Predictions & Top 25 \| Football Coach | class | yes | yes |
| `/new-york/class-ii/` | New York Class II Football 2027 Predictions & Top 25 \| Football Coach | class | yes | yes |
| `/new-york/class-iii/` | New York Class III Football 2027 Predictions & Top 25 \| Football Coach | class | yes | yes |
| `/new-york/class-iv/` | New York Class IV Football 2027 Predictions & Top 25 \| Football Coach | class | yes | yes |
| `/new-york/class-mmaa/` | New York Class MMAA Football 2027 Predictions & Top 25 \| Football Coach | class | yes | yes |
| `/new-york/prep/` | New York Prep Football 2027 Predictions & Top 25 \| Football Coach | class | yes | yes |
| `/north-carolina/` | North Carolina High School Football 2027 Predictions \| Football Coach | state | yes | yes |
| `/north-carolina/class-1a/` | North Carolina Class 1A Football 2027 Predictions & Top 25 \| Football Coach | class | yes | yes |
| `/north-carolina/class-2a/` | North Carolina Class 2A (AA) Football 2027 Predictions & Top 25 \| Football Coach | class | yes | yes |
| `/north-carolina/class-3a/` | North Carolina Class 3A (AAA) Football 2027 Predictions & Top 25 \| Football Coach | class | yes | yes |
| `/north-carolina/class-4a/` | North Carolina Class 4A (AAAA) Football 2027 Predictions & Top 25 \| Football Coach | class | yes | yes |
| `/north-carolina/class-5a/` | North Carolina Class 5A (AAAAA) Football 2027 Predictions & Top 25 \| Football Coach | class | yes | yes |
| `/north-carolina/class-6a/` | North Carolina Class 6A (AAAAAA) Football 2027 Predictions & Top 25 \| Football Coach | class | yes | yes |
| `/north-carolina/class-7a/` | North Carolina Class 7A (AAAAAAA) Football 2027 Predictions & Top 25 \| Football Coach | class | yes | yes |
| `/north-carolina/class-8a/` | North Carolina Class 8A Football 2027 Predictions & Top 25 \| Football Coach | class | yes | yes |
| `/north-dakota/` | North Dakota High School Football 2027 Predictions \| Football Coach | state | yes | yes |
| `/north-dakota/class-a/` | North Dakota Class A Football 2027 Predictions & Top 25 \| Football Coach | class | yes | yes |
| `/north-dakota/class-aa/` | North Dakota Class AA (2A) Football 2027 Predictions & Top 25 \| Football Coach | class | yes | yes |
| `/north-dakota/class-aaa/` | North Dakota Class AAA (3A) Football 2027 Predictions & Top 25 \| Football Coach | class | yes | yes |
| `/ohio/` | Ohio High School Football 2027 Predictions \| Football Coach | state | yes | yes |
| `/ohio/division-i/` | Ohio Division I Football 2027 Predictions & Top 25 \| Football Coach | class | yes | yes |
| `/ohio/division-ii/` | Ohio Division II Football 2027 Predictions & Top 25 \| Football Coach | class | yes | yes |
| `/ohio/division-iii/` | Ohio Division III Football 2027 Predictions & Top 25 \| Football Coach | class | yes | yes |
| `/ohio/division-iv/` | Ohio Division IV Football 2027 Predictions & Top 25 \| Football Coach | class | yes | yes |
| `/ohio/division-v/` | Ohio Division V Football 2027 Predictions & Top 25 \| Football Coach | class | yes | yes |
| `/ohio/division-vi/` | Ohio Division VI Football 2027 Predictions & Top 25 \| Football Coach | class | yes | yes |
| `/ohio/division-vii/` | Ohio Division VII Football 2027 Predictions & Top 25 \| Football Coach | class | yes | yes |
| `/oklahoma/` | Oklahoma High School Football 2027 Predictions \| Football Coach | state | yes | yes |
| `/oklahoma/class-2a-division-i/` | Oklahoma Class 2A Division I Football 2027 Predictions & Top 25 \| Football Coach | class | yes | yes |
| `/oklahoma/class-2a-division-ii/` | Oklahoma Class 2A Division II Football 2027 Predictions & Top 25 \| Football Coach | class | yes | yes |
| `/oklahoma/class-3a/` | Oklahoma Class 3A (AAA) Football 2027 Predictions & Top 25 \| Football Coach | class | yes | yes |
| `/oklahoma/class-4a/` | Oklahoma Class 4A (AAAA) Football 2027 Predictions & Top 25 \| Football Coach | class | yes | yes |
| `/oklahoma/class-5a/` | Oklahoma Class 5A (AAAAA) Football 2027 Predictions & Top 25 \| Football Coach | class | yes | yes |
| `/oklahoma/class-6a-division-i/` | Oklahoma Class 6A Division I Football 2027 Predictions & Top 25 \| Football Coach | class | yes | yes |
| `/oklahoma/class-6a-division-ii/` | Oklahoma Class 6A Division II Football 2027 Predictions & Top 25 \| Football Coach | class | yes | yes |
| `/oklahoma/class-a-division-i/` | Oklahoma Class A Division I Football 2027 Predictions & Top 25 \| Football Coach | class | yes | yes |
| `/oklahoma/class-a-division-ii/` | Oklahoma Class A Division II Football 2027 Predictions & Top 25 \| Football Coach | class | yes | yes |
| `/oregon/` | Oregon High School Football 2027 Predictions \| Football Coach | state | yes | yes |
| `/oregon/class-3a/` | Oregon Class 3A (AAA) Football 2027 Predictions & Top 25 \| Football Coach | class | yes | yes |
| `/oregon/class-4a/` | Oregon Class 4A (AAAA) Football 2027 Predictions & Top 25 \| Football Coach | class | yes | yes |
| `/oregon/class-5a/` | Oregon Class 5A (AAAAA) Football 2027 Predictions & Top 25 \| Football Coach | class | yes | yes |
| `/oregon/class-6a/` | Oregon Class 6A (AAAAAA) Football 2027 Predictions & Top 25 \| Football Coach | class | yes | yes |
| `/pennsylvania/` | Pennsylvania High School Football 2027 Predictions \| Football Coach | state | yes | yes |
| `/pennsylvania/class-1a/` | Pennsylvania Class 1A Football 2027 Predictions & Top 25 \| Football Coach | class | yes | yes |
| `/pennsylvania/class-2a/` | Pennsylvania Class 2A (AA) Football 2027 Predictions & Top 25 \| Football Coach | class | yes | yes |
| `/pennsylvania/class-3a/` | Pennsylvania Class 3A (AAA) Football 2027 Predictions & Top 25 \| Football Coach | class | yes | yes |
| `/pennsylvania/class-4a/` | Pennsylvania Class 4A (AAAA) Football 2027 Predictions & Top 25 \| Football Coach | class | yes | yes |
| `/pennsylvania/class-5a/` | Pennsylvania Class 5A (AAAAA) Football 2027 Predictions & Top 25 \| Football Coach | class | yes | yes |
| `/pennsylvania/class-6a/` | Pennsylvania Class 6A (AAAAAA) Football 2027 Predictions & Top 25 \| Football Coach | class | yes | yes |
| `/rhode-island/` | Rhode Island High School Football 2027 Predictions \| Football Coach | state | yes | yes |
| `/rhode-island/division-i/` | Rhode Island Division I Football 2027 Predictions & Top 25 \| Football Coach | class | yes | yes |
| `/rhode-island/division-ii/` | Rhode Island Division II Football 2027 Predictions & Top 25 \| Football Coach | class | yes | yes |
| `/rhode-island/division-iii/` | Rhode Island Division III Football 2027 Predictions & Top 25 \| Football Coach | class | yes | yes |
| `/rhode-island/division-iv/` | Rhode Island Division IV Football 2027 Predictions & Top 25 \| Football Coach | class | yes | yes |
| `/south-carolina/` | South Carolina High School Football 2027 Predictions \| Football Coach | state | yes | yes |
| `/south-carolina/class-a/` | South Carolina Class A Football 2027 Predictions & Top 25 \| Football Coach | class | yes | yes |
| `/south-carolina/class-aa/` | South Carolina Class AA (2A) Football 2027 Predictions & Top 25 \| Football Coach | class | yes | yes |
| `/south-carolina/class-aaa/` | South Carolina Class AAA (3A) Football 2027 Predictions & Top 25 \| Football Coach | class | yes | yes |
| `/south-carolina/class-aaaa/` | South Carolina Class AAAA (4A) Football 2027 Predictions & Top 25 \| Football Coach | class | yes | yes |
| `/south-carolina/class-aaaaa/` | South Carolina Class AAAAA (5A) Football 2027 Predictions & Top 25 \| Football Coach | class | yes | yes |
| `/south-dakota/` | South Dakota High School Football 2027 Predictions \| Football Coach | state | yes | yes |
| `/south-dakota/class-11a/` | South Dakota Class 11A Football 2027 Predictions & Top 25 \| Football Coach | class | yes | yes |
| `/south-dakota/class-11aa/` | South Dakota Class 11AA Football 2027 Predictions & Top 25 \| Football Coach | class | yes | yes |
| `/south-dakota/class-11aaa/` | South Dakota Class 11AAA Football 2027 Predictions & Top 25 \| Football Coach | class | yes | yes |
| `/south-dakota/class-11b/` | South Dakota Class 11B Football 2027 Predictions & Top 25 \| Football Coach | class | yes | yes |
| `/tennessee/` | Tennessee High School Football 2027 Predictions \| Football Coach | state | yes | yes |
| `/tennessee/class-1a/` | Tennessee Class 1A Football 2027 Predictions & Top 25 \| Football Coach | class | yes | yes |
| `/tennessee/class-2a/` | Tennessee Class 2A (AA) Football 2027 Predictions & Top 25 \| Football Coach | class | yes | yes |
| `/tennessee/class-3a/` | Tennessee Class 3A (AAA) Football 2027 Predictions & Top 25 \| Football Coach | class | yes | yes |
| `/tennessee/class-4a/` | Tennessee Class 4A (AAAA) Football 2027 Predictions & Top 25 \| Football Coach | class | yes | yes |
| `/tennessee/class-5a/` | Tennessee Class 5A (AAAAA) Football 2027 Predictions & Top 25 \| Football Coach | class | yes | yes |
| `/tennessee/class-6a/` | Tennessee Class 6A (AAAAAA) Football 2027 Predictions & Top 25 \| Football Coach | class | yes | yes |
| `/tennessee/division-ii-a/` | Tennessee Division II-A Football 2027 Predictions & Top 25 \| Football Coach | class | yes | yes |
| `/tennessee/division-ii-aa/` | Tennessee Division II-AA Football 2027 Predictions & Top 25 \| Football Coach | class | yes | yes |
| `/tennessee/division-ii-aaa/` | Tennessee Division II-AAA Football 2027 Predictions & Top 25 \| Football Coach | class | yes | yes |
| `/texas/` | Texas High School Football 2027 Predictions \| Football Coach | state | yes | yes |
| `/texas/class-2a-division-i/` | Texas Class 2A Division I (AA Division I) Football 2027 Predictions & Top 25 \| Football Coach | class | yes | yes |
| `/texas/class-2a-division-ii/` | Texas Class 2A Division II (AA Division II) Football 2027 Predictions & Top 25 \| Football Coach | class | yes | yes |
| `/texas/class-3a-division-i/` | Texas Class 3A Division I (AAA Division I) Football 2027 Predictions & Top 25 \| Football Coach | class | yes | yes |
| `/texas/class-3a-division-ii/` | Texas Class 3A Division II (AAA Division II) Football 2027 Predictions & Top 25 \| Football Coach | class | yes | yes |
| `/texas/class-4a-division-i/` | Texas Class 4A Division I (AAAA Division I) Football 2027 Predictions & Top 25 \| Football Coach | class | yes | yes |
| `/texas/class-4a-division-ii/` | Texas Class 4A Division II (AAAA Division II) Football 2027 Predictions & Top 25 \| Football Coach | class | yes | yes |
| `/texas/class-5a-division-i/` | Texas Class 5A Division I (AAAAA Division I) Football 2027 Predictions & Top 25 \| Football Coach | class | yes | yes |
| `/texas/class-5a-division-ii/` | Texas Class 5A Division II (AAAAA Division II) Football 2027 Predictions & Top 25 \| Football Coach | class | yes | yes |
| `/texas/class-6a/` | Texas Class 6A (AAAAAA) Football 2027 Predictions & Top 25 \| Football Coach | class | yes | yes |
| `/texas/spc-3a/` | Texas SPC 3A Football 2027 Predictions & Top 25 \| Football Coach | class | yes | yes |
| `/texas/spc-4a/` | Texas SPC 4A Football 2027 Predictions & Top 25 \| Football Coach | class | yes | yes |
| `/texas/tapps-division-i/` | Texas TAPPS Division I Football 2027 Predictions & Top 25 \| Football Coach | class | yes | yes |
| `/texas/tapps-division-ii/` | Texas TAPPS Division II Football 2027 Predictions & Top 25 \| Football Coach | class | yes | yes |
| `/texas/tapps-division-iii/` | Texas TAPPS Division III Football 2027 Predictions & Top 25 \| Football Coach | class | yes | yes |
| `/texas/tapps-division-iv/` | Texas TAPPS Division IV Football 2027 Predictions & Top 25 \| Football Coach | class | yes | yes |
| `/utah/` | Utah High School Football 2027 Predictions \| Football Coach | state | yes | yes |
| `/utah/class-1a/` | Utah Class 1A Football 2027 Predictions & Top 25 \| Football Coach | class | yes | yes |
| `/utah/class-2a/` | Utah Class 2A (AA) Football 2027 Predictions & Top 25 \| Football Coach | class | yes | yes |
| `/utah/class-3a/` | Utah Class 3A (AAA) Football 2027 Predictions & Top 25 \| Football Coach | class | yes | yes |
| `/utah/class-4a/` | Utah Class 4A (AAAA) Football 2027 Predictions & Top 25 \| Football Coach | class | yes | yes |
| `/utah/class-5a/` | Utah Class 5A (AAAAA) Football 2027 Predictions & Top 25 \| Football Coach | class | yes | yes |
| `/utah/class-6a/` | Utah Class 6A (AAAAAA) Football 2027 Predictions & Top 25 \| Football Coach | class | yes | yes |
| `/vermont/` | Vermont High School Football 2027 Predictions \| Football Coach | state | yes | yes |
| `/vermont/division-i/` | Vermont Division I Football 2027 Predictions & Top 25 \| Football Coach | class | yes | yes |
| `/vermont/division-ii/` | Vermont Division II Football 2027 Predictions & Top 25 \| Football Coach | class | yes | yes |
| `/vermont/division-iii/` | Vermont Division III Football 2027 Predictions & Top 25 \| Football Coach | class | yes | yes |
| `/virginia/` | Virginia High School Football 2027 Predictions \| Football Coach | state | yes | yes |
| `/virginia/class-1/` | Virginia Class 1 Football 2027 Predictions & Top 25 \| Football Coach | class | yes | yes |
| `/virginia/class-2/` | Virginia Class 2 Football 2027 Predictions & Top 25 \| Football Coach | class | yes | yes |
| `/virginia/class-3/` | Virginia Class 3 Football 2027 Predictions & Top 25 \| Football Coach | class | yes | yes |
| `/virginia/class-4/` | Virginia Class 4 Football 2027 Predictions & Top 25 \| Football Coach | class | yes | yes |
| `/virginia/class-5/` | Virginia Class 5 Football 2027 Predictions & Top 25 \| Football Coach | class | yes | yes |
| `/virginia/class-6/` | Virginia Class 6 Football 2027 Predictions & Top 25 \| Football Coach | class | yes | yes |
| `/virginia/visaa-division-i/` | Virginia VISAA Division I Football 2027 Predictions & Top 25 \| Football Coach | class | yes | yes |
| `/virginia/visaa-division-ii-a/` | Virginia VISAA Division II-A Football 2027 Predictions & Top 25 \| Football Coach | class | yes | yes |
| `/washington/` | Washington High School Football 2027 Predictions \| Football Coach | state | yes | yes |
| `/washington/class-1a/` | Washington Class 1A Football 2027 Predictions & Top 25 \| Football Coach | class | yes | yes |
| `/washington/class-2a/` | Washington Class 2A (AA) Football 2027 Predictions & Top 25 \| Football Coach | class | yes | yes |
| `/washington/class-2b/` | Washington Class 2B Football 2027 Predictions & Top 25 \| Football Coach | class | yes | yes |
| `/washington/class-3a/` | Washington Class 3A (AAA) Football 2027 Predictions & Top 25 \| Football Coach | class | yes | yes |
| `/washington/class-4a/` | Washington Class 4A (AAAA) Football 2027 Predictions & Top 25 \| Football Coach | class | yes | yes |
| `/west-virginia/` | West Virginia High School Football 2027 Predictions \| Football Coach | state | yes | yes |
| `/west-virginia/class-a/` | West Virginia Class A Football 2027 Predictions & Top 25 \| Football Coach | class | yes | yes |
| `/west-virginia/class-aa/` | West Virginia Class AA (2A) Football 2027 Predictions & Top 25 \| Football Coach | class | yes | yes |
| `/west-virginia/class-aaa/` | West Virginia Class AAA (3A) Football 2027 Predictions & Top 25 \| Football Coach | class | yes | yes |
| `/west-virginia/class-aaaa/` | West Virginia Class AAAA (4A) Football 2027 Predictions & Top 25 \| Football Coach | class | yes | yes |
| `/wisconsin/` | Wisconsin High School Football 2027 Predictions \| Football Coach | state | yes | yes |
| `/wisconsin/division-1/` | Wisconsin Division 1 Football 2027 Predictions & Top 25 \| Football Coach | class | yes | yes |
| `/wisconsin/division-2/` | Wisconsin Division 2 Football 2027 Predictions & Top 25 \| Football Coach | class | yes | yes |
| `/wisconsin/division-3/` | Wisconsin Division 3 Football 2027 Predictions & Top 25 \| Football Coach | class | yes | yes |
| `/wisconsin/division-4/` | Wisconsin Division 4 Football 2027 Predictions & Top 25 \| Football Coach | class | yes | yes |
| `/wisconsin/division-5/` | Wisconsin Division 5 Football 2027 Predictions & Top 25 \| Football Coach | class | yes | yes |
| `/wisconsin/division-6/` | Wisconsin Division 6 Football 2027 Predictions & Top 25 \| Football Coach | class | yes | yes |
| `/wisconsin/division-7/` | Wisconsin Division 7 Football 2027 Predictions & Top 25 \| Football Coach | class | yes | yes |
| `/wyoming/` | Wyoming High School Football 2027 Predictions \| Football Coach | state | yes | yes |
| `/wyoming/class-2a/` | Wyoming Class 2A (AA) Football 2027 Predictions & Top 25 \| Football Coach | class | yes | yes |
| `/wyoming/class-3a/` | Wyoming Class 3A (AAA) Football 2027 Predictions & Top 25 \| Football Coach | class | yes | yes |
| `/wyoming/class-4a/` | Wyoming Class 4A (AAAA) Football 2027 Predictions & Top 25 \| Football Coach | class | yes | yes |

## School pages by state (13,487)

One shared page serves every school: `/team_page/?state=<state>&school=<school>`, in lowercase with hyphens
("St. Peter's Prep" → `st-peter-s-prep`; a name its state has twice ends with the town). The addresses are frozen in
`scripts/data/school-slugs.json`. Every school is in its state's sitemap, unless its class is closed to search engines
(`scripts/hub-pages/closed.json`, empty unless needed).

| State | Schools | Open to search engines | Sitemap |
| --- | --- | --- | --- |
| Alabama | 394 | 394 | `/sitemaps/alabama.xml` |
| Alaska | 21 | 21 | `/sitemaps/alaska.xml` |
| Arizona | 287 | 287 | `/sitemaps/arizona.xml` |
| Arkansas | 189 | 189 | `/sitemaps/arkansas.xml` |
| California | 1053 | 1053 | `/sitemaps/california.xml` |
| Colorado | 201 | 201 | `/sitemaps/colorado.xml` |
| Connecticut | 135 | 135 | `/sitemaps/connecticut.xml` |
| Delaware | 47 | 47 | `/sitemaps/delaware.xml` |
| District of Columbia | 24 | 24 | `/sitemaps/district-of-columbia.xml` |
| Florida | 557 | 557 | `/sitemaps/florida.xml` |
| Georgia | 413 | 413 | `/sitemaps/georgia.xml` |
| Hawaii | 44 | 44 | `/sitemaps/hawaii.xml` |
| Idaho | 88 | 88 | `/sitemaps/idaho.xml` |
| Illinois | 401 | 401 | `/sitemaps/illinois.xml` |
| Indiana | 316 | 316 | `/sitemaps/indiana.xml` |
| Iowa | 260 | 260 | `/sitemaps/iowa.xml` |
| Kansas | 213 | 213 | `/sitemaps/kansas.xml` |
| Kentucky | 218 | 218 | `/sitemaps/kentucky.xml` |
| Louisiana | 307 | 307 | `/sitemaps/louisiana.xml` |
| Maine | 55 | 55 | `/sitemaps/maine.xml` |
| Maryland | 201 | 201 | `/sitemaps/maryland.xml` |
| Massachusetts | 272 | 272 | `/sitemaps/massachusetts.xml` |
| Michigan | 487 | 487 | `/sitemaps/michigan.xml` |
| Minnesota | 284 | 284 | `/sitemaps/minnesota.xml` |
| Mississippi | 225 | 225 | `/sitemaps/mississippi.xml` |
| Missouri | 299 | 299 | `/sitemaps/missouri.xml` |
| Montana | 67 | 67 | `/sitemaps/montana.xml` |
| Nebraska | 122 | 122 | `/sitemaps/nebraska.xml` |
| Nevada | 77 | 77 | `/sitemaps/nevada.xml` |
| New Hampshire | 58 | 58 | `/sitemaps/new-hampshire.xml` |
| New Jersey | 335 | 335 | `/sitemaps/new-jersey.xml` |
| New Mexico | 89 | 89 | `/sitemaps/new-mexico.xml` |
| New York | 528 | 528 | `/sitemaps/new-york.xml` |
| North Carolina | 395 | 395 | `/sitemaps/north-carolina.xml` |
| North Dakota | 58 | 58 | `/sitemaps/north-dakota.xml` |
| Ohio | 706 | 706 | `/sitemaps/ohio.xml` |
| Oklahoma | 256 | 256 | `/sitemaps/oklahoma.xml` |
| Oregon | 146 | 146 | `/sitemaps/oregon.xml` |
| Pennsylvania | 553 | 553 | `/sitemaps/pennsylvania.xml` |
| Rhode Island | 42 | 42 | `/sitemaps/rhode-island.xml` |
| South Carolina | 209 | 209 | `/sitemaps/south-carolina.xml` |
| South Dakota | 52 | 52 | `/sitemaps/south-dakota.xml` |
| Tennessee | 346 | 346 | `/sitemaps/tennessee.xml` |
| Texas | 1190 | 1190 | `/sitemaps/texas.xml` |
| Utah | 106 | 106 | `/sitemaps/utah.xml` |
| Vermont | 29 | 29 | `/sitemaps/vermont.xml` |
| Virginia | 341 | 341 | `/sitemaps/virginia.xml` |
| Washington | 289 | 289 | `/sitemaps/washington.xml` |
| West Virginia | 110 | 110 | `/sitemaps/west-virginia.xml` |
| Wisconsin | 355 | 355 | `/sitemaps/wisconsin.xml` |
| Wyoming | 37 | 37 | `/sitemaps/wyoming.xml` |
