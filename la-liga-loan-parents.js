// 2026/27 loan parent clubs from La Liga's club transfer register and club announcements.
// The keys are the stable player IDs used by the La Liga career rosters.
const laLigaLoanParents = {
  "tm-251876":"Olympiacos", "tm-565822":"Liverpool", "tm-790669":"Ipswich Town",
  "tm-124419":"Newcastle United", "tm-479648":"LOSC Lille", "tm-569598":"AC Milan", "tm-655012":"AS Saint-Étienne",
  "tm-910905":"Chelsea", "tm-341713":"Villarreal CF",
  "tm-256339":"Como 1907", "tm-371371":"AS Roma", "tm-497663":"KRC Genk", "tm-501418":"Sevilla FC",
  "tm-375382":"Valencia CF", "tm-876298":"Cagliari Calcio", "tm-919515":"Bayer 04 Leverkusen", "tm-1153105":"Stade Rennais FC",
  "tm-468066":"SSC Napoli", "tm-585700":"CD Leganés", "tm-819590":"RCD Espanyol Barcelona", "tm-938146":"Everton",
  "tm-846254":"SS Lazio", "tm-892221":"Celta de Vigo", "tm-945709":"Villarreal CF", "tm-1077670":"Bayer 04 Leverkusen",
  "tm-618809":"Celta de Vigo", "tm-623524":"Celta de Vigo",
  "tm-1127730":"Villarreal CF", "tm-1167696":"Liverpool", "tm-533738":"Juventus FC",
  "tm-336077":"Manchester United", "tm-1182738":"Bayer 04 Leverkusen",
  "tm-250845":"Atlético de Madrid", "tm-277179":"AS Roma", "tm-636695":"FC Barcelona",
  "tm-205562":"Atlético de Madrid", "tm-983989":"Brighton & Hove Albion",
  "tm-289592":"Olympique Lyon", "tm-633306":"Como 1907", "tm-1063329":"Aston Villa",
  "tm-289255":"Athletic Bilbao", "tm-338285":"Celta de Vigo", "tm-371856":"Zenit St Petersburg",
  "tm-514285":"Burnley", "tm-713644":"FC Bayern Munich", "tm-1086636":"Paris Saint-Germain",
  "espn-344843":"SC Braga", "espn-377529":"FC Barcelona", "espn-279748":"Al-Ittihad",
};

function settleLaLigaLoans(rosters, startDate) {
  const returns = [];
  for (const [club, roster] of Object.entries(rosters)) {
    rosters[club] = roster.filter(player => {
      if (!(laLigaCapology({...player, club})?.loanExpiry < startDate)) return true;
      const parent = laLigaLoanParents[player.id];
      if (parent) returns.push({...player, club:parent});
      return false;
    });
  }
  for (const player of returns) {
    const roster = rosters[player.club];
    if (!roster || roster.some(existing => sameReturnedPlayer(existing, player))) continue;
    roster.push(player);
  }
  return returns;
}

function sameReturnedPlayer(existing, returned) {
  return existing.id === returned.id
    || Boolean(returned.transfermarktId && existing.transfermarktId === returned.transfermarktId)
    || (valuationKey(existing.name) === valuationKey(returned.name)
      && (!existing.birthDate || !returned.birthDate || existing.birthDate === returned.birthDate));
}
