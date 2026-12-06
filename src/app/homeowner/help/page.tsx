import { tabMetadata } from "@/components/portal";
import { HelpSettings } from "@/components/portal/help-settings";

export const metadata = tabMetadata("homeowner", "help");

export default function Page() {
  return <HelpSettings role="homeowner" />;
}
