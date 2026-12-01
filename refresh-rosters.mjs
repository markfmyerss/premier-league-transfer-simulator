import { createHash, randomUUID } from "node:crypto";
import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { validateSnapshot } from "./snapshot.mjs";

const leagues = {
  "ENG-PL": ["PL", 20],
  "ESP-LL": ["PD", 20],
  "DEU-BL": ["BL1", 18],
  "ITA-SA": ["SA", 20],
  "FRA-L1": ["FL1", 18],
};

export function buildRosterSnapshot(rows, { season, asOf, sourceRelease }) {
  if (!/^\d{4}\/\d{2}$/.test(season) || !sourceRelease || !Number.isFinite(Date.parse(asOf))) {
    throw new Error("Supply a season, review date, and upstream release.");
  }

  const clubs = new Map();
  const players = [];
  for (const row of rows) {
    if (row.season !== season || !Object.hasOwn(leagues, row.competition)) continue;
    if (row.stint === "left_mid" && (!row.stint_date || row.stint_date <= asOf.slice(0, 10))) continue;
    if (["arrived_mid", "loan_in"].includes(row.stint) && row.stint_date > asOf.slice(0, 10)) continue;
    if (!row.club || !row.player) throw new Error("A squad row is missing a club or player name.");

    const clubId = /^Manchester United(?: F\.C\.)?$/i.test(row.club)
      ? "manchester-united" : `ofb-club-${encodeURIComponent(row.club)}`;
    const league = leagues[row.competition][0];
    if (clubs.has(clubId) && clubs.get(clubId).league !== league) {
      throw new Error(`Club appears in two leagues: ${row.club}.`);
    }
    clubs.set(clubId, { id: clubId, name: row.club, league });
    players.push({
      id: row.player_qid || `ofb-name-${encodeURIComponent(row.player.normalize("NFC").toLowerCase())}`,
      name: row.player,
      position: ({ DF: "DEF", MF: "MID", FW: "FWD" })[row.position] ?? row.position ?? null,
      nationality: row.nationality || null,
      currentClubId: clubId,
      parentClubId: null,
      registration: null,
      onLoan: row.stint === "loan_in" ? true : null,
      source: { language: row.source_lang, page: row.source_title, revision: row.source_revid },
    });
  }

  for (const [league, expected] of Object.values(leagues)) {
    const count = [...clubs.values()].filter(club => club.league === league).length;
    if (count !== expected) throw new Error(`${league}: expected ${expected} squads, got ${count}.`);
  }
  for (const club of clubs.values()) {
    if (players.filter(player => player.currentClubId === club.id).length < 11) {
      throw new Error(`Squad looks incomplete: ${club.name}.`);
    }
  }

  const data = {
    season, asOf, sourceRelease,
    attribution: "OpenFootballBase, Wikipedia contributors (CC BY-SA 4.0), and Wikidata (CC0)",
    licence: "https://creativecommons.org/licenses/by-sa/4.0/",
    clubs: [...clubs.values()],
    players,
  };
  const hash = createHash("sha256").update(JSON.stringify(data)).digest("hex").slice(0, 16);
  const snapshot = { id: `rosters-${hash}`, ...data };
  validateSnapshot(snapshot);
  return snapshot;
}

export async function publishSnapshot(snapshot, directory) {
  await mkdir(directory, { recursive: true });
  const filename = `${snapshot.id}.json`;
  const contents = JSON.stringify(snapshot, null, 2) + "\n";
  try {
    await writeFile(join(directory, filename), contents, { flag: "wx" });
  } catch (error) {
    if (error.code !== "EEXIST" || await readFile(join(directory, filename), "utf8") !== contents) throw error;
  }
  const temp = join(directory, `latest-${randomUUID()}.tmp`);
  await writeFile(temp, JSON.stringify({ snapshot: filename, asOf: snapshot.asOf }) + "\n");
  await rename(temp, join(directory, "latest.json"));
}

async function main() {
  const [input, directory, season, asOf, sourceRelease] = process.argv.slice(2);
  if (!input || !directory) {
    throw new Error("Usage: node refresh-rosters.mjs rows.json output-dir season as-of-date release-url");
  }
  const rows = JSON.parse(await readFile(input, "utf8"));
  const snapshot = buildRosterSnapshot(rows, { season, asOf, sourceRelease });
  await publishSnapshot(snapshot, directory);
  console.log(`Published ${snapshot.players.length} players across ${snapshot.clubs.length} clubs.`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch(error => {
    console.error(error.message);
    process.exitCode = 1;
  });
}
