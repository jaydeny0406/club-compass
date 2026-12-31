"use client";
import { Link } from "@/components/ui/link";
import { useParams } from "next/navigation";
import { buttonClass } from "@/components/ui/styles";

/** For the "not found" page, which isn't told which school it belongs to. */
export function ExploreLink() {
  const { schoolSlug } = useParams<{ schoolSlug: string }>();
  return (
    <Link href={`/s/${schoolSlug}/explore`} className={buttonClass("primary")}>
      Explore activities
    </Link>
  );
}
