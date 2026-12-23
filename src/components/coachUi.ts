import type React from 'react';
import type { CoachGrade } from '../sim/coachingStaff';

export const GRADE_COLORS: Record<CoachGrade, string> = {
  'S+': '#7C3AED',
  S: '#8B5CF6',
  'A+': '#B45309',
  A: '#CA8A04',
  'B+': '#2563EB',
  B: '#3B82F6',
  'C+': '#059669',
  C: '#10B981',
  'D+': '#64748B',
  D: '#94A3B8'
};

export const badgeStyle = (color: string, large = false): React.CSSProperties => ({
  flex: '0 0 auto',
  background: color,
  color: '#fff',
  borderRadius: large ? '10px' : '999px',
  padding: large ? '6px 10px' : '1px 9px',
  fontSize: large ? '20px' : '12px',
  fontWeight: 'bold',
  minWidth: large ? '44px' : undefined,
  textAlign: 'center'
});
