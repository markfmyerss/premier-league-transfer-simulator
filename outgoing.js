const outgoingDeals = [];
const outgoingForm = document.querySelector("#outgoing-form");
const outgoingLeague = document.querySelector("#outgoing-league");
const outgoingDestination = document.querySelector("#outgoing-destination");
const outgoingConfirm = document.querySelector("#outgoing-confirm");
let outgoingSelection;
let outgoingRequest = 0;
let lastOutgoingWindow;

function activeTransferWindow() {
  if (atEnd) return "summer";
  const today = iso(simulationDate);
  return today >= januaryOpening && today <= januaryClosing ? "january" : null;
}

function unitedPlayers() {
  return snapshot.players.filter(player => player.currentClubId === "manchester-united");
}

function canDepart(player) {
  return player?.currentClubId === "manchester-united" && unitedPlayers().length > 11
    && (player.position !== "GK" || unitedPlayers().filter(entry => entry.position === "GK").length > 1);
}

function updateOutgoingWindow(window) {
  if (lastOutgoingWindow === window) return;
  lastOutgoingWindow = window;
  render();
}

function renderSquad() {
  const window = activeTransferWindow();
  document.querySelector("#squad-moves-status").textContent = window
    ? "Choose any eligible player to sell or loan."
    : "Sales and loans open during transfer windows.";
  const roster = unitedPlayers().sort((a, b) => a.name.localeCompare(b.name, "en-GB"));
  document.querySelector("#squad-player-count").textContent = roster.length + " players";
  const groups = {GK:"Goalkeepers", DEF:"Defenders", MID:"Midfielders", FWD:"Forwards", other:"Other players"};
  const sections = [];
  for (const [group, title] of Object.entries(groups)) {
    const players = roster.filter(player => (Object.hasOwn(groups, player.position) ? player.position : "other") === group);
    if (!players.length) continue;
    const section = document.createElement("section");
    section.className = "squad-group";
    section.dataset.position = group;
    const heading = document.createElement("h3");
    heading.textContent = title;
    const list = document.createElement("ul");
    list.className = "squad-group-list";
    list.append(...players.map(player => squadRosterRow(player, window)));
    section.append(heading, list);
    sections.push(section);
  }
  document.querySelector("#squad-moves-list").replaceChildren(...sections);
}

function squadRosterRow(player, window) {
  const row = document.createElement("li");
  row.className = "squad-move";
  const identity = document.createElement("div");
  const name = document.createElement("a");
  name.className = "squad-profile-link";
  name.href = "#squad-player/" + encodeURIComponent(player.id);
  name.textContent = player.name;
  identity.append(name);
  const profile = squadProfilePlayer(encodeURIComponent(player.id));
  const role = profile && specificPositions[primaryPosition(profile)]?.[0];
  if (role) {
    const position = document.createElement("p");
    position.className = "source";
    position.textContent = role;
    identity.append(position);
  }
  row.append(identity);
  if (!window) return row;
  const actions = document.createElement("div");
  actions.className = "squad-move-actions";
  if (canDepart(player)) {
    for (const [kind, label] of [["sale", "Sell"], ["loan", "Loan out"]]) {
      const link = document.createElement("a");
      link.className = "button";
      link.href = "#outgoing/" + kind + "/" + encodeURIComponent(player.id);
      link.textContent = label;
      link.setAttribute("aria-label", label + " " + player.name);
      actions.append(link);
    }
  } else {
    actions.textContent = "Needed for full XI";
    actions.classList.add("source");
  }
  row.append(actions);
  return row;
}

function saleFeeInMillions(player) {
  const record = {...player,club:"Manchester United"};
  const euroValue = playerMarketValueEur(record);
  const pounds = euroValue ? euroValue * poundsPerEuro : estimateWeeklyWageGbp(record) * 52 * 3;
  const rounding = pounds >= 1e6 ? 1e6 : 1e3;
  return Math.round(pounds / rounding) * rounding / 1e6;
}

