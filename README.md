# code·it

Uma página conceitual em que só se usa o teclado. Você digita a partir do canto superior
esquerdo e o texto vira paisagem: cada palavra, número e símbolo faz crescer um organismo
(árvores, samambaias, flores, cogumelos, raízes, sóis, luas, auroras, chuvas, espirais,
mandalas, olhos, borboletas, cristais, campos de fluxo…) sobre um fundo psicodélico vivo
que se deforma em torno das próprias letras.

A arte é uma **função do texto**: a mesma entrada, na mesma tela, gera sempre a mesma imagem.
Cada semente é um hash do texto que vem antes dela, então toda a escrita anterior influencia
o que nasce depois. O prompt fica guardado no endereço da página (`#…`): recarregar ou
compartilhar o link faz a mesma arte crescer de novo.

## Como abrir

Não há dependências nem recursos externos. Basta abrir `index.html` no navegador
(funciona direto do disco, via `file://`) ou servir a pasta com qualquer servidor estático:

```sh
python3 -m http.server 8000   # e abra http://localhost:8000
```

## Interação

- **digitar**: tudo vai para o prompt; backspace desfaz (a imagem é reconstruída de forma determinística)
- **?** (canto inferior direito): ajuda curta com alguns exemplos
- **⛶**: tela cheia
- **ctrl/cmd + s**: salva a imagem em PNG
- **esc**: fecha a ajuda

## Vocabulário (inglês e português, com ou sem acento)

Palavras completas (seguidas de espaço, pontuação ou nova linha) criam organismos.
Um número entre parênteses ajusta o organismo: `tree(9)`, `flower(12)`, `mandala(8)`, `rain(30)`.

| palavras | o que nasce |
| --- | --- |
| `tree` `árvore` · `forest` `floresta` | árvores recursivas (floresta muda a paleta) |
| `fern` `samambaia` | samambaia fractal |
| `flower` `flor` `rose` · `garden` `jardim` | flores com pétalas aninhadas |
| `bloom` `seed` `semente` `girassol` | filotaxia (ângulo de ouro) |
| `vine` `cipó` `hera` | trepadeira que sai da palavra seguindo um campo de fluxo |
| `root` `raiz` `mycelium` `micélio` | raízes / micélio luminoso |
| `mushroom` `cogumelo` | cogumelos psicodélicos |
| `sun` `sol` · `moon` `lua` · `stars` `estrelas` · `cosmos` | céu |
| `aurora` `céu` · `rain` `chuva` · `storm` `raio` | clima |
| `wave` `onda` · `river` `rio` · `ocean` `mar` | água |
| `spiral` `espiral` `nautilus` · `mandala` · `eye` `olho` | geometria e visões |
| `crystal` `cristal` `gelo` `neve` · `butterfly` `borboleta` | cristais fractais, curva da borboleta |
| `fire` `fogo` · `flow` `vento` · `spiro` `órbita` | fluxo, chamas, espirógrafo |

Modificadores do campo de fundo: `mirror(n)` / `espelho` (caleidoscópio), `chaos` / `caos`,
`calm` / `calma`, `night` / `noite`, `day` / `dia`, `zoom(n)`, `slow` / `devagar`,
`fast` / `rápido`, `bands(n)` / `faixas`.
Paletas: `fire`, `ocean`, `forest`, `sunset`, `ice`, `gold`, `cosmos`, `earth`, `love`, `acid`, `neon`.
Código: `repeat(n)` / `repetir` / `loop` repete o último organismo; `clear` / `limpar` recomeça a tela.
Algumas palavras de programação também têm forma (`function`, `for`, `if`, `return`, `class`, `true`, `false`…).

Qualquer outra palavra também vira algo — o tipo e os parâmetros saem do hash dela.
Símbolos: `{ }` mandalas, `~` ondas, `*` `+` `!` `.` brilhos, `( )` ondulações, `#` cristais,
`@` `?` espirais, `/` chuva, `\` raios, `;` sementes, `< >` borboletas, `&` cipós, `|` raízes,
`$` cogumelos, `^` samambaias, `%` olhos. Números soltos viram espirógrafos.

## Estrutura

```
index.html            a página (canvas + textarea invisível que recebe o teclado)
css/style.css
js/core.js            hash, PRNG com semente, ruído simplex, paletas cosseno, utilitários de desenho
js/field.js           fundo em WebGL: ruído fbm com domain warping, caleidoscópio, halo das letras
js/growers-*.js       os organismos (geradores que desenham um pouco a cada quadro)
js/lexicon.js         texto → lista determinística de organismos + parâmetros do campo
js/editor.js          layout monoespaçado, cursor, esporos de cada tecla
js/main.js            loop, reconciliação/replay, ajuda, tela cheia, PNG, URL
```
