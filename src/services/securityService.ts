import { isNativeMobile } from '../platform/capacitor';

export type AutoLockSeconds = 15 | 30 | 60 | 120 | 300 | 0;

export interface AppLockConfig {
  enabled: boolean;
  pinHash: string;
  pinSalt: string;
  biometricEnabled: boolean;
  autoLockSeconds: AutoLockSeconds;
  webCredentialId?: string;
}

export type BiometricKind = 'fingerprint' | 'face' | 'multiple' | 'none';

export interface BiometricCapability {
  available: boolean;
  kind: BiometricKind;
  native: boolean;
}

const APP_LOCK_STORAGE_KEY = 'hishabkhata_app_lock_v1';

const DEFAULT_APP_LOCK_CONFIG: AppLockConfig = {
  enabled: false,
  pinHash: '',
  pinSalt: '',
  biometricEnabled: false,
  autoLockSeconds: 60,
};

function sanitizeAutoLockSeconds(val: unknown): AutoLockSeconds {
  if (
    val === 0 ||
    val === 15 ||
    val === 30 ||
    val === 60 ||
    val === 120 ||
    val === 300
  ) {
    return val;
  }
  return 60;
}

export function readAppLockConfig(): AppLockConfig {
  try {
    const raw = localStorage.getItem(APP_LOCK_STORAGE_KEY);
    if (!raw) return DEFAULT_APP_LOCK_CONFIG;
    const parsed = JSON.parse(raw) as Partial<AppLockConfig>;
    const hasValidPin =
      typeof parsed.pinHash === 'string' &&
      parsed.pinHash.length > 0 &&
      typeof parsed.pinSalt === 'string' &&
      parsed.pinSalt.length > 0;
    return {
      enabled: Boolean(parsed.enabled) && hasValidPin,
      pinHash: hasValidPin ? parsed.pinHash! : '',
      pinSalt: hasValidPin ? parsed.pinSalt! : '',
      biometricEnabled: Boolean(parsed.biometricEnabled) && hasValidPin,
      autoLockSeconds: sanitizeAutoLockSeconds(parsed.autoLockSeconds),
      ...(typeof parsed.webCredentialId === 'string' && parsed.webCredentialId
        ? { webCredentialId: parsed.webCredentialId }
        : {}),
    };
  } catch {
    return DEFAULT_APP_LOCK_CONFIG;
  }
}

export function saveAppLockConfig(next: AppLockConfig): AppLockConfig {
  const sanitized: AppLockConfig = {
    enabled: Boolean(next.enabled) && Boolean(next.pinHash) && Boolean(next.pinSalt),
    pinHash: next.pinHash,
    pinSalt: next.pinSalt,
    biometricEnabled: Boolean(next.biometricEnabled) && Boolean(next.pinHash),
    autoLockSeconds: sanitizeAutoLockSeconds(next.autoLockSeconds),
    ...(next.webCredentialId ? { webCredentialId: next.webCredentialId } : {}),
  };
  try {
    localStorage.setItem(APP_LOCK_STORAGE_KEY, JSON.stringify(sanitized));
  } catch {
    // ignore storage errors
  }
  return sanitized;
}

function generateSalt(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    const bytes = new Uint8Array(16);
    crypto.getRandomValues(bytes);
    return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  }
  return `${Date.now().toString(16)}${Math.random().toString(16).slice(2)}`;
}

async function hashPinWithSalt(pin: string, salt: string): Promise<string> {
  const material = `hishabkhata:${salt}:${pin}`;
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const encoded = new TextEncoder().encode(material);
    const digest = await crypto.subtle.digest('SHA-256', encoded);
    return Array.from(new Uint8Array(digest), (b) =>
      b.toString(16).padStart(2, '0')
    ).join('');
  }
  let h = 2166136261;
  for (let i = 0; i < material.length; i++) {
    h ^= material.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0).toString(16).padStart(8, '0');
}

export async function setupOrUpdatePin(
  pin: string,
  options?: { enableLock?: boolean }
): Promise<AppLockConfig> {
  if (!/^\d{4}$/.test(pin)) {
    throw new Error('PIN must be 4 digits.');
  }
  const current = readAppLockConfig();
  const salt = generateSalt();
  const pinHash = await hashPinWithSalt(pin, salt);
  return saveAppLockConfig({
    ...current,
    enabled: options?.enableLock ?? true,
    pinHash,
    pinSalt: salt,
  });
}

export async function verifyAppPin(pin: string): Promise<boolean> {
  if (!/^\d{4}$/.test(pin)) return false;
  const current = readAppLockConfig();
  if (!current.enabled || !current.pinHash || !current.pinSalt) return false;
  const candidate = await hashPinWithSalt(pin, current.pinSalt);
  return candidate === current.pinHash;
}

export function disableAppLock(): AppLockConfig {
  return saveAppLockConfig({
    ...DEFAULT_APP_LOCK_CONFIG,
  });
}

export function updateAutoLockTimer(seconds: AutoLockSeconds): AppLockConfig {
  const current = readAppLockConfig();
  return saveAppLockConfig({
    ...current,
    autoLockSeconds: seconds,
  });
}

function bytesToBase64Url(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function base64UrlToBytes(b64url: string): Uint8Array {
  const b64 = b64url.replace(/-/g, '+').replace(/_/g, '/');
  const pad = b64.length % 4 === 0 ? '' : '='.repeat(4 - (b64.length % 4));
  const binary = atob(b64 + pad);
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    out[i] = binary.charCodeAt(i);
  }
  return out;
}

