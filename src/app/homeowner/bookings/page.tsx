import { tabMetadata } from "@/components/portal";
import { BookingList } from "@/components/portal/booking-list";

export const metadata = tabMetadata("homeowner", "bookings");

export default function Page() {
  return <BookingList role="homeowner" />;
}
