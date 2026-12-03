const legacySaveKey = "pl-transfer-simulator:season";
const careerSavePrefix = legacySaveKey + ":";
const legacyCareerId = "legacy";

function validCareerId(id) {
  return id === legacyCareerId || /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(id ?? "");
}

function careerStorageKey(id) {
  return id === legacyCareerId ? legacySaveKey : careerSavePrefix + id;
}

function careerUrl(id, club) {
  const params = new URLSearchParams({save:id});
  if (club) params.set("club", club);
  return "career.html?" + params + "#calendar";
}

function shortlistKey(id, club) {
  const prefix = "pl-transfer-simulator:shortlist:v1";
  if (id !== legacyCareerId) return prefix + ":save:" + id;
  return club === originalManagedClub ? prefix : prefix + ":managed:" + club;
}

const originalManagedClub = "Manchester United";
const premierCareerClubs = startingTable.map(([club]) => club);
const careerClubs = [...premierCareerClubs, ...laLigaClubNames].sort((a, b) => a.localeCompare(b, "en-GB"));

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
