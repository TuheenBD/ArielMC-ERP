export type EnterpriseThemeId =
  | 'crm-green'
  | 'royal-blue'
  | 'hydrangea'
  | 'california-beaches'
  | 'mossy-hollow'
  | 'ink-wash'
  | 'fresh-peach'
  | 'stormy-morning';

export const SHARED_THEME_COOKIE = 'arielmc_shared_theme';
export const DEFAULT_ENTERPRISE_THEME: EnterpriseThemeId = 'crm-green';

export const VALID_ENTERPRISE_THEMES: readonly EnterpriseThemeId[] = [
  'crm-green',
  'royal-blue',
  'hydrangea',
  'california-beaches',
  'mossy-hollow',
  'ink-wash',
  'fresh-peach',
  'stormy-morning',
] as const;

export function isValidEnterpriseTheme(val: unknown): val is EnterpriseThemeId {
  return typeof val === 'string' && (VALID_ENTERPRISE_THEMES as readonly string[]).includes(val.trim());
}

export function normalizeEnterpriseTheme(val: unknown): EnterpriseThemeId {
  const s = typeof val === 'string' ? val.trim() : '';
  if (s === 'arielmc-erp' || s === 'heritage-tan') return 'crm-green';
  return isValidEnterpriseTheme(s) ? s : DEFAULT_ENTERPRISE_THEME;
}

export function readSharedThemeCookie(): EnterpriseThemeId | null {
  if (typeof document === 'undefined') return null;
  const parts = document.cookie ? document.cookie.split('; ') : [];
  for (const part of parts) {
    const eqIdx = part.indexOf('=');
    if (eqIdx <= 0) continue;
    if (part.slice(0, eqIdx).trim() === SHARED_THEME_COOKIE) {
      try {
        const raw = decodeURIComponent(part.slice(eqIdx + 1).trim());
        if (isValidEnterpriseTheme(raw)) return raw;
      } catch {
        // ignore invalid cookie encoding
      }
    }
  }
  return null;
}

export function writeSharedThemeCookie(theme: EnterpriseThemeId): void {
  if (typeof document === 'undefined') return;
  const host = typeof window !== 'undefined' ? window.location.hostname.toLowerCase() : '';
  const isArielmcDomain = host === 'arielmc.com' || host.endsWith('.arielmc.com');
  const attrs = [
    `${SHARED_THEME_COOKIE}=${encodeURIComponent(theme)}`,
    'path=/',
    'max-age=31536000',
    'SameSite=Lax',
  ];
  if (isArielmcDomain) {
    attrs.push('domain=.arielmc.com', 'Secure');
  } else if (typeof window !== 'undefined' && window.location.protocol === 'https:') {
    attrs.push('Secure');
  }
  document.cookie = attrs.join('; ');
}

export function resolveInitialEnterpriseTheme(localStorageKey: string): EnterpriseThemeId {
  const fromCookie = readSharedThemeCookie();
  if (fromCookie) return fromCookie;
  try {
    const saved = localStorage.getItem(localStorageKey);
    if (saved) return normalizeEnterpriseTheme(saved);
  } catch {
    // ignore storage errors
  }
  return DEFAULT_ENTERPRISE_THEME;
}

export function applyEnterpriseThemeDom(
  theme: EnterpriseThemeId,
  localStorageKey: string,
  options?: { syncCookie?: boolean }
): void {
  if (typeof document !== 'undefined') {
    document.documentElement.setAttribute('data-theme', theme);
    document.body?.setAttribute('data-theme', theme);
  }
  try {
    localStorage.setItem(localStorageKey, theme);
  } catch {
    // ignore storage errors
  }
  if (options?.syncCookie !== false) {
    writeSharedThemeCookie(theme);
  }
}

export async function persistThemePreferenceToServer(theme: EnterpriseThemeId): Promise<void> {
  try {
    await fetch('/api/auth/theme', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify({ theme }),
    });
  } catch {
    // ignore transient network errors
  }
}

export async function fetchThemePreferenceFromServer(): Promise<EnterpriseThemeId | null> {
  try {
    const res = await fetch('/api/auth/theme', {
      method: 'GET',
      credentials: 'include',
      cache: 'no-store',
    });
    if (!res.ok) return null;
    const data = (await res.json().catch(() => null)) as { ok?: boolean; theme?: string } | null;
    if (data?.ok && data.theme && isValidEnterpriseTheme(data.theme)) {
      return data.theme;
    }
  } catch {
    // ignore
  }
  return null;
}
