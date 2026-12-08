import type { Metadata } from "next";
import Link from "next/link";
import { Section } from "@/components/site/marketing";
import { buttonVariants } from "@/components/ui/button";

export const metadata: Metadata = { title: "About" };

const contacts = [
  {
    role: "Customer communication & outreach",
    people: [
      { name: "Keyou Zhou", email: "keyouz2@uci.edu" },
      { name: "Liz Vangyi", email: "lvangyi@uci.edu" },
    ],
  },
  {
    role: "Product vision, strategy and outreach",
    people: [{ name: "Meihui Zhang", email: "meihuiz2@uci.edu" }],
  },
  {
    role: "Website & tech maintenance",
    people: [
      { name: "Brandon Shin", email: "bmshin@uci.edu" },
      { name: "Thach Le “Thomas” Vo", email: "thomav4@uci.edu" },
    ],
  },
];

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
      <section id="contact" aria-labelledby="contact-heading" className="mt-12 scroll-mt-6">
        <h2 id="contact-heading" className="text-3xl font-semibold">Contact the HomeBase team</h2>
        <div className="mt-5 grid gap-4 md:grid-cols-3">
          {contacts.map(({ role, people }) => (
            <div key={role} className="min-w-0 rounded-2xl border border-border bg-card p-5">
              <h3 className="text-xl font-semibold">{role}</h3>
              <ul className="mt-3 space-y-3">
                {people.map(({ name, email }) => (
                  <li key={email}>
                    <p className="font-bold">{name}</p>
                    <a href={`mailto:${email}`} className="break-words text-primary underline underline-offset-4">{email}</a>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </section>
    </Section>
  );
}
