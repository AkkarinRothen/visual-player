export type DeviceRolePreference = 'none' | 'display' | 'master';

const DEVICE_ROLE_STORAGE_KEY = 'vp_preferred_device_role';

export function getPreferredDeviceRole(): DeviceRolePreference {
  if (typeof window === 'undefined') return 'none';
  try {
    const raw = window.localStorage.getItem(DEVICE_ROLE_STORAGE_KEY);
    if (raw === 'display' || raw === 'master') return raw;
    return 'none';
  } catch {
    return 'none';
  }
}

export function setPreferredDeviceRole(role: DeviceRolePreference): void {
  if (typeof window === 'undefined') return;
  try {
    if (role === 'none') {
      window.localStorage.removeItem(DEVICE_ROLE_STORAGE_KEY);
    } else {
      window.localStorage.setItem(DEVICE_ROLE_STORAGE_KEY, role);
    }
  } catch {
    // Ignore storage errors
  }
}
