"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { LifeBuoyIcon, LogOutIcon, RepeatIcon } from "lucide-react";
import { useDemo, type Role } from "@/lib/demo";
import { buttonVariants } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { guide, useGuide } from "@/components/demo/guide-store";
import { ROLE_LABEL, otherRole, portalHome } from "@/components/demo/progress";

/**
 * Profile button in the portal top bar (issue #75): the signed-in demo account,
 * with Help & settings, switch to the other demo account, and sign out.
 */
export function AccountMenu({ role, onNavigate }: { role: Role; onNavigate?: () => void }) {
  const router = useRouter();
  const open = useGuide();
  const { state, actions, selectors } = useDemo();

  if (!state.signedIn) {
    return (
      <Link href="/sign-in" onClick={onNavigate} className={buttonVariants({ variant: "outline", size: "sm" })}>
        Sign in
      </Link>
    );
  }

  const { person, email } = selectors.account(role);
  const other = otherRole(role);
  const otherPerson = selectors.account(other).person;

  const go = (href: string) => {
    onNavigate?.();
    router.push(href);
  };

  const switchAccount = () => {
    actions.signIn(other);
    if (open) guide.open(other);
    go(portalHome(other));
  };

  const signOut = () => {
    actions.signOut();
    guide.close();
    go("/");
  };

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        className="flex size-10 items-center justify-center rounded-full transition-shadow hover:ring-3 hover:ring-primary-tint focus-visible:ring-3 focus-visible:ring-primary-tint focus-visible:outline-none"
        aria-label={`Account: ${person.firstName}`}
      >
        <Image src={person.avatar} alt="" width={40} height={40} className="rounded-full" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-64 p-1.5">
        <div className="flex items-center gap-3 px-2 py-2">
          <Image src={person.avatar} alt="" width={40} height={40} className="rounded-full" />
          <div className="min-w-0">
            <p className="font-bold text-ink">{person.firstName}</p>
            <p className="truncate text-xs text-muted-foreground">{email}</p>
            <p className="text-xs font-bold text-primary">{ROLE_LABEL[role]} · demo account</p>
          </div>
        </div>
        <DropdownMenuSeparator />
        <DropdownMenuItem className="min-h-10 px-2 text-[15px]" onClick={() => go(`${portalHome(role)}/help`)}>
          <LifeBuoyIcon className="text-primary" />
          Help &amp; settings
        </DropdownMenuItem>
        <DropdownMenuItem className="min-h-10 px-2 text-[15px]" onClick={switchAccount}>
          <RepeatIcon className="text-primary" />
          Switch to {otherPerson.firstName} ({ROLE_LABEL[other].toLowerCase()})
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem className="min-h-10 px-2 text-[15px]" onClick={signOut}>
          <LogOutIcon className="text-primary" />
          Sign out
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
