// File: src/account/form/AutoTextarea.tsx
// 2026-12-11 (owner: a table value wider than its column must wrap, not be cut off): a one-value text box that wraps onto more lines and grows with its text, like the Description box.
// It stays a single value: Enter does not add a line. Its height follows the text and the box's own width (a panel resize re-wraps it).
'use client';

import React, { forwardRef, useCallback, useEffect, useLayoutEffect, useRef } from 'react';

type AutoTextareaProps = Omit<React.TextareaHTMLAttributes<HTMLTextAreaElement>, 'rows'>;

const AutoTextarea = forwardRef<HTMLTextAreaElement, AutoTextareaProps>(function AutoTextarea({ onKeyDown, ...rest }, forwarded) {
  const inner = useRef<HTMLTextAreaElement | null>(null);
  const setRef = useCallback((el: HTMLTextAreaElement | null) => {
    inner.current = el;
    if (typeof forwarded === 'function') forwarded(el);
    else if (forwarded) (forwarded as React.MutableRefObject<HTMLTextAreaElement | null>).current = el;
  }, [forwarded]);
  const fit = useCallback(() => {
    const el = inner.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${el.scrollHeight}px`;
  }, []);
  useLayoutEffect(fit, [rest.value, rest.placeholder, fit]);
  useEffect(() => {
    const el = inner.current;
    if (!el || typeof ResizeObserver === 'undefined') return undefined;
    let width = el.clientWidth;
    const watch = new ResizeObserver(() => {
      if (el.clientWidth !== width) { width = el.clientWidth; fit(); }
    });
    watch.observe(el);
    return () => watch.disconnect();
  }, [fit]);
  return (
    <textarea
      {...rest}
      ref={setRef}
      rows={1}
      onKeyDown={(e) => {
        if (e.key === 'Enter') e.preventDefault();
        onKeyDown?.(e);
      }}
    />
  );
});

export default AutoTextarea;
