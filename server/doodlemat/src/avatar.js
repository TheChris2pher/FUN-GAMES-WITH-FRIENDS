// Avatars are four numbers: [color, body, eyes, mouth].
const INK = '#14181f';
export const COLORS = ['#ffc531', '#ff7a59', '#ff8fb8', '#b78bff', '#6f9bff', '#4fc9f0', '#4fd6a0', '#a5d84a', '#f2f4f7', '#d29a6a'];
const BODIES = [
  'M50 12C76 12 90 32 89 56 88 80 72 90 49 90 26 90 11 78 11 54 11 30 26 12 50 12Z',
  'M20 18Q50 10 80 18 90 50 81 84 50 92 19 84 10 50 20 18Z',
  'M50 8C58 22 88 42 88 63 88 82 70 91 50 91 30 91 12 82 12 63 12 42 42 22 50 8Z',
  'M14 88V48C14 24 30 11 50 11S86 24 86 48V88L74 78 62 88 50 78 38 88 26 78Z',
  'M28 30C28 12 52 8 60 22 78 16 92 32 84 48 96 62 84 84 66 80 56 94 34 92 30 80 10 82 4 58 18 50 8 38 16 26 28 30Z',
  'M22 34 18 8 40 22Q50 19 60 22L82 8 78 34C90 48 90 90 50 90S10 48 22 34Z'
];
const dot = (x, y, r = 4.5) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${INK}"/>`;
const ball = (x, y, r = 9) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#fff" stroke="${INK}" stroke-width="3"/>`;
const line = d => `<path d="${d}" fill="none" stroke="${INK}" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>`;
const EYES = [
  dot(37, 45) + dot(63, 45),
  ball(37, 45) + ball(63, 45) + dot(39, 46, 4) + dot(65, 46, 4),
  line('M30 47Q37 38 44 47M56 47Q63 38 70 47'),
  ball(50, 44, 15) + dot(52, 46, 6),
  line('M30 40 44 46M70 40 56 46') + dot(38, 50, 4) + dot(62, 50, 4),
  ball(36, 44, 11) + ball(64, 44, 7) + dot(36, 44, 3) + dot(64, 44, 3),
  line('M31 39 43 51M43 39 31 51M57 39 69 51M69 39 57 51'),
  dot(37, 45) + line('M56 46H70'),
  `<path d="M24 38H76L73 50Q64 57 55 48H45Q36 57 27 50Z" fill="${INK}"/>`
];
const MOUTHS = [
  line('M36 64Q50 76 64 64'),
  line('M40 68H60'),
  `<path d="M35 62H65Q63 80 50 80T35 62Z" fill="${INK}"/><path d="M43 76Q50 70 57 76 50 81 43 76Z" fill="#ff7a59"/>`,
  `<ellipse cx="50" cy="69" rx="6" ry="7" fill="${INK}"/>`,
  line('M38 71Q50 61 62 71'),
  line('M34 68Q38 62 42 68T50 68 58 68 66 68'),
  `<path d="M36 63H64V73H36Z" fill="#fff" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/>` + line('M45.500 63V73M54.500 63V73').replace('4"', '2.500"'),
  line('M37 64Q50 74 63 64') + `<path d="M51 69Q52 80 58 78T60 67Z" fill="#ff5a72" stroke="${INK}" stroke-width="3"/>`
];
export const COUNTS = [COLORS.length, BODIES.length, EYES.length, MOUTHS.length];
export const randomAvatar = () => COUNTS.map(n => Math.floor(Math.random() * n));
export function avatarSVG(a) {
  const [c, b, e, m] = COUNTS.map((n, i) => (Number(a?.[i]) || 0) % n);
  return `<svg viewBox="0 0 100 100" aria-hidden="true"><path d="${BODIES[b]}" fill="${COLORS[c]}" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/>${EYES[e]}${MOUTHS[m]}</svg>`;
}
