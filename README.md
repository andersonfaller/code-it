# code·it

Um caderno de JavaScript para exercitar matemática, só com o teclado. Você digita a partir do
canto superior esquerdo e cada instrução mostra o resultado enquanto você escreve: números à
direita da linha, matrizes e gráficos logo abaixo, abrindo com uma animação suave. A página é
só o código: um "terminal" de fundo claro, com tema escuro e solarized (claro e escuro),
destaque de sintaxe e efeitos discretos a cada tecla.

```js
let v = [3, 4]
norm(v)                    // = 5
let A = [[2, 1], [1, 3]]
det(A)                     // = 5
inv(A)                     // matriz abaixo da linha
solve(A, [3, 5])           // = [0.8, 1.4]
plot(x => sin(x) / x, -15, 15)
```

## Como abrir

Não há dependências nem recursos externos. Basta abrir `index.html` no navegador (funciona
direto do disco) ou servir a pasta com qualquer servidor estático:

```sh
python3 -m http.server 8000   # e abra http://localhost:8000
```

## Como funciona

- O código roda **ao vivo**, um instante depois de você parar de digitar, num Web Worker
  (a página nunca trava). Laços infinitos são interrompidos depois de 1,5 s;
  **ctrl+enter** executa na hora e dá até 10 s.
- Cada instrução de nível superior tem o seu resultado. Uma quebra de linha termina a instrução,
  a não ser que o código claramente continue (operador no fim da linha, linha seguinte começando
  com `.`, `)`, `else`…, ou mais recuada).
- Erros aparecem na linha em que aconteceram, em português. Enquanto você ainda está digitando
  aquela linha, o erro espera e o último resultado bom fica esmaecido, sem piscar.
- Redeclarar (`let x = 1` e depois `let x = 2`) vira atribuição, como numa calculadora.
- Números aleatórios (`rand`, `randn`, `randint`) usam semente fixa: o mesmo código dá os
  mesmos números (`seed(n)` muda a sequência).
- O código fica no endereço da página (`#…`) e no navegador: recarregar ou compartilhar o link
  abre o mesmo caderno.

## Teclado

| tecla | ação |
| --- | --- |
| enter | nova linha com o mesmo recuo (mais um nível depois de `{ [ (`) |
| tab / shift+tab | recua / desfaz o recuo |
| ctrl+/ | comenta / descomenta as linhas |
| ctrl+enter | executa agora, com mais tempo |
| alt+t | troca o tema (claro, escuro, solarized claro, solarized escuro) |
| ctrl+s | baixa o código como `.js` |
| esc | fecha a ajuda |

Parênteses, colchetes, chaves e aspas fecham sozinhos. O mouse é opcional: clique para posicionar
o cursor, arraste para selecionar, role para navegar.

## Biblioteca

Vetores são listas `[1, 2, 3]`; matrizes são listas de linhas `[[1, 2], [3, 4]]`. Como
JavaScript não soma listas com `+`, use `add(a, b)`; a página avisa quando isso acontece.

| área | funções |
| --- | --- |
| constantes | `pi` `π` `e` `tau` `phi` `inf` |
| números (valem para listas também) | `sqrt` `cbrt` `exp` `log(x, base?)` `ln` `log10` `log2` `sin` `cos` `tan` `asin` `acos` `atan` `atan2` `sinh` `cosh` `tanh` `sec` `csc` `cot` `abs` `round(x, casas?)` `floor` `ceil` `sign` `pow` `mod` `clamp` `deg` `rad` `min` `max` `hypot` |
| inteiros | `fact` `gamma` `binom` `nPr` `gcd` `lcm` `isPrime` `primes(n)` `factor(n)` `frac(x)` |
| listas | `range(a, b, passo?)` (inclui `b`; `range(n)` = 0…n−1) `linspace(a, b, n)` `len` `size` `sort` `unique` `cumsum` `diff` `flatten` `sum` `prod` (também `sum(k => 1/k**2, 1, 100)`) |
| estatística | `mean` `median` `mode` `variance` `std` `corr` |
| vetores | `vec` `add` `sub` `emul` `div` `dot` `cross` `norm` `unit` `angle` `proj` `dist` |
| matrizes | `zeros` `ones` `eye` `diag` `transpose`/`T` `reshape` `row` `col` `trace` `mul` `mpow` `outer` `det` `inv` `solve(A, b)` `rank` `rref` `lu` `qr` `eig` `eigvals` |
| polinômios | `polyval(c, x)` `roots(c)` `polyfit(xs, ys, grau)` (coeficientes do maior grau para o menor) |
| cálculo | `deriv(f, x)` (ou `deriv(f)` → função) `integrate(f, a, b)` (aceita `inf`) `root(f, a, b)` / `root(f, x0)` `ode((t, y) => …, y0, t0, t1)` |
| aleatório | `rand` `randn` `randint(a, b, n?)` `shuffle` `seed` |
| gráficos | `plot(f, a, b)` `plot(f, g, a, b)` `plot(xs, ys)` `scatter` `bar` `hist` `vectors` `parametric(fx, fy, t0, t1)` `polar(r)` |
| saída | `print(...)` / `console.log(...)` |

Os gráficos são encadeáveis: `plot(sin, -pi, pi).plot(cos).scatter(xs, ys).title('trig')`,
e aceitam opções: `plot(f, 0, 10, {title: 'f', xlabel: 't', equal: true, color: 'red'})`.

## Estrutura

```
index.html          a página (canvas + textarea invisível que recebe o teclado)
css/style.css       botões e ajuda, com as cores do tema
js/core.js          temas e utilidades
js/syntax.js        tokenizador de JavaScript (cores) e divisão em instruções
js/rt-math.js       runtime: números, listas, estatística, vetores, aleatório
js/rt-linalg.js     runtime: matrizes, álgebra linear, polinômios, cálculo numérico
js/rt-plot.js       runtime: gráficos
js/rt-exec.js       runtime: execução instrumentada, formatação, mensagens em português
js/runner.js        Web Worker (montado a partir das partes do runtime), tempo limite
js/output.js        desenho dos resultados: valores, matrizes, gráficos
js/editor.js        layout, cores, cursor, seleção, animações, blocos de saída
js/main.js          teclado, execução ao vivo, temas, ajuda, tela cheia, endereço
```
