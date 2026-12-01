import { TabPlaceholder, tabMetadata } from "@/components/portal";

export const metadata = tabMetadata("student", "messages");

export default function Page() {
  return <TabPlaceholder role="student" slug="messages" />;
}
