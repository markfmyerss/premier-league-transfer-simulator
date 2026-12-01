// Dates and kickoff times are ISO strings. The caller supplies verified
// competition and window dates, plus the match simulation model.
export function startSeasonSave({ asOf, fixtures, windows, snapshotId }) {
  const start = Date.parse(asOf);
  if (!Number.isFinite(start) || !snapshotId) {
    throw new Error("A save needs a starting timestamp and squad snapshot.");
  }

  const remainingWindows = windows
    .filter(window => Date.parse(window.closesAt) > start)
    .sort((a, b) => Date.parse(a.opensAt) - Date.parse(b.opensAt));
  const activeWindow = remainingWindows.find(window => Date.parse(window.opensAt) <= start);
  return {
    snapshotId,
    asOf,
    activeWindow: activeWindow ?? null,
    remainingWindows: remainingWindows.filter(window => window !== activeWindow),
    fixtures: fixtures.map(fixture => ({
      ...fixture,
      result: fixture.result ? { ...fixture.result } : null,
    })),
  };
}

export function advanceToNextWindow(save, simulateMatch) {
  if (save.activeWindow) {
    throw new Error("Finish the active transfer window before advancing.");
  }

  const [nextWindow, ...remainingWindows] = save.remainingWindows;
  if (!nextWindow) {
    throw new Error("No future transfer window is configured.");
  }

  const cutoff = Date.parse(nextWindow.opensAt);
  const results = new Map();
  const unresolved = save.fixtures
    .filter(fixture => !fixture.result && Date.parse(fixture.kickoffAt) < cutoff)
    .sort((a, b) => Date.parse(a.kickoffAt) - Date.parse(b.kickoffAt));

  for (const fixture of unresolved) {
    results.set(fixture.id, { ...simulateMatch(fixture), source: "simulated" });
  }

  return {
    ...save,
    asOf: nextWindow.opensAt,
    activeWindow: nextWindow,
    remainingWindows,
    fixtures: save.fixtures.map(fixture => (
      results.has(fixture.id) ? { ...fixture, result: results.get(fixture.id) } : fixture
    )),
  };
}

// Fixtures played during a window are resolved on the next advance, using
// the game state supplied to the match model by the caller.
export function finishTransferWindow(save) {
  if (!save.activeWindow) {
    throw new Error("There is no active transfer window.");
  }

  return { ...save, activeWindow: null };
}
