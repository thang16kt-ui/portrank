import { create } from 'zustand';
import { validVesselId, type AisResponse } from '../lib/ais';

interface AisState {
  query: string; trackedId: string; visible: boolean; focus: number; focusMode: 'vessel' | 'both';
  loading: boolean; result: AisResponse | null; error: string;
  setQuery: (query: string) => void; show: (visible: boolean) => void;
  locate: (mode?: 'vessel' | 'both') => void; track: () => Promise<void>; refresh: () => Promise<void>; clear: () => void;
}
let sequence = 0;
let controller: AbortController | undefined;
async function load(id: string, seq: number) {
  controller?.abort(); controller = new AbortController();
  useAisStore.setState({ loading: true, error: '' });
  try {
    const r = await fetch(`/api/ais/vessel?id=${encodeURIComponent(id)}`, { signal: controller.signal, cache: 'no-store' });
    const body = await r.json();
    if (!r.ok) throw new Error(body.error ?? 'Không tra được tàu.');
    if (sequence === seq) useAisStore.setState({ result: body, loading: false });
  } catch (e) {
    if (sequence === seq && (e as Error).name !== 'AbortError') useAisStore.setState({ error: (e as Error).message, loading: false });
  }
}
export const useAisStore = create<AisState>((set, get) => ({
  query: '', trackedId: '', visible: true, focus: 0, focusMode: 'both', loading: false, result: null, error: '',
  setQuery: (query) => set({ query }), show: (visible) => set({ visible }),
  locate: (focusMode = 'both') => set((s) => ({ focus: s.focus + 1, focusMode, visible: true })),
  clear: () => { sequence++; controller?.abort(); set({ query: '', trackedId: '', result: null, error: '', loading: false }); },
  track: async () => {
    const id = get().query.replace(/\s/g, '');
    if (!validVesselId(id)) { set({ error: 'Nhập MMSI 9 chữ số hoặc IMO 7 chữ số.' }); return; }
    set({ trackedId: id, result: null, visible: true });
    await load(id, ++sequence); get().locate();
  },
  refresh: async () => { if (get().trackedId && !get().loading) await load(get().trackedId, ++sequence); },
}));
