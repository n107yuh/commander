// Ports computeAchievementCatalog/achievementEarnedDates from the Mac app's
// Achievements.swift so the website can show a player's or commander's FULL
// achievement catalog (earned + unearned) with progress text and unlock
// dates, not just the compact earned-only list the export already carries.
// Everything here is derived purely from already-exported GameData — no
// export shape changes needed, since perGameTriggeredAchievements already
// bakes the keyword/note-matched achievements (Pacifist, 52 Pickup, the
// player-specific jokes, etc.) into each participant's triggeredAchievements
// for every game.
import type { GameData, ParticipantData } from './types'
import { formatDuration, participantsWithCommander } from './format'
import { isShownAchievement } from './hiddenAchievements'

export interface CatalogAchievement {
  id: string
  title: string
  description: string
  category: string
  progress: string
  isEarned: boolean
  earnedDate: string | null
  tally?: number
  wheel?: { segments: string[]; completed: string[] }
}

interface Dated {
  date: string
  game: GameData
  part: ParticipantData
}

const WUBRG = ['W', 'U', 'B', 'R', 'G']

// Mirrors dualCombosPerColor/triCombosPerColor in the Mac app's Achievements.swift: which base
// color a combo belongs to, used to derive the 5-segment wheel display from the raw set of won
// combo keys (a segment is "complete" only once every combo containing that color is won).
const DUAL_COMBOS_PER_COLOR: Record<string, string[]> = {
  W: ['WU', 'WB', 'WR', 'WG'],
  U: ['WU', 'UB', 'UR', 'UG'],
  B: ['WB', 'UB', 'BR', 'BG'],
  R: ['WR', 'UR', 'BR', 'RG'],
  G: ['WG', 'UG', 'BG', 'RG'],
}
const TRI_COMBOS_PER_COLOR: Record<string, string[]> = {
  W: ['WUB', 'WUR', 'WUG', 'WBR', 'WBG', 'WRG'],
  U: ['WUB', 'WUR', 'WUG', 'UBR', 'UBG', 'URG'],
  B: ['WUB', 'WBR', 'WBG', 'UBR', 'UBG', 'BRG'],
  R: ['WUR', 'WBR', 'WRG', 'UBR', 'URG', 'BRG'],
  G: ['WUG', 'WBG', 'WRG', 'UBG', 'URG', 'BRG'],
}
function completedColorSegments(won: Set<string>, table: Record<string, string[]>): string[] {
  return Object.entries(table).filter(([, combos]) => combos.every(c => won.has(c))).map(([color]) => color)
}

function playerParticipations(games: GameData[], playerName: string): Dated[] {
  const result: Dated[] = []
  for (const game of games) {
    const part = game.participants.find(p => p.playerName === playerName)
    if (part) result.push({ date: game.date, game, part })
  }
  return result
}

function commanderParticipations(games: GameData[], commanderName: string): Dated[] {
  const result: Dated[] = []
  for (const game of games) {
    // One entry per pilot — two players can use the same commander in a game.
    for (const part of participantsWithCommander(game.participants, commanderName)) {
      result.push({ date: game.date, game, part })
    }
  }
  return result
}

function comboKey(part: ParticipantData): string | null {
  const names = [part.commanderName, part.partnerCommanderName].filter((n): n is string => !!n).sort()
  return names.length > 0 ? names.join('+') : null
}

function triggeredInfo(asc: Dated[], id: string): { count: number; firstDate: string | null } {
  let count = 0
  let firstDate: string | null = null
  for (const x of asc) {
    if (x.part.triggeredAchievements.some(a => a.id === id)) {
      count++
      if (!firstDate) firstDate = x.date
    }
  }
  return { count, firstDate }
}

// Sums every "<number> rat damage" mention in a game's notes, mirroring ratDamageInNotes in the Mac
// app's Achievements.swift — a fixed numeric pattern, not one of the editable phrase triggers.
function ratDamageInNotes(notes: string): number {
  let total = 0
  for (const m of Array.from(notes.matchAll(/(\d+)\s*rat\s*damage/gi))) total += parseInt(m[1], 10)
  return total
}

// Sums every "<number> rat damage to/on <name>" mention, keyed by lowercased victim name — e.g.
// "12 rat damage to Noah" attributes 12 to "noah". Mirrors ratDamageTakenPerVictim in the Mac
// app's Achievements.swift, used for Rat Bait (whoever's taken the most, excluding Justin).
function ratDamageTakenPerVictim(notes: string): Record<string, number> {
  const totals: Record<string, number> = {}
  for (const m of Array.from(notes.matchAll(/(\d+)\s*rat\s*damage\s*(?:to|on)\s+(\w+)/gi))) {
    const name = m[2].toLowerCase()
    totals[name] = (totals[name] ?? 0) + parseInt(m[1], 10)
  }
  return totals
}

// Planeswalker ults this player used in one game's notes, mirroring planeswalkerUlts in the Mac
// app's Achievements.swift using the DEFAULT trigger phrases ("{name} ult'ed with {X} planeswalkers",
// "{name} used {X} planeswalker ults"). The app's phrases are editable in Settings, so this live
// total (used only for the progress text) can drift if they're customized — whether the badge
// itself is earned always comes from the app-computed triggeredAchievements.
function planeswalkerUltsInNotes(notes: string, playerName: string): number {
  if (!playerName) return 0
  const text = notes.replace(/\u2019/g, "'")
  const name = playerName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  let total = 0
  for (const pattern of [
    new RegExp(`${name}\\s+ult'ed\\s+with\\s+(\\d+)\\s+planeswalker`, 'gi'),
    new RegExp(`${name}\\s+used\\s+(\\d+)\\s+planeswalker\\s+ult`, 'gi'),
  ]) {
    for (const m of Array.from(text.matchAll(pattern))) total += parseInt(m[1], 10)
  }
  return total
}

function clean(progress: string): string {
  return progress.endsWith('.') ? progress.slice(0, -1) : progress
}

