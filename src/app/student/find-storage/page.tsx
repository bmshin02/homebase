import { tabMetadata } from "@/components/portal";
import { FindStorage } from "@/components/site/find-storage";

export const metadata = tabMetadata("student", "find-storage");

export default function Page() {
  return <FindStorage />;
}
