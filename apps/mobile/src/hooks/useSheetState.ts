import { useState } from 'react';

/** Keeps the last value on screen while a sheet slides away. */
export function useShown<T extends object>(value: T | null | undefined): T | null {
  const [last, setLast] = useState<T | null>(value ?? null);
  if (value && value !== last) setLast(value);
  return value ?? last;
}

/** Clears a form each time its sheet opens, and never while it is open. A background refresh cannot wipe what was typed. */
export function useOnOpen(open: boolean, reset: () => void) {
  const [wasOpen, setWasOpen] = useState(false);
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) reset();
  }
}
