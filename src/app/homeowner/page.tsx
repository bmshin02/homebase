import { CalendarCheckIcon, WalletIcon, WarehouseIcon } from "lucide-react";
import { HouseDoodle } from "@/components/brand/doodles";
import { EmptyState, PageHeader, StatCard, getTab, tabMetadata } from "@/components/portal";

export const metadata = tabMetadata("homeowner", "");

export default function HomeownerOverviewPage() {
  const tab = getTab("homeowner", "");
  return (
    <>
      <PageHeader title={tab.label} description={tab.description} />
      <div className="mb-6 grid gap-4 sm:grid-cols-3">
        <StatCard label="Earnings" value="$0" hint="$0 paid · $0 pending" icon={WalletIcon} />
        <StatCard label="Bookings" value={0} icon={CalendarCheckIcon} />
        <StatCard label="Space occupied" value="0%" icon={WarehouseIcon} />
      </div>
      <EmptyState
        illustration={<HouseDoodle className="size-20" />}
        title={tab.empty.title}
        body={tab.empty.body}
        action={tab.empty.action}
      />
    </>
  );
}
