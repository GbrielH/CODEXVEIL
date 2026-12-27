# App no navegador (localhost)

Serve para ver as telas do app no computador, com o F12, sem celular. Não substitui o teste num Android de verdade.

1. Na raiz do projeto: `pnpm install`.
2. Copie `apps/mobile/.env.example` para `apps/mobile/.env.local` e preencha só os valores públicos:
   `EXPO_PUBLIC_SUPABASE_URL`, `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY` e `EXPO_PUBLIC_SITE_URL`. Nunca a chave secreta.
3. Em `apps/mobile`: `pnpm exec expo start --web`. A porta é a 8081; `--port 8099` troca.
4. Abra <http://localhost:8081/entrar>. A primeira carga leva uns 30 segundos.
5. F12 → ícone de celular → 390 × 844.
6. Ctrl+C no terminal encerra.

**Cuidado:** com os valores de produção no `.env.local`, tudo o que você salvar é real. Use uma conta e uma campanha descartáveis.

Diferenças em relação ao celular:

- A Call não abre: a tela manda usar o site.
- O dado 3D tem uma versão simples, e avisos no celular não chegam.
- O aviso vermelho "React does not recognize the `importantForAccessibility` prop" só aparece em desenvolvimento e não
  atrapalha.

Testes automáticos do app: `pnpm test:mobile` na raiz (já faz parte do `pnpm check`). **Não crie scripts em
`apps/mobile/package.json`:** até isso muda a identidade nativa do app, e a atualização pela internet deixa de chegar ao APK
instalado.
