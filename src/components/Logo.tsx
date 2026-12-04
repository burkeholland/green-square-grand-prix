import { Flag } from "lucide-react";
import { Link } from "react-router-dom";

interface LogoProps {
  compact?: boolean;
}

export function Logo({ compact = false }: LogoProps) {
  return (
    <Link className={`brand-mark ${compact ? "brand-mark--compact" : ""}`} to="/">
      <span className="brand-mark__icon" aria-hidden="true">
        <Flag size={compact ? 18 : 22} strokeWidth={2.2} />
      </span>
      <span className="brand-mark__copy">
        Green Square <strong>Grand Prix</strong>
      </span>
    </Link>
  );
}
