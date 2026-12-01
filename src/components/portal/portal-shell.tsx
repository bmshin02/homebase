"use client";

import { useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { BellIcon, MenuIcon, XIcon } from "lucide-react";
import type { Role } from "@/lib/demo";
import { Logo } from "@/components/brand/logo";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { PORTALS, isTabActive, tabHref, type PortalConfig } from "./nav";

/**
 * Shared layout for the student and homeowner portals (plan.md §5.3):
 * top bar with logo, notifications and profile; role sidebar on desktop,
 * a drawer on mobile; a banner slot above the page content.
 */
export function PortalShell({
  role,
  banner,
  children,
}: {
  role: Role;
  /** Rendered at the top of the content area, e.g. `<DemoBanner />`. */
  banner?: ReactNode;
  children: ReactNode;
}) {
  const portal = PORTALS[role];
  const [menuOpen, setMenuOpen] = useState(false);

  return (
    <div className="flex flex-1 flex-col">
      <header className="sticky top-0 z-30 border-b border-border bg-background">
        <div className="flex h-16 items-center gap-2 px-4 sm:px-6">
          <button
            type="button"
            className={cn(buttonVariants({ variant: "ghost", size: "icon-sm" }), "-ml-2 md:hidden")}
            aria-expanded={menuOpen}
            aria-controls="portal-nav-mobile"
            aria-label={menuOpen ? "Close menu" : "Open menu"}
            onClick={() => setMenuOpen((v) => !v)}
          >
            {menuOpen ? <XIcon className="size-6" /> : <MenuIcon className="size-6" />}
          </button>

          <Link href="/" aria-label="HomeBase home" onClick={() => setMenuOpen(false)}>
            <Logo className="[&_svg]:size-8 [&>span>span]:text-xl" />
          </Link>

          <div className="ml-auto flex items-center gap-1">
            {/* Notifications dropdown lands in #35. */}
            <button
              type="button"
              className={buttonVariants({ variant: "ghost", size: "icon-sm" })}
              aria-label="Notifications"
            >
              <BellIcon className="size-5" strokeWidth={1.75} />
            </button>
            <Link
              href={`${portal.basePath}/help`}
              onClick={() => setMenuOpen(false)}
              className="flex size-10 items-center justify-center rounded-full bg-primary text-sm font-extrabold text-primary-foreground transition-colors hover:bg-primary-pressed focus-visible:ring-3 focus-visible:ring-primary-tint focus-visible:outline-none"
              aria-label="Profile and settings"
            >
              {portal.role === "student" ? "S" : "H"}
            </Link>
          </div>
        </div>

        {menuOpen && (
          <div
            id="portal-nav-mobile"
            className="max-h-[calc(100dvh-4rem)] overflow-y-auto border-t border-border bg-background px-4 pt-3 pb-4 md:hidden"
          >
            <PortalNav portal={portal} onNavigate={() => setMenuOpen(false)} />
          </div>
        )}
      </header>

      <div className="flex flex-1">
        <aside className="hidden w-64 shrink-0 border-r border-border bg-card md:block">
          <div className="sticky top-16 max-h-[calc(100dvh-4rem)] overflow-y-auto px-4 py-6">
            <PortalNav portal={portal} />
          </div>
        </aside>

        <main id="main" className="min-w-0 flex-1 px-4 py-6 sm:px-6 lg:px-10 lg:py-8">
          <div className="mx-auto max-w-5xl">
            {banner}
            {children}
          </div>
        </main>
      </div>
    </div>
  );
}

function PortalNav({ portal, onNavigate }: { portal: PortalConfig; onNavigate?: () => void }) {
  const pathname = usePathname();

  return (
    <nav aria-label={`${portal.label} portal`}>
      <p className="mb-3 px-3 text-xs font-extrabold tracking-[0.12em] text-muted-foreground uppercase">
        {portal.label}
      </p>
      <ul className="flex flex-col gap-0.5">
        {portal.tabs.map((tab) => {
          const active = isTabActive(pathname, portal, tab);
          const Icon = tab.icon;
          return (
            <li key={tab.slug}>
              <Link
                href={tabHref(portal, tab)}
                aria-current={active ? "page" : undefined}
                onClick={onNavigate}
                className={cn(
                  "flex min-h-11 items-center gap-3 rounded-md px-3 text-[15px] font-bold text-ink transition-colors hover:bg-primary-tint hover:text-primary-pressed",
                  active && "bg-primary-tint text-primary-pressed",
                )}
              >
                <Icon className="size-5 text-primary" strokeWidth={1.75} aria-hidden="true" />
                {tab.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
