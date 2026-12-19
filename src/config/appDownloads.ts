import { APP_VERSION } from './edition';

export type DownloadPlatform = 'android' | 'windows' | 'ios';
export type DownloadEdition = 'personal' | 'full';
export type DownloadSlotKey =
  | 'android_personal'
  | 'android_full'
  | 'windows_personal'
  | 'windows_full'
  | 'ios_personal'
  | 'ios_full';

export interface AppDownloadSlot {
  version: string;
  fileName: string;
  downloadUrl: string;
}

export function getDownloadSlotKey(
  platform: DownloadPlatform,
  edition: DownloadEdition
): DownloadSlotKey {
  return `${platform}_${edition}`;
}

export function isValidHttpsDownloadUrl(raw: string): boolean {
  const value = raw.trim();
  if (!value) return false;
  try {
    const parsed = new URL(value);
    return parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

function readEnvUrl(val: unknown): string {
  if (typeof val !== 'string') return '';
  const trimmed = val.trim();
  return isValidHttpsDownloadUrl(trimmed) ? trimmed : '';
}

/**
 * Static installer catalog for the web-only Applications & Softwares section.
 * Optional HTTPS release URLs can be supplied at build time via VITE_DOWNLOAD_*
 * environment variables without requiring any database collection or admin panel.
 */
export const APP_DOWNLOAD_SLOTS: Record<DownloadSlotKey, AppDownloadSlot> = {
  android_personal: {
    version: APP_VERSION,
    fileName: 'hishabkhata-personal-android.apk',
    downloadUrl: readEnvUrl(import.meta.env.VITE_DOWNLOAD_ANDROID_PERSONAL),
  },
  android_full: {
    version: APP_VERSION,
    fileName: 'hishabkhata-full-android.apk',
    downloadUrl: readEnvUrl(import.meta.env.VITE_DOWNLOAD_ANDROID_FULL),
  },
  windows_personal: {
    version: APP_VERSION,
    fileName: 'hishabkhata-personal-setup-x64.exe',
    downloadUrl: readEnvUrl(import.meta.env.VITE_DOWNLOAD_WINDOWS_PERSONAL),
  },
  windows_full: {
    version: APP_VERSION,
    fileName: 'hishabkhata-full-setup-x64.exe',
    downloadUrl: readEnvUrl(import.meta.env.VITE_DOWNLOAD_WINDOWS_FULL),
  },
  ios_personal: {
    version: APP_VERSION,
    fileName: 'hishabkhata-personal-ios.ipa',
    downloadUrl: readEnvUrl(import.meta.env.VITE_DOWNLOAD_IOS_PERSONAL),
  },
  ios_full: {
    version: APP_VERSION,
    fileName: 'hishabkhata-full-ios.ipa',
    downloadUrl: readEnvUrl(import.meta.env.VITE_DOWNLOAD_IOS_FULL),
  },
};
