import {
  collection,
  doc,
  getCountFromServer,
  getDoc,
  getDocFromServer,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
} from 'firebase/firestore';
import { User } from 'firebase/auth';
import { APP_EDITION, APP_VERSION } from '../config/edition';
import {
  db,
  firebaseApp,
  handleFirestoreError,
  isOfflineLikeError,
  OperationType,
} from '../firebase';
import { getCurrentRuntimePlatform, isNativeMobile } from '../platform/capacitor';

export const ADMIN_EMAIL = 'mdmehedihasan3580@gmail.com';

export type ReleasePlatform = 'android' | 'windows' | 'ios';
export type ReleaseEdition = 'personal' | 'full';
export type ReleaseSlotKey =
  | 'android_personal'
  | 'android_full'
  | 'windows_personal'
  | 'windows_full'
  | 'ios_personal'
  | 'ios_full';

export const ALL_RELEASE_SLOT_KEYS: ReleaseSlotKey[] = [
  'android_personal',
  'android_full',
  'windows_personal',
  'windows_full',
  'ios_personal',
  'ios_full',
];

export interface ReleaseSlot {
  version: string;
  downloadUrl: string;
  fileName: string;
  notes: string;
  updatedAtMs: number;
}

export interface ReleaseNotification {
  id: string;
  title: string;
  message: string;
  targetVersion: string;
  sentAtMs: number;
}

export interface AppReleasesConfig {
  schemaVersion: 1;
  slots: Record<ReleaseSlotKey, ReleaseSlot>;
  notification: ReleaseNotification;
  updatedBy?: string;
  updatedAtMs?: number;
}

export interface AdminUserSummaryItem {
  uid: string;
  displayName: string;
  createdAtMs: number;
  monthlyBudget: number;
  businessBudget: number;
}

export interface AdminUsersSummary {
  totalUsers: number;
  recentUsers: AdminUserSummaryItem[];
}

const RELEASES_DOC_PATH = 'appConfig/releases';
const SEEN_NOTIF_STORAGE_KEY = 'hishabkhata_seen_update_notif_id';
const PUSHED_NATIVE_NOTIF_STORAGE_KEY = 'hishabkhata_pushed_native_update_id';

function createEmptySlot(defaultFileName = ''): ReleaseSlot {
  return {
    version: APP_VERSION,
    downloadUrl: '',
    fileName: defaultFileName,
    notes: '',
    updatedAtMs: 0,
  };
}

export function createDefaultAppReleasesConfig(): AppReleasesConfig {
  return {
    schemaVersion: 1,
    slots: {
      android_personal: createEmptySlot('HishabKhata-Personal.apk'),
      android_full: createEmptySlot('HishabKhata-Full.apk'),
      windows_personal: createEmptySlot('HishabKhata-Personal-Setup.exe'),
      windows_full: createEmptySlot('HishabKhata-Full-Setup.exe'),
      ios_personal: createEmptySlot('HishabKhata-Personal.ipa'),
      ios_full: createEmptySlot('HishabKhata-Full.ipa'),
    },
    notification: {
      id: '',
      title: '',
      message: '',
      targetVersion: '',
      sentAtMs: 0,
    },
  };
}

export function isAdminUser(user: User | null | undefined): boolean {
  if (!user || !user.emailVerified || !user.email) return false;
  return user.email.trim().toLowerCase() === ADMIN_EMAIL;
}

export function getReleaseSlotKey(
  platform: ReleasePlatform,
  edition: ReleaseEdition
): ReleaseSlotKey {
  return `${platform}_${edition}` as ReleaseSlotKey;
}

export function getCurrentAppSlotKey(): ReleaseSlotKey | null {
  const platform = getCurrentRuntimePlatform();
  if (platform === 'android' || platform === 'windows' || platform === 'ios') {
    return getReleaseSlotKey(platform, APP_EDITION);
  }
  return null;
}

export function hasValidHttpsUrl(raw: string): boolean {
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > 1000 || !/^https:\/\//i.test(trimmed)) {
    return false;
  }
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' && Boolean(parsed.hostname);
  } catch {
    return false;
  }
}

