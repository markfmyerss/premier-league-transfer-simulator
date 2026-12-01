const marketValueSource = "https://raw.githubusercontent.com/oladeeayo/pl-catalogue/main/data/2026-27/players.csv";
// ECB reference rate for 30 November 2026, in GBP per EUR.
const poundsPerEuro = 0.83490;
const marketValues = new Map();
let marketValueState = "idle";

function valuationKey(value) {
  return normalize(value).replace(/[øłđ]/g, letter => ({ø:"o", ł:"l", đ:"d"})[letter])
    .replace(/ß/g, "ss").replace(/[^a-z0-9]/g, "");
}

function valuationClub(name) {
  const key = valuationKey(name);
  return ({
    bournemouth:"afcbournemouth", brighton:"brightonhovealbion", manutd:"manchesterunited",
    mancity:"manchestercity", nottmforest:"nottinghamforest", newcastle:"newcastleunited",
    spurs:"tottenhamhotspur", coventry:"coventrycity", ipswich:"ipswichtown",
    leeds:"leedsunited", hull:"hullcity", tot:"tottenhamhotspur",
  })[key] ?? key;
}

function indexValuations(rows) {
  const index = new Map();
  for (const row of rows) {
    const amount = Number(row.market_value_eur);
    if (!Number.isFinite(amount) || amount <= 0 || !row.team) continue;
    for (const name of [row.full_name, row.known_name, row.tm_name, row.web_name, row.first_name + " " + row.second_name]) {
      const cleanName = valuationKey(name);
      if (!cleanName) continue;
      const key = valuationClub(row.team) + ":" + cleanName;
      const previous = index.get(key);
      index.set(key, index.has(key) && previous !== amount ? null : amount);
    }
  }
  return index;
}

function valuationRows(csv) {
  const [header, ...lines] = csv.trim().split(/\r?\n/);
  const split = line => [...line.matchAll(/(?:^|,)(?:"((?:[^"]|"")*)"|([^,]*))/g)]
    .map(match => (match[1] ?? match[2]).replaceAll('""', '"'));
  const columns = split(header);
  if (!columns.includes("market_value_eur") || !columns.includes("team")) throw new Error("Valuation columns missing.");
  return lines.map(line => {
    const fields = split(line);
    if (fields.length !== columns.length) throw new Error("Unexpected valuation row.");
    return Object.fromEntries(columns.map((name, index) => [name, fields[index]]));
  });
}

const valuationAliases = {
  "afcbournemouth:elijuniorkroupi":"Junior Kroupi",
  "afcbournemouth:juanlu":"Juanlu Sánchez",
  "brentford:yehoryarmolyuk":"Yegor Yarmolyuk",
  "chelsea:emanuelemegha":"Emmanuel Emegha",
  "coventrycity:kainekesler":"Kaine Kesler-Hayden",
  "everton:carlosalcaraz":"Charly Alcaraz",
  "fulham:joshuaking":"Josh King",
  "ipswichtown:florentinoluis":"Florentino",
  "leedsunited:ilijagruev":"Ilia Gruev",
};

function playerMarketValueEur(player) {
  const club = valuationClub(player.club);
  const name = valuationKey(player.name);
  const key = club + ":" + name;
  const alias = valuationAliases[key];
  return marketValues.get(key) ?? (alias ? marketValues.get(club + ":" + valuationKey(alias)) : null);
}

function marketValueText(player) {
  if (marketValueState === "idle" || marketValueState === "loading") return "Loading market value…";
  const eur = playerMarketValueEur(player);
  if (!eur) return "Market value unavailable";
  return new Intl.NumberFormat("en-GB", {
    style:"currency", currency:"GBP", notation:"compact", maximumFractionDigits:2,
  }).format(eur * poundsPerEuro);
}

async function loadMarketValues() {
  if (marketValueState !== "idle") return;
  marketValueState = "loading";
  try {
    const response = await fetch(marketValueSource, { signal:AbortSignal.timeout(15000) });
    if (!response.ok) throw new Error("Valuation data unavailable.");
    for (const entry of indexValuations(valuationRows(await response.text()))) marketValues.set(...entry);
    marketValueState = "ready";
  } catch {
    marketValueState = "unavailable";
    const note = document.querySelector("#valuation-status");
    note.textContent = "Market values couldn’t load. Reload to try again.";
    note.hidden = false;
  }
  for (const element of document.querySelectorAll("[data-market-value]")) {
    const player = marketPlayers.find(entry => entry.marketId === element.dataset.marketValue);
    if (player) element.textContent = marketValueText(player);
  }
}
