export function CherryBranch({ className = "" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 220 120"
      fill="none"
      aria-hidden="true"
      className={`pointer-events-none select-none ${className}`}
    >
      <path
        d="M8 96 C58 84, 108 58, 168 34 M98 63 C120 48, 134 32, 148 18 M124 52 C148 56, 174 62, 198 54"
        stroke="#6B1020"
        strokeWidth="2.4"
        strokeLinecap="round"
      />
      <g>
        <circle cx="148" cy="18" r="9" fill="#E8A0AA" />
        <circle cx="148" cy="18" r="4.2" fill="#C8102E" />
        <circle cx="170" cy="34" r="11" fill="#E8A0AA" />
        <circle cx="170" cy="34" r="5" fill="#C8102E" />
        <circle cx="198" cy="54" r="8.5" fill="#E8A0AA" />
        <circle cx="198" cy="54" r="3.8" fill="#C8102E" />
        <circle cx="114" cy="48" r="6.5" fill="#C8102E" opacity="0.85" />
      </g>
    </svg>
  );
}
