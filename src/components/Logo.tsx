import { Link } from "react-router-dom";

interface LogoProps {
  compact?: boolean;
}

export function Logo({ compact = false }: LogoProps) {
  return (
    <Link className={`brand-mark ${compact ? "brand-mark--compact" : ""}`} to="/">
      <span className="brand-mark__icon" aria-hidden="true">
        <svg width={compact ? 21 : 26} height={compact ? 21 : 26} viewBox="0 0 24 24" fill="none">
          <path d="m3.5 20 3-16" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
          <path d="M7 4c5-2 8 3 14 0l-2 10c-6 3-9-2-14 0z" fill="#f3f5d9" />
          <path d="m7 4 4.5-.2-.9 4.9-4.5.2zm3.6 4.7 4.4.9-.9 5-4.4-.9zm5.4-3.9c1.7.4 3.2-.1 5-.8l-1 5c-1.6.7-3.3 1-4.9.6z" fill="#83b985" />
        </svg>
      </span>
      <span className="brand-mark__copy">
        Green Square <strong>Grand Prix</strong>
      </span>
    </Link>
  );
}
