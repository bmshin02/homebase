import { TabPlaceholder, tabMetadata } from "@/components/portal";

export const metadata = tabMetadata("student", "help");

export default function Page() {
  return <TabPlaceholder role="student" slug="help" />;
}
