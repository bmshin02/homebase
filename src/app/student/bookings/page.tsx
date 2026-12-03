import { tabMetadata } from "@/components/portal";
import { BookingList } from "@/components/portal/booking-list";

export const metadata = tabMetadata("student", "bookings");

export default function Page() {
  return <BookingList role="student" />;
}
