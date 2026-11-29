"""Realigns a hand-tuned top-class world built from the design spec (src/data/<state>-<class>.json) and its importable
district files (public/leagues/<state>/) to the state's current official alignment.

    python scripts/realign-legacy.py [Texas|Tennessee ...] [--expansion DIR]      (no state: all of them)

Membership and district numbers come from the expansion data (expansion/final/<state>.csv, the top class), which is built
from the official alignment (expansion/texas_uil_2026.py, expansion/tennessee_tssaa_2026.py). A school already in the world
keeps its hand-tuned entry (name, short name, mascot, colors, prestige, schemes), so its id and every save keep finding it;
a school new to the class gets its expansion row (PPI as prestige) with the team data's colors and schemes. KEEP names
schools that stay on purpose although the state puts them in another class (scenario programs). build-state-leagues.py
runs this last, as the spec text holds older alignments, so a rebuild from the spec does not lose the realignment.
"""
import csv
import json
import re
import sys
from pathlib import Path

REPO = Path(__file__).resolve().parent.parent
LEAGUES = REPO / 'public' / 'leagues'

STATES = {
    'Texas': {
        'world': 'texas-6a.json', 'top': '6A', 'teams': 'texas.json', 'league_dir': 'texas',
        'district_name': 'District {n}-6A', 'league_glob': '*.json',
        'regions': [('Region 1', 'West Texas, North Texas & DFW West', range(1, 9)),
                    ('Region 2', 'East DFW, Central Texas & North Houston', range(9, 17)),
                    ('Region 3', 'Houston, Katy, Fort Bend & the Gulf Coast', range(17, 25)),
                    ('Region 4', 'Austin, San Antonio, Laredo & the Rio Grande Valley', range(25, 33))],
        # expansion FullName -> the world's name for the same school, where the two spell it differently
        'alias': {'Northwest Nelson': 'Northwest Nelson (Byron)', 'Laredo Johnson': 'Laredo LBJ', 'Pharr-San Juan-Alamo': 'PSJA High'},
        'keep': {},
        'areas': {
            1: 'El Paso Metro', 2: 'Permian Basin & West Texas', 3: 'Arlington, Parker & Hood County',
            4: 'Keller, Northwest ISD & Southlake', 5: 'Denton & Lewisville ISD', 6: 'Collin County / North DFW',
            7: 'Plano, Richardson & Coppell', 8: 'HEB, Irving & Grand Prairie', 9: 'Garland & Wylie',
            10: 'East Texas & Rockwall', 11: 'The DFW "District of Doom"', 12: 'Central Texas / Brazos Valley',
            13: 'North Houston / Conroe ISD', 14: 'North Houston / Spring & Aldine ISD', 15: 'Northwest Houston / Klein & Tomball',
            16: 'Cy-Fair ISD', 17: 'East Houston & Humble ISD', 18: 'Clear Creek ISD & the Bay Area',
            19: 'Pearland, Brazoria & Pasadena', 20: 'Houston ISD, Alief & Spring Branch', 21: 'Fort Bend ISD',
            22: 'Katy ISD', 23: 'Cy-Fair West, Lamar CISD & Waller', 24: 'Leander, Cedar Park & Hutto',
            25: 'Round Rock ISD & West Austin', 26: 'Central Austin & Hays County', 27: 'Northeast San Antonio & Comal County',
            28: 'San Antonio North East ISD', 29: 'San Antonio Northside ISD', 30: 'Laredo, Eagle Pass & Del Rio',
            31: 'Rio Grande Valley Upper', 32: 'Rio Grande Valley Coastal / Lower',
        },
    },
    'Tennessee': {
        'world': 'tennessee-6a.json', 'top': '6A', 'teams': 'tennessee.json', 'league_dir': 'tennessee',
        'district_name': 'Region {n}-6A', 'league_glob': 'region-*-6a-*.json',  # the Division II-AAA files stay
        'regions': [('Class 6A', 'Tennessee', range(1, 9))],
        'alias': {},
        # scenario programs from other classes (build-state-leagues.py SPEC_ADDED_SCHOOLS): kept in these regions
        'keep': {'Brentwood Academy': 6, 'Alcoa': 2},
        'areas': {5: 'Nashville & Clarksville', 6: 'Williamson County & South Midstate', 7: 'East Shelby County',
                  8: 'Memphis & Germantown'},  # the rest follow the old region with most of the schools
    },
}


def key(name: str) -> str:
    s = name.lower().replace('&', ' and ')
    s = re.sub(r'\b(high|senior|school|the)\b', ' ', s)
    return re.sub(r'[^a-z0-9]', '', s)


def find_expansion(arg):
    if arg:
        return Path(arg)
    for p in [REPO, *REPO.parents]:
        if (p / 'expansion' / 'final').is_dir():
            return p / 'expansion'
    sys.exit('expansion/final not found; pass --expansion DIR')


def slug(text: str) -> str:
    return re.sub(r'[^a-z0-9]+', '-', text.lower()).strip('-')


