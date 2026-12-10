"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Truck } from "lucide-react";

const LINKS = [
  { href: "/sim", label: "Phone simulator" },
  { href: "/driver", label: "Smartphone voice" },
  { href: "/trader", label: "Trader form" },
  { href: "/ops", label: "Ops dashboard" },
];

export function TopNav() {
  const pathname = usePathname();

  return (
    <header className="topnav">
      <div className="topnav-inner">
        <Link href="/" className="topnav-brand">
          <Truck size={18} strokeWidth={1.75} aria-hidden="true" />
          <span>Khali Gaadi</span>
          <span className="plate" style={{ fontSize: 13 }}>
            OD
          </span>
        </Link>

        <nav className="topnav-links" aria-label="Primary">
          {LINKS.map((item) => {
            const active =
              pathname === item.href || pathname.startsWith(`${item.href}/`);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`topnav-link${active ? " topnav-link-active" : ""}`}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>
      </div>
    </header>
  );
}
