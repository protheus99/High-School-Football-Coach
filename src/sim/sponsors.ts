// Town businesses that sponsor the field and make booster requests. All made up: no real company, school or person.
// Pay never depends on which one is picked (sim/seasonGoals: SPONSOR_WEEKLY_PER_SPOT), and nothing links out.

export interface Sponsor {
  id: string;
  name: string;
  /** The logo's colors: the plate behind it and the lettering. */
  plate: string;
  ink: string;
  /** Two letters or a short mark drawn above the name. */
  mark: string;
}

export const SPONSORS: Sponsor[] = [
  { id: 'granite', name: 'Granite Peak Tire', plate: '#1E293B', ink: '#F59E0B', mark: 'GP' },
  { id: 'pinecrest', name: 'Pinecrest Bikes', plate: '#065F46', ink: '#FFFFFF', mark: 'PB' },
  { id: 'owl', name: 'Copper Owl Optical', plate: '#7C2D12', ink: '#FDBA74', mark: 'CO' },
  { id: 'maple', name: 'Maple Street Books', plate: '#1D4ED8', ink: '#FFFFFF', mark: 'MS' },
  { id: 'dunlap', name: 'Dunlap Hardware', plate: '#B91C1C', ink: '#FEF3C7', mark: 'DH' },
  { id: 'mesa', name: 'Mesa Grill', plate: '#92400E', ink: '#FEF3C7', mark: 'MG' },
  { id: 'ortiz', name: 'Ortiz Welding', plate: '#334155', ink: '#FCA5A5', mark: 'OW' },
  { id: 'lakeside', name: 'Lakeside Motors', plate: '#0E7490', ink: '#FFFFFF', mark: 'LM' }
];

/** How solid a logo is painted on the grass (the match field and the picker's preview use the same). */
export const SPONSOR_FIELD_OPACITY = 0.75;

export const sponsorById = (id: string | null | undefined) => SPONSORS.find((s) => s.id === id);

/** Who asks for each kind of request, so one pledge doesn't name the same business twice. */
const REQUESTERS: Record<string, string> = {
  wins: 'Dunlap Hardware',
  districtWins: 'Mesa Grill',
  lastFiveWins: 'Ortiz Welding',
  playoffs: 'Lakeside Motors',
  districtTitle: 'Maple Street Books',
  playoffWins2: 'Granite Peak Tire',
  stateTitle: 'Pinecrest Bikes'
};

const OTHER_REQUESTERS = ['the Hart family', 'Copper Owl Optical', 'the Reyes family'];

/** Who asks for a request. Single games and national finishes take turns among the others, by their place in the pledge. */
export function requestedBy(wishId: string, pledge: (string | undefined)[] = [wishId]): string {
  if (REQUESTERS[wishId]) return REQUESTERS[wishId];
  const turn = pledge.filter((id) => !id || !REQUESTERS[id]).indexOf(wishId);
  return OTHER_REQUESTERS[Math.max(0, turn) % OTHER_REQUESTERS.length];
}

/** Sponsors for the two spots when the coach never chose: the first two on the list. */
export const DEFAULT_SPONSORS: (string | null)[] = [SPONSORS[0].id, SPONSORS[3].id];

/** The two sponsors a field shows (their logos sit near the 25-yard lines on both sides): the coach's own at home, the host's town's anywhere else. */
export function fieldSponsors(hostId: string, userTeamId: string, picks: (string | null)[] | undefined): [Sponsor | null, Sponsor | null] {
  if (hostId === userTeamId) {
    const chosen = picks ?? DEFAULT_SPONSORS;
    return [sponsorById(chosen[0]) ?? null, sponsorById(chosen[1]) ?? null];
  }
  // An away game: the host's own town businesses (made up), the same ones every time
  let h = 0;
  for (const ch of hostId) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  const first = h % SPONSORS.length;
  return [SPONSORS[first], SPONSORS[(first + 1 + ((h >>> 4) % (SPONSORS.length - 1))) % SPONSORS.length]];
}
