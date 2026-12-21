import { useEffect, useMemo, useRef } from 'react';
import { Platform } from 'react-native';
import { WebView } from 'react-native-webview';
import { siteUrl } from '@/lib/supabase';

/** Posição da mesa: valia `position` no instante `at` (relógio do aparelho, `Date.now()`). */
export interface CutsceneClock {
  state: 'tocando' | 'pausada';
  position: number;
  at: number;
}

/** `mudo`: tocou, mas sem som (a pessoa precisa tocar no botão). */
export type CutsceneEvent = 'pronto' | 'mudo' | 'fim' | 'falhou';

/** `</script>` num endereço ou nome não pode fechar a página. */
const json = (value: unknown) => JSON.stringify(value).replace(/</g, '\\u003c');

/**
 * Página do vídeo: o mesmo relógio do site (corrige acima de 0,6 s de diferença, a cada meio
 * segundo). Fica dentro do WebView porque o app não tem player nativo: assim chega pela
 * atualização, sem APK novo.
 */
function videoHtml(url: string, duration: number | null, clock: CutsceneClock): string {
  return `<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1">
<style>html,body{margin:0;height:100%;background:#000;overflow:hidden}video{width:100%;height:100%;object-fit:contain;display:block}</style></head>
<body><video id="v" playsinline webkit-playsinline preload="auto" disablepictureinpicture></video><script>
var v = document.getElementById('v'), clock = ${json(clock)}, duration = ${json(duration)}, over = false;
function post(type) { if (over) return; if (type === 'fim') over = true;
  if (window.ReactNativeWebView) window.ReactNativeWebView.postMessage(type); else parent.postMessage({ cutscene: type }, '*'); }
function play() { if (!v.paused) return; var p = v.play(); if (p) p.catch(function (e) {
  if (e.name !== 'NotAllowedError' || v.muted) return; v.muted = true; post('mudo'); v.play().catch(function () {}); }); }
function sync() { if (over || v.readyState < 1) return;
  var target = clock.state === 'pausada' ? clock.position : clock.position + (Date.now() - clock.at) / 1000;
  if (duration !== null && target >= duration + 1.5) return post('fim');
  var goal = Math.max(0, target);
  // Pausado, todo mundo para no mesmo quadro; andando, a folga evita engasgos.
  if (Math.abs(v.currentTime - goal) > (clock.state === 'pausada' ? 0.05 : 0.6) && !v.seeking) v.currentTime = goal;
  if (clock.state === 'pausada' || target < 0) v.pause(); else if (!v.ended) play(); }
window.cutscene = function (command) {
  if (command.clock) { clock = command.clock; sync(); }
  if (typeof command.sound === 'boolean') v.muted = !command.sound; };
window.addEventListener('message', function (event) { if (event.data && event.data.command) window.cutscene(event.data.command); });
v.addEventListener('loadedmetadata', function () { post('pronto'); sync(); });
v.addEventListener('ended', function () { post('fim'); });
v.addEventListener('error', function () { post('falhou'); });
v.src = ${json(url)};
setInterval(sync, 500);
</script></body></html>`;
}

/** Vídeo da cutscene acompanhando a posição da mesa. */
export function CutsceneFrame({
  url,
  duration,
  clock,
  sound,
  onEvent,
}: {
  url: string;
  duration: number | null;
  clock: CutsceneClock;
  sound: boolean;
  onEvent: (event: CutsceneEvent) => void;
}) {
  const web = useRef<WebView>(null);
  const frame = useRef<HTMLIFrameElement | null>(null);
  // A página nasce uma vez; depois só recebe comandos (recarregar recomeçaria o vídeo).
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const html = useMemo(() => videoHtml(url, duration, clock), [url]);
  const handler = useRef(onEvent);
  useEffect(() => {
    handler.current = onEvent;
  }, [onEvent]);

  useEffect(() => {
    const command = { clock, sound };
    web.current?.injectJavaScript(`window.cutscene && window.cutscene(${json(command)}); true;`);
    frame.current?.contentWindow?.postMessage({ command }, '*');
  }, [clock, sound]);

  useEffect(() => {
    if (Platform.OS !== 'web') return;
    const onMessage = (event: MessageEvent) => {
      if (event.source !== frame.current?.contentWindow) return;
      const type = (event.data as { cutscene?: CutsceneEvent } | null)?.cutscene;
      if (type) handler.current(type);
    };
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, []);

  if (Platform.OS === 'web')
    return (
      <iframe
        ref={frame}
        srcDoc={html}
        allow="autoplay; fullscreen"
        title="Vídeo da cutscene"
        style={{ border: 0, width: '100%', height: '100%', background: '#000' }}
      />
    );
  return (
    <WebView
      ref={web}
      source={{ html, baseUrl: siteUrl }}
      originWhitelist={['*']}
      onMessage={(event) => onEvent(event.nativeEvent.data as CutsceneEvent)}
      style={{ flex: 1, backgroundColor: '#000' }}
      scrollEnabled={false}
      javaScriptEnabled
      allowsInlineMediaPlayback
      mediaPlaybackRequiresUserAction={false}
    />
  );
}
