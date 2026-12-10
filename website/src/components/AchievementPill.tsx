import type { AchievementData } from '@/lib/types'
import { ChampionCrown, CHAMPION_VARIANT } from './ChampionCrown'
import { TintedEmoji, tintFor } from './TintedEmoji'
import { LOSS_TIER_EMOJI } from '@/lib/lossTiers'
import { RollBadge, rollShapeFor } from './RollBadge'
import { EmptyDeck, milledColorFor } from './EmptyDeck'
import { Glyph } from './Glyph'

export const ICON: Record<string, string> = {
  'firstblood': '🩸',
  'comefrombehind': '🐢',
  'botchedit': '🔪',
  'wentlast': '🪦',
  'pacifist': '☮️',
  'flyonthewall': '🫥',
  'infinitecombo': '♾️',
  '52pickup': '🤲',
  'hattrick': '🔥',
  'nice': '😏',
  'digitalchampion': '👑',
  'irlchampion': '👑',
  'formatdiplomat': '🌍',
  'ultimatechampion': '👑',
  'starformat': '⭐',
  'partnersformat': '🤝',
  'winstreak': '📈',
  'bestwinstreak': '📈',
  'lossstreak': '📉',
  'bestlossstreak': '📉',
  'quickwin': '⚡',
  'quickloss': '⚡',
  'marathonwinner': '🏃',
  'marathonsurvivor': '🚶',
  'blitzkrieg': '🚀',
  'snailpace': '🐌',
  'monomaster': '🎨',
  'dualmaster': '🎨',
  'trimaster': '🎨',
  'tastetherainbow': '🌈',
  'connoisseur': '🃏',
  'loyalpilot': '🧑‍✈️',
  'popularcommander': '👥',
  'jake-wizard': '🧙',
  'margolis-graveyard': '🗑️',
  'pertman-wait': '✋',
  'noah-matthew': '👎',
  'justin-ratking': '🐀',
  'justin-piedpiper': '🪈',
  'ratbait': '🩹',
  'max-zeus': '🐱',
  'nat20-win': '🎲',
  'nat20-loss': '🎲',
  'nat1-win': '🎲',
  'nat1-loss': '🎲',
  'commanderdamagekill': '⚔️',
  'commanderdamagedeath': '🛡️',
  'solring1-win': '⭕',
  'solring1-loss': '⭕',
  'dickswidth': '🍆',
  'negativelife': '🧟',
  'planeswalkerult': '⚡',
  'flawlessvictory': '💎',
  'totalannihilation': '💥',
  'commanderinchief': '⚔️+👑',
  'poisonkill': '🩸',
  'poisondeath': '🍷',
  'loophole': '🔓',
}

// The Mac app's export inconsistently titles some achievements depending on
// whether they came from the aggregate catalog or a per-game trigger (e.g.
// "52pickup" is "Oops, Butterfingers" in one place and "52 Pickup" in the
// other). Force the canonical title here so the website is always consistent
// regardless of which title string is in the underlying data.
const TITLE_OVERRIDE: Record<string, string> = {
  '52pickup': 'Oops, Butterfingers',
  'commanderdamagekill': 'Commander Keen',
}

// Same idea for descriptions: pills show the app-exported text, so override it here when the
// website's wording differs.
const DESCRIPTION_OVERRIDE: Record<string, string> = {
  'starformat': 'Win a 5-player "Star" game.',
}

export function AchievementPill({ a, count }: { a: AchievementData; count?: number }) {
  const icon = LOSS_TIER_EMOJI[a.id] ?? ICON[a.id] ?? '🏆'
  const title = TITLE_OVERRIDE[a.id] ?? a.title
  return (
    <span className="relative group/pill inline-block">
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs bg-slate-800 border border-slate-700 text-slate-300 whitespace-nowrap">
        {CHAMPION_VARIANT[a.id] ? (
          <ChampionCrown variant={CHAMPION_VARIANT[a.id]} size={14} />
        ) : rollShapeFor(a.id) ? (
          <RollBadge id={a.id} size={14} />
        ) : milledColorFor(a.id) ? (
          <EmptyDeck color={milledColorFor(a.id)!} size={16} />
        ) : tintFor(a.id) ? (
          <TintedEmoji emoji={icon} tint={tintFor(a.id)!} size={14} />
        ) : (
          <span><Glyph icon={icon} compact /></span>
        )}
        <span>{title}{count && count >= 2 ? ` ×${count}` : ''}</span>
      </span>
      <span className="pointer-events-none absolute bottom-full left-1/2 -translate-x-1/2 mb-2 hidden group-hover/pill:block w-56 z-20 rounded-md bg-slate-950 border border-slate-700 px-2.5 py-1.5 text-xs leading-snug text-slate-200 shadow-lg whitespace-normal">
        <span className="font-semibold text-white">{title}</span> — {DESCRIPTION_OVERRIDE[a.id] ?? a.description}
      </span>
    </span>
  )
}
