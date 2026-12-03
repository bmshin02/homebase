import { tabMetadata } from "@/components/portal";
import { BookingOverview } from "@/components/portal/booking-dashboard";

export const metadata = tabMetadata("homeowner", "");

export default function Page() {
  return <BookingOverview role="homeowner" />;
}
