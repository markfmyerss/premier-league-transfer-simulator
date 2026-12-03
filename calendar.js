const londonToday = new Intl.DateTimeFormat("en-CA", {
  timeZone:"Europe/London", year:"numeric", month:"2-digit", day:"2-digit",
}).format(new Date());
const seasonOpening = restoredSeason?.opening ?? {
  ...buildLiveStart(londonToday, startingTable, leagueFixtures, realLeagueResults),
  playerValues: simulationPlayerValues,
};
if (!Object.hasOwn(seasonOpening, "cpuSelection")) {
  seasonOpening.cpuSelection = cpuSelectionSnapshot.asOf <= seasonOpening.startDate
    && cpuSelectionSnapshot.matchCount <= seasonOpening.realResults.length ? cpuSelectionSnapshot : null;
}
if (!Object.hasOwn(seasonOpening, "cpuRosters")) {
  const current = simulationRosterSnapshot;
  seasonOpening.cpuRosters = !restoredSeason && current.asOf <= seasonOpening.startDate
    && current.matchCount <= seasonOpening.realResults.length ? current : null;
}
const seasonYear = seasonOpening.year ?? 2026;
const januaryOpening = (seasonYear + 1) + "-01-01";
const januaryClosing = (seasonYear + 1) + "-02-01";
const nextSeasonButtons = document.querySelectorAll("[data-next-season]");
const seasonPlayerValues = new Map(seasonOpening.playerValues ?? simulationPlayerValues);
const seasonCpuProfiles = new Map(seasonOpening.cpuSelection?.players);
const {table: seasonTable, fixtures: seasonFixtures, realResults: seasonRealResults} = seasonOpening;
const isManagedFixture = ([, home, away]) => home === managedClub || away === managedClub;
const managedFixture = ([date, home, away]) => ({date, opponent:home === managedClub ? away : home, home:home === managedClub});
const remainingManagedFixtures = seasonFixtures.filter(isManagedFixture).map(managedFixture);
const playedManagedFixtures = seasonRealResults.filter(isManagedFixture);
const fixtures = [...playedManagedFixtures.map(managedFixture), ...remainingManagedFixtures];
const rescheduledManagedFixtures = new Map((seasonOpening.rescheduledFixtures ?? [])
  .filter(isManagedFixture).map(([date, , , original]) => [date, original]));
const standings = new Map(restoredSeason?.league.standings ?? seasonTable.map(([club, played, wins, draws, losses, gf, ga, points]) =>
  [club, {club, played, wins, draws, losses, gf, ga, points}]));
const recent = [];
const reports = new Map(restoredSeason?.league.reports);
const reportPicker = document.querySelector("#report-picker");
const simulatedOptions = document.querySelector("#simulated-report-options");
const realReports = realMatchReports(seasonRealResults);
function realMatchReports(fixtures) {
  return new Map(fixtures.map(([date, home, away, homeGoals, awayGoals]) => [
    "real-" + clubBranding[home][0] + "-" + clubBranding[away][0],
    {date, label:home + " " + homeGoals + "–" + awayGoals + " " + away, real:true},
  ]));
}
let otherMatches = [];

function setCells(row, values) {
  for (const value of values) row.insertCell().textContent = value;
}

function compareStanding(a, b) {
  return b.points - a.points || (b.gf - b.ga) - (a.gf - a.ga) || b.gf - a.gf || a.club.localeCompare(b.club);
}

function rankedStandings() {
  return [...standings.values()].sort(compareStanding);
}

function renderStandings(sorted = rankedStandings()) {
  document.querySelector("#standings").replaceChildren(...sorted.map((club, index) => {
    const row = document.createElement("tr");
    if (club.club === managedClub) row.className = "united";
    setCells(row, [index + 1]);
    row.insertCell().append(labeledClub(club.club));
    setCells(row, [club.played,club.wins,club.draws,club.losses,club.gf,club.ga,club.gf - club.ga,club.points]);
    return row;
  }));
  return sorted.findIndex(club => club.club === managedClub) + 1;
}

function reportOption(id, date, label) {
  const option = document.createElement("option");
  option.value = id;
  option.textContent = date + " · " + label;
  return option;
}

function finishLeagueMatch({sides, events}) {
  const [home, away] = sides.map(side => side.club);
  const [homeGoals, awayGoals] = sides.map(side => side.goals);
  for (const [team, gf, ga] of [[home,homeGoals,awayGoals],[away,awayGoals,homeGoals]]) {
    const club = standings.get(team);
    club.played++;
    club.gf += gf;
    club.ga += ga;
    if (gf > ga) { club.wins++; club.points += 3; }
    else if (gf === ga) { club.draws++; club.points++; }
    else club.losses++;
  }
  const label = home + " " + homeGoals + "–" + awayGoals + " " + away;
  const rank = renderStandings();
  document.querySelector("#league-ticker").textContent = label + " · " + managedClub + " #" + rank + ", " + standings.get(managedClub).points + " pts";
  const id = String(reports.size + 1);
  const lineups = sides.map(side => [side.club, side.lineup.filter(Boolean)]);
  const teamSheets = Object.fromEntries(sides.map(({club, formation, subs}) => [club, {formation, subs}]));
  const report = {label, date:iso(simulationDate), events, lineups, teamSheets};
  reports.set(id, report);
  addReportToView(id, report);
  document.querySelector("#league-results").replaceChildren(...recent);
}

