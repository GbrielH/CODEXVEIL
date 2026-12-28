import { useIsFocused, useNavigationContainerRef } from 'expo-router';
import { usePreventRemove } from 'expo-router/react-navigation';
import {
  createContext,
  useContext,
  useEffect,
  useLayoutEffect,
  useState,
  useSyncExternalStore,
  type ReactNode,
  type RefObject,
} from 'react';
import { BackHandler, Platform } from 'react-native';
import { useConfirm } from '@/components/ui/dialog';
import { createUnsavedWork, UnsavedWorkContext, type UnsavedWork } from '@/lib/campaign-nav';

export const FocusedWorkContext = createContext<RefObject<UnsavedWork | null> | null>(null);

// Uma ação pode retirar várias telas da pilha.
const confirmed = Symbol('saída confirmada');

export function CampaignDrafts({ children }: { children: ReactNode }) {
  const [work] = useState(createUnsavedWork);
  const focusedWorkRef = useContext(FocusedWorkContext);
  const focused = useIsFocused();
  const navigation = useNavigationContainerRef();
  const confirm = useConfirm();
  const dirty = useSyncExternalStore(
    (listener) => work.subscribe(listener),
    () => work.hasUnsavedWork(),
    () => work.hasUnsavedWork(),
  );

  useLayoutEffect(() => {
    if (!focused || !focusedWorkRef) return;
    focusedWorkRef.current = work;
    return () => {
      if (focusedWorkRef.current === work) focusedWorkRef.current = null;
    };
  }, [focused, focusedWorkRef, work]);

  usePreventRemove(dirty, ({ data: { action } }) => {
    if (confirmed in action) {
      navigation.dispatch(action);
      return;
    }

    void work.canLeave(confirm).then((leave) => {
      if (leave) {
        // Preserva também as rotas que o roteador já consultou nesta ação.
        const resume = { ...action, [confirmed]: true };
        navigation.dispatch(resume);
      } else if (Platform.OS === 'web' && action.type === 'RESET') {
        // O navegador já mudou de endereço quando entrega o histórico ao roteador.
        const target = action.payload as { routes?: { key?: string }[] } | undefined;
        const current = navigation.getRootState().routes;
        const routes = target?.routes;
        if (
          routes?.length &&
          routes.length < current.length &&
          routes.every((route, index) => route.key === current[index]?.key)
        ) {
          window.history.go(current.length - routes.length);
        }
      }
    });
  });

  useEffect(() => {
    if (!dirty || Platform.OS !== 'web' || typeof window === 'undefined') return;
    const beforeUnload = (event: BeforeUnloadEvent) => {
      if (!work.hasUnsavedWork()) return;
      event.preventDefault();
      event.returnValue = true;
    };
    window.addEventListener('beforeunload', beforeUnload);
    return () => window.removeEventListener('beforeunload', beforeUnload);
  }, [dirty, work]);

  useEffect(() => {
    if (!focused || !dirty || Platform.OS !== 'android') return;
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      // Com histórico, o roteador passa pela proteção de remoção.
      if (navigation.canGoBack() || !work.hasUnsavedWork()) return false;
      void work.canLeave(confirm).then((leave) => {
        if (leave && focusedWorkRef?.current === work) BackHandler.exitApp();
      });
      return true;
    });
    return () => subscription.remove();
  }, [confirm, dirty, focused, focusedWorkRef, navigation, work]);

  return <UnsavedWorkContext.Provider value={work}>{children}</UnsavedWorkContext.Provider>;
}
