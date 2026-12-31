"use client";
import { Link } from "@/components/ui/link";
import { usePathname } from "next/navigation";
import clsx from "clsx";

export type NavItem = { href: string; label: string };

export function SchoolNav({ items }: { items: NavItem[] }) {
  const pathname = usePathname();
  return (
    <nav aria-label="Main" className="-mx-1 flex flex-wrap gap-x-1">
      {items.map((item) => {
        const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={active ? "page" : undefined}
            className={clsx(
              "inline-flex min-h-11 shrink-0 items-center rounded-lg px-2 text-sm font-semibold sm:px-3",
              active ? "bg-brand text-white" : "text-ink hover:bg-brand-soft",
            )}
          >
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}
