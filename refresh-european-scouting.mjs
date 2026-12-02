import { mkdir, readFile, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { runInNewContext } from "node:vm";
import { gunzipSync, gzipSync } from "node:zlib";

const leagues = {
  LaLiga: {name:"La Liga", key:"la-liga", espn:"esp.1", clubs:20},
  "Serie A": {name:"Serie A", key:"serie-a", espn:"ita.1", clubs:20},
  Bundesliga: {name:"Bundesliga", key:"bundesliga", espn:"ger.1", clubs:18},
  "Ligue 1": {name:"Ligue 1", key:"ligue-1", espn:"fra.1", clubs:18},
};
const metadataSource = "https://huggingface.co/datasets/minmaxxxer/transfermarkt-player-market-values-2026-11";
const valuationSource = metadataSource + "/resolve/main/transfermarkt_player_market_values_2026_11.csv";
const archiveSource = "https://pub-e682421888d945d684bcae8890b0ec20.r2.dev/data/transfers.csv.gz";
const archiveThrough = "2026-07-06";
const [cache, asOf = "2026-11-19", source = valuationSource] = process.argv.slice(2);
if (!/^\d{4}-\d{2}-\d{2}$/.test(asOf)) throw new Error("Provide the upstream snapshot date in YYYY-MM-DD format.");

const marketSource = await readFile(new URL("./market-values.js", import.meta.url), "utf8");
const {marketCsvRows, valuationKey} = runInNewContext(marketSource + "\n({marketCsvRows,valuationKey})", {
  normalize: text => String(text ?? "").normalize("NFD").replace(/\p{M}/gu, "").toLowerCase(),
});
async function bytes(name, url) {
  if (cache) return readFile(resolve(cache, name));
  const response = await fetch(url, {signal:AbortSignal.timeout(35_000)});
  if (!response.ok) throw new Error(name + " returned HTTP " + response.status);
  return Buffer.from(await response.arrayBuffer());
}

const aliases = {
  "Athletic Bilbao":"Athletic Club", "CA Osasuna":"Osasuna", "Atlético de Madrid":"Atlético Madrid",
  "Deportivo A Coruña":"Deportivo", "Deportivo Alavés":"Alavés", "Celta de Vigo":"Celta Vigo",
  "RCD Espanyol Barcelona":"Espanyol", "Real Betis Balompié":"Real Betis", "FC Barcelona":"Barcelona",
  "1.FC Köln":"FC Cologne", "1.FSV Mainz 05":"Mainz", "Bayer 04 Leverkusen":"Bayer Leverkusen",
  "FC Bayern Munich":"Bayern Munich", "FC Schalke 04":"Schalke 04", "Hamburger SV":"Hamburg SV",
  "SV 07 Elversberg":"SV Elversberg", "SV Werder Bremen":"Werder Bremen", "TSG 1899 Hoffenheim":"TSG Hoffenheim",
  "Angers SCO":"Angers", "ESTAC Troyes":"Troyes", "FC Toulouse":"Toulouse", "LOSC Lille":"Lille",
  "Le Mans FC":"Le Mans", "Olympique Lyon":"Lyon", "Olympique Marseille":"Marseille", "RC Strasbourg Alsace":"Strasbourg",
  "Stade Brestois 29":"Brest", "AC Monza":"Monza", "ACF Fiorentina":"Fiorentina",
  "Bologna FC 1909":"Bologna", "Como 1907":"Como", "Parma Calcio 1913":"Parma", "Inter Milan":"Internazionale",
};
const decoratedName = name => valuationKey(name.replace(/^(?:AC|BC|CA|FC|RC|OGC|SS|SSC|US)\s+|\s+(?:FC|CF|UD|CFC|Calcio|AC|BC)$/gi, ""));
const position = {Goalkeeper:"GK", Defender:"DEF", Midfielder:"MID", Striker:"FWD", Forward:"FWD", Attack:"FWD"};
const listing = await Promise.all(Object.entries(leagues).map(async ([league, info]) => {
  const data = JSON.parse(await bytes(info.espn + "-teams.json",
    "https://site.api.espn.com/apis/site/v2/sports/soccer/" + info.espn + "/teams?limit=100"));
  const teams = data.sports?.[0]?.leagues?.[0]?.teams?.map(entry => entry.team) ?? [];
  if (teams.length !== info.clubs) throw new Error("Unexpected ESPN club count for " + league);
  return [league, teams];
}));
const teamsByLeague = new Map(listing);

const rows = marketCsvRows((await bytes("transfermarkt.csv", source)).toString("utf8"),
  ["player_id", "name", "league", "club", "club_id", "position_group", "date_of_birth", "market_value_eur"]);
const data = new Map(Object.keys(leagues).map(league => [league, new Map()]));
const playerLeagues = new Map();
for (const row of rows) {
  if (!data.has(row.league)) continue;
  const clubs = data.get(row.league);
  if (!clubs.has(row.club_id)) {
    const wanted = decoratedName(aliases[row.club] ?? row.club);
    const team = teamsByLeague.get(row.league).find(entry => decoratedName(entry.displayName) === wanted);
    if (!team || !/^\d+$/.test(team.id)) throw new Error("Unmatched club: " + row.club);
    const color = value => /^[\da-f]{6}$/i.test(value ?? "") ? "#" + value : null;
    clubs.set(row.club_id, {name:row.club, crestId:team.id, abbreviation:team.abbreviation,
      color:color(team.color) ?? "#263956", accent:color(team.alternateColor) ?? "#ffffff", players:[]});
  }
  const value = Number(row.market_value_eur);
  if (!/^\d+$/.test(row.player_id) || !row.name || !position[row.position_group]
    || !Number.isFinite(value) || value < 0 || playerLeagues.has(row.player_id)) {
    throw new Error("Invalid or duplicate player: " + row.player_id + " " + row.name + " / " + row.position_group);
  }
  clubs.get(row.club_id).players.push([row.player_id, row.name, position[row.position_group],
    row.date_of_birth, value || null, row.market_value_date || null]);
  playerLeagues.set(row.player_id, row.league);
}

const archive = marketCsvRows(gunzipSync(await bytes("historical-transfers.csv.gz", archiveSource)).toString("utf8"),
  ["player_id", "transfer_date", "from_club_name", "to_club_name", "transfer_fee"]);
const histories = new Map(Object.keys(leagues).map(league => [league, {}]));
for (const row of archive) {
  const league = playerLeagues.get(row.player_id);
  if (!league || !/^\d{4}-\d{2}-\d{2}$/.test(row.transfer_date) || row.transfer_date > archiveThrough
    || !row.from_club_name || !row.to_club_name) continue;
  const entries = histories.get(league)[row.player_id] ??= [];
  const fee = Number(row.transfer_fee);
  entries.push([row.transfer_date, row.from_club_name, row.to_club_name, fee > 0 ? fee : null]);
}

const directory = new URL("./scouting/", import.meta.url);
const outputs = [];
for (const [league, records] of data) {
  const info = leagues[league];
  const clubs = [...records.values()].sort((a, b) => a.name.localeCompare(b.name));
  if (clubs.length !== info.clubs || new Set(clubs.map(club => club.crestId)).size !== info.clubs
    || clubs.some(club => club.players.length < 11 || !club.players.some(player => player[2] === "GK"))) {
    throw new Error("Incomplete roster listing for " + league);
  }
  const payload = {league:info.name, key:info.key, asOf, clubs};
  const content = "// Generated by refresh-european-scouting.mjs. Roster and valuation snapshot: " + metadataSource + "\n"
    + "europeanScouting.push(" + JSON.stringify(payload) + ");\n";
  outputs.push([info.key + ".js", content], [info.key + "-history.txt",
    gzipSync(JSON.stringify(histories.get(league))).toString("base64") + "\n"]);
  console.log(info.name + ": " + clubs.length + " clubs, " + clubs.reduce((count, club) => count + club.players.length, 0)
    + " players, " + Object.keys(histories.get(league)).length + " with archived moves.");
}
await mkdir(directory, {recursive:true});
for (const [name, content] of outputs) await writeFile(new URL(name, directory), content);
