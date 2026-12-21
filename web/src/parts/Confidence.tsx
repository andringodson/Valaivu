export const CONFIDENCE = {
  A: 'Well mapped: the road line has enough points to trust the radius.',
  B: 'Usable: the radius may be off, so confirm it before design.',
  C: 'Weak: the road line is too coarse. Visit the site before acting.',
} as const

export const Confidence = ({ grade }: { grade: keyof typeof CONFIDENCE }) => (
  <abbr className={`conf conf-${grade}`} title={CONFIDENCE[grade]}>{grade}</abbr>
)
