import React, { useLayoutEffect, useRef, useState } from 'react';

/** "Easton Washington Jr." -> "E. Washington Jr." */
const initialName = (name: string) => {
  const [first, ...rest] = name.split(' ');
  return rest.length ? `${first[0]}. ${rest.join(' ')}` : name;
};

/**
 * A name on one line that is never cut off: the full name if it fits, else first initial and surname, else the same
 * in a smaller type.
 */
export const FitName: React.FC<{ name: string; className?: string; onClick?: () => void }> = ({ name, className, onClick }) => {
  const ref = useRef<HTMLElement>(null);
  const [level, setLevel] = useState(0);
  const [width, setWidth] = useState(0);
  // A new width (rotation, another tag) starts the fitting again
  useLayoutEffect(() => {
    const parent = ref.current?.parentElement;
    if (!parent || typeof ResizeObserver === 'undefined') return;
    const watch = new ResizeObserver(() => setWidth(Math.round(parent.clientWidth)));
    watch.observe(parent);
    return () => watch.disconnect();
  }, []);
  useLayoutEffect(() => setLevel(0), [name, width]);
  useLayoutEffect(() => {
    const el = ref.current;
    if (el && level < 2 && el.scrollWidth > el.clientWidth + 0.5) setLevel(level + 1);
  }, [level, name, width]);
  const text = level === 0 ? name : initialName(name);
  const style = level === 2 ? { fontSize: '12px' } : undefined;
  return onClick ? (
    <button ref={ref as React.RefObject<HTMLButtonElement>} type="button" className={className} style={style} title={name} onClick={onClick}>
      {text}
    </button>
  ) : (
    <span ref={ref as React.RefObject<HTMLSpanElement>} className={className} style={style} title={name}>
      {text}
    </span>
  );
};
