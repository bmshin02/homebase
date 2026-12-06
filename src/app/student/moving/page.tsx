import { tabMetadata } from "@/components/portal";
import { StudentMoving } from "@/components/portal/moving";

export const metadata = tabMetadata("student", "moving");

export default function Page() {
  return <StudentMoving />;
}
