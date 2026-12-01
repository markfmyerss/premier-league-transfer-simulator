import { readFile, writeFile, rename } from "node:fs/promises";

const base = "https://raw.githubusercontent.com/oladeeayo/pl-catalogue/main/data/2026-27/";
const dataFile = new URL("./market-u21-exclusions.js", import.meta.url);
const source = await readFile(dataFile, "utf8");
const previous = Number(source.match(/const marketAppearanceWeek = (\d+);/)?.[1] ?? 12);
const exclusions = JSON.parse(source.match(/const inactiveMarketU21s = (\[[\s\S]*\]);/)?.[1] ?? "null");
if (!Array.isArray(exclusions)) throw new Error("Cannot read the current U21 exclusions.");

async function csv(path) {
  const response = await fetch(base + path, { signal: AbortSignal.timeout(30_000) });
  if (!response.ok) throw new Error(path + ": HTTP " + response.status);
  const lines = (await response.text()).trim().split(/\r?\n/);
  const split = line => [...line.matchAll(/(?:^|,)(?:"((?:[^"]|"")*)"|([^,]*))/g)]
    .map(match => (match[1] ?? match[2]).replaceAll('""', '"'));
  const header = split(lines.shift());
  return lines.map(line => {
    const values = split(line);
    if (values.length !== header.length) throw new Error("Malformed row in " + path);
    return Object.fromEntries(header.map((column, index) => [column, values[index]]));
  });
}

const fixtures = await csv("fixtures.csv");
if (fixtures.length !== 380 || new Set(fixtures.map(row => row.fixture_id)).size !== 380) {
  throw new Error("The fixture file does not contain 380 unique fixtures.");
}

const completed = [];
for (let week = previous + 1; week <= 38; week++) {
  const matches = fixtures.filter(row => Number(row.gw) === week);
  if (matches.length !== 10 || !matches.every(row => row.finished === "1"
    && row.home_score !== "" && row.away_score !== "")) break;
  completed.push({week, matches});
}
if (!completed.length) {
  console.log("No new complete matchweek.");
  process.exit(0);
}

const normalize = value => value.toLowerCase().normalize("NFD").replace(/\p{M}/gu, "")
  .replace(/[^a-z0-9]+/g, " ").trim();
const clubName = value => {
  const name = normalize(value);
  return ({
    bournemouth:"afc bournemouth", brighton:"brighton hove albion", "man utd":"manchester united",
    "man city":"manchester city", "nott m forest":"nottingham forest", newcastle:"newcastle united",
    spurs:"tottenham hotspur", coventry:"coventry city", ipswich:"ipswich town",
    leeds:"leeds united", hull:"hull city",
  })[name] ?? name;
};
const players = await csv("players.csv");
const appeared = new Set();
for (const {week,matches} of completed) {
  const rows = await csv("gws/gw" + week + ".csv");
  const counts = new Map(matches.map(match => [match.fixture_id, new Set()]));
  for (const row of rows) {
    if (!counts.has(row.fixture_id) || !row.element || Number(row.gw) !== week
      || row.minutes === "" || !Number.isFinite(Number(row.minutes))) continue;
    if (Number(row.minutes) > 0 || Number(row.starts) > 0) {
      counts.get(row.fixture_id).add(row.element);
      appeared.add(row.element);
    }
  }
  if ([...counts.values()].some(ids => ids.size < 22)) {
    throw new Error("Incomplete player participation data for matchweek " + week + ".");
  }
}

const remaining = exclusions.filter(([club, player]) => {
  const target = normalize(player);
  const match = players.filter(row => [row.full_name, row.known_name, row.web_name,
    row.first_name + " " + row.second_name].some(name => normalize(name ?? "") === target));
  // Keep a decision pending if a name has multiple possible identities.
  return match.length !== 1 || clubName(match[0].team) !== clubName(club) || !appeared.has(match[0].player_id);
});
const latestWeek = completed.at(-1).week;
const next = "// 2026/27 registered Premier League U21s awaiting a league appearance.\n"
  + "const marketAppearanceWeek = " + latestWeek + ";\n"
  + "const inactiveMarketU21s = " + JSON.stringify(remaining, null, 2) + ";\n";
const temp = new URL("./.market-u21-exclusions.tmp", import.meta.url);
await writeFile(temp, next);
await rename(temp, dataFile);
console.log("Verified through matchweek " + latestWeek + ". Restored " + (exclusions.length - remaining.length) + " players.");
