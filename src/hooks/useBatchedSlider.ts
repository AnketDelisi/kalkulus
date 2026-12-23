import { useCallback, useEffect, useRef, useState } from 'react';

/**
 * Buffers high-frequency range slider input events in local React state and commits
 * to the external store at most once per animation frame (`requestAnimationFrame`).
 * Flushes immediately on pointer-up, blur, or keyboard interaction so commits are never lost.
 */
export function useBatchedSlider(
  externalValue: number,
  onCommit: (value: number) => void
) {
  const [draft, setDraft] = useState<number>(externalValue);
  const draggingRef = useRef(false);
  const pendingRef = useRef<number | null>(null);
  const rafRef = useRef<number | null>(null);
  const onCommitRef = useRef(onCommit);
  onCommitRef.current = onCommit;

  // Sync draft with external value (e.g. Undo/Redo, Reset, Normalize) when not actively dragging
  useEffect(() => {
    if (!draggingRef.current && pendingRef.current === null) {
      setDraft(externalValue);
    }
  }, [externalValue]);

  const flush = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (pendingRef.current !== null) {
      const next = pendingRef.current;
      pendingRef.current = null;
      onCommitRef.current(next);
    }
  }, []);

  useEffect(() => {
    return () => {
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
      if (pendingRef.current !== null) {
        const next = pendingRef.current;
        pendingRef.current = null;
        onCommitRef.current(next);
      }
    };
  }, []);

  const handleChange = useCallback(
    (nextValue: number) => {
      if (!Number.isFinite(nextValue)) return;
      setDraft(nextValue);
      pendingRef.current = nextValue;
      if (!draggingRef.current) {
        // Keyboard arrow/home/end or programmatic change: commit immediately
        flush();
        return;
      }
      if (rafRef.current === null) {
        rafRef.current = requestAnimationFrame(() => {
          rafRef.current = null;
          if (pendingRef.current !== null) {
            const val = pendingRef.current;
            pendingRef.current = null;
            onCommitRef.current(val);
          }
        });
      }
    },
    [flush]
  );

  const handlePointerDown = useCallback(() => {
    draggingRef.current = true;
  }, []);

  const handleRelease = useCallback(() => {
    draggingRef.current = false;
    flush();
  }, [flush]);

  return {
    value: draft,
    onChange: handleChange,
    onPointerDown: handlePointerDown,
    onPointerUp: handleRelease,
    onPointerCancel: handleRelease,
    onBlur: handleRelease,
  };
}
