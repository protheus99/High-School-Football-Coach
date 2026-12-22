import React from 'react';
import { FitName } from './FitName';
import { ratingColor } from '../../utils/playerFormat';

/** A rating in its colored box; a dashed empty one when there is no rating yet. */
export const RatingBox: React.FC<{ value?: number | string; caption?: string }> = ({ value, caption }) =>
  typeof value === 'number' ? (
    <span className={`depth-ovr sq-box${caption ? ' sq-cap' : ''}`} style={{ background: ratingColor(value) }}>
      {caption && <i>{caption}</i>}
      {value}
    </span>
  ) : (
    <span className="depth-ovr sq-box sq-none">{value ?? '–'}</span>
  );

export interface SquadColumn<R> {
  head: React.ReactNode;
  width: number;
  cell: (row: R) => React.ReactNode;
}

export interface SquadRow {
  id: string;
  ovr?: number;
  name: string;
  sub?: string; // a second, smaller line under the name
  tags?: React.ReactNode; // NEW, OUT, COMMIT: beside the name
  tone?: 'starter' | 'last-starter' | 'commit' | 'gone' | 'out';
  onOpen?: () => void;
}

/**
 * The one-line player table: rating, name, then the columns the view needs. The name takes what is left of the
 * row and ends in "…" before anything else moves.
 */
export function SquadTable<R extends SquadRow>({ rows, columns, label }: { rows: R[]; columns: SquadColumn<R>[]; label: string }) {
  return (
    <table className="sq-table" aria-label={label}>
      <colgroup>
        <col style={{ width: '40px' }} />
        <col />
        {columns.map((c, i) => (
          <col key={i} style={{ width: `${c.width}px` }} />
        ))}
      </colgroup>
      <thead>
        <tr>
          <th scope="col">OVR</th>
          <th scope="col" className="sq-name">
            Player
          </th>
          {columns.map((c, i) => (
            <th scope="col" key={i}>
              {c.head}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map((r) => (
          <tr key={r.id} className={r.tone ? `sq-${r.tone}` : undefined}>
            <td>
              <RatingBox value={r.ovr} />
            </td>
            <td className="sq-name">
              <div className="sq-line">
                <FitName name={r.name} className="sq-open" onClick={r.onOpen} />
                {r.tags}
              </div>
              {r.sub && <div className="sq-sub">{r.sub}</div>}
            </td>
            {columns.map((c, i) => (
              <td key={i}>{c.cell(r)}</td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}