function matchReportLink(id, label, archiveYear) {
  const item = document.createElement("li");
  const link = document.createElement("a");
  link.href = "#report/" + id + (archiveYear ? "/" + archiveYear : "");
  link.textContent = label;
  item.append(link);
  return item;
}

function addReportToView(id, {date, label}) {
  const item = matchReportLink(id, label);
  simulatedOptions.append(reportOption(id, date, label));
  recent.unshift(item);
  if (recent.length > 12) recent.pop();
}

const publishedOpeningRosters = new Map(Object.entries(leagueRosters));
let matchModel;

function initializeMatchModel() {
  const references = {...seasonOpening.lineupReferences};
  for (const [club] of seasonTable) {
    if (references[club]) continue;
    const roster = seasonOpening.cpuRosters?.squads[club] ?? publishedOpeningRosters.get(club) ?? leagueRosters[club];
    references[club] = referenceLineup(cpuMatchPlan(club, roster));
  }
  seasonOpening.lineupReferences = references;
  matchModel = createMatchModel(seasonOpening.ratingTable ?? seasonTable, references);
}

function rolloverLineupReferences(clubs) {
  const references = {};
  const wanted = new Set(clubs);
  for (const report of [...reports.values()].reverse()) {
    for (const [club, lineup] of report.lineups ?? []) {
      if (!wanted.has(club) || references[club] || lineup.length !== 11) continue;
      const formation = report.teamSheets?.[club]?.formation ?? (club === managedClub ? report.teamSheet?.formation : null);
      if (formation && Object.hasOwn(formations, formation)) {
        references[club] = referenceLineup(evaluateLineup(club, formation, lineup, []));
      }
    }
    if (Object.keys(references).length === wanted.size) break;
  }
  for (const club of clubs) {
    if (!references[club] && seasonOpening.lineupReferences?.[club]) references[club] = seasonOpening.lineupReferences[club];
  }
  return references;
}

function expectedGoals(home, away, homePlan, awayPlan) {
  if (!matchModel) initializeMatchModel();
  return matchGoalMeans(matchModel, home, away, homePlan, awayPlan);
}

function sampleGoals(mean) {
  const limit = Math.exp(-mean);
  let goals = 0;
  let product = Math.random();
  while (product > limit) {
    goals++;
    product *= Math.random();
  }
  return goals;
}

function createLeagueMatch(home, away) {
  const clubs = [home, away];
  const plans = clubs.map(club => club === managedClub ? managedMatchPlan() : cpuMatchPlan(club));
  const means = expectedGoals(home, away, ...plans);
  const sides = plans.map(({lineup, bench, roles, formation}, index) => ({
    club:clubs[index], mean:means[index], lineup, bench, roles, formation,
    onPitch:lineup.slice(), goals:0, subs:[],
  }));
  return {sides, minute:0, events:[], modelVersion:goalModelVersion};
}

function advanceLeagueMatch(match) {
  const segment = 15;
  match.minute += segment;
  for (const side of match.sides) {
    const goals = sampleGoals(side.mean * segment / 90);
    side.goals += goals;
    for (let i = 0; i < goals; i++) {
      const minute = match.minute - Math.floor(Math.random() * segment);
      const roles = match.modelVersion === goalModelVersion ? side.roles : null;
      match.events.push(goalEvent(side.club, side.onPitch, minute, roles));
    }
    if (match.minute === 60) makeMatchSubstitutions(side, match.minute);
  }
  if (match.minute === 60 && match.modelVersion === goalModelVersion && match.sides.some(side => side.subs.length)) {
    const [home, away] = match.sides;
    const plans = match.sides.map(side => evaluateLineup(side.club, side.formation, side.onPitch, []));
    [home.mean, away.mean] = expectedGoals(home.club, away.club, ...plans);
  }
  match.events.sort((a, b) => a.minute - b.minute);
}

function simulateOtherMatch(home, away) {
  const match = createLeagueMatch(home, away);
  while (match.minute < 90) advanceLeagueMatch(match);
  finishLeagueMatch(match);
}

const scoringWeights = {GK:0, DEF:1, MID:3, FWD:7};
const assistWeights = {GK:0, DEF:2, MID:6, FWD:4};
function pickPlayer(players, weightOf) {
  const weights = players.map((player, index) => player ? weightOf(player, index) : 0);
  let pick = Math.random() * weights.reduce((sum, value) => sum + value, 0);
  return players.find((player, index) => (pick -= weights[index]) < 0);
}

function goalEvent(team, lineup, minute, roles) {
  const weight = (player, index, field, legacy) => roles?.[index]
    ? matchRoleWeights[roles[index]][field] * playerImpact(player, team) ** 2
      * (player.position === "GK" ? 0 : 1 - 0.2 * playerRoleFit(player, team, roles[index]))
    : legacy[player.position] ?? 0;
  const scorer = pickPlayer(lineup, (player, index) => weight(player, index, 2, scoringWeights));
  const assist = scorer && Math.random() < 0.75
    ? pickPlayer(lineup, (player, index) => player === scorer ? 0 : weight(player, index, 3, assistWeights)) : null;
  return {team, scorer, assist, minute};
}

