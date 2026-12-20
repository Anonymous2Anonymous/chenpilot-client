'use client';

import React from 'react';
import { useSessionManagement, useActivityTracking } from '@/hooks/useSessionManagement';
import { useAppSelector } from '@/store';

interface SessionManagementProviderProps {
  children: React.ReactNode;
}

export function SessionManagementProvider({ children }: SessionManagementProviderProps) {
  const isAuthenticated = useAppSelector((state) => state.auth.isAuthenticated);

  // Initialize the session only for authenticated users.
  useSessionManagement(isAuthenticated);

  // Track user activity and reset inactivity timer
  useActivityTracking(isAuthenticated);

  return <>{children}</>;
}
