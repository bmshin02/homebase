import type { Metadata } from "next";
import Link from "next/link";
import { Section } from "@/components/site/marketing";
import { buttonVariants } from "@/components/ui/button";

export const metadata: Metadata = { title: "About" };

export default function AboutPage() {
  return (
    <Section>
      <div className="flex max-w-2xl flex-col items-start gap-5">
        <h1 className="text-[40px] font-semibold sm:text-[56px]">About HomeBase</h1>
        <p className="text-lg leading-relaxed">
          HomeBase is a student project exploring how people near campus can share spare storage
          space with students between leases, over summer break, or while they travel.
        </p>
        <p className="text-lg leading-relaxed">
          The demo uses sample listings near UC Irvine to show how students can find a space
          and how hosts can manage stored boxes and handoffs.
        </p>
        <Link href="/how-it-works" className={buttonVariants()}>How it works</Link>
      </div>
    </Section>
  );
}
