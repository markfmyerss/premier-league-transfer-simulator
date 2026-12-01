function normalize(text) {
  return String(text ?? "").normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
}

export function searchPlayers(snapshot, { query = "", league, clubId, position } = {}) {
  const clubs = new Map(snapshot.clubs.map(club => [club.id, club]));
  const terms = normalize(query).trim().split(/\s+/).filter(Boolean);

  return snapshot.players.flatMap(player => {
    const club = clubs.get(player.currentClubId);
    if (league && club?.league !== league) return [];
    if (clubId && player.currentClubId !== clubId) return [];
    if (position && normalize(player.position) !== normalize(position)) return [];

    const searchable = normalize([player.name, club?.name, club?.league, player.position].join(" "));
    return terms.every(term => searchable.includes(term)) ? [{ ...player, club: club ?? null }] : [];
  }).sort((a, b) => a.name.localeCompare(b.name) || a.id.localeCompare(b.id));
}
