import type { SVGProps } from "react";

/**
 * Argus mark — a refined aperture / iris.
 * Twelve fine blades arranged like a camera shutter, a soft outer ring,
 * a hairline inner ring, and a focused pupil with a single catch-light.
 * Pure currentColor so it adopts whatever text color it sits in.
 */
export function ArgusMark({
  size = 22,
  ...props
}: { size?: number } & SVGProps<SVGSVGElement>) {
  const blades = Array.from({ length: 12 }, (_, i) => i * 30);
  return (
    <svg
      viewBox="0 0 64 64"
      xmlns="http://www.w3.org/2000/svg"
      width={size}
      height={size}
      aria-hidden="true"
      {...props}
    >
      <defs>
        <radialGradient id="argus-pupil" cx="50%" cy="45%" r="55%">
          <stop offset="0%" stopColor="currentColor" stopOpacity="1" />
          <stop offset="70%" stopColor="currentColor" stopOpacity="0.92" />
          <stop offset="100%" stopColor="currentColor" stopOpacity="0.78" />
        </radialGradient>
        <radialGradient id="argus-glow" cx="50%" cy="50%" r="50%">
          <stop offset="60%" stopColor="currentColor" stopOpacity="0" />
          <stop offset="100%" stopColor="currentColor" stopOpacity="0.08" />
        </radialGradient>
      </defs>

      {/* Soft outer aura */}
      <circle cx="32" cy="32" r="31" fill="url(#argus-glow)" />

      {/* Outer ring — hairline */}
      <circle
        cx="32"
        cy="32"
        r="29"
        fill="none"
        stroke="currentColor"
        strokeWidth="1"
        opacity="0.85"
      />

      {/* Inner guide ring — whisper */}
      <circle
        cx="32"
        cy="32"
        r="22"
        fill="none"
        stroke="currentColor"
        strokeWidth="0.6"
        opacity="0.18"
      />

      {/* Twelve iris blades — chord segments tangent to the pupil */}
      <g
        stroke="currentColor"
        strokeWidth="1.1"
        strokeLinecap="round"
        fill="none"
        opacity="0.72"
      >
        {blades.map((deg) => (
          <line
            key={deg}
            x1="32"
            y1="11"
            x2="42.5"
            y2="29.2"
            transform={`rotate(${deg} 32 32)`}
          />
        ))}
      </g>

      {/* Pupil */}
      <circle cx="32" cy="32" r="6.5" fill="url(#argus-pupil)" />

      {/* Catch-light — tiny offset highlight */}
      <circle cx="29.8" cy="29.8" r="1.4" fill="#ffffff" opacity="0.9" />
    </svg>
  );
}

export function ArgusLogo({
  className = "",
  size = 22,
}: {
  className?: string;
  size?: number;
}) {
  return (
    <span
      className={`inline-flex items-center gap-2.5 ${className}`}
      aria-label="Argus"
    >
      <ArgusMark size={size} className="text-foreground" />
      <span className="font-display text-[18.5px] font-semibold leading-none tracking-[-0.025em] text-foreground">
        Argus
      </span>
      <span
        aria-hidden
        className="ml-[-2px] inline-block h-[5px] w-[5px] translate-y-[-1px] rounded-full bg-primary shadow-[0_0_10px_var(--color-primary)]"
      />
    </span>
  );
}
