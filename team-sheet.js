// Simulation strength proxies for the starting roster, derived from market valuations.
const startingPlayerImpact = {"karl-darlow":0.822,"tom-heaton":0.821,"senne-lammens":0.968,"dermot-mee":0.94,"patrick-dorgu":0.968,"diogo-dalot":0.956,"matthijs-de-ligt":0.942,"harry-maguire":0.875,"lisandro-martinez":0.989,"noussair-mazraoui":0.919,"luke-shaw":0.875,"carlos-baleba":1.021,"bruno-fernandes":0.968,"mason-mount":0.942,"andrey-santos":0.989,"youri-tielemans":0.979,"manuel-ugarte":0.926,"amad":0.989,"matheus-cunha":1.035,"bryan-mbeumo":1.035,"marcus-rashford":0.968,"benjamin-sesko":1.035,"joshua-zirkzee":0.926,"harry-amass":0.858,"ayden-heaven":0.956,"leny-yoro":0.989,"jack-fletcher":0.94,"tyler-fletcher":0.841,"kobbie-mainoo":1.035,"shea-lacey":0.895};
const formations = {
  "4-2-3-1": { lines:[["ST"],["LW","AM","RW"],["DM","DM"],["LB","CB","CB","RB"],["GK"]], attack:1, defence:1 },
  "4-3-3": { lines:[["LW","ST","RW"],["CM","DM","CM"],["LB","CB","CB","RB"],["GK"]], attack:1.06, defence:1.04 },
  "4-4-2": { lines:[["ST","ST"],["LW","CM","CM","RW"],["LB","CB","CB","RB"],["GK"]], attack:1.04, defence:1.02 },
  "3-4-2-1": { lines:[["ST"],["AM","AM"],["LWB","CM","CM","RWB"],["CB","CB","CB"],["GK"]], attack:1.03, defence:0.99 },
  "5-3-2": { lines:[["ST","ST"],["CM","DM","CM"],["LWB","CB","CB","CB","RWB"],["GK"]], attack:0.94, defence:0.91 },
};
const slotPosition = {
  GK:"GK", LB:"DEF", CB:"DEF", RB:"DEF", LWB:"DEF", RWB:"DEF",
  DM:"MID", CM:"MID", AM:"MID", LW:"FWD", RW:"FWD", ST:"FWD",
};
const defaultOrder = [
  "benjamin-sesko","matheus-cunha","bryan-mbeumo","bruno-fernandes","carlos-baleba","kobbie-mainoo",
  "patrick-dorgu","lisandro-martinez","matthijs-de-ligt","diogo-dalot","senne-lammens",
];
const firstBench = 11;
const firstReserve = 20;
let chosenFormation = "4-2-3-1";
let teamOrder = [];
let selectedSlot = null;
const teamSheetStorage = "pl-transfer-simulator:manchester-united:team-sheet:v1";
function readSavedTeamSheet() {
  try {
    const value = JSON.parse(localStorage.getItem(teamSheetStorage) ?? "null");
    if (value && Object.hasOwn(formations,value.formation) && Array.isArray(value.order)
      && value.order.every(id => id === null || typeof id === "string")
      && new Set(value.order.filter(Boolean)).size === value.order.filter(Boolean).length) return value;
  } catch {}
  return {formation:"4-2-3-1",order:[]};
}
let savedTeamSheet = readSavedTeamSheet();
chosenFormation = savedTeamSheet.formation;
teamOrder = savedTeamSheet.order.slice();

const formationControl = document.querySelector("#formation");
const sheetStatus = document.querySelector("#sheet-status");
const saveSheet = document.querySelector("#save-sheet");
formationControl.value = chosenFormation;
const availableTeam = () => new Map(unitedPlayers().map(player => [player.id,player]));

function lineupForRoles(pool, roles) {
  const available = pool.slice();
  const picked = roles.map(role => {
    const index = available.findIndex(player => player.position === slotPosition[role]);
    return index < 0 ? null : available.splice(index,1)[0];
  });
  return picked.map(player => player ?? available.shift() ?? null);
}

