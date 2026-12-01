import { TabPlaceholder, tabMetadata } from "@/components/portal";

export const metadata = tabMetadata("homeowner", "inventory");

export default function Page() {
  return <TabPlaceholder role="homeowner" slug="inventory" />;
}
