import Link from "next/link";
import { ArrowRight, ArrowUpRight } from "lucide-react";
import type { AnchorHTMLAttributes, ReactNode } from "react";

type ButtonLinkProps = AnchorHTMLAttributes<HTMLAnchorElement> & {
  href: string;
  children: ReactNode;
  variant?: "solid" | "outline" | "inverse";
};

export function ButtonLink({ href, children, variant = "solid", className = "", ...props }: ButtonLinkProps) {
  const base =
    "inline-flex min-h-12 max-w-full items-center justify-center gap-2 rounded-card border px-4 py-2.5 text-center text-sm font-semibold transition-colors sm:px-5";
  const styles =
    variant === "solid"
      ? "border-transparent bg-orangeAction text-white hover:bg-orange-800"
      : variant === "inverse"
      ? "border-white/70 text-white hover:bg-white/10"
      : "border-ink/50 text-ink hover:border-orangeAction hover:bg-orange-50 hover:text-orangeAction";
  const Icon = href.startsWith("/") ? ArrowRight : ArrowUpRight;

  return (
    <Link href={href} className={`${base} ${styles} ${className}`} {...props}>
      {children}
      <Icon aria-hidden="true" className="h-4 w-4 shrink-0" />
    </Link>
  );
}
