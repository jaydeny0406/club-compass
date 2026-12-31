import type { Metadata } from "next";
import { notFound } from "next/navigation";

export const metadata: Metadata = { title: "Page not found" };

/** Any address in a school that has no page of its own, so that the menu stays around the message. */
export default function MissingPage() {
  notFound();
}
