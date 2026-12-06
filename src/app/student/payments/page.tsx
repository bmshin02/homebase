import { tabMetadata } from "@/components/portal";
import { BookingMoney } from "@/components/portal/booking-dashboard";

export const metadata = tabMetadata("student", "payments");

export default function Page() {
  return <BookingMoney role="student" />;
}
