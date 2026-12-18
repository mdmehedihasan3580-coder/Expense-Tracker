import { isNativeMobile } from '../platform/capacitor';
import { PaymentMethod } from '../types/expense';

export interface DailyReminderConfig {
  enabled: boolean;
  time: string; // HH:MM
}

export interface OptionalFeaturesConfig {
  recurringTransactions: boolean;
  personalDebts: boolean;
  savingsGoals: boolean;
}

export interface WorkspacePreferences {
  monthStartDay: number; // 1..28
  defaultWallet: PaymentMethod;
  reminder: DailyReminderConfig;
}

const MONTH_START_KEY = 'hishabkhata_month_start_day';
const DEFAULT_WALLET_KEY = 'hishabkhata_default_wallet';
const REMINDER_STORAGE_KEY = 'hishabkhata_reminder_v1';
const OPTIONAL_FEATURES_KEY = 'hishabkhata_optional_features_v1';
const REMINDER_NOTIFICATION_ID = 1001;

const VALID_WALLETS: PaymentMethod[] = ['cash', 'bkash', 'nagad', 'card', 'bank'];

export const DEFAULT_OPTIONAL_FEATURES: OptionalFeaturesConfig = {
  recurringTransactions: false,
  personalDebts: false,
  savingsGoals: false,
};

export function readOptionalFeaturesConfig(): OptionalFeaturesConfig {
  try {
    const raw = localStorage.getItem(OPTIONAL_FEATURES_KEY);
    if (!raw) return { ...DEFAULT_OPTIONAL_FEATURES };
    const parsed = JSON.parse(raw) as Partial<OptionalFeaturesConfig>;
    return {
      recurringTransactions: Boolean(parsed.recurringTransactions),
      personalDebts: Boolean(parsed.personalDebts),
      savingsGoals: Boolean(parsed.savingsGoals),
    };
  } catch {
    return { ...DEFAULT_OPTIONAL_FEATURES };
  }
}

export function saveOptionalFeaturesConfig(
  config: OptionalFeaturesConfig
): OptionalFeaturesConfig {
  const clean: OptionalFeaturesConfig = {
    recurringTransactions: Boolean(config.recurringTransactions),
    personalDebts: Boolean(config.personalDebts),
    savingsGoals: Boolean(config.savingsGoals),
  };
  try {
    localStorage.setItem(OPTIONAL_FEATURES_KEY, JSON.stringify(clean));
  } catch {
    // ignore
  }
  return clean;
}

export function sanitizeMonthStartDay(raw: unknown): number {
  const n = Number(raw);
  if (Number.isInteger(n) && n >= 1 && n <= 28) return n;
  return 1;
}

export function sanitizeDefaultWallet(raw: unknown): PaymentMethod {
  if (typeof raw === 'string' && VALID_WALLETS.includes(raw as PaymentMethod)) {
    return raw as PaymentMethod;
  }
  return 'cash';
}

export function readMonthStartDay(): number {
  try {
    return sanitizeMonthStartDay(localStorage.getItem(MONTH_START_KEY));
  } catch {
    return 1;
  }
}

export function saveMonthStartDay(day: number): number {
  const clean = sanitizeMonthStartDay(day);
  try {
    localStorage.setItem(MONTH_START_KEY, String(clean));
  } catch {
    // ignore
  }
  return clean;
}

export function readDefaultWallet(): PaymentMethod {
  try {
    return sanitizeDefaultWallet(localStorage.getItem(DEFAULT_WALLET_KEY));
  } catch {
    return 'cash';
  }
}

export function saveDefaultWallet(wallet: PaymentMethod): PaymentMethod {
  const clean = sanitizeDefaultWallet(wallet);
  try {
    localStorage.setItem(DEFAULT_WALLET_KEY, clean);
  } catch {
    // ignore
  }
  return clean;
}

export function readDailyReminderConfig(): DailyReminderConfig {
  try {
    const raw = localStorage.getItem(REMINDER_STORAGE_KEY);
    if (!raw) return { enabled: false, time: '21:00' };
    const parsed = JSON.parse(raw) as Partial<DailyReminderConfig>;
    const validTime =
      typeof parsed.time === 'string' && /^\d{2}:\d{2}$/.test(parsed.time)
        ? parsed.time
        : '21:00';
    return {
      enabled: Boolean(parsed.enabled),
      time: validTime,
    };
  } catch {
    return { enabled: false, time: '21:00' };
  }
}

export function saveDailyReminderConfig(
  config: DailyReminderConfig
): DailyReminderConfig {
  const clean: DailyReminderConfig = {
    enabled: Boolean(config.enabled),
    time: /^\d{2}:\d{2}$/.test(config.time) ? config.time : '21:00',
  };
  try {
    localStorage.setItem(REMINDER_STORAGE_KEY, JSON.stringify(clean));
  } catch {
    // ignore
  }
  return clean;
}

export interface ReminderSyncResult {
  ok: boolean;
  permissionDenied?: boolean;
}

export async function syncDailyReminderNotification(
  config: DailyReminderConfig,
  copy: { title: string; body: string }
): Promise<ReminderSyncResult> {
  if (isNativeMobile()) {
    try {
      const { LocalNotifications } = await import('@capacitor/local-notifications');
      await LocalNotifications.cancel({
        notifications: [{ id: REMINDER_NOTIFICATION_ID }],
      }).catch(() => {});

      if (!config.enabled) {
        return { ok: true };
      }

      let perm = await LocalNotifications.checkPermissions();
      if (perm.display !== 'granted') {
        perm = await LocalNotifications.requestPermissions();
      }
      if (perm.display !== 'granted') {
        return { ok: false, permissionDenied: true };
      }

      const [hourStr, minStr] = config.time.split(':');
      const hour = Math.min(23, Math.max(0, Number(hourStr) || 21));
      const minute = Math.min(59, Math.max(0, Number(minStr) || 0));

      await LocalNotifications.schedule({
        notifications: [
          {
            id: REMINDER_NOTIFICATION_ID,
            title: copy.title,
            body: copy.body,
            schedule: {
              on: { hour, minute },
              allowWhileIdle: true,
            },
            isExactNotification: false,
            autoCancel: true,
          },
        ],
      });
      return { ok: true };
    } catch {
      return { ok: !config.enabled };
    }
  }

  // Web Notification permission check when turning ON
  if (!config.enabled) {
    return { ok: true };
  }

  try {
    if (typeof window !== 'undefined' && 'Notification' in window) {
      if (Notification.permission === 'default') {
        const perm = await Notification.requestPermission();
        if (perm === 'denied') {
          return { ok: true, permissionDenied: true };
        }
      } else if (Notification.permission === 'denied') {
        return { ok: true, permissionDenied: true };
      }
    }
  } catch {
    // ignore Notification unavailability in restricted iframes
  }
  return { ok: true };
}
