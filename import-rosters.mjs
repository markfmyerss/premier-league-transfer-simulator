import { rename, writeFile } from "node:fs/promises";
import { randomUUID } from "node:crypto";
import { pathToFileURL } from "node:url";
import { setTimeout as delay } from "node:timers/promises";
import { validateSnapshot } from "./snapshot.mjs";

const leagues = { PL: 20, PD: 20, BL1: 18, SA: 20, FL1: 18 };

export async function importRosters(get, asOf = new Date().toISOString()) {
  const clubs = [];
  const players = [];
  const seasons = {};

  for (const [league, expected] of Object.entries(leagues)) {
    const listing = await get(`/competitions/${league}/teams`);
    if (listing.teams?.length !== expected || !listing.season?.startDate) {
      throw new Error(`Incomplete team list or missing season for ${league}.`);
    }
    seasons[league] = {
      startDate: listing.season.startDate,
      endDate: listing.season.endDate,
    };

    for (const team of listing.teams) {
      if (!Number.isInteger(team.id) || !team.name) {
        throw new Error(`Incomplete team record for ${league}.`);
      }
      const id = team.id === 66 ? "manchester-united" : `fd-club-${team.id}`;
      clubs.push({ id, name: team.name, league, providerId: team.id });
      const squad = team.squad?.length ? team.squad : (await get(`/teams/${team.id}`)).squad;
      if (!squad?.length) throw new Error(`Missing squad for ${team.name}.`);

      for (const person of squad) {
        if (!Number.isInteger(person.id) || !person.name) {
          throw new Error(`Incomplete player record for ${team.name}.`);
        }
        players.push({
          id: `fd-player-${person.id}`,
          providerId: person.id,
          name: person.name,
          position: person.position ?? null,
          dateOfBirth: person.dateOfBirth ?? null,
          nationality: person.nationality ?? null,
          currentClubId: id,
          parentClubId: null,
          registration: null,
        });
      }
    }
  }

  const snapshot = {
    id: `football-data-rosters-${asOf}`,
    asOf,
    source: "https://www.football-data.org/",
    seasons,
    clubs,
    players,
  };
  validateSnapshot(snapshot);
  return snapshot;
}

async function main() {
  const token = process.env.FOOTBALL_DATA_TOKEN;
  const output = process.argv[2];
  if (!token || !output) {
    throw new Error("Set FOOTBALL_DATA_TOKEN and pass a destination JSON file.");
  }

  let nextRequest = 0;
  const get = async path => {
    await delay(Math.max(0, nextRequest - Date.now()));
    nextRequest = Date.now() + 6500;
    const response = await fetch(`https://api.football-data.org/v4${path}`, {
      headers: { "X-Auth-Token": token },
      signal: AbortSignal.timeout(30_000),
    });
    if (!response.ok) throw new Error(`Football-data.org returned HTTP ${response.status} for ${path}.`);
    return response.json();
  };

  const snapshot = await importRosters(get);
  const temporary = `${output}.${randomUUID()}.tmp`;
  await writeFile(temporary, JSON.stringify(snapshot, null, 2) + "\n", { flag: "wx" });
  await rename(temporary, output);
  console.log(`Saved ${snapshot.players.length} players across ${snapshot.clubs.length} clubs.`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch(error => {
    console.error(error.message);
    process.exitCode = 1;
  });
}
