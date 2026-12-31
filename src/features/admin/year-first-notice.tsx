import { Link } from "@/components/ui/link";
import { Notice } from "@/components/ui/notice";

/** Every club page belongs to a school year. A new school has none yet, and then no club can be added. */
export function YearFirstNotice({ schoolSlug, isAdmin }: { schoolSlug: string; isAdmin: boolean }) {
  return (
    <Notice tone="warning" title="The school year comes first">
      {isAdmin ? (
        <>
          Clubs can be added once the school year is entered.{" "}
          <Link href={`/s/${schoolSlug}/admin/school-year`} className="font-semibold underline">
            Enter the school year
          </Link>
        </>
      ) : (
        "Clubs can be added once your administrator has entered the school year."
      )}
    </Notice>
  );
}
