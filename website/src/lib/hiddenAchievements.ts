// The player-specific "Individual" achievements, retired from the website. Everything that computes
// them (and the exported data) is kept, so emptying this set brings them all back.
export const HIDDEN_ACHIEVEMENT_IDS = new Set([
  'jake-wizard',
  'margolis-graveyard',
  'pertman-wait',
  'noah-matthew',
  'justin-ratking',
  'justin-piedpiper',
  'ratbait',
  'max-zeus',
])

export function isShownAchievement(a: { id: string }): boolean {
  return !HIDDEN_ACHIEVEMENT_IDS.has(a.id)
}
