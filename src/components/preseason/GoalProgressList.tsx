import React from 'react';
import type { GoalProgress } from '../../sim/preseason';
import type { GoalStatus } from '../../sim/seasonGoals';
import { formatCP } from '../../sim/coachPoints';
import { requestedBy } from '../../sim/sponsors';
import { muted } from './stepStyles';

const STATUS_COLORS: Record<GoalStatus, [string, string]> = {
  'On track': ['#166534', '#DCFCE7'],
  Close: ['#92400E', '#FEF3C7'],
  Behind: ['#B91C1C', '#FEE2E2'],
  'Out of reach': ['#475569', '#E2E8F0']
};

export const StatusChip: React.FC<{ status: GoalStatus }> = ({ status }) => (
  <span style={{ fontSize: '11px', fontWeight: 800, borderRadius: '999px', padding: '2px 8px', color: STATUS_COLORS[status][0], background: STATUS_COLORS[status][1], whiteSpace: 'nowrap' }}>{status}</span>
);

/** One line per goal: its name, where it stands and what is still needed. */
export const GoalProgressList: React.FC<{ items: GoalProgress[]; showRequester?: boolean }> = ({ items, showRequester }) => (
  <div>
    {items.map((g) => (
      <div key={g.label + (g.wishId ?? '')} style={{ padding: '9px 0', borderTop: '1px solid #E2E8F0' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', gap: '8px', alignItems: 'flex-start' }}>
          <b style={{ fontSize: '14px', minWidth: 0 }}>{g.label}</b>
          <StatusChip status={g.status} />
        </div>
        <div style={muted}>
          {g.note}
          {showRequester && g.wishId ? ` · request from ${requestedBy(g.wishId, items.map((x) => x.wishId))}` : ''}
          {g.reward ? ` · ${formatCP(g.reward)}` : ''}
        </div>
      </div>
    ))}
  </div>
);
