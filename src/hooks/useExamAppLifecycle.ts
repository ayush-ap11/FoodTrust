import { useEffect, useRef } from 'react';
import { AppState, type AppStateStatus } from 'react-native';

export interface UseExamAppLifecycleOptions {
  enabled: boolean;
  onAppStateChange: (nextState: 'active' | 'background' | 'inactive') => void;
}

/**
 * Registers a single AppState listener during an active monitored examination
 * and cleans it up immediately when monitoring stops.
 */
export function useExamAppLifecycle({
  enabled,
  onAppStateChange,
}: UseExamAppLifecycleOptions): void {
  const callbackRef = useRef(onAppStateChange);

  useEffect(() => {
    callbackRef.current = onAppStateChange;
  }, [onAppStateChange]);

  useEffect(() => {
    if (!enabled) return;

    const handleChange = (next: AppStateStatus) => {
      if (next === 'active' || next === 'background' || next === 'inactive') {
        callbackRef.current(next);
      }
    };

    const sub = AppState.addEventListener('change', handleChange);
    return () => {
      sub.remove();
    };
  }, [enabled]);
}
