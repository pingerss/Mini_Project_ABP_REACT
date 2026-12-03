import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { authService, getRolesFromToken } from '../api/authService';

const IDLE_TIMEOUT_MS = 15 * 60 * 1000; // 15 phút không tương tác sẽ tự động đăng xuất
const LAST_ACTIVITY_KEY = 'last_activity_at';
export const IDLE_LOGOUT_REASON_KEY = 'idle_logout_reason';

interface AuthContextType {
  isAuthenticated: boolean;
  userName: string | null;
  roles: string[];
  isInstructorOrAdmin: boolean;
  login: (username: string, password: string) => Promise<string[]>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

function hasAdminOrInstructorRole(roles: string[]): boolean {
  return roles.some((r) => r.toLowerCase() === 'admin' || r.toLowerCase() === 'instructor');
}

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [token, setToken] = useState<string | null>(() => localStorage.getItem('access_token'));
  const [userName, setUserName] = useState<string | null>(() => localStorage.getItem('user_name'));
  const [roles, setRoles] = useState<string[]>(() =>
    getRolesFromToken(localStorage.getItem('access_token'))
  );

  const login = async (usernameInput: string, passwordInput: string): Promise<string[]> => {
    const data = await authService.login(usernameInput, passwordInput);
    const extractedRoles = getRolesFromToken(data.access_token);
    localStorage.setItem(LAST_ACTIVITY_KEY, String(Date.now()));
    sessionStorage.removeItem(IDLE_LOGOUT_REASON_KEY);
    setToken(data.access_token);
    setUserName(usernameInput);
    setRoles(extractedRoles);
    return extractedRoles;
  };

  const logout = useCallback(async () => {
    localStorage.removeItem(LAST_ACTIVITY_KEY);
    await authService.logout();
    setToken(null);
    setUserName(null);
    setRoles([]);
  }, []);

  const lastThrottleRef = useRef<number>(0);

  // Theo dõi tương tác người dùng: nếu để web không làm gì quá 15 phút -> tự động đăng xuất
  useEffect(() => {
    if (!token) return;

    const checkAndLogoutIfIdle = (): boolean => {
      const raw = localStorage.getItem(LAST_ACTIVITY_KEY);
      const lastActive = raw ? Number(raw) : Date.now();
      if (!raw) {
        localStorage.setItem(LAST_ACTIVITY_KEY, String(lastActive));
        return false;
      }

      if (Date.now() - lastActive >= IDLE_TIMEOUT_MS) {
        sessionStorage.setItem(
          IDLE_LOGOUT_REASON_KEY,
          'Bạn đã không hoạt động trong 15 phút. Vui lòng đăng nhập lại để bảo mật tài khoản.'
        );
        void logout();
        return true;
      }
      return false;
    };

    // Kiểm tra ngay khi mở lại tab sau một thời gian dài
    if (checkAndLogoutIfIdle()) return;

    const handleUserActivity = () => {
      const now = Date.now();
      // Throttle 10 giây để tránh ghi localStorage liên tục khi rê chuột
      if (now - lastThrottleRef.current < 10_000) return;
      lastThrottleRef.current = now;
      localStorage.setItem(LAST_ACTIVITY_KEY, String(now));
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        checkAndLogoutIfIdle();
      }
    };

    const events: Array<keyof WindowEventMap> = [
      'mousemove',
      'mousedown',
      'keydown',
      'scroll',
      'touchstart',
      'click',
    ];
    events.forEach((ev) => window.addEventListener(ev, handleUserActivity, { passive: true }));
    document.addEventListener('visibilitychange', handleVisibilityChange);

    const intervalId = window.setInterval(checkAndLogoutIfIdle, 15_000);

    return () => {
      events.forEach((ev) => window.removeEventListener(ev, handleUserActivity));
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.clearInterval(intervalId);
    };
  }, [token, logout]);

  return (
    <AuthContext.Provider
      value={{
        isAuthenticated: Boolean(token),
        userName,
        roles,
        isInstructorOrAdmin: hasAdminOrInstructorRole(roles),
        login,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = (): AuthContextType => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth phải được dùng bên trong <AuthProvider>');
  }
  return context;
};
