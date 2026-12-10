import { cache } from 'react'
import fs from 'fs'
import path from 'path'
import type { ExportData, GameData, PlayerData } from './types'
import { commanderLabel, participantsWithCommander } from './format'
import { isShownAchievement } from './hiddenAchievements'

export { formatWinRate, formatDate, formatTime, formatDuration, commanderLabel, placementLabel, participantsWithCommander } from './format'

export const loadData = cache((): ExportData => {
  try {
    const filePath = path.join(process.cwd(), 'public', 'data', 'export.json')
    const raw = fs.readFileSync(filePath, 'utf-8')
    const data = JSON.parse(raw) as ExportData
    // Drop retired achievements here so no page (pills included) has to know about them.
    for (const player of data.players) player.achievements = player.achievements.filter(isShownAchievement)
    for (const game of data.games) {
      for (const p of game.participants) p.triggeredAchievements = p.triggeredAchievements.filter(isShownAchievement)
    }
    return data
  } catch {
    return { exportedAt: '', players: [], commanders: [], games: [] }
  }
})

export function getPlayerGames(games: GameData[], playerName: string): GameData[] {
  return games.filter(g => g.participants.some(p => p.playerName === playerName))
}

export function getCommanderGames(games: GameData[], commanderName: string): GameData[] {
  return games.filter(g =>
    g.participants.some(p =>
      p.commanderName === commanderName || p.partnerCommanderName === commanderName
    )
  )
}

// Mirrors currentStreak(in:winning:) in the Mac app's Achievements.swift: sort by
// date descending (most recent first) and count consecutive matches from the start.
function currentStreak(games: GameData[], playerName: string, winning: boolean): number {
  const sorted = getPlayerGames(games, playerName).sort((a, b) => b.date.localeCompare(a.date))
  let streak = 0
  for (const game of sorted) {
    const part = game.participants.find(p => p.playerName === playerName)
    if (!part) continue
    if (part.didWin !== winning) break
    streak++
  }
  return streak
}

export function currentWinStreak(games: GameData[], playerName: string): number {
  return currentStreak(games, playerName, true)
}

export function currentLossStreak(games: GameData[], playerName: string): number {
  return currentStreak(games, playerName, false)
}

const WUBRG = ['W', 'U', 'B', 'R', 'G']

export const MONO_COMBOS = ['W', 'U', 'B', 'R', 'G', 'C']
export const DUAL_COMBOS = ['WU', 'WB', 'WR', 'WG', 'UB', 'UR', 'UG', 'BR', 'BG', 'RG']
export const TRI_COMBOS = ['WUB', 'WUR', 'WUG', 'WBR', 'WBG', 'WRG', 'UBR', 'UBG', 'URG', 'BRG']

export interface ColorMasteryProgress {
  mono: Set<string>
  dual: Set<string>
  tri: Set<string>
  fiveColor: boolean
  // combo key -> every distinct commander (or partner pairing) that has won with
  // that color identity, comma-separated in order of first win. Extends the Mac
  // app's firstWinningCommanderByComboKey(in:) (Achievements.swift), which only
  // records the single first winner per combo — the website shows all of them.
  comboCommander: Record<string, string>
}

// Mirrors wonColorCombinations(in:) in the Mac app's Achievements.swift: for each
// win, classify the resolved color identity by size into mono/dual/tri combo keys
// (WUBRG-ordered). Games with unresolved color identity (no Scryfall data at all)
// are skipped, same as the Mac app.
export function colorMasteryProgress(games: GameData[], playerName: string): ColorMasteryProgress {
  const mono = new Set<string>()
  const dual = new Set<string>()
  const tri = new Set<string>()
  let fiveColor = false
  const comboCommanders: Record<string, string[]> = {}

  // Oldest first, so commanders are listed in the order they first won the combo.
  const sortedAsc = getPlayerGames(games, playerName).sort((a, b) => a.date.localeCompare(b.date))

  for (const game of sortedAsc) {
    const part = game.participants.find(p => p.playerName === playerName)
    if (!part || !part.didWin || !part.resolvedColorIdentity) continue
    const colors = part.resolvedColorIdentity.filter(c => WUBRG.includes(c))
    const key = WUBRG.filter(c => colors.includes(c)).join('')
    let bucketKey: string | null = null
    switch (colors.length) {
      case 0: mono.add('C'); bucketKey = 'C'; break
      case 1: mono.add(key); bucketKey = key; break
      case 2: dual.add(key); bucketKey = key; break
      case 3: tri.add(key); bucketKey = key; break
      case 5: fiveColor = true; bucketKey = key; break
      default: break
    }
    if (bucketKey) {
      const label = commanderLabel(part)
      const list = comboCommanders[bucketKey] ?? (comboCommanders[bucketKey] = [])
      if (!list.includes(label)) list.push(label)
    }
  }

  const comboCommander: Record<string, string> = {}
  for (const [key, labels] of Object.entries(comboCommanders)) {
    comboCommander[key] = labels.join(' | ')
  }

  return { mono, dual, tri, fiveColor, comboCommander }
}

