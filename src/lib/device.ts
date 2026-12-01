'use client';
// What this phone can carry: WebGL at all, and whether the 3D shed is worth its bytes and battery.

/** True when a WebGL context can be made. Some old phones and locked-down browsers cannot. */
export function hasWebGL(): boolean {
  try {
    const c = document.createElement('canvas');
    const gl = (c.getContext('webgl2') || c.getContext('webgl')) as WebGLRenderingContext | null;
    if (!gl) return false;
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return true;
  } catch {
    return false;
  }
}

type NavInfo = Navigator & { deviceMemory?: number; connection?: { saveData?: boolean; effectiveType?: string } };

/**
 * A cheap phone or a slow, metered connection: under 4 GB of memory, four cores or fewer on a
 * phone, Save-Data on, or 2G/3G. Such devices start on a still image and the light 3D quality.
 */
export function lowEnd(): boolean {
  if (typeof navigator === 'undefined') return false;
  const n = navigator as NavInfo;
  const phone = /Mobi|Android|iPhone/i.test(n.userAgent);
  if (n.connection?.saveData) return true;
  if (n.connection?.effectiveType && /(^|-)2g|3g/.test(n.connection.effectiveType)) return true;
  if (n.deviceMemory !== undefined && n.deviceMemory < 4) return true;
  if (phone && (n.hardwareConcurrency ?? 8) <= 4) return true;
  return false;
}

/** Save-Data or a 2G/3G link: fetch only what the page needs now. */
export function saveData(): boolean {
  if (typeof navigator === 'undefined') return false;
  const c = (navigator as NavInfo).connection;
  return !!c?.saveData || (!!c?.effectiveType && /(^|-)2g|3g/.test(c.effectiveType));
}
