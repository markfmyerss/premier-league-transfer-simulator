const united = "Manchester United";
const londonToday = new Intl.DateTimeFormat("en-CA", {
  timeZone:"Europe/London", year:"numeric", month:"2-digit", day:"2-digit",
}).format(new Date());
const earliestRemainingDate = leagueFixtures[0]?.[0];
const behind = earliestRemainingDate && earliestRemainingDate < londonToday;
const seasonOpening = restoredSeason?.opening ?? {
  table: startingTable, fixtures: leagueFixtures, realResults: realLeagueResults,
  startDate: behind ? earliestRemainingDate : londonToday, behind: Boolean(behind),
};
const {table: seasonTable, fixtures: seasonFixtures, realResults: seasonRealResults} = seasonOpening;
const isUnitedFixture = ([, home, away]) => home === united || away === united;
const unitedFixture = ([date, home, away]) => ({date, opponent:home === united ? away : home, home:home === united});
const remainingUnitedFixtures = seasonFixtures.filter(isUnitedFixture).map(unitedFixture);
const playedUnitedFixtures = seasonRealResults.filter(isUnitedFixture);
const fixtures = [...playedUnitedFixtures.map(unitedFixture), ...remainingUnitedFixtures];
const standings = new Map(restoredSeason?.league.standings ?? seasonTable.map(([club, played, wins, draws, losses, gf, ga, points]) =>
  [club, {club, played, wins, draws, losses, gf, ga, points}]));
const recent = [];
const reports = new Map(restoredSeason?.league.reports);
const reportPicker = document.querySelector("#report-picker");
const simulatedOptions = document.querySelector("#simulated-report-options");
const realReports = new Map(seasonRealResults.map(([date, home, away, homeGoals, awayGoals]) => [
  "real-" + clubBranding[home][0] + "-" + clubBranding[away][0], {date, label:home + " " + homeGoals + "–" + awayGoals + " " + away, real:true},
]));
let otherMatches = [];

function setCells(row, values) {
  for (const value of values) row.insertCell().textContent = value;
}

function renderStandings() {
  const sorted = [...standings.values()].sort((a,b) =>
    b.points - a.points || (b.gf - b.ga) - (a.gf - a.ga) || b.gf - a.gf || a.club.localeCompare(b.club));
  document.querySelector("#standings").replaceChildren(...sorted.map((club, index) => {
    const row = document.createElement("tr");
    if (club.club === united) row.className = "united";
    setCells(row, [index + 1]);
    row.insertCell().append(labeledClub(club.club));
    setCells(row, [club.played,club.wins,club.draws,club.losses,club.gf,club.ga,club.gf - club.ga,club.points]);
    return row;
  }));
  return sorted.findIndex(club => club.club === united) + 1;
}

function reportOption(id, date, label) {
  const option = document.createElement("option");
  option.value = id;
  option.textContent = date + " · " + label;
  return option;
}

function finishLeagueMatch(home, away, homeGoals, awayGoals, events, lineups, teamSheet = null) {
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
  document.querySelector("#league-ticker").textContent = label + " · United #" + rank + ", " + standings.get(united).points + " pts";
  const id = String(reports.size + 1);
  const report = {label,date:iso(simulationDate),events,lineups,teamSheet};
  reports.set(id, report);
  addReportToView(id, report);
  document.querySelector("#league-results").replaceChildren(...recent);
}

function addReportToView(id, {date, label}) {
  const item = document.createElement("li");
  const link = document.createElement("a");
  link.href = "#report/" + id;
  link.textContent = label;
  item.append(link);
  simulatedOptions.append(reportOption(id, date, label));
  recent.unshift(item);
  if (recent.length > 12) recent.pop();
}

const leagueGoalMean = seasonTable.reduce((sum, row) => sum + row[5], 0)
  / (seasonTable.reduce((sum, row) => sum + row[1], 0) || 1) || 1.4;
