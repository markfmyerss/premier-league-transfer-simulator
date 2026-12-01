document.querySelector("#market-appearance-week").textContent = typeof marketAppearanceWeek === "number" ? marketAppearanceWeek : 12;
const inactiveYouthKeys = new Set(inactiveMarketU21s.map(entry => JSON.stringify(entry)));
const marketPlayers = Object.entries(leagueRosters)
  .flatMap(([club, roster]) => roster.map(player => ({...player, club})))
  .map((player, index) => ({...player, marketId:String(index + 1)}))
  .filter(player => !inactiveYouthKeys.has(JSON.stringify([player.club, player.name])))
  .sort((a, b) => a.name.localeCompare(b.name));
const marketQuery = document.querySelector("#market-query");
const marketClub = document.querySelector("#market-club");
const marketPosition = document.querySelector("#market-position");
const marketPrevious = document.querySelector("#market-prev");
const marketNext = document.querySelector("#market-next");
const marketPageSize = 24;
let marketPage = 0;

for (const club of Object.keys(leagueRosters).sort((a,b) => a.localeCompare(b))) {
  const option = document.createElement("option");
  option.value = club;
  option.textContent = club;
  marketClub.append(option);
}

function renderMarket() {
  const terms = normalize(marketQuery.value).trim().split(/\s+/).filter(Boolean);
  const matches = marketPlayers.filter(player =>
    (!marketClub.value || player.club === marketClub.value)
    && (!marketPosition.value || player.position === marketPosition.value)
    && terms.every(term => normalize(player.name + " " + player.club).includes(term)));
  const first = marketPage * marketPageSize;
  const visible = matches.slice(first, first + marketPageSize);
  document.querySelector("#market-count").textContent = matches.length
    ? (first + 1) + "–" + (first + visible.length) + " of " + matches.length + " players"
    : "No players match these filters.";
  marketPrevious.disabled = marketPage === 0;
  marketNext.disabled = first + visible.length >= matches.length;
  document.querySelector("#market-results").replaceChildren(...visible.map(player => {
    const link = document.createElement("a");
    link.className = "button";
    link.href = "#player/" + player.marketId;
    const name = document.createElement("strong");
    name.textContent = player.name;
    const meta = document.createElement("small");
    meta.textContent = player.club + " · " + (positions[player.position] ?? "Position unavailable");
    link.append(name, meta);
    return link;
  }));
}

function renderMarketProfile() {
  const [view, id] = location.hash.slice(1).split("/");
  if (view !== "player") return;
  const player = marketPlayers.find(entry => entry.marketId === id);
  document.querySelector("#player-title").textContent = player?.name ?? "Player unavailable";
  document.querySelector("#player-details").textContent = player
    ? player.club + " · " + (positions[player.position] ?? "Position unavailable") : "";
  document.querySelector("#player-market-status").textContent = !player ? ""
    : player.club === united ? "Already at Manchester United."
    : "Real-player offers are pending. This profile uses the imported roster snapshot.";
}

for (const control of [marketQuery, marketClub, marketPosition]) {
  control.addEventListener(control === marketQuery ? "input" : "change", () => {
    marketPage = 0;
    renderMarket();
  });
}
marketPrevious.addEventListener("click", () => { if (marketPage > 0) { marketPage--; renderMarket(); } });
marketNext.addEventListener("click", () => { if (!marketNext.disabled) { marketPage++; renderMarket(); } });
window.addEventListener("hashchange", renderMarketProfile);
renderMarket();
renderMarketProfile();
