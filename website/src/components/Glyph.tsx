// Renders an achievement icon string. A plain string is just the emoji; "base+overlay" (e.g.
// "⚔️+👑") draws the overlay emoji small in the top-right corner of the base one, for icons that
// build on another achievement's (Commander in Chief is Commander Keen's swords plus a crown).
export function Glyph({ icon }: { icon: string }) {
  const [base, overlay] = icon.split('+')
  if (!overlay) return <>{icon}</>
  return (
    <span className="relative inline-block">
      {base}
      <span className="absolute -top-1.5 -right-2 text-[0.6em] leading-none">{overlay}</span>
    </span>
  )
}