export interface HeadToHeadEntry {
  opponent: string
  gamesTogether: number
  myWins: number
  theirWins: number
}

// For every other player who has shared a pod with playerName, tally games
// played together and how many of those each side won. In free-for-all
// Commander a third player can win a game both were in, so myWins + theirWins
// don't necessarily sum to gamesTogether.
export function headToHead(games: GameData[], playerName: string): HeadToHeadEntry[] {
  const stats: Record<string, HeadToHeadEntry> = {}
  for (const game of games) {
    const me = game.participants.find(p => p.playerName === playerName)
    if (!me) continue
    for (const opp of game.participants) {
      if (opp.playerName === playerName) continue
      if (!stats[opp.playerName]) {
        stats[opp.playerName] = { opponent: opp.playerName, gamesTogether: 0, myWins: 0, theirWins: 0 }
      }
      stats[opp.playerName].gamesTogether++
      if (me.didWin) stats[opp.playerName].myWins++
      if (opp.didWin) stats[opp.playerName].theirWins++
    }
  }
  const winRate = (h: HeadToHeadEntry) => h.gamesTogether > 0 ? h.myWins / h.gamesTogether : 0
  return Object.values(stats).sort((a, b) =>
    winRate(b) - winRate(a) || b.gamesTogether - a.gamesTogether || a.opponent.localeCompare(b.opponent)
  )
}

export interface PlacementStats {
  // 0-indexed placement (0 = 1st) -> number of times finished there.
  counts: Record<number, number>
  maxPlacement: number
  averagePlacement: number | null
}

// Mirrors Stats_placementCounts/Stats_averagePlacement in the Mac app's Stats.swift.
// Placement 0 doubles as both "1st place" and "not recorded" (the SwiftData default),
// so a game only counts if some participant in it has placement > 0 — that's the only
// way to tell a game where placements were actually tracked from one where they weren't.
export function playerPlacementStats(games: GameData[], playerName: string): PlacementStats {
  return placementStatsFor(games, p => p.playerName === playerName)
}

// Same as playerPlacementStats, for a commander — counts games where it was the primary or the
// partner commander, mirroring MTGCommander.placementCounts (which uses allParticipations).
export function commanderPlacementStats(games: GameData[], commanderName: string): PlacementStats {
  return placementStatsFor(games, p => p.commanderName === commanderName || p.partnerCommanderName === commanderName)
}

export interface PilotPlacementEntry {
  pilot: string
  // Games with recorded placements that this pilot played the commander in.
  games: number
  stats: PlacementStats
}

// A commander's placements split by who piloted it, most-played pilot first. Only games with
// recorded placement data count, same as commanderPlacementStats.
export function commanderPlacementsByPilot(games: GameData[], commanderName: string): PilotPlacementEntry[] {
  const isCommander = (p: GameData['participants'][number]) =>
    p.commanderName === commanderName || p.partnerCommanderName === commanderName
  const pilots = new Set<string>()
  for (const g of games) {
    if (!g.participants.some(p => p.placement > 0)) continue
    for (const part of participantsWithCommander(g.participants, commanderName)) {
      if (part.playerName) pilots.add(part.playerName)
    }
  }
  return Array.from(pilots)
    .map(pilot => {
      const stats = placementStatsFor(games, p => isCommander(p) && p.playerName === pilot)
      return { pilot, games: Object.values(stats.counts).reduce((a, b) => a + b, 0), stats }
    })
    .sort((a, b) => b.games - a.games || a.pilot.localeCompare(b.pilot))
}

