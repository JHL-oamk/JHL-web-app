// Signs the user out after a period of inactivity (60 min, or 7 days with
// "remember me"), with a warning 5 minutes before. Last activity is stored in
// localStorage (models/sessionActivity), so the limit also applies across
// reloads, browser restarts and all open tabs.
import { useEffect, useRef, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import toast from 'react-hot-toast';
import { logoutApi } from '../models/authApi';
import { getStoredSessionState, getLastActivity, recordActivity } from '../models/sessionActivity';

const CHECK_INTERVAL_MS = 30 * 1000;
const ACTIVITY_EVENTS = ['mousedown', 'mousemove', 'keydown', 'scroll', 'touchstart'];
const WARNING_TOAST_ID = 'session-idle-warning';

export function useInactivityLogout(isAuthenticated) {
  const navigate = useNavigate();
  const { t } = useTranslation();
  const loggingOutRef = useRef(false);

  const logoutForInactivity = useCallback(async () => {
    if (loggingOutRef.current) return;
    loggingOutRef.current = true;
    toast.dismiss(WARNING_TOAST_ID);
    await logoutApi();
    toast(t('session.logged_out_inactive'), { icon: '🔒', duration: 8000 });
    navigate('/login');
  }, [navigate, t]);

  const checkSession = useCallback(() => {
    const state = getStoredSessionState();
    if (state === 'expired') {
      logoutForInactivity();
    } else if (state === 'warn') {
      toast(t('session.logout_warning'), { id: WARNING_TOAST_ID, icon: '⏱️', duration: 10000 });
    }
  }, [logoutForInactivity, t]);

  const handleActivity = useCallback(() => {
    // Activity in the warning window clears the warning immediately.
    if (recordActivity()) toast.dismiss(WARNING_TOAST_ID);
  }, []);

  useEffect(() => {
    if (!isAuthenticated) {
      loggingOutRef.current = false;
      return undefined;
    }

    const handleVisibility = () => {
      if (document.visibilityState === 'visible') checkSession();
    };

    // Sessions from before this feature have no timestamp yet: start counting now.
    // An existing timestamp is never reset on load, so idle time keeps counting across reloads.
    if (!Number.isFinite(getLastActivity())) recordActivity();

    ACTIVITY_EVENTS.forEach((e) => window.addEventListener(e, handleActivity, { passive: true }));
    document.addEventListener('visibilitychange', handleVisibility);
    const interval = setInterval(checkSession, CHECK_INTERVAL_MS);
    checkSession();

    return () => {
      ACTIVITY_EVENTS.forEach((e) => window.removeEventListener(e, handleActivity));
      document.removeEventListener('visibilitychange', handleVisibility);
      clearInterval(interval);
    };
  }, [isAuthenticated, checkSession, handleActivity]);
}
