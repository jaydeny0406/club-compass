import type { NextRequest } from "next/server";
import { isPictureFile, PICTURE_BUCKET } from "@/lib/pictures/address";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { isId } from "@/lib/validation/fields";

const NOT_HERE = () => new Response(null, { status: 404, headers: { "Cache-Control": "no-store" } });

/**
 * A club's picture, for people who are signed in at the school. The database decides who can see it,
 * with the same rule as for the club itself. A new picture has a new address, so browsers can keep
 * this one; after a day they ask again, in case it was removed.
 */
export async function GET(_request: NextRequest, { params }: RouteContext<"/pictures/[activityId]/[file]">) {
  const { activityId, file } = await params;
  if (!isId(activityId) || !isPictureFile(file)) return NOT_HERE();
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.storage.from(PICTURE_BUCKET).download(`${activityId}/${file}`);
  if (error) return NOT_HERE();
  return new Response(data, { headers: { "Content-Type": "image/jpeg", "Cache-Control": "private, max-age=86400, immutable" } });
}
