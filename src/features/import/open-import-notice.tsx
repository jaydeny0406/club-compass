import { Link } from "@/components/ui/link";
import { Notice } from "@/components/ui/notice";
import { buttonClass } from "@/components/ui/styles";

/** For administrators, on a club's own pages while the import that made it isn't finished. */
export function OpenImportNotice({ href }: { href: string }) {
  return (
    <Notice tone="info" title="This club comes from an import that isn’t finished">
      <div className="space-y-2">
        <p>Changes you make here are kept. When it looks right, publish it from the import, so its teachers get access too.</p>
        <Link href={href} className={buttonClass("secondary", "sm")}>
          Back to the import
        </Link>
      </div>
    </Notice>
  );
}
