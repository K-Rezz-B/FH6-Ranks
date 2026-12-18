"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

export function NavLink({ href, children }: { href: string; children: React.ReactNode }) {
  const path = usePathname();
  const active = href === "/" ? path === "/" : path === href || path.startsWith(href + "/");
  return (
    <Link
      href={href}
      className={`flex h-8 items-center rounded-lg px-3 transition-colors ${
        active ? "bg-raised text-ink" : "text-ink-2 hover:text-ink"
      }`}
    >
      {children}
    </Link>
  );
}
