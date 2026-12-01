import type { Metadata } from "next";
import {
  AgreementDoodle,
  BoxesDoodle,
  CalendarDoodle,
  LockDoodle,
  ShieldDoodle,
  StarDoodle,
} from "@/components/brand/doodles";
import { Feature, Section, SectionHeading } from "@/components/site/marketing";
import { PayoutTimeline } from "@/components/site/payout-timeline";

export const metadata: Metadata = {
  title: "Trust & Safety | HomeBase",
  description: "How HomeBase handles storage agreements, inventory, payments, and disputes.",
};

export default function TrustSafetyPage() {
  return (
    <>
      <Section>
        <h1 className="text-[40px] leading-tight font-semibold sm:text-[56px]">Trust &amp; Safety</h1>
        <p className="mt-4 max-w-2xl text-lg leading-relaxed">
          See what students and hosts can expect from booking through retrieval.
          The demo uses sample data, simulated verification, and test payments.
        </p>
        <ul className="mt-10 grid gap-6 md:grid-cols-2">
          <Feature icon={<ShieldDoodle />} title="Student and host verification" headingLevel={2}>
            Students verify a school email and both parties complete an identity check in the
            planned booking flow.
          </Feature>
          <Feature icon={<AgreementDoodle />} title="Signed storage agreement" headingLevel={2}>
            Both parties review and sign the agreed dates, price, stored items, and access rules.
            Insurance and damage or loss terms are drafts pending launch review.
          </Feature>
          <Feature icon={<BoxesDoodle />} title="Box labels and photos" headingLevel={2}>
            Barcode labels identify each box. Inventory records and photos document its condition
            at handoff and return.
          </Feature>
          <Feature icon={<CalendarDoodle />} title="Midpoint check-in" headingLevel={2}>
            The host scans the boxes and adds photos so the student can review the inventory
            while it is in storage.
          </Feature>
          <Feature icon={<LockDoodle />} title="Private storage address" headingLevel={2}>
            Public listings show the approximate area. The student sees the exact address
            after the booking is confirmed.
          </Feature>
          <Feature icon={<StarDoodle />} title="Help with a dispute" headingLevel={2}>
            The student can report missing or damaged items within the demo’s 48-hour retrieval
            window. The final payout stays pending while HomeBase reviews the issue and evidence.
          </Feature>
        </ul>
      </Section>
      <Section className="bg-primary-tint">
        <SectionHeading
          title="How the 40/60 payout works"
          intro="In this example, the host has completed the midpoint check-in. The final installment is held until retrieval, the end of the dispute window, and resolution of any open dispute."
        />
        <div className="mt-6">
          <PayoutTimeline
            total={200}
            midpoint={{ amount: 80, status: "released", date: "2027-07-15" }}
            final={{ amount: 120, status: "held", date: "2027-09-02" }}
          />
        </div>
      </Section>
    </>
  );
}
