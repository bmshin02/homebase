import { CalendarCheckIcon, HourglassIcon, PackageIcon } from "lucide-react";
import { BoxDoodle } from "@/components/brand/doodles";
import { EmptyState, PageHeader, StatCard, getTab, tabMetadata } from "@/components/portal";

export const metadata = tabMetadata("student", "");

export default function StudentOverviewPage() {
  const tab = getTab("student", "");
  return (
    <>
      <PageHeader title={tab.label} description={tab.description} />
      <div className="mb-6 grid gap-4 sm:grid-cols-3">
        <StatCard label="Active bookings" value={0} icon={CalendarCheckIcon} />
        <StatCard label="Stored boxes" value={0} icon={PackageIcon} />
        <StatCard label="Storage time elapsed" value="–" icon={HourglassIcon} />
      </div>
      <EmptyState
        illustration={<BoxDoodle className="size-20" />}
        title={tab.empty.title}
        body={tab.empty.body}
        action={tab.empty.action}
      />
    </>
  );
}
