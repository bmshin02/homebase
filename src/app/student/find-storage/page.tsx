import { TabPlaceholder, tabMetadata } from "@/components/portal";

export const metadata = tabMetadata("student", "find-storage");

export default function Page() {
  return <TabPlaceholder role="student" slug="find-storage" />;
}