const calendar = document.querySelector("#calendar");
const title = document.querySelector("#month");
const previousMonth = document.querySelector("#previous");
const firstSeasonMonth = new Date(seasonYear + "-08-01T00:00:00Z");
const live = document.querySelector("#match");
const step = document.querySelector("#step");
const iso = date => date.toISOString().slice(0, 10);
const format = options => new Intl.DateTimeFormat("en-GB", {...options, timeZone:"UTC"});
const latestResultDate = seasonRealResults.at(-1)?.[0];
const lastFixtureDate = [seasonFixtures.at(-1)?.[0], latestResultDate].filter(Boolean).sort().at(-1);
const simulationDate = new Date((restoredSeason?.clock.date ?? seasonOpening.startDate) + "T00:00:00Z");
const results = new Map(restoredSeason?.league.results ?? playedManagedFixtures.map(([date, home, , homeGoals, awayGoals]) => {
  const margin = (homeGoals - awayGoals) * (home === managedClub ? 1 : -1);
  return [date, {score:homeGoals + "–" + awayGoals, outcome:margin > 0 ? "Win" : margin < 0 ? "Loss" : "Draw", real:true}];
}));
let nextManagedFixture;
let month;
let running = false;
let timer;
let active;
let atEnd = restoredSeason?.clock.atEnd ?? seasonFixtures.length === 0;
let selectedFixture;
let scheduleView = "matchdays";


function showFixture(fixture) {
  const result = results.get(fixture.date);
  const liveMatch = active?.fixture === fixture ? active : null;
  const teams = fixture.home ? [managedClub, fixture.opponent] : [fixture.opponent, managedClub];
  const score = result?.score ?? (liveMatch && matchScore(liveMatch));
  document.querySelector("#fixture-title").textContent = teams.join(score ? " " + score + " " : " v ");
  const marks = document.querySelector("#fixture-clubs");
  marks.replaceChildren(...teams.map(club => clubCrest(club)));
  marks.hidden = false;
  const date = format({day:"numeric", month:"long", year:"numeric"}).format(new Date(fixture.date));
  const status = result ? (result.real ? "Real result" : "Full time") + " · " + managedClub + " " + result.outcome.toLowerCase()
    : liveMatch ? (liveMatch.minute ? "Live · " + liveMatch.minute + "′" : "Kick-off") : "Scheduled";
  const original = rescheduledManagedFixtures.get(fixture.date);
  const moved = original ? " · Originally scheduled for "
    + format({day:"numeric",month:"short"}).format(new Date(original)) : "";
  document.querySelector("#fixture-note").textContent = date + " · " + status + moved;
  const report = result ?? liveMatch;
  document.querySelector("#goal-events").replaceChildren(...(report?.events ?? []).map(event => {
    const item = document.createElement("li");
    const scorer = event.scorer?.name ?? event.team;
    item.textContent = event.minute + "′ · " + scorer + (event.assist ? " · Assist: " + event.assist.name : "");
    return item;
  }));
  const players = document.querySelector("#match-players");
  players.replaceChildren();
  if (!result || result.real) return;
  const table = document.createElement("table");
  const labels = table.insertRow();
  for (const label of [managedClub + " · " + result.formation, "Goals", "Assists"]) {
    const heading = document.createElement("th");
    heading.scope = "col";
    heading.textContent = label;
    labels.append(heading);
  }
  for (const player of [...result.lineup,...result.subs.map(sub => sub.in)]) {
    const sub = result.subs.find(entry => sameMatchPlayer(entry.in, player));
    setCells(table.insertRow(), [player.name + (sub ? " · on " + sub.minute + "′" : ""),
      result.events.filter(event => sameMatchPlayer(event.scorer, player)).length,
      result.events.filter(event => sameMatchPlayer(event.assist, player)).length]);
  }
  players.append(table);
}

function selectFixture(fixture) {
  selectedFixture = fixture;
  showFixture(fixture);
  for (const button of document.querySelectorAll("[data-fixture]")) {
    button.setAttribute("aria-pressed", String(button.dataset.fixture === fixture.date));
  }
}

function applyFixtureBranding(button, opponent) {
  const [code, primary, accent] = clubBranding[opponent];
  const kit = homeKitThemes[opponent];
  const background = kit?.base ?? primary;
  button.classList.add("club-day");
  button.style.setProperty("--opponent-color", background);
  button.style.setProperty("--opponent-accent", kit?.trim ?? accent);
  button.style.setProperty("--opponent-ink", clubTileInk(background));
  if (kit) {
    button.style.setProperty("--opponent-pattern", kit.motif);
    button.style.setProperty("--opponent-pattern-opacity", kit.opacity);
  }
  if (opponent === "Liverpool") button.dataset.crestOutline = "light";
  return code;
}

