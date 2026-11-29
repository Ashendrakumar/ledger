"use client";

import Image from "next/image";
import { useState } from "react";
import { APP_NAME } from "@/lib/config";

const LINKS = [
  { href: "#features", label: "Features" },
  { href: "#install", label: "How to install" },
];

export function Navbar() {
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);

  return (
    <div className="site-nav">
      <div className="wrap">
        <nav aria-label="Main">
          <a className="brand" href="#top" onClick={close}>
            <Image src="/icon-192.png" alt="" width={36} height={36} priority />
            {APP_NAME}
          </a>

          {/* Desktop links */}
          <span className="nav-links">
            {LINKS.map((l) => (
              <a className="link" href={l.href} key={l.href}>{l.label}</a>
            ))}
          </span>

          {/* Mobile menu button */}
          <button
            type="button"
            className="menu-btn"
            aria-label={open ? "Close menu" : "Open menu"}
            aria-expanded={open}
            aria-controls="mobile-menu"
            onClick={() => setOpen((v) => !v)}
          >
            <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="#FFFFFF" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true">
              {open ? <path d="M6 6l12 12M18 6L6 18" /> : <path d="M4 7h16M4 12h16M4 17h16" />}
            </svg>
          </button>
        </nav>

        {open && (
          <div id="mobile-menu" className="mobile-menu">
            {LINKS.map((l) => (
              <a href={l.href} key={l.href} onClick={close}>{l.label}</a>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}