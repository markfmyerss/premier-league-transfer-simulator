const fixtures = [
  ["2026-12-02", "Newcastle United", false], ["2026-12-05", "Coventry City", true],
  ["2026-12-13", "Crystal Palace", false], ["2026-12-20", "Arsenal", false],
  ["2026-12-27", "Nottingham Forest", true], ["2026-12-30", "Sunderland", true],
  ["2027-01-02", "Brighton & Hove Albion", false], ["2027-01-07", "Newcastle United", true],
  ["2027-01-16", "Aston Villa", false], ["2027-01-24", "Liverpool", true],
  ["2027-02-01", "Brentford", false], ["2027-02-06", "Chelsea", true],
  ["2027-02-10", "Brighton & Hove Albion", true], ["2027-02-20", "Nottingham Forest", false],
  ["2027-02-27", "Arsenal", true], ["2027-03-03", "Sunderland", false],
  ["2027-03-13", "Everton", true], ["2027-03-20", "Manchester City", false],
  ["2027-04-10", "Hull City", true], ["2027-04-17", "Ipswich Town", false],
  ["2027-04-24", "Crystal Palace", true], ["2027-05-01", "Coventry City", false],
  ["2027-05-08", "AFC Bournemouth", false], ["2027-05-15", "Leeds United", true],
  ["2027-05-23", "Tottenham Hotspur", false], ["2027-05-30", "Fulham", true],
].map(([date, opponent, home]) => ({date, opponent, home}));

const calendar = document.querySelector("#calendar");
const title = document.querySelector("#month");
const live = document.querySelector("#match");
const step = document.querySelector("#step");
const iso = date => date.toISOString().slice(0, 10);
const format = options => new Intl.DateTimeFormat("en-GB", {...options, timeZone:"UTC"});
const simulationDate = new Date("2026-11-30T00:00:00Z");
const results = new Map();
let month = new Date("2026-11-01T00:00:00Z");
let running = false;
let timer;
let active;
let atEnd = false;
let selectedFixture;
let scheduleView = "matchdays";
const clubCodes = {
  "Newcastle United":"NEW", "Coventry City":"COV", "Crystal Palace":"CRY",
  Arsenal:"ARS", "Nottingham Forest":"NFO", Sunderland:"SUN",
  "Brighton & Hove Albion":"BHA", "Aston Villa":"AVL", Liverpool:"LIV",
  Brentford:"BRE", Chelsea:"CHE", Everton:"EVE", "Manchester City":"MCI",
  "Hull City":"HUL", "Ipswich Town":"IPS", "AFC Bournemouth":"BOU",
  "Leeds United":"LEE", "Tottenham Hotspur":"TOT",
};

function showFixture(fixture) {
  const result = results.get(fixture.date);
  const teams = fixture.home ? ["Manchester United", fixture.opponent] : [fixture.opponent, "Manchester United"];
  document.querySelector("#fixture-title").textContent = teams.join(result ? " " + result.score + " " : " v ");
  const date = format({day:"numeric", month:"long", year:"numeric"}).format(new Date(fixture.date));
  const status = result ? "Full time · United " + result.outcome.toLowerCase()
    : active?.fixture === fixture ? "In progress" : "Scheduled";
  document.querySelector("#fixture-note").textContent = date + " · " + status;
}

function selectFixture(fixture) {
  selectedFixture = fixture;
  showFixture(fixture);
  for (const button of document.querySelectorAll("[data-fixture]")) {
    button.setAttribute("aria-pressed", String(button.dataset.fixture === fixture.date));
  }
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
    button.dataset.fixture = fixture.date;
    button.setAttribute("aria-pressed", String(selectedFixture === fixture));
    const label = document.createElement("small");
    label.textContent = date + (fixture.home ? " · Home" : " · Away") + (liveMatch ? " · Live" : "");
    const opponent = document.createElement("strong");
    opponent.textContent = fixture.opponent;
    const score = document.createElement("span");
    if (result || liveMatch) {
      score.className = "result";
      score.textContent = result ? result.score + " · " + result.outcome
        : (fixture.home ? active.united + "–" + active.opponent : active.opponent + "–" + active.united)
          + " · " + active.minute + "′";
    } else {
      score.textContent = "Scheduled";
    }
    if (result) button.dataset.result = result.outcome;
    button.append(label, opponent, score);
    button.addEventListener("click", () => selectFixture(fixture));
    return button;
  });
  if (cards.length === 0) {
    const empty = document.createElement("p");
    empty.textContent = "No remaining United fixtures this month.";
    cards.push(empty);
  }
  container.replaceChildren(...cards);
}

