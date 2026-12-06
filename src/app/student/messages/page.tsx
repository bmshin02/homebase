import { tabMetadata } from "@/components/portal";
import { MessagesTab } from "@/components/portal/messages";

export const metadata = tabMetadata("student", "messages");

export default function Page() {
  return <MessagesTab role="student" />;
}
