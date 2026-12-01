import { TabPlaceholder, tabMetadata } from "@/components/portal";

export const metadata = tabMetadata("student", "boxes");

export default function Page() {
  return <TabPlaceholder role="student" slug="boxes" />;
}
