import { describe, expect, it } from 'vitest';
import { schoolInitials } from './teamColors';

describe('school initials (badges and the midfield logo)', () => {
  it('never shows the bracket of a school named with its town', () => {
    expect(schoolInitials('Poly (Sun Valley)')).toBe('PS');
  });
});
