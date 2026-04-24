"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";

const NAV_SECTIONS = [
  {
    title: "Core",
    items: [
      { href: "/", label: "Dashboard", icon: "◉" },
      { href: "/journal", label: "Neuro-Journal", icon: "◈" },
      { href: "/zeitgebers", label: "Zeitgebers", icon: "⊛" },
    ],
  },
  {
    title: "Analysis",
    items: [
      { href: "/rhythms", label: "Rhythms", icon: "∿" },
      { href: "/chronotype", label: "Chronotype", icon: "◐" },
      { href: "/phase-response", label: "Phase Response", icon: "⟳" },
    ],
  },
  {
    title: "Tools",
    items: [
      { href: "/sleep-debt", label: "Sleep Debt", icon: "◓" },
      { href: "/jet-lag", label: "Jet Lag Planner", icon: "✈" },
      { href: "/light-optimizer", label: "Light Optimizer", icon: "☀" },
      { href: "/settings", label: "Data & Settings", icon: "⚙" },
    ],
  },
];

export default function Navigation() {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <>
      {/* Mobile Header */}
      <div className="lg:hidden fixed top-0 left-0 right-0 h-14 bg-surface border-b border-border z-50 flex items-center px-4">
        <button
          onClick={() => setMobileOpen(!mobileOpen)}
          className="text-foreground p-2"
        >
          <svg width="20" height="20" viewBox="0 0 20 20" fill="currentColor">
            <path d="M3 5h14M3 10h14M3 15h14" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" fill="none" />
          </svg>
        </button>
        <h1 className="text-lg font-bold tracking-tight ml-3">
          <span className="text-accent">Chrono</span>field
        </h1>
      </div>

      {/* Mobile Overlay */}
      {mobileOpen && (
        <div
          className="lg:hidden fixed inset-0 bg-black/50 z-40"
          onClick={() => setMobileOpen(false)}
        />
      )}

      {/* Sidebar */}
      <nav
        className={`fixed left-0 top-0 h-full w-64 bg-surface border-r border-border flex flex-col z-50 transition-transform duration-300 ${
          mobileOpen ? "translate-x-0" : "-translate-x-full lg:translate-x-0"
        }`}
      >
        <div className="p-6 border-b border-border">
          <h1 className="text-xl font-bold tracking-tight">
            <span className="text-accent">Chrono</span>field
          </h1>
          <p className="text-xs text-muted mt-1">Neuro-Circadian Intelligence</p>
        </div>

        <div className="flex-1 py-3 px-3 overflow-y-auto space-y-4">
          {NAV_SECTIONS.map((section) => (
            <div key={section.title}>
              <p className="text-[10px] text-muted uppercase tracking-widest px-4 mb-1">
                {section.title}
              </p>
              <div className="space-y-0.5">
                {section.items.map((item) => {
                  const isActive = pathname === item.href;
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      onClick={() => setMobileOpen(false)}
                      className={`flex items-center gap-3 px-4 py-2.5 rounded-xl text-sm transition-all duration-200 ${
                        isActive
                          ? "bg-accent/15 text-accent border border-accent/30"
                          : "text-muted hover:text-foreground hover:bg-surface-2"
                      }`}
                    >
                      <span className="text-base">{item.icon}</span>
                      <span className="font-medium">{item.label}</span>
                    </Link>
                  );
                })}
              </div>
            </div>
          ))}
        </div>

        <div className="p-4 border-t border-border hidden lg:block">
          <div className="glass-card p-3 text-xs text-muted">
            <p className="font-semibold text-foreground/80 mb-1">8 Scientific Models</p>
            <p>FJK Circadian Pacemaker</p>
            <p>Borbely Two-Process</p>
            <p>Kleitman BRAC / Roenneberg MCTQ</p>
            <p>Sleep Debt / Jet Lag Recovery</p>
            <p>Light PRC / Phase Optimization</p>
          </div>
        </div>
      </nav>
    </>
  );
}
