export function Logo() {
  return (
    <svg width="30" height="30" viewBox="0 0 32 32" aria-hidden>
      <defs>
        <linearGradient id="lg" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#a78bfa" />
          <stop offset="1" stopColor="#3b82f6" />
        </linearGradient>
      </defs>
      <polygon points="16,1 30,9 30,23 16,31 2,23 2,9" fill="none" stroke="url(#lg)" strokeWidth="1.8" />
      <path d="M10 9v14M22 9v14M10 16h12" stroke="url(#lg)" strokeWidth="2.2" strokeLinecap="round" />
    </svg>
  );
}
