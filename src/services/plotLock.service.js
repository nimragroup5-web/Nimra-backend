import { Plot } from '../models/property.model.js';

export const PLOT_LOCK_DURATION_MS = 15 * 60 * 1000;

let expiryTimer;
let scheduleVersion = 0;

export const expireExpiredPlotLocks = async (now = new Date()) =>
  Plot.updateMany(
    {
      booking_status: 'locked',
      lock_expires_at: { $lte: now },
    },
    {
      $set: { booking_status: 'available' },
      $unset: {
        locked_by: 1,
        locked_at: 1,
        lock_expires_at: 1,
      },
    }
  );

const retrySchedulingAfterError = (version) => {
  expiryTimer = setTimeout(() => {
    if (version !== scheduleVersion) return;
    expiryTimer = undefined;
    schedulePlotLockExpiry();
  }, 30 * 1000);
  expiryTimer.unref();
};

export const schedulePlotLockExpiry = async () => {
  const version = ++scheduleVersion;
  if (expiryTimer) {
    clearTimeout(expiryTimer);
    expiryTimer = undefined;
  }

  try {
    const nextLock = await Plot.findOne({
      booking_status: 'locked',
      lock_expires_at: { $exists: true, $ne: null },
    })
      .sort({ lock_expires_at: 1 })
      .select('lock_expires_at')
      .lean();

    if (version !== scheduleVersion || !nextLock) return;

    const delay = Math.max(0, nextLock.lock_expires_at.getTime() - Date.now());
    expiryTimer = setTimeout(async () => {
      if (version !== scheduleVersion) return;
      expiryTimer = undefined;

      try {
        await expireExpiredPlotLocks();
        await schedulePlotLockExpiry();
      } catch (err) {
        console.error('Failed to expire plot locks:', err);
        retrySchedulingAfterError(version);
      }
    }, delay);
    expiryTimer.unref();
  } catch (err) {
    if (version !== scheduleVersion) return;
    console.error('Failed to schedule plot lock expiry:', err);
    retrySchedulingAfterError(version);
  }
};