export async function checkBiometricCapability(): Promise<BiometricCapability> {
  if (isNativeMobile()) {
    try {
      const { NativeBiometric, BiometryType } = await import(
        '@capgo/capacitor-native-biometric'
      );
      const res = await NativeBiometric.isAvailable({
        useFallback: false,
        preferMultipleBiometryType: true,
      });
      if (!res.isAvailable) {
        return { available: false, kind: 'none', native: true };
      }
      let kind: BiometricKind = 'multiple';
      if (
        res.biometryType === BiometryType.FACE_ID ||
        res.biometryType === BiometryType.FACE_AUTHENTICATION
      ) {
        kind = 'face';
      } else if (
        res.biometryType === BiometryType.TOUCH_ID ||
        res.biometryType === BiometryType.FINGERPRINT
      ) {
        kind = 'fingerprint';
      }
      return { available: true, kind, native: true };
    } catch {
      return { available: false, kind: 'none', native: true };
    }
  }

  try {
    if (
      typeof window !== 'undefined' &&
      window.isSecureContext &&
      typeof window.PublicKeyCredential !== 'undefined' &&
      typeof PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable ===
        'function'
    ) {
      const supported =
        await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable();
      return {
        available: supported,
        kind: supported ? 'multiple' : 'none',
        native: false,
      };
    }
  } catch {
    // ignore WebAuthn probe error
  }
  return { available: false, kind: 'none', native: false };
}

export async function enableBiometricUnlock(prompts: {
  title: string;
  subtitle: string;
  reason: string;
  cancelText: string;
}): Promise<{ ok: boolean; config: AppLockConfig; errorCode?: 'unavailable' | 'failed' }> {
  const cap = await checkBiometricCapability();
  const current = readAppLockConfig();

  if (!cap.available) {
    return { ok: false, config: current, errorCode: 'unavailable' };
  }

  if (cap.native) {
    try {
      const { NativeBiometric } = await import('@capgo/capacitor-native-biometric');
      await NativeBiometric.verifyIdentity({
        reason: prompts.reason,
        title: prompts.title,
        subtitle: prompts.subtitle,
        negativeButtonText: prompts.cancelText,
        useFallback: false,
        maxAttempts: 3,
      });
      const updated = saveAppLockConfig({
        ...current,
        biometricEnabled: true,
      });
      return { ok: true, config: updated };
    } catch {
      return { ok: false, config: current, errorCode: 'failed' };
    }
  }

  try {
    const challenge = new Uint8Array(32);
    crypto.getRandomValues(challenge);
    const userId = new Uint8Array(16);
    crypto.getRandomValues(userId);

    const cred = (await navigator.credentials.create({
      publicKey: {
        challenge,
        rp: { name: 'HishabKhata' },
        user: {
          id: userId,
          name: 'hishabkhata-local-lock',
          displayName: 'HishabKhata Lock',
        },
        pubKeyCredParams: [
          { type: 'public-key', alg: -7 },
          { type: 'public-key', alg: -257 },
        ],
        authenticatorSelection: {
          authenticatorAttachment: 'platform',
          userVerification: 'required',
          residentKey: 'preferred',
        },
        timeout: 45000,
      },
    })) as PublicKeyCredential | null;

    if (!cred?.rawId) {
      return { ok: false, config: current, errorCode: 'failed' };
    }

    const webCredentialId = bytesToBase64Url(new Uint8Array(cred.rawId));
    const updated = saveAppLockConfig({
      ...current,
      biometricEnabled: true,
      webCredentialId,
    });
    return { ok: true, config: updated };
  } catch {
    return { ok: false, config: current, errorCode: 'failed' };
  }
}

export function disableBiometricUnlock(): AppLockConfig {
  const current = readAppLockConfig();
  return saveAppLockConfig({
    ...current,
    biometricEnabled: false,
    webCredentialId: undefined,
  });
}

export async function authenticateWithBiometric(prompts: {
  title: string;
  subtitle: string;
  reason: string;
  cancelText: string;
}): Promise<boolean> {
  const current = readAppLockConfig();
  if (!current.enabled || !current.biometricEnabled) return false;

  if (isNativeMobile()) {
    try {
      const { NativeBiometric } = await import('@capgo/capacitor-native-biometric');
      await NativeBiometric.verifyIdentity({
        reason: prompts.reason,
        title: prompts.title,
        subtitle: prompts.subtitle,
        negativeButtonText: prompts.cancelText,
        useFallback: false,
        maxAttempts: 3,
      });
      return true;
    } catch {
      return false;
    }
  }

  try {
    if (
      typeof window === 'undefined' ||
      !window.isSecureContext ||
      !navigator.credentials ||
      !current.webCredentialId
    ) {
      return false;
    }
    const challenge = new Uint8Array(32);
    crypto.getRandomValues(challenge);
    const assertion = await navigator.credentials.get({
      publicKey: {
        challenge,
        allowCredentials: [
          {
            type: 'public-key',
            id: base64UrlToBytes(current.webCredentialId).buffer as ArrayBuffer,
            transports: ['internal'],
          },
        ],
        userVerification: 'required',
        timeout: 45000,
      },
    });
    return Boolean(assertion);
  } catch {
    return false;
  }
}
