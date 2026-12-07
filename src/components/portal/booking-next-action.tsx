import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
import type { Booking, Role } from "@/lib/demo";

export function BookingNextAction({ booking, role, checkout = false, hasHomeownerPortal = true }: {
  booking: Booking;
  role: Role;
  checkout?: boolean;
  hasHomeownerPortal?: boolean;
}) {
  const checkoutHref = `/listings/${encodeURIComponent(booking.listingId)}#booking-${booking.id}`;
  const homeownerHref = `/homeowner/bookings#booking-${booking.id}`;
  const studentHref = `/student/bookings#booking-${booking.id}`;
  let title: string;
  let detail: string;
  let link: { href: string; label: string } | undefined;

  switch (booking.status) {
    case "requested":
      title = "Awaiting homeowner approval";
      detail = role === "homeowner" ? "Review the request, then accept or decline it below." : "The homeowner needs to accept before either person can sign.";
      if (role === "student") {
        if (hasHomeownerPortal) link = { href: homeownerHref, label: "Open this request as homeowner" };
        else if (!checkout) link = { href: checkoutHref, label: "Open demo checkout" };
      }
      break;
    case "accepted":
    case "signed":
      if (booking.signedBy && booking.hostSignedBy) {
        title = "Ready for student payment";
        detail = role === "student" ? "Both signatures are recorded. Complete the simulated payment." : "Both signatures are recorded. The student can now pay.";
        if (!checkout) link = { href: checkoutHref, label: role === "student" ? "Go to payment" : "Open student checkout" };
      } else if (!booking.signedBy && !booking.hostSignedBy) {
        title = "Both signatures needed";
        detail = role === "student" ? "Sign as the student. The homeowner also needs to sign before payment." : "Sign as the homeowner. The student also needs to sign before payment.";
        if (role === "student" && !checkout) link = { href: checkoutHref, label: "Review and sign" };
        else if (role === "student" && hasHomeownerPortal) link = { href: homeownerHref, label: "Open this booking as homeowner" };
      } else if (!booking.hostSignedBy) {
        title = "Awaiting homeowner signature";
        detail = role === "homeowner" ? "The student has signed. Review the agreement and add your signature below." : "You signed. The homeowner needs to sign before you can pay.";
        if (role === "student" && hasHomeownerPortal) link = { href: homeownerHref, label: "Open this booking as homeowner" };
        else if (role === "student" && !checkout) link = { href: checkoutHref, label: "Open demo checkout" };
      } else {
        title = "Awaiting student signature";
        detail = role === "student" ? "The homeowner has signed. Review the agreement and add your signature." : "You signed. The student needs to sign before paying.";
        if (!checkout) link = { href: checkoutHref, label: role === "student" ? "Review and sign" : "Open student checkout" };
      }
      break;
    case "paid":
      if (checkout) return null;
      title = "Ready for drop-off";
      detail = role === "student" ? "Payment is confirmed. Review your moving and drop-off options." : "Payment is confirmed. Open inventory to check in boxes at drop-off.";
      link = role === "student" ? { href: "/student/moving", label: "View moving options" } : { href: "/homeowner/inventory", label: "Open inventory" };
      break;
    default:
      return null;
  }

  return (
    <div className="grid gap-2 rounded-xl bg-primary-tint p-3 text-sm">
      <div aria-live="polite">
        <p className="font-bold text-primary-pressed">{title}</p>
        <p>{detail}</p>
      </div>
      {link && <Link href={link.href} className={buttonVariants({ variant: "outline", size: "sm", className: "h-auto min-h-9 w-fit max-w-full whitespace-normal" })}>{link.label}</Link>}
      {role === "homeowner" && booking.hostSignedBy && !booking.paidAt && (
        <Link href={studentHref} className="w-fit font-bold text-primary underline">View student bookings</Link>
      )}
    </div>
  );
}
