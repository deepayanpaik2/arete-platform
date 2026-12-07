"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BookOpen,
  Compass,
  HelpCircle,
  LayoutDashboard,
  MapPin,
  Menu,
  MessageSquare,
  Moon,
  Search,
  Sun,
  Trophy,
  X,
} from "lucide-react";
import { AreteEmblem } from "@/components/ui/AreteEmblem";
import { useTheme } from "@/components/layout/ThemeProvider";
import { AuthHeaderSlot } from "@/components/layout/AuthHeaderSlot";

const NAV_ITEMS = [
  { href: "/library", label: "Library", icon: BookOpen },
  { href: "/india", label: "India", icon: MapPin },
  { href: "/sports", label: "Sports", icon: Trophy },
  { href: "/articles", label: "Articles", icon: Compass },
  { href: "/community", label: "Community", icon: MessageSquare },
  { href: "/qa", label: "Q&A", icon: HelpCircle },
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
];

export function SiteHeader() {
  const pathname = usePathname();
  const { theme, toggleTheme } = useTheme();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  return (
    <>
      <header className="sticky top-0 z-40 border-b border-[var(--border-subtle)] bg-[var(--bg-canvas)]/92 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-3 px-4 sm:px-6">
          <div className="flex items-center gap-6">
            <Link href="/" className="group flex items-center gap-2.5">
              <AreteEmblem className="h-9 w-9 text-[var(--accent-primary)] transition-transform duration-300 group-hover:rotate-12" />
              <div className="leading-none">
                <span className="font-display text-2xl font-normal tracking-wide text-[var(--fg-primary)]">
                  ARETE
                </span>
                <span className="block font-mono text-[9px] uppercase tracking-[0.24em] text-[var(--accent-bronze)]">
                  Digital Academy
                </span>
              </div>
            </Link>

            <nav className="hidden lg:flex items-center gap-1" aria-label="Main navigation">
              {NAV_ITEMS.map((item) => {
                const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={`rounded-lg px-3 py-1.5 text-sm font-medium transition-colors ${
                      active
                        ? "bg-[var(--accent-bronze-soft)] text-[var(--fg-primary)]"
                        : "text-[var(--fg-secondary)] hover:bg-[var(--bg-muted)] hover:text-[var(--fg-primary)]"
                    }`}
                  >
                    {item.label}
                  </Link>
                );
              })}
            </nav>
          </div>

          <div className="flex items-center gap-2">
            <Link
              href="/search"
              className="inline-flex h-9 items-center gap-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-xs text-[var(--fg-muted)] hover:border-[var(--border-strong)] hover:text-[var(--fg-primary)]"
              aria-label="Global search"
            >
              <Search className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Search knowledge...</span>
            </Link>

            <button
              type="button"
              onClick={toggleTheme}
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--fg-primary)] hover:bg-[var(--bg-muted)]"
              aria-label={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
            >
              {theme === "dark" ? (
                <Sun className="h-4 w-4 text-[var(--accent-bronze)]" />
              ) : (
                <Moon className="h-4 w-4" />
              )}
            </button>

            <AuthHeaderSlot />

            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] lg:hidden"
              aria-label="Toggle navigation menu"
            >
              {mobileMenuOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
            </button>
          </div>
        </div>

        {mobileMenuOpen && (
          <div className="border-t border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-4 lg:hidden">
            <nav className="grid grid-cols-2 gap-2" aria-label="Mobile navigation">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setMobileMenuOpen(false)}
                    className={`flex items-center gap-2.5 rounded-lg border px-3 py-2.5 text-sm font-medium ${
                      active
                        ? "border-[var(--accent-bronze)] bg-[var(--accent-bronze-soft)] text-[var(--fg-primary)]"
                        : "border-[var(--border-subtle)] text-[var(--fg-secondary)]"
                    }`}
                  >
                    <Icon className="h-4 w-4 text-[var(--accent-bronze)]" />
                    <span>{item.label}</span>
                  </Link>
                );
              })}
              <Link
                href="/current-affairs"
                onClick={() => setMobileMenuOpen(false)}
                className="flex items-center gap-2.5 rounded-lg border border-[var(--border-subtle)] px-3 py-2.5 text-sm font-medium text-[var(--fg-secondary)]"
              >
                <span>Current Affairs</span>
              </Link>
              <Link
                href="/bookmarks"
                onClick={() => setMobileMenuOpen(false)}
                className="flex items-center gap-2.5 rounded-lg border border-[var(--border-subtle)] px-3 py-2.5 text-sm font-medium text-[var(--fg-secondary)]"
              >
                <span>Bookmarks</span>
              </Link>
              <Link
                href="/settings"
                onClick={() => setMobileMenuOpen(false)}
                className="flex items-center gap-2.5 rounded-lg border border-[var(--border-subtle)] px-3 py-2.5 text-sm font-medium text-[var(--fg-secondary)]"
              >
                <span>Settings</span>
              </Link>
            </nav>
          </div>
        )}
      </header>

      <nav
        className="fixed bottom-0 left-0 right-0 z-40 flex items-center justify-around border-t border-[var(--border-subtle)] bg-[var(--bg-canvas)]/95 py-2 backdrop-blur-md lg:hidden"
        aria-label="Mobile quick navigation"
      >
        {[
          { href: "/library", label: "Library", icon: BookOpen },
          { href: "/india", label: "India", icon: MapPin },
          { href: "/community", label: "Community", icon: MessageSquare },
          { href: "/qa", label: "Q&A", icon: HelpCircle },
          { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
        ].map((item) => {
          const Icon = item.icon;
          const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`flex flex-col items-center gap-0.5 px-2 py-1 text-[10px] font-medium ${
                active ? "text-[var(--accent-bronze)]" : "text-[var(--fg-muted)]"
              }`}
            >
              <Icon className="h-4 w-4" />
              <span>{item.label}</span>
            </Link>
          );
        })}
      </nav>
    </>
  );
}
