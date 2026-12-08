"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { MenuIcon, XIcon } from "lucide-react";
import { Logo } from "@/components/brand/logo";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { useDemo } from "@/lib/demo";
import { portalHome } from "@/components/demo/progress";

const NAV = [
  { href: "/find-storage", label: "Find Storage" },
  { href: "/host", label: "Become a Host" },
  { href: "/how-it-works", label: "How It Works" },
  { href: "/trust-safety", label: "Trust & Safety" },
  { href: "/demo", label: "Try Demo" },
] as const;

export function SiteHeader() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const { state } = useDemo();
  // Demo sign-in (issue #75): Sign In until signed in, then a link to that account's portal.
  const nav = [
    ...NAV,
    state.signedIn ? { href: portalHome(state.role), label: "My portal" } : { href: "/sign-in", label: "Sign In" },
  ];

  return (
    <header className="border-b border-border bg-background">
      <div className="mx-auto flex h-18 max-w-6xl items-center justify-between gap-2 px-4 sm:px-10 lg:gap-3">
        <Link href="/" className="shrink-0" aria-label="HomeBase home" onClick={() => setOpen(false)}>
          <Logo />
        </Link>

        <nav aria-label="Main" className="hidden items-center gap-1 lg:flex">
          {nav.map((item) => {
            const active = pathname === item.href;
            return (
              <Link
                key={item.label}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "rounded-full px-3 py-2.5 text-[15px] font-bold whitespace-nowrap text-ink transition-colors hover:bg-primary-tint hover:text-primary-pressed",
                  active && "bg-primary-tint text-primary-pressed",
                )}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="flex shrink-0 items-center gap-2">
          <Link
            href="/about#contact"
            onClick={() => setOpen(false)}
            className={buttonVariants({ variant: "outline", size: "sm", className: "min-h-11 whitespace-nowrap" })}
          >
            Contact us
          </Link>
          <button
            type="button"
            className={cn(buttonVariants({ variant: "ghost", size: "icon-sm" }), "lg:hidden")}
            aria-expanded={open}
            aria-controls="mobile-nav"
            aria-label={open ? "Close menu" : "Open menu"}
            onClick={() => setOpen((v) => !v)}
          >
            {open ? <XIcon className="size-6" /> : <MenuIcon className="size-6" />}
          </button>
        </div>
      </div>

      {open && (
        <nav
          id="mobile-nav"
          aria-label="Main"
          className="border-t border-border px-4 pt-2 pb-4 lg:hidden"
        >
          <ul className="flex flex-col">
            {nav.map((item) => (
              <li key={item.label}>
                <Link
                  href={item.href}
                  aria-current={pathname === item.href ? "page" : undefined}
                  onClick={() => setOpen(false)}
                  className="flex min-h-12 items-center rounded-xl px-3 text-base font-bold text-ink hover:bg-primary-tint aria-[current=page]:text-primary"
                >
                  {item.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      )}
    </header>
  );
}
