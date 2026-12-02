import { describe, it, expect, beforeEach } from 'vitest';
import {
  IDLE_LIMIT_MS, REMEMBERED_IDLE_LIMIT_MS, WARNING_BEFORE_MS, ACTIVITY_WRITE_THROTTLE_MS,
  getSessionState, recordActivity, getLastActivity, startSession, clearSession,
  isRemembered, getStoredSessionState,
} from './sessionActivity';

// Minimal in-memory Storage replacement.
const createStorage = () => {
  const data = new Map();
  return {
    getItem: (k) => (data.has(k) ? data.get(k) : null),
    setItem: (k, v) => data.set(k, String(v)),
    removeItem: (k) => data.delete(k),
  };
};

const NOW = 1_800_000_000_000;

describe('getSessionState', () => {
  it('is active right after activity', () => {
    expect(getSessionState({ now: NOW, lastActivity: NOW, remembered: false })).toBe('active');
  });

  it('warns 5 minutes before the 60 min limit and expires at it', () => {
    const warnAt = NOW - (IDLE_LIMIT_MS - WARNING_BEFORE_MS);
    expect(getSessionState({ now: NOW, lastActivity: warnAt, remembered: false })).toBe('warn');
    expect(getSessionState({ now: NOW, lastActivity: NOW - IDLE_LIMIT_MS, remembered: false })).toBe('expired');
  });

  it('uses the 7 day limit when "remember me" was chosen', () => {
    const twoHoursAgo = NOW - 2 * 60 * 60 * 1000;
    expect(getSessionState({ now: NOW, lastActivity: twoHoursAgo, remembered: true })).toBe('active');
    expect(getSessionState({ now: NOW, lastActivity: NOW - REMEMBERED_IDLE_LIMIT_MS, remembered: true })).toBe('expired');
  });

  it('treats a missing timestamp as active (existing sessions are not logged out at once)', () => {
    expect(getSessionState({ now: NOW, lastActivity: NaN, remembered: false })).toBe('active');
  });
});

describe('stored session', () => {
  let storage;
  beforeEach(() => {
    storage = createStorage();
  });

  it('startSession stores the remember choice and the start time', () => {
    startSession(true, NOW, storage);
    expect(isRemembered(storage)).toBe(true);
    expect(getLastActivity(storage)).toBe(NOW);
  });

  it('throttles activity writes', () => {
    startSession(false, NOW, storage);
    expect(recordActivity(NOW + 1000, storage)).toBe(false);
    expect(getLastActivity(storage)).toBe(NOW);
    expect(recordActivity(NOW + ACTIVITY_WRITE_THROTTLE_MS, storage)).toBe(true);
    expect(getLastActivity(storage)).toBe(NOW + ACTIVITY_WRITE_THROTTLE_MS);
  });

  it('expires a session that was idle while the browser was closed', () => {
    startSession(false, NOW, storage);
    expect(getStoredSessionState(NOW + IDLE_LIMIT_MS + 1, storage)).toBe('expired');
  });

  it('clearSession removes everything', () => {
    startSession(true, NOW, storage);
    clearSession(storage);
    expect(isRemembered(storage)).toBe(false);
    expect(Number.isNaN(getLastActivity(storage))).toBe(true);
  });
});
