'use client';

const DASHBOARD_REFRESH_PREFIX = 'dashboard-refresh:';

export function markDashboardForRefresh(key: string) {
  if (typeof window === 'undefined') {
    return;
  }

  window.sessionStorage.setItem(`${DASHBOARD_REFRESH_PREFIX}${key}`, 'true');
}

export function consumeDashboardRefreshFlag(key: string) {
  if (typeof window === 'undefined') {
    return false;
  }

  const storageKey = `${DASHBOARD_REFRESH_PREFIX}${key}`;
  const shouldRefresh = window.sessionStorage.getItem(storageKey) === 'true';

  if (shouldRefresh) {
    window.sessionStorage.removeItem(storageKey);
  }

  return shouldRefresh;
}
