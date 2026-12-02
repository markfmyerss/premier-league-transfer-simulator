const seasonSaveKey = "pl-transfer-simulator:season";
const seasonSaveVersion = 1;
const originalManagedClub = "Manchester United";
const careerClubs = startingTable.map(([club]) => club).sort((a, b) => a.localeCompare(b, "en-GB"));
const seasonSaveStatus = document.querySelector("#season-save-status");
const seasonSaveError = document.querySelector("#season-save-error");
let lastStoredSeason = null;
let blockedSeasonSave = false;

function showSeasonSaveError(message) {
  seasonSaveError.textContent = message;
  seasonSaveError.hidden = false;
}

function seasonDate(value) {
  return typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value)
    && Number.isFinite(Date.parse(value));
}

function seasonEntries(value) {
  return Array.isArray(value) && value.every(entry =>
    Array.isArray(entry) && entry.length === 2 && typeof entry[0] === "string" && entry[1] !== null
  );
}

function readSeasonSave() {
  try {
    lastStoredSeason = localStorage.getItem(seasonSaveKey);
  } catch {
    showSeasonSaveError("Browser storage is unavailable. This season can only be played in this tab.");
    return null;
  }
  if (lastStoredSeason === null) return null;
  try {
    const save = JSON.parse(lastStoredSeason);
    const {opening, clock, league, transfers, teamSheet} = save;
    if (save.version !== seasonSaveVersion || !seasonDate(opening.startDate) || !seasonDate(clock.date)
      || (save.managedClub != null && (!careerClubs.includes(save.managedClub)
        || !opening.table?.some(([club]) => club === save.managedClub)))
      || !Array.isArray(opening.fixtures) || !Array.isArray(opening.realResults) || opening.table?.length !== 20
      || opening.fixtures.length + opening.realResults.length !== 380
      || !Array.isArray(clock.otherMatches) || typeof clock.atEnd !== "boolean"
      || (clock.active && !seasonDate(clock.active.fixture?.date))
      || !seasonEntries(league.standings) || league.standings.length !== 20
      || !seasonEntries(league.results) || !seasonEntries(league.reports)
      || !Number.isFinite(transfers.budget) || !Number.isFinite(transfers.plan?.january)
      || !Number.isFinite(transfers.plan?.summer) || !["realistic", "custom"].includes(transfers.plan.mode)
      || !Array.isArray(transfers.players) || !Array.isArray(transfers.clubs)
      || !Array.isArray(transfers.outgoing) || !seasonEntries(transfers.signings)
      || !transfers.rosters || !Array.isArray(teamSheet.order) || typeof teamSheet.formation !== "string") {
      throw new Error("Invalid season save");
    }
    return save;
  } catch {
    blockedSeasonSave = true;
    showSeasonSaveError("This season save could not be opened. Start a new season to replace it.");
    return null;
  }
}

const restoredSeason = readSeasonSave();
const requestedClub = new URLSearchParams(location.search).get("club");
const managedClub = restoredSeason ? (restoredSeason.managedClub ?? originalManagedClub)
  : careerClubs.includes(requestedClub) ? requestedClub : originalManagedClub;
const managedClubId = managedClub === originalManagedClub ? "manchester-united" : "managed:" + managedClub;

function storeSeason(rollover = {}) {
  if (blockedSeasonSave) return false;
  try {
    if (localStorage.getItem(seasonSaveKey) !== lastStoredSeason) {
      blockedSeasonSave = true;
      showSeasonSaveError("Another tab changed the save. Reload this page to continue from the latest saved season.");
      return false;
    }
    const save = JSON.stringify({
      version: seasonSaveVersion,
      managedClub,
      opening: rollover.opening ?? seasonOpening,
      clock: rollover.clock ?? {
        date: iso(simulationDate), atEnd, matchStatus: live.textContent,
        otherMatches, nextUnitedFixture: nextManagedFixture?.date,
        active,
      },
      league: rollover.league ?? {standings: [...standings], results: [...results], reports: [...reports]},
      transfers: {
        budget: rollover.budget ?? budget, plan: rollover.plan ?? budgetPlan, players: snapshot.players, clubs: snapshot.clubs, rosters: rollover.rosters ?? leagueRosters,
        outgoing: outgoingDeals, signings: [...negotiatedSignings],
      },
      teamSheet: savedTeamSheet,
    });
    localStorage.setItem(seasonSaveKey, save);
    lastStoredSeason = save;
    const status = "Saved through " + seasonDateLabel();
    if (seasonSaveStatus.textContent !== status) seasonSaveStatus.textContent = status;
    seasonSaveError.hidden = true;
    return true;
  } catch {
    showSeasonSaveError("The season could not be saved. Any previous save is still available.");
    return false;
  }
}

function seasonDateLabel() {
  return format({day:"numeric", month:"short", year:"numeric"}).format(simulationDate);
}

function restoreSeasonTransfers(save) {
  const {transfers} = save;
  budget = transfers.budget;
  budgetPlan = transfers.plan;
  snapshot.players = transfers.players;
  snapshot.clubs = transfers.clubs;
  Object.assign(leagueRosters, transfers.rosters);
  const playersById = new Map(snapshot.players.map(player => [player.id, player]));
  for (const deal of transfers.outgoing) {
    outgoingDeals.push({...deal, player: playersById.get(deal.player.id)});
  }
  for (const [id, signing] of transfers.signings) negotiatedSignings.set(id, signing);
  signed = negotiatedSignings.size > 0;
}

document.querySelector("#save-season").addEventListener("click", () => storeSeason());
const careerDialog = document.querySelector("#career-dialog");
const careerClub = document.querySelector("#career-club");
careerClub.replaceChildren(...careerClubs.map(club => {
  const option = document.createElement("option");
  option.value = option.textContent = club;
  return option;
}));
function showCareerPicker() {
  pause();
  careerClub.value = managedClub;
  careerDialog.showModal();
}
document.querySelector("#new-season").addEventListener("click", showCareerPicker);
document.querySelector("#career-cancel").addEventListener("click", () => careerDialog.close());

document.querySelector("#career-form").addEventListener("submit", event => {
  event.preventDefault();
  const club = careerClub.value;
  if (!careerClubs.includes(club)) return;
  if (lastStoredSeason !== null && !window.confirm("Start a new career with " + club + "? This replaces the season saved in this browser.")) return;
  try {
    if (localStorage.getItem(seasonSaveKey) !== lastStoredSeason) {
      careerDialog.close();
      showSeasonSaveError("Another tab changed the save. Reload before starting a new season.");
      return;
    }
    localStorage.removeItem(seasonSaveKey);
  } catch {
    careerDialog.close();
    showSeasonSaveError("The browser did not let the site clear your season save.");
    return;
  }
  location.assign("?club=" + encodeURIComponent(club) + "#calendar");
});
