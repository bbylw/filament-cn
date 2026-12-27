type Props = { name: string };

export function PlatformGlyph({ name }: Props) {
  return (
    <svg viewBox="0 0 64 64" fill="none" aria-hidden="true" focusable="false">
      {name === "Android" && (
        <>
          <rect
            x="19"
            y="9"
            width="26"
            height="46"
            rx="6"
            stroke="currentColor"
            strokeWidth="1.4"
          />
          <path
            d="M27 15h10M30 49h4"
            stroke="currentColor"
            strokeWidth="1.4"
            strokeLinecap="round"
          />
          <path
            d="M13 27v12M51 27v12"
            stroke="currentColor"
            strokeWidth="1.4"
            strokeLinecap="round"
          />
          <circle cx="25" cy="29" r="1.3" fill="currentColor" />
          <circle cx="39" cy="29" r="1.3" fill="currentColor" />
        </>
      )}
      {name === "iOS" && (
        <>
          <rect
            x="17"
            y="8"
            width="30"
            height="48"
            rx="8"
            stroke="currentColor"
            strokeWidth="1.4"
          />
          <path d="M27 13h10" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
          <path d="M25 47h14" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
          <path
            d="M29 18h6"
            stroke="currentColor"
            strokeWidth="1.4"
            strokeOpacity="0.55"
            strokeLinecap="round"
          />
        </>
      )}
      {name === "Linux" && (
        <>
          <rect
            x="8"
            y="15"
            width="48"
            height="34"
            rx="3"
            stroke="currentColor"
            strokeWidth="1.4"
          />
          <path d="M8 22h48" stroke="currentColor" strokeWidth="1.4" />
          <path
            d="m16 31 5 4-5 4M27 39h9"
            stroke="currentColor"
            strokeWidth="1.4"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <circle cx="14" cy="18.5" r="1" fill="currentColor" />
          <circle cx="18" cy="18.5" r="1" fill="currentColor" />
        </>
      )}
      {name === "macOS" && (
        <>
          <rect
            x="8"
            y="16"
            width="48"
            height="29"
            rx="3"
            stroke="currentColor"
            strokeWidth="1.4"
          />
          <path
            d="M5 48h54l-4 5H9l-4-5Z"
            stroke="currentColor"
            strokeWidth="1.4"
            strokeLinejoin="round"
          />
          <path d="M8 22h48" stroke="currentColor" strokeWidth="1.4" />
          <circle cx="14" cy="19" r="1.1" fill="currentColor" />
          <circle cx="18" cy="19" r="1.1" fill="currentColor" />
          <circle cx="22" cy="19" r="1.1" fill="currentColor" />
        </>
      )}
      {name === "Windows" && (
        <>
          <path
            d="m10 20 20-4v15H10V20Zm22-4 22 4v11H32V16ZM10 34h20v14l-20-4V34Zm22 0h22v11l-22 4V34Z"
            stroke="currentColor"
            strokeWidth="1.4"
            strokeLinejoin="round"
          />
        </>
      )}
      {name === "Web" && (
        <>
          <rect
            x="8"
            y="14"
            width="48"
            height="36"
            rx="3"
            stroke="currentColor"
            strokeWidth="1.4"
          />
          <path d="M8 22h48" stroke="currentColor" strokeWidth="1.4" />
          <circle cx="14" cy="18" r="1.1" fill="currentColor" />
          <circle cx="18" cy="18" r="1.1" fill="currentColor" />
          <circle cx="22" cy="18" r="1.1" fill="currentColor" />
          <ellipse cx="32" cy="37" rx="15" ry="7" stroke="currentColor" strokeWidth="1.4" />
          <path
            d="M32 30c-4 0-7 3.1-7 7s3 7 7 7 7-3.1 7-7-3-7-7-7Z"
            stroke="currentColor"
            strokeWidth="1.4"
          />
          <path d="M17 37h30" stroke="currentColor" strokeWidth="1.4" strokeOpacity="0.55" />
        </>
      )}
    </svg>
  );
}
