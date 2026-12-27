// The drawing behind a club's name: one simple shape per category, repeated softly and faded out
// toward the text, with a few large triangles. Only decoration.
import type { CategoryColorKey } from "@/lib/activities/catalog";

/** Drawn in a 64 by 64 box. */
const SHAPES: Partial<Record<CategoryColorKey, React.ReactNode>> = {
  stem: (
    <>
      <path d="M32 10l19 11v22L32 54 13 43V21z" />
      <circle cx="32" cy="32" r="6" />
    </>
  ),
  arts: (
    <>
      <path d="M24 45V17l22-5v28" />
      <circle cx="18" cy="45" r="6" />
      <circle cx="40" cy="40" r="6" />
    </>
  ),
  writing: <path d="M32 19c-6-5-13-6-21-5v32c8-1 15 0 21 5 6-5 13-6 21-5V14c-8-1-15 0-21 5zM32 19v32" />,
  business: (
    <>
      <rect x="11" y="21" width="42" height="30" rx="5" />
      <path d="M24 21v-4a4 4 0 0 1 4-4h8a4 4 0 0 1 4 4v4M11 34h42" />
    </>
  ),
  culture: (
    <>
      <circle cx="32" cy="32" r="21" />
      <path d="M11 32h42M32 11c9 7 9 35 0 42M32 11c-9 7-9 35 0 42" />
    </>
  ),
  recreation: (
    <>
      <rect x="12" y="12" width="40" height="40" rx="9" />
      <circle cx="23" cy="23" r="2.5" />
      <circle cx="32" cy="32" r="2.5" />
      <circle cx="41" cy="41" r="2.5" />
    </>
  ),
  health: <path d="M25 12h14v13h13v14H39v13H25V39H12V25h13z" />,
  service: <path d="M32 52C18 42 12 35 12 26a10 10 0 0 1 20-3 10 10 0 0 1 20 3c0 9-6 16-20 26z" />,
};
const OTHER = (
  <>
    <circle cx="32" cy="32" r="21" />
    <path d="M41 23l-6 12-12 6 6-12z" />
  </>
);

export function ClubArt({ colorKey }: { colorKey: string }) {
  return (
    <svg className="absolute inset-0 size-full" preserveAspectRatio="xMidYMid slice" viewBox="0 0 1200 300" aria-hidden="true">
      <defs>
        <pattern id="club-shapes" width="92" height="80" patternUnits="userSpaceOnUse" patternTransform="rotate(-12)">
          <g fill="none" stroke="#fff" strokeOpacity=".17" strokeWidth="3" strokeLinejoin="round" strokeLinecap="round" transform="scale(.8)">
            {SHAPES[colorKey as CategoryColorKey] ?? OTHER}
          </g>
        </pattern>
        <linearGradient id="club-fade">
          <stop offset=".12" stopColor="#000" />
          <stop offset=".6" stopColor="#fff" />
        </linearGradient>
        <mask id="club-mask">
          <rect width="1200" height="300" fill="url(#club-fade)" />
        </mask>
      </defs>
      <rect width="1200" height="300" fill="url(#club-shapes)" mask="url(#club-mask)" />
      <g fill="#fff">
        <path d="M1010-20h260v340H820z" opacity=".07" />
        <path d="M1200 60v260H960z" opacity=".08" />
        <path d="M-20 320L190 90l150 230z" opacity=".05" />
      </g>
    </svg>
  );
}
