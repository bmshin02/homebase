import { tabMetadata } from "@/components/portal";
import { StudentBoxes } from "@/components/portal/boxes/student-boxes";

export const metadata = tabMetadata("student", "boxes");

export default function Page() {
  return <StudentBoxes />;
}
