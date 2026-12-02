// Session activity model: decides when an idle session must be signed out.
// Last activity is kept in localStorage so it survives reloads and browser
// restarts and is shared by all open tabs.

export const IDLE_LIMIT_MS = 60 * 60 * 1000; // 60 min without "remember me"
export const REMEMBERED_IDLE_LIMIT_MS = 7 * 24 * 60 * 60 * 1000; // 7 days with "remember me"
export const WARNING_BEFORE_MS = 5 * 60 * 1000; // warn 5 min before logout
export const ACTIVITY_WRITE_THROTTLE_MS = 15 * 1000;

const LAST_ACTIVITY_KEY = 'jhl.session.lastActivity';
const REMEMBER_KEY = 'jhl.session.remember';

export const getIdleLimitMs = (remembered) => (remembered ? REMEMBERED_IDLE_LIMIT_MS : IDLE_LIMIT_MS);

// Pure decision function: 'active' | 'warn' | 'expired'.
export const getSessionState = ({ now, lastActivity, remembered }) => {
  if (!Number.isFinite(lastActivity)) return 'active';
  const idle = now - lastActivity;
  const limit = getIdleLimitMs(remembered);
  if (idle >= limit) return 'expired';
  if (idle >= limit - WARNING_BEFORE_MS) return 'warn';
  return 'active';
};

const readNumber = (storage, key) => {
  const value = Number(storage.getItem(key));
  return Number.isFinite(value) && value > 0 ? value : NaN;
};

export const getLastActivity = (storage = localStorage) => readNumber(storage, LAST_ACTIVITY_KEY);

// Writes are throttled: mouse movement fires constantly, storage writes don't need to.
export const recordActivity = (now = Date.now(), storage = localStorage) => {
  const last = getLastActivity(storage);
  if (Number.isFinite(last) && now - last < ACTIVITY_WRITE_THROTTLE_MS) return false;
  storage.setItem(LAST_ACTIVITY_KEY, String(now));
  return true;
};

export const isRemembered = (storage = localStorage) => storage.getItem(REMEMBER_KEY) === '1';

export const startSession = (remembered, now = Date.now(), storage = localStorage) => {
  storage.setItem(REMEMBER_KEY, remembered ? '1' : '0');
  storage.setItem(LAST_ACTIVITY_KEY, String(now));
};

export const clearSession = (storage = localStorage) => {
  storage.removeItem(REMEMBER_KEY);
  storage.removeItem(LAST_ACTIVITY_KEY);
};

// Current state of the stored session (used on app start and by the idle timer).
export const getStoredSessionState = (now = Date.now(), storage = localStorage) =>
  getSessionState({ now, lastActivity: getLastActivity(storage), remembered: isRemembered(storage) });
