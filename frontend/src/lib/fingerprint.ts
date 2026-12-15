'use client';

const UUID_STORAGE_KEY = 'sentinelpay_device_uuid';

function getOrCreateDeviceUuid(): string {
  if (typeof window === 'undefined') return 'server-fp';
  try {
    let existing = window.localStorage.getItem(UUID_STORAGE_KEY);
    if (!existing) {
      existing =
        typeof window.crypto?.randomUUID === 'function'
          ? window.crypto.randomUUID()
          : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
      window.localStorage.setItem(UUID_STORAGE_KEY, existing);
    }
    return existing;
  } catch {
    return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
  }
}

function fnv1aHash(input: string): string {
  let hash = 0x811c9dc5;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0).toString(16).toUpperCase().padStart(8, '0').slice(0, 4);
}

/**
 * Generates a persistent browser fingerprint hash (#FP-XXXX) from
 * navigator.userAgent, platform, screen dimensions, and a stored UUID in localStorage.
 * Incognito windows or different browsers/phones automatically produce a new fingerprint.
 */
export function getDeviceFingerprint(): string {
  if (typeof window === 'undefined') return '#FP-0000';
  const uuid = getOrCreateDeviceUuid();
  const ua = navigator.userAgent || '';
  const platform = navigator.platform || '';
  const screenDims = `${window.screen?.width ?? 0}x${window.screen?.height ?? 0}x${window.screen?.colorDepth ?? 24}`;
  const raw = `${ua}|${platform}|${screenDims}|${uuid}`;
  return `#FP-${fnv1aHash(raw)}`;
}

export function getDeviceLabel(): string {
  if (typeof navigator === 'undefined') return 'Web Browser';
  const ua = navigator.userAgent;
  let browser = 'Web Browser';
  if (ua.includes('Edg/')) browser = 'Edge';
  else if (ua.includes('Chrome/') && !ua.includes('Edg/')) browser = 'Chrome';
  else if (ua.includes('Firefox/')) browser = 'Firefox';
  else if (ua.includes('Safari/') && !ua.includes('Chrome/')) browser = 'Safari';

  let os = 'Web';
  if (ua.includes('Android')) os = 'Android';
  else if (ua.includes('iPhone') || ua.includes('iPad')) os = 'iOS';
  else if (ua.includes('Windows')) os = 'Windows';
  else if (ua.includes('Mac OS')) os = 'macOS';
  else if (ua.includes('Linux')) os = 'Linux';

  return `${browser} (${os})`;
}

const SP_DEVICE_ID_KEY = 'sp_device_id';

export function getPersistentDeviceId(): string {
  if (typeof window === 'undefined') return 'SP-DEV-SERVER';
  try {
    let existing = window.localStorage.getItem(SP_DEVICE_ID_KEY);
    if (!existing) {
      const rand =
        typeof window.crypto?.randomUUID === 'function'
          ? window.crypto.randomUUID().slice(0, 8).toUpperCase()
          : Math.random().toString(36).slice(2, 10).toUpperCase();
      existing = `SP-DEV-${rand}`;
      window.localStorage.setItem(SP_DEVICE_ID_KEY, existing);
    }
    return existing;
  } catch {
    return `SP-DEV-${Math.random().toString(36).slice(2, 10).toUpperCase()}`;
  }
}

export function getReadableDeviceName(): string {
  if (typeof navigator === 'undefined') return 'Web Browser';
  const ua = navigator.userAgent;
  let browser = 'Chrome';
  if (ua.includes('Edg/')) browser = 'Edge';
  else if (ua.includes('Firefox/')) browser = 'Firefox';
  else if (ua.includes('Safari/') && !ua.includes('Chrome/')) browser = 'Safari';
  else if (ua.includes('Chrome/')) browser = 'Chrome';

  let device = 'Desktop';
  if (ua.includes('Android')) device = 'Android Mobile';
  else if (ua.includes('iPhone')) device = 'iPhone';
  else if (ua.includes('iPad')) device = 'iPad';
  else if (ua.includes('Windows')) device = 'Windows';
  else if (ua.includes('Mac OS')) device = 'macOS';
  else if (ua.includes('Linux')) device = 'Linux';

  return `${device} • ${browser}`;
}
