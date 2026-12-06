import Link from "next/link";
import { Logo } from "@/components/brand/logo";
import { PinDoodle } from "@/components/brand/doodles";
import { buttonVariants } from "@/components/ui/button";

export const metadata = { title: "Page not found · HomeBase" };

/** 404 for any unmatched URL. A Server Component: Next sends it with every route. */
export default function NotFound() {
  return (
    <main id="main" className="flex flex-1 flex-col items-center justify-center gap-6 px-6 py-16 text-center">
      <Link href="/" aria-label="HomeBase home">
        <Logo />
      </Link>
      <PinDoodle className="size-20 text-primary" />
      <div className="grid max-w-md gap-2">
        <h1 className="font-heading text-4xl font-medium text-primary">We couldn&apos;t find that page</h1>
        <p className="text-muted-foreground">The link may be old, or the page moved. Try finding storage or head back home.</p>
      </div>
      <div className="flex flex-wrap justify-center gap-3">
        <Link href="/find-storage" className={buttonVariants()}>
          Find storage
        </Link>
        <Link href="/" className={buttonVariants({ variant: "outline" })}>
          Go home
        </Link>
      </div>
    </main>
  );
}
