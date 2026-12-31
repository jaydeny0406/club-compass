import type { Metadata } from "next";
import Link from "next/link";
import { requireMembership } from "@/lib/auth/session";
import { roleHomePath } from "@/lib/permissions/roles";
import { buttonClass, cardClass } from "@/components/ui/styles";

export const metadata: Metadata = { title: "Not allowed" };

const AREA_LABEL: Record<string, string> = { staff: "the staff portal", admin: "the admin portal", calendar: "the students’ calendar" };

export default async function DeniedPage({ params, searchParams }: PageProps<"/s/[schoolSlug]/denied">) {
  const { schoolSlug } = await params;
  const { area } = await searchParams;
  const { school, role } = await requireMembership(schoolSlug);
  const label = (typeof area === "string" && AREA_LABEL[area]) || "that page";

  return (
    <section className={`${cardClass} mx-auto max-w-lg space-y-4 p-6`}>
      <h1 className="text-2xl font-bold">You don&apos;t have access to {label}</h1>
      <p className="text-ink-muted">
        Your account at {school.name} doesn&apos;t include that area. If you think this is a mistake, contact your
        school&apos;s Club Compass administrator.
      </p>
      <Link href={roleHomePath(school.slug, role)} className={buttonClass("primary")}>
        Go to my home page
      </Link>
    </section>
  );
}
