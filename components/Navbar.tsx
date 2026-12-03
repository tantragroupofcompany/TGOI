"use client";
import Link from "next/link";
import Image from "next/image";
import { useState } from "react";
import { usePathname } from "next/navigation";
import { sections } from "@/data/sections";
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
          <Link href="/corporate/login">Corporate Login ↗</Link>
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
          {sections.map((s) => (
            <Link
              key={s.href}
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
