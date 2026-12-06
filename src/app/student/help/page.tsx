import { tabMetadata } from "@/components/portal";
import { HelpSettings } from "@/components/portal/help-settings";

export const metadata = tabMetadata("student", "help");

export default function Page() {
  return <HelpSettings role="student" />;
}
