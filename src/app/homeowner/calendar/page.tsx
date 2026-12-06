import { tabMetadata } from "@/components/portal";
import { HostCalendar } from "@/components/portal/calendar";

export const metadata = tabMetadata("homeowner", "calendar");

export default function Page() {
  return <HostCalendar />;
}
