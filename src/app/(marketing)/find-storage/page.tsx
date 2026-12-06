import type { Metadata } from "next";
import { Suspense } from "react";
import { Container } from "@/components/site/marketing";
import { FindStorage, HomepageSearch } from "@/components/site/find-storage";

export const metadata: Metadata = { title: "Find Storage" };

export default function FindStoragePage() {
  return (
    <Container className="py-10 sm:py-14">
      <Suspense fallback={<p role="status">Loading storage search…</p>}>
        <HomepageSearch />
        <FindStorage />
      </Suspense>
    </Container>
  );
}
