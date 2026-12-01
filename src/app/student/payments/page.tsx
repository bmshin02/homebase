import { TabPlaceholder, tabMetadata } from "@/components/portal";

export const metadata = tabMetadata("student", "payments");

export default function Page() {
  return <TabPlaceholder role="student" slug="payments" />;
}