function renderCalendar() {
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
      const match = document.createElement("strong");
      const result = results.get(key);
      const selected = selectedFixture === fixture;
      day.type = "button";
      day.setAttribute("aria-pressed", String(selected));
      day.setAttribute("aria-label", (fixture.home ? "Home against " : "Away at ") + fixture.opponent
        + ", " + key + (result ? ", full time " + result.score + ", " + result.outcome : ""));
      day.dataset.fixture = fixture.date;
      day.addEventListener("click", () => selectFixture(fixture));
      match.textContent = clubCodes[fixture.opponent] + (fixture.home ? " H" : " A");
      day.append(match);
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
  state.textContent = format({day:"numeric",month:"long",year:"numeric"}).format(simulationDate)
    + " · £" + budget + "m transfer budget";
  renderCalendar();
  updateTransfers();
}

function pause() {
  clearTimeout(timer);
  running = false;
  advance.textContent = atEnd ? "Season complete" : "Play simulation";
  advance.disabled = atEnd;
}

function tick() {
  if (active) {
    active.minute = Math.min(90, active.minute + 15);
    const chance = active.fixture.home ? 0.25 : 0.20;
    if (Math.random() < chance + (signed ? 0.03 : 0)) active.united++;
    if (Math.random() < 0.22) active.opponent++;
    const score = active.fixture.home
      ? "United " + active.united + "–" + active.opponent + " " + active.fixture.opponent
      : active.fixture.opponent + " " + active.opponent + "–" + active.united + " United";
    live.textContent = (active.minute === 90 ? "Full time" : active.minute + "′") + " · " + score;
    if (active.minute === 90) {
      results.set(active.fixture.date, {
        score: active.fixture.home ? active.united + "–" + active.opponent : active.opponent + "–" + active.united,
        outcome: active.united > active.opponent ? "Win" : active.united < active.opponent ? "Loss" : "Draw",
      });
      const finished = active.fixture;
      active = null;
      if (!selectedFixture || selectedFixture === finished) showFixture(finished);
      renderCalendar();
    } else {
      renderMatchdays();
    }
    return true;
  }

  if (iso(simulationDate) === "2027-05-30") {
    atEnd = true;
    step.disabled = true;
    pause();
    return false;
  }
  simulationDate.setUTCDate(simulationDate.getUTCDate() + 1);
  showDate();
  const date = iso(simulationDate);
  if (date === "2027-01-01") {
    pause();
    return false;
  }
  const fixture = fixtures.find(match => match.date === date);
  if (fixture) {
    active = {fixture, minute:0, united:0, opponent:0};
    renderMatchdays();
    live.textContent = "Kick-off · " + (fixture.home ? "United v " + fixture.opponent : fixture.opponent + " v United");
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
for (const [selector, delta] of [["#previous", -1], ["#next", 1]]) {
  document.querySelector(selector).addEventListener("click", () => {
    month.setUTCMonth(month.getUTCMonth() + delta);
    renderCalendar();
  });
}
function updateTransfers() {
  const today = iso(simulationDate);
  const open = today >= "2027-01-01" && today <= "2027-02-01";
  document.querySelector("#window-link").hidden = !open;
  document.querySelector("#target").hidden = !open || signed;
  document.querySelector("#window-status").textContent = open
    ? (signed ? "Alex Mercer has joined United." : "January window open · £" + budget + "m available")
    : "Transfer window closed. January deals are available from 1 January to 1 February.";
  document.querySelector("#negotiation-budget").textContent = "Transfer budget · £" + budget + "m";
  offer.hidden = !open || signed;
  if (!open) outcome.textContent = "Negotiations open during the January window.";
  else if (!signed && outcome.textContent === "Negotiations open during the January window.") outcome.textContent = "";
}

function route() {
  const candidate = location.hash.slice(1);
  const pages = ["calendar", "squad", "transfers", "negotiate"];
  const selected = pages.includes(candidate) ? candidate : "calendar";
  for (const page of pages) {
    document.querySelector("#view-" + page).hidden = page !== selected;
  }
  for (const link of document.querySelectorAll(".nav a")) {
    const current = selected === "negotiate" ? "transfers" : selected;
    if (link.hash === "#" + current) link.setAttribute("aria-current", "page");
    else link.removeAttribute("aria-current");
  }
  if (selected !== "calendar") pause();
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
showDate();
route();
