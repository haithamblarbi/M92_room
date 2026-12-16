/** A win is credited only when a game handler explicitly reports a winning event. */
export function isWinningResult(result) {
  return Boolean(result && typeof result === 'object' && result.won === true);
}

export function createWin(message, winner) {
  return { message: String(message ?? ''), won: true, winner: String(winner ?? '') };
}
