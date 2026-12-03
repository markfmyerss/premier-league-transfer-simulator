function matchLength(match) {
  return 90 + (match.firstStoppage ?? 0) + (match.secondStoppage ?? 0);
}

function matchHalfEnd(match) {
  return 45 + (match.firstStoppage ?? 0);
}

function matchClockMinute(match) {
  const minute = match.minute;
  if (minute > 45 && minute <= matchHalfEnd(match)) return "45+" + (minute - 45) + "′";
  const regular = minute > matchHalfEnd(match) ? minute - (match.firstStoppage ?? 0) : minute;
  return regular > 90 ? "90+" + (regular - 90) + "′" : regular + "′";
}

function matchEventMinute(event) {
  return event.clock ?? event.minute + "′";
}

function matchClockStatus(match) {
  if (match.minute >= matchLength(match)) return "Full time";
  if (match.minute === matchHalfEnd(match)) return "Half-time";
  return match.minute ? matchClockMinute(match) : "Kick-off";
}

function goalSideForMinute(home, away, duration, chance, sideDraw) {
  const total = home + away;
  return total > 0 && chance < -Math.expm1(-total / duration) ? Number(sideDraw >= home / total) : null;
}
