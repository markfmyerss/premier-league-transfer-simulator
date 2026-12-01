/**
 * Produce a seller's opening range in GBP from an editable, dated baseline.
 * Missing contract information leaves the baseline untouched on that factor.
 * The factors are game assumptions and can be tuned against comparable deals.
 */
export function askingPrice(valuation, context = {}) {
  const { lowGbp, highGbp, asOf } = valuation;
  if (!Number.isFinite(lowGbp) || !Number.isFinite(highGbp)
    || lowGbp < 0 || highGbp < lowGbp || !Number.isFinite(Date.parse(asOf))) {
    throw new Error("A valuation needs an ordered GBP range and an as-of date.");
  }

  const adjustments = [];
  const { contractMonths, keyStarter, replacementAvailable, daysLeft, relegated } = context;
  if (contractMonths != null) {
    if (!Number.isFinite(contractMonths) || contractMonths < 0) {
      throw new Error("Contract months must be non-negative.");
    }
    if (contractMonths === 0) {
      return {
        lowGbp: 0,
        highGbp: 0,
        reasons: ["The contract has expired. Negotiate directly with the player."],
      };
    }
    if (contractMonths <= 12) adjustments.push([0.8, "The player is in the final year of his contract."]);
    if (contractMonths >= 36) adjustments.push([1.1, "The player has at least three years left on his contract."]);
  }

  if (keyStarter) adjustments.push([1.15, "The player is a key starter."]);
  if (replacementAvailable === false) {
    adjustments.push([1.15, "The selling club has no ready replacement."]);
    if (daysLeft >= 0 && daysLeft <= 7) {
      adjustments.push([1.1, "The deadline leaves little time to find a replacement."]);
    }
  }
  if (relegated) adjustments.push([0.85, "Relegation makes the seller more open to offers."]);

  const multiplier = adjustments.reduce((price, [factor]) => price * factor, 1);
  const round = value => Math.round(value * multiplier / 10_000) * 10_000;
  return {
    lowGbp: round(lowGbp),
    highGbp: round(highGbp),
    reasons: adjustments.map(([, reason]) => reason),
  };
}
