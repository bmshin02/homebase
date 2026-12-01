import type { Metadata } from "next";
import { Section } from "@/components/site/marketing";

export const metadata: Metadata = { title: "Draft Terms" };

export default function TermsPage() {
  return (
    <Section>
      <article className="max-w-2xl space-y-8">
        <header className="space-y-3">
          <h1 className="text-[40px] font-semibold sm:text-[56px]">Draft Terms</h1>
          <p>HomeBase is a student project. The demo uses fictional listings, simulated bookings, and test payments.</p>
        </header>
        <section className="space-y-2">
          <h2 className="text-2xl font-semibold">Trying the demo</h2>
          <p>Use the sample listings and details to try the booking and hosting flows. Demo actions simulate a transaction.</p>
        </section>
        <section className="space-y-2">
          <h2 className="text-2xl font-semibold">Proposed storage agreement</h2>
          <p>The planned agreement covers dates, price, allowed items, access, and retrieval. Damage, liability, and dispute terms are pending launch review.</p>
        </section>
      </article>
    </Section>
  );
}
