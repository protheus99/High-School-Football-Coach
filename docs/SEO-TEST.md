# School, state and class pages: the title and description test

Which wording do people click? Every school, state and class page has a title and description built from templates.
The owner picked the set on 2026-12-23. The templates are in `public/team-pages/school.js` (school pages) and
`scripts/hub-pages/wording.mjs` (state and class pages).

The data export (Search Console to BigQuery) is a separate task.

## 2 levels

| Level | Title opener | Description opener | And |
| --- | --- | --- | --- |
| Plain | (none) | (none) | the first sentence ends "in this game." |
| Says game | `Football Game: ` | `High school football game: ` | |

A page has **one level**, used by its title, its description and the sentence its text opens with. Titles carry no
site name after them. (A third level, "Coach Mode:", was dropped; the variant numbers keep their places.)

## School pages (13,487)

Description = opener + lead + odds sentence + closing line.

| Plain, Says game | Title |
| --- | --- |
| T01, T03 | Can you help {School} {goal}? |
| T07, T09 | Can {School} {goal}? |
| T10, T12 | At {School}, think you can {goal}? |

| Plain, Says game | Lead | Closing line |
| --- | --- | --- |
| D01, D03 | Take over {team} | Can you do better? |
| D04, D06 | Coach {team} | Can you change that? (4 in 10 or better: Can you finish the job?) |
| D10, D12 | Build {team} your way | Make it happen. |

Odds sentence: "Our 2027 sim gives them a {odds} shot at the {class} title." A school that never won: "In 10,000 runs
of our 2027 sim, they never won the {class} title." A description over 155 characters drops the state from the class,
then the year.

The story card under the button opens with the same opener and lead (naming the team by its mascot), and on "Says
game" pages "Where they play" starts "In the game,".

## State pages (51) and class pages (314)

| Page | Plain, Says game | Title |
| --- | --- | --- |
| State and class | T07, T09 | {Name} – can you {goal}? |
| Class only | T10, T12 | {Name} – think you can {goal}? |

{Name} is "Florida high school football" or "Florida Class 6A football"; after "Football Game:" the word "football"
is left out.

| Page | Plain, Says game | Lead | Closing line |
| --- | --- | --- | --- |
| State and class | D01, D03 | Take over any {who} team | Can you beat them? |
| Class only | D04, D06 | Coach any {who} team | Can you change that? |

Odds sentence: "Our 2027 sim gives {favorite} a {odds} shot at the {class} title." (class pages: "at the title"). The
page's opening paragraph starts with the same opener and lead.

No state or class page keeps the earlier "... Football 2027 Predictions" title, so there is no group to compare the
new titles with. Watch these pages' positions for "{state} high school football" after the release.

## Who gets what

Picked from each page's address, so a page never changes while the test runs, through the weekly rebuilds too.

| Pages | Combinations | Pages in each, about |
| --- | --- | --- |
| School | 2 levels x 3 titles x 3 descriptions = 18 | 750 |
| Class | 2 levels x 2 titles x 2 descriptions = 8 | 39 |
| State | 2 levels = 2 | 22 and 29 |

## Running it

- **Don't change any words until the results are read.** A changed variant starts again from zero.
- Count from 2 weeks after the release, for at least 4 weeks: Google takes time to read the pages again.
- Wait for about 200 impressions on every variant.
- Read the three page types apart. Judge levels first, then patterns. A single variant that leads is one to test
  again, not a proven winner.
- The split is even by pages, not by traffic: cap how much one page can count (say 5% of a variant's impressions).
- A school page's own headline ("Can you help ... win state?") is the same on every page. Google can show a headline
  instead of the title, so check a few real search results before reading the title patterns.

## Reading it from BigQuery

A page's variants follow from its address, so the export needs nothing extra. This function repeats both `variantOf`s:

```sql
CREATE TEMP FUNCTION variant(url STRING) RETURNS STRUCT<page STRING, level STRING, title STRING, description STRING>
LANGUAGE js AS r"""
  const q = (name) => ((new RegExp('[?&]' + name + '=([^&#]+)')).exec(url) || [])[1];
  const mix = (text) => {
    let h = 2166136261;
    for (const ch of text) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
    h = Math.imul(h ^ (h >>> 15), 2246822519);
    return (h ^ (h >>> 13)) >>> 0;
  };
  const path = url.replace(/^https?:\/\/[^/]+/, '').replace(/[?#].*$/, '');
  let page, key, titles, descriptions;
  if (path.indexOf('/team_page') === 0) {
    if (!q('state') || !q('school')) return null;
    page = 'school'; key = q('state') + '/' + q('school'); titles = [1, 7, 10]; descriptions = [1, 4, 10];
  } else if (/^\/[a-z-]+\/$/.test(path)) {
    page = 'state'; key = path; titles = [7]; descriptions = [1];
  } else if (/^\/[a-z-]+\/[a-z0-9-]+\/$/.test(path)) {
    page = 'class'; key = path; titles = [7, 10]; descriptions = [1, 4];
  } else return null;
  const cell = mix(key) % (2 * titles.length * descriptions.length);
  const level = Math.floor(cell / (titles.length * descriptions.length));
  const id = (letter, first) => letter + String(first + 2 * level).padStart(2, '0');
  return { page: page, level: level ? 'says game' : 'plain', title: id('T', titles[Math.floor(cell / descriptions.length) % titles.length]), description: id('D', descriptions[cell % descriptions.length]) };
""";

SELECT variant(url).page AS page, variant(url).title AS title, SUM(impressions) AS impressions, SUM(clicks) AS clicks,
  SAFE_DIVIDE(SUM(clicks), SUM(impressions)) AS click_rate
FROM `searchconsole.searchdata_url_impression`
WHERE variant(url) IS NOT NULL AND search_type = 'WEB' AND data_date >= @start
GROUP BY page, title ORDER BY page, title;
```

The query also counts other one-folder pages, if any, as state pages: keep to the 51 states' addresses when reading.
School pages also send the pair of ids to Google Analytics as `wording` (for example `T07-D04`) on `team_page_view`
and `team_page_click`.
