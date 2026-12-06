"use client";

import { useRouter } from "next/navigation";
import { BellIcon } from "lucide-react";
import { formatDemoDate, useDemo, type Role } from "@/lib/demo";
import { buttonVariants } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";

const SHOWN = 8;

/** Bell in the portal top bar (issue #35): unread count and the latest notifications. Closing marks them read. */
export function NotificationsMenu({ role }: { role: Role }) {
  const router = useRouter();
  const { state, actions, selectors } = useDemo();
  const unread = selectors.unreadNotifications(role).length;
  const items = state.notifications
    .filter((n) => n.role === role)
    .sort((a, b) => (a.at < b.at ? 1 : a.at > b.at ? -1 : 0))
    .slice(0, SHOWN);

  return (
    <DropdownMenu
      onOpenChange={(open) => {
        if (!open && unread > 0) actions.markNotificationsRead(role);
      }}
    >
      <DropdownMenuTrigger
        className={cn(buttonVariants({ variant: "ghost", size: "icon-sm" }), "relative")}
        aria-label={unread > 0 ? `Notifications, ${unread} unread` : "Notifications"}
      >
        <BellIcon className="size-5" strokeWidth={1.75} />
        {unread > 0 && (
          <span className="absolute -top-0.5 -right-0.5 flex min-w-4.5 items-center justify-center rounded-full bg-sun px-1 text-[11px] leading-4.5 font-extrabold text-ink">
            {unread > 9 ? "9+" : unread}
          </span>
        )}
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-[min(22rem,calc(100vw-2rem))] p-1.5">
        <p className="px-2 pt-1.5 pb-2 font-heading text-base font-medium text-primary">Notifications</p>
        <DropdownMenuSeparator />
        {items.length === 0 ? (
          <p className="px-2 py-6 text-center text-sm text-muted-foreground">Nothing yet. Updates about your bookings show up here.</p>
        ) : (
          items.map((n) => (
            <DropdownMenuItem
              key={n.id}
              className="flex-col items-start gap-0.5 px-2 py-2.5"
              onClick={() => n.href && router.push(n.href)}
            >
              <span className="flex w-full items-start gap-2">
                <span
                  className={cn("mt-1.5 size-2 shrink-0 rounded-full", n.read ? "bg-transparent" : "bg-primary")}
                  aria-label={n.read ? undefined : "Unread"}
                />
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-bold text-ink">{n.title}</span>
                  <span className="block text-xs text-muted-foreground">{n.body}</span>
                  <span className="mt-0.5 block text-[11px] text-muted-foreground">{formatDemoDate(n.at)}</span>
                </span>
              </span>
            </DropdownMenuItem>
          ))
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