async function renderOutgoing(kind, id) {
  const request = ++outgoingRequest;
  const player = snapshot.players.find(entry => entry.id === id);
  const window = activeTransferWindow();
  outgoingSelection = null;
  outgoingForm.hidden = true;
  const title = document.querySelector("#outgoing-title");
  const status = document.querySelector("#outgoing-status");
  title.textContent = player ? (kind === "sale" ? "Sell " : "Loan out ") + player.name : "Outgoing transfer";
  if (!window || !["sale","loan"].includes(kind) || !canDepart(player)) {
    status.textContent = !window ? "The transfer window is closed."
      : "This player is unavailable for a move, or United would be left without a full XI or goalkeeper.";
    return;
  }

  if (kind === "sale") {
    status.textContent = "Checking the guaranteed sale fee…";
    await loadMarketValues();
    if (request !== outgoingRequest || location.hash.split("/")[0] !== "#outgoing") return;
  }

  const fee = kind === "sale" ? saleFeeInMillions(player) : 0;
  outgoingSelection = {player, kind, window, fee};
  document.querySelector("#outgoing-league-field").hidden = kind !== "sale";
  outgoingLeague.value = premierLeagueName;
  updateOutgoingDestinations();
  outgoingConfirm.textContent = kind === "sale" ? "Confirm sale" : "Confirm loan";
  status.textContent = kind === "sale"
    ? (fee >= 1 ? budgetLabel(fee) : "£" + Math.round(fee * 1000) + "k") + " will be credited to your transfer budget immediately."
    : "The player will join the selected club on loan. Your transfer budget stays the same.";
  outgoingForm.hidden = false;
}

function renderOutgoingLog() {
  const sales = [];
  const loans = [];
  for (const deal of outgoingDeals.slice().sort((a, b) => b.fee - a.fee)) {
    const item = document.createElement("li");
    const sale = deal.kind === "sale";
    const result = sale ? "+" + budgetLabel(deal.fee)
      : deal.returned ? "Returned to United" : "No fee";
    item.textContent = deal.player.name + " · " + deal.club + " · " + result;
    (sale ? sales : loans).push(item);
  }
  document.querySelector("#outgoing-log").replaceChildren(...sales);
  document.querySelector("#loan-log").replaceChildren(...loans);
  renderDealTotals();
}

outgoingForm.addEventListener("submit", event => {
  event.preventDefault();
  if (!outgoingSelection) return;
  const {player,kind,window,fee} = outgoingSelection;
  const club = outgoingDestination.value;
  const premierClub = Object.hasOwn(leagueRosters, club);
  const overseasClub = kind === "sale" && europeanClubs.has(club);
  if ((!premierClub && !overseasClub) || club === united
    || window !== activeTransferWindow() || !canDepart(player)) return;
  const clubId = "outgoing:" + club;
  if (!snapshot.clubs.some(entry => entry.id === clubId)) snapshot.clubs.push({id:clubId,name:club});
  leagueRosters[club]?.push({id:player.id,name:player.name,position:player.position,impact:playerImpact(player, united),selectionProfile:cpuPlayerProfile(player, united)});
  player.currentClubId = clubId;
  outgoingDeals.push({player,kind,window,fee,club,year:seasonYear});
  outgoingSelection = null;
  if (kind === "sale") budget = Math.round((budget + fee) * 1e6) / 1e6;
  storeSeason();
  outgoingForm.hidden = true;
  document.querySelector("#outgoing-status").textContent = kind === "sale"
    ? "Sale complete. " + budgetLabel(fee) + " added. Remaining budget: " + budgetLabel(budget) + "."
    : "Loan complete. Remaining budget: " + budgetLabel(budget) + ".";
  renderOutgoingLog();
  renderMarket();
  renderShortlist();
  renderBudgetSettings();
  render();
  showDate();
});

function returnJanuaryLoans() {
  returnWindowLoans("january");
}

function returnWindowLoans(window) {
  for (const deal of outgoingDeals) {
    if (deal.kind !== "loan" || deal.window !== window || deal.returned) continue;
    const roster = leagueRosters[deal.club];
    const index = roster.findIndex(player => player.id === deal.player.id);
    if (index >= 0) roster.splice(index,1);
    deal.player.currentClubId = "manchester-united";
    deal.returned = true;
  }
  render();
  renderOutgoingLog();
  renderMarket();
}

function updateOutgoingDestinations() {
  const sales = outgoingSelection?.kind === "sale";
  const domestic = !sales || outgoingLeague.value === premierLeagueName;
  const clubs = domestic ? Object.keys(leagueRosters).filter(club => club !== united)
    : [...europeanClubs].filter(([, club]) => club.league === outgoingLeague.value).map(([name]) => name);
  clubs.sort((a, b) => a.localeCompare(b, "en-GB"));
  outgoingDestination.replaceChildren(selectOption("", "Select a club"), ...clubs.map(club => selectOption(club)));
  outgoingDestination.value = "";
}

function initializeOutgoingDestinations() {
  const leagues = [premierLeagueName, ...europeanScouting.map(entry => entry.league)];
  outgoingLeague.replaceChildren(...leagues.map(league => selectOption(league)));
  outgoingLeague.value = premierLeagueName;
}

outgoingLeague.addEventListener("change", updateOutgoingDestinations);
