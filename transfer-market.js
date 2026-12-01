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

const shortlistStorageKey = "pl-transfer-simulator:shortlist:v1";
const marketKey = player => JSON.stringify([player.club, player.name]);
function loadShortlist() {
  try {
    const items = JSON.parse(localStorage.getItem(shortlistStorageKey) ?? "[]");
    return new Set(Array.isArray(items) ? items.filter(item => typeof item === "string") : []);
  } catch {
    return new Set();
  }
}
const shortlist = loadShortlist();

function shortlistButton(player) {
  const button = document.createElement("button");
  button.type = "button";
  button.className = "shortlist-star";
  button.dataset.shortlist = marketKey(player);
  button.setAttribute("aria-label", "Shortlist " + player.name);
  updateShortlistButton(button);
  button.addEventListener("click", () => {
    const key = marketKey(player);
    const saved = !shortlist.delete(key);
    if (saved) shortlist.add(key);
    let storageMessage = "";
    try {
      localStorage.setItem(shortlistStorageKey, JSON.stringify([...shortlist]));
    } catch {
      storageMessage = " Browser storage is unavailable, so this change only lasts for this visit.";
    }
    for (const control of document.querySelectorAll("[data-shortlist]")) updateShortlistButton(control);
    const onShortlist = location.hash === "#shortlist";
    renderShortlist();
    if (onShortlist) document.querySelector("#shortlist-title").focus();
    document.querySelector("#shortlist-feedback").textContent = player.name
      + (saved ? " added to your shortlist." : " removed from your shortlist.") + storageMessage;
  });
  return button;
}

function updateShortlistButton(button) {
  const saved = shortlist.has(button.dataset.shortlist);
  button.setAttribute("aria-pressed", String(saved));
  button.title = saved ? "Remove from shortlist" : "Add to shortlist";
  button.textContent = saved ? "★" : "☆";
}

// Abstract accents based on the 2026/27 home shirts, kept away from player text.
const homeKitThemes = {
  "AFC Bournemouth": {
    "trim": "#F2C252",
    "motif": "repeating-linear-gradient(90deg,#050505 0 18px,transparent 18px 35px)",
    "opacity": 0.42
  },
  "Arsenal": {
    "trim": "#FFFFFF",
    "motif": "linear-gradient(90deg,transparent 0 53%,#FFFFFF 53% 78%,transparent 78% 83%,#FFFFFF 83%)",
    "opacity": 0.55
  },
  "Aston Villa": {
    "trim": "#95BFE5",
    "motif": "linear-gradient(90deg,transparent 0 55%,#95BFE5 55% 89%,transparent 89% 94%,#95BFE5 94%)",
    "opacity": 0.42
  },
  "Brentford": {
    "trim": "#F6D000",
    "motif": "repeating-linear-gradient(90deg,#FFFFFF 0 9px,transparent 9px 20px)",
    "opacity": 0.44
  },
  "Brighton & Hove Albion": {
    "trim": "#FFFFFF",
    "motif": "repeating-linear-gradient(90deg,#FFFFFF 0 2px,transparent 2px 10px)",
    "opacity": 0.48
  },
  "Chelsea": {
    "trim": "#F5CE43",
    "motif": "radial-gradient(ellipse at 100% 65%,#2C72CF 0 28%,transparent 29%),linear-gradient(120deg,transparent 42%,#2465BC 43% 70%,transparent 71%)",
    "opacity": 0.72
  },
  "Coventry City": {
    "trim": "#FFFFFF",
    "motif": "repeating-linear-gradient(90deg,#FFFFFF 0 3px,#92D8F0 3px 8px,#0276AF 8px 12px,transparent 12px 19px)",
    "opacity": 0.65
  },
  "Crystal Palace": {
    "base": "#FFFFFF",
    "trim": "#1B458F",
    "motif": "linear-gradient(133deg,transparent 35%,#C4122E 35% 47%,#1B458F 47% 59%,transparent 59%)",
    "opacity": 0.66
  },
  "Everton": {
    "trim": "#FFB547",
    "motif": "linear-gradient(90deg,transparent 0 78%,#FFB547 78% 82%,#FFFFFF 82% 87%,transparent 87%)",
    "opacity": 0.78
  },
  "Fulham": {
    "base": "#FFFFFF",
    "trim": "#000000",
    "motif": "linear-gradient(90deg,transparent 0 82%,#111111 82% 89%,#B41F36 89% 92%,transparent 92%)",
    "opacity": 0.56
  },
  "Hull City": {
    "trim": "#FFFFFF",
    "motif": "repeating-linear-gradient(90deg,#000000 0 24px,transparent 24px 49px)",
    "opacity": 0.62
  },
  "Ipswich Town": {
    "trim": "#FFFFFF",
    "motif": "repeating-linear-gradient(45deg,transparent 0 11px,#90A6E0 11px 12px,transparent 12px 22px),repeating-linear-gradient(-45deg,transparent 0 11px,#90A6E0 11px 12px,transparent 12px 22px)",
    "opacity": 0.53
  },
  "Leeds United": {
    "base": "#FFFFFF",
    "trim": "#1D428A",
    "motif": "linear-gradient(90deg,transparent 0 82%,#1D428A 82% 86%,transparent 86% 90%,#1D428A 90% 94%,transparent 94% 98%,#1D428A 98%)",
    "opacity": 0.5
  },
  "Liverpool": {
    "trim": "#FFFFFF",
    "motif": "repeating-linear-gradient(135deg,transparent 0 9px,#F67E92 9px 17px,transparent 17px 25px),repeating-linear-gradient(45deg,transparent 0 14px,#A60A29 14px 22px,transparent 22px 28px)",
    "opacity": 0.42
  },
  "Manchester City": {
    "trim": "#1C2C5B",
    "motif": "linear-gradient(180deg,#2469A8 0%,#8CC9EC 56%,#DBF2FF 100%)",
    "opacity": 0.78
  },
  "Manchester United": {
    "trim": "#FFFFFF",
    "motif": "linear-gradient(90deg,transparent 0 80%,#151515 80% 85%,#FFFFFF 85% 89%,#151515 89% 92%,transparent 92%)",
    "opacity": 0.68
  },
  "Newcastle United": {
    "trim": "#FFFFFF",
    "motif": "repeating-linear-gradient(90deg,#FFFFFF 0 2px,transparent 2px 5px,#C7CBD1 5px 9px,transparent 9px 13px,#FFFFFF 13px 20px,transparent 20px 35px)",
    "opacity": 0.71
  },
  "Nottingham Forest": {
    "trim": "#FFFFFF",
    "motif": "radial-gradient(ellipse at 75% 25%,#FFA2AB 0%,transparent 38%),radial-gradient(ellipse at 95% 80%,#680F1F 0%,transparent 57%),radial-gradient(ellipse at 49% 55%,#FF7585,transparent 46%)",
    "opacity": 0.5
  },
  "Sunderland": {
    "trim": "#FFFFFF",
    "motif": "repeating-linear-gradient(90deg,#FFFFFF 0 15px,transparent 15px 31px)",
    "opacity": 0.55
  },
  "Tottenham Hotspur": {
    "base": "#FFFFFF",
    "trim": "#132257",
    "motif": "repeating-linear-gradient(133deg,transparent 0 14px,#132257 14px 16px,transparent 16px 24px)",
    "opacity": 0.27
  }
};

