/**
 * Demo identity selection.
 *
 * The hosting portal owns authentication. This exists only so the containerised demo stack can be
 * walked through the employee, manager and HR steps from one browser. It is active solely when the
 * build sets VITE_DEV_AUTH_ENABLED=true, and the API honours the resulting header only while its
 * own development auth is enabled. It is never an authorisation mechanism: the backend re-checks
 * every permission and every ownership rule regardless of what this sends.
 */

export interface DemoIdentity {
  id: string;
  label: string;
}

export const DEMO_IDENTITIES: DemoIdentity[] = [
  { id: 'local-employee', label: 'Asha Rao — Employee' },
  { id: 'local-manager', label: 'Vikram Sen — Manager' },
  { id: 'local-hr', label: 'Meera Iyer — HR' }
];

const STORAGE_KEY = 'internal-transfer-demo-identity';

export function demoAuthEnabled(): boolean {
  return import.meta.env.VITE_DEV_AUTH_ENABLED === 'true';
}

export function getDemoIdentity(): string {
  if (!demoAuthEnabled()) return '';
  try {
    return window.localStorage.getItem(STORAGE_KEY) ?? DEMO_IDENTITIES[0].id;
  } catch {
    // Storage can be unavailable (private mode, blocked cookies); fall back to the default actor.
    return DEMO_IDENTITIES[0].id;
  }
}

export function setDemoIdentity(id: string): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, id);
  } catch {
    // Selection simply does not persist across reloads when storage is unavailable.
  }
}
