import { create } from 'zustand';
import { api } from '../lib/axios';

function keyFor(mediaType, mediaId) {
  return `${mediaType}:${mediaId}`;
}

export const useProgressStore = create((set, get) => ({
  items: [],
  byKey: {},
  loading: false,

  load: async () => {
    set({ loading: true });
    try {
      const { data } = await api.get('/watch-progress');
      const items = Array.isArray(data) ? data : [];
      const byKey = {};
      for (const item of items) {
        byKey[keyFor(item.mediaType, item.mediaId || item.id)] = item;
      }
      set({ items, byKey, loading: false });
    } catch (error) {
      console.error(error);
      set({ loading: false });
    }
  },

  progressFor: (mediaType, mediaId) => get().byKey[keyFor(mediaType, mediaId)] || null,
}));
