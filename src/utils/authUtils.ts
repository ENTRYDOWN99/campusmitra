import type { UserRole } from '../types';

export const isAdminOrAbove = (role?: UserRole | null): boolean => {
  return role === 'ADMIN' || role === 'SUPER_ADMIN';
};

export const isSuperAdmin = (role?: UserRole | null): boolean => {
  return role === 'SUPER_ADMIN';
};
