import { create } from 'zustand';

export const usePlayerStore = create((set, get) => ({
  item: null,
  mini: false,
  theater: false,
  watchSlot: null,

  play: (item) => set({ item, mini: false }),
  setMini: (mini) => set({ mini: Boolean(mini) && Boolean(get().item) }),
  setTheater: (theater) => set({ theater: Boolean(theater) }),
  setWatchSlot: (watchSlot) => set({ watchSlot }),
  close: () => set({ item: null, mini: false, theater: false }),
}));