function ownDurations(asc: Dated[], winning: boolean): { date: string; duration: number }[] {
  return asc
    .filter(x => x.part.didWin === winning && x.game.durationSeconds && x.game.durationSeconds > 0)
    .map(x => ({ date: x.date, duration: x.game.durationSeconds as number }))
}

// Turns played stops increasing once a player is eliminated, so it lives on the participant
// (not the game) — Blitzkrieg/Snail's Pace only look at winners' turn counts.
function ownTurnsToWin(asc: Dated[]): { date: string; duration: number }[] {
  return asc
    .filter(x => x.part.didWin && x.part.turnsPlayed > 0)
    .map(x => ({ date: x.date, duration: x.part.turnsPlayed }))
}

function recordAchievement(
  id: string, title: string, description: string,
  mineList: { date: string; duration: number }[], record: number | null, pick: 'min' | 'max',
  myFormat: (s: number) => string, recordFormat: (s: number) => string, bothFormat: (mine: number, rec: number) => string,
  noMyData: string, noAnyData: string,
): CatalogAchievement {
  const mine = mineList.length
    ? mineList.reduce((best, x) => (pick === 'min' ? x.duration < best.duration : x.duration > best.duration) ? x : best)
    : null
  let isEarned = false, progress: string, earnedDate: string | null = null
  if (mine && record != null) {
    if (Math.abs(mine.duration - record) < 1) { isEarned = true; progress = myFormat(mine.duration); earnedDate = mine.date }
    else { isEarned = false; progress = bothFormat(mine.duration, record) }
  } else if (!mine && record != null) {
    isEarned = false; progress = `${noMyData} ${recordFormat(record)}`
  } else if (mine && record == null) {
    isEarned = true; progress = myFormat(mine.duration); earnedDate = mine.date
  } else {
    isEarned = false; progress = noAnyData
  }
  return { id, title, description, category: 'Speed & Endurance', isEarned, progress, earnedDate }
}