function renderMatchdays() {
  const monthKey = iso(month).slice(0, 7);
  const container = document.querySelector("#matchdays");
  const cards = fixtures.filter(fixture => fixture.date.startsWith(monthKey)).map(fixture => {
    const button = document.createElement("button");
    const result = results.get(fixture.date);
    const liveMatch = active?.fixture === fixture;
    const date = format({day:"numeric",month:"short"}).format(new Date(fixture.date));
    button.type = "button";
    button.className = liveMatch ? "matchcard is-live" : "matchcard";
    applyFixtureBranding(button, fixture.opponent);
    button.dataset.fixture = fixture.date;
    button.setAttribute("aria-pressed", String(selectedFixture === fixture));
    const label = document.createElement("small");
    label.textContent = date + (fixture.home ? " · Home" : " · Away") + (liveMatch ? " · Live" : "");
    const opponent = document.createElement("strong");
    opponent.textContent = fixture.opponent;
    const scoreline = document.createElement("span");
    scoreline.className = "matchcard-scoreline";
    const status = document.createElement("span");
    status.className = "matchcard-status";
    if (result || liveMatch) {
      const score = document.createElement("strong");
      score.className = "result";
      score.textContent = result ? result.score : matchScore(active);
      scoreline.append(score);
      status.textContent = result ? (result.real ? result.outcome + " · Real" : result.outcome) : active.minute + "′";
    } else {
      status.textContent = "Scheduled";
    }
    scoreline.append(status);
    if (result) button.dataset.result = result.outcome;
    const club = document.createElement("span");
    club.className = "match-card-club";
    club.append(clubCrest(fixture.opponent), opponent);
    button.append(label, club, scoreline);
    button.addEventListener("click", () => selectFixture(fixture));
    return button;
  });
  if (cards.length === 0) {
    const empty = document.createElement("p");
    empty.textContent = "No " + managedClub + " fixtures this month.";
    cards.push(empty);
  }
  container.replaceChildren(...cards);
}

function renderCalendar() {
  if (month < firstSeasonMonth) month = new Date(firstSeasonMonth);
  previousMonth.hidden = +month === +firstSeasonMonth;
  title.textContent = format({month:"long", year:"numeric"}).format(month);
  const cells = [];
  for (const text of ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"]) {
    const label = document.createElement("span");
    label.className = "weekday";
    label.textContent = text;
    cells.push(label);
  }
  for (let i = 0; i < (month.getUTCDay() + 6) % 7; i++) cells.push(document.createElement("span"));
  const date = new Date(month);
  while (date.getUTCMonth() === month.getUTCMonth()) {
    const key = iso(date);
    const fixture = fixtures.find(match => match.date === key);
    const day = document.createElement(fixture ? "button" : "div");
    day.className = "day";
    if (key === iso(simulationDate)) day.classList.add("today");
    const number = document.createElement("div");
    number.textContent = date.getUTCDate();
    day.append(number);
    if (fixture) {
      const result = results.get(key);
      const selected = selectedFixture === fixture;
      day.type = "button";
      day.setAttribute("aria-pressed", String(selected));
      day.setAttribute("aria-label", (fixture.home ? "Home against " : "Away at ") + fixture.opponent
        + ", " + key + (result ? ", full time " + result.score + ", " + result.outcome : ""));
      day.dataset.fixture = fixture.date;
      day.addEventListener("click", () => selectFixture(fixture));
      const code = applyFixtureBranding(day, fixture.opponent);
      const opponent = document.createElement("span");
      opponent.className = "grid-opponent";
      const venue = document.createElement("small");
      venue.className = "grid-venue";
      venue.textContent = fixture.home ? "H" : "A";
      venue.setAttribute("aria-hidden","true");
      const opponentCode = document.createElement("strong");
      opponentCode.textContent = code;
      opponent.append(opponentCode,venue);
      day.append(opponent,clubCrest(fixture.opponent,"crest-calendar"));
      if (result) {
        const score = document.createElement("span");
        score.className = "score";
        score.textContent = result.score + " " + result.outcome[0];
        day.dataset.result = result.outcome;
        day.append(score);
      }
    } else if (key === januaryOpening) {
      const mark = document.createElement("strong");
      mark.textContent = "Window";
      mark.title = "January transfer window opens";
      day.append(mark);
    }
    cells.push(day);
    date.setUTCDate(date.getUTCDate() + 1);
  }
  calendar.replaceChildren(...cells);
  renderMatchdays();
}

function showDate() {
  month = new Date(Date.UTC(simulationDate.getUTCFullYear(), simulationDate.getUTCMonth(), 1));
  state.textContent = format({day:"numeric",month:"long",year:"numeric"}).format(simulationDate);
  document.querySelector("#calendar-budget").textContent =
    (atEnd ? "Summer" : "January") + " transfer budget · " + budgetLabel(budget);
  renderCalendar();
  updateTransfers();
}

function pause() {
  clearTimeout(timer);
  running = false;
  advance.textContent = atEnd ? "Season complete" : "Play simulation";
  advance.disabled = atEnd;
}

function queueMatchday(date) {
  otherMatches = seasonFixtures.filter(match => match[0] === date && !isManagedFixture(match));
  nextManagedFixture = remainingManagedFixtures.find(fixture => fixture.date === date);
}

