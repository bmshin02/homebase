import { Suspense } from "react";
import { ListingDetail } from "@/components/site/listing-detail";
import { Container } from "@/components/site/marketing";

async function Listing({ params }: Pick<PageProps<"/listings/[id]">, "params">) {
  const { id } = await params;
  return <ListingDetail id={id} />;
}

export default function ListingPage({ params }: PageProps<"/listings/[id]">) {
  return (
    <Container className="py-10 sm:py-14">
      <Suspense fallback={<p role="status">Loading listing…</p>}>
        <Listing params={params} />
      </Suspense>
    </Container>
  );
}
