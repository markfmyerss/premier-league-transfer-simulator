const budgetForm = document.querySelector("#budget-form");
const budgetMode = document.querySelector("#budget-mode");
const januaryInput = document.querySelector("#custom-january");
const summerInput = document.querySelector("#custom-summer");
const budgetMessage = document.querySelector("#budget-message");
const budgetFormat = new Intl.NumberFormat("en-GB", {maximumFractionDigits:2});
const budgetLabel = amount => "£" + budgetFormat.format(amount) + "m";

const averageSpending = amounts => amounts.reduce((total, amount) => total + amount, 0) / amounts.length;
const promotedJanuaryAverage = averageSpending(promotedJanuarySpending);
const clubBudgets = new Map(Object.entries(clubSpendingHistory).map(([club, history]) => {
  const fcSummer = Math.round(history.summerEurMillions * poundsPerEuro);
  const januaryAverage = history.january.length ? averageSpending(history.january) : promotedJanuaryAverage;
  const historicalJanuary = Math.round(Math.max(promotedJanuaryAverage, 0.7 * januaryAverage + 0.06 * fcSummer));
  const trialAnnual = 0.12 * history.squadValueGbpMillions;
  const trialSummer = 0.75 * trialAnnual;
  const position = history.priorPosition;
  const trialJanuary = 0.25 * trialAnnual * (position <= 3 || position >= 17 ? 1.25 : 0.75);
  const januaryBase = 0.7 * historicalJanuary + 0.3 * trialJanuary;
  const summerBalance = history.summerBalanceEurMillions * poundsPerEuro;
  // Net spend reduces January room. Keep the lower bound playable and
  // limit how much of a summer sales surplus carries into January.
  const adjusted = Math.max(januaryBase * 0.5, Math.min(januaryBase * 1.25, januaryBase + 0.1 * summerBalance));
  return [club, {
    january:Math.round(Math.max(5, adjusted)),
    summer:Math.round(0.75 * fcSummer + 0.25 * trialSummer),
    summerBalance,
  }];
}));
let budgetPlan = {...clubBudgets.get("Manchester United"), mode:"realistic"};

function renderBudgetSettings() {
  const custom = budgetMode.value === "custom";
  const locked = signed || outgoingDeals.length > 0;
  document.querySelector("#custom-budgets").hidden = !custom;
  januaryInput.disabled = !custom || locked;
  summerInput.disabled = !custom || locked;
  budgetMode.disabled = locked;
  document.querySelector("#save-budget").disabled = locked;
  document.querySelector("#active-budget-plan").textContent =
    (budgetPlan.mode === "realistic" ? "Realistic" : "Custom")
    + " · January " + budgetLabel(budgetPlan.january) + " · Summer " + budgetLabel(budgetPlan.summer);
  if (locked) budgetMessage.textContent = "Budget settings are locked after your first completed deal.";
}

budgetMode.addEventListener("change", renderBudgetSettings);
budgetForm.addEventListener("submit", event => {
  event.preventDefault();
  if (signed || outgoingDeals.length > 0) return;
  if (budgetMode.value === "custom") {
    const january = januaryInput.valueAsNumber;
    const summer = summerInput.valueAsNumber;
    if (![january,summer].every(amount => Number.isFinite(amount) && amount >= 0
      && Number.isSafeInteger(Math.round(amount * 1e6)))) {
      budgetMessage.textContent = "Enter a non-negative amount for each window.";
      return;
    }
    budgetPlan = {january,summer,mode:"custom"};
  } else {
    budgetPlan = {...clubBudgets.get("Manchester United"),mode:"realistic"};
  }
  budget = budgetPlan[atEnd ? "summer" : "january"];
  showDate();
  renderBudgetSettings();
  budgetMessage.textContent = "Budget settings applied.";
});

function initializeBudgets() {
  const unitedBudget = clubBudgets.get("Manchester United");
  budget = unitedBudget.january;
  januaryInput.value = unitedBudget.january;
  summerInput.value = unitedBudget.summer;
  const table = document.querySelector("#club-budgets");
  table.replaceChildren(...[...clubBudgets].sort(([a],[b]) => a.localeCompare(b)).map(([club, plan]) => {
    const row = document.createElement("tr");
    if (club === "Manchester United") row.className = "united";
    const balance = budgetLabel(Math.round(Math.abs(plan.summerBalance))) + (plan.summerBalance < 0 ? " net spent" : " net sales");
    for (const value of [club,budgetLabel(plan.january),budgetLabel(plan.summer),balance]) {
      row.insertCell().textContent = value;
    }
    return row;
  }));
  renderBudgetSettings();
}
