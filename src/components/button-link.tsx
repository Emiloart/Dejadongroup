import Link from "next/link";
import type { AnchorHTMLAttributes, ReactNode } from "react";

type ButtonLinkProps = AnchorHTMLAttributes<HTMLAnchorElement> & {
  href: string;
  children: ReactNode;
  variant?: "solid" | "secondary" | "inverse";
};

export function ButtonLink({ href, children, variant = "solid", className = "", ...props }: ButtonLinkProps) {
  const base =
    "site-button inline-flex min-h-12 max-w-full items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-center text-sm font-semibold transition-colors sm:px-5";
  const styles =
    variant === "solid"
      ? "bg-orangeAction text-white hover:bg-orange-800"
      : variant === "inverse"
      ? "border border-white bg-transparent text-white hover:bg-white/10"
      : "bg-forest/10 text-forest hover:bg-forest hover:text-white";

  return (
    <Link href={href} className={`${base} ${styles} ${className}`} {...props}>
      {children}
    </Link>
  );
}
