import type { Metadata } from "next";
import Link from "next/link";
import { FaqSections } from "@/components/site/faq-sections";
import { Container } from "@/components/site/marketing";

export const metadata: Metadata = { title: "Help Center" };

export default function HelpPage() {
  return (
    <>
      <Container className="pt-12 sm:pt-16">
        <h1 className="text-[40px] font-semibold sm:text-[56px]">Help Center</h1>
        <p className="mt-4 text-lg">Find answers about student storage, hosting, and payments.</p>
        <Link href="/about#contact" className="mt-3 inline-block font-bold text-primary underline underline-offset-4">
          Contact the HomeBase team
        </Link>
      </Container>
      <FaqSections />
    </>
  );
}
