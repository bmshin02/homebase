import { TabPlaceholder, tabMetadata } from "@/components/portal";

export const metadata = tabMetadata("student", "bookings");

export default function Page() {
  return <TabPlaceholder role="student" slug="bookings" />;
}
