interface OdysseyRipplesProps {
  variant?: 'hero' | 'scene';
}

/** CSS-based ambient water rings; decorative, no pointer or focus trap. */
export function OdysseyRipples({ variant = 'scene' }: OdysseyRipplesProps) {
  return (
    <div className={`odyssey-water odyssey-water-${variant}`} aria-hidden="true">
      <span className="odyssey-ring" />
      <span className="odyssey-ring" />
      <span className="odyssey-ring" />
      <span className="odyssey-mote odyssey-mote-one" />
      <span className="odyssey-mote odyssey-mote-two" />
    </div>
  );
}
