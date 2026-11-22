import { create } from 'zustand';
import { persist } from 'zustand/middleware';

export type InputPanel = 'cargo' | 'route';
export const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));

export const usePlannerLayout = create<{
  panel: InputPanel | null; panelWidth: number; resultHeight: number;
  open: (panel: InputPanel | null) => void; toggle: (panel: InputPanel) => void;
  resizePanel: (width: number) => void; resizeResults: (height: number) => void;
}>()(persist((set) => ({
  panel: null, panelWidth: 380, resultHeight: 320,
  open: (panel) => set({ panel }),
  toggle: (panel) => set((s) => ({ panel: s.panel === panel ? null : panel })),
  resizePanel: (width) => set({ panelWidth: clamp(width, 300, 600) }),
  resizeResults: (height) => set({ resultHeight: clamp(height, 180, 650) }),
}), { name: 'portrank.workspace.v1', partialize: ({ panelWidth, resultHeight }) => ({ panelWidth, resultHeight }) }));
