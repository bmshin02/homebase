import { TabPlaceholder, tabMetadata } from "@/components/portal";

export const metadata = tabMetadata("homeowner", "spaces");

export default function Page() {
  return <TabPlaceholder role="homeowner" slug="spaces" />;
}
