import Link from "next/link";
import { buttonClass } from "@/components/ui/styles";

export default function NotFound() {
  return (
    <main id="main" className="mx-auto flex min-h-[60dvh] max-w-lg flex-col justify-center gap-4 px-5 py-12">
      <h1 className="text-2xl font-bold">We couldn&apos;t find that page</h1>
      <p className="text-ink-muted">It may have moved, or you may not have access to it.</p>
      <Link href="/" className={buttonClass("primary", "md", "self-start")}>
        Go home
      </Link>
    </main>
  );
}