function matchScore(match) {
  return match.sides.map(side => side.goals).join("–");
}

function kickOffManagedFixture(fixture) {
  const [home, away] = fixture.home ? [managedClub, fixture.opponent] : [fixture.opponent, managedClub];
  active = {...createLeagueMatch(home, away), fixture};
  selectFixture(fixture);
  renderMatchdays();
  live.textContent = "Kick-off · " + (fixture.home ? managedClub + " v " + fixture.opponent : fixture.opponent + " v " + managedClub);
}

function restoreActiveMatch(saved, fixture) {
  if (saved.sides) return {...saved, fixture};

  // Older saves retain the score, original odds, lineups, and events of a match already in progress.
  const controlled = {
    club:managedClub, goals:saved.united, mean:saved.means[0], lineup:saved.lineup, bench:saved.bench, roles:saved.roles,
    formation:saved.formation, onPitch:saved.onPitch, subs:saved.subs,
  };
  const opponent = {
    club:fixture.opponent, goals:saved.opponent, mean:saved.means[1], lineup:saved.opponentLineup,
    bench:[], roles:[], formation:null, onPitch:saved.opponentLineup.slice(), subs:[],
  };
  return {fixture, minute:saved.minute, events:saved.events, sides:fixture.home ? [controlled, opponent] : [opponent, controlled]};
}

function tick() {
  if (atEnd) return false;
  const shouldContinue = advanceSeason();
  storeSeason();
  return shouldContinue;
}

function advanceSeason() {
  if (nextManagedFixture) {
    kickOffManagedFixture(nextManagedFixture);
    nextManagedFixture = undefined;
    return true;
  }
  if (active) {
    advanceLeagueMatch(active);
    const score = matchScore(active);
    const teams = active.sides.map(side => side.club);
    live.textContent = (active.minute === 90 ? "Full time" : active.minute + "′") + " · " + teams.join(" " + score + " ");
    if (active.minute === 90) {
      const played = active.sides.find(side => side.club === managedClub);
      const opponent = active.sides.find(side => side.club !== managedClub);
      results.set(active.fixture.date, {
        score,
        events:active.events,
        lineup:played.lineup.filter(Boolean),
        formation:played.formation,
        subs:played.subs,
        outcome:played.goals > opponent.goals ? "Win" : played.goals < opponent.goals ? "Loss" : "Draw",
      });
      const finished = active.fixture;
      finishLeagueMatch(active);
      active = null;
      selectFixture(finished);
      renderCalendar();
    } else {
      if (selectedFixture === active.fixture) showFixture(active.fixture);
      else selectFixture(active.fixture);
      renderMatchdays();
    }
    return true;
  }

  if (otherMatches.length) {
    const [, home, away] = otherMatches.shift();
    simulateOtherMatch(home, away);
    return true;
  }
  if (iso(simulationDate) >= lastFixtureDate) {
    atEnd = true;
    returnJanuaryLoans();
    if (seasonYear > 2026) returnWindowLoans("summer");
    budget = budgetPlan.summer;
    showDate();
    step.disabled = true;
    pause();
    return false;
  }
  simulationDate.setUTCDate(simulationDate.getUTCDate() + 1);
  live.textContent = "";
  showDate();
  const date = iso(simulationDate);
  queueMatchday(date);
  if (date === januaryOpening) {
    pause();
    return false;
  }
  return true;
}

function play() {
  if (!running || !tick()) return;
  timer = setTimeout(play, active ? 420 : 145);
}

advance.addEventListener("click", () => {
  if (running) return pause();
  running = true;
  advance.textContent = "Pause";
  play();
});
step.addEventListener("click", () => {
  pause();
  tick();
});
previousMonth.addEventListener("click", () => {
  if (month <= firstSeasonMonth) return;
  month.setUTCMonth(month.getUTCMonth() - 1);
  renderCalendar();
  if (previousMonth.hidden) title.focus();
});
document.querySelector("#next").addEventListener("click", () => {
  month.setUTCMonth(month.getUTCMonth() + 1);
  renderCalendar();
});
function updateTransfers() {
  const window = activeTransferWindow();
  const open = window !== null;
  document.querySelector("#window-link").hidden = !open;
  const readyForRollover = atEnd && seasonYear === 2026;
  const managedClubRelegated = readyForRollover && rankedStandings().slice(-3).some(row => row.club === managedClub);
  for (const button of nextSeasonButtons) button.hidden = !readyForRollover || managedClubRelegated;
  for (const notice of document.querySelectorAll(".relegation-notice")) {
    notice.hidden = !managedClubRelegated;
    notice.textContent = managedClubRelegated
      ? managedClub + " finished in the relegation places. This save ends after the summer window."
      : "";
  }
  document.querySelector("#window-status").textContent = open
    ? (window === "summer" ? "Summer" : "January") + " window open · " + budgetLabel(budget) + " available"
    : "Transfer window closed. January deals are available from 1 January to 1 February.";
  document.querySelector("#negotiation-budget").textContent = "Transfer budget · " + budgetLabel(budget);
  updateOutgoingWindow(window);
}

