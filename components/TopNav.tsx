"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Truck, Mic } from "lucide-react";

const LINKS = [
  { href: "/", label: "Home" },
  { href: "/sim", label: "Simulator" },
  { href: "/driver", label: "Smartphone" },
  { href: "/trader", label: "Trader" },
  { href: "/ops", label: "Ops" },
];

export function TopNav() {
  const pathname = usePathname();

  return (
    <header className="topnav-wrap">
      <div className="topnav">
        <Link href="/" className="topnav-brand">
          <span className="topnav-logo-badge">
            <Truck size={18} strokeWidth={2} aria-hidden="true" />
          </span>
          <span>KHALI GAADI</span>
        </Link>

        <nav className="topnav-links" aria-label="Primary">
          {LINKS.map((item) => {
            const active =
              item.href === "/"
                ? pathname === "/"
                : pathname === item.href || pathname.startsWith(`${item.href}/`);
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

        <Link href="/driver" className="btn btn-primary btn-sm">
          <Mic size={14} aria-hidden="true" />
          Record Voice
        </Link>
      </div>
    </header>
  );
}
