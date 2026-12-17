import type { ReactNode } from "react";

export type ArtName =
  | "logo"
  | "home"
  | "compass"
  | "books"
  | "plan"
  | "paper"
  | "review"
  | "cap"
  | "bulb"
  | "wave"
  | "star";

const ART_SHAPES: Record<ArtName, ReactNode> = {
  logo: (
    <>
      <path fill="#15b881" d="M2 11Q10 10 17 16V34Q11 29 2 29Z" />
      <path fill="#07875c" d="M34 11Q26 10 19 16V34Q25 29 34 29Z" />
      <path fill="#75ce50" d="M18 13Q18 2 30 2Q30 13 18 13" />
      <path fill="#2dbc91" d="M16 13Q7 13 7 5Q16 5 16 13" />
    </>
  ),
  home: (
    <>
      <rect x="6" y="15" width="24" height="18" rx="4" fill="#30bd83" />
      <path
        d="M3 16L16 4Q18 2 20 4L33 16Q35 21 30 21L18 10L6 21Q1 21 3 16Z"
        fill="#08865d"
      />
      <rect x="14" y="22" width="8" height="11" rx="2" fill="#e7fff4" />
    </>
  ),
  compass: (
    <>
      <circle cx="18" cy="18" r="15" fill="#399be6" />
      <circle cx="18" cy="18" r="11.8" fill="#9ce1ff" />
      <path fill="#fb584e" d="M9 27L15 15L27 9L21 21Z" />
      <path fill="white" d="M9 27L15 15L21 21Z" />
      <circle cx="18" cy="18" r="2" fill="#435884" />
    </>
  ),
  books: (
    <>
      <rect x="2" y="7" width="9" height="25" rx="2" fill="#4e91eb" />
      <rect x="12" y="3" width="9" height="29" rx="2" fill="#a777ed" />
      <g transform="rotate(-14 28 21)">
        <rect x="24" y="8" width="9" height="24" rx="2" fill="#ff9b43" />
        <path d="M26 13H31M26 26H31" stroke="#ffeda7" strokeWidth="2.5" />
      </g>
      <path
        d="M4 12H9M14 9H19M4 27H9M14 27H19"
        stroke="white"
        strokeOpacity=".8"
        strokeWidth="2.4"
      />
    </>
  ),
  plan: (
    <>
      <rect x="3" y="3" width="30" height="30" rx="7" fill="#9582ec" />
      <path
        d="M11 10V17H25V24M11 17V24"
        stroke="#e6dfff"
        fill="none"
        strokeWidth="2.4"
      />
      <rect x="7" y="7" width="9" height="6" rx="2" fill="white" />
      <circle cx="11" cy="25" r="4" fill="#ffc440" />
      <circle cx="25" cy="25" r="4" fill="#fff" />
    </>
  ),
  paper: (
    <>
      <path
        d="M5 6Q5 3 9 3H22L30 11V29Q30 33 26 33H9Q5 33 5 29Z"
        fill="#6bbaf5"
      />
      <path d="M22 3V11H30" fill="#267ecd" />
      <path
        d="M11 13H17M11 19H24M11 25H21"
        stroke="white"
        strokeWidth="2.5"
        strokeLinecap="round"
      />
    </>
  ),
  review: (
    <>
      <rect x="5" y="5" width="26" height="29" rx="5" fill="#ffac3f" />
      <rect x="9" y="10" width="18" height="20" rx="2" fill="#fff7e1" />
      <rect x="12" y="2" width="12" height="10" rx="3" fill="#de783a" />
      <path
        d="M13 20L17 24L24 16"
        fill="none"
        stroke="#25b47a"
        strokeWidth="3.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </>
  ),
  cap: (
    <>
      <path d="M7 16V26Q18 34 29 26V16" fill="#38588a" />
      <path d="M1 13L18 5L35 13L18 22Z" fill="#5978b1" />
      <path
        d="M19 13L31 17V25"
        stroke="#ffb732"
        strokeWidth="2.4"
        fill="none"
      />
      <circle cx="31" cy="25" r="2.5" fill="#ffb732" />
    </>
  ),
  bulb: (
    <>
      <path
        d="M13 25C13 20 6 20 6 13a12 12 0 0 1 24 0c0 7-7 7-7 12"
        fill="#ffc23e"
      />
      <path
        d="M18 26V17L14 13M18 17L22 13"
        stroke="#fff8bd"
        strokeWidth="2.8"
        fill="none"
        strokeLinecap="round"
      />
      <rect x="12" y="24" width="12" height="6" rx="2" fill="#7685a7" />
      <rect x="15" y="30" width="6" height="3" rx="1" fill="#344b69" />
      <path
        d="M11 12Q11 8 15 7"
        fill="none"
        stroke="#fff3ac"
        strokeWidth="3"
        strokeLinecap="round"
      />
    </>
  ),
  wave: (
    <>
      <g transform="rotate(-26 18 18)">
        <path
          fill="#ffbc40"
          d="M8 21V10Q10 6 12 10V18V6Q14 2 16 6V17V4Q18 0 20 4V17V7Q22 3 24 7V19L27 15Q31 12 30 17L27 26Q23 35 15 32Q8 30 8 21Z"
        />
        <path
          stroke="#e18a2b"
          strokeWidth="1.3"
          strokeLinecap="round"
          d="M20 26Q19 22 24 19"
          fill="none"
        />
      </g>
      <path
        stroke="#efaa31"
        strokeWidth="2"
        strokeLinecap="round"
        fill="none"
        d="M3 22Q3 27 8 30M23 3Q29 3 31 9"
      />
    </>
  ),
  star: (
    <>
      <path
        d="M18 1C20 13 21 16 34 19Q21 20 18 35Q16 22 2 19Q16 16 18 1Z"
        fill="#906bea"
      />
      <path d="M29 0L31 5L36 7L31 9L29 14L27 9L22 7L27 5Z" fill="#c693ff" />
    </>
  ),
};

