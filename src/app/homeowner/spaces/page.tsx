import { tabMetadata } from "@/components/portal";
import { HostSpaces } from "@/components/portal/spaces";

export const metadata = tabMetadata("homeowner", "spaces");

export default function Page() {
  return <HostSpaces />;
}
