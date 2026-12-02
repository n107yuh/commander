// Renders an achievement icon string. A plain string is just the emoji; "base+overlay" (e.g.
// "⚔️+👑") draws the overlay emoji small, centered above the base one, for icons that
// build on another achievement's (Commander in Chief is Commander Keen's swords plus a crown).
export function Glyph({ icon }: { icon: string }) {
  const [base, overlay] = icon.split('+')
  if (!overlay) return <>{icon}</>
  return (
    <span className="relative inline-block">
      {base}
      <span className="absolute left-1/2 -translate-x-1/2 -top-[0.55em] text-[0.6em] leading-none">{overlay}</span>
    </span>
  )
}
