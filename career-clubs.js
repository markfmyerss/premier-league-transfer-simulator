const seasonSaveKey = "pl-transfer-simulator:season";
const originalManagedClub = "Manchester United";
const careerClubs = startingTable.map(([club]) => club).sort((a, b) => a.localeCompare(b, "en-GB"));

const seasonSaveVersion = 1;

function seasonDate(value) {
  return typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value)
    && Number.isFinite(Date.parse(value));
}

function seasonEntries(value) {
  return Array.isArray(value) && value.every(entry =>
    Array.isArray(entry) && entry.length === 2 && typeof entry[0] === "string" && entry[1] !== null
  );
}

function parseSeasonSave(raw) {
  const save = JSON.parse(raw);
  const {opening, clock, league, transfers, teamSheet} = save;
  if (save.version !== seasonSaveVersion || !seasonDate(opening.startDate) || !seasonDate(clock.date)
    || !careerClubs.includes(save.managedClub ?? originalManagedClub)
    || !opening.table?.some(([club]) => club === (save.managedClub ?? originalManagedClub))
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
}
