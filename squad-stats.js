let squadStatsRequest;
const statsSquadSort = {column:"goals", direction:-1};
bindSquadSort("#squad-stats", statsSquadSort, renderSquadStats);
const statsNameAliases = {
  olivermcburnie:"olimcburnie",
  charalamboskostoulas:"charalamposkostoulas",
  andyrobertson:"andrewrobertson",
};

function statsNameKey(name) {
  const key = valuationKey(name);
  return statsNameAliases[key] ?? key;
}

function loadRealPlayerStats() {
  return squadStatsRequest ??= fetch("player-stats-data.json", {cache:"no-cache", signal:AbortSignal.timeout(12000)})
    .then(response => {
      if (!response.ok) throw new Error("Real player stats unavailable.");
      return response.json();
    }).then(data => data.matches).catch(error => {
      squadStatsRequest = null;
      throw error;
    });
}

function statsIdentity(club, name) {
  const key = valuationClub(club) + ":" + valuationKey(name);
  const alias = valuationAliases[key];
  if (key === "arsenal:gabrielmagalhaes") return "arsenal:gabriel";
  return valuationClub(club) + ":" + statsNameKey(alias ?? name);
}

function realStatsForSave(data, realFixtures = seasonRealResults) {
  const totals = new Map();
  const identities = new Map();
  const leagueNames = new Map();
  let covered = 0;
  const credit = (team, [id, name], field) => {
    const key = statsIdentity(team, name);
    if (!identities.has(key)) identities.set(key, new Set());
    identities.get(key).add(id);
    const nameKey = statsNameKey(name);
    if (!leagueNames.has(nameKey)) leagueNames.set(nameKey, new Set());
    leagueNames.get(nameKey).add(id);
    if (!totals.has(id)) totals.set(id, [0, 0]);
    totals.get(id)[field]++;
  };
  for (const fixture of realFixtures) {
    const events = data?.[JSON.stringify(fixture)];
    if (!events) continue;
    covered++;
    for (const [team, scorer, assist] of events) {
      credit(team, scorer, 0);
      if (assist) credit(team, assist, 1);
    }
  }
  return {totals, identities, leagueNames, covered};
}

function statsForSquad(real, archive = null) {
  const squad = archive?.squad ?? managedPlayers();
  const byId = new Map(squad.map(player => [player.id, player]));
  const byIdentity = new Map();
  const rows = new Map(squad.map(player => [player.id, {player, real:[0, 0], sim:[0, 0]}]));
  for (const player of squad) {
    const signing = negotiatedSignings.get(player.id.replace(/^market-signing-/, ""));
    const keys = new Set([statsIdentity(managedClub, player.name)]);
    if (signing) keys.add(statsIdentity(signing.player.club, signing.player.name));
    for (const deal of outgoingDeals) {
      if (deal.player.id === player.id && (!archive || (deal.year ?? 2026) <= archive.year)) keys.add(statsIdentity(deal.club, player.name));
    }
    const realIds = new Set();
    for (const key of keys) {
      byIdentity.set(key, player);
      const ids = real.identities.get(key);
      if (ids?.size === 1) realIds.add(ids.values().next().value);
    }
    // A player may have contributed in the Premier League before a real-world club move.
    const leagueIds = real.leagueNames.get(statsNameKey(player.name));
    if (!realIds.size && leagueIds?.size === 1) realIds.add(leagueIds.values().next().value);
    if (realIds.size === 1) rows.get(player.id).real = real.totals.get(realIds.values().next().value);
  }

  const matches = archive ? archive.matches.map(match => ({events:archivedMatchEvents(match)})) : reports.values();
  for (const {events = []} of matches) {
    for (const {team, scorer, assist} of events) {
      addSimStat(team, scorer, 0);
      addSimStat(team, assist, 1);
    }
  }
  function addSimStat(team, eventPlayer, field) {
    if (!eventPlayer) return;
    const player = byId.get(eventPlayer.id) ?? byIdentity.get(statsIdentity(team, eventPlayer.name));
    if (player) rows.get(player.id).sim[field]++;
  }
  return [...rows.values()].map(row => ({
    ...row, goals:row.real[0] + row.sim[0], assists:row.real[1] + row.sim[1],
  })).sort((a, b) => compareSquadValues(a, b, statsSquadSort));
}

async function renderSquadStats() {
  const status = document.querySelector("#squad-stats-status");
  const body = document.querySelector("#squad-stats-rows");
  const hash = location.hash;
  const archive = previousSeasonArchive && Number(hash.split("/")[2]) === previousSeasonArchive.year
    ? previousSeasonArchive : null;
  const realFixtures = archive?.realResults ?? seasonRealResults;
  const count = realFixtures.length;
  showHistorySeason("stats", previousSeasonArchive, Boolean(archive));
  if (archive) document.querySelector("#squad-player-count").textContent = archive.squad.length + " players";
  let data;
  if (count) {
    if (!squadStatsRequest) status.textContent = "Loading season totals…";
    try {
      data = await loadRealPlayerStats();
    } catch {
      // The saved match reports can still supply the simulated portion.
    }
    if (location.hash !== hash) return;
  }

  const real = realStatsForSave(data, realFixtures);
  const season = careerSeasonLabel(archive?.year ?? seasonYear);
  const summary = season + " Premier League";
  status.textContent = !count || real.covered === count ? summary
    : summary + " · Starting player records are incomplete. Some totals may be low.";

  body.replaceChildren(...statsForSquad(real, archive).map(({player, goals, assists}) => {
    const row = document.createElement("tr");
    const name = document.createElement("th");
    name.scope = "row";
    if (archive) name.textContent = player.name;
    else name.append(squadPlayerLink(player, "stats"));
    row.append(name);
    setCells(row, [goals, assists]);
    row.cells[1].className = row.cells[2].className = "squad-stat-total";
    return row;
  }));
}