// Shared engine behind both computePlayerAchievementCatalog and
// computeCommanderAchievementCatalog, mirroring computeAchievementCatalog's
// showPlayerAchievements branch in the Mac app: player-only sections
// (Pacifist/Fly On The Wall/52 Pickup/Nice/Hat Trick, Connoisseur/Loyal
// Pilot, color mastery, the named personal jokes) are swapped for the
// commander-only Popular Commander achievement.
function buildCatalog(games: GameData[], asc: Dated[], desc: Dated[], playerName: string | null): CatalogAchievement[] {
  const showPlayerOnly = playerName !== null
  const result: CatalogAchievement[] = []

  // Win/loss/games milestone tiers
  const wins = asc.filter(x => x.part.didWin)
  const losses = asc.filter(x => !x.part.didWin)
  for (const n of [5, 10, 25, 50]) {
    const earned = wins.length >= n
    result.push({
      id: `wins-${n}`, title: `${n} Wins`, description: `Win ${n} games.`, category: 'Win Milestones',
      isEarned: earned, progress: earned ? 'Unlocked' : `${wins.length} of ${n} wins`,
      earnedDate: earned ? wins[n - 1].date : null,
    })
  }
  for (const n of [5, 10, 25, 50]) {
    const earned = losses.length >= n
    result.push({
      id: `losses-${n}`, title: `${n} Losses`, description: `Lose ${n} games.`, category: 'Loss Milestones',
      isEarned: earned, progress: earned ? 'Unlocked' : `${losses.length} of ${n} losses`,
      earnedDate: earned ? losses[n - 1].date : null,
    })
  }

  // Streaks
  let curWin = 0
  for (const x of desc) { if (x.part.didWin) curWin++; else break }
  let curLoss = 0
  for (const x of desc) { if (!x.part.didWin) curLoss++; else break }
  const curWinStart = curWin > 0 ? desc[curWin - 1].date : null
  const curLossStart = curLoss > 0 ? desc[curLoss - 1].date : null

  let bestWin = 0, bestWinDate: string | null = null, runWin = 0
  let bestLoss = 0, bestLossDate: string | null = null, runLoss = 0
  let hattrickDate: string | null = null
  for (const x of asc) {
    if (x.part.didWin) {
      runWin++; runLoss = 0
      if (runWin > bestWin) { bestWin = runWin; bestWinDate = x.date }
      if (runWin >= 3 && !hattrickDate) hattrickDate = x.date
    } else {
      runLoss++; runWin = 0
      if (runLoss > bestLoss) { bestLoss = runLoss; bestLossDate = x.date }
    }
  }

  result.push({
    id: 'winstreak', title: 'Win Streak', description: 'Consecutive wins since the last loss.', category: 'Streaks',
    isEarned: curWin > 0, progress: curWin > 0 ? `${curWin} wins in a row` : 'No active win streak.', earnedDate: curWinStart,
    tally: curWin,
  })
  result.push({
    id: 'bestwinstreak', title: 'Best Win Streak', description: 'The longest winning streak ever.', category: 'Streaks',
    isEarned: bestWin > 0, progress: bestWin > 0 ? `${bestWin} wins in a row (all time)` : 'No wins yet.', earnedDate: bestWinDate,
    tally: bestWin,
  })
  result.push({
    id: 'lossstreak', title: 'Loss Streak', description: 'Consecutive losses since the last win.', category: 'Streaks',
    isEarned: curLoss > 0, progress: curLoss > 0 ? `${curLoss} losses in a row` : 'No active loss streak.', earnedDate: curLossStart,
    tally: curLoss,
  })
  result.push({
    id: 'bestlossstreak', title: 'Worst Loss Streak', description: 'The longest losing streak ever.', category: 'Streaks',
    isEarned: bestLoss > 0, progress: bestLoss > 0 ? `${bestLoss} losses in a row (all time)` : 'No losses yet.', earnedDate: bestLossDate,
    tally: bestLoss,
  })

  // Speed & endurance — pod-wide context: every game has both a winner and
  // losers, so the pod's quickest-win and quickest-loss records are both just
  // the minimum duration across all games (same for the longest/marathon record).
  const podDurations = games.map(g => g.durationSeconds).filter((d): d is number => !!d && d > 0)
  const podQuickest = podDurations.length ? Math.min(...podDurations) : null
  const podLongest = podDurations.length ? Math.max(...podDurations) : null

  result.push(recordAchievement(
    'quickwin', 'Quickest Win', "Win the pod's fastest game on record.",
    ownDurations(asc, true), podQuickest, 'min',
    s => `Won in ${formatDuration(s)}`, s => `Record: ${formatDuration(s)}`,
    (m, r) => `Best: ${formatDuration(m)} • Record: ${formatDuration(r)}`,
    'No timed wins yet.', 'No timed games yet.',
  ))
  result.push(recordAchievement(
    'quickloss', 'Quickest Loss', "Lose the pod's fastest game on record.",
    ownDurations(asc, false), podQuickest, 'min',
    s => `Lost in ${formatDuration(s)}`, s => `Record: ${formatDuration(s)}`,
    (m, r) => `Best: ${formatDuration(m)} • Record: ${formatDuration(r)}`,
    'No timed losses yet.', 'No timed games yet.',
  ))
  result.push(recordAchievement(
    'marathonwinner', 'Marathon Winner', "Win the pod's longest game on record.",
    ownDurations(asc, true), podLongest, 'max',
    s => `Won a ${formatDuration(s)} game`, s => `Record: ${formatDuration(s)}`,
    (m, r) => `Longest win: ${formatDuration(m)} • Record: ${formatDuration(r)}`,
    'No timed wins yet.', 'No timed games yet.',
  ))
  result.push(recordAchievement(
    'marathonsurvivor', 'Marathon Defeat', "Lose the pod's longest game on record.",
    ownDurations(asc, false), podLongest, 'max',
    s => `Defeated in a ${formatDuration(s)} game`, s => `Record: ${formatDuration(s)}`,
    (m, r) => `Longest loss: ${formatDuration(m)} • Record: ${formatDuration(r)}`,
    'No timed losses yet.', 'No timed games yet.',
  ))

  const podTurns = games.flatMap(g => g.participants.filter(p => p.didWin && p.turnsPlayed > 0).map(p => p.turnsPlayed))
  const podFewestTurns = podTurns.length ? Math.min(...podTurns) : null
  const podMostTurns = podTurns.length ? Math.max(...podTurns) : null

  result.push(recordAchievement(
    'blitzkrieg', 'Blitzkrieg', "Win a game in the fewest turns on record.",
    ownTurnsToWin(asc), podFewestTurns, 'min',
    n => `Won in ${n} turn${n === 1 ? '' : 's'}`, n => `Record: ${n} turn${n === 1 ? '' : 's'}`,
    (m, r) => `Your best: ${m} turns • Record: ${r} turns`,
    'No turn counts recorded yet.', 'No turn counts recorded yet.',
  ))
  result.push(recordAchievement(
    'snailpace', "Snail's Pace", "Win a game in the most turns on record.",
    ownTurnsToWin(asc), podMostTurns, 'max',
    n => `Won in ${n} turns`, n => `Record: ${n} turns`,
    (m, r) => `Your longest win: ${m} turns • Record: ${r} turns`,
    'No turn counts recorded yet.', 'No turn counts recorded yet.',
  ))

  // Format / Champion
  const digi = triggeredInfo(asc, 'digitalchampion')
  const irl = triggeredInfo(asc, 'irlchampion')
  result.push({
    id: 'digitalchampion', title: 'Digital Champion', description: 'Win a remote game.', category: 'Format & Champion',
    isEarned: digi.count > 0, progress: digi.count > 0 ? `Earned ${digi.count} time${digi.count === 1 ? '' : 's'}` : 'Win a remote game.',
    earnedDate: digi.firstDate,
  })
  result.push({
    id: 'irlchampion', title: 'IRL Champion', description: 'Win an in-person game.', category: 'Format & Champion',
    isEarned: irl.count > 0, progress: irl.count > 0 ? `Earned ${irl.count} time${irl.count === 1 ? '' : 's'}` : 'Win an in-person game.',
    earnedDate: irl.firstDate,
  })
  const diplomatEarned = digi.count > 0 && irl.count > 0
  const diplomatDate = diplomatEarned && digi.firstDate && irl.firstDate
    ? (digi.firstDate > irl.firstDate ? digi.firstDate : irl.firstDate) : null
  result.push({
    id: 'formatdiplomat', title: 'Format Diplomat', description: 'Win in both in-person and remote games.', category: 'Format & Champion',
    isEarned: diplomatEarned,
    progress: diplomatEarned ? 'Unlocked' : `Need wins in both formats (${digi.count > 0 ? '✓' : '✗'} remote, ${irl.count > 0 ? '✓' : '✗'} in-person).`,
    earnedDate: diplomatDate,
  })

  let lastInPerson: boolean | null = null, lastRemote: boolean | null = null
  let ultimateCount = 0, ultimateDate: string | null = null
  for (const x of asc) {
    const wasUltimate = lastInPerson === true && lastRemote === true
    if (x.game.isInPerson) lastInPerson = x.part.didWin
    else lastRemote = x.part.didWin
    const isUltimate = lastInPerson === true && lastRemote === true
    if (isUltimate && !wasUltimate) { ultimateCount++; ultimateDate = x.date }
  }
  result.push({
    id: 'ultimatechampion', title: 'Ultimate Champion', description: 'Simultaneously hold the Digichampion and IRLchampion crowns.', category: 'Format & Champion',
    isEarned: ultimateCount > 0,
    progress: ultimateCount > 0 ? `Earned ${ultimateCount} time${ultimateCount === 1 ? '' : 's'}` : 'Simultaneously hold the crown for both formats.',
    earnedDate: ultimateDate,
  })

  // You Get A Stars — won a 5-player ("star" format) game.
  const starFormatWins = asc.filter(x => x.part.didWin && x.game.participants.length === 5)
  result.push({
    id: 'starformat', title: 'You Get A Stars', description: 'Win a 5-player "Star" game.', category: 'Format & Champion',
    isEarned: starFormatWins.length > 0,
    progress: starFormatWins.length > 0 ? `Earned ${starFormatWins.length} time${starFormatWins.length === 1 ? '' : 's'}` : 'Win a 5-player "Star" game.',
    earnedDate: starFormatWins.length > 0 ? starFormatWins[0].date : null,
  })

  // Partners in Crime-mander — won a 6-player ("Partners" format) game.
  const partnersFormatWins = asc.filter(x => x.part.didWin && x.game.participants.length === 6)
  result.push({
    id: 'partnersformat', title: 'Partners in Crime-mander', description: 'Win a 6-player "Partners" game.', category: 'Format & Champion',
    isEarned: partnersFormatWins.length > 0,
    progress: partnersFormatWins.length > 0 ? `Earned ${partnersFormatWins.length} time${partnersFormatWins.length === 1 ? '' : 's'}` : 'Win a 6-player game.',
    earnedDate: partnersFormatWins.length > 0 ? partnersFormatWins[0].date : null,
  })

  // Game moments (per-game triggered / note-matched) — Pacifist/Fly On The
  // Wall/52 Pickup/Nice are player-only, same as the Mac app.
  const moments: { id: string; title: string; description: string; prompt: string }[] = [
    { id: 'nat20-win', title: 'Critical Success', description: 'Roll a natural 20 at the start of the game and win.', prompt: 'Roll a nat 20 and win the game.' },
    { id: 'nat20-loss', title: 'Rolled Well, Played Poorly', description: 'Roll a natural 20 at the start of the game and still lose.', prompt: 'Roll a nat 20 and lose anyway.' },
    { id: 'nat1-win', title: 'Cursed But Clutch', description: 'Roll a natural 1 at the start of the game and still win.', prompt: 'Roll a nat 1 and win anyway.' },
    { id: 'nat1-loss', title: 'Critical Failure', description: 'Roll a natural 1 at the start of the game and lose.', prompt: 'Roll a nat 1 and lose.' },
    { id: 'solring1-win', title: 'Sol Ring, GG', description: 'Play Sol Ring on turn 1 and win the game.', prompt: 'Play a turn-1 Sol Ring and win.' },
    { id: 'solring1-loss', title: "Sol Ring Wasn't Enough", description: 'Play Sol Ring on turn 1 and still lose.', prompt: 'Play a turn-1 Sol Ring and lose anyway.' },
    // Pacifist and Fly On The Wall are checked per-participation (whoever
    // piloted that game), so unlike 52 Pickup/Nice below they apply equally
    // to commander catalogs, not just player ones.
    { id: 'pacifist', title: 'Pacifist', description: 'Play an entire game without attacking another player.', prompt: 'Play a game without attacking anyone.' },
    { id: 'flyonthewall', title: 'Fly On The Wall', description: 'Play an entire game without dealing any damage.', prompt: 'Play a game without dealing any damage.' },
    { id: 'firstblood', title: 'First Blood', description: 'Win a game after going first.', prompt: 'Win a game going first.' },
    { id: 'comefrombehind', title: 'Come From Behind', description: 'Win a game after going last.', prompt: 'Win from the last turn position.' },
    { id: 'botchedit', title: 'Botched It', description: 'Go first but finish last.', prompt: 'Go first and finish last.' },
    { id: 'wentlast', title: 'Doomed From The Start', description: 'Go last and finish last.', prompt: 'Go last and finish last.' },
    ...(showPlayerOnly ? [
      { id: 'nice', title: 'Nice', description: 'Win a game with exactly 69 life remaining.', prompt: 'Win a game with 69 life remaining.' },
    ] : []),
    { id: 'dickswidth', title: "A Dick's Width", description: 'Win a game with only 1 life remaining.', prompt: 'Win a game with 1 life left.' },
    { id: 'infinitecombo', title: 'And In That Moment...', description: 'Pull off an infinite combo in a game.', prompt: 'Pull off an infinite combo.' },
    { id: 'flawlessvictory', title: 'Flawless Victory', description: 'Win a game without taking any damage.', prompt: 'Win without taking damage.' },
    { id: 'negativelife', title: 'Dead Man Walking', description: 'Win a game with a negative life total.', prompt: 'Win a game at negative life.' },
    ...(showPlayerOnly ? [
      { id: '52pickup', title: 'Oops, Butterfingers', description: 'Drop your cards on the floor.', prompt: 'Drop your cards on the floor.' },
    ] : []),
  ]
  for (const m of moments) {
    const info = triggeredInfo(asc, m.id)
    result.push({
      id: m.id, title: m.title, description: m.description, category: 'Game Moments',
      isEarned: info.count > 0, progress: info.count > 0 ? `Earned ${info.count} time${info.count === 1 ? '' : 's'}` : m.prompt,
      earnedDate: info.firstDate,
    })
  }

  // Unlimited Power! — unlocked by any planeswalker ult; progress shows the lifetime total, like
  // Pied Piper's rat damage. The badge itself (isEarned/earnedDate) comes from triggeredAchievements.
  const ultInfo = triggeredInfo(asc, 'planeswalkerult')
  const lifetimeUlts = asc.reduce((sum, x) => sum + planeswalkerUltsInNotes(x.game.notes, x.part.playerName), 0)
  result.push({
    id: 'planeswalkerult', title: 'Unlimited Power!', description: "Use a planeswalker's ultimate ability.", category: 'Game Moments',
    isEarned: ultInfo.count > 0,
    progress: ultInfo.count > 0
      ? `${Math.max(lifetimeUlts, ultInfo.count)} planeswalker ult${Math.max(lifetimeUlts, ultInfo.count) === 1 ? '' : 's'} used`
      : "Use a planeswalker's ultimate.",
    earnedDate: ultInfo.firstDate,
  })

  // Win Conditions — unusual ways a game gets won or lost.
  const winConditions: { id: string; title: string; description: string; prompt: string }[] = [
    { id: 'commanderdamagekill', title: 'Commander Keen', description: 'Eliminate another player with 21+ commander damage.', prompt: 'Kill someone with commander damage.' },
    { id: 'commanderdamagedeath', title: "Life Totals Don't Matter", description: 'Get eliminated by 21+ commander damage.', prompt: 'Get eliminated by commander damage.' },
    { id: 'milledkill', title: "Milled 'em To A Pulp", description: 'Eliminate another player by milling out their deck.', prompt: 'Mill someone out of cards.' },
    { id: 'milleddeath', title: 'Library Card: Declined', description: 'Get eliminated by being milled out of cards.', prompt: 'Get milled out of cards.' },
    { id: 'poisonkill', title: 'Assassino!', description: 'Eliminate another player with 10 poison counters.', prompt: 'Kill someone with 10 poison counters.' },
    { id: 'poisondeath', title: 'Inconceivable!', description: 'Get eliminated by 10 poison counters.', prompt: 'Get eliminated by 10 poison counters.' },
    { id: 'loophole', title: 'Loophole', description: "Win a game via a card's alternate win condition.", prompt: 'Win via an alternate win condition.' },
    { id: 'totalannihilation', title: 'Total Annihilation', description: 'Win a game by defeating every other player yourself.', prompt: 'Defeat every other player yourself.' },
    { id: 'commanderinchief', title: 'Commander in Chief', description: 'Win a game by defeating every other player with commander damage.', prompt: 'Defeat every other player with commander damage.' },
  ]
  for (const m of winConditions) {
    const info = triggeredInfo(asc, m.id)
    result.push({
      id: m.id, title: m.title, description: m.description, category: 'Win Conditions',
      isEarned: info.count > 0, progress: info.count > 0 ? `Earned ${info.count} time${info.count === 1 ? '' : 's'}` : m.prompt,
      earnedDate: info.firstDate,
    })
  }

  if (showPlayerOnly) {
    result.push({
      id: 'hattrick', title: 'Hat Trick', description: 'Win three games in a row.', category: 'Streaks',
      isEarned: bestWin >= 3,
      progress: bestWin >= 3 ? `Unlocked (best streak: ${bestWin})` : bestWin === 0 ? 'No win streak yet.' : `Best win streak: ${bestWin} of 3`,
      earnedDate: hattrickDate,
    })
  }

  // Veteran tiers
  for (const n of [25, 50, 75, 100]) {
    const earned = asc.length >= n
    result.push({
      id: `games-${n}`, title: `${n} Games`, description: `Play ${n} total games.`, category: 'Veteran',
      isEarned: earned, progress: earned ? 'Unlocked' : `${asc.length} of ${n} games`,
      earnedDate: earned ? asc[n - 1].date : null,
    })
  }

  // Veteran tiers — lifetime total turns played
  let cumulativeTurns = 0
  const turnMilestoneDates: Record<number, string> = {}
  for (const x of asc) {
    cumulativeTurns += Math.max(x.part.turnsPlayed, 0)
    for (const n of [100, 250, 500, 1000]) {
      if (cumulativeTurns >= n && !(n in turnMilestoneDates)) turnMilestoneDates[n] = x.date
    }
  }
  for (const n of [100, 250, 500, 1000]) {
    const earned = cumulativeTurns >= n
    result.push({
      id: `turns-${n}`, title: `${n} Turns`, description: `Play ${n} total turns.`, category: 'Veteran',
      isEarned: earned, progress: earned ? 'Unlocked' : `${cumulativeTurns} of ${n} turns`,
      earnedDate: earned ? turnMilestoneDates[n] : null,
    })
  }

  if (showPlayerOnly) {
    // Connoisseur / Loyal Pilot
    let connoisseurDate: string | null = null
    const seenCombos = new Set<string>()
    for (const x of asc) {
      const key = comboKey(x.part)
      if (!key) continue
      seenCombos.add(key)
      if (!connoisseurDate && seenCombos.size >= 5) connoisseurDate = x.date
    }
    result.push({
      id: 'connoisseur', title: 'Connoisseur', description: 'Play 5+ distinct commanders.', category: 'Commanders',
      isEarned: seenCombos.size >= 5, progress: seenCombos.size >= 5 ? `Unlocked (${seenCombos.size} commanders)` : `${seenCombos.size} of 5 distinct commanders`,
      earnedDate: connoisseurDate,
    })

    let loyalDate: string | null = null
    let loyalAchieved = false
    const comboCounts: Record<string, number> = {}
    for (const x of asc) {
      const key = comboKey(x.part)
      if (!key) continue
      comboCounts[key] = (comboCounts[key] ?? 0) + 1
      if (!loyalAchieved && comboCounts[key] >= 10) { loyalAchieved = true; loyalDate = x.date }
    }
    const loyalMax = Object.values(comboCounts).reduce((max, n) => Math.max(max, n), 0)
    result.push({
      id: 'loyalpilot', title: 'Loyal Pilot', description: 'Play the same commander 10+ times.', category: 'Commanders',
      isEarned: loyalMax >= 10, progress: loyalMax >= 10 ? `Unlocked (${loyalMax} games)` : `${loyalMax} games with favorite commander`,
      earnedDate: loyalDate,
    })

    // Color mastery
    const mono = new Set<string>(), dual = new Set<string>(), tri = new Set<string>()
    let monoDate: string | null = null, dualDate: string | null = null, triDate: string | null = null, rainbowDate: string | null = null
    for (const x of asc) {
      if (!x.part.didWin || !x.part.resolvedColorIdentity) continue
      const colors = x.part.resolvedColorIdentity.filter(c => WUBRG.includes(c))
      const key = WUBRG.filter(c => colors.includes(c)).join('')
      if (colors.length === 5 && !rainbowDate) rainbowDate = x.date
      switch (colors.length) {
        case 0: mono.add('C'); break
        case 1: mono.add(key); break
        case 2: dual.add(key); break
        case 3: tri.add(key); break
        default: break
      }
      if (mono.size === 6 && !monoDate) monoDate = x.date
      if (dual.size === 10 && !dualDate) dualDate = x.date
      if (tri.size === 10 && !triDate) triDate = x.date
    }
    result.push({
      id: 'monomaster', title: 'Mono-Master', description: 'Win with a commander of each of the 6 mono-color identities (W/U/B/R/G/Colorless).', category: 'Color Mastery',
      isEarned: mono.size === 6, progress: mono.size === 6 ? 'Unlocked' : `${mono.size} of 6 mono-color identities won`,
      earnedDate: monoDate,
      wheel: { segments: ['W', 'U', 'B', 'R', 'G', 'C'], completed: Array.from(mono) },
    })
    result.push({
      id: 'dualmaster', title: 'Dual-Master', description: 'Win with all 10 dual-color commander combinations.', category: 'Color Mastery',
      isEarned: dual.size === 10, progress: dual.size === 10 ? 'Unlocked (all 10 combos)' : `${dual.size} of 10 dual-color combinations won`,
      earnedDate: dualDate,
      wheel: { segments: WUBRG, completed: completedColorSegments(dual, DUAL_COMBOS_PER_COLOR) },
    })
    result.push({
      id: 'trimaster', title: 'Tri-Master', description: 'Win with all 10 tri-color commander combinations.', category: 'Color Mastery',
      isEarned: tri.size === 10, progress: tri.size === 10 ? 'Unlocked (all 10 combos)' : `${tri.size} of 10 tri-color combinations won`,
      earnedDate: triDate,
      wheel: { segments: WUBRG, completed: completedColorSegments(tri, TRI_COMBOS_PER_COLOR) },
    })
    result.push({
      id: 'tastetherainbow', title: 'Taste the Rainbow', description: 'Win a game with a 5-color (WUBRG) commander.', category: 'Color Mastery',
      isEarned: !!rainbowDate, progress: rainbowDate ? 'Unlocked' : 'Win with a 5-color commander.',
      earnedDate: rainbowDate,
      wheel: { segments: WUBRG, completed: rainbowDate ? WUBRG : [] },
    })

    // Player-specific achievements — only shown for the matching player, same as the Mac app.
    const lowerName = (playerName as string).toLowerCase()
    const personal: { match: string; id: string; title: string; description: string }[] = [
      { match: 'jake', id: 'jake-wizard', title: 'Wizard, You Shall Not Cast', description: "Jake doesn't cast a spell in his first three turns." },
      { match: 'margolis', id: 'margolis-graveyard', title: 'Graveyard!?', description: 'Margolis mixes up his hand and graveyard.' },
      { match: 'pertman', id: 'pertman-wait', title: 'WAIT!', description: 'Pertman yells "wait" after his turn more than once in a single game.' },
      { match: 'noah', id: 'noah-matthew', title: '404 Error: Thumb Not Found', description: 'Matthew wakes up and ruins the last game of the evening.' },
      { match: 'max', id: 'max-zeus', title: 'Look What the Zeus Dragged In', description: 'Max graces the table with his presence.' },
    ]
    for (const p of personal) {
      if (!lowerName.includes(p.match)) continue
      const info = triggeredInfo(asc, p.id)
      result.push({
        id: p.id, title: p.title, description: p.description, category: 'Individual',
        isEarned: info.count > 0, progress: info.count > 0 ? `Earned ${info.count} time${info.count === 1 ? '' : 's'}` : 'Not yet earned.',
        earnedDate: info.firstDate,
      })
    }

    // Rat King (countable — earns again every game, not just the first) / Pied Piper
    // (cumulative lifetime total). isEarned/earnedDate/count come from the app-computed
    // triggeredAchievements like everything else, but progress is computed live here from
    // notes text for a richer readout.
    if (lowerName.includes('justin')) {
      let bestGame = 0, lifetimeRat = 0
      for (const x of asc) {
        const gameTotal = ratDamageInNotes(x.game.notes)
        bestGame = Math.max(bestGame, gameTotal)
        lifetimeRat += gameTotal
      }
      const ratKingInfo = triggeredInfo(asc, 'justin-ratking')
      result.push({
        id: 'justin-ratking', title: 'Rat King', description: 'Deal 100+ rat damage in a single game.', category: 'Individual',
        isEarned: ratKingInfo.count > 0,
        progress: ratKingInfo.count > 0 ? `Earned ${ratKingInfo.count} time${ratKingInfo.count === 1 ? '' : 's'}` : `${bestGame} of 100 rat damage in a single game`,
        earnedDate: ratKingInfo.firstDate,
      })
      const piedPiperInfo = triggeredInfo(asc, 'justin-piedpiper')
      result.push({
        id: 'justin-piedpiper', title: 'Pied Piper', description: 'Deal 10,000 total rat damage across all games.', category: 'Individual',
        isEarned: piedPiperInfo.count > 0,
        progress: piedPiperInfo.count > 0 ? `Unlocked (${lifetimeRat} lifetime rat damage)` : `${lifetimeRat} of 10,000 lifetime rat damage`,
        earnedDate: piedPiperInfo.firstDate,
      })
    }

    // Rat Bait — earnable by anyone except Justin (he's the one dealing rat damage, never
    // taking it). A cross-player cumulative comparison, so unlike Rat King/Pied Piper this is
    // recomputed directly from every game's notes rather than trusting triggeredAchievements —
    // there's no per-player pod record to defer to on the app side for a brand-new achievement.
    if (!lowerName.includes('justin')) {
      const takenTotals: Record<string, number> = {}
      for (const g of games) {
        for (const [name, dmg] of Object.entries(ratDamageTakenPerVictim(g.notes))) {
          if (name.includes('justin')) continue
          takenTotals[name] = (takenTotals[name] ?? 0) + dmg
        }
      }
      const mine = takenTotals[lowerName] ?? 0
      const recordVal = Object.values(takenTotals).length ? Math.max(...Object.values(takenTotals)) : 0
      const isHolder = mine > 0 && mine === recordVal
      let mostRecentDate: string | null = null
      for (const x of asc) {
        if (ratDamageTakenPerVictim(x.game.notes)[lowerName]) mostRecentDate = x.date
      }
      result.push({
        id: 'ratbait', title: 'Rat Bait', description: 'Take the most collective rat damage across all games.', category: 'Individual',
        isEarned: isHolder,
        progress: isHolder ? `Unlocked (${mine} lifetime rat damage taken)` : mine > 0 ? `${mine} rat damage taken • Record: ${recordVal}` : 'No rat damage taken yet.',
        earnedDate: isHolder ? mostRecentDate : null,
      })
    }
  } else {
    // Popular Commander — commander-only, based on distinct pilots.
    let popularDate: string | null = null
    const seenPilots = new Set<string>()
    for (const x of asc) {
      seenPilots.add(x.part.playerName)
      if (!popularDate && seenPilots.size >= 3) popularDate = x.date
    }
    result.push({
      id: 'popularcommander', title: 'Popular Commander', description: 'Be piloted by 3+ different players.', category: 'Commanders',
      isEarned: seenPilots.size >= 3, progress: seenPilots.size >= 3 ? `Unlocked (${seenPilots.size} pilots)` : `${seenPilots.size} of 3 distinct pilots`,
      earnedDate: popularDate,
    })
  }

  return result.filter(isShownAchievement).map(a => ({ ...a, progress: clean(a.progress) }))
}

