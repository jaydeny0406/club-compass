import type { Metadata } from "next";
import { GroupEditor } from "@/features/admin/group-editor";
import { loadAllGroups } from "@/features/admin/queries";
import { ToolHeader } from "@/features/admin/tool-header";
import { requireArea } from "@/lib/auth/session";

export const metadata: Metadata = { title: "Categories" };

export default async function CategoriesPage({ params }: PageProps<"/s/[schoolSlug]/admin/categories">) {
  const { schoolSlug } = await params;
  const { school } = await requireArea(schoolSlug, "admin");
  const { categories, formats } = await loadAllGroups(school.id);
  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <ToolHeader schoolSlug={schoolSlug} title="Categories" intro="Every club has a category and a format. Students and teachers see them in this order." />
      <GroupEditor schoolSlug={schoolSlug} kind="category" groups={categories} />
      <GroupEditor schoolSlug={schoolSlug} kind="format" groups={formats} />
    </div>
  );
}
