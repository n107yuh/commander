// Renders an achievement icon string. A plain string is just the emoji; "base+overlay" (e.g.
// "⚔️+👑") draws the overlay emoji small, centered above the base one, for icons that build on
// another achievement's (Commander in Chief is Commander Keen's swords plus a crown).
//
// The overlay is typeset at ~3x its final size and shrunk with a transform: emoji fonts snap to
// whole-pixel sizes, so at a ~7px font size the glyph's width jumped around as the page was
// zoomed (9.5px at 100% but 15px instead of 19px at 200%), which made the crown look like it
// drifted. At the larger size the snapping is a third as visible and the scale itself is exact.
//
// At exactly 2dppx (100% zoom on a retina screen) glyphs are rasterized on whole device pixels
// and the crown landed ~1px right of the swords, so it gets an extra left shift there only.
// `compact` is for the small inline pills, where the crown sits a little lower (touching the swords)
// than on the larger catalog badge.
export function Glyph({ icon, compact = false }: { icon: string; compact?: boolean }) {
  const [base, overlay] = icon.split('+')
  if (!overlay) return <>{icon}</>
  return (
    <span className="relative top-[4px] inline-block">
      {base}
      <span aria-hidden className={`absolute bottom-full left-1/2 -ml-[0.2px] [@media(resolution:2dppx)]:-ml-[0.8px] ${compact ? 'mb-[-0.7px]' : 'mb-[0.07em]'} leading-none`}>
        <span className="block -translate-x-1/2 origin-bottom scale-[0.32] text-[1.6667em] leading-none">{overlay}</span>
      </span>
    </span>
  )
}
