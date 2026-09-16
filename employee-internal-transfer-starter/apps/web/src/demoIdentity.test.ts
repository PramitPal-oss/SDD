import { DEMO_IDENTITIES, demoAuthEnabled, getDemoIdentity, setDemoIdentity } from './features/demo/demoIdentity';

describe('demo identity selection', () => {
  beforeEach(() => {
    window.localStorage.clear();
    vi.unstubAllEnvs();
  });

  it('is inactive unless the build explicitly enables demo auth', () => {
    vi.stubEnv('VITE_DEV_AUTH_ENABLED', 'false');
    expect(demoAuthEnabled()).toBe(false);
    expect(getDemoIdentity()).toBe('');
  });

  it('defaults to the employee actor when enabled', () => {
    vi.stubEnv('VITE_DEV_AUTH_ENABLED', 'true');
    expect(demoAuthEnabled()).toBe(true);
    expect(getDemoIdentity()).toBe('local-employee');
  });

  it('remembers the selected actor', () => {
    vi.stubEnv('VITE_DEV_AUTH_ENABLED', 'true');
    setDemoIdentity('local-hr');
    expect(getDemoIdentity()).toBe('local-hr');
  });

  it('offers the three journey actors', () => {
    expect(DEMO_IDENTITIES.map((identity) => identity.id))
      .toEqual(['local-employee', 'local-manager', 'local-hr']);
  });

  it('falls back to the default actor when storage is unavailable', () => {
    vi.stubEnv('VITE_DEV_AUTH_ENABLED', 'true');
    const getItem = vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('storage blocked');
    });
    expect(getDemoIdentity()).toBe('local-employee');
    getItem.mockRestore();
  });

  it('does not throw when a selection cannot be persisted', () => {
    const setItem = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('storage blocked');
    });
    expect(() => setDemoIdentity('local-manager')).not.toThrow();
    setItem.mockRestore();
  });
});
