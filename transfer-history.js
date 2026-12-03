const transferHistorySource = "https://raw.githubusercontent.com/oladeeayo/pl-catalogue/main/data/2026-27/transfers.csv";
let transferHistoryRequest;
const transferArchiveRequests = new Map();
let historyRender = 0;

function playerTransfermarktId(player) {
  if (player.transfermarktId) return player.transfermarktId;
  const club = valuationClub(player.club);
  const key = club + ":" + valuationKey(player.name);
  const alias = valuationAliases[key];
  return marketPlayerIds.get(key) ?? (alias ? marketPlayerIds.get(club + ":" + valuationKey(alias)) : null);
}

async function loadTransferHistory() {
  const response = await fetch(transferHistorySource, { signal:AbortSignal.timeout(15000) });
  if (!response.ok) throw new Error("Transfer history data unavailable.");
  return marketCsvRows(await response.text(), ["tm_id", "from_club", "to_club", "saison_id"]);
}

function loadTransferArchive(key) {
  const path = key ? "scouting/" + key + "-history.txt?v=1" : "transfer-history-archive.txt?v=1";
  if (!transferArchiveRequests.has(path)) {
    const request = fetch(path, {signal:AbortSignal.timeout(15000)}).then(async response => {
      if (!response.ok) throw new Error("Historical archive unavailable.");
      const bytes = Uint8Array.from(atob((await response.text()).trim()), char => char.charCodeAt(0));
      const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream("gzip"));
      return new Response(stream).json();
    }).catch(error => {
      transferArchiveRequests.delete(path);
      throw error;
    });
    transferArchiveRequests.set(path, request);
  }
  return transferArchiveRequests.get(path);
}

function moveClub(name) {
  const key = valuationClub(name);
  return ({westham:"westhamunited", manunited:"manchesterunited", nforest:"nottinghamforest",
    wolves:"wolverhamptonwanderers", brightonandhovealbion:"brightonhovealbion"})[key] ?? key;
}

function movePair(row) {
  return [row.saison_id,moveClub(row.from_club),moveClub(row.to_club)].join("|");
}

function playerMoves(rows, id, archive = []) {
  const unique = new Map();
  for (const row of rows) {
    if (!row.tm_id || String(Number(row.tm_id)) !== id || !row.from_club || !row.to_club) continue;
    const date = row.fee_text?.match(/(\d{2})\/(\d{2})\/(\d{4})$/);
    const iso = date ? date[3] + "-" + date[2] + "-" + date[1] : "";
    if (iso > new Date().toISOString().slice(0, 10)) continue;
    const key = row.transfer_id || [row.saison_id,row.from_club,row.to_club,row.fee_type,iso].join("|");
    const existing = unique.get(key);
    if (!existing || (!existing.row.fee_eur && row.fee_eur)) unique.set(key, {row,iso});
  }
  const moves = [...unique.values()];
  const recent = new Map();
  for (const move of moves) {
    const pair = movePair(move.row);
    const group = recent.get(pair) ?? [];
    group.push(move);
    recent.set(pair, group);
  }

  for (const [iso, from, to, fee] of archive) {
    const year = Number(iso.slice(0,4)) - Number(Number(iso.slice(5,7)) < 7);
    const row = {saison_id:String(year),from_club:from,to_club:to,
      fee_eur:fee,fee_type:fee === 0 ? "free" : "unknown"};
    const candidates = recent.get(movePair(row)) ?? [];
    const match = candidates.find(entry => entry.iso === iso)
      ?? (candidates.length === 1 && !candidates[0].iso ? candidates[0] : null);
    if (match) {
      match.iso = iso;
      if (!match.row.fee_eur && fee > 0) match.row = {...match.row,fee_eur:fee};
    } else if (!moves.some(entry => entry.iso === iso && movePair(entry.row) === movePair(row))) {
      moves.push({row,iso});
    }
  }
  return moves.sort((a,b) =>
    Number(b.row.saison_id) - Number(a.row.saison_id) || b.iso.localeCompare(a.iso));
}

function reportedFee(row) {
  if (row.fee_type === "free") return "Free transfer";
  const amount = Number(row.fee_eur);
  if (Number.isFinite(amount) && amount > 0) {
    const pounds = amount * poundsPerEuro;
    return new Intl.NumberFormat("en-GB", {
      style:"currency", currency:careerCurrency, notation:"compact", maximumFractionDigits:0,
    }).format(careerMoney(pounds));
  }
  return row.fee_type === "loan" || row.fee_type === "end_loan" ? "—" : "Undisclosed";
}

async function renderTransferHistory(player) {
  const token = ++historyRender;
  const status = document.querySelector("#history-status");
  const results = document.querySelector("#history-results");
  const source = document.querySelector("#history-source");
  results.replaceChildren();
  source.hidden = true;
  status.textContent = player ? "Loading transfer history…" : "Transfer history unavailable.";
  if (!player) return;
  if (!player.transfermarktId) await loadMarketValues();
  if (token !== historyRender) return;
  const id = playerTransfermarktId(player);
  if (!id) {
    status.textContent = "No verified Transfermarkt profile match.";
    return;
  }
  source.href = "https://www.transfermarkt.com/s/transfers/spieler/" + id;
  source.hidden = false;
  try {
    const [recent, archived] = await Promise.allSettled([
      player.archiveKey ? [] : (transferHistoryRequest ??= loadTransferHistory().catch(error => {
        transferHistoryRequest = null;
        throw error;
      })),
      loadTransferArchive(player.archiveKey),
    ]);
    if (token !== historyRender) return;
    if (archived.status === "rejected" && (player.archiveKey || recent.status === "rejected")) throw new Error("History unavailable.");
    const moves = playerMoves(recent.value ?? [], id, archived.value?.[id] ?? []);
    status.textContent = player.archiveKey
      ? (moves.length ? "Archived moves through July 6, 2026. See Transfermarkt for newer moves."
        : "No moves in the July 2026 archive. See Transfermarkt for full history.")
      : recent.status === "rejected" || archived.status === "rejected"
        ? "One source couldn’t load. Showing available records."
        : moves.length ? "" : "No moves in the available datasets.";
    if (!moves.length) return;
    const table = document.createElement("table");
    const header = table.insertRow();
    for (const label of ["Date / season", "From", "To", "Move", "Reported fee"]) {
      const heading = document.createElement("th");
      heading.scope = "col";
      heading.textContent = label;
      header.append(heading);
    }
    for (const {row,iso} of moves) {
      const year = Number(row.saison_id);
      const season = Number.isInteger(year) && year >= 1900 ? year + "/" + String(year + 1).slice(-2) : "—";
      const kind = ({loan:"Loan", end_loan:"Loan return", free:"Free transfer", loan_fee:"Loan"})[row.fee_type] ?? "Transfer";
      const cells = [iso || season,row.from_club,row.to_club,kind,reportedFee(row)];
      const line = table.insertRow();
      for (const cell of cells) line.insertCell().textContent = cell;
    }
    results.append(table);
  } catch {
    if (token === historyRender) status.textContent = "Transfer history couldn’t load. Reopen this profile to retry.";
  }
}