function reconciledOrder(order, formation, roster) {
  const roles = formations[formation].lines.flat();
  if (!order.length) {
    const priority = [...defaultOrder.map(id => roster.get(id)).filter(Boolean),
      ...[...roster.values()].filter(player => !defaultOrder.includes(player.id))];
    const xi = lineupForRoles(priority, roles).filter(Boolean).map(player => player.id);
    order = [...xi, ...priority.map(player => player.id).filter(id => !xi.includes(id))];
  }
  order = order.map(id => roster.has(id) ? id : null);
  const extras = [...roster.keys()].filter(id => !order.includes(id));
  order.push(...extras);
  while (order.length < firstReserve) order.push(null);
  for (let index = 0; index < firstReserve; index++) {
    if (order[index]) continue;
    const start = index < firstBench ? firstBench : firstReserve;
    const source = index < firstBench ? order.findIndex((id, at) =>
      at >= start && roster.get(id)?.position === slotPosition[roles[index]]) : -1;
    const replacement = source >= 0 ? source : order.findIndex((id, at) => at >= start && id);
    if (replacement >= 0) [order[index],order[replacement]] = [order[replacement],null];
  }
  order = [...order.slice(0,firstReserve), ...order.slice(firstReserve).filter(Boolean)];
  return order;
}

function reconcileTeamOrder() {
  const roster = availableTeam();
  teamOrder = reconciledOrder(teamOrder,chosenFormation,roster);
  return roster;
}

function updateSaveButton(roster) {
  const savedOrder = reconciledOrder(savedTeamSheet.order,savedTeamSheet.formation,roster);
  saveSheet.disabled = chosenFormation === savedTeamSheet.formation
    && teamOrder.length === savedOrder.length && teamOrder.every((id,index) => id === savedOrder[index]);
  const saveState = document.querySelector("#sheet-save-state");
  saveState.dataset.draft = String(!saveSheet.disabled);
  saveState.textContent = saveSheet.disabled ? "Lineup active" : "Unsaved changes";
}

function changeFormation(next) {
  if (!Object.hasOwn(formations,next)) return;
  const roster = reconcileTeamOrder();
  const previous = teamOrder.slice(0,firstBench).map(id => roster.get(id)).filter(Boolean);
  chosenFormation = next;
  teamOrder.splice(0,firstBench,...lineupForRoles(previous, formations[next].lines.flat()).map(p => p?.id ?? null));
  selectedSlot = null;
  sheetStatus.textContent = next + " selected. Save lineup to apply it.";
  renderTeamSheet();
}

function swapSelection(index) {
  const roster = reconcileTeamOrder();
  if (selectedSlot === index) {
    selectedSlot = null;
    sheetStatus.textContent = "Selection cleared.";
  } else if (selectedSlot === null) {
    if (!teamOrder[index]) return;
    selectedSlot = index;
    sheetStatus.textContent = roster.get(teamOrder[index]).name + " selected. Pick a second player to swap.";
  } else {
    const previous = selectedSlot;
    const first = roster.get(teamOrder[previous]);
    const second = roster.get(teamOrder[index]);
    if (!second && previous < firstBench) {
      sheetStatus.textContent = "Choose another player to keep a full starting XI.";
      return;
    }
    [teamOrder[previous],teamOrder[index]] = [teamOrder[index],teamOrder[previous]];
    selectedSlot = null;
    sheetStatus.textContent = (second ? first.name + " swapped with " + second.name + "."
      : first.name + " moved to the bench.") + " Save lineup to apply.";
  }
  renderTeamSheet();
  document.querySelector('[data-sheet-slot="' + index + '"]')?.focus();
}

function teamPlayerButton(index, player, role) {
  const button = document.createElement("button");
  button.type = "button";
  button.className = role ? "pitch-player" : "sheet-player";
  const natural = !role || player?.position === slotPosition[role];
  if (player && !natural) button.classList.add("out-of-role");
  button.dataset.sheetSlot = index;
  if (role) button.dataset.role = role;
  if (!player) button.dataset.empty = "true";
  button.setAttribute("aria-pressed", String(selectedSlot === index));
  button.setAttribute("aria-label", (player?.name ?? "Empty slot") + (role ? ", " + role : "")
    + (natural || !player ? "" : ", out of position"));
  const badge = document.createElement("span");
  badge.className = "sheet-role";
  badge.textContent = role ?? player?.position ?? "—";
  const name = document.createElement("strong");
  name.textContent = player?.name ?? "Empty slot";
  button.append(badge,name);
  button.addEventListener("click", () => swapSelection(index));
  return button;
}

