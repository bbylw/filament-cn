type LogoMarkProps = {
  className?: string;
};

export function LogoMark({ className }: LogoMarkProps) {
  return (
    <svg className={className} viewBox="0 0 34 44" fill="none" aria-hidden="true">
      <path
        d="M17 3.5C9.2 3.5 4 9.1 4 16.4c0 4.7 2.2 7.8 4.7 10.5 1.9 2 2.9 3.5 3.1 5.8h10.4c.2-2.3 1.2-3.8 3.1-5.8 2.5-2.7 4.7-5.8 4.7-10.5C30 9.1 24.8 3.5 17 3.5Z"
        stroke="currentColor"
        strokeWidth="1.7"
      />
      <path
        d="M9.8 36.2h14.4M12.6 41h8.8"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinecap="round"
      />
      <path
        d="M13.2 32.5c0-5.4 4.4-5.8 4.4-9.2 0-2.5-2.4-3.1-3.7-1.5M20.8 32.5c0-5.4-4.4-5.8-4.4-9.2 0-2.5 2.4-3.1 3.7-1.5"
        stroke="var(--accent)"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
    </svg>
  );
}
