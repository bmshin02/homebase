import type { ComponentType } from "react";
import type { Metadata } from "next";
import type { Role } from "@/lib/demo";
import {
  AgreementDoodle,
  BoxDoodle,
  BoxesDoodle,
  CalendarDoodle,
  CoinsDoodle,
  HouseDoodle,
  KeyDoodle,
  ListDoodle,
  PinDoodle,
  ShieldDoodle,
} from "@/components/brand/doodles";
import { EmptyState } from "./empty-state";
import { PageHeader } from "./page-header";
import { getTab } from "./nav";

const DOODLES: Record<string, ComponentType<{ className?: string }>> = {
  "": BoxDoodle,
  "find-storage": PinDoodle,
  bookings: AgreementDoodle,
  boxes: BoxesDoodle,
  moving: KeyDoodle,
  payments: CoinsDoodle,
  messages: ListDoodle,
  help: ShieldDoodle,
  spaces: HouseDoodle,
  inventory: BoxesDoodle,
  calendar: CalendarDoodle,
  earnings: CoinsDoodle,
};

/** `<title>` for a portal tab: "My boxes · Student · HomeBase". */
export function tabMetadata(role: Role, slug: string): Metadata {
  const tab = getTab(role, slug);
  return { title: `${tab.label} · ${role === "student" ? "Student" : "Homeowner"}` };
}

/**
 * Placeholder for a portal tab: heading plus empty state. Each tab's issue
 * replaces this with the real screen.
 */
export function TabPlaceholder({ role, slug }: { role: Role; slug: string }) {
  const tab = getTab(role, slug);
  const Doodle = DOODLES[slug] ?? BoxDoodle;

  return (
    <>
      <PageHeader title={tab.label} description={tab.description} />
      <EmptyState
        illustration={<Doodle className="size-20" />}
        title={tab.empty.title}
        body={tab.empty.body}
        action={tab.empty.action}
      />
    </>
  );
}
