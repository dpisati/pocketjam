# PocketJam

Afinador de cavaquinho e violão com metrônomo em Next.js, Tailwind CSS e shadcn/ui. A análise de áudio usa Web Audio e YIN no aparelho. As frequências de referência ficam em `lib/tuning.mjs`.

## Desenvolvimento

Use Node 22 ou superior e execute `npm ci` e `npm run dev`. Abra http://localhost:3000 para a apresentação e http://localhost:3000/app para o app. Para usar o microfone em outro aparelho, sirva por HTTPS.

## Verificação

- `npm test` valida o detector com sinais sintéticos.
- Para validar o PWA, execute `npm run build` e `npm start -- -p 3100`. Abra http://localhost:3100 com rede antes de testar offline. Atualize a versão do cache em public/sw.js ao publicar mudanças.
- Com Google Chrome instalado, execute `npx playwright install webkit` e `URL=http://localhost:3100 npm run test:browser` em outro terminal. O teste usa áudio simulado.

O afinador começa a ouvir quando a página fica visível e encerra a captura ao sair ou abrir o metrônomo. Não grava áudio. O gráfico mantém 3,2 segundos de desvios em memória.

O metrônomo agenda os cliques no relógio do Web Audio. Arraste a roda ou toque no BPM para digitar. Toque nas batidas para ativar ou silenciar cada tempo. Ajuste os acentos no editor de ritmo. Preferências, favoritos e os últimos 100 estudos ficam no armazenamento local do navegador.

## Acordes

A biblioteca calcula posições para 12 tônicas e 20 tipos de acorde. O teste reconstrói os intervalos das quatro cordas e limita o alcance a quatro casas consecutivas. O grau de dificuldade é uma estimativa pelo número de cordas pressionadas, abertura e posição. Os desenhos indicam uma digitação sugerida. As nonas sem quinta e as omissões da folha CAGED são explicadas nos detalhes.

Os cinco quadradinhos CAGED seguem a referência fornecida pelo usuário. As demais sequências são exercícios harmônicos transpostos para cada tom, sem melodia ou duração. Referências didáticas incluem [Ilha, UFSC](https://periodicos.ufsc.br/index.php/ilha/article/download/2175-8034.2011v13n1-2p225/23942#page=21) e [Primeiros Acordes](https://primeirosacordes.com.br/cavaquinho-intermediario/aprenda-a-dar-um-upgrade-no-cavaquinho-apenas-usando-o-quadradinho-de-c).

Em Configurações, escolha português ou inglês. A escolha fica salva neste navegador.

## Perfil e repertório

Configurações reúne idioma, nível, tema e tolerância. O catálogo inteiro fica disponível em qualquer nível. A seleção do modo de leitura e a tolerância escolhida manualmente prevalecem sobre o perfil.

O repertório traz somente metadados. Foram consultadas as listas Top Songs da Apple Music de [Zeca Pagodinho](https://music.apple.com/us/artist/zeca-pagodinho/2722877), [Martinho da Vila](https://music.apple.com/us/artist/martinho-da-vila/3735794), [Seu Jorge](https://music.apple.com/us/artist/seu-jorge/25510927), [Mart’nália](https://music.apple.com/us/artist/martn%C3%A1lia/206028985), [Fundo de Quintal](https://music.apple.com/us/artist/fundo-de-quintal/253079488) e [Cartola](https://music.apple.com/us/artist/cartola/26496483).

Cole cifras entre colchetes ou em linhas acima dos versos. As cifras ficam no armazenamento do navegador, separadas por origem. Remover os dados do site também remove as cifras e preferências. O modo simplificado é uma visualização do texto salvo.

### Quadradinhos

A aba Primeiros reúne sete exemplos com posições baixas, incluindo Sol e Ré. CAGED mantém as cinco digitações de referência fornecidas. Por tom oferece 16 fórmulas harmônicas distintas em cada um dos 12 tons, incluindo cadências menores, dominantes secundários e variações de cor. Os 192 resultados incluem transposições. As coleções didáticas podem apresentar a mesma harmonia com outras digitações.

Referências adicionais para os modelos de estudo e suas variações incluem [aula sobre o quadradinho de Sol](https://primeirosacordes.com.br/cavaquinho/cavaquinho-iniciante-60996/batida-de-pagode-no-cavaquinho), [cadências menores da Escola Toque Fácil](https://escolatoquefacilcavaco.coursify.me/courses/curso-basico-de-cavaquinho/sections/8786/contents/26280/preview) e [dominantes secundários](https://primeirosacordes.com.br/cavaquinho/dicas-de-cavaco/dominantes-secund%C3%A1rios-no-cavaquinho). A organização é didática e a dificuldade é estimada.

## Bases

O arranjo original é sequenciado em 2/4 no Web Audio. O banco local `public/hits.wav` contém 42 posições de meio segundo com golpes avulsos, alguns reutilizados em intensidades diferentes. Edição em mono a 44,1 kHz, recorte, filtragem, normalização e fades. A execução alterna tomadas, dinâmica, microtempo e afinação. Sem o banco, o motor mantém a síntese procedural. Para renderizar oito compassos a 90 BPM com o mesmo motor, use Node 24, Chrome e `node tests/render.mjs previa.wav`.

As gravações usadas foram disponibilizadas sob [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/).

- MeanRaccoon no Freesound — [pandeiro A](https://freesound.org/people/MeanRaccoon/sounds/844751/) e [tamborim A1](https://freesound.org/people/MeanRaccoon/sounds/844752/), seis ataques de cada coleção.
- [Versilian Community Sample Library](https://github.com/sgossner/VCSL) da Versilian Studios — Triangle1 (HitM v1 e Hit v2), LShaker (Shake1D e Shake1U) para ganzá, Guiro (Fast e Med) para reco-reco, BDrumNew (v3 e v5) e Conga (HitFM e HitN v2) com ressonância sintetizada para surdo e tantã, respectivamente.

A aba YouTube traz links externos e metadados públicos conferidos no oEmbed. Os BPMs são os declarados nos títulos. O player oficial usa youtube-nocookie por padrão, permite optar pelo player padrão com sessão quando disponível e só é carregado sob comando para um link que o usuário declara estar autorizado a incorporar. Requer internet. O app armazena apenas nome e identificador no aparelho e não armazena vídeos nem áudio externo.