function renderTeamSheet() {
  const roster = reconcileTeamOrder();
  updateSaveButton(roster);
  if (selectedSlot !== null && !teamOrder[selectedSlot]) selectedSlot = null;
  const crest = document.querySelector("#sheet-crest");
  if (!crest.firstChild) crest.append(clubCrest("Manchester United", "crest-large"));
  document.querySelector("#sheet-formation").textContent = chosenFormation;
  const field = document.createElement("div");
  field.className = "sheet-field";
  field.setAttribute("aria-hidden", "true");
  for (let side = 0; side < 2; side++) {
    const box = document.createElement("span");
    box.className = "sheet-box";
    field.append(box);
  }
  const shape = formations[chosenFormation];
  let index = 0;
  document.querySelector("#pitch-lineup").replaceChildren(field, ...shape.lines.map(line => {
    const row = document.createElement("div");
    row.className = "pitch-line";
    for (const role of line) {
      row.append(teamPlayerButton(index,roster.get(teamOrder[index]),role));
      index++;
    }
    return row;
  }));
  for (const [pool, start, end] of [["bench", firstBench, firstReserve], ["reserves", firstReserve, teamOrder.length]]) {
    const slots = teamOrder.slice(start, end);
    const entries = slots.map((id, offset) => teamPlayerButton(start + offset, roster.get(id)));
    document.querySelector("#sheet-" + pool).replaceChildren(...entries);
    const count = slots.filter(id => roster.has(id)).length;
    document.querySelector("#" + pool + "-count").textContent = pool === "bench" ? count + " / " + slots.length : count;
  }
  const player = roster.get(teamOrder[selectedSlot]);
  const details = document.querySelector("#sheet-player");
  const actions = document.querySelector("#sheet-actions");
  actions.replaceChildren();
  if (!player) {
    details.textContent = "Select a player to see their position and available actions.";
    return;
  }
  const role = shape.lines.flat()[selectedSlot];
  const pool = selectedSlot < firstBench ? "Starting XI" : selectedSlot < firstReserve ? "Bench" : "Reserves";
  const name = document.createElement("strong");
  name.className = "sheet-player-name";
  name.textContent = player.name;
  details.replaceChildren(name, document.createTextNode(
    (positions[player.position] ?? "Position unavailable") + " · " + pool
    + (role && player.position !== slotPosition[role] ? " · Out of position at " + role : "")
  ));
  if (activeTransferWindow()) {
    for (const [kind,label] of [["sale","Sell player"],["loan","Loan out"]]) {
      const link = document.createElement("a");
      link.className = "button";
      link.href = "#outgoing/" + kind + "/" + encodeURIComponent(player.id);
      link.textContent = label;
      actions.append(link);
    }
  }
}

function unitedMatchPlan() {
  const roster = availableTeam();
  const {formation,order} = savedTeamSheet;
  const applied = reconciledOrder(order,formation,roster);
  const lineup = applied.slice(0,firstBench).map(id => roster.get(id));
  const bench = applied.slice(firstBench,firstReserve).map(id => roster.get(id)).filter(Boolean);
  const shape = formations[formation];
  const roles = shape.lines.flat();
  const mismatches = lineup.filter((player,index) => player?.position !== slotPosition[roles[index]]).length;
  const keeper = lineup[roles.indexOf("GK")];
  const strength = lineup.reduce((sum,player) => sum + (player?.impact ?? startingPlayerImpact[player?.id] ?? 0.94),0) / 11;
  return {lineup,bench,formation,roles,
    attack:shape.attack * strength * (1 - 0.025 * mismatches),
    defence:shape.defence / strength * (1 + 0.025 * mismatches + (keeper?.position === "GK" ? 0 : 0.18))};
}

function makeUnitedSubstitutions(match) {
  const eligible = match.onPitch.map((player,index) => ({player,index}))
    .filter(({index}) => match.roles[index] !== "GK");
  const usedPositions = new Set();
  for (const substitute of match.bench) {
    if (match.subs.length === 3) break;
    const target = eligible.find(({index}) => !usedPositions.has(index)
      && slotPosition[match.roles[index]] === substitute.position);
    if (!target) continue;
    usedPositions.add(target.index);
    match.onPitch[target.index] = substitute;
    match.subs.push({in:substitute,out:target.player,minute:match.minute});
  }
}

saveSheet.addEventListener("click", () => {
  if (saveSheet.disabled) return;
  reconcileTeamOrder();
  savedTeamSheet = {formation:chosenFormation,order:teamOrder.slice()};
  let status = "Lineup saved for the next kick-off.";
  try {
    localStorage.setItem(teamSheetStorage, JSON.stringify(savedTeamSheet));
  } catch {
    status += " Browser storage is unavailable, so it will last for this session.";
  }
  selectedSlot = null;
  sheetStatus.textContent = status;
  renderTeamSheet();
});

formationControl.addEventListener("change", () => changeFormation(formationControl.value));
document.querySelector("#reset-sheet").addEventListener("click", () => {
  chosenFormation = "4-2-3-1";
  formationControl.value = chosenFormation;
  teamOrder = [];
  selectedSlot = null;
  sheetStatus.textContent = "Default lineup loaded as a draft. Save lineup to apply it.";
  renderTeamSheet();
});
