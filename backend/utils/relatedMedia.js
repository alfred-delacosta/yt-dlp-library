export function pickRelatedMedia(candidates, currentId, limit = 12) {
  const seen = new Set([String(currentId)]);
  const related = [];
  for (const item of candidates) {
    const id = String(item.id);
    if (seen.has(id)) continue;
    seen.add(id);
    related.push(item);
    if (related.length >= limit) break;
  }
  return related;
}
