import { api } from './axios';

export async function fetchVideoSubtitles(id) {
  const { data } = await api.get(`/videos/${id}/subtitles`);
  return typeof data?.subtitles === 'string' ? data.subtitles : '';
}

export function findSubtitleMatches(text, query) {
  const haystack = String(text || '');
  const needle = String(query || '').trim();
  if (!haystack || !needle) return [];

  const source = haystack.toLowerCase();
  const term = needle.toLowerCase();
  const matches = [];
  let index = 0;

  while (index <= source.length - term.length) {
    const found = source.indexOf(term, index);
    if (found === -1) break;
    matches.push(found);
    index = found + Math.max(term.length, 1);
  }

  return matches;
}
