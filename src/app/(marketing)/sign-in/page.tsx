import type { Metadata } from "next";
import { SignIn } from "@/components/demo/sign-in";
import { Container } from "@/components/site/marketing";

export const metadata: Metadata = {
  title: "Sign in",
  description: "Sign in to the HomeBase demo as a student or a homeowner with a demo account.",
};

export default function SignInPage() {
  return (
    <Container className="py-12 sm:py-16">
      <div className="max-w-2xl">
        <p className="text-xs font-extrabold tracking-[0.12em] text-primary uppercase">Demo accounts</p>
        <h1 className="mt-2 font-heading text-4xl font-semibold text-ink sm:text-5xl">Welcome back</h1>
        <p className="mt-4 text-lg text-muted-foreground">
          Sign in as Alex, a student storing for the summer, or Maria, a homeowner with space to share.
        </p>
      </div>
      <div className="mt-10">
        <SignIn />
      </div>
    </Container>
  );
}
