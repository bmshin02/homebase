import { tabMetadata } from "@/components/portal";
import { BookingMoney } from "@/components/portal/booking-dashboard";

export const metadata = tabMetadata("homeowner", "earnings");

export default function Page() {
  return <BookingMoney role="homeowner" />;
}
