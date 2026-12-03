const isLaLigaCareer = laLigaClubNames.has(managedClub);
const careerLeagueName = isLaLigaCareer ? "La Liga" : "Premier League";
const careerLeagueData = isLaLigaCareer ? laLigaData : {table:startingTable, fixtures:leagueFixtures, realResults:realLeagueResults};
const careerRosters = isLaLigaCareer
  ? Object.fromEntries(europeanScouting.find(league => league.key === "la-liga").clubs.map(club => [club.name, club.players.map(
    ([transfermarktId, name, position, birthDate, valueEur]) => ({
      id:"tm-" + transfermarktId, transfermarktId, name, position, birthDate, valueEur, archiveKey:"la-liga",
    }))]))
  : leagueRosters;
const careerBudgetHistory = isLaLigaCareer
  ? Object.fromEntries(Object.entries(laLigaCareerData.budgetInputs).map(([club, row]) => [club, {
      ...row, january:row.januaryEurMillions.map(amount => amount * poundsPerEuro), squadValueGbpMillions:row.squadValueEurMillions * poundsPerEuro,
    }]))
  : clubSpendingHistory;

// FC 27 opening budgets for the selected Segunda clubs, in EUR millions.
const laLigaPromotionBudgetHistory = Object.fromEntries(Object.entries({Almería:7.42, Granada:4.25, Girona:6.19})
  .map(([club, summerEurMillions]) => [club, {
    summerEurMillions, summerBalanceEurMillions:0,
    january:laLigaCareerData.promotionJanuaryHistory[club].map(amount => amount * poundsPerEuro),
    squadValueGbpMillions:laLigaPromotionRosters[club].reduce((sum, player) => sum + (player.valueEur ?? 0), 0)
      * poundsPerEuro / 1e6,
  }]));

const careerCurrency = isLaLigaCareer ? "EUR" : "GBP";
const careerCurrencySymbol = isLaLigaCareer ? "€" : "£";
const careerMoney = pounds => isLaLigaCareer ? pounds / poundsPerEuro : pounds;
const fromCareerMoney = amount => isLaLigaCareer ? amount * poundsPerEuro : amount;
const careerPounds = amount => Number.isSafeInteger(amount) ? Math.round(fromCareerMoney(amount)) : NaN;
