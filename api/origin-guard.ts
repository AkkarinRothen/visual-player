// Strict Allowed Host Patterns for Visual Player Project
const ALLOWED_EXACT_HOSTS = new Set([
  'localhost',
  '127.0.0.1',
  'visual-player.vercel.app',
  'visual-player-akkarinrothens-projects.vercel.app',
  'visualplayer.app',
]);

const ALLOWED_HOST_SUFFIXES = [
  '-akkarinrothens-projects.vercel.app',
  '.visualplayer.app',
];

/**
 * Validates request origin/referer strictly against Visual Player domain allowlist.
 */
export function isAllowedOrigin(originHeader?: string, refererHeader?: string): boolean {
  const check = (urlStr?: string): boolean => {
    if (!urlStr) return false;
    try {
      const parsed = new URL(urlStr);
      const host = parsed.hostname.toLowerCase();

      // 1. Exact Host Match (includes https://localhost for Capacitor Android WebView)
      if (ALLOWED_EXACT_HOSTS.has(host)) return true;

      // 2. Allow any visual-player preview/production deployment on Vercel
      if (host.startsWith('visual-player') && host.endsWith('.vercel.app')) {
        return true;
      }

      // 3. Strict Project Suffix Match (Previews under akkarinrothen account)
      for (const suffix of ALLOWED_HOST_SUFFIXES) {
        if (host.endsWith(suffix) && (host.startsWith('visual-player') || suffix === '.visualplayer.app')) {
          return true;
        }
      }

      return false;
    } catch {
      return false;
    }
  };

  if (originHeader && check(originHeader)) return true;
  if (refererHeader && check(refererHeader)) return true;
  if (!originHeader && !refererHeader && process.env.NODE_ENV !== 'production') return true;

  return false;
}
