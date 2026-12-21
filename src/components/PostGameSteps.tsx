import React from 'react';

/** "Recap · Game ball · Interview": where the coach is in the steps after a game. */
export const PostGameSteps: React.FC<{ step: 0 | 1 | 2 }> = ({ step }) => (
  <div aria-label="After the game" style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '10px', fontSize: '13px', fontWeight: 800, color: '#94A3B8' }}>
    {['Recap', 'Game ball', 'Interview'].map((name, i) => (
      <React.Fragment key={name}>
        {i > 0 && <span style={{ flex: 1, height: '2px', borderRadius: '2px', background: '#CBD5E1' }} />}
        <span aria-current={i === step ? 'step' : undefined} style={{ color: i === step ? '#0F172A' : i < step ? '#166534' : '#94A3B8', whiteSpace: 'nowrap' }}>
          {i < step ? '✓' : ['①', '②', '③'][i]} {name}
        </span>
      </React.Fragment>
    ))}
  </div>
);
