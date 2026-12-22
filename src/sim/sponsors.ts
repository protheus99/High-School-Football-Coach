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

export const sponsorById = (id: string | null | undefined) => SPONSORS.find((s) => s.id === id);

/** Business names for the boosters' requests, so each request comes "from" someone in town. */
const REQUESTERS = ['Dunlap Hardware', 'Mesa Grill', 'Ortiz Welding', 'Lakeside Motors', 'the Hart family', 'Granite Peak Tire', 'Maple Street Books', 'Pinecrest Bikes'];

/** Who asks for a wish: the same wish always comes from the same business. */
export function requestedBy(wishId: string): string {
  let h = 0;
  for (const ch of wishId) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return REQUESTERS[h % REQUESTERS.length];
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
