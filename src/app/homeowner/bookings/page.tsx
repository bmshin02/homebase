import { TabPlaceholder, tabMetadata } from "@/components/portal";

export const metadata = tabMetadata("homeowner", "bookings");

export default function Page() {
  return <TabPlaceholder role="homeowner" slug="bookings" />;
}
