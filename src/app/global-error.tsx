"use client";
import { PageError, type PageErrorProps } from "@/components/layout/page-error";
import "./globals.css";

/** Only for the case that not even the frame around all pages works. It replaces that frame, so it needs its own. */
export default function GlobalErrorPage(props: PageErrorProps) {
  return (
    <html lang="en">
      <body className="min-h-dvh">
        <title>Something went wrong · Club Compass</title>
        <main id="main" className="mx-auto flex min-h-[60dvh] max-w-lg flex-col justify-center px-5 py-12">
          <PageError {...props} />
        </main>
      </body>
    </html>
  );
}
