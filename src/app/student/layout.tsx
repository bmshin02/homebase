import { DemoBanner, PortalShell } from "@/components/portal";

export default function StudentLayout({ children }: LayoutProps<"/student">) {
  return (
    <PortalShell role="student" banner={<DemoBanner role="student" />}>
      {children}
    </PortalShell>
  );
}
