import { TabPlaceholder, tabMetadata } from "@/components/portal";

export const metadata = tabMetadata("student", "moving");

export default function Page() {
  return <TabPlaceholder role="student" slug="moving" />;
}
