import React from 'react';

export interface HeaderTab<T extends string> {
  id: T;
  label: string;
  short?: string; // the label on phones
  dot?: boolean; // something here needs the coach
}

/** A second row of buttons under the first (a group's sections). */
export interface HeaderSubTabs<T extends string> {
  label: string;
  tabs: HeaderTab<T>[];
  active: T;
  onTab: (id: T) => void;
}

/**
 * The top of every main section (Team, Rankings, Leaders, Prospects), the same everywhere: the section title,
 * a sub header for the current view, then the sub-navigation buttons, with an optional detail on the right.
 * `even` puts the first row on an equal grid (the groups), with `sub` for the chosen group's sections.
 */
export function PageHeader<T extends string, S extends string = T>({
  title,
  subtitle,
  tabs,
  active,
  onTab,
  even,
  sub,
  aside
}: {
  title: string;
  subtitle?: React.ReactNode;
  tabs?: HeaderTab<T>[];
  active?: T;
  onTab?: (id: T) => void;
  even?: boolean;
  sub?: HeaderSubTabs<S>;
  aside?: React.ReactNode;
}) {
  return (
    <div style={{ maxWidth: '1100px', margin: '0 auto', padding: '16px 16px 0' }}>
      <h1 className="ui-page-title">{title}</h1>
      {subtitle && (
        <p className="ui-muted" style={{ margin: '2px 0 0 0', fontSize: '14px' }}>
          {subtitle}
        </p>
      )}
      {tabs && tabs.length > 0 && (
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px', flexWrap: 'wrap', marginTop: '10px' }}>
          <div
            className={even ? 'ui-chip-row ui-chip-row-even' : 'ui-chips'}
            role="tablist"
            aria-label={`${title} sections`}
            style={{ flex: '1 1 auto', minWidth: 0, ...(even ? { gridTemplateColumns: `repeat(${tabs.length}, minmax(0, 1fr))` } : null) }}
          >
            {tabs.map((t) => (
              <Chip key={t.id} tab={t} selected={active === t.id} onClick={() => onTab?.(t.id)} />
            ))}
          </div>
          {aside && <div style={{ fontSize: '13px', fontWeight: 'bold', color: '#475569', whiteSpace: 'nowrap' }}>{aside}</div>}
        </div>
      )}
      {sub && (
        <div className="ui-chips" role="tablist" aria-label={sub.label} style={{ marginTop: '6px' }}>
          {sub.tabs.map((t) => (
            <Chip key={t.id} tab={t} selected={sub.active === t.id} onClick={() => sub.onTab(t.id)} />
          ))}
        </div>
      )}
    </div>
  );
}

function Chip<T extends string>({ tab, selected, onClick }: { tab: HeaderTab<T>; selected: boolean; onClick: () => void }) {
  return (
    <button role="tab" className="ui-chip" aria-selected={selected} aria-pressed={selected} onClick={onClick}>
      {tab.short ? (
        <>
          <span className="hide-sm">{tab.label}</span>
          <span className="show-sm">{tab.short}</span>
        </>
      ) : (
        tab.label
      )}
      {tab.dot && <span className="ui-chip-dot" role="img" aria-label="needs attention" />}
    </button>
  );
}
