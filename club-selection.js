const clubGrid = document.querySelector("#club-grid");
const resumeCareer = document.querySelector("#resume-career");
const resumeClub = document.querySelector("#resume-club");
const careerFeedback = document.querySelector("#career-feedback");
let displayedSave = null;
let enteringCareer = false;

function refreshCareerPicker() {
  enteringCareer = false;
  clubGrid.removeAttribute("aria-busy");
  clubGrid.querySelector("[data-selected]")?.removeAttribute("data-selected");
  careerFeedback.textContent = "";
  resumeCareer.hidden = true;
  try {
    displayedSave = localStorage.getItem(seasonSaveKey);
    if (displayedSave === null) return;
    const save = parseSeasonSave(displayedSave);
    const club = save.managedClub ?? originalManagedClub;
    resumeClub.textContent = club;
    resumeCareer.hidden = false;
  } catch {
    if (displayedSave !== null) careerFeedback.textContent = "The saved career could not be opened.";
  }
}

function startCareer(club, card) {
  if (enteringCareer) return;
  try {
    const currentSave = localStorage.getItem(seasonSaveKey);
    if (currentSave !== displayedSave) {
      refreshCareerPicker();
      careerFeedback.textContent = "The saved career changed in another tab. Select a club again or resume the save.";
      return;
    }
    if (currentSave !== null) {
      if (!window.confirm("Start a new career with " + club + "? This replaces the career saved in this browser.")) return;
      localStorage.removeItem(seasonSaveKey);
    }
  } catch {
    if (displayedSave !== null) {
      careerFeedback.textContent = "The browser could not replace your saved career.";
      return;
    }
  }

  enteringCareer = true;
  card.setAttribute("data-selected", "");
  clubGrid.setAttribute("aria-busy", "true");
  careerFeedback.textContent = "Opening " + club + "…";
  location.assign("career.html?club=" + encodeURIComponent(club) + "#calendar");
}

clubGrid.replaceChildren(...careerClubs.map(club => {
  const card = document.createElement("button");
  card.type = "button";
  card.className = "club-choice";
  if (["Everton", "Liverpool", "Nottingham Forest"].includes(club)) card.dataset.crestOutline = "light";
  applyHomeKit(card, club, "--card-kit");
  const name = document.createElement("strong");
  name.textContent = club;
  const arrow = document.createElement("span");
  arrow.textContent = "→";
  arrow.setAttribute("aria-hidden", "true");
  card.append(clubCrest(club), name, arrow);
  card.addEventListener("click", () => startCareer(club, card));
  return card;
}));
refreshCareerPicker();
window.addEventListener("pageshow", refreshCareerPicker);
