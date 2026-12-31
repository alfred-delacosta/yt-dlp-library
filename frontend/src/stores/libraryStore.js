import { create } from 'zustand';
import { api } from '../lib/axios';
import { pushRecentSearch } from '../lib/media';

const PAGE_SIZE = 24;

function isAudioType(type) {
  return type === 'mp3';
}

export const useLibraryStore = create((set, get) => ({
  videos: [],
  mp3s: [],
  browseVideos: [],
  browseMp3s: [],
  query: '',
  type: 'video',
  loading: false,
  searching: false,
  videosHydrated: false,
  mp3sHydrated: false,
  visibleCount: PAGE_SIZE,
  sortDirection: 'desc',
  scrollPosition: 0,
  error: null,

  loadLibrary: async (type, { force = false, keepType = false } = {}) => {
    const view = type || get().type || 'video';
    const audio = isAudioType(view);
    if (!keepType) set({ type: audio ? 'mp3' : 'video' });

    if (get().query.trim()) {
      set({ loading: false });
      return;
    }

    if (!force) {
      if (audio && get().mp3sHydrated) {
        set({ loading: false });
        return;
      }
      if (!audio && get().videosHydrated) {
        set({ loading: false });
        return;
      }
    }

    set({ loading: true, error: null });
    try {
      if (audio) {
        const mp3Res = await api.get('/mp3s');
        const mp3s = Array.isArray(mp3Res.data) ? mp3Res.data : [];
        set({
          mp3s,
          browseMp3s: mp3s,
          mp3sHydrated: true,
          loading: false,
          visibleCount: PAGE_SIZE,
        });
      } else {
        const videoRes = await api.get('/videos');
        const videos = Array.isArray(videoRes.data) ? videoRes.data : [];
        set({
          videos,
          browseVideos: videos,
          videosHydrated: true,
          loading: false,
          visibleCount: PAGE_SIZE,
        });
      }
    } catch (error) {
      console.error(error);
      set({ loading: false, error: 'Could not load library' });
    }
  },

  setQuery: (query) => set({ query }),

  search: async (term, signal) => {
    const type = get().type || 'video';
    const audio = isAudioType(type);
    const q = String(term ?? get().query).trim();
    if (!q) {
      if (audio) {
        if (!get().mp3sHydrated) return;
        set({
          mp3s: get().browseMp3s,
          searching: false,
          visibleCount: PAGE_SIZE,
        });
      } else {
        if (!get().videosHydrated) return;
        set({
          videos: get().browseVideos,
          searching: false,
          visibleCount: PAGE_SIZE,
        });
      }
      return;
    }
    set({ searching: true });
    try {
      if (audio) {
        const mp3Res = await api.post('/mp3s/search', { searchTerm: q }, { signal });
        if (get().query.trim() !== q || get().type !== 'mp3') return;
        pushRecentSearch(q);
        set({
          mp3s: Array.isArray(mp3Res.data) ? mp3Res.data : [],
          searching: false,
          visibleCount: PAGE_SIZE,
        });
      } else {
        const videoRes = await api.post('/videos/search', { searchTerm: q }, { signal });
        if (get().query.trim() !== q || get().type !== 'video') return;
        pushRecentSearch(q);
        set({
          videos: Array.isArray(videoRes.data) ? videoRes.data : [],
          searching: false,
          visibleCount: PAGE_SIZE,
        });
      }
    } catch (error) {
      if (error?.code === 'ERR_CANCELED' || error?.name === 'CanceledError') return;
      console.error(error);
      set({ searching: false, error: 'Search failed' });
    }
  },

  setType: (type) => set({ type }),
  setSortDirection: (sortDirection) => set({ sortDirection, visibleCount: PAGE_SIZE }),
  setScrollPosition: (scrollPosition) => set({ scrollPosition }),
  loadMore: () => set((s) => ({ visibleCount: s.visibleCount + PAGE_SIZE })),
  invalidateMp3s: () => set({ mp3sHydrated: false }),
  invalidateVideos: () => set({ videosHydrated: false }),
  removeVideo: (id) => set((s) => ({
    videos: s.videos.filter((v) => String(v.id) !== String(id)),
    browseVideos: s.browseVideos.filter((v) => String(v.id) !== String(id)),
  })),
  removeMp3: (id) => set((s) => ({
    mp3s: s.mp3s.filter((v) => String(v.id) !== String(id)),
    browseMp3s: s.browseMp3s.filter((v) => String(v.id) !== String(id)),
  })),
  updateItemTags: (type, id, tags) => set((s) => {
    const patch = (list) => list.map((item) => (
      String(item.id) === String(id) ? { ...item, tags } : item
    ));
    if (type === 'mp3') {
      return { mp3s: patch(s.mp3s), browseMp3s: patch(s.browseMp3s) };
    }
    return { videos: patch(s.videos), browseVideos: patch(s.browseVideos) };
  }),
  renameTagOnItems: (tagId, name) => set((s) => {
    const patch = (list) => list.map((item) => ({
      ...item,
      tags: (item.tags || []).map((tag) => (
        String(tag.id) === String(tagId) ? { ...tag, name } : tag
      )),
    }));
    return {
      videos: patch(s.videos),
      browseVideos: patch(s.browseVideos),
      mp3s: patch(s.mp3s),
      browseMp3s: patch(s.browseMp3s),
    };
  }),
  removeTagFromItems: (tagId) => set((s) => {
    const patch = (list) => list.map((item) => ({
      ...item,
      tags: (item.tags || []).filter((tag) => String(tag.id) !== String(tagId)),
    }));
    return {
      videos: patch(s.videos),
      browseVideos: patch(s.browseVideos),
      mp3s: patch(s.mp3s),
      browseMp3s: patch(s.browseMp3s),
    };
  }),
}));