def realign(state, cfg, exp):
    world_file = REPO / 'src' / 'data' / cfg['world']
    with open(exp / 'final' / (state.lower().replace(' ', '-') + '.csv'), encoding='utf-8', newline='') as fh:
        rows = [r for r in csv.DictReader(fh) if r['Class'] == cfg['top']]
    world = json.loads(world_file.read_text(encoding='utf-8'))
    old, old_area = {}, {}
    for reg in world['regions']:
        for d in reg['districts']:
            for s in d['schools']:
                old[key(s['name'])] = s
                old_area[key(s['name'])] = d['area']
    team_data = json.loads((REPO / 'src' / 'data' / 'teams' / cfg['teams']).read_text(encoding='utf-8'))
    data_school = {key(s['name']): s for c in team_data['classes'] if c['className'] == cfg['top'] for d in c['districts'] for s in d['schools']}

    numbers = [n for _, _, rng in cfg['regions'] for n in rng]
    districts = {n: [] for n in numbers}
    overlap = {n: {} for n in numbers}
    kept, added, used = [], [], set()
    for r in rows:
        num = int(r['District'].split('-')[0])
        k = key(cfg['alias'].get(r['FullName'], r['FullName']))
        if k in old and k not in used:
            entry = dict(old[k])
            used.add(k)
            kept.append(entry['name'])
            overlap[num][old_area[k]] = overlap[num].get(old_area[k], 0) + 1
        else:
            ds = data_school.get(key(r['FullName']), {})
            entry = {'name': r['FullName']}
            if len(r['FullName']) > 12 and r['ShortName'] and r['ShortName'] != r['FullName']:
                entry['shortName'] = r['ShortName']
            entry.update({
                'city': r['City'], 'mascot': r['Mascot'] or ds.get('mascot', ''),
                'prestige': max(40, min(99, round(float(r['PPI'] or 70)))),
                'primaryColor': ds.get('primaryColor', '#475569'), 'secondaryColor': ds.get('secondaryColor', '#FFFFFF'),
                'offenseScheme': ds.get('offenseScheme', 'SPREAD'), 'defenseScheme': ds.get('defenseScheme', 'FOUR_THREE'),
            })
            added.append((r['FullName'], num))
        districts[num].append(entry)
    for name, num in cfg['keep'].items():
        k = key(name)
        if k in old and k not in used:
            districts[num].append(dict(old[k]))
            used.add(k)
            kept.append(name)
    dropped = sorted(s['name'] for k, s in old.items() if k not in used)

    regions = []
    for name, area, rng in cfg['regions']:
        reg = {'name': name, 'area': area, 'districts': []}
        for num in rng:
            best = max(overlap[num].items(), key=lambda kv: kv[1])[0] if overlap[num] else ''
            reg['districts'].append({'number': num, 'name': cfg['district_name'].format(n=num), 'area': cfg['areas'].get(num, best),
                                     'schools': sorted(districts[num], key=lambda s: s['name'])})
        regions.append(reg)
    world = {'state': state, 'classification': cfg['top'], 'regions': regions}
    world_file.write_text(json.dumps(world, indent=1, ensure_ascii=False) + '\n', encoding='utf-8')

    # importable district files: one per district, the shape build-state-leagues.py writes
    out = LEAGUES / cfg['league_dir']
    kept_files = [f for f in sorted(out.glob('*.json')) if not f.match(cfg['league_glob'])]
    for f in out.glob(cfg['league_glob']):
        f.unlink()
    index_path = LEAGUES / 'index.json'
    index = json.loads(index_path.read_text(encoding='utf-8'))
    old_entries = next((e['districts'] for e in index if e['state'] == state), [])
    entries = []
    for reg in regions:
        for d in reg['districts']:
            name = f"{d['name']} ({d['area']})"
            file = f"{cfg['league_dir']}/{slug(name)}.json"
            schools = [{k: v for k, v in s.items() if k not in ('city', 'shortName')} for s in d['schools']]
            payload = {'state': state, 'classification': cfg['top'], 'districtId': f"{cfg['league_dir']}_{slug(name)}",
                       'districtName': name, 'schools': schools}
            (LEAGUES / file).write_text(json.dumps(payload, indent=2, ensure_ascii=False) + '\n', encoding='utf-8')
            entries.append({'name': name, 'file': file, 'schools': len(schools)})
    kept_names = {f"{cfg['league_dir']}/{f.name}" for f in kept_files}
    entries += [e for e in old_entries if e['file'] in kept_names]
    index = [e for e in index if e['state'] != state] + [{'state': state, 'districts': entries}]
    index.sort(key=lambda e: e['state'])
    index_path.write_text(json.dumps(index, indent=2, ensure_ascii=False) + '\n', encoding='utf-8')

    print(f'{state} {cfg["top"]}: {sum(len(v) for v in districts.values())} schools ({len(kept)} kept, {len(added)} new, {len(dropped)} left)')
    print('  NEW:', added)
    print('  LEFT:', dropped)
    for num in numbers:
        if num not in cfg['areas']:
            print(f'  {num}: overlap {overlap[num]}')


def main():
    args = sys.argv[1:]
    exp = None
    if '--expansion' in args:
        i = args.index('--expansion')
        exp = args[i + 1]
        del args[i:i + 2]
    exp = find_expansion(exp)
    for state in args or STATES:
        realign(state, STATES[state], exp)


if __name__ == '__main__':
    main()
