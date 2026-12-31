export function parsePlaylistName(value) {
  const name = String(value ?? "").trim();
  if (!name || name.length > 80) return null;
  return name;
}

export function parsePlaylistId(value) {
  const id = Number(value);
  if (!Number.isInteger(id) || id < 1) return null;
  return id;
}
