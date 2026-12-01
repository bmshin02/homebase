import { TabPlaceholder, tabMetadata } from "@/components/portal";

export const metadata = tabMetadata("homeowner", "messages");

export default function Page() {
  return <TabPlaceholder role="homeowner" slug="messages" />;
}
