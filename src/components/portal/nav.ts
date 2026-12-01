import {
  CalendarCheckIcon,
  CalendarDaysIcon,
  CreditCardIcon,
  HouseIcon,
  InboxIcon,
  LayoutDashboardIcon,
  LifeBuoyIcon,
  MessageCircleIcon,
  PackageIcon,
  ScanBarcodeIcon,
  SearchIcon,
  TruckIcon,
  WalletIcon,
  WarehouseIcon,
  type LucideIcon,
} from "lucide-react";
import type { Role } from "@/lib/demo";

/*
 * Portal tabs for both roles (plan.md §5.3). Shared by the client shell
 * (sidebar, drawer) and the server tab pages (heading, empty state), so it
 * holds plain data only.
 */

export type PortalTab = {
  /** Route segment under the role base path; "" is the overview. */
  slug: string;
  label: string;
  icon: LucideIcon;
  /** One line under the page heading. */
  description: string;
  empty: {
    title: string;
    body: string;
    action?: { label: string; href: string };
  };
};

export type PortalConfig = {
  role: Role;
  /** Upper-case role label shown above the sidebar tabs. */
  label: string;
  basePath: `/${Role}`;
  tabs: PortalTab[];
};

export const PORTALS: Record<Role, PortalConfig> = {
  student: {
    role: "student",
    label: "Student",
    basePath: "/student",
    tabs: [
      {
        slug: "",
        label: "Overview",
        icon: LayoutDashboardIcon,
        description: "Where your things are, what's due next and when you get them back.",
        empty: {
          title: "Nothing stored yet",
          body: "Book a space near campus and your booking, boxes and deadlines show up here.",
          action: { label: "Find a space", href: "/student/find-storage" },
        },
      },
      {
        slug: "find-storage",
        label: "Find storage",
        icon: SearchIcon,
        description: "Tell HomeRobo what you're storing and see spaces that fit.",
        empty: {
          title: "Search is coming soon",
          body: "The space calculator, map and filters will live here.",
        },
      },
      {
        slug: "bookings",
        label: "My bookings",
        icon: CalendarCheckIcon,
        description: "Requests, contracts and past bookings.",
        empty: {
          title: "No bookings yet",
          body: "When you request a space, you can follow it here from request to pickup.",
          action: { label: "Find a space", href: "/student/find-storage" },
        },
      },
      {
        slug: "boxes",
        label: "My boxes",
        icon: PackageIcon,
        description: "Every box with its label, photos and status.",
        empty: {
          title: "No boxes yet",
          body: "Once you book a space, each box gets a label so you always know where it is.",
        },
      },
      {
        slug: "moving",
        label: "Moving",
        icon: TruckIcon,
        description: "How your things get to the host and back, with times and costs.",
        empty: {
          title: "No moves planned",
          body: "Pick a drop-off or pickup option when you book and it shows up here.",
        },
      },
      {
        slug: "payments",
        label: "Payments",
        icon: CreditCardIcon,
        description: "Receipts, refunds and the full price breakdown.",
        empty: {
          title: "No payments yet",
          body: "Your receipts and refunds will be listed here.",
        },
      },
      {
        slug: "messages",
        label: "Messages",
        icon: MessageCircleIcon,
        description: "Chat with your host and HomeBase support.",
        empty: {
          title: "No messages yet",
          body: "Messages with your host and support will show up here.",
        },
      },
      {
        slug: "help",
        label: "Help & settings",
        icon: LifeBuoyIcon,
        description: "Disputes, your profile and ID verification.",
        empty: {
          title: "Settings are coming soon",
          body: "You'll be able to report a problem, edit your profile and verify your ID here.",
        },
      },
    ],
  },
  homeowner: {
    role: "homeowner",
    label: "Homeowner",
    basePath: "/homeowner",
    tabs: [
      {
        slug: "",
        label: "Overview",
        icon: HouseIcon,
        description: "What you're earning, how much space is free and what's due.",
        empty: {
          title: "No bookings yet",
          body: "List your space and new requests, check-ins and payouts show up here.",
          action: { label: "Add a space", href: "/homeowner/spaces" },
        },
      },
      {
        slug: "spaces",
        label: "My spaces",
        icon: WarehouseIcon,
        description: "Add, edit and pause your listings.",
        empty: {
          title: "No spaces listed",
          body: "Add your garage, basement or spare room so students nearby can find it.",
        },
      },
      {
        slug: "bookings",
        label: "Requests & bookings",
        icon: InboxIcon,
        description: "Accept or decline requests and see your contracts.",
        empty: {
          title: "No requests yet",
          body: "When a student asks to book your space, you'll accept or decline it here.",
        },
      },
      {
        slug: "inventory",
        label: "Inventory & check-ins",
        icon: ScanBarcodeIcon,
        description: "Scan boxes, take photos and submit check-ins.",
        empty: {
          title: "Nothing to check in",
          body: "Boxes you're storing and upcoming check-ins will be listed here.",
        },
      },
      {
        slug: "calendar",
        label: "Calendar",
        icon: CalendarDaysIcon,
        description: "Your availability and drop-off and pickup times.",
        empty: {
          title: "Your calendar is clear",
          body: "Drop-offs, check-ins and pickups will show up here.",
        },
      },
      {
        slug: "earnings",
        label: "Earnings",
        icon: WalletIcon,
        description: "Your 40/60 payouts and payout history.",
        empty: {
          title: "No earnings yet",
          body: "You get 40% after the midpoint check-in and 60% after pickup.",
        },
      },
      {
        slug: "messages",
        label: "Messages",
        icon: MessageCircleIcon,
        description: "Chat with the students storing with you.",
        empty: {
          title: "No messages yet",
          body: "Messages from students will show up here.",
        },
      },
      {
        slug: "help",
        label: "Help & settings",
        icon: LifeBuoyIcon,
        description: "Report an incident, verify your identity and set up payouts.",
        empty: {
          title: "Settings are coming soon",
          body: "You'll be able to report an incident, verify your ID and add payout details here.",
        },
      },
    ],
  },
};

export function tabHref(portal: PortalConfig, tab: PortalTab): string {
  return tab.slug ? `${portal.basePath}/${tab.slug}` : portal.basePath;
}

/** The overview matches only its own path; other tabs also match sub-pages. */
export function isTabActive(pathname: string, portal: PortalConfig, tab: PortalTab): boolean {
  const href = tabHref(portal, tab);
  if (!tab.slug) return pathname === href;
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function getTab(role: Role, slug: string): PortalTab {
  const tab = PORTALS[role].tabs.find((t) => t.slug === slug);
  if (!tab) throw new Error(`Unknown ${role} portal tab: "${slug}"`);
  return tab;
}
