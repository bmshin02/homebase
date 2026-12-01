import { DemoBanner, PortalShell } from "@/components/portal";

export default function HomeownerLayout({ children }: LayoutProps<"/homeowner">) {
  return (
    <PortalShell role="homeowner" banner={<DemoBanner role="homeowner" />}>
      {children}
    </PortalShell>
  );
}
