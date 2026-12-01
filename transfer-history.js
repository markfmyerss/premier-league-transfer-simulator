const transferHistorySource = "https://raw.githubusercontent.com/oladeeayo/pl-catalogue/main/data/2026-27/transfers.csv";
let transferHistoryRequest;
let historyRender = 0;

function playerTransfermarktId(player) {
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

function playerMoves(rows, id) {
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
  return [...unique.values()].sort((a,b) =>
    Number(b.row.saison_id) - Number(a.row.saison_id) || b.iso.localeCompare(a.iso));
}

function reportedFee(row, englishMove) {
  if (row.fee_type === "free") return "Free transfer";
  const amount = Number(row.fee_eur);
  if (Number.isFinite(amount) && amount > 0) {
    return new Intl.NumberFormat(englishMove ? "en-GB" : "en-IE", {
      style:"currency", currency:englishMove ? "GBP" : "EUR",
      notation:"compact", maximumFractionDigits:0,
    }).format(englishMove ? amount * poundsPerEuro : amount);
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
  await loadMarketValues();
  if (token !== historyRender) return;
  const id = playerTransfermarktId(player);
  if (!id) {
    status.textContent = "No verified Transfermarkt profile match.";
    return;
  }
  source.href = "https://www.transfermarkt.com/s/transfers/spieler/" + id;
  source.hidden = false;
  try {
    const rows = await (transferHistoryRequest ??= loadTransferHistory().catch(error => {
      transferHistoryRequest = null;
      throw error;
    }));
    if (token !== historyRender) return;
    const moves = playerMoves(rows, id);
    status.textContent = moves.length ? "" : "No moves in the available dataset.";
    if (!moves.length) return;
    const table = document.createElement("table");
    const header = table.insertRow();
    for (const label of ["Season", "From", "To", "Move", "Reported fee"]) {
      const heading = document.createElement("th");
      heading.scope = "col";
      heading.textContent = label;
      header.append(heading);
    }
    for (const {row,iso} of moves) {
      const year = Number(row.saison_id);
      const season = Number.isInteger(year) && year >= 1900 ? year + "/" + String(year + 1).slice(-2) : "—";
      const kind = ({loan:"Loan", end_loan:"Loan return", free:"Free transfer", loan_fee:"Loan"})[row.fee_type] ?? "Transfer";
      const inEngland = Object.keys(leagueRosters).some(club =>
        [row.from_club,row.to_club].some(team => valuationClub(team) === valuationClub(club)));
      const cells = [iso || season,row.from_club,row.to_club,kind,reportedFee(row,inEngland)];
      const line = table.insertRow();
      for (const cell of cells) line.insertCell().textContent = cell;
    }
    results.append(table);
  } catch {
    if (token === historyRender) status.textContent = "Transfer history couldn’t load. Reopen this profile to retry.";
  }
}
