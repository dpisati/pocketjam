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

A biblioteca calcula posições para 12 tônicas e 22 tipos de acorde. O teste reconstrói os intervalos das quatro cordas e limita o alcance a quatro casas consecutivas. O grau de dificuldade é uma estimativa pelo número de cordas pressionadas, abertura e posição. Os desenhos indicam uma digitação sugerida. As nonas sem quinta e as omissões da folha CAGED são explicadas nos detalhes.

Os cinco quadradinhos CAGED seguem a referência fornecida pelo usuário. As demais sequências são exercícios harmônicos transpostos para cada tom, sem melodia ou duração. Referências didáticas incluem [Ilha, UFSC](https://periodicos.ufsc.br/index.php/ilha/article/download/2175-8034.2011v13n1-2p225/23942#page=21) e [Primeiros Acordes](https://primeirosacordes.com.br/cavaquinho-intermediario/aprenda-a-dar-um-upgrade-no-cavaquinho-apenas-usando-o-quadradinho-de-c).

O primeiro acesso usa inglês. Em Configurações, escolha português ou inglês. A escolha fica salva neste navegador.

## Perfil

Configurações reúne idioma, nível, tema e tolerância. O catálogo inteiro fica disponível em qualquer nível.

### Quadradinhos

Em **Acordes → Quadradinhos → Trilha**, use as setas para avançar pelas 92 etapas ou abra o seletor para ir direto a uma sequência. A indicação de página inclui a capa do PDF. As subidas longas foram divididas em blocos de até quatro posições. O navegador guarda a última etapa escolhida.

A aba Primeiros reúne sete exemplos com posições baixas, incluindo Sol e Ré. CAGED mantém as cinco digitações de referência fornecidas. Por tom oferece 16 fórmulas harmônicas distintas em cada um dos 12 tons, incluindo cadências menores, dominantes secundários e variações de cor. Os 192 resultados incluem transposições. As coleções didáticas podem apresentar a mesma harmonia com outras digitações.

Referências adicionais para os modelos de estudo e suas variações incluem [aula sobre o quadradinho de Sol](https://primeirosacordes.com.br/cavaquinho/cavaquinho-iniciante-60996/batida-de-pagode-no-cavaquinho), [cadências menores da Escola Toque Fácil](https://escolatoquefacilcavaco.coursify.me/courses/curso-basico-de-cavaquinho/sections/8786/contents/26280/preview) e [dominantes secundários](https://primeirosacordes.com.br/cavaquinho/dicas-de-cavaco/dominantes-secund%C3%A1rios-no-cavaquinho). A organização é didática e a dificuldade é estimada.

## Bases

A lista de dez links para o YouTube fica disponível offline. Para assistir, abra o vídeo com conexão. O andamento é o declarado pelo canal no título. O app não carrega mídia externa.


### Repertório

As duas coletâneas têm 40 e 30 cifras. Os módulos 3 e 5 acrescentam 12 versões digitalizadas, incluindo uma segunda versão de Papai Vadiou. O módulo 4 inclui um trecho harmônico. A busca aceita título ou artista. O filtro separa apostilas, artistas, favoritos e edições pessoais.

As páginas em `public/cifras` preservam a posição dos acordes. As coletâneas também oferecem texto extraído automaticamente, sujeito a diferenças de espaçamento. A referência original permanece disponível ao editar uma cópia. A versão instalada armazena as páginas consultadas para uso offline.
