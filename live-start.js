function nextLeagueDate(date) {
  const day = new Date(date + "T00:00:00Z");
  day.setUTCDate(day.getUTCDate() + 1);
  return day.toISOString().slice(0, 10);
}

function startingTableThrough(clubs, results) {
  const table = new Map(clubs.map(([club]) => [club, [club, 0, 0, 0, 0, 0, 0, 0]]));
  for (const [, home, away, homeGoals, awayGoals] of results) {
    for (const [club, gf, ga] of [[home, homeGoals, awayGoals], [away, awayGoals, homeGoals]]) {
      const row = table.get(club);
      row[1]++;
      row[gf > ga ? 2 : gf === ga ? 3 : 4]++;
      row[5] += gf;
      row[6] += ga;
      row[7] += gf > ga ? 3 : gf === ga ? 1 : 0;
    }
  }
  return [...table.values()];
}

function buildLiveStart(startDate, table, publishedFixtures, publishedResults) {
  const realResults = publishedResults.filter(([date]) => date <= startDate);
  const futureResults = publishedResults.filter(([date]) => date > startDate);
  const fixtures = publishedFixtures.filter(([date]) => date >= startDate)
    .concat(futureResults.map(([date, home, away]) => [date, home, away]));
  const overdue = publishedFixtures.filter(([date]) => date < startDate);
  const booked = new Map();
  function book([date, home, away]) {
    if (!booked.has(date)) booked.set(date, new Set());
    const clubs = booked.get(date);
    clubs.add(home);
    clubs.add(away);
  }
  fixtures.forEach(book);

  const rescheduledFixtures = [];
  const earliest = nextLeagueDate(startDate);
  for (const [original, home, away] of overdue) {
    let date = earliest;
    while (booked.get(date)?.has(home) || booked.get(date)?.has(away)) date = nextLeagueDate(date);
    const fixture = [date, home, away];
    book(fixture);
    fixtures.push(fixture);
    rescheduledFixtures.push([...fixture, original]);
  }
  fixtures.sort(([a, homeA], [b, homeB]) => a.localeCompare(b) || homeA.localeCompare(homeB));
  return {
    startDate,
    table:futureResults.length ? startingTableThrough(table, realResults) : table,
    fixtures,
    realResults,
    rescheduledFixtures,
  };
}
