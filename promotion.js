// FC 27 starting budgets (Championship) and 2026/27 Transfermarkt squad totals, both in EUR millions.
// https://fifauteam.com/transfer-budget-list-fc-27-career-mode/
// https://www.transfermarkt.com/championship/teilnehmer/pokalwettbewerb/GB2/saison_id/2026
const fixedPromotions = Object.keys(promotionRosters);
const promotionBudgetInputs = [
  [15.94, 147.30],
  [50.58, 315.85],
  [52.65, 369.60],
];
const promotionSpendingHistory = Object.fromEntries(fixedPromotions.map((club, index) => {
  const [careerBudget, squadValue] = promotionBudgetInputs[index];
  return [club, {
    january: [],
    summerEurMillions: Math.max(careerBudget, clubSpendingHistory["Hull City"].summerEurMillions),
    squadValueGbpMillions: squadValue * poundsPerEuro,
  }];
}));

// Card motifs take their colours and detailing from the 2026/27 home kits.
Object.assign(clubBranding, {
  "Middlesbrough": ["MID", "#E22119", "#D8AB56"],
  "Wolverhampton Wanderers": ["WOL", "#FDB913", "#231F20"],
  "West Ham United": ["WHU", "#7A263A", "#1BB1E7"],
});
for (const [club, id] of fixedPromotions.map((club, index) => [club, [369, 380, 371][index]])) {
  clubCrestUrls[club] = "https://a.espncdn.com/i/teamlogos/soccer/500/" + id + ".png";
}
Object.assign(homeKitThemes, {
  // https://www.youtube.com/watch?v=yAOLHV4hCRY
  "Middlesbrough": {base:"#B91D20", trim:"#D8AB56", motif:"repeating-linear-gradient(103deg, transparent 0 18px, #e8b861 19px 20px, #8c1217 21px 32px)", opacity:0.38},
  // https://www.wolves.co.uk/news/club/20260604-wolves-unveil-landmark-150th-anniversary-home-kit/
  "Wolverhampton Wanderers": {base:"#E9A52B", trim:"#231F20", motif:"repeating-linear-gradient(45deg, transparent 0 11px, #7d4d1d55 12px 13px, transparent 14px 23px), repeating-linear-gradient(-45deg, transparent 0 11px, #7d4d1d55 12px 13px, transparent 14px 23px)", opacity:0.65},
  // https://www.whufc.com/en/news/go-behind-the-scenes-of-our-2026-27-home-kit-launch
  "West Ham United": {base:"#711F37", trim:"#89CEE5", motif:"linear-gradient(115deg, transparent 0 76%, #79c6e2 77% 92%, #4a1427 93%)", opacity:0.63},
});
