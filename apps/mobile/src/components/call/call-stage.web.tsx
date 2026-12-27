import type { ComponentProps } from 'react';
import { ErrorState } from '@/components/ui/states';
import type { CallStage as NativeCallStage } from './call-stage';

/**
 * A call usa WebRTC nativo (`@livekit/react-native`), que não existe no navegador: só importar o
 * pacote derrubava o app inteiro em `expo start --web`. O Metro escolhe este arquivo só na web.
 */
export function CallStage(_props: ComponentProps<typeof NativeCallStage>) {
  return <ErrorState message="A call do app só funciona no celular. No navegador, use o site." />;
}