function parseSemverParts(rawVersion: string): number[] {
  const cleaned = rawVersion.trim().replace(/^v/i, '').split('-')[0] ?? '';
  if (!cleaned) return [0];
  return cleaned
    .split('.')
    .map((part) => {
      const n = Number.parseInt(part.replace(/[^\d]/g, ''), 10);
      return Number.isFinite(n) ? n : 0;
    });
}

export function compareReleaseVersions(a: string, b: string): number {
  const pa = parseSemverParts(a);
  const pb = parseSemverParts(b);
  const len = Math.max(pa.length, pb.length);
  for (let i = 0; i < len; i += 1) {
    const va = pa[i] ?? 0;
    const vb = pb[i] ?? 0;
    if (va > vb) return 1;
    if (va < vb) return -1;
  }
  return 0;
}

export function resolveCurrentAppUpdate(
  config: AppReleasesConfig | null | undefined,
  currentVersion = APP_VERSION
): {
  available: boolean;
  slotKey: ReleaseSlotKey | null;
  slot: ReleaseSlot | null;
  latestVersion: string;
} {
  const slotKey = getCurrentAppSlotKey();
  if (!config || !slotKey) {
    return { available: false, slotKey, slot: null, latestVersion: currentVersion };
  }
  const slot = config.slots[slotKey];
  if (!slot) {
    return { available: false, slotKey, slot: null, latestVersion: currentVersion };
  }
  const slotNewer = compareReleaseVersions(slot.version, currentVersion) > 0;
  const notifNewer =
    Boolean(config.notification.id) &&
    compareReleaseVersions(config.notification.targetVersion, currentVersion) > 0;

  const latestVersion = slotNewer
    ? slot.version
    : notifNewer
      ? config.notification.targetVersion
      : slot.version || currentVersion;

  const available =
    hasValidHttpsUrl(slot.downloadUrl) &&
    compareReleaseVersions(latestVersion, currentVersion) > 0;

  return {
    available,
    slotKey,
    slot,
    latestVersion,
  };
}

function normalizeSlot(
  raw: unknown,
  fallbackFileName: string
): ReleaseSlot {
  const obj =
    typeof raw === 'object' && raw !== null
      ? (raw as Record<string, unknown>)
      : {};
  return {
    version:
      typeof obj.version === 'string' && obj.version.trim()
        ? obj.version.trim().slice(0, 32)
        : APP_VERSION,
    downloadUrl:
      typeof obj.downloadUrl === 'string'
        ? obj.downloadUrl.trim().slice(0, 1000)
        : '',
    fileName:
      typeof obj.fileName === 'string'
        ? obj.fileName.trim().slice(0, 180)
        : fallbackFileName,
    notes:
      typeof obj.notes === 'string' ? obj.notes.trim().slice(0, 500) : '',
    updatedAtMs:
      typeof obj.updatedAtMs === 'number' && Number.isFinite(obj.updatedAtMs)
        ? Math.max(0, obj.updatedAtMs)
        : 0,
  };
}

function normalizeConfig(raw: unknown): AppReleasesConfig {
  const defaults = createDefaultAppReleasesConfig();
  if (typeof raw !== 'object' || raw === null) return defaults;
  const data = raw as Record<string, unknown>;
  const rawSlots =
    typeof data.slots === 'object' && data.slots !== null
      ? (data.slots as Record<string, unknown>)
      : {};
  const rawNotif =
    typeof data.notification === 'object' && data.notification !== null
      ? (data.notification as Record<string, unknown>)
      : {};

  const slots = { ...defaults.slots };
  for (const key of ALL_RELEASE_SLOT_KEYS) {
    slots[key] = normalizeSlot(rawSlots[key], defaults.slots[key].fileName);
  }

  let updatedAtMs = 0;
  if (data.updatedAt instanceof Timestamp) {
    updatedAtMs = data.updatedAt.toMillis();
  }

  return {
    schemaVersion: 1,
    slots,
    notification: {
      id: typeof rawNotif.id === 'string' ? rawNotif.id.slice(0, 64) : '',
      title:
        typeof rawNotif.title === 'string' ? rawNotif.title.slice(0, 120) : '',
      message:
        typeof rawNotif.message === 'string'
          ? rawNotif.message.slice(0, 400)
          : '',
      targetVersion:
        typeof rawNotif.targetVersion === 'string'
          ? rawNotif.targetVersion.slice(0, 32)
          : '',
      sentAtMs:
        typeof rawNotif.sentAtMs === 'number' &&
        Number.isFinite(rawNotif.sentAtMs)
          ? Math.max(0, rawNotif.sentAtMs)
          : 0,
    },
    updatedBy: typeof data.updatedBy === 'string' ? data.updatedBy : undefined,
    updatedAtMs,
  };
}

