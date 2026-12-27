import { useId } from "react";

type LogoMarkProps = {
  className?: string;
};

/**
 * Optical aperture blades framing a glowing filament curve —
 * combines camera optics and incandescent light in one geometric mark.
 */
export function LogoMark({ className }: LogoMarkProps) {
  const id = useId();
  return (
    <svg className={className} viewBox="0 0 40 40" fill="none" aria-hidden="true">
      <defs>
        <linearGradient id={id} x1="8" y1="32" x2="32" y2="8" gradientUnits="userSpaceOnUse">
          <stop stopColor="#ffb35c" />
          <stop offset="0.55" stopColor="#ffd9a8" />
          <stop offset="1" stopColor="#6cc8ff" />
        </linearGradient>
      </defs>
      <circle cx="20" cy="20" r="17.2" stroke="currentColor" strokeWidth="1.7" />
      <path
        d="M20 2.8A17.2 17.2 0 0 1 34.9 11.4L23.6 14.2M37.2 20a17.2 17.2 0 0 1-8.6 14.9L26.6 23.6M20 37.2A17.2 17.2 0 0 1 5.1 28.6L16.4 25.8M2.8 20A17.2 17.2 0 0 1 11.4 5.1L13.4 16.4"
        stroke="currentColor"
        strokeOpacity="0.42"
        strokeWidth="1.1"
      />
      <path
        d="M13.5 29.5c0-6.5 8.5-7.2 8.5-13.2 0-3.4-3.2-4.2-4.9-2.2M26.5 29.5c0-6.5-8.5-7.2-8.5-13.2 0-3.4 3.2-4.2 4.9-2.2"
        stroke={`url(#${id})`}
        strokeWidth="2.3"
        strokeLinecap="round"
      />
      <circle cx="20" cy="29.5" r="1.7" fill="#ffb35c" />
    </svg>
  );
}
