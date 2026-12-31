import type { Metadata } from "next";
import { Link } from "@/components/ui/link";
import { buttonClass } from "@/components/ui/styles";

export const metadata: Metadata = { title: "Page not found" };

export default function NotFound() {
  return (
    <main id="main" className="mx-auto flex min-h-[60dvh] max-w-lg flex-col justify-center gap-4 px-5 py-12">
      <h1 className="text-2xl font-bold">We couldn&apos;t find that page</h1>
      <p className="text-ink-muted">The address may be wrong, or the page isn&apos;t there anymore.</p>
      <Link href="/" className={buttonClass("primary", "md", "self-start")}>
        Go home
      </Link>
    </main>
  );
}
