import { useAuth } from '../context/AuthContext';
import { progressScope, usePersistentState } from './usePersistentState';

/**
 * A small, per-user local UI preference (e.g. "has dismissed the welcome card").
 * Namespaced by the signed-in user the same way progress is, so a guest and a
 * real account never share dismissal state. Not synced to the server — these are
 * purely local, this-device niceties.
 */
export function useUiPref<T>(key: string, initial: T) {
  const { user, sharedDevice } = useAuth();
  const scope = progressScope(user?.id, sharedDevice);
  return usePersistentState<T>(scope, `ui:${key}`, initial);
}
