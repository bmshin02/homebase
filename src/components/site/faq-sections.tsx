import { FaqList } from "@/components/site/faq-list";
import { Section } from "@/components/site/marketing";
import { FAQ_GROUPS } from "@/content/faq";

export function FaqSections() {
  return FAQ_GROUPS.map((group) => (
    <Section key={group.id} id={group.id} className="py-10 sm:py-12">
      <h2 className="mb-6 text-[28px] font-semibold sm:text-[32px]">{group.title}</h2>
      <FaqList items={group.items} />
    </Section>
  ));
}
