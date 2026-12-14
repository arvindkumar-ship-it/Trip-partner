import type { SVGProps } from 'react';

/**
 * A small hand-drawn icon set on a 24px grid, 1.75px strokes, round joins.
 * Kept in one file so every icon shares the same weight and corner style.
 */
const PATHS = {
  arrowRight: 'M5 12h14M13 6l6 6-6 6',
  arrowLeft: 'M19 12H5M11 6l-6 6 6 6',
  chevronDown: 'M6 9l6 6 6-6',
  chevronLeft: 'M15 6l-6 6 6 6',
  chevronRight: 'M9 6l6 6-6 6',
  phone:
    'M5 4h3.2l1.6 4-2 1.3a11 11 0 0 0 6.9 6.9l1.3-2 4 1.6V19a1.8 1.8 0 0 1-1.9 1.8C10.4 20.3 3.7 13.6 3.2 5.9A1.8 1.8 0 0 1 5 4z',
  chat: 'M4.5 19.5l1.2-3.6A8 8 0 1 1 8.6 18.6z M9 10.5h.01 M12 10.5h.01 M15 10.5h.01',
  mail: 'M3.5 6.5h17v11h-17z M4 7l8 6 8-6',
  pin: 'M12 21s-6.5-5.8-6.5-11a6.5 6.5 0 0 1 13 0c0 5.2-6.5 11-6.5 11z M12 12.2a2.2 2.2 0 1 0 0-4.4 2.2 2.2 0 0 0 0 4.4z',
  calendar: 'M4 6.5h16v13H4z M4 10.5h16 M8.5 4v4 M15.5 4v4',
  clock: 'M12 20.5a8.5 8.5 0 1 0 0-17 8.5 8.5 0 0 0 0 17z M12 7.5V12l3 2',
  tag: 'M3.5 12.6V4.5h8.1l8.9 8.9-8.1 8.1z M8 9a1 1 0 1 0 0-.01',
  check: 'M5 12.5l4.5 4.5L19 7.5',
  x: 'M6 6l12 12M18 6L6 18',
  plus: 'M12 5v14M5 12h14',
  image: 'M4 5.5h16v13H4z M4 15.5l4.5-4.5 4 4 2.5-2.5 5 5 M15.5 9.5a1 1 0 1 0 0-.01',
  menu: 'M4 7h16M4 12h16M4 17h16',
  trash: 'M4.5 7h15 M9.5 7V4.5h5V7 M6.5 7l1 13h9l1-13 M10.5 11v5.5 M13.5 11v5.5',
  external: 'M14 4.5h5.5V10 M19.5 4.5L11 13 M18 14v5.5H4.5V6H10',
  alert: 'M12 3.8l9 15.7H3z M12 10v4.2 M12 17.2h.01',
  info: 'M12 20.5a8.5 8.5 0 1 0 0-17 8.5 8.5 0 0 0 0 17z M12 11v5.5 M12 7.8h.01',
  upload: 'M12 15.5V4.5 M7.5 9L12 4.5 16.5 9 M4.5 15v4.5h15V15',
  star: 'M12 4l2.4 5 5.4.6-4 3.7 1.1 5.4L12 16l-4.9 2.7 1.1-5.4-4-3.7 5.4-.6z',
  eye: 'M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z M12 14.8a2.8 2.8 0 1 0 0-5.6 2.8 2.8 0 0 0 0 5.6z',
  eyeOff: 'M4 4l16 16 M9.9 6a9.6 9.6 0 0 1 2.1-.2c6 0 9.5 6.2 9.5 6.2a16 16 0 0 1-2.6 3.3 M6.4 7.6A16 16 0 0 0 2.5 12S6 18.5 12 18.5c1.6 0 3-.4 4.2-1 M10 10a2.8 2.8 0 0 0 4 4',
  inbox: 'M3.5 13.5l2.5-8h12l2.5 8v6h-17z M3.5 13.5h5l1.2 2.5h4.6l1.2-2.5h5',
  gear:
    'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z M19.4 13.5l1.6 1.2-1.8 3.1-1.9-.6a7 7 0 0 1-1.8 1l-.4 2h-3.6l-.4-2a7 7 0 0 1-1.8-1l-1.9.6-1.8-3.1 1.6-1.2a7 7 0 0 1 0-3L3 9.3l1.8-3.1 1.9.6a7 7 0 0 1 1.8-1l.4-2h3.6l.4 2a7 7 0 0 1 1.8 1l1.9-.6L21 9.3l-1.6 1.2a7 7 0 0 1 0 3z',
  compass: 'M12 20.5a8.5 8.5 0 1 0 0-17 8.5 8.5 0 0 0 0 17z M15.5 8.5l-2 5-5 2 2-5z',
  logout: 'M14.5 4.5h5v15h-5 M10 8l-4 4 4 4 M6 12h10',
  more: 'M5.5 12h.01 M12 12h.01 M18.5 12h.01',
  undo: 'M8.5 5.5L4 10l4.5 4.5 M4 10h10.5a5 5 0 0 1 0 10H11',
  grip: 'M9 6h.01 M15 6h.01 M9 12h.01 M15 12h.01 M9 18h.01 M15 18h.01',
  users: 'M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7z M2.5 20a6.5 6.5 0 0 1 13 0 M16 4.3a3.5 3.5 0 0 1 0 6.4 M18 14.2a6.5 6.5 0 0 1 3.5 5.8',
  lock: 'M6 10.5h12v9.5H6z M8.5 10.5V7.5a3.5 3.5 0 0 1 7 0v3',
  users2: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8z M4.5 20.5a7.5 7.5 0 0 1 15 0',
  sun: 'M12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8z',
  home: 'M4 10.5L12 4l8 6.5V20h-5.5v-6h-5v6H4z',
} as const;

export type IconName = keyof typeof PATHS;

const DOTS = new Set<IconName>(['more', 'grip']);

export function Icon({ name, size = 20, strokeWidth, ...rest }: { name: IconName; size?: number; strokeWidth?: number } & SVGProps<SVGSVGElement>) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth ?? (DOTS.has(name) ? 3 : 1.75)}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
      {...rest}
    >
      <path d={PATHS[name]} />
    </svg>
  );
}