export function subscribeToAppReleases(
  onData: (config: AppReleasesConfig) => void,
  onError?: (err: unknown) => void
): () => void {
  const ref = doc(db, 'appConfig', 'releases');
  return onSnapshot(
    ref,
    (snap) => {
      if (!snap.exists()) {
        onData(createDefaultAppReleasesConfig());
        return;
      }
      onData(normalizeConfig(snap.data()));
    },
    (err) => {
      if (!isOfflineLikeError(err)) {
        console.error('Releases listener error:', err);
      }
      onError?.(err);
    }
  );
}

export async function fetchAppReleasesOnce(): Promise<AppReleasesConfig> {
  const ref = doc(db, 'appConfig', 'releases');
  try {
    const snap = await getDocFromServer(ref);
    if (!snap.exists()) return createDefaultAppReleasesConfig();
    return normalizeConfig(snap.data());
  } catch {
    try {
      const cached = await getDoc(ref);
      if (!cached.exists()) return createDefaultAppReleasesConfig();
      return normalizeConfig(cached.data());
    } catch {
      return createDefaultAppReleasesConfig();
    }
  }
}

function sanitizeSlotsForWrite(
  slots: Record<ReleaseSlotKey, ReleaseSlot>
): Record<ReleaseSlotKey, ReleaseSlot> {
  const cleaned = {} as Record<ReleaseSlotKey, ReleaseSlot>;
  for (const key of ALL_RELEASE_SLOT_KEYS) {
    const item = slots[key] ?? createEmptySlot();
    const url = item.downloadUrl.trim();
    if (url && !hasValidHttpsUrl(url)) {
      throw new Error(`INVALID_URL:${key}`);
    }
    cleaned[key] = {
      version: (item.version.trim() || APP_VERSION).slice(0, 32),
      downloadUrl: url.slice(0, 1000),
      fileName: item.fileName.trim().slice(0, 180),
      notes: item.notes.trim().slice(0, 500),
      updatedAtMs:
        typeof item.updatedAtMs === 'number' && Number.isFinite(item.updatedAtMs)
          ? Math.max(0, Math.round(item.updatedAtMs))
          : Date.now(),
    };
  }
  return cleaned;
}

export async function saveAppReleaseSlots(
  user: User,
  slots: Record<ReleaseSlotKey, ReleaseSlot>,
  existingNotification: ReleaseNotification
): Promise<void> {
  if (!isAdminUser(user)) {
    throw new Error('ADMIN_REQUIRED');
  }
  const cleanSlots = sanitizeSlotsForWrite(slots);
  const payload = {
    schemaVersion: 1,
    slots: cleanSlots,
    notification: {
      id: existingNotification.id.trim().slice(0, 64),
      title: existingNotification.title.trim().slice(0, 120),
      message: existingNotification.message.trim().slice(0, 400),
      targetVersion: existingNotification.targetVersion.trim().slice(0, 32),
      sentAtMs: Math.max(0, Math.round(existingNotification.sentAtMs || 0)),
    },
    updatedBy: user.uid,
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'appConfig', 'releases'), payload);
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, RELEASES_DOC_PATH);
  }
}

