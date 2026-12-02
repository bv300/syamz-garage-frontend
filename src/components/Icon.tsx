export type IconName =
  | "grid"
  | "calendar"
  | "wrench"
  | "users"
  | "box"
  | "gift"
  | "chart"
  | "shield"
  | "arrow"
  | "search"
  | "bell"
  | "plus"
  | "car"
  | "clock"
  | "check"
  | "close"
  | "external";

const paths: Record<IconName, string> = {
  grid: "M3 3h7v7H3zM14 3h7v7h-7zM14 14h7v7h-7zM3 14h7v7H3z",
  calendar: "M7 2v4m10-4v4M3 9h18M5 4h14a2 2 0 0 1 2 2v13H3V6a2 2 0 0 1 2-2z",
  wrench: "M14.7 6.3a5 5 0 0 0-6.4 6.4L3 18l3 3 5.3-5.3a5 5 0 0 0 6.4-6.4l-3 3-3-3z",
  users: "M16 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2m6-10a4 4 0 1 0 0-8 4 4 0 0 0 0 8zm7-7.5a4 4 0 0 1 0 7.8M20 15a4 4 0 0 1 2 3.5V21",
  box: "m12 3 9 5-9 5-9-5zm-9 5v10l9 5 9-5V8m-9 5v10",
  gift: "M3 8h18v4H3zm2 4v9h14v-9m-7-4v13m0-13H8.5a2.5 2.5 0 1 1 2.5-2.5zm0 0h3.5a2.5 2.5 0 1 0-2.5-2.5",
  chart: "M3 3v18h18M8 15l4-4 3 3 6-7",
  shield: "M12 22s8-4 8-11V5l-8-3-8 3v6c0 7 8 11 8 11zm-3-11 2 2 4-4",
  arrow: "M5 12h14m-7-7 7 7-7 7",
  search: "m20 20-4.5-4.5M18 10.5a7.5 7.5 0 1 1-15 0 7.5 7.5 0 0 1 15 0z",
  bell: "M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9m-8 12h4",
  plus: "M12 5v14m-7-7h14",
  car: "m5 11 2-5h10l2 5m-16 0h18v8h-2v-2H4v2H2zm2 0v-2m14 2v-2M6 15h.01M18 15h.01",
  clock: "M12 8v5l3 2m6-3a9 9 0 1 1-18 0 9 9 0 0 1 18 0z",
  check: "m5 12 4 4L19 6",
  close: "m18 6-12 12M6 6l12 12",
  external: "M14 3h7v7m0-7-10 10m7 2v5H4V6h5",
};

export default function Icon({ name, size = 18 }: { name: IconName; size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      <path d={paths[name]} />
    </svg>
  );
}
