"use client";
import Link from "next/link";
import Image from "next/image";
import { useState } from "react";
import { usePathname } from "next/navigation";
const primaryLinks = [
  { href: "/", label: "Home" },
  { href: "/leadership", label: "Leadership" },
  { href: "/company", label: "Companies" },
  { href: "/contact", label: "Contact" },
  { href: "/corporate/login", label: "Corporate Access" },
];
export default function Navbar({
  companyName,
  logoPath,
}: {
  companyName: string;
  logoPath: string;
}) {
  const [open, setOpen] = useState(false);
  const path = usePathname();
  return (
    <header className="site-nav">
      <div className="utility">
        <div className="wrap">
          <span>GROUP CORPORATE PORTAL</span>
          <span>INDIA</span>
        </div>
      </div>
      <nav className="wrap navrow" aria-label="Main navigation">
        <Link href="/" aria-label={companyName}>
          <Image
            width={104}
            height={67}
            className="wordmark"
            alt={companyName}
            src={
              logoPath === "/logo/tgoi-logo.svg"
                ? "/logo/official.webp"
                : logoPath
            }
          />
        </Link>
        <button
          className="menu-toggle"
          aria-expanded={open}
          onClick={() => setOpen(!open)}
        >
          Menu ☰
        </button>
        <div className={"navlinks " + (open ? "opened" : "")}>
          {primaryLinks.map((s) => (
            <Link
              key={s.href}
              className={
                s.href === "/corporate/login" ? "nav-access" : undefined
              }
              aria-current={path === s.href ? "page" : undefined}
              onClick={() => setOpen(false)}
              href={s.href}
            >
              {s.label}
            </Link>
          ))}
        </div>
      </nav>
    </header>
  );
}
