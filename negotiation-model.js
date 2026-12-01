// Fees use integer pounds. Presets round to the nearest £1,000.
function transferOfferFee(marketValue, multiplier) {
  return Math.max(1000, Math.round(marketValue * multiplier / 1000) * 1000);
}

function sellerTerms({ marketValue, age, daysRemaining, playingShare }) {
  let ratio = 0.98;
  const reasons = [];
  const adjust = (amount, reason) => {
    ratio += amount;
    reasons.push(reason);
  };

  const star = marketValue >= 75000000;
  if (star) adjust(0.16, "The player is one of the club’s most valuable assets.");
  if (playingShare >= 0.65) adjust(star ? 0.09 : 0.07, "He plays regularly for the selling club.");
  if (playingShare != null && playingShare < 0.25) adjust(-0.10, "He has had limited league minutes.");
  if (age != null && age >= 30) adjust(-0.08, "The club is open to selling an older player.");
  if (daysRemaining != null && daysRemaining <= 210) {
    adjust(star ? -0.10 : -0.16, "His contract is due to end within about seven months.");
  } else if (daysRemaining != null && daysRemaining <= 390) {
    adjust(-0.07, "He has around a year left on his contract.");
  }
  const minimum = transferOfferFee(marketValue, Math.max(0.6, Math.min(1.3, ratio)));
  return {minimum,reasons};
}
