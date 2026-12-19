import React from 'react';
import { historyRow } from './historyStyles';

/**
 * One line of a history list: a label on the left and a value on the right. The value never shrinks or wraps, so data
 * stays on the line; only the label (a long name or a tag) wraps. Awards pass `fixedLeft` and `wrapRight`, because there the
 * label is short and fixed and the player's name and tag may wrap.
 */
export const HistoryRow: React.FC<{ left: React.ReactNode; right?: React.ReactNode; first?: boolean; fixedLeft?: boolean; wrapRight?: boolean }> = ({ left, right, first, fixedLeft, wrapRight }) => (
  <div style={{ ...historyRow, flexWrap: 'nowrap', ...(first ? { borderTop: 'none' } : {}) }}>
    <span style={fixedLeft ? { flex: '0 0 auto', whiteSpace: 'nowrap' } : { flex: '1 1 auto', minWidth: 0 }}>{left}</span>
    {right !== undefined && <span style={wrapRight ? { flex: '1 1 0', minWidth: 0, textAlign: 'right' } : { flex: '0 0 auto', whiteSpace: 'nowrap', textAlign: 'right' }}>{right}</span>}
  </div>
);
