'use client';

import { useCallback, useEffect } from 'react';
import { useUIStore } from '@/store/ui.store';

/** Shared state, so the sidebar button and the keyboard open the same palette. */
export function useCommandPalette() {
  const isOpen = useUIStore((s) => s.paletteOpen);
  const setPaletteOpen = useUIStore((s) => s.setPaletteOpen);

  const open = useCallback(() => setPaletteOpen(true), [setPaletteOpen]);
  const close = useCallback(() => setPaletteOpen(false), [setPaletteOpen]);

  return { isOpen, open, close };
}

/** Ctrl/Cmd+K toggles the palette, "/" opens it. Use once per page. */
export function useCommandPaletteShortcuts() {
  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      const { paletteOpen, setPaletteOpen } = useUIStore.getState();

      if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
        e.preventDefault();
        setPaletteOpen(!paletteOpen);
        return;
      }

      const typing =
        e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement;
      if (e.key === '/' && !typing && !paletteOpen) {
        e.preventDefault();
        setPaletteOpen(true);
      }
    }

    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, []);
}
