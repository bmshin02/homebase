import { tabMetadata } from "@/components/portal";
import { HostInventory } from "@/components/portal/boxes/host-inventory";

export const metadata = tabMetadata("homeowner", "inventory");

export default function Page() {
  return <HostInventory />;
}
