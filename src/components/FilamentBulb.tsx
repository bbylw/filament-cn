type FilamentBulbProps = {
  className?: string;
};

export function FilamentBulb({ className }: FilamentBulbProps) {
  return (
    <svg
      className={className}
      viewBox="0 0 640 820"
      fill="none"
      aria-hidden="true"
      focusable="false"
    >
      <defs>
        <linearGradient
          id="filament-coil"
          x1="280"
          y1="540"
          x2="384"
          y2="340"
          gradientUnits="userSpaceOnUse"
        >
          <stop stopColor="#8d2f12" />
          <stop offset="0.45" stopColor="#ff7a2c" />
          <stop offset="0.72" stopColor="#ffd09a" />
          <stop offset="1" stopColor="#ff9a49" />
        </linearGradient>
        <radialGradient id="filament-halo" cx="50%" cy="43%" r="50%">
          <stop stopColor="#ff8a3d" stopOpacity="0.24" />
          <stop offset="0.55" stopColor="#ff8a3d" stopOpacity="0.07" />
          <stop offset="1" stopColor="#ff8a3d" stopOpacity="0" />
        </radialGradient>
      </defs>

      <ellipse
        cx="320"
        cy="360"
        rx="300"
        ry="330"
        fill="url(#filament-halo)"
        className="bulb__halo"
      />

      <path
        d="M320 58C197 58 116 153 116 276c0 79 41 136 92 187 32 32 50 61 53 99h118c3-38 21-67 53-99 51-51 92-108 92-187C524 153 443 58 320 58Z"
        stroke="currentColor"
        strokeWidth="1.35"
        className="bulb__glass"
      />
      <path
        d="M198 238c8-77 55-135 128-144M448 292c-8 65-38 111-82 148M188 334c14 44 45 78 79 105"
        stroke="currentColor"
        strokeWidth="0.9"
        strokeLinecap="round"
        opacity="0.22"
        className="bulb__glass-line"
      />

      <path
        d="M262 562c0 24-5 42-14 61h144c-9-19-14-37-14-61"
        stroke="currentColor"
        strokeWidth="1.2"
        className="bulb__neck"
      />
      <path
        d="M248 623h144M254 647h132M262 671h116"
        stroke="currentColor"
        strokeWidth="1.1"
        className="bulb__base"
      />
      <path
        d="M270 623l-10 78h120l-10-78"
        stroke="currentColor"
        strokeWidth="1.1"
        className="bulb__base"
      />
      <path
        d="M278 701h84"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        className="bulb__base"
      />

      <path
        d="M286 584V398M354 584V398"
        stroke="currentColor"
        strokeWidth="1.2"
        strokeLinecap="round"
        className="bulb__support"
      />
      <path
        d="M286 398c0-53 26-53 26 0s26 53 26 0 26-53 26 0v186"
        stroke="#ff8a3d"
        strokeWidth="8"
        strokeLinecap="round"
        strokeLinejoin="round"
        opacity="0.35"
        className="bulb__filament-glow"
      />
      <path
        d="M286 398c0-53 26-53 26 0s26 53 26 0 26-53 26 0v186"
        stroke="url(#filament-coil)"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="bulb__filament"
      />
    </svg>
  );
}
