import { useEffect, useRef, useState } from 'react';
import { AppState, AppStateStatus } from 'react-native';

export interface AppLifecycleOptions {
  onForeground?: (elapsedMs: number) => void;
  onBackground?: () => void;
  onInactive?: () => void;
  onChange?: (nextState: AppStateStatus, prevState: AppStateStatus) => void;
}

export interface AppLifecycleResult {
  appState: AppStateStatus;
  previousAppState: AppStateStatus;
  lastActiveAt: string | null;
  lastBackgroundAt: string | null;
  transitionCount: number;
}

/**
 * Hook pengelolaan siklus hidup aplikasi (AppState).
 * Mendeteksi perpindahan active, inactive, dan background, serta
 * memastikan subscription selalu dibersihkan saat komponen unmount.
 */
export function useAppLifecycle(options?: AppLifecycleOptions): AppLifecycleResult {
  const rawState = AppState.currentState;
  const initialState: AppStateStatus =
    rawState === 'active' || rawState === 'background' || rawState === 'inactive'
      ? rawState
      : 'active';
  const [appState, setAppState] = useState<AppStateStatus>(initialState);
  const [previousAppState, setPreviousAppState] = useState<AppStateStatus>(initialState);
  const [lastActiveAt, setLastActiveAt] = useState<string | null>(() => new Date().toISOString());
  const [lastBackgroundAt, setLastBackgroundAt] = useState<string | null>(null);
  const [transitionCount, setTransitionCount] = useState<number>(0);

  const stateRef = useRef<AppStateStatus>(initialState);
  const backgroundTimestampRef = useRef<number | null>(null);
  const optionsRef = useRef<AppLifecycleOptions | undefined>(options);

  useEffect(() => {
    optionsRef.current = options;
  }, [options]);

  useEffect(() => {
    const subscription = AppState.addEventListener('change', (nextAppState: AppStateStatus) => {
      const prevState = stateRef.current;
      if (prevState === nextAppState) return;

      stateRef.current = nextAppState;
      setPreviousAppState(prevState);
      setAppState(nextAppState);
      setTransitionCount((count) => count + 1);

      const nowIso = new Date().toISOString();
      const callbacks = optionsRef.current;
      callbacks?.onChange?.(nextAppState, prevState);

      if (nextAppState === 'active') {
        const elapsedMs = backgroundTimestampRef.current
          ? Math.max(0, Date.now() - backgroundTimestampRef.current)
          : 0;
        backgroundTimestampRef.current = null;
        setLastActiveAt(nowIso);

        if (prevState === 'background' || prevState === 'inactive') {
          callbacks?.onForeground?.(elapsedMs);
        }
      } else if (nextAppState === 'background') {
        backgroundTimestampRef.current = Date.now();
        setLastBackgroundAt(nowIso);
        callbacks?.onBackground?.();
      } else if (nextAppState === 'inactive') {
        callbacks?.onInactive?.();
      }
    });

    return () => {
      subscription.remove();
    };
  }, []);

  return {
    appState,
    previousAppState,
    lastActiveAt,
    lastBackgroundAt,
    transitionCount,
  };
}
