import { readFile, rename, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { runInNewContext } from "node:vm";

const cache = process.argv[2];
const destination = new URL("./player-stats-data.json", import.meta.url);
const api = "https://site.api.espn.com/apis/site/v2/sports/soccer/eng.1";
const leagueData = await readFile(new URL("./league-data.js", import.meta.url), "utf8");
const {realLeagueResults} = runInNewContext(leagueData + "\n({realLeagueResults})");
const oldData = await readFile(destination, "utf8").catch(error => {
  if (error.code !== "ENOENT") throw error;
  return '{"matches":{}}';
});
const {matches} = JSON.parse(oldData);
const fixtureKey = fixture => JSON.stringify(fixture);
const nameKey = name => name.normalize("NFD").toLowerCase().replace(/[^a-z0-9]/g, "")
  .replace("brightonandhovealbion", "brightonhovealbion");
const londonDate = new Intl.DateTimeFormat("en-CA", {timeZone:"Europe/London", year:"numeric", month:"2-digit", day:"2-digit"});
const boardRequests = new Map();

async function source(name, url) {
  const path = cache && resolve(cache, name);
  if (path) {
    const raw = await readFile(path, "utf8").catch(error => {
      if (error.code !== "ENOENT") throw error;
      return null;
    });
    if (raw) return JSON.parse(raw);
  }
  const response = await fetch(url, {signal:AbortSignal.timeout(20_000)});
  if (!response.ok) throw new Error(name + " returned HTTP " + response.status);
  const raw = await response.text();
  const data = JSON.parse(raw);
  if (path) await writeFile(path, raw);
  return data;
}

function scoreboard(date) {
  if (!boardRequests.has(date)) {
    const day = date.replaceAll("-", "");
    boardRequests.set(date, source("day-" + day + ".json", api + "/scoreboard?dates=" + day));
  }
  return boardRequests.get(date);
}

async function fetchMatch([date, home, away, homeGoals, awayGoals]) {
  const board = await scoreboard(date);
  const event = (board.events ?? []).find(candidate => {
    if (!candidate.status?.type?.completed || londonDate.format(new Date(candidate.date)) !== date) return false;
    const teams = candidate.competitions?.[0]?.competitors ?? [];
    const homeTeam = teams.find(team => team.homeAway === "home");
    const awayTeam = teams.find(team => team.homeAway === "away");
    return homeTeam && awayTeam && nameKey(homeTeam.team.displayName) === nameKey(home)
      && nameKey(awayTeam.team.displayName) === nameKey(away)
      && Number(homeTeam.score) === homeGoals && Number(awayTeam.score) === awayGoals;
  });
  if (!event) throw new Error("Could not verify the final score.");
  const report = await source("match-" + event.id + ".json", api + "/summary?event=" + event.id);
  const goals = report.keyEvents?.filter(play => play.scoringPlay && !play.shootout) ?? [];
  if (goals.length !== homeGoals + awayGoals) throw new Error("Goal events do not match the final score.");
  const credits = [];
  for (const goal of goals) {
    if (goal.type?.id === "97") continue;
    const players = goal.participants?.map(({athlete}) => [athlete?.id, athlete?.displayName]) ?? [];
    const team = [home, away].find(club => nameKey(club) === nameKey(goal.team?.displayName ?? ""));
    if (!team || ![1, 2].includes(players.length) || players.some(([id, name]) => !id || !name)) {
      throw new Error("Goal scorer or assist could not be verified.");
    }
    credits.push([team, ...players]);
  }
  return credits;
}

const missing = realLeagueResults.filter(fixture => !Object.hasOwn(matches, fixtureKey(fixture)));
for (let index = 0; index < missing.length; index += 5) {
  const batch = missing.slice(index, index + 5);
  const results = await Promise.allSettled(batch.map(fetchMatch));
  for (const [offset, result] of results.entries()) {
    const fixture = batch[offset];
    if (result.status === "fulfilled") matches[fixtureKey(fixture)] = result.value;
    else console.warn(fixture.slice(0, 3).join(" · ") + " · " + result.reason.message);
  }
}
const output = JSON.stringify({matches}, null, 0) + "\n";
if (oldData !== output) {
  const temporary = new URL("./player-stats-data.json.tmp", import.meta.url);
  await writeFile(temporary, output);
  await rename(temporary, destination);
}
const covered = realLeagueResults.filter(fixture => Object.hasOwn(matches, fixtureKey(fixture))).length;
console.log(covered + " of " + realLeagueResults.length + " real results have verified goals and assists.");
