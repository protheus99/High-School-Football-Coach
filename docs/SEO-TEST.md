# School pages: the title and description test

Which wording do people click? The school pages carry 12 titles and 15 descriptions, built from templates.
The templates are in `public/team-pages/school.js`; the owner approved them on 2026-12-23, out of 30 + 30.

The data export (Search Console to BigQuery) is a separate task.

## The templates

- Title = **level opener** + **title pattern**, with no site name after it (owner, 2026-12-23: Google was already
  dropping "| Football Coach Game", and it repeated "game"). 433 school names don't say "High School", so their
  titles don't either.
- Description = **level opener** + **lead sentence** + **odds sentence** + **closing line**

### 3 levels

| Level | Title opener | Description opener |
| --- | --- | --- |
| 1 Plain | (none) | (none) |
| 2 Implied | `Coach Mode: ` | `Coach Mode: ` |
| 3 Says game | `Football Game: ` | `High school football game: ` |

### 4 title patterns, at each level

| Levels 1, 2, 3 | Pattern |
| --- | --- |
| T01, T02, T03 | Can you help {School} {goal}? |
| T07, T08, T09 | Can {School} {goal}? |
| T10, T11, T12 | At {School}, think you can {goal}? |
| T13, T14, T15 | How far can you take {School}? |

T10–T12 were "Think you can {goal} at {School}?" when picked: that cut the school's name on most pages at level 3.

### 5 description patterns, at each level

| Levels 1, 2, 3 | Lead sentence | Closing line |
| --- | --- | --- |
| D01, D02, D03 | Take over {team}. | Can you do better? |
| D04, D05, D06 | Take the headset for {team}. | Can you change that? (4 in 10 or better: Can you finish the job?) |
| D07, D08, D09 | Call the plays for {team}. | Write your own ending. |
| D10, D11, D12 | Build {team} your way. | Make it happen. |
| D13, D14, D15 | Lead {team} on Friday night. | Your move, Coach. |

The numbers are those of the 30 + 30 the owner chose from, so some are skipped.

**Odds sentence**, the same everywhere:
"Sim odds of the {class} title: {odds}." A school that never won in the sim: "10,000 sim seasons, no {class} title yet."

### The blanks

| Blank | Example | Rule |
| --- | --- | --- |
| {School} | Padua Franciscan High School | A name other states use too adds its state |
| {team} | the Padua Franciscan Bruins | Name and mascot, plus "of {city}" for a name the state has twice |
| {goal} | win state | "win the title" for California sections and private leagues |
| {class} | Ohio Division III | Drops the state if the description passes 155 characters |
| {odds} | 1 in 3,300 | From the 10,000-season run |

## Who gets what

Each school page has **one level**, used by its title and its description, one of the 4 title patterns and one of the
5 description patterns: 60 combinations, about 225 pages each. All three are picked from the page's address, so a page
never changes while the test runs. Per variant that is about 1,100 pages a title and 900 a description.

Google often quotes the page instead of the description, so the story card opens with the same level opener and lead
sentence (naming the team by its mascot), and level 3 starts "Where they play" with "In the game,".

## Running it

- **Don't change any words until the results are read.** A changed variant starts again from zero.
- Count from 2 weeks after the release, for at least 4 weeks: Google takes time to read the pages again.
- Wait for about 200 impressions on every variant: about 3,000 school-page impressions in all.

| Compared | Impressions each | Can tell apart, roughly |
| --- | --- | --- |
| The 3 levels | 1,000 | a 4% click rate from 7% |
| Title patterns (4) | 750 | 4% from 8% |
| Description patterns (5) | 600 | 4% from 8% |
| Single variants | 200 to 250 | 4% from 11% |

- Judge levels first, then patterns. A single variant that leads is one to test again, not a proven winner.
- The split is even by pages, not by traffic: cap how much one school can count (say 5% of a variant's impressions),
  so a famous school doesn't decide it.
- The page's own headline ("Can you help … win state?") is the same on every page. Google can show a headline instead
  of the title, so check a few real search results before reading the title patterns.

## Reading it from BigQuery

A page's variants follow from its address, so the export needs nothing extra. This function repeats `variantOf`:

```sql
CREATE TEMP FUNCTION variant(url STRING) RETURNS STRUCT<level INT64, title STRING, description STRING>
LANGUAGE js AS r"""
  const q = (name) => ((new RegExp('[?&]' + name + '=([^&#]+)')).exec(url) || [])[1];
  if (!q('state') || !q('school')) return null;
  let h = 2166136261;
  for (const ch of q('state') + '/' + q('school')) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  h = Math.imul(h ^ (h >>> 15), 2246822519);
  const cell = ((h ^ (h >>> 13)) >>> 0) % 60;
  const level = Math.floor(cell / 20) + 1;
  const id = (letter, first) => letter + String(first + level - 1).padStart(2, '0');
  return { level: level, title: id('T', [1, 7, 10, 13][Math.floor(cell / 5) % 4]), description: id('D', [1, 4, 7, 10, 13][cell % 5]) };
""";

SELECT variant(url).title AS title, SUM(impressions) AS impressions, SUM(clicks) AS clicks,
  SAFE_DIVIDE(SUM(clicks), SUM(impressions)) AS click_rate
FROM `searchconsole.searchdata_url_impression`
WHERE url LIKE '%/team_page/%' AND search_type = 'WEB' AND data_date >= @start
GROUP BY title ORDER BY title;
```

The same pair of ids is sent to Google Analytics as `wording` (for example `T07-D04`) on `team_page_view` and
`team_page_click`.
