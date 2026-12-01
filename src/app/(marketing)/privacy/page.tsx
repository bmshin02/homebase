import type { Metadata } from "next";
import { Section } from "@/components/site/marketing";

export const metadata: Metadata = { title: "Draft Privacy Notice" };

export default function PrivacyPage() {
  return (
    <Section>
      <article className="max-w-2xl space-y-8">
        <header className="space-y-3">
          <h1 className="text-[40px] font-semibold sm:text-[56px]">Draft Privacy Notice</h1>
          <p>HomeBase is a student project. This draft describes the intended demo experience.</p>
        </header>
        <section className="space-y-2">
          <h2 className="text-2xl font-semibold">Information you enter</h2>
          <p>Use sample names, addresses, belongings, and payment details when trying the demo.</p>
        </section>
        <section className="space-y-2">
          <h2 className="text-2xl font-semibold">Listing locations</h2>
          <p>The proposed booking flow shows visitors an approximate area and shares the exact address with the student after confirmation.</p>
        </section>
        <section className="space-y-2">
          <h2 className="text-2xl font-semibold">Before launch</h2>
          <p>A live privacy notice will need to explain what HomeBase collects, who receives it, how long it is kept, and how users can request access or deletion.</p>
        </section>
      </article>
    </Section>
  );
}