const ratings = new Map(seasonTable.map(([club, played, , , , gf, ga]) => [
  club, { attack:(gf + 8 * leagueGoalMean) / (played + 8),
    defence:(ga + 8 * leagueGoalMean) / (played + 8) },
]));

function expectedGoals(home, away) {
  const homeRating = ratings.get(home);
  const awayRating = ratings.get(away);
  return [
    1.12 * homeRating.attack * awayRating.defence / leagueGoalMean,
    0.88 * awayRating.attack * homeRating.defence / leagueGoalMean,
  ];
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

function simulateOtherMatch(home, away) {
  const [homeGoals, awayGoals] = expectedGoals(home, away).map(sampleGoals);
  const lineups = [[home, chooseLineup(home)], [away, chooseLineup(away)]];
  const events = lineups.flatMap(([team, lineup], index) =>
    Array.from({length:index === 0 ? homeGoals : awayGoals}, () => goalEvent(team, lineup, 1 + Math.floor(Math.random() * 90))));
  events.sort((a,b) => a.minute - b.minute);
  finishLeagueMatch(home, away, homeGoals, awayGoals, events, lineups);
}

const scoringWeights = {GK:0, DEF:1, MID:3, FWD:7};
const assistWeights = {GK:0, DEF:2, MID:6, FWD:4};
function pickPlayer(players, weights) {
  const total = players.reduce((sum, player) => sum + weights[player.position], 0);
  let pick = Math.random() * total;
  return players.find(player => (pick -= weights[player.position]) < 0);
}

function goalEvent(team, lineup, minute) {
  const scorer = pickPlayer(lineup, scoringWeights);
  const assist = scorer && Math.random() < 0.75
    ? pickPlayer(lineup.filter(player => player !== scorer), assistWeights) : null;
  return {team, scorer, assist, minute};
}

function chooseLineup(team) {
  const squad = leagueRosters[team];
  const lineup = [["GK",1],["DEF",4],["MID",3],["FWD",3]].flatMap(([position, count]) => {
    const candidates = squad.filter(player => player.position === position);
    for (let index = candidates.length - 1; index > 0; index--) {
      const other = Math.floor(Math.random() * (index + 1));
      [candidates[index], candidates[other]] = [candidates[other], candidates[index]];
    }
    return candidates.slice(0,count);
  });
  return [...lineup, ...squad.filter(player => player.position !== "GK" && !lineup.includes(player))].slice(0,11);
}

const calendar = document.querySelector("#calendar");
const title = document.querySelector("#month");
const previousMonth = document.querySelector("#previous");
const firstSeasonMonth = new Date("2026-08-01T00:00:00Z");
const live = document.querySelector("#match");
const step = document.querySelector("#step");
const iso = date => date.toISOString().slice(0, 10);
const format = options => new Intl.DateTimeFormat("en-GB", {...options, timeZone:"UTC"});
const latestResultDate = seasonRealResults.at(-1)?.[0];
const lastFixtureDate = [seasonFixtures.at(-1)?.[0], latestResultDate].filter(Boolean).sort().at(-1);
const simulationDate = new Date((restoredSeason?.clock.date ?? seasonOpening.startDate) + "T00:00:00Z");
const results = new Map(restoredSeason?.league.results ?? playedUnitedFixtures.map(([date, home, , homeGoals, awayGoals]) => {
  const margin = (homeGoals - awayGoals) * (home === united ? 1 : -1);
  return [date, {score:homeGoals + "–" + awayGoals, outcome:margin > 0 ? "Win" : margin < 0 ? "Loss" : "Draw", real:true}];
}));
let nextUnitedFixture;
let month;
let running = false;
let timer;
let active;
let atEnd = restoredSeason?.clock.atEnd ?? seasonFixtures.length === 0;
let selectedFixture;
let scheduleView = "matchdays";


function showFixture(fixture) {
  const result = results.get(fixture.date);
  const teams = fixture.home ? ["Manchester United", fixture.opponent] : [fixture.opponent, "Manchester United"];
  document.querySelector("#fixture-title").textContent = teams.join(result ? " " + result.score + " " : " v ");
  const marks = document.querySelector("#fixture-clubs");
  marks.replaceChildren(...teams.map(club => clubCrest(club)));
  marks.hidden = false;
  const date = format({day:"numeric", month:"long", year:"numeric"}).format(new Date(fixture.date));
  const status = result ? (result.real ? "Real result" : "Full time") + " · United " + result.outcome.toLowerCase()
    : active?.fixture === fixture ? "In progress" : "Scheduled";
  document.querySelector("#fixture-note").textContent = date + " · " + status;
  const report = result ?? (active?.fixture === fixture ? active : null);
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
  for (const label of ["United · " + result.formation, "Goals", "Assists"]) {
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
      score.textContent = result ? result.score
        : fixture.home ? active.united + "–" + active.opponent : active.opponent + "–" + active.united;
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
    empty.textContent = "No United fixtures this month.";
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
    } else if (key === "2027-01-01") {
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
  otherMatches = seasonFixtures.filter(match => match[0] === date && !isUnitedFixture(match));
  nextUnitedFixture = remainingUnitedFixtures.find(fixture => fixture.date === date);
}

function kickOffUnited(fixture) {
  const [home, away] = fixture.home ? [united, fixture.opponent] : [fixture.opponent, united];
  const rates = expectedGoals(home, away);
  const plan = unitedMatchPlan();
  const [unitedRate, opponentRate] = fixture.home ? rates : rates.slice().reverse();
  active = {fixture, minute:0, united:0, opponent:0, events:[], lineup:plan.lineup,
    formation:plan.formation, roles:plan.roles, bench:plan.bench, subs:[], onPitch:plan.lineup.slice(),
    opponentLineup:chooseLineup(fixture.opponent), means:[unitedRate * plan.attack, opponentRate * plan.defence]};
  renderMatchdays();
  live.textContent = "Kick-off · " + (fixture.home ? "United v " + fixture.opponent : fixture.opponent + " v United");
}

function tick() {
  if (atEnd) return false;
  const shouldContinue = advanceSeason();
  storeSeason();
  return shouldContinue;
}

function advanceSeason() {
  if (nextUnitedFixture) {
    kickOffUnited(nextUnitedFixture);
    nextUnitedFixture = undefined;
    return true;
  }
  if (active) {
    active.minute = Math.min(90, active.minute + 15);
    const [unitedMean, opponentMean] = active.means;
    const unitedGoals = sampleGoals(unitedMean / 6);
    const opponentGoals = sampleGoals(opponentMean / 6);
    active.united += unitedGoals;
    active.opponent += opponentGoals;
    for (let i = 0; i < unitedGoals; i++) {
      active.events.push(goalEvent(united, active.onPitch, active.minute - Math.floor(Math.random() * 15)));
    }
    for (let i = 0; i < opponentGoals; i++) {
      active.events.push(goalEvent(active.fixture.opponent, active.opponentLineup, active.minute - Math.floor(Math.random() * 15)));
    }
    if (active.minute === 60) makeUnitedSubstitutions(active);
    active.events.sort((a,b) => a.minute - b.minute);
    const score = active.fixture.home
      ? "United " + active.united + "–" + active.opponent + " " + active.fixture.opponent
      : active.fixture.opponent + " " + active.opponent + "–" + active.united + " United";
    live.textContent = (active.minute === 90 ? "Full time" : active.minute + "′") + " · " + score;
    if (active.minute === 90) {
      results.set(active.fixture.date, {
        score: active.fixture.home ? active.united + "–" + active.opponent : active.opponent + "–" + active.united,
        events: active.events,
        lineup: active.lineup,
        formation: active.formation,
        subs: active.subs,
        outcome: active.united > active.opponent ? "Win" : active.united < active.opponent ? "Loss" : "Draw",
      });
      const finished = active.fixture;
      finishLeagueMatch(finished.home ? united : finished.opponent, finished.home ? finished.opponent : united,
        finished.home ? active.united : active.opponent, finished.home ? active.opponent : active.united,
        active.events, finished.home ? [[united,active.lineup],[finished.opponent,active.opponentLineup]]
          : [[finished.opponent,active.opponentLineup],[united,active.lineup]],
        {formation:active.formation,subs:active.subs});
      active = null;
      if (!selectedFixture || selectedFixture === finished) showFixture(finished);
      renderCalendar();
    } else {
      if (!selectedFixture || selectedFixture === active.fixture) showFixture(active.fixture);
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
  if (date === "2027-01-01") {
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
    const sheet = club === united ? report.teamSheet : null;
    table.createCaption().textContent = club + (sheet ? " · " + sheet.formation : " · Starting XI");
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

reportPicker.addEventListener("change", () => {
  if (reportPicker.value) location.hash = "#report/" + reportPicker.value;
});

function route() {
  const [candidate, id, playerId] = location.hash.slice(1).split("/");
  const pages = ["calendar", "table", "report", "squad", "outgoing", "transfers", "budgets", "shortlist", "player", "negotiate"];
  const selected = pages.includes(candidate) ? candidate : "calendar";
  for (const page of pages) {
    document.querySelector("#view-" + page).hidden = page !== selected;
  }
  for (const link of document.querySelectorAll(".nav a")) {
    const current = (selected === "negotiate" || selected === "player" || selected === "shortlist" || selected === "budgets") ? "transfers" : selected === "report" ? "table" : selected === "outgoing" ? "squad" : selected;
    if (link.hash === "#" + current) link.setAttribute("aria-current", "page");
    else link.removeAttribute("aria-current");
  }
  if (selected !== "calendar" && selected !== "table") pause();
  if (selected === "squad") render();
  if (selected === "report") renderReport(reports.get(id) ?? realReports.get(id));
  if (selected === "outgoing") renderOutgoing(id, playerId);
  window.scrollTo(0, 0);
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
function initializeSeason() {
  mountClubBranding();
  document.querySelector("#real-report-options").replaceChildren(
    ...[...realReports].reverse().map(([id, report]) => reportOption(id, report.date, report.label))
  );
  const startingRank = renderStandings();
  const finals = seasonRealResults.length + " real results loaded";
  document.querySelector("#start-snapshot").textContent = seasonOpening.behind
    ? "Latest available start · " + finals + ". An earlier fixture still has no confirmed result."
    : "Live start · " + finals + (latestResultDate
      ? " through " + format({day:"numeric", month:"short"}).format(new Date(latestResultDate))
      : "");
  const rank = "United #" + startingRank + ", " + standings.get(united).points + " pts";
  document.querySelector("#league-ticker").textContent =
    ([...reports.values()].at(-1)?.label ?? "Starting table") + " · " + rank;
  if (restoredSeason) {
    restoreSeasonTransfers(restoredSeason);
    const {clock} = restoredSeason;
    otherMatches = clock.otherMatches;
    nextUnitedFixture = remainingUnitedFixtures.find(fixture => fixture.date === clock.nextUnitedFixture);
    if (clock.active) {
      const fixture = remainingUnitedFixtures.find(match => match.date === clock.active.fixture.date);
      if (fixture) active = {...clock.active, fixture};
    }
    live.textContent = clock.matchStatus ?? "";
    for (const [id, report] of reports) addReportToView(id, report);
    document.querySelector("#league-results").replaceChildren(...recent);
    renderOutgoingLog();
    renderIncomingLog();
    seasonSaveStatus.textContent = "Resumed from " + seasonDateLabel();
  } else {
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
  if (currentFixture) showFixture(currentFixture);
  route();
}