function sameMatchPlayer(candidate, player) {
  return candidate && (player.id ? candidate.id === player.id : candidate.name === player.name);
}

function renderReport(report) {
  document.querySelector("#report-title").textContent = report?.label ?? "Match report";
  document.querySelector("#report-date").textContent = report
    ? report.date + (report.real ? " · Real result" : " · Simulated")
    : "Select a completed result from the league table.";
  document.querySelector("#report-events").replaceChildren(...(report?.events ?? []).map(event => {
    const item = document.createElement("li");
    item.textContent = event.minute + "′ · " + (event.scorer?.name ?? event.team) + " (" + event.team + ")"
      + (event.assist ? " · Assist: " + event.assist.name : "");
    return item;
  }));
  document.querySelector("#report-lineups").replaceChildren(...(report?.lineups ?? []).map(([club, lineup]) => {
    const table = document.createElement("table");
    const sheet = report.teamSheets?.[club] ?? (club === managedClub ? report.teamSheet : null);
    table.createCaption().textContent = club + (sheet?.formation ? " · " + sheet.formation : " · Starting XI");
    const header = table.insertRow();
    for (const label of ["Player", "Goals", "Assists"]) {
      const th = document.createElement("th");
      th.scope = "col";
      th.textContent = label;
      header.append(th);
    }
    for (const player of [...lineup,...(sheet?.subs ?? []).map(sub => sub.in)]) {
      const change = sheet?.subs.find(sub => sameMatchPlayer(sub.in, player) || sameMatchPlayer(sub.out, player));
      const action = change ? " · " + (sameMatchPlayer(change.in, player) ? "on " : "off ") + change.minute + "′" : "";
      setCells(table.insertRow(), [player.name + action,
        report.events.filter(event => event.team === club && sameMatchPlayer(event.scorer, player)).length,
        report.events.filter(event => event.team === club && sameMatchPlayer(event.assist, player)).length]);
    }
    return table;
  }));
}

function careerSeasonLabel(year) {
  return year + "/" + String(year + 1).slice(-2);
}

function showHistorySeason(view, previousAvailable, showingPrevious) {
  const current = document.querySelector("#" + view + "-current-season");
  const previous = document.querySelector("#" + view + "-previous-season");
  current.parentElement.hidden = !previousAvailable;
  current.textContent = careerSeasonLabel(seasonYear);
  const selected = showingPrevious ? previous : current;
  const unselected = showingPrevious ? current : previous;
  selected.setAttribute("aria-current", "page");
  unselected.removeAttribute("aria-current");
}

function renderLeagueTableView(showingPrevious) {
  showHistorySeason("table", seasonOpening.ratingTable, showingPrevious);
  const archiveYear = showingPrevious ? previousSeasonArchive?.year : null;
  const oldTable = showingPrevious ? seasonOpening.ratingTable.map(([club, played, wins, draws, losses, gf, ga, points]) =>
    ({club, played, wins, draws, losses, gf, ga, points})).sort(compareStanding) : null;
  renderStandings(oldTable ?? rankedStandings());
  const oldMatches = archiveYear ? [...archivedReports.values()] : [];
  document.querySelector("#league-results").replaceChildren(...(showingPrevious
    ? oldMatches.slice(-12).reverse().map(([id, , label]) => matchReportLink(id, label, archiveYear)) : recent));
  simulatedOptions.replaceChildren(...(showingPrevious
    ? oldMatches.map(([id, date, label]) => reportOption(id + "/" + archiveYear, date, label))
    : [...reports].map(([id, report]) => reportOption(id, report.date, report.label))));
  const played = showingPrevious ? archivedRealReports : realReports;
  document.querySelector("#real-report-options").replaceChildren(...[...played].reverse().map(([id, report]) =>
    reportOption(archiveYear ? id + "/" + archiveYear : id, report.date, report.label)));
  document.querySelector("#table-season-note").textContent = !showingPrevious ? "Updates after each simulated result."
    : archiveYear ? "2026/27 final standings"
    : "2026/27 final standings · This save rolled over before match history was recorded.";
  reportPicker.disabled = showingPrevious && !archiveYear;
  reportPicker.value = "";
}

reportPicker.addEventListener("change", () => {
  if (reportPicker.value) location.hash = "#report/" + reportPicker.value;
});

