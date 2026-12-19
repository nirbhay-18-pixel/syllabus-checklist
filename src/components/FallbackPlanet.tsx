interface FallbackPlanetProps {
  className?: string;
}

/**
 * Static CSS + SVG illustration. Used while the 3D chunk streams in, when WebGL is
 * unavailable, when the OS asks for reduced motion, on Save-Data, or in Static mode.
 */
export function FallbackPlanet({ className = '' }: FallbackPlanetProps) {
  return (
    <div
      className={`fallback-planet ${className}`}
      role="img"
      aria-label="Planet Earth with cloud cover, atmospheric glow and tilted orbital rings — static illustration"
    >
      <div className="fallback-planet__aura" aria-hidden="true" />

      <svg className="fallback-planet__rings" viewBox="0 0 600 600" aria-hidden="true">
        <defs>
          <linearGradient id="fallback-ring-a" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0" stopColor="#7eaefc" stopOpacity="0.05" />
            <stop offset="0.5" stopColor="#b8d1ff" stopOpacity="0.55" />
            <stop offset="1" stopColor="#b3a2ff" stopOpacity="0.12" />
          </linearGradient>
          <linearGradient id="fallback-ring-b" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0" stopColor="#d8e2f2" stopOpacity="0.03" />
            <stop offset="0.55" stopColor="#d8e2f2" stopOpacity="0.32" />
            <stop offset="1" stopColor="#7eaefc" stopOpacity="0.08" />
          </linearGradient>
        </defs>
        <ellipse
          cx="300"
          cy="300"
          rx="283"
          ry="86"
          transform="rotate(-21 300 300)"
          fill="none"
          stroke="url(#fallback-ring-a)"
          strokeWidth="1.2"
        />
        <ellipse
          cx="300"
          cy="300"
          rx="248"
          ry="74"
          transform="rotate(34 300 300)"
          fill="none"
          stroke="url(#fallback-ring-b)"
          strokeWidth="1"
          strokeDasharray="2 7"
        />
        <ellipse
          cx="300"
          cy="300"
          rx="207"
          ry="62"
          transform="rotate(-51 300 300)"
          fill="none"
          stroke="rgba(179,162,255,0.25)"
          strokeWidth="0.9"
        />
        <circle cx="517" cy="168" r="3" fill="#dce9ff" />
        <circle cx="107" cy="418" r="2.4" fill="#a9cbff" />
        <circle cx="438" cy="427" r="2" fill="#c8bcff" />
      </svg>

      <div className="fallback-planet__body" aria-hidden="true">
        <div className="fallback-planet__surface" />
        <div className="fallback-planet__clouds" />
        <div className="fallback-planet__lights" />
        <div className="fallback-planet__shade" />
        <div className="fallback-planet__specular" />
        <div className="fallback-planet__rim" />
      </div>

      <div className="fallback-planet__moon" aria-hidden="true" />
      <div className="fallback-planet__probe fallback-planet__probe--a" aria-hidden="true" />
      <div className="fallback-planet__probe fallback-planet__probe--b" aria-hidden="true" />
    </div>
  );
}