export function Art({ name, size = 26 }: { name: ArtName; size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 36 36"
      aria-hidden="true"
      style={{ flex: "none" }}
    >
      {ART_SHAPES[name]}
    </svg>
  );
}

export type LineIconName =
  | "bell"
  | "menu"
  | "panel"
  | "chevronRight"
  | "chevronDown"
  | "arrowRight"
  | "check"
  | "plus"
  | "settings"
  | "shield"
  | "x"
  | "flask";

const LINE_PATHS: Record<LineIconName, string> = {
  bell: "M6 9a6 6 0 1 1 12 0c0 6 3 6 3 8H3c0-2 3-2 3-8m4 11a2.5 2.5 0 0 0 4 0",
  menu: "M4 6h16M4 12h16M4 18h16",
  panel:
    "M3 5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5Zm6-2v18",
  chevronRight: "m9 18 6-6-6-6",
  chevronDown: "m6 9 6 6 6-6",
  arrowRight: "M5 12h14m-6-6 6 6-6 6",
  check: "M5 12l5 5L20 7",
  plus: "M12 5v14M5 12h14",
  settings:
    "M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6Zm7.4-1.5a1.6 1.6 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.6 1.6 0 0 0-1.8-.3 1.6 1.6 0 0 0-1 1.5V20a2 2 0 1 1-4 0v-.1a1.6 1.6 0 0 0-1-1.5 1.6 1.6 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.6 1.6 0 0 0 .3-1.8 1.6 1.6 0 0 0-1.5-1H4a2 2 0 1 1 0-4h.1a1.6 1.6 0 0 0 1.5-1 1.6 1.6 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.6 1.6 0 0 0 1.8.3h.1a1.6 1.6 0 0 0 1-1.5V4a2 2 0 1 1 4 0v.1a1.6 1.6 0 0 0 1 1.5 1.6 1.6 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.6 1.6 0 0 0-.3 1.8v.1a1.6 1.6 0 0 0 1.5 1H20a2 2 0 1 1 0 4h-.1a1.6 1.6 0 0 0-1.5 1Z",
  shield: "M12 2 4 5v6c0 5.5 3.4 9.5 8 11 4.6-1.5 8-5.5 8-11V5l-8-3Z",
  x: "M18 6 6 18M6 6l12 12",
  flask: "M9 3h6m-5 0v5.5L5.2 17a2 2 0 0 0 1.7 3h10.2a2 2 0 0 0 1.7-3L14 8.5V3",
};

export function LineIcon({
  name,
  size = 18,
}: {
  name: LineIconName;
  size?: number;
}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.1"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      style={{ flex: "none" }}
    >
      <path d={LINE_PATHS[name]} />
    </svg>
  );
}
