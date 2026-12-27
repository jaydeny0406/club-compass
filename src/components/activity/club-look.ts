// The words and icons of the club page's banner.
import type { IconName } from "@/components/ui/icon";
import type { ActivityNature, CategoryColorKey, TeamFormat } from "@/lib/activities/catalog";

/** One icon per category; keys without their own (no school uses them today) get the compass. */
const CATEGORY_ICONS: Partial<Record<CategoryColorKey, IconName>> = {
  stem: "flask",
  arts: "palette",
  writing: "pencil",
  business: "briefcase",
  culture: "globe",
  recreation: "smile",
  health: "cross",
  service: "heart",
};
export const categoryIcon = (colorKey: string): IconName => CATEGORY_ICONS[colorKey as CategoryColorKey] ?? "compass";

export type BannerPill = { icon: IconName; label: string };

export const NATURE_PILLS: Record<ActivityNature, BannerPill> = {
  COMPETITIVE: { icon: "trophy", label: "Competitive" },
  RECREATIONAL: { icon: "smile", label: "For fun" },
  SERVICE: { icon: "heart", label: "Service" },
  CREATIVE: { icon: "brush", label: "Creative" },
  ACADEMIC: { icon: "book", label: "Academic" },
};

export const TEAM_PILLS: Record<TeamFormat, BannerPill> = {
  INDIVIDUAL: { icon: "person", label: "Individual" },
  TEAM: { icon: "team", label: "Team" },
  BOTH: { icon: "team", label: "Individual and team" },
};
