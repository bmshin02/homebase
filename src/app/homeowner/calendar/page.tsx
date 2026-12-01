import { TabPlaceholder, tabMetadata } from "@/components/portal";

export const metadata = tabMetadata("homeowner", "calendar");

export default function Page() {
  return <TabPlaceholder role="homeowner" slug="calendar" />;
}
