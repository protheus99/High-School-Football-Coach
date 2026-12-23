import type React from 'react';

export const card: React.CSSProperties = { background: '#fff', borderRadius: '12px', padding: '12px', boxShadow: '0 1px 2px rgba(15,23,42,.08), 0 2px 8px rgba(15,23,42,.06)', marginBottom: '12px' };
export const cardTitle: React.CSSProperties = { margin: '0 0 6px', fontSize: '15px', fontWeight: 900, color: '#0F172A' };
export const muted: React.CSSProperties = { fontSize: '12.5px', color: '#64748B' };
export const pay: React.CSSProperties = { fontWeight: 900, color: '#15803D', whiteSpace: 'nowrap' };
export const choiceRow = (on: boolean, disabled = false): React.CSSProperties => ({
  display: 'flex',
  gap: '10px',
  alignItems: 'flex-start',
  padding: '10px',
  borderRadius: '10px',
  border: on ? '2px solid #2563EB' : '1px solid #CBD5E1',
  background: on ? '#EFF6FF' : '#fff',
  marginTop: '8px',
  cursor: disabled ? 'not-allowed' : 'pointer',
  opacity: disabled ? 0.55 : 1
});
export const totalBar: React.CSSProperties = { marginTop: '10px', background: '#0F172A', color: '#fff', borderRadius: '12px', padding: '10px 14px', display: 'flex', justifyContent: 'space-between', gap: '10px', fontSize: '13px' };