function marketCard(player) {
  const card = document.createElement("article");
  card.className = "target-card";
  const link = document.createElement("a");
  link.className = "button market-player-link";
  link.href = "#player/" + player.marketId;
  const name = document.createElement("strong");
  name.className = "market-player-name";
  name.textContent = player.name;
  const meta = document.createElement("small");
  const displayedClub = typeof signedMarketPlayer === "function" && signedMarketPlayer(player) ? united : player.club;
  const [,clubColor,clubAccent] = clubBranding[displayedClub] ?? ["","#263956","#FFFFFF"];
  const kit = homeKitThemes[displayedClub];
  if (displayedClub === "Liverpool") card.dataset.crestOutline = "light";
  const background = kit?.base ?? clubColor;
  card.style.setProperty("--card-club-bg",background);
  card.style.setProperty("--card-club-accent",kit?.trim ?? clubAccent);
  card.style.setProperty("--card-club-ink",clubTileInk(background));
  if (kit) {
    card.style.setProperty("--card-kit-pattern",kit.motif);
    card.style.setProperty("--card-kit-opacity",kit.opacity);
  }
  meta.className = "market-card-club";
  meta.textContent = displayedClub + " · " + (positions[player.position] ?? "Position unavailable");
  const value = document.createElement("small");
  value.className = "market-card-value";
  value.dataset.marketValue = player.marketId;
  value.textContent = marketValueText(player);
  const copy = document.createElement("span");
  copy.className = "market-player-copy";
  copy.append(name,meta,value);
  link.append(clubCrest(displayedClub,"crest-market"),copy);
  card.append(link);
  if (player.club !== united) card.append(shortlistButton(player));
  return card;
}

function renderShortlist() {
  const targets = marketPlayers.filter(player => shortlist.has(marketKey(player)));
  document.querySelector("#shortlist-count").textContent = targets.length
    ? targets.length + (targets.length === 1 ? " target" : " targets")
    : "Your shortlist is empty. Add targets from player search.";
  document.querySelector("#shortlist-results").replaceChildren(...targets.map(marketCard));
}


for (const club of Object.keys(leagueRosters).sort((a,b) => a.localeCompare(b))) {
  const option = document.createElement("option");
  option.value = club;
  option.textContent = club;
  marketClub.append(option);
}

function renderMarket() {
  const terms = normalize(marketQuery.value).trim().split(/\s+/).filter(Boolean);
  const matches = marketPlayers.filter(player =>
    (typeof signedMarketPlayer !== "function" || !signedMarketPlayer(player)) &&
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
  document.querySelector("#market-results").replaceChildren(...visible.map(marketCard));
}

function renderMarketProfile() {
  const [view, id] = location.hash.slice(1).split("/");
  if (["transfers", "shortlist", "player"].includes(view)) loadMarketValues();
  if (view === "shortlist") renderShortlist();
  if (view !== "player") return;
  const player = marketPlayers.find(entry => entry.marketId === id);
  document.querySelector("#player-title").textContent = player?.name ?? "Player unavailable";
  document.querySelector("#player-details").textContent = player
    ? player.club + " · " + (positions[player.position] ?? "Position unavailable") : "";
  renderTransferHistory(player);
  const value = document.querySelector("#profile-market-value");
  value.dataset.marketValue = player?.marketId ?? "";
  value.textContent = player ? marketValueText(player) : "Unavailable";
  renderContractFacts(player);
  const actions = document.querySelector("#profile-shortlist");
  actions.replaceChildren(...(player && player.club !== united ? [shortlistButton(player)] : []));
  const signed = player && typeof signedMarketPlayer === "function" && signedMarketPlayer(player);
  const available = player && player.club !== united && !signed;
  const negotiate = document.querySelector("#player-negotiate");
  negotiate.hidden = !available || !activeTransferWindow();
  if (available) negotiate.href = "#negotiate/" + player.marketId;
  document.querySelector("#player-market-status").textContent = !player ? ""
    : signed ? "Signed by Manchester United in this save."
    : player.club === united ? "Already at Manchester United."
    : activeTransferWindow() ? "" : "Offers open during the next transfer window.";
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
