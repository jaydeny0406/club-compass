import type { ComponentProps } from "react";
import NextLink from "next/link";

/**
 * A link that doesn't fetch its page before someone clicks it. Every page is made for the person who
 * is signed in, so nothing useful would arrive early. A list of clubs would only ask the server about
 * every club in it.
 */
export function Link(props: ComponentProps<typeof NextLink>) {
  return <NextLink prefetch={false} {...props} />;
}
