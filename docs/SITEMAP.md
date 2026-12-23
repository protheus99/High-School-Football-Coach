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

Exceptions (`OVERRIDES` in `pages.mjs`): none.


## What vendors get

- `https://footballcoachgame.com/vendor-pages.json`: every page they may use, with the rules (13854 pages today).
- `https://footballcoachgame.com/sitemap.xml`: what search engines may list, split into one file per state.
- `docs/site-pages.csv` (not on the site): every page, for a spreadsheet.

## Pages (372, without the schools)

| Address | Title | Kind | Index | Vendors |
| --- | --- | --- | --- | --- |
| `/` | Football Coach Game \| High School Football Sim | game | yes | yes |
| `/about` | About the Game | info | yes | yes |
| `/privacy` | Privacy Policy | legal | yes | no |
| `/terms` | Terms of Service | legal | yes | no |
| `/start/` | Get ready to coach · Football Coach | start | no | no |
| `/replay-data/` | Match field play data | private | no | no |
| `/playtest/` | Playtest pages | private | no | no |
| `/alabama/` | Football Game: Alabama high school – can you win state? | state | yes | yes |
| `/alabama/class-1a/` | Alabama Class 1A football – think you can win state? | class | yes | yes |
| `/alabama/class-2a/` | Alabama Class 2A football – can you win state? | class | yes | yes |
| `/alabama/class-3a/` | Football Game: Alabama Class 3A – think you can win state? | class | yes | yes |
| `/alabama/class-4a/` | Football Game: Alabama Class 4A – think you can win state? | class | yes | yes |
| `/alabama/class-5a/` | Football Game: Alabama Class 5A – can you win state? | class | yes | yes |
| `/alabama/class-6a/` | Alabama Class 6A football – think you can win state? | class | yes | yes |
| `/alabama/private-class-a/` | Football Game: Alabama Private Class A – think you can win the title? | class | yes | yes |
| `/alabama/private-class-aa/` | Football Game: Alabama Private Class AA – can you win the title? | class | yes | yes |
| `/alaska/` | Football Game: Alaska high school – can you win state? | state | yes | yes |
| `/alaska/division-i/` | Alaska Division I football – can you win state? | class | yes | yes |
| `/alaska/division-ii/` | Football Game: Alaska Division II – can you win state? | class | yes | yes |
| `/arizona/` | Football Game: Arizona high school – can you win state? | state | yes | yes |
| `/arizona/class-1a/` | Arizona Class 1A football – think you can win state? | class | yes | yes |
| `/arizona/class-2a/` | Football Game: Arizona Class 2A – think you can win state? | class | yes | yes |
| `/arizona/class-3a/` | Arizona Class 3A football – think you can win state? | class | yes | yes |
| `/arizona/class-4a/` | Football Game: Arizona Class 4A – think you can win state? | class | yes | yes |
| `/arizona/class-5a/` | Arizona Class 5A football – think you can win state? | class | yes | yes |
| `/arizona/class-6a/` | Arizona Class 6A football – can you win state? | class | yes | yes |
| `/arkansas/` | Football Game: Arkansas high school – can you win state? | state | yes | yes |
| `/arkansas/class-2a/` | Football Game: Arkansas Class 2A – can you win state? | class | yes | yes |
| `/arkansas/class-3a/` | Football Game: Arkansas Class 3A – can you win state? | class | yes | yes |
| `/arkansas/class-4a/` | Arkansas Class 4A football – think you can win state? | class | yes | yes |
| `/arkansas/class-5a/` | Arkansas Class 5A football – can you win state? | class | yes | yes |
| `/arkansas/class-6a/` | Football Game: Arkansas Class 6A – think you can win state? | class | yes | yes |
| `/arkansas/class-7a/` | Arkansas Class 7A football – think you can win state? | class | yes | yes |
| `/california/` | Football Game: California high school – can you win the title? | state | yes | yes |
| `/california/cif-central-coast-section/` | California CIF Central Coast Section football – can you win the title? | class | yes | yes |
| `/california/cif-central-section/` | California CIF Central Section football – think you can win the title? | class | yes | yes |
| `/california/cif-los-angeles-city-section/` | Football Game: California CIF Los Angeles City Section – think you can win the title? | class | yes | yes |
| `/california/cif-north-coast-section/` | California CIF North Coast Section football – can you win the title? | class | yes | yes |
| `/california/cif-northern-section/` | California CIF Northern Section football – can you win the title? | class | yes | yes |
| `/california/cif-oakland-section/` | Football Game: California CIF Oakland Section – think you can win the title? | class | yes | yes |
| `/california/cif-sac-joaquin-section/` | Football Game: California CIF Sac-Joaquin Section – think you can win the title? | class | yes | yes |
| `/california/cif-san-diego-section/` | California CIF San Diego Section football – think you can win the title? | class | yes | yes |
| `/california/cif-san-francisco-section/` | Football Game: California CIF San Francisco Section – can you win the title? | class | yes | yes |
| `/california/cif-southern-section/` | Football Game: California CIF Southern Section – can you win the title? | class | yes | yes |
| `/colorado/` | Football Game: Colorado high school – can you win state? | state | yes | yes |
| `/colorado/class-1a/` | Colorado Class 1A football – can you win state? | class | yes | yes |
| `/colorado/class-2a/` | Colorado Class 2A football – can you win state? | class | yes | yes |
| `/colorado/class-3a/` | Football Game: Colorado Class 3A – think you can win state? | class | yes | yes |
| `/colorado/class-4a/` | Colorado Class 4A football – can you win state? | class | yes | yes |
| `/colorado/class-5a/` | Football Game: Colorado Class 5A – think you can win state? | class | yes | yes |
| `/connecticut/` | Connecticut high school football – can you win state? | state | yes | yes |
| `/connecticut/class-l/` | Connecticut Class L football – think you can win state? | class | yes | yes |
| `/connecticut/class-ll/` | Football Game: Connecticut Class LL – think you can win state? | class | yes | yes |
| `/connecticut/class-m/` | Football Game: Connecticut Class M – can you win state? | class | yes | yes |
| `/connecticut/class-mm/` | Connecticut Class MM football – think you can win state? | class | yes | yes |
| `/connecticut/class-s/` | Connecticut Class S football – think you can win state? | class | yes | yes |
| `/connecticut/class-ss/` | Connecticut Class SS football – think you can win state? | class | yes | yes |
| `/delaware/` | Delaware high school football – can you win state? | state | yes | yes |
| `/delaware/class-1a/` | Football Game: Delaware Class 1A – think you can win state? | class | yes | yes |
| `/delaware/class-2a/` | Delaware Class 2A football – think you can win state? | class | yes | yes |
| `/delaware/class-3a/` | Football Game: Delaware Class 3A – can you win state? | class | yes | yes |
| `/district-of-columbia/` | District of Columbia high school football – can you win state? | state | yes | yes |
| `/district-of-columbia/private-charter/` | District of Columbia Private/Charter football – think you can win the title? | class | yes | yes |
| `/district-of-columbia/stars/` | District of Columbia Stars football – think you can win state? | class | yes | yes |
| `/district-of-columbia/stripes/` | Football Game: District of Columbia Stripes – can you win state? | class | yes | yes |
| `/florida/` | Florida high school football – can you win state? | state | yes | yes |
| `/florida/class-1a/` | Football Game: Florida Class 1A – can you win state? | class | yes | yes |
| `/florida/class-2a/` | Football Game: Florida Class 2A – can you win state? | class | yes | yes |
| `/florida/class-3a/` | Football Game: Florida Class 3A – think you can win state? | class | yes | yes |
| `/florida/class-4a/` | Football Game: Florida Class 4A – can you win state? | class | yes | yes |
| `/florida/class-5a/` | Florida Class 5A football – can you win state? | class | yes | yes |
| `/florida/class-6a/` | Florida Class 6A football – can you win state? | class | yes | yes |
| `/florida/independent-no-league/` | Florida Independent (No League) football – can you win the title? | class | yes | yes |
| `/florida/independent-pool-a/` | Football Game: Florida Independent Pool A – think you can win the title? | class | yes | yes |
| `/florida/independent-pool-b/` | Football Game: Florida Independent Pool B – can you win the title? | class | yes | yes |
| `/florida/ssaa-11-man/` | Florida SSAA 11-Man football – think you can win the title? | class | yes | yes |
| `/florida/ssaa-atlantic/` | Florida SSAA Atlantic football – can you win the title? | class | yes | yes |
| `/georgia/` | Football Game: Georgia high school – can you win state? | state | yes | yes |
| `/georgia/class-2a/` | Georgia Class 2A football – can you win state? | class | yes | yes |
| `/georgia/class-3a/` | Georgia Class 3A football – can you win state? | class | yes | yes |
| `/georgia/class-4a/` | Football Game: Georgia Class 4A – think you can win state? | class | yes | yes |
| `/georgia/class-5a/` | Georgia Class 5A football – can you win state? | class | yes | yes |
| `/georgia/class-6a/` | Georgia Class 6A football – can you win state? | class | yes | yes |
| `/georgia/class-7a/` | Football Game: Georgia Class 7A – think you can win state? | class | yes | yes |
| `/georgia/class-a/` | Georgia Class A football – can you win state? | class | yes | yes |
| `/georgia/private-class/` | Football Game: Georgia Private Class – think you can win the title? | class | yes | yes |
| `/hawaii/` | Football Game: Hawaii high school – can you win state? | state | yes | yes |
| `/hawaii/division-i/` | Football Game: Hawaii Division I – think you can win state? | class | yes | yes |
| `/hawaii/division-ii/` | Hawaii Division II football – can you win state? | class | yes | yes |
| `/hawaii/open-division/` | Hawaii Open Division football – think you can win state? | class | yes | yes |
| `/idaho/` | Idaho high school football – can you win state? | state | yes | yes |
| `/idaho/class-3a/` | Football Game: Idaho Class 3A – think you can win state? | class | yes | yes |
| `/idaho/class-4a/` | Football Game: Idaho Class 4A – can you win state? | class | yes | yes |
| `/idaho/class-5a/` | Football Game: Idaho Class 5A – can you win state? | class | yes | yes |
| `/idaho/class-6a/` | Football Game: Idaho Class 6A – think you can win state? | class | yes | yes |
| `/illinois/` | Illinois high school football – can you win state? | state | yes | yes |
| `/illinois/class-1a/` | Football Game: Illinois Class 1A – can you win state? | class | yes | yes |
| `/illinois/class-2a/` | Football Game: Illinois Class 2A – think you can win state? | class | yes | yes |
| `/illinois/class-3a/` | Football Game: Illinois Class 3A – think you can win state? | class | yes | yes |
| `/illinois/class-4a/` | Football Game: Illinois Class 4A – can you win state? | class | yes | yes |
| `/illinois/class-5a/` | Illinois Class 5A football – think you can win state? | class | yes | yes |
| `/illinois/class-6a/` | Football Game: Illinois Class 6A – think you can win state? | class | yes | yes |
| `/illinois/class-7a/` | Illinois Class 7A football – think you can win state? | class | yes | yes |
| `/illinois/class-8a/` | Football Game: Illinois Class 8A – can you win state? | class | yes | yes |
| `/indiana/` | Football Game: Indiana high school – can you win state? | state | yes | yes |
| `/indiana/class-1a/` | Indiana Class 1A football – think you can win state? | class | yes | yes |
| `/indiana/class-2a/` | Indiana Class 2A football – can you win state? | class | yes | yes |
| `/indiana/class-3a/` | Football Game: Indiana Class 3A – think you can win state? | class | yes | yes |
| `/indiana/class-4a/` | Football Game: Indiana Class 4A – think you can win state? | class | yes | yes |
| `/indiana/class-5a/` | Indiana Class 5A football – think you can win state? | class | yes | yes |
| `/indiana/class-6a/` | Football Game: Indiana Class 6A – can you win state? | class | yes | yes |
| `/iowa/` | Iowa high school football – can you win state? | state | yes | yes |
| `/iowa/class-1a/` | Football Game: Iowa Class 1A – think you can win state? | class | yes | yes |
| `/iowa/class-2a/` | Football Game: Iowa Class 2A – think you can win state? | class | yes | yes |
| `/iowa/class-3a/` | Iowa Class 3A football – think you can win state? | class | yes | yes |
| `/iowa/class-4a/` | Iowa Class 4A football – think you can win state? | class | yes | yes |
| `/iowa/class-5a/` | Iowa Class 5A football – think you can win state? | class | yes | yes |
| `/iowa/class-a/` | Football Game: Iowa Class A – think you can win state? | class | yes | yes |
| `/kansas/` | Kansas high school football – can you win state? | state | yes | yes |
| `/kansas/class-1a/` | Kansas Class 1A football – think you can win state? | class | yes | yes |
| `/kansas/class-2a/` | Football Game: Kansas Class 2A – can you win state? | class | yes | yes |
| `/kansas/class-3a/` | Kansas Class 3A football – can you win state? | class | yes | yes |
| `/kansas/class-4a/` | Football Game: Kansas Class 4A – can you win state? | class | yes | yes |
| `/kansas/class-5a/` | Football Game: Kansas Class 5A – can you win state? | class | yes | yes |
| `/kansas/class-6a/` | Football Game: Kansas Class 6A – think you can win state? | class | yes | yes |
| `/kentucky/` | Football Game: Kentucky high school – can you win state? | state | yes | yes |
| `/kentucky/class-1a/` | Kentucky Class 1A football – can you win state? | class | yes | yes |
| `/kentucky/class-2a/` | Football Game: Kentucky Class 2A – think you can win state? | class | yes | yes |
| `/kentucky/class-3a/` | Kentucky Class 3A football – think you can win state? | class | yes | yes |
| `/kentucky/class-4a/` | Kentucky Class 4A football – think you can win state? | class | yes | yes |
| `/kentucky/class-5a/` | Football Game: Kentucky Class 5A – can you win state? | class | yes | yes |
| `/kentucky/class-6a/` | Kentucky Class 6A football – think you can win state? | class | yes | yes |
| `/louisiana/` | Louisiana high school football – can you win state? | state | yes | yes |
| `/louisiana/class-1a/` | Football Game: Louisiana Class 1A – think you can win state? | class | yes | yes |
| `/louisiana/class-2a/` | Louisiana Class 2A football – can you win state? | class | yes | yes |
| `/louisiana/class-3a/` | Louisiana Class 3A football – think you can win state? | class | yes | yes |
| `/louisiana/class-4a/` | Louisiana Class 4A football – can you win state? | class | yes | yes |
| `/louisiana/class-5a/` | Louisiana Class 5A football – think you can win state? | class | yes | yes |
| `/maine/` | Football Game: Maine high school – can you win state? | state | yes | yes |
| `/maine/class-a/` | Football Game: Maine Class A – can you win state? | class | yes | yes |
| `/maine/class-b/` | Football Game: Maine Class B – can you win state? | class | yes | yes |
| `/maine/class-c/` | Maine Class C football – think you can win state? | class | yes | yes |
| `/maine/class-d/` | Football Game: Maine Class D – think you can win state? | class | yes | yes |
| `/maryland/` | Football Game: Maryland high school – can you win state? | state | yes | yes |
| `/maryland/class-1a/` | Football Game: Maryland Class 1A – think you can win state? | class | yes | yes |
| `/maryland/class-2a-1a/` | Football Game: Maryland Class 2A/1A – think you can win state? | class | yes | yes |
| `/maryland/class-2a/` | Maryland Class 2A football – can you win state? | class | yes | yes |
| `/maryland/class-3a/` | Football Game: Maryland Class 3A – think you can win state? | class | yes | yes |
| `/maryland/class-4a-3a/` | Maryland Class 4A/3A football – can you win state? | class | yes | yes |
| `/maryland/class-4a/` | Maryland Class 4A football – think you can win state? | class | yes | yes |
| `/maryland/miaa-a/` | Football Game: Maryland MIAA A – can you win the title? | class | yes | yes |
| `/maryland/miaa-b/` | Maryland MIAA B football – can you win the title? | class | yes | yes |
| `/massachusetts/` | Football Game: Massachusetts high school – can you win state? | state | yes | yes |
| `/massachusetts/division-1/` | Massachusetts Division 1 football – think you can win state? | class | yes | yes |
| `/massachusetts/division-2/` | Football Game: Massachusetts Division 2 – think you can win state? | class | yes | yes |
| `/massachusetts/division-3/` | Massachusetts Division 3 football – can you win state? | class | yes | yes |
| `/massachusetts/division-4/` | Football Game: Massachusetts Division 4 – can you win state? | class | yes | yes |
| `/massachusetts/division-5/` | Massachusetts Division 5 football – think you can win state? | class | yes | yes |
| `/massachusetts/division-6/` | Football Game: Massachusetts Division 6 – think you can win state? | class | yes | yes |
| `/massachusetts/division-7/` | Massachusetts Division 7 football – can you win state? | class | yes | yes |
| `/massachusetts/division-8/` | Massachusetts Division 8 football – think you can win state? | class | yes | yes |
| `/michigan/` | Football Game: Michigan high school – can you win state? | state | yes | yes |
| `/michigan/division-1/` | Michigan Division 1 football – can you win state? | class | yes | yes |
| `/michigan/division-2/` | Football Game: Michigan Division 2 – can you win state? | class | yes | yes |
| `/michigan/division-3/` | Michigan Division 3 football – can you win state? | class | yes | yes |
| `/michigan/division-4/` | Michigan Division 4 football – can you win state? | class | yes | yes |
| `/michigan/division-5/` | Football Game: Michigan Division 5 – think you can win state? | class | yes | yes |
| `/michigan/division-6/` | Michigan Division 6 football – can you win state? | class | yes | yes |
| `/michigan/division-7/` | Football Game: Michigan Division 7 – think you can win state? | class | yes | yes |
| `/michigan/division-8/` | Michigan Division 8 football – can you win state? | class | yes | yes |
| `/minnesota/` | Minnesota high school football – can you win state? | state | yes | yes |
| `/minnesota/class-1a/` | Minnesota Class 1A football – can you win state? | class | yes | yes |
| `/minnesota/class-2a/` | Football Game: Minnesota Class 2A – think you can win state? | class | yes | yes |
| `/minnesota/class-3a/` | Minnesota Class 3A football – think you can win state? | class | yes | yes |
| `/minnesota/class-4a/` | Minnesota Class 4A football – can you win state? | class | yes | yes |
| `/minnesota/class-5a/` | Minnesota Class 5A football – can you win state? | class | yes | yes |
| `/minnesota/class-6a/` | Football Game: Minnesota Class 6A – can you win state? | class | yes | yes |
| `/mississippi/` | Mississippi high school football – can you win state? | state | yes | yes |
| `/mississippi/class-1a/` | Mississippi Class 1A football – think you can win state? | class | yes | yes |
| `/mississippi/class-2a/` | Football Game: Mississippi Class 2A – can you win state? | class | yes | yes |
| `/mississippi/class-3a/` | Football Game: Mississippi Class 3A – think you can win state? | class | yes | yes |
| `/mississippi/class-4a/` | Football Game: Mississippi Class 4A – can you win state? | class | yes | yes |
| `/mississippi/class-5a/` | Football Game: Mississippi Class 5A – think you can win state? | class | yes | yes |
| `/mississippi/class-6a/` | Mississippi Class 6A football – think you can win state? | class | yes | yes |
| `/mississippi/class-7a/` | Football Game: Mississippi Class 7A – think you can win state? | class | yes | yes |
| `/missouri/` | Missouri high school football – can you win state? | state | yes | yes |
| `/missouri/class-1/` | Football Game: Missouri Class 1 – think you can win state? | class | yes | yes |
| `/missouri/class-2/` | Football Game: Missouri Class 2 – can you win state? | class | yes | yes |
| `/missouri/class-3/` | Missouri Class 3 football – think you can win state? | class | yes | yes |
| `/missouri/class-4/` | Football Game: Missouri Class 4 – think you can win state? | class | yes | yes |
| `/missouri/class-5/` | Football Game: Missouri Class 5 – think you can win state? | class | yes | yes |
| `/missouri/class-6/` | Missouri Class 6 football – think you can win state? | class | yes | yes |
| `/montana/` | Montana high school football – can you win state? | state | yes | yes |
| `/montana/class-a/` | Football Game: Montana Class A – think you can win state? | class | yes | yes |
| `/montana/class-aa/` | Montana Class AA football – can you win state? | class | yes | yes |
| `/montana/class-b/` | Montana Class B football – think you can win state? | class | yes | yes |
| `/nebraska/` | Nebraska high school football – can you win state? | state | yes | yes |
| `/nebraska/class-a/` | Nebraska Class A football – can you win state? | class | yes | yes |
| `/nebraska/class-b/` | Nebraska Class B football – can you win state? | class | yes | yes |
| `/nebraska/class-c-1/` | Football Game: Nebraska Class C-1 – think you can win state? | class | yes | yes |
| `/nebraska/class-c-2/` | Football Game: Nebraska Class C-2 – think you can win state? | class | yes | yes |
| `/nevada/` | Football Game: Nevada high school – can you win state? | state | yes | yes |
| `/nevada/class-2a/` | Nevada Class 2A football – can you win state? | class | yes | yes |
| `/nevada/class-3a/` | Football Game: Nevada Class 3A – can you win state? | class | yes | yes |
| `/nevada/class-4a/` | Nevada Class 4A football – can you win state? | class | yes | yes |
| `/nevada/class-5a/` | Football Game: Nevada Class 5A – think you can win state? | class | yes | yes |
| `/nevada/independent/` | Nevada Independent football – think you can win the title? | class | yes | yes |
| `/new-hampshire/` | New Hampshire high school football – can you win state? | state | yes | yes |
| `/new-hampshire/division-i/` | New Hampshire Division I football – think you can win state? | class | yes | yes |
| `/new-hampshire/division-ii/` | New Hampshire Division II football – think you can win state? | class | yes | yes |
| `/new-hampshire/division-iii/` | New Hampshire Division III football – think you can win state? | class | yes | yes |
| `/new-hampshire/division-iv/` | Football Game: New Hampshire Division IV – think you can win state? | class | yes | yes |
| `/new-jersey/` | Football Game: New Jersey high school – can you win state? | state | yes | yes |
| `/new-jersey/group-1/` | Football Game: New Jersey Group 1 – think you can win state? | class | yes | yes |
| `/new-jersey/group-2/` | Football Game: New Jersey Group 2 – think you can win state? | class | yes | yes |
| `/new-jersey/group-3/` | New Jersey Group 3 football – can you win state? | class | yes | yes |
| `/new-jersey/group-4/` | New Jersey Group 4 football – think you can win state? | class | yes | yes |
| `/new-jersey/group-5/` | New Jersey Group 5 football – can you win state? | class | yes | yes |
| `/new-jersey/non-public-a/` | New Jersey Non-Public A football – think you can win the title? | class | yes | yes |
| `/new-jersey/non-public-b/` | New Jersey Non-Public B football – think you can win the title? | class | yes | yes |
| `/new-mexico/` | Football Game: New Mexico high school – can you win state? | state | yes | yes |
| `/new-mexico/class-2a/` | Football Game: New Mexico Class 2A – can you win state? | class | yes | yes |
| `/new-mexico/class-3a/` | New Mexico Class 3A football – can you win state? | class | yes | yes |
| `/new-mexico/class-4a/` | New Mexico Class 4A football – think you can win state? | class | yes | yes |
| `/new-mexico/class-5a/` | New Mexico Class 5A football – can you win state? | class | yes | yes |
| `/new-mexico/class-6a/` | Football Game: New Mexico Class 6A – can you win state? | class | yes | yes |
| `/new-york/` | New York high school football – can you win state? | state | yes | yes |
| `/new-york/class-1a/` | Football Game: New York Class 1A – can you win state? | class | yes | yes |
| `/new-york/class-2a/` | New York Class 2A football – can you win state? | class | yes | yes |
| `/new-york/class-3a/` | Football Game: New York Class 3A – think you can win state? | class | yes | yes |
| `/new-york/class-4a/` | New York Class 4A football – can you win state? | class | yes | yes |
| `/new-york/class-a/` | Football Game: New York Class A – can you win state? | class | yes | yes |
| `/new-york/class-aa-i/` | Football Game: New York Class AA-I – think you can win state? | class | yes | yes |
| `/new-york/class-aa/` | New York Class AA football – think you can win state? | class | yes | yes |
| `/new-york/class-aaa/` | Football Game: New York Class AAA – can you win state? | class | yes | yes |
| `/new-york/class-b/` | New York Class B football – can you win state? | class | yes | yes |
| `/new-york/class-c/` | Football Game: New York Class C – can you win state? | class | yes | yes |
| `/new-york/class-d/` | New York Class D football – can you win state? | class | yes | yes |
| `/new-york/class-i/` | Football Game: New York Class I – can you win state? | class | yes | yes |
| `/new-york/class-ii/` | New York Class II football – think you can win state? | class | yes | yes |
| `/new-york/class-iii/` | New York Class III football – think you can win state? | class | yes | yes |
| `/new-york/class-iv/` | New York Class IV football – think you can win state? | class | yes | yes |
| `/new-york/class-mmaa/` | New York Class MMAA football – can you win the title? | class | yes | yes |
| `/new-york/prep/` | New York Prep football – think you can win the title? | class | yes | yes |
| `/north-carolina/` | Football Game: North Carolina high school – can you win state? | state | yes | yes |
| `/north-carolina/class-1a/` | North Carolina Class 1A football – think you can win state? | class | yes | yes |
| `/north-carolina/class-2a/` | Football Game: North Carolina Class 2A – can you win state? | class | yes | yes |
| `/north-carolina/class-3a/` | North Carolina Class 3A football – think you can win state? | class | yes | yes |
| `/north-carolina/class-4a/` | Football Game: North Carolina Class 4A – can you win state? | class | yes | yes |
| `/north-carolina/class-5a/` | Football Game: North Carolina Class 5A – think you can win state? | class | yes | yes |
| `/north-carolina/class-6a/` | North Carolina Class 6A football – think you can win state? | class | yes | yes |
| `/north-carolina/class-7a/` | North Carolina Class 7A football – can you win state? | class | yes | yes |
| `/north-carolina/class-8a/` | North Carolina Class 8A football – think you can win state? | class | yes | yes |
| `/north-dakota/` | Football Game: North Dakota high school – can you win state? | state | yes | yes |
| `/north-dakota/class-a/` | Football Game: North Dakota Class A – think you can win state? | class | yes | yes |
| `/north-dakota/class-aa/` | Football Game: North Dakota Class AA – think you can win state? | class | yes | yes |
| `/north-dakota/class-aaa/` | North Dakota Class AAA football – think you can win state? | class | yes | yes |
| `/ohio/` | Football Game: Ohio high school – can you win state? | state | yes | yes |
| `/ohio/division-i/` | Ohio Division I football – can you win state? | class | yes | yes |
| `/ohio/division-ii/` | Football Game: Ohio Division II – think you can win state? | class | yes | yes |
| `/ohio/division-iii/` | Football Game: Ohio Division III – think you can win state? | class | yes | yes |
| `/ohio/division-iv/` | Ohio Division IV football – can you win state? | class | yes | yes |
| `/ohio/division-v/` | Football Game: Ohio Division V – can you win state? | class | yes | yes |
| `/ohio/division-vi/` | Ohio Division VI football – can you win state? | class | yes | yes |
| `/ohio/division-vii/` | Football Game: Ohio Division VII – think you can win state? | class | yes | yes |
| `/oklahoma/` | Oklahoma high school football – can you win state? | state | yes | yes |
| `/oklahoma/class-2a-division-i/` | Oklahoma Class 2A Division I football – can you win state? | class | yes | yes |
| `/oklahoma/class-2a-division-ii/` | Football Game: Oklahoma Class 2A Division II – can you win state? | class | yes | yes |
| `/oklahoma/class-3a/` | Football Game: Oklahoma Class 3A – think you can win state? | class | yes | yes |
| `/oklahoma/class-4a/` | Oklahoma Class 4A football – can you win state? | class | yes | yes |
| `/oklahoma/class-5a/` | Football Game: Oklahoma Class 5A – can you win state? | class | yes | yes |
| `/oklahoma/class-6a-division-i/` | Oklahoma Class 6A Division I football – can you win state? | class | yes | yes |
| `/oklahoma/class-6a-division-ii/` | Football Game: Oklahoma Class 6A Division II – can you win state? | class | yes | yes |
| `/oklahoma/class-a-division-i/` | Oklahoma Class A Division I football – can you win state? | class | yes | yes |
| `/oklahoma/class-a-division-ii/` | Oklahoma Class A Division II football – can you win state? | class | yes | yes |
| `/oregon/` | Football Game: Oregon high school – can you win state? | state | yes | yes |
| `/oregon/class-3a/` | Football Game: Oregon Class 3A – think you can win state? | class | yes | yes |
| `/oregon/class-4a/` | Football Game: Oregon Class 4A – can you win state? | class | yes | yes |
| `/oregon/class-5a/` | Oregon Class 5A football – think you can win state? | class | yes | yes |
| `/oregon/class-6a/` | Oregon Class 6A football – think you can win state? | class | yes | yes |
| `/pennsylvania/` | Football Game: Pennsylvania high school – can you win state? | state | yes | yes |
| `/pennsylvania/class-1a/` | Football Game: Pennsylvania Class 1A – think you can win state? | class | yes | yes |
| `/pennsylvania/class-2a/` | Pennsylvania Class 2A football – can you win state? | class | yes | yes |
| `/pennsylvania/class-3a/` | Football Game: Pennsylvania Class 3A – think you can win state? | class | yes | yes |
| `/pennsylvania/class-4a/` | Football Game: Pennsylvania Class 4A – think you can win state? | class | yes | yes |
| `/pennsylvania/class-5a/` | Football Game: Pennsylvania Class 5A – can you win state? | class | yes | yes |
| `/pennsylvania/class-6a/` | Pennsylvania Class 6A football – can you win state? | class | yes | yes |
| `/rhode-island/` | Football Game: Rhode Island high school – can you win state? | state | yes | yes |
| `/rhode-island/division-i/` | Football Game: Rhode Island Division I – think you can win state? | class | yes | yes |
| `/rhode-island/division-ii/` | Football Game: Rhode Island Division II – can you win state? | class | yes | yes |
| `/rhode-island/division-iii/` | Rhode Island Division III football – think you can win state? | class | yes | yes |
| `/rhode-island/division-iv/` | Rhode Island Division IV football – think you can win state? | class | yes | yes |
| `/south-carolina/` | South Carolina high school football – can you win state? | state | yes | yes |
| `/south-carolina/class-a/` | South Carolina Class A football – think you can win state? | class | yes | yes |
| `/south-carolina/class-aa/` | Football Game: South Carolina Class AA – think you can win state? | class | yes | yes |
| `/south-carolina/class-aaa/` | Football Game: South Carolina Class AAA – think you can win state? | class | yes | yes |
| `/south-carolina/class-aaaa/` | South Carolina Class AAAA football – can you win state? | class | yes | yes |
| `/south-carolina/class-aaaaa/` | South Carolina Class AAAAA football – can you win state? | class | yes | yes |
| `/south-dakota/` | South Dakota high school football – can you win state? | state | yes | yes |
| `/south-dakota/class-11a/` | Football Game: South Dakota Class 11A – can you win state? | class | yes | yes |
| `/south-dakota/class-11aa/` | South Dakota Class 11AA football – can you win state? | class | yes | yes |
| `/south-dakota/class-11aaa/` | South Dakota Class 11AAA football – can you win state? | class | yes | yes |
| `/south-dakota/class-11b/` | Football Game: South Dakota Class 11B – can you win state? | class | yes | yes |
| `/tennessee/` | Football Game: Tennessee high school – can you win state? | state | yes | yes |
| `/tennessee/class-1a/` | Tennessee Class 1A football – think you can win state? | class | yes | yes |
| `/tennessee/class-2a/` | Tennessee Class 2A football – think you can win state? | class | yes | yes |
| `/tennessee/class-3a/` | Football Game: Tennessee Class 3A – can you win state? | class | yes | yes |
| `/tennessee/class-4a/` | Tennessee Class 4A football – can you win state? | class | yes | yes |
| `/tennessee/class-5a/` | Football Game: Tennessee Class 5A – think you can win state? | class | yes | yes |
| `/tennessee/class-6a/` | Tennessee Class 6A football – can you win state? | class | yes | yes |
| `/tennessee/division-ii-a/` | Tennessee Division II-A football – think you can win the title? | class | yes | yes |
| `/tennessee/division-ii-aa/` | Tennessee Division II-AA football – can you win the title? | class | yes | yes |
| `/tennessee/division-ii-aaa/` | Football Game: Tennessee Division II-AAA – can you win the title? | class | yes | yes |
| `/texas/` | Football Game: Texas high school – can you win state? | state | yes | yes |
| `/texas/class-2a-division-i/` | Texas Class 2A Division I football – can you win state? | class | yes | yes |
| `/texas/class-2a-division-ii/` | Texas Class 2A Division II football – think you can win state? | class | yes | yes |
| `/texas/class-3a-division-i/` | Football Game: Texas Class 3A Division I – think you can win state? | class | yes | yes |
| `/texas/class-3a-division-ii/` | Texas Class 3A Division II football – can you win state? | class | yes | yes |
| `/texas/class-4a-division-i/` | Texas Class 4A Division I football – can you win state? | class | yes | yes |
| `/texas/class-4a-division-ii/` | Football Game: Texas Class 4A Division II – can you win state? | class | yes | yes |
| `/texas/class-5a-division-i/` | Texas Class 5A Division I football – think you can win state? | class | yes | yes |
| `/texas/class-5a-division-ii/` | Football Game: Texas Class 5A Division II – think you can win state? | class | yes | yes |
| `/texas/class-6a/` | Texas Class 6A football – can you win state? | class | yes | yes |
| `/texas/spc-3a/` | Football Game: Texas SPC 3A – can you win the title? | class | yes | yes |
| `/texas/spc-4a/` | Football Game: Texas SPC 4A – can you win the title? | class | yes | yes |
| `/texas/tapps-division-i/` | Football Game: Texas TAPPS Division I – can you win the title? | class | yes | yes |
| `/texas/tapps-division-ii/` | Texas TAPPS Division II football – think you can win the title? | class | yes | yes |
| `/texas/tapps-division-iii/` | Texas TAPPS Division III football – think you can win the title? | class | yes | yes |
| `/texas/tapps-division-iv/` | Texas TAPPS Division IV football – can you win the title? | class | yes | yes |
| `/utah/` | Utah high school football – can you win state? | state | yes | yes |
| `/utah/class-1a/` | Football Game: Utah Class 1A – can you win state? | class | yes | yes |
| `/utah/class-2a/` | Football Game: Utah Class 2A – think you can win state? | class | yes | yes |
| `/utah/class-3a/` | Football Game: Utah Class 3A – can you win state? | class | yes | yes |
| `/utah/class-4a/` | Utah Class 4A football – can you win state? | class | yes | yes |
| `/utah/class-5a/` | Football Game: Utah Class 5A – think you can win state? | class | yes | yes |
| `/utah/class-6a/` | Football Game: Utah Class 6A – think you can win state? | class | yes | yes |
| `/vermont/` | Football Game: Vermont high school – can you win state? | state | yes | yes |
| `/vermont/division-i/` | Football Game: Vermont Division I – think you can win state? | class | yes | yes |
| `/vermont/division-ii/` | Vermont Division II football – think you can win state? | class | yes | yes |
| `/vermont/division-iii/` | Vermont Division III football – can you win state? | class | yes | yes |
| `/virginia/` | Football Game: Virginia high school – can you win state? | state | yes | yes |
| `/virginia/class-1/` | Virginia Class 1 football – think you can win state? | class | yes | yes |
| `/virginia/class-2/` | Football Game: Virginia Class 2 – think you can win state? | class | yes | yes |
| `/virginia/class-3/` | Virginia Class 3 football – think you can win state? | class | yes | yes |
| `/virginia/class-4/` | Football Game: Virginia Class 4 – can you win state? | class | yes | yes |
| `/virginia/class-5/` | Virginia Class 5 football – think you can win state? | class | yes | yes |
| `/virginia/class-6/` | Virginia Class 6 football – can you win state? | class | yes | yes |
| `/virginia/visaa-division-i/` | Football Game: Virginia VISAA Division I – can you win the title? | class | yes | yes |
| `/virginia/visaa-division-ii-a/` | Football Game: Virginia VISAA Division II-A – think you can win the title? | class | yes | yes |
| `/washington/` | Football Game: Washington high school – can you win state? | state | yes | yes |
| `/washington/class-1a/` | Washington Class 1A football – can you win state? | class | yes | yes |
| `/washington/class-2a/` | Washington Class 2A football – think you can win state? | class | yes | yes |
| `/washington/class-2b/` | Football Game: Washington Class 2B – can you win state? | class | yes | yes |
| `/washington/class-3a/` | Football Game: Washington Class 3A – can you win state? | class | yes | yes |
| `/washington/class-4a/` | Washington Class 4A football – can you win state? | class | yes | yes |
| `/west-virginia/` | Football Game: West Virginia high school – can you win state? | state | yes | yes |
| `/west-virginia/class-a/` | West Virginia Class A football – think you can win state? | class | yes | yes |
| `/west-virginia/class-aa/` | Football Game: West Virginia Class AA – think you can win state? | class | yes | yes |
| `/west-virginia/class-aaa/` | Football Game: West Virginia Class AAA – think you can win state? | class | yes | yes |
| `/west-virginia/class-aaaa/` | West Virginia Class AAAA football – think you can win state? | class | yes | yes |
| `/wisconsin/` | Wisconsin high school football – can you win state? | state | yes | yes |
| `/wisconsin/division-1/` | Football Game: Wisconsin Division 1 – can you win state? | class | yes | yes |
| `/wisconsin/division-2/` | Football Game: Wisconsin Division 2 – think you can win state? | class | yes | yes |
| `/wisconsin/division-3/` | Wisconsin Division 3 football – can you win state? | class | yes | yes |
| `/wisconsin/division-4/` | Wisconsin Division 4 football – think you can win state? | class | yes | yes |
| `/wisconsin/division-5/` | Football Game: Wisconsin Division 5 – think you can win state? | class | yes | yes |
| `/wisconsin/division-6/` | Wisconsin Division 6 football – can you win state? | class | yes | yes |
| `/wisconsin/division-7/` | Football Game: Wisconsin Division 7 – can you win state? | class | yes | yes |
| `/wyoming/` | Wyoming high school football – can you win state? | state | yes | yes |
| `/wyoming/class-2a/` | Wyoming Class 2A football – can you win state? | class | yes | yes |
| `/wyoming/class-3a/` | Wyoming Class 3A football – can you win state? | class | yes | yes |
| `/wyoming/class-4a/` | Football Game: Wyoming Class 4A – think you can win state? | class | yes | yes |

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