export function computePlayerAchievementCatalog(games: GameData[], playerName: string): CatalogAchievement[] {
  const asc = [...playerParticipations(games, playerName)].sort((a, b) => a.date.localeCompare(b.date))
  const desc = [...asc].sort((a, b) => b.date.localeCompare(a.date))
  return buildCatalog(games, asc, desc, playerName)
}

export function computeCommanderAchievementCatalog(games: GameData[], commanderName: string): CatalogAchievement[] {
  const asc = [...commanderParticipations(games, commanderName)].sort((a, b) => a.date.localeCompare(b.date))
  const desc = [...asc].sort((a, b) => b.date.localeCompare(a.date))
  return buildCatalog(games, asc, desc, null)
}

// Static reference list of every achievement type, for the standalone
// /achievements catalog page — titles/descriptions only, no per-player state.
const ALL_ACHIEVEMENT_REFERENCE: { id: string; title: string; description: string; category: string }[] = [
  ...[5, 10, 25, 50].map(n => ({ id: `wins-${n}`, title: `${n} Wins`, description: `Win ${n} games.`, category: 'Win Milestones' })),
  ...[5, 10, 25, 50].map(n => ({ id: `losses-${n}`, title: `${n} Losses`, description: `Lose ${n} games.`, category: 'Loss Milestones' })),
  { id: 'winstreak', title: 'Win Streak', description: 'Consecutive wins since the last loss.', category: 'Streaks' },
  { id: 'bestwinstreak', title: 'Best Win Streak', description: 'The longest winning streak ever.', category: 'Streaks' },
  { id: 'lossstreak', title: 'Loss Streak', description: 'Consecutive losses since the last win.', category: 'Streaks' },
  { id: 'bestlossstreak', title: 'Worst Loss Streak', description: 'The longest losing streak ever.', category: 'Streaks' },
  { id: 'hattrick', title: 'Hat Trick', description: 'Win three games in a row.', category: 'Streaks' },
  { id: 'quickwin', title: 'Quickest Win', description: "Win the pod's fastest game on record.", category: 'Speed & Endurance' },
  { id: 'quickloss', title: 'Quickest Loss', description: "Lose the pod's fastest game on record.", category: 'Speed & Endurance' },
  { id: 'marathonwinner', title: 'Marathon Winner', description: "Win the pod's longest game on record.", category: 'Speed & Endurance' },
  { id: 'marathonsurvivor', title: 'Marathon Defeat', description: "Lose the pod's longest game on record.", category: 'Speed & Endurance' },
  { id: 'blitzkrieg', title: 'Blitzkrieg', description: "Win a game in the fewest turns on record.", category: 'Speed & Endurance' },
  { id: 'snailpace', title: "Snail's Pace", description: "Win a game in the most turns on record.", category: 'Speed & Endurance' },
  { id: 'digitalchampion', title: 'Digital Champion', description: 'Win a remote game.', category: 'Format & Champion' },
  { id: 'irlchampion', title: 'IRL Champion', description: 'Win an in-person game.', category: 'Format & Champion' },
  { id: 'formatdiplomat', title: 'Format Diplomat', description: 'Win in both in-person and remote games.', category: 'Format & Champion' },
  { id: 'ultimatechampion', title: 'Ultimate Champion', description: 'Simultaneously hold the Digichampion and IRLchampion crowns.', category: 'Format & Champion' },
  { id: 'starformat', title: 'You Get A Stars', description: 'Win a 5-player "Star" game.', category: 'Format & Champion' },
  { id: 'partnersformat', title: 'Partners in Crime-mander', description: 'Win a 6-player "Partners" game.', category: 'Format & Champion' },
  { id: 'nat20-win', title: 'Critical Success', description: 'Roll a natural 20 at the start of the game and win.', category: 'Game Moments' },
  { id: 'nat20-loss', title: 'Rolled Well, Played Poorly', description: 'Roll a natural 20 at the start of the game and still lose.', category: 'Game Moments' },
  { id: 'nat1-win', title: 'Cursed But Clutch', description: 'Roll a natural 1 at the start of the game and still win.', category: 'Game Moments' },
  { id: 'nat1-loss', title: 'Critical Failure', description: 'Roll a natural 1 at the start of the game and lose.', category: 'Game Moments' },
  { id: 'solring1-win', title: 'Sol Ring, GG', description: 'Play Sol Ring on turn 1 and win the game.', category: 'Game Moments' },
  { id: 'solring1-loss', title: "Sol Ring Wasn't Enough", description: 'Play Sol Ring on turn 1 and still lose.', category: 'Game Moments' },
  { id: 'pacifist', title: 'Pacifist', description: 'Play an entire game without attacking another player.', category: 'Game Moments' },
  { id: 'flyonthewall', title: 'Fly On The Wall', description: 'Play an entire game without dealing any damage.', category: 'Game Moments' },
  { id: 'firstblood', title: 'First Blood', description: 'Win a game after going first.', category: 'Game Moments' },
  { id: 'comefrombehind', title: 'Come From Behind', description: 'Win a game after going last.', category: 'Game Moments' },
  { id: 'botchedit', title: 'Botched It', description: 'Go first but finish last.', category: 'Game Moments' },
  { id: 'wentlast', title: 'Doomed From The Start', description: 'Go last and finish last.', category: 'Game Moments' },
  { id: 'nice', title: 'Nice', description: 'Win a game with exactly 69 life remaining.', category: 'Game Moments' },
  { id: 'dickswidth', title: "A Dick's Width", description: 'Win a game with only 1 life remaining.', category: 'Game Moments' },
  { id: 'flawlessvictory', title: 'Flawless Victory', description: 'Win a game without taking any damage.', category: 'Game Moments' },
  { id: 'infinitecombo', title: 'And In That Moment...', description: 'Pull off an infinite combo in a game.', category: 'Game Moments' },
  { id: 'negativelife', title: 'Dead Man Walking', description: 'Win a game with a negative life total.', category: 'Game Moments' },
  { id: 'planeswalkerult', title: 'Unlimited Power!', description: "Use a planeswalker's ultimate ability.", category: 'Game Moments' },
  { id: '52pickup', title: 'Oops, Butterfingers', description: 'Drop your cards on the floor.', category: 'Game Moments' },
  { id: 'commanderdamagekill', title: 'Commander Keen', description: 'Eliminate another player with 21+ commander damage.', category: 'Win Conditions' },
  { id: 'commanderdamagedeath', title: "Life Totals Don't Matter", description: 'Get eliminated by 21+ commander damage.', category: 'Win Conditions' },
  { id: 'milledkill', title: "Milled 'em To A Pulp", description: 'Eliminate another player by milling out their deck.', category: 'Win Conditions' },
  { id: 'milleddeath', title: 'Library Card: Declined', description: 'Get eliminated by being milled out of cards.', category: 'Win Conditions' },
  { id: 'poisonkill', title: 'Assassino!', description: 'Eliminate another player with 10 poison counters.', category: 'Win Conditions' },
  { id: 'poisondeath', title: 'Inconceivable!', description: 'Get eliminated by 10 poison counters.', category: 'Win Conditions' },
  { id: 'loophole', title: 'Loophole', description: "Win a game via a card's alternate win condition.", category: 'Win Conditions' },
  { id: 'totalannihilation', title: 'Total Annihilation', description: 'Win a game by defeating every other player yourself.', category: 'Win Conditions' },
  { id: 'commanderinchief', title: 'Commander in Chief', description: 'Win a game by defeating every other player with commander damage.', category: 'Win Conditions' },
  ...[25, 50, 75, 100].map(n => ({ id: `games-${n}`, title: `${n} Games`, description: `Play ${n} total games.`, category: 'Veteran' })),
  ...[100, 250, 500, 1000].map(n => ({ id: `turns-${n}`, title: `${n} Turns`, description: `Play ${n} total turns.`, category: 'Veteran' })),
  { id: 'connoisseur', title: 'Connoisseur', description: 'Play 5+ distinct commanders.', category: 'Commanders' },
  { id: 'loyalpilot', title: 'Loyal Pilot', description: 'Play the same commander 10+ times.', category: 'Commanders' },
  { id: 'popularcommander', title: 'Popular Commander', description: 'Be piloted by 3+ different players.', category: 'Commanders' },
  { id: 'monomaster', title: 'Mono-Master', description: 'Win with a commander of each of the 6 mono-color identities (W/U/B/R/G/Colorless).', category: 'Color Mastery' },
  { id: 'dualmaster', title: 'Dual-Master', description: 'Win with all 10 dual-color commander combinations.', category: 'Color Mastery' },
  { id: 'trimaster', title: 'Tri-Master', description: 'Win with all 10 tri-color commander combinations.', category: 'Color Mastery' },
  { id: 'tastetherainbow', title: 'Taste the Rainbow', description: 'Win a game with a 5-color (WUBRG) commander.', category: 'Color Mastery' },
  { id: 'jake-wizard', title: 'Wizard, You Shall Not Cast', description: "Jake doesn't cast a spell in his first three turns.", category: 'Individual' },
  { id: 'margolis-graveyard', title: 'Graveyard!?', description: 'Margolis mixes up his hand and graveyard.', category: 'Individual' },
  { id: 'pertman-wait', title: 'WAIT!', description: 'Pertman yells "wait" after his turn more than once in a single game.', category: 'Individual' },
  { id: 'noah-matthew', title: '404 Error: Thumb Not Found', description: 'Matthew wakes up and ruins the last game of the evening.', category: 'Individual' },
  { id: 'justin-ratking', title: 'Rat King', description: 'Deal 100+ rat damage in a single game.', category: 'Individual' },
  { id: 'justin-piedpiper', title: 'Pied Piper', description: 'Deal 10,000 total rat damage across all games.', category: 'Individual' },
  { id: 'ratbait', title: 'Rat Bait', description: 'Take the most collective rat damage across all games.', category: 'Individual' },
  { id: 'max-zeus', title: 'Look What the Zeus Dragged In', description: 'Max graces the table with his presence.', category: 'Individual' },
]

export const ACHIEVEMENT_REFERENCE = ALL_ACHIEVEMENT_REFERENCE.filter(isShownAchievement)
