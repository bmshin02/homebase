import type { Metadata } from "next";
import { AutoplayDemo } from "@/components/demo/autoplay-demo";
import { Container } from "@/components/site/marketing";

export const metadata: Metadata = { title: "Watch the HomeBase demo" };

export default function AutoplayPage() {
  return (
    <Container className="py-10 sm:py-14">
      <h1 className="font-heading text-4xl font-semibold sm:text-5xl">Watch a HomeBase booking</h1>
      <p className="mt-3 max-w-2xl text-lg">See how a student and homeowner go from finding storage to the final payout. The demo runs automatically with sample data.</p>
      <AutoplayDemo />
    </Container>
  );
}
