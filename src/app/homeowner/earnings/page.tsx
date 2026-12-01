import { TabPlaceholder, tabMetadata } from "@/components/portal";

export const metadata = tabMetadata("homeowner", "earnings");

export default function Page() {
  return <TabPlaceholder role="homeowner" slug="earnings" />;
}
