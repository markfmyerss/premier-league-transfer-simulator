const seasonSaveStatus = document.querySelector("#season-save-status");
const seasonSaveError = document.querySelector("#season-save-error");
let lastStoredSeason = null;
let blockedSeasonSave = false;

function showSeasonSaveError(message) {
  seasonSaveError.textContent = message;
  seasonSaveError.hidden = false;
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
    return parseSeasonSave(lastStoredSeason);
  } catch {
    blockedSeasonSave = true;
    showSeasonSaveError("This season save could not be opened. Start a new season to replace it.");
    return null;
  }
}

const restoredSeason = readSeasonSave();
const requestedClub = new URLSearchParams(location.search).get("club");
const managedClub = restoredSeason ? (restoredSeason.managedClub ?? originalManagedClub)
  : careerClubs.includes(requestedClub) ? requestedClub : null;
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