export async function sendUpdateBroadcastNotification(
  user: User,
  slots: Record<ReleaseSlotKey, ReleaseSlot>,
  input: {
    title: string;
    message: string;
    targetVersion: string;
  }
): Promise<ReleaseNotification> {
  if (!isAdminUser(user)) {
    throw new Error('ADMIN_REQUIRED');
  }
  const cleanSlots = sanitizeSlotsForWrite(slots);
  const now = Date.now();
  const notif: ReleaseNotification = {
    id: `upd_${now.toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
    title: input.title.trim().slice(0, 120),
    message: input.message.trim().slice(0, 400),
    targetVersion: input.targetVersion.trim().slice(0, 32),
    sentAtMs: now,
  };

  try {
    await setDoc(doc(db, 'appConfig', 'releases'), {
      schemaVersion: 1,
      slots: cleanSlots,
      notification: notif,
      updatedBy: user.uid,
      updatedAt: serverTimestamp(),
    });
    return notif;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, RELEASES_DOC_PATH);
  }
}

export async function fetchAdminUsersSummary(): Promise<AdminUsersSummary> {
  const usersRef = collection(db, 'users');
  try {
    const [countSnap, recentSnap] = await Promise.all([
      getCountFromServer(usersRef),
      getDocs(query(usersRef, orderBy('createdAt', 'desc'), limit(20))),
    ]);

    const recentUsers: AdminUserSummaryItem[] = recentSnap.docs.map((d) => {
      const data = d.data() as Record<string, unknown>;
      const createdTs = data.createdAt;
      const createdAtMs =
        createdTs instanceof Timestamp ? createdTs.toMillis() : 0;
      return {
        uid: d.id,
        displayName:
          typeof data.displayName === 'string' && data.displayName.trim()
            ? data.displayName.trim()
            : 'User',
        createdAtMs,
        monthlyBudget:
          typeof data.monthlyBudget === 'number' ? data.monthlyBudget : 0,
        businessBudget:
          typeof data.businessBudget === 'number' ? data.businessBudget : 0,
      };
    });

    return {
      totalUsers: countSnap.data().count,
      recentUsers,
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'users');
  }
}

export async function uploadInstallerToStorage(
  slotKey: ReleaseSlotKey,
  file: File,
  onProgress?: (pct: number) => void
): Promise<string> {
  const { getDownloadURL, getStorage, ref, uploadBytesResumable } =
    await import('firebase/storage');
  const storage = getStorage(firebaseApp);
  const safeFileName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_');
  const objectRef = ref(
    storage,
    `app-releases/${slotKey}/${Date.now()}-${safeFileName}`
  );

  return new Promise<string>((resolve, reject) => {
    const task = uploadBytesResumable(objectRef, file);
    task.on(
      'state_changed',
      (snapshot) => {
        if (snapshot.totalBytes > 0) {
          const pct = Math.round(
            (snapshot.bytesTransferred / snapshot.totalBytes) * 100
          );
          onProgress?.(pct);
        }
      },
      (error) => {
        reject(error);
      },
      async () => {
        try {
          const downloadUrl = await getDownloadURL(task.snapshot.ref);
          resolve(downloadUrl);
        } catch (err) {
          reject(err);
        }
      }
    );
  });
}

export function getDismissedUpdateNotificationId(): string {
  try {
    return localStorage.getItem(SEEN_NOTIF_STORAGE_KEY) ?? '';
  } catch {
    return '';
  }
}

export function dismissUpdateNotificationId(notificationId: string): void {
  if (!notificationId) return;
  try {
    localStorage.setItem(SEEN_NOTIF_STORAGE_KEY, notificationId);
  } catch {
    // ignore storage errors
  }
}

export async function notifyNativeUpdateOnce(
  notificationId: string,
  title: string,
  body: string
): Promise<void> {
  if (!isNativeMobile() || !notificationId) return;
  try {
    const alreadyPushed =
      localStorage.getItem(PUSHED_NATIVE_NOTIF_STORAGE_KEY) ?? '';
    if (alreadyPushed === notificationId) return;

    const { LocalNotifications } = await import(
      '@capacitor/local-notifications'
    );
    let perm = await LocalNotifications.checkPermissions();
    if (perm.display === 'prompt' || perm.display === 'prompt-with-rationale') {
      perm = await LocalNotifications.requestPermissions();
    }
    if (perm.display !== 'granted') return;

    localStorage.setItem(PUSHED_NATIVE_NOTIF_STORAGE_KEY, notificationId);

    await LocalNotifications.schedule({
      notifications: [
        {
          id: 92401,
          title: title || 'Update Available',
          body,
          schedule: { at: new Date(Date.now() + 800), allowWhileIdle: true },
        },
      ],
    });
  } catch {
    // ignore native notification errors
  }
}
