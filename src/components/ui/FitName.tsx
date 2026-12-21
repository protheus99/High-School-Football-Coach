import React, { useLayoutEffect, useRef, useState } from 'react';

/** "Easton Washington Jr." -> "E. Washington Jr." */
const initialName = (name: string) => {
  const [first, ...rest] = name.split(' ');
  return rest.length ? `${first[0]}. ${rest.join(' ')}` : name;
};

const STYLES: (React.CSSProperties | undefined)[] = [
  undefined,
  undefined,
  { fontSize: '12px' },
  // Only for a name longer than any row can hold: it wraps (and breaks inside a hyphenated surname)
  { fontSize: '12px', lineHeight: 1.1, whiteSpace: 'normal', overflow: 'visible', textOverflow: 'clip', overflowWrap: 'anywhere', textAlign: 'left' }
];

/**
 * A name that is never cut off. The full name if it fits its line; else first initial and surname; else that in a
 * smaller type; and only for a name too long even then, the same on two lines.
 */
export const FitName: React.FC<{ name: string; className?: string; onClick?: () => void }> = ({ name, className, onClick }) => {
  const outer = useRef<HTMLElement>(null);
  const inner = useRef<HTMLSpanElement>(null);
  const [level, setLevel] = useState(0);
  const [width, setWidth] = useState(0);
  // A new width (rotation, another tag) starts the fitting again
  useLayoutEffect(() => {
    const parent = outer.current?.parentElement;
    if (!parent || typeof ResizeObserver === 'undefined') return;
    const watch = new ResizeObserver(() => setWidth(Math.round(parent.clientWidth)));
    watch.observe(parent);
    return () => watch.disconnect();
  }, []);
  useLayoutEffect(() => setLevel(0), [name, width]);
  useLayoutEffect(() => {
    const box = outer.current;
    const text = inner.current;
    const line = box?.parentElement;
    if (!box || !text || !line || level >= 3) return;
    // Room for the name: the line, less its tags and gaps (the name's own box shrinks to fit, so it can't say)
    const gap = parseFloat(getComputedStyle(line).columnGap) || 0;
    const others = [...line.children].filter((c) => c !== box);
    const room = line.clientWidth - others.reduce((sum, c) => sum + (c as HTMLElement).offsetWidth + gap, 0);
    if (text.getBoundingClientRect().width > room + 0.5) setLevel(level + 1);
  }, [level, name, width]);
  const shown = level === 0 ? name : initialName(name);
  const style = STYLES[level];
  const content = <span ref={inner}>{shown}</span>;
  return onClick ? (
    <button ref={outer as React.RefObject<HTMLButtonElement>} type="button" className={className} style={style} title={name} onClick={onClick}>
      {content}
    </button>
  ) : (
    <span ref={outer as React.RefObject<HTMLSpanElement>} className={className} style={style} title={name}>
      {content}
    </span>
  );
};
