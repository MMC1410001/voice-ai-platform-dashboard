import { User } from '../types';

export const isVisitor = (user: User | null): boolean => {
  return user?.role === 'visitor' || user?.role === 'viewer';
};

export const canEdit = (user: User | null): boolean => {
  return !(user?.role === 'visitor' || user?.role === 'viewer');
};

export const canManageUsers = (user: User | null): boolean => {
  return user?.role === 'developer' || user?.role === 'sales';
};

export const canDeleteUsers = (user: User | null): boolean => {
  return user?.role === 'developer';
};