async function route() {
  const hash = location.hash;
  const [candidate, id, playerId] = hash.slice(1).split("/");
  const pages = ["calendar", "table", "report", "team-sheet", "squad", "outgoing", "transfers", "budgets", "shortlist", "player", "negotiate"];
  const selected = candidate === "squad-moves" ? "squad"
    : candidate === "squad-player" ? "player"
    : pages.includes(candidate) ? candidate : "calendar";
  for (const page of pages) {
    document.querySelector("#view-" + page).hidden = page !== selected;
  }
  for (const link of document.querySelectorAll(".nav a")) {
    const current = candidate === "squad-player" ? "squad" : (selected === "negotiate" || selected === "player" || selected === "shortlist" || selected === "budgets") ? "transfers" : selected === "report" ? "table" : selected === "outgoing" ? "squad" : selected;
    if (link.hash === "#" + current) link.setAttribute("aria-current", "page");
    else link.removeAttribute("aria-current");
  }
  const previousTable = selected === "table" && Number(id) === seasonYear - 1 && Boolean(seasonOpening.ratingTable);
  if (selected !== "calendar" && selected !== "table" || previousTable) pause();
  window.scrollTo(0, 0);
  const scoutingStatus = document.querySelector("#scouting-load-status");
  scoutingStatus.hidden = true;
  if (selected === "team-sheet") render();
  if (selected === "table") renderLeagueTableView(previousTable);
  if (selected === "report") {
    const historic = Number(playerId) === previousSeasonArchive?.year;
    document.querySelector("#report-back").href = historic ? "#table/" + playerId : "#table";
    renderReport(historic ? archivedMatchReport(id) : reports.get(id) ?? realReports.get(id));
  }

  const squad = selected === "squad" ? squadView(id) : null;
  if (squad) showSquadView(squad);
  if (squad === "stats") {
    renderSquadStats();
    return;
  }
  if (!["transfers", "shortlist", "player", "squad", "outgoing", "negotiate"].includes(selected)) return;
  if (!scoutingReady) {
    scoutingStatus.textContent = "Loading player data…";
    scoutingStatus.hidden = false;
    try {
      await loadScoutingData();
    } catch {
      if (location.hash === hash) scoutingStatus.textContent = "Player data could not load. Open another tab in the simulator and come back to try again.";
      return;
    }
    if (location.hash !== hash) return;
    scoutingStatus.hidden = true;
  }
  if (selected === "transfers") renderMarket();
  if (squad === "roster") renderSquad();
  if (squad === "financial") {
    renderSquadFinancial();
    if (marketValueState === "idle" || marketValueState === "loading") {
      await loadMarketValues();
      if (location.hash !== hash) return;
      renderSquadFinancial();
    }
  }
  if (selected === "outgoing") renderOutgoing(id, playerId);
  renderMarketProfile();
  routeNegotiation();
}
for (const [id, view] of [["#matchday-view","matchdays"],["#grid-view","grid"]]) {
  document.querySelector(id).addEventListener("click", () => {
    scheduleView = view;
    document.querySelector("#matchdays").hidden = scheduleView !== "matchdays";
    calendar.hidden = scheduleView !== "grid";
    document.querySelector("#matchday-view").setAttribute("aria-pressed", String(scheduleView === "matchdays"));
    document.querySelector("#grid-view").setAttribute("aria-pressed", String(scheduleView === "grid"));
  });
}
window.addEventListener("hashchange", route);
function generateNextFixtures(clubs, start) {
  const rotation = clubs.slice();
  for (let index = rotation.length - 1; index > 0; index--) {
    const other = Math.floor(Math.random() * (index + 1));
    [rotation[index], rotation[other]] = [rotation[other], rotation[index]];
  }
  const firstLeg = [];
  const rounds = rotation.length - 1;
  for (let round = 0; round < rounds; round++) {
    firstLeg.push(Array.from({length:rotation.length / 2}, (_, index) => {
      const pair = [rotation[index], rotation[rotation.length - 1 - index]];
      return (index === 0 ? round % 2 : index % 2) ? pair.reverse() : pair;
    }));
    rotation.splice(1, 0, rotation.pop());
  }
  return [...firstLeg, ...firstLeg.map(round => round.map(([home, away]) => [away, home]))]
    .flatMap((round, index) => {
      const day = new Date(start);
      day.setUTCDate(day.getUTCDate() + 7 * (index + Number(index >= 4) + Number(index >= 28)));
      return round.map(([home, away]) => [iso(day), home, away]);
    });
}

let preparingSeasonRollover = false;
function showRolloverStatus(message) {
  for (const status of document.querySelectorAll("[data-rollover-status]")) {
    status.textContent = message;
    status.hidden = !message;
  }
}

