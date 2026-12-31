export const ROLES = ["STUDENT", "STAFF", "ADMIN"] as const;
export type AppRole = (typeof ROLES)[number];

export const ROLE_LABEL: Record<AppRole, string> = {
  STUDENT: "Student",
  STAFF: "Staff",
  ADMIN: "Admin",
};

/** Which roles may open each portal area. ADMIN can use the staff portal (to repair data). */
export const AREA_ROLES = {
  student: ["STUDENT", "STAFF", "ADMIN"],
  staff: ["STAFF", "ADMIN"],
  admin: ["ADMIN"],
} as const satisfies Record<string, readonly AppRole[]>;

export type PortalArea = keyof typeof AREA_ROLES;

export function canAccessArea(role: AppRole, area: PortalArea): boolean {
  return (AREA_ROLES[area] as readonly AppRole[]).includes(role);
}

/** Landing page inside a school for each role. */
export function roleHomePath(schoolSlug: string, role: AppRole): string {
  switch (role) {
    case "ADMIN":
      return `/s/${schoolSlug}/admin`;
    case "STAFF":
      return `/s/${schoolSlug}/staff/activities`;
    default:
      return `/s/${schoolSlug}/explore`;
  }
}

/**
 * Only allow same-site relative redirect targets (prevents open redirects through ?next=).
 */
export function safeNextPath(next: string | null | undefined): string | null {
  if (!next) return null;
  if (!next.startsWith("/") || next.startsWith("//") || next.startsWith("/\\")) return null;
  if (/[\r\n]/.test(next)) return null;
  return next;
}
