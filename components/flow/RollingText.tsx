'use client';

import React, { useEffect, useState } from 'react';
import { prefersMotion } from './motion';
import { motionMs } from './useFlowPulse';

/** The roll's length when the stylesheet cannot be read. */
export const ROLL_MS = 280;

export interface RollParts {
  /** The characters the two strings start with. */
  head: string;
  /** The new string's characters between the shared start and the shared end: the ones that roll in. */
  changed: string[];
  /** The characters the two strings end with. */
  tail: string;
}

/** Splits `next` into what it shares with `prev` at each end and the characters between, which changed. */
export function rollParts(prev: string, next: string): RollParts {
  const a = Array.from(prev);
  const b = Array.from(next);
  let start = 0;
  while (start < a.length && start < b.length && a[start] === b[start]) start++;
  let end = 0;
  while (end < a.length - start && end < b.length - start && a[a.length - 1 - end] === b[b.length - 1 - end]) end++;
  return {
    head: b.slice(0, start).join(''),
    changed: b.slice(start, b.length - end),
    tail: b.slice(b.length - end).join(''),
  };
}

const isBlank = (text: string) => text.trim() === '';

export interface RollingTextProps {
  /** The figure as the page formats it. */
  text: string;
}

interface Roll extends RollParts {
  text: string;
  id: number;
}

/**
 * A result figure whose changed characters slide up into place when it
 * changes (never on the first render, nor when it arrives after a blank);
 * the rest stay still. While it rolls, screen readers get the whole string
 * and the moving copy is hidden from them; at rest it is plain text.
 */
export function RollingText({ text }: RollingTextProps) {
  const [seen, setSeen] = useState(text);
  const [last, setLast] = useState<string | null>(isBlank(text) ? null : text);
  const [roll, setRoll] = useState<Roll | null>(null);
  if (seen !== text) {
    setSeen(text);
    if (isBlank(text)) {
      setRoll(null);
    } else {
      setLast(text);
      const rolls = last !== null && last !== text && prefersMotion();
      setRoll(rolls ? { ...rollParts(last, text), text, id: (roll?.id ?? 0) + 1 } : null);
    }
  }

  useEffect(() => {
    if (!roll) return;
    const timer = setTimeout(() => setRoll(null), motionMs('--motion-roll', ROLL_MS) + 50);
    return () => clearTimeout(timer);
  }, [roll]);

  if (!roll || roll.text !== text) return <>{text}</>;
  return (
    <>
      <span className="sr-only">{text}</span>
      <span aria-hidden="true">
        {roll.head}
        {roll.changed.map((char, index) => (
          <span key={`${roll.id}-${index}`} data-roll="" className="inline-block whitespace-pre motion-safe:animate-roll-in">
            {char}
          </span>
        ))}
        {roll.tail}
      </span>
    </>
  );
}

export default RollingText;
