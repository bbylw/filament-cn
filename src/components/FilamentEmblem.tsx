import { useId } from "react";
import { clamp, kelvinToHex } from "../lib/optics";

type FilamentMarkProps = {
  className?: string;
  kelvin?: number;
};

/**
 * Geometric homage to Google Filament's lightbulb mark:
 * a slim glass bulb housing the signature coiled M-shaped tungsten filament.
 */
export function FilamentMark({ className, kelvin = 3100 }: FilamentMarkProps) {
  const gradId = useId();
  const glowId = useId();
  const color = kelvinToHex(kelvin);
  const core = kelvin > 5200 ? "#ffffff" : "#fff1d6";

  return (
    <svg className={className} viewBox="0 0 40 44" fill="none" aria-hidden="true">
      <defs>
        <radialGradient id={glowId} cx="50%" cy="42%" r="44%">
          <stop offset="0%" stopColor={color} stopOpacity="0.45" />
          <stop offset="65%" stopColor={color} stopOpacity="0.08" />
          <stop offset="100%" stopColor={color} stopOpacity="0" />
        </radialGradient>
        <linearGradient id={gradId} x1="12" y1="28" x2="28" y2="12" gradientUnits="userSpaceOnUse">
          <stop stopColor={color} />
          <stop offset="0.52" stopColor={core} />
          <stop offset="1" stopColor={color} />
        </linearGradient>
      </defs>
      <circle cx="20" cy="18" r="14" fill={`url(#${glowId})`} />
      <path
        d="M20 4C12.2 4 7 9.4 7 17.2c0 4.9 2.5 8.5 5.6 11.6 2 2 3.1 3.9 3.3 6.2h8.2c.2-2.3 1.3-4.2 3.3-6.2C30.5 25.7 33 22.1 33 17.2 33 9.4 27.8 4 20 4Z"
        stroke="currentColor"
        strokeOpacity="0.82"
        strokeWidth="1.4"
      />
      <path
        d="M16.4 35h7.2M17.2 38.4h5.6"
        stroke="currentColor"
        strokeOpacity="0.52"
        strokeWidth="1.3"
        strokeLinecap="round"
      />
      <path
        d="M14.6 31.6V19.6c0-4.2 2.7-4.2 2.7 0s2.7 4.2 2.7 0 2.7-4.2 2.7 0 2.7 4.2 2.7 0v12"
        stroke={color}
        strokeOpacity="0.4"
        strokeWidth="3.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M14.6 31.6V19.6c0-4.2 2.7-4.2 2.7 0s2.7 4.2 2.7 0 2.7-4.2 2.7 0 2.7 4.2 2.7 0v12"
        stroke={`url(#${gradId})`}
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

type IncandescentCoilProps = {
  kelvin: number;
  intensity: number;
  className?: string;
};

/**
 * Wide sculptural tungsten filament capsule SVG whose radiance, core color,
 * and blackbody glow respond live to Kelvin temperature and luminous intensity.
 */
export function IncandescentCoil({ kelvin, intensity, className }: IncandescentCoilProps) {
  const bloomId = useId();
  const coreId = useId();
  const color = kelvinToHex(kelvin);
  const power = clamp((intensity - 0.15) / 1.85, 0.12, 1);
  const haloOpacity = 0.28 + power * 0.52;
  const innerColor = kelvin > 6200 ? "#f4f9ff" : kelvin < 2500 ? "#ffd0a0" : "#fff4de";
  const coilPath =
    "M28 48 L44 38 C52 33 56 14 63 14 C70 14 73 42 80 42 C87 42 90 14 97 14 C104 14 107 42 114 42 C121 42 124 14 131 14 C138 14 141 42 148 42 C155 42 158 14 165 14 C172 14 176 33 184 38 L200 48";

  return (
    <svg
      className={className}
      viewBox="0 0 228 60"
      fill="none"
      role="img"
      aria-label={`当前灯丝色温 ${Math.round(kelvin)}K`}
    >
      <defs>
        <filter id={bloomId} x="-35%" y="-60%" width="170%" height="220%">
          <feGaussianBlur stdDeviation={4 + power * 5} result="blur" />
          <feMerge>
            <feMergeNode in="blur" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
        <linearGradient id={coreId} x1="28" y1="28" x2="200" y2="28" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor={color} stopOpacity="0.5" />
          <stop offset="18%" stopColor={color} />
          <stop offset="50%" stopColor={innerColor} />
          <stop offset="82%" stopColor={color} />
          <stop offset="100%" stopColor={color} stopOpacity="0.5" />
        </linearGradient>
      </defs>

      {/* Subtle etched quartz envelope */}
      <rect
        x="4"
        y="4"
        width="220"
        height="52"
        rx="26"
        stroke="currentColor"
        strokeOpacity="0.14"
        strokeWidth="1"
      />
      <line
        x1="28"
        y1="52"
        x2="28"
        y2="46"
        stroke="currentColor"
        strokeOpacity="0.32"
        strokeWidth="1.4"
      />
      <line
        x1="200"
        y1="52"
        x2="200"
        y2="46"
        stroke="currentColor"
        strokeOpacity="0.32"
        strokeWidth="1.4"
      />
      <circle cx="28" cy="48" r="2.2" fill="currentColor" fillOpacity="0.45" />
      <circle cx="200" cy="48" r="2.2" fill="currentColor" fillOpacity="0.45" />

      {/* Outer thermal glow */}
      <path
        d={coilPath}
        stroke={color}
        strokeOpacity={haloOpacity}
        strokeWidth={6 + power * 5}
        strokeLinecap="round"
        strokeLinejoin="round"
        filter={`url(#${bloomId})`}
      />

      {/* White-hot incandescent inner wire */}
      <path
        d={coilPath}
        stroke={`url(#${coreId})`}
        strokeWidth={1.6 + power * 1.1}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
