const budgetForm = document.querySelector("#budget-form");
const budgetMode = document.querySelector("#budget-mode");
const januaryInput = document.querySelector("#custom-january");
const summerInput = document.querySelector("#custom-summer");
const budgetMessage = document.querySelector("#budget-message");
const budgetFormat = new Intl.NumberFormat("en-GB", {maximumFractionDigits:2});
const budgetLabel = amount => "£" + budgetFormat.format(amount) + "m";

const clubBudgets = new Map(Object.entries(clubSpendingHistory).map(([club, history]) => {
  const summer = history.summer.slice().sort((a,b) => a - b)[1];
  const januaryAverage = history.january.reduce((total, amount) => total + amount, 0) / history.january.length;
  return [club, {
    january:Math.round(0.7 * januaryAverage + 0.3 * 0.2 * summer),
    summer:Math.round(summer),
  }];
}));
let budgetPlan = {...clubBudgets.get("Manchester United"), mode:"realistic"};

function renderBudgetSettings() {
  const custom = budgetMode.value === "custom";
  document.querySelector("#custom-budgets").hidden = !custom;
  januaryInput.disabled = !custom || signed;
  summerInput.disabled = !custom || signed;
  budgetMode.disabled = signed;
  document.querySelector("#save-budget").disabled = signed;
  document.querySelector("#active-budget-plan").textContent =
    (budgetPlan.mode === "realistic" ? "Realistic" : "Custom")
    + " · January " + budgetLabel(budgetPlan.january) + " · Summer " + budgetLabel(budgetPlan.summer);
  if (signed) budgetMessage.textContent = "Budget settings are locked after your first completed deal.";
}

budgetMode.addEventListener("change", renderBudgetSettings);
budgetForm.addEventListener("submit", event => {
  event.preventDefault();
  if (signed) return;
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
    for (const value of [club,budgetLabel(plan.january),budgetLabel(plan.summer)]) {
      row.insertCell().textContent = value;
    }
    return row;
  }));
  renderBudgetSettings();
}
