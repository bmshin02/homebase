import type { Metadata } from "next";
import Link from "next/link";
import { RolePicker } from "@/components/demo/role-picker";
import { ResetDemoButton } from "@/components/demo/reset-demo-button";
import { Container } from "@/components/site/marketing";
import { buttonVariants } from "@/components/ui/button";

export const metadata: Metadata = {
  title: "Try the demo",
  description: "Walk through a HomeBase booking as a student or a homeowner. No account or payment required.",
};

export default function DemoPage() {
  return (
    <Container className="py-12 sm:py-16">
      <div className="max-w-2xl">
        <p className="text-xs font-extrabold tracking-[0.12em] text-primary uppercase">Try the demo</p>
        <h1 className="mt-2 font-heading text-4xl font-semibold text-ink sm:text-5xl">
          See a summer of storage in three minutes
        </h1>
        <p className="mt-4 text-lg text-muted-foreground">
          Pick a side and follow six short steps with sample data. No account or payment required.
        </p>
        <Link href="/demo/autoplay" className={buttonVariants({ className: "mt-5" })}>Watch the automatic demo</Link>
      </div>

      <div className="mt-10">
        <RolePicker />
      </div>

      <p className="mt-8 text-sm text-muted-foreground">
        Both sides share one booking, so you can switch any time from the banner in the portal.{" "}
        <ResetDemoButton />
      </p>
    </Container>
  );
}
