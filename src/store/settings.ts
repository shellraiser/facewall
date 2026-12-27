export type DataSource = 'demo' | 'url' | 'slack';
export type CardShape  = 'rounded' | 'circle';

export interface AppSettings {
  // Data source
  dataSource: DataSource;
  customUrl: string;
  demoUserCount: number;
  // Timing
  featuredDurationSec: number;
  scrollSpeed: number;
  pauseMs: number;
  liftMs: number;
  dismissMs: number;
  // Layout
  numRowsOverride: number; // 0 = auto
  tileGap: number;
  cardSize: number;
  // Card appearance
  cardShape: CardShape;
  showRole: boolean;
  // Theme
  highlightColor: string;
  navColor: string;
  bgColor: string;
  // Display features
  showClock: boolean;
  kioskMode: boolean;
  // Filtering (newline-separated role names to exclude)
  excludedRoles: string;
}

const envUrl = import.meta.env.VITE_EMPLOYEES_URL?.trim() ?? '';

export const DEFAULTS: AppSettings = {
  dataSource: envUrl ? 'url' : import.meta.env.VITE_SLACK_ENABLED === 'true' ? 'slack' : 'demo',
  customUrl: envUrl,
  demoUserCount: 50,
  featuredDurationSec: 5,
  scrollSpeed: 8,
  pauseMs: 700,
  liftMs: 800,
  dismissMs: 1200,
  numRowsOverride: 0,
  tileGap: 0,
  cardSize: 300,
  cardShape: 'rounded',
  showRole: true,
  highlightColor: '#a855f7',
  navColor: '#0f172a',
  bgColor: '#1a2535',
  showClock: false,
  kioskMode: false,
  excludedRoles: '',
};

/** Allowed [min, max] of each numeric setting, shared with the Settings sliders. */
export const RANGES = {
  demoUserCount: [10, 1000],
  featuredDurationSec: [3, 15],
  scrollSpeed: [2, 40],
  pauseMs: [0, 3000],
  liftMs: [300, 2000],
  dismissMs: [300, 2000],
  numRowsOverride: [0, 50],
  tileGap: [0, 20],
  cardSize: [150, 500],
} as const;

const CHOICES: Record<string, string[]> = {
  dataSource: ['demo', 'url', 'slack'],
  cardShape: ['rounded', 'circle'],
};

const KEY = 'facewall_settings';

/** Keeps valid stored values, clamps numbers and falls back to defaults for the rest. */
export function parseSettings(raw: unknown): AppSettings {
  const stored = (typeof raw === 'object' && raw !== null ? raw : {}) as Record<string, unknown>;
  const valid: Record<string, unknown> = {};

  for (const [key, fallback] of Object.entries(DEFAULTS)) {
    let value = stored[key];
    if (typeof value !== typeof fallback) continue;
    if (typeof value === 'number') {
      const [min, max] = RANGES[key as keyof typeof RANGES];
      value = Math.min(max, Math.max(min, value));
    }
    if (key in CHOICES && !CHOICES[key].includes(value as string)) continue;
    if (key.endsWith('Color') && !/^#[0-9a-f]{6}$/i.test(value as string)) continue;
    valid[key] = value;
  }
  return { ...DEFAULTS, ...valid };
}

export function getSettings(): AppSettings {
  try {
    return parseSettings(JSON.parse(localStorage.getItem(KEY) ?? '{}'));
  } catch {
    return { ...DEFAULTS };
  }
}

/** Returns false when the browser refuses to store settings (blocked or full storage). */
export function saveSettings(settings: AppSettings): boolean {
  try {
    localStorage.setItem(KEY, JSON.stringify(settings));
    return true;
  } catch {
    return false;
  }
}