async function finishSummerWindow() {
  if (!atEnd || seasonYear !== 2026 || preparingSeasonRollover) return;
  const ranked = rankedStandings();
  const relegated = ranked.slice(-3).map(({club}) => club);
  if (relegated.includes(managedClub)) return;
  preparingSeasonRollover = true;
  showRolloverStatus("Checking contracts for next season…");
  try {
    await loadScoutingData();
    await loadMarketValues();
  } catch {
    showRolloverStatus("Contract data couldn’t load. Try closing the window again.");
    return;
  } finally {
    preparingSeasonRollover = false;
  }
  const startDate = nextSeasonKickoff;
  const releases = expiringManagedPlayers(startDate);
  const roster = managedPlayers().filter(player => !releases.includes(player));
  if (roster.length < 11 || !roster.some(player => player.position === "GK")) {
    showRolloverStatus("You need eleven players and a goalkeeper after expiring contracts. Renew or sign players before closing the window.");
    return;
  }
  showRolloverStatus("");
  const warning = releases.length ? "\n\nLeaving when their contracts expire: " + releases.map(player => player.name).join(", ") + "." : "";
  if (!window.confirm("Close the summer 2027 window and start 2027/28?" + warning)) return;
  const promoted = fixedPromotions;
  const clubs = [...ranked.slice(0, -3).map(({club}) => club), ...promoted];
  const ratingTable = ranked.map(({club, played, wins, draws, losses, gf, ga, points}) =>
    [club, played, wins, draws, losses, gf, ga, points]);
  const table = clubs.map(club => [club, 0, 0, 0, 0, 0, 0, 0]);
  const fixtures = generateNextFixtures(clubs, startDate + "T00:00:00Z");
  const followOnBudgets = calculateFollowOnBudgets(ratingTable, true, promoted, relegated);
  const plan = budgetPlan.mode === "custom" ? budgetPlan : realisticPlan(new Map(followOnBudgets));
  const lineupReferences = rolloverLineupReferences(clubs);
  const opening = {...seasonOpening, lineupReferences, year:2027, startDate, fixtures, table, ratingTable, followOnBudgets, promoted, relegated, realResults:[], behind:false, rescheduledFixtures:[]};
  const clock = {date:startDate, atEnd:false, otherMatches:fixtures.filter(fixture =>
    fixture[0] === startDate && !isManagedFixture(fixture)), nextUnitedFixture:startDate};
  const league = {standings:table.map(([club]) => [club, {club, played:0, wins:0, draws:0, losses:0, gf:0, ga:0, points:0}]),
    results:[], reports:[]};
  const rosters = {...leagueRosters, ...promotionRosters};
  const players = snapshot.players.map(player => releases.includes(player) ? {...player, currentClubId:freeAgentClub.id} : player);
  const careerClubsAfterExpiry = releases.length && !snapshot.clubs.some(club => club.id === freeAgentClub.id)
    ? [...snapshot.clubs, freeAgentClub] : snapshot.clubs;
  const archive = archiveCompletedSeason();
  if (!storeSeason({opening, clock, league, rosters, players, clubs:careerClubsAfterExpiry, budget:plan.january, plan, archive})) {
    showRolloverStatus(seasonSaveError.textContent);
    return;
  }
  location.hash = "#calendar";
  location.reload();
}
for (const button of nextSeasonButtons) button.addEventListener("click", finishSummerWindow);

function initializeSeason() {
  mountClubBranding();
  document.querySelector("#season-label").textContent = "Premier League · " + seasonYear + "/" + String(seasonYear + 1).slice(-2);
  document.querySelector("#previous-season-summary").hidden = !seasonOpening.ratingTable;
  if (seasonOpening.ratingTable) {
    const previous = seasonOpening.ratingTable.find(([club]) => club === managedClub);
    document.querySelector("#previous-season-summary").textContent =
      "2026/27 final record · " + previous[2] + " wins, " + previous[3] + " draws, " + previous[4] + " losses · " + previous[7] + " pts";
  }
  const startingRank = renderStandings();
  const finals = seasonRealResults.length + " real results loaded";
  const rescheduled = seasonOpening.rescheduledFixtures?.length ?? 0;
  document.querySelector("#start-snapshot").textContent = seasonYear > 2026
    ? "Generated 2027/28 fixtures" + (seasonOpening.promoted ? " · Promoted " + seasonOpening.promoted.join(", ") : "")
    : seasonOpening.behind
    ? "Latest available start · " + finals + ". An earlier fixture still has no confirmed result."
    : "Live start · " + finals + (latestResultDate
      ? " through " + format({day:"numeric", month:"short"}).format(new Date(latestResultDate))
      : "") + (rescheduled ? " · " + rescheduled + (rescheduled === 1 ? " unresolved fixture moved" : " unresolved fixtures moved") + " in this save" : "");
  const rank = managedClub + " #" + startingRank + ", " + standings.get(managedClub).points + " pts";
  document.querySelector("#league-ticker").textContent =
    ([...reports.values()].at(-1)?.label ?? "Starting table") + " · " + rank;
  if (restoredSeason) {
    restoreSeasonTransfers(restoredSeason);
    const {clock} = restoredSeason;
    otherMatches = clock.otherMatches;
    nextManagedFixture = remainingManagedFixtures.find(fixture => fixture.date === clock.nextUnitedFixture);
    if (clock.active) {
      const fixture = remainingManagedFixtures.find(match => match.date === clock.active.fixture.date);
      if (fixture) active = restoreActiveMatch(clock.active, fixture);
    }
    live.textContent = clock.matchStatus ?? "";
    for (const [id, report] of reports) addReportToView(id, report);
    document.querySelector("#league-results").replaceChildren(...recent);
    renderOutgoingLog();
    renderIncomingLog();
    seasonSaveStatus.textContent = "Resumed from " + seasonDateLabel();
  } else {
    initializeManagedSquad();
    queueMatchday(iso(simulationDate));
  }
  initializeBudgets();
  if (atEnd) {
    if (!restoredSeason) budget = budgetPlan.summer;
    step.disabled = true;
    pause();
  }
  showDate();
  const currentFixture = active?.fixture ?? fixtures.find(fixture => fixture.date === iso(simulationDate) && results.has(fixture.date));
  if (currentFixture) selectFixture(currentFixture);
  route();
}
