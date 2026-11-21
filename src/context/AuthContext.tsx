import React, { createContext, useContext, useState } from 'react';
import type { User, UserRole } from '../types';
import { dbService } from '../services/dbService';
import { DEMO_MODE, DEMO_OTP } from '../firebase/config';

interface AuthContextType {
  currentUser: User | null;
  role: UserRole | null;
  isLoading: boolean;
  error: string | null;
  pendingEmail: string | null;
  loginWithEmail: (email: string) => Promise<{ success: boolean; error?: string }>;
  verifyOtp: (otp: string) => Promise<{ success: boolean; user?: User; error?: string }>;
  logout: () => void;
  resetAuthState: () => void;
  switchDemoUser: (email: string) => Promise<boolean>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

const CURRENT_USER_STORAGE_KEY = 'campusmitra_current_user';

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [currentUser, setCurrentUser] = useState<User | null>(() => {
    try {
      const savedUser = localStorage.getItem(CURRENT_USER_STORAGE_KEY);
      if (savedUser) {
        return JSON.parse(savedUser) as User;
      }
    } catch (e) {
      console.error('Failed to parse saved user', e);
      localStorage.removeItem(CURRENT_USER_STORAGE_KEY);
    }
    return null;
  });

  const [pendingEmail, setPendingEmail] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const loginWithEmail = async (email: string): Promise<{ success: boolean; error?: string }> => {
    setError(null);
    setIsLoading(true);

    try {
      const cleanEmail = email.trim().toLowerCase();
      if (!cleanEmail) {
        const msg = 'Please enter your college email address.';
        setError(msg);
        setIsLoading(false);
        return { success: false, error: msg };
      }

      // Check user exists in users collection (pre-registered by Admin)
      const user = await dbService.getUserByEmail(cleanEmail);
      if (!user) {
        const msg = `Email '${cleanEmail}' is not registered in CampusMitra. Please contact your college Administrator.`;
        setError(msg);
        setIsLoading(false);
        return { success: false, error: msg };
      }

      if (!user.isActive) {
        const msg = 'Your account has been deactivated. Please contact Administration.';
        setError(msg);
        setIsLoading(false);
        return { success: false, error: msg };
      }

      // Store pending email for OTP verification step
      setPendingEmail(cleanEmail);
      setIsLoading(false);
      return { success: true };
    } catch (e: any) {
      const msg = e.message || 'Login request failed. Please try again.';
      setError(msg);
      setIsLoading(false);
      return { success: false, error: msg };
    }
  };

  const verifyOtp = async (otp: string): Promise<{ success: boolean; user?: User; error?: string }> => {
    setError(null);
    setIsLoading(true);

    try {
      if (!pendingEmail) {
        const msg = 'No pending login found. Please enter your email again.';
        setError(msg);
        setIsLoading(false);
        return { success: false, error: msg };
      }

      const cleanOtp = otp.trim();
      const isValidOtp = DEMO_MODE ? cleanOtp === DEMO_OTP : cleanOtp === '123456';

      if (!isValidOtp) {
        const msg = 'Invalid OTP entered. Please check and retry. (Demo OTP is 123456)';
        setError(msg);
        setIsLoading(false);
        return { success: false, error: msg };
      }

      // Fetch fresh user profile
      const user = await dbService.getUserByEmail(pendingEmail);
      if (!user) {
        const msg = 'User account verification failed. Please try again.';
        setError(msg);
        setIsLoading(false);
        return { success: false, error: msg };
      }

      setCurrentUser(user);
      localStorage.setItem(CURRENT_USER_STORAGE_KEY, JSON.stringify(user));
      setPendingEmail(null);
      setIsLoading(false);
      return { success: true, user };
    } catch (e: any) {
      const msg = e.message || 'OTP verification failed.';
      setError(msg);
      setIsLoading(false);
      return { success: false, error: msg };
    }
  };

  const logout = () => {
    setCurrentUser(null);
    setPendingEmail(null);
    setError(null);
    localStorage.removeItem(CURRENT_USER_STORAGE_KEY);
  };

  const resetAuthState = () => {
    setError(null);
    setPendingEmail(null);
  };

  const switchDemoUser = async (email: string): Promise<boolean> => {
    setIsLoading(true);
    const user = await dbService.getUserByEmail(email);
    if (user) {
      setCurrentUser(user);
      localStorage.setItem(CURRENT_USER_STORAGE_KEY, JSON.stringify(user));
      setError(null);
      setPendingEmail(null);
      setIsLoading(false);
      return true;
    }
    setIsLoading(false);
    return false;
  };

  return (
    <AuthContext.Provider
      value={{
        currentUser,
        role: currentUser?.role || null,
        isLoading,
        error,
        pendingEmail,
        loginWithEmail,
        verifyOtp,
        logout,
        resetAuthState,
        switchDemoUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
