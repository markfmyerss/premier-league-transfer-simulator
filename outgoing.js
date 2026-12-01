const outgoingDeals = [];
const outgoingForm = document.querySelector("#outgoing-form");
const outgoingDestination = document.querySelector("#outgoing-destination");
const outgoingConfirm = document.querySelector("#outgoing-confirm");
let outgoingSelection;
let outgoingRequest = 0;
let lastOutgoingWindow;

function activeTransferWindow() {
  if (atEnd) return "summer";
  const today = iso(simulationDate);
  return today >= "2027-01-01" && today <= "2027-02-01" ? "january" : null;
}

function unitedPlayers() {
  return snapshot.players.filter(player => player.currentClubId === "manchester-united");
}

function canDepart(player) {
  return player?.currentClubId === "manchester-united" && unitedPlayers().length > 11
    && (player.position !== "GK" || unitedPlayers().filter(entry => entry.position === "GK").length > 1);
}

function addOutgoingControls(row, player) {
  const cell = row.insertCell();
  if (!activeTransferWindow()) return;
  for (const [kind,label] of [["sale","Sell"],["loan","Loan out"]]) {
    const link = document.createElement("a");
    link.className = "button";
    link.href = "#outgoing/" + kind + "/" + encodeURIComponent(player.id);
    link.textContent = label;
    link.setAttribute("aria-label", label + " " + player.name);
    cell.append(link);
  }
}

function updateOutgoingWindow(window) {
  if (lastOutgoingWindow === window) return;
  lastOutgoingWindow = window;
  document.querySelector("#outgoing-column").hidden = !window;
  render();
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
  outgoingConfirm.textContent = kind === "sale" ? "Confirm sale" : "Confirm loan";
  status.textContent = kind === "sale"
    ? (fee >= 1 ? budgetLabel(fee) : "£" + Math.round(fee * 1000) + "k") + " will be credited to your transfer budget immediately."
    : "The player will join the selected club on loan. Your transfer budget stays the same.";
  outgoingForm.hidden = false;
}

function renderOutgoingLog() {
  document.querySelector("#outgoing-log").replaceChildren(...outgoingDeals.map(deal => {
    const item = document.createElement("li");
    const kind = deal.kind === "sale" ? "Sold · +" + budgetLabel(deal.fee)
      : deal.returned ? "Loan ended · Returned to United" : "Loaned · No fee";
    item.textContent = deal.player.name + " · " + deal.club + " · " + kind;
    return item;
  }));
}

outgoingForm.addEventListener("submit", event => {
  event.preventDefault();
  if (!outgoingSelection) return;
  const {player,kind,window,fee} = outgoingSelection;
  const club = outgoingDestination.value;
  if (!Object.hasOwn(leagueRosters,club) || club === "Manchester United"
    || window !== activeTransferWindow() || !canDepart(player)) return;
  const clubId = "outgoing:" + club;
  if (!snapshot.clubs.some(entry => entry.id === clubId)) snapshot.clubs.push({id:clubId,name:club});
  const roster = leagueRosters[club];
  const incoming = {id:player.id,name:player.name,position:player.position};
  roster.push(incoming);
  player.currentClubId = clubId;
  outgoingDeals.push({player,kind,window,fee,club,incoming});
  outgoingSelection = null;
  if (kind === "sale") budget = Math.round((budget + fee) * 1e6) / 1e6;
  outgoingForm.hidden = true;
  document.querySelector("#outgoing-status").textContent = kind === "sale"
    ? "Sale complete. " + budgetLabel(fee) + " added. Remaining budget: " + budgetLabel(budget) + "."
    : "Loan complete. Remaining budget: " + budgetLabel(budget) + ".";
  renderOutgoingLog();
  renderBudgetSettings();
  render();
  showDate();
});

function returnJanuaryLoans() {
  for (const deal of outgoingDeals) {
    if (deal.kind !== "loan" || deal.window !== "january" || deal.returned) continue;
    const roster = leagueRosters[deal.club];
    const index = roster.indexOf(deal.incoming);
    if (index >= 0) roster.splice(index,1);
    deal.player.currentClubId = "manchester-united";
    deal.returned = true;
  }
  render();
  renderOutgoingLog();
}

for (const club of Object.keys(leagueRosters).filter(name => name !== "Manchester United").sort()) {
  const option = document.createElement("option");
  option.value = club;
  option.textContent = club;
  outgoingDestination.append(option);
}
