import { api } from './axios';

export async function fetchPlaylists() {
  const { data } = await api.get('/playlists');
  return Array.isArray(data) ? data : [];
}

export async function createPlaylist(name) {
  const { data } = await api.post('/playlists', { name });
  return data;
}

export async function fetchPlaylist(id) {
  const { data } = await api.get(`/playlists/${id}`);
  return data;
}

export async function fetchWatchLater() {
  const { data } = await api.get('/playlists/watch-later');
  return data;
}

export async function renamePlaylist(id, name) {
  const { data } = await api.put(`/playlists/${id}`, { name });
  return data;
}

export async function deletePlaylist(id) {
  const { data } = await api.delete(`/playlists/${id}`);
  return data;
}

export async function addPlaylistItem(id, mediaType, mediaId) {
  const { data } = await api.post(`/playlists/${id}/items`, { mediaType, mediaId });
  return data;
}

export async function removePlaylistItem(id, mediaType, mediaId) {
  const { data } = await api.delete(`/playlists/${id}/items/${mediaType}/${mediaId}`);
  return data;
}

export async function addWatchLater(mediaType, mediaId) {
  const { data } = await api.post('/playlists/watch-later/items', { mediaType, mediaId });
  return data;
}

export async function removeWatchLater(mediaType, mediaId) {
  const { data } = await api.delete(`/playlists/watch-later/items/${mediaType}/${mediaId}`);
  return data;
}
