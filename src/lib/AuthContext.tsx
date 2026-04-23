import React, { createContext, useContext, useEffect, useState } from 'react';
import {
  onAuthStateChanged,
  signInAnonymously,
  signOut,
  User
} from 'firebase/auth';
import { doc, getDoc, setDoc } from 'firebase/firestore';
import { auth, db, prefetchReferenceData } from './firebase';
import { UserProfile } from '../types';

interface AuthContextType {
  user: User | null;
  profile: UserProfile | null;
  loading: boolean;
  loginError: string | null;
  login: () => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [loginError, setLoginError] = useState<string | null>(null);

  useEffect(() => {
    return onAuthStateChanged(auth, async (u) => {
      setUser(u);
      try {
        if (u) {
          const docRef = doc(db, 'users', u.uid);
          let profileData: UserProfile | null = null;
          try {
            const docSnap = await getDoc(docRef);
            if (docSnap.exists()) {
              profileData = docSnap.data() as UserProfile;
            }
          } catch (err) {
            console.warn('Profile fetch failed, falling back to in-memory profile:', err);
          }

          if (profileData) {
            setProfile(profileData);
          } else {
            // Demo mode: anonymous sign-in has no email, so we default the
            // bootstrap session to the manager role so the full UI is reachable.
            const isAnonymous = u.isAnonymous || !u.email;
            const newProfile: UserProfile = {
              id: u.uid,
              email: u.email || '',
              displayName: u.displayName || (isAnonymous ? 'Demo Manager' : 'Ranch Hand'),
              role: isAnonymous ? 'manager' : 'hand',
              ranchId: 'Meridian'
            };
            if (u.email?.toLowerCase() === 'richard@rbxvital.com') {
              newProfile.role = 'manager';
            }
            try {
              await setDoc(docRef, newProfile);
            } catch (err) {
              console.warn('Profile write failed (likely quota), proceeding with in-memory profile:', err);
            }
            setProfile(newProfile);
          }

          // Warm the Firestore cache so stations + templates are available offline.
          prefetchReferenceData().catch(() => {});
          setLoginError(null);
        } else {
          setProfile(null);
        }
      } finally {
        setLoading(false);
      }
    });
  }, []);

  const login = async () => {
    setLoginError(null);
    // Anonymous sign-in requires a round-trip to Firebase Auth. If the device
    // is fully offline on first launch, we give a clear message instead of
    // hanging on a spinner.
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      setLoginError(
        'No connection detected. Please come online once to activate this device, then try again.'
      );
      return;
    }
    try {
      await signInAnonymously(auth);
    } catch (err: any) {
      const msg = err?.message || 'Sign-in failed. Please try again.';
      setLoginError(msg);
      throw err;
    }
  };

  const logout = async () => {
    await signOut(auth);
  };

  return (
    <AuthContext.Provider value={{ user, profile, loading, loginError, login, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
