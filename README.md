# code·it

Uma página conceitual em que só se usa o teclado. Você digita a partir do canto superior
esquerdo e o texto vira um desenho que cresce como uma planta: o primeiro elemento brota de
uma raiz no chão, cada palavra nasce do elemento anterior e cada nova linha de texto abre um
novo galho. Tudo fica ligado numa única cadeia.

O estilo é leve e gráfico: papel claro, contorno preto forte, uma ou duas cores chapadas por
desenho (vermelho, amarelo, azul, verde, rosa, violeta, laranja…), formas minimalistas. A
ligação entre os elementos também conta algo: haste com folhas para plantas, linha ondulada
para água, tracejado para o que voa, pontilhado para o céu, zigue-zague para fogo e raio.

O desenho é uma **função do texto**: o mesmo texto, na mesma tela, gera sempre o mesmo
desenho. Cada semente é um hash do texto que vem antes dela, e o posicionamento de cada
elemento depende só dos anteriores, então digitar nunca move o que já foi desenhado. O texto
fica no endereço da página (`#…`): recarregar ou compartilhar o link faz o mesmo desenho
crescer de novo.

## Como abrir

Não há dependências nem recursos externos. Basta abrir `index.html` no navegador
(funciona direto do disco) ou servir a pasta com qualquer servidor estático:

```sh
python3 -m http.server 8000   # e abra http://localhost:8000
```

## Interação

- **digitar**: cada palavra completa (seguida de espaço, pontuação ou nova linha) planta um elemento
- **nova linha**: abre um galho a partir de um elemento já desenhado
- **backspace**: desfaz; o desenho é reconstruído de forma determinística
- **?** (canto inferior direito): ajuda curta com alguns exemplos · **⛶**: tela cheia
- **ctrl/cmd + s**: salva a imagem em PNG · **esc**: fecha a ajuda

Cada palavra ganha um sublinhado na cor do desenho que criou; palavras do vocabulário
aparecem na própria cor.

## Vocabulário (português e inglês, com ou sem acento)

Um número entre parênteses ajusta o desenho: `flor(8)` (pétalas), `sol(12)` (raios),
`estrela(6)` (pontas), `mandala(10)`, `cristal(8)`, `chuva(5)` (gotas), `árvore(4)` (frutos).

| palavras | desenho |
| --- | --- |
| `árvore` `floresta` · `flor` `rosa` · `folha` `grama` · `samambaia` · `cacto` | plantas |
| `girassol` `semente` · `cogumelo` · `raiz` `terra` · `cipó` `hera` | mais plantas (cipó faz uma haste longa e folhosa) |
| `sol` `dia` · `lua` `noite` · `estrela` · `planeta` `cosmos` | céu |
| `nuvem` `céu` · `chuva` · `raio` `trovão` · `vento` `brisa` | clima |
| `onda` `rio` `mar` `água` · `gota` · `peixe` | água |
| `pássaro` · `borboleta` · `montanha` `morro` · `fogo` `chama` | bichos e paisagem |
| `olho` · `espiral` `caracol` · `mandala` · `cristal` `gelo` `neve` · `coração` `amor` | símbolos |

Qualquer outra palavra vira uma forma geométrica (círculo, anel, triângulo, quadrado,
meia-lua, arco, cápsula…) escolhida pelo hash da própria palavra. Números soltos viram
contas (`7` → sete contas). Pontuação deixa pequenos acentos na cadeia: `.` ponto,
`*` estrela, `!` gota, `?` espiral, `~` onda.
Comandos: `repetir(n)` / `repeat` / `loop` repete o último elemento; `limpar` / `clear`
recomeça. Algumas palavras de programação também têm forma (`function`, `for`, `if`,
`return`, `class`, `true`, `false`…).

## Estrutura

```
index.html            a página (canvas + textarea invisível que recebe o teclado)
css/style.css
js/core.js            hash, PRNG com semente, ruído, paleta, ajudantes de desenho com contorno
js/lexicon.js         texto → sequência determinística de nós (tipo, cores, linha, argumento)
js/composer.js        posiciona os nós como uma cadeia/árvore: busca espaço livre, evita o texto
js/motifs-nature.js   desenhos figurativos (flor, árvore, sol, lua, peixe, pássaro…)
js/motifs-shapes.js   símbolos, formas geométricas e as ligações da cadeia
js/editor.js          layout monoespaçado, cursor, cores e sublinhados das palavras
js/main.js            loop, reconciliação/replay com checkpoints, ajuda, tela cheia, PNG, URL
```
