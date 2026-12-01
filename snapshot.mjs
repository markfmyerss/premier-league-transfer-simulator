// A snapshot is the fixed starting point for a saved transfer window.
// Club IDs and player IDs belong to the simulator, independent of the feed.
export function validateSnapshot({ id, asOf, clubs, players }) {
  if (!id || !Number.isFinite(Date.parse(asOf))) {
    throw new Error("A snapshot needs an ID and an as-of date.");
  }

  const clubIds = new Set(clubs.map(club => club.id));
  if (clubIds.has(undefined) || clubIds.has("") || clubIds.size !== clubs.length) {
    throw new Error("Every club needs a unique ID.");
  }

  const playerIds = new Set();
  for (const player of players) {
    if (!player.id || playerIds.has(player.id)) {
      throw new Error("Every player needs a unique ID.");
    }
    playerIds.add(player.id);

    for (const clubId of [player.parentClubId, player.currentClubId, player.registration?.clubId]) {
      if (clubId !== null && clubId !== undefined && !clubIds.has(clubId)) {
        throw new Error(`Unknown club ${clubId} for player ${player.id}.`);
      }
    }
    if (player.registration && player.registration.clubId !== player.currentClubId) {
      throw new Error(`Registration and current club disagree for player ${player.id}.`);
    }
  }
}