function placementStatsFor(games: GameData[], isMine: (p: GameData['participants'][number]) => boolean): PlacementStats {
  const withPlacementData = games.filter(g => g.participants.some(p => p.placement > 0))
  const mine = withPlacementData
    // filter, not find: two players can pilot the same commander in one game (e.g. both on Atraxa).
    .flatMap(g => g.participants.filter(isMine))

  const counts: Record<number, number> = {}
  for (const p of mine) {
    counts[p.placement] = (counts[p.placement] ?? 0) + 1
  }
  const maxPlacement = mine.length ? Math.max(...mine.map(p => p.placement)) : 0
  const averagePlacement = mine.length
    ? mine.reduce((sum, p) => sum + p.placement + 1, 0) / mine.length
    : null

  return { counts, maxPlacement, averagePlacement }
}

export interface PlayerCountEntry {
  playerCount: number
  wins: number
  losses: number
  games: number
  winRate: number
}

// Mirrors Stats_playerCountBreakdown in the Mac app's Stats.swift: win rate
// sliced by how many players were in the game, since a 1v1 and a 5-player
// free-for-all are very different games to win.
export function winRateByPlayerCount(games: GameData[], playerName: string): PlayerCountEntry[] {
  const tally: Record<number, { wins: number; losses: number }> = {}
  for (const game of games) {
    const part = game.participants.find(p => p.playerName === playerName)
    if (!part) continue
    const count = game.participants.length
    if (count <= 0) continue
    const entry = tally[count] ?? (tally[count] = { wins: 0, losses: 0 })
    if (part.didWin) entry.wins++
    else entry.losses++
  }
  return Object.entries(tally)
    .map(([count, { wins, losses }]) => ({
      playerCount: Number(count),
      wins,
      losses,
      games: wins + losses,
      winRate: wins + losses > 0 ? wins / (wins + losses) : 0,
    }))
    .sort((a, b) => a.playerCount - b.playerCount)
}

export interface TurnOrderEntry {
  turnOrder: number
  wins: number
  losses: number
  games: number
  winRate: number
}

// Mirrors Stats_turnOrderCounts in the Mac app's Stats.swift: win rate
// sliced by starting turn order (0-indexed — 0 is first), since going
// first/last genuinely affects win rate in Commander.
export function winRateByTurnOrder(games: GameData[], playerName: string): TurnOrderEntry[] {
  const tally: Record<number, { wins: number; losses: number }> = {}
  for (const game of games) {
    const part = game.participants.find(p => p.playerName === playerName)
    if (!part || part.turnOrder < 0) continue
    const entry = tally[part.turnOrder] ?? (tally[part.turnOrder] = { wins: 0, losses: 0 })
    if (part.didWin) entry.wins++
    else entry.losses++
  }
  return Object.entries(tally)
    .map(([turnOrder, { wins, losses }]) => ({
      turnOrder: Number(turnOrder),
      wins,
      losses,
      games: wins + losses,
      winRate: wins + losses > 0 ? wins / (wins + losses) : 0,
    }))
    .sort((a, b) => a.turnOrder - b.turnOrder)
}

export interface Champions {
  digi: string[]
  irl: string[]
  ultimate: string[]
}

// Mirrors digichampion/irlchampion/ultimateChampion in the Mac app's GamesView.swift: whoever
// won the most recent remote/in-person game holds that crown until someone else wins one. A tie
// for first means every winner of that game holds it. Anyone holding both crowns is an Ultimate
// Champion and is listed only there; `digi`/`irl` hold the remaining single-crown holders.
export function currentChampions(games: GameData[]): Champions {
  const sorted = [...games].sort((a, b) => b.date.localeCompare(a.date))
  const winnersOf = (inPerson: boolean): string[] =>
    sorted
      .find(g => g.isInPerson === inPerson && g.participants.some(p => p.didWin))
      ?.participants.filter(p => p.didWin).map(p => p.playerName) ?? []
  const digiAll = winnersOf(false)
  const irlAll = winnersOf(true)
  const ultimate = digiAll.filter(n => irlAll.includes(n))
  return {
    digi: digiAll.filter(n => !ultimate.includes(n)),
    irl: irlAll.filter(n => !ultimate.includes(n)),
    ultimate,
  }
}

export function playerStandings(players: PlayerData[]): PlayerData[] {
  return [...players].sort((a, b) => {
    if (b.totalGames === 0 && a.totalGames === 0) return 0
    if (b.totalGames === 0) return -1
    if (a.totalGames === 0) return 1
    return b.winRate - a.winRate || b.wins - a.wins
  })
}
