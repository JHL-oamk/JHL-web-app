/**
 * Main Auth ViewModel Hook
 * Provides shared authentication state and methods
 */

import { useState, useEffect, useRef, useCallback } from 'react';
import { onAuthStateChanged, onIdTokenChanged } from 'firebase/auth';
import { doc, getDoc } from 'firebase/firestore';
import { auth, db } from '../config/firebase';
import { loginApi, registerApi, logoutApi, loginWithGoogleApi, deleteUserApi, setRememberMePreference } from '../models/authApi';
import { getStoredSessionState } from '../models/sessionActivity';

// Admin role comes from the Firebase custom claim `admin: true` (enforced by the backend).
const readIsAdmin = async (firebaseUser) => {
  if (!firebaseUser) return false;
  try {
    const { claims } = await firebaseUser.getIdTokenResult();
    return claims.admin === true;
  } catch {
    return false;
  }
};

export const useAuthViewModel = () => {
  const [user, setUser] = useState(null);
  const [isLoading, setIsLoading] = useState(false);
  const [isSessionLoading, setIsSessionLoading] = useState(true);
  const [error, setError] = useState(null);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);
  const isActiveLogin = useRef(false);

  // restores session on refresh
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (currentUser) => { 
      if (!isActiveLogin.current) {
        if (currentUser && getStoredSessionState() === 'expired') {
          // Idle too long (e.g. the browser was left open or closed for hours): sign out
          // before showing anything. onAuthStateChanged fires again with null.
          await logoutApi();
          return;
        }
        if (currentUser) {
          const snap = await getDoc(doc(db, 'users', currentUser.uid));
          const firestoreData = snap.exists() ? snap.data() : {};
          setIsAdmin(await readIsAdmin(currentUser));

          setUser({
            uid: currentUser.uid,
            email: currentUser.email,
            username: firestoreData.username || currentUser.displayName || 'User',
            organisation: firestoreData.organisation || null,
            googleAccount: currentUser.providerData?.find(p => p.providerId === 'google.com')?.email || null,
          });
          setIsAuthenticated(true);
        } else {
          setUser(null);
          setIsAuthenticated(false);
        }
        setIsSessionLoading(false);
      }
    });
    return () => unsubscribe();
  }, []);

  // Keeps isAdmin in sync on sign-in, sign-out and token refresh.
  useEffect(() => {
    const unsubscribe = onIdTokenChanged(auth, async (currentUser) => {
      setIsAdmin(await readIsAdmin(currentUser));
    });
    return () => unsubscribe();
  }, []);

  const login = useCallback(async (email, password, remember = false) => {
    isActiveLogin.current = true;
    setIsLoading(true);
    setError(null);

    try {
      const response = await loginApi(email, password, remember);

      if (response.success) {
        setUser(response.user);
        setIsAuthenticated(true);
        return { success: true, message: response.message };
      } else {
        setError(response.message);
        return { success: false, message: response.message };
      }
    } catch (err) {
      const errorMessage = 'An error occurred during login';
      setError(errorMessage);
      return { success: false, message: errorMessage };
    } finally {
      isActiveLogin.current = false;
      setIsLoading(false);
    }
  }, []);

  const register = useCallback(async (email, username, password, organisation) => {
    isActiveLogin.current = true;
    setIsLoading(true);
    setError(null);

    try {
      const response = await registerApi(email, username, password, organisation);

      if (response.success) {
        setUser(response.user);
        setIsAuthenticated(true);
        return { success: true, message: response.message };
      } else {
        setError(response.message);
        return { success: false, message: response.message };
      }
    } catch (err) {
      const errorMessage = 'An error occurred during registration';
      setError(errorMessage);
      return { success: false, message: errorMessage };
    } finally {
      isActiveLogin.current = false;
      setIsLoading(false);
    }
  }, []);

  const logout = useCallback(async () => {
    setIsLoading(true);
    setError(null);

    try {
      const response = await logoutApi();

      if (response.success) {
        setUser(null);
        setIsAuthenticated(false);
        return { success: true, message: response.message };
      } else {
        setError(response.message);
        return { success: false, message: response.message };
      }
    } catch (err) {
      const errorMessage = 'An error occurred during logout';
      setError(errorMessage);
      return { success: false, message: errorMessage };
    } finally {
      setIsLoading(false);
    }
  }, []);

  //Google sign in
  const loginWithGoogle = useCallback(async (remember = false) => {
    isActiveLogin.current = true;
    setIsLoading(true);
    setError(null);

    try {
      const response = await loginWithGoogleApi(remember);

      if (response.success) {
        setUser(response.user);
        setIsAuthenticated(true);
        return { success: true, message: response.message };
      } else {
        setError(response.message);
        return { success: false, message: response.message };
      }
    } catch (err) {
      const errorMessage = "Google login failed";
      setError(errorMessage);
      return { success: false, message: errorMessage };
    } finally {
      isActiveLogin.current = false;
      setIsLoading(false);
    }
  }, []);

  const deleteUser = useCallback(async (password) => {
    setIsLoading(true);
    setError(null);

    try {
      const response = await deleteUserApi(password);

      if (response.success) {
        setUser(null);
        setIsAuthenticated(false);
        return { success: true, message: response.message };
      } else {
        setError(response.message);
        return { success: false, message: response.message };
      }
    } catch (err) {
      const errorMessage = 'An error occurred while deleting the account';
      setError(errorMessage);
      return { success: false, message: errorMessage };
    } finally {
      setIsLoading(false);
    }
  }, []);

  // Called by the login page when "remember me" changes, so persistence is ready
  // before the Google popup opens (an await before the popup could get it blocked).
  const prepareRememberMe = useCallback((remember) => {
    setRememberMePreference(remember).catch(() => {});
  }, []);

  const clearError = useCallback(() => {
    setError(null);
  }, []);

  return {
    user,
    isLoading,
    isSessionLoading,
    error,
    isAuthenticated,
    isAdmin,
    login,
    register,
    logout,
    deleteUser,
    clearError,
    loginWithGoogle,
    prepareRememberMe,
  };
};