# emersonmendes.github.io

[https://emersonmendes.github.io/](https://emersonmendes.github.io/)

No desktop o monitor é um modelo 3D (three.js), em cima de uma mesa de escritório, com um gabinete ao lado e um porta-retrato (`portrait.jpg`) depois dele, dentro de uma sala: piso de madeira, tapete, paredes escuras, uma estante com livros, plantas e um pinguim, um mapa-múndi emoldurado, iluminado por um spot (os países já visitados aparecem coloridos, os outros dourados), um violão na parede, uma planta no canto, embaixo da janela com persiana por onde entra o sol, e, na parede esquerda, uma mesinha com um toca-discos em cima e os discos embaixo (o último da fileira mostra a capa, `cover.jpg`). O toca-discos toca: ligue no botão e arraste o braço até o disco para ouvir o chiado do vinil e, em seguida, o começo da música (`record.mp3`); desligado com a agulha no disco, o som vai parando junto com o prato. Arraste para girar, arraste com o botão direito para mover a cena em qualquer direção e use o scroll para dar zoom no ponto onde está o ponteiro do mouse; o menu flutuante centraliza a vista frontal, volta à vista 3D ou mostra a sala inteira, e um duplo clique num item (teclado, gabinete, porta-retrato, estante, mapa-múndi, violão, planta, toca-discos) enquadra esse item (numa parede ou no piso, a sala). De fora da sala, as paredes ficam transparentes. Os botões do gabinete funcionam: o redondo liga/desliga o computador (desligado, o monitor mostra "SEM SINAL") e o pequeno ao lado dá reset. Na frente do monitor há um teclado de 101 teclas que também funciona: clicar numa tecla digita no terminal (Shift, Ctrl e Alt ficam presos até a próxima tecla; Caps Lock e Num Lock têm seus LEDs) e as teclas apertadas no teclado de verdade afundam no modelo. O toca-discos também funciona: o botão na frente liga e desliga, e o braço pode ser arrastado do descanso até o disco; com o aparelho ligado e a agulha sobre o disco, o disco gira (33⅓ rpm) até o braço voltar ao descanso ou o aparelho ser desligado. Dá para girar o disco com a mão, para um lado ou para o outro, como um DJ: arraste o disco e a música vai mais rápido, mais devagar ou ao contrário, conforme o ponteiro; solto, ele volta à velocidade normal (ou para, se o aparelho estiver desligado). O violão na parede também toca: clicar numa corda faz soar a nota dela (mi, lá, ré, sol, si, mi), e passar o ponteiro sobre as cordas com o botão apertado toca cada uma por onde ele passa; a corda tocada vibra até parar. O som é calculado na hora, sem arquivo de áudio. No celular (ou sem WebGL) aparece o monitor 2D em CSS.

## Rodando localmente

O site é estático (sem build), mas precisa ser servido por HTTP, pois o `emerson.txt` é carregado via requisição — abrir o `index.html` direto pelo navegador (`file://`) não funciona.

Na raiz do projeto, rode:

```sh
python3 -m http.server 8000
```

E acesse [http://localhost:8000](http://localhost:8000).

Para parar o servidor, use `Ctrl+C`.

## Desbloqueando um país no mapa

Os países visitados são a lista `WORLD.visited`, no começo do `monitor3d.js`. Para desbloquear mais um, acrescente o código dele (o `id` do país no `world.svg`, que é o código ISO de duas letras: `"jp"` para o Japão, `"it"` para a Itália; o Reino Unido é dividido em `gb-eng`, `gb-wls`, `gb-sct` e `gb-nir`).

## Testes

Os testes rodam o site de verdade num Chrome headless (precisa de `python3`, Chrome/Chromium e acesso à internet para os CDNs do jQuery e do three.js):

```sh
tests/run.sh          # todos os testes
tests/run.sh "Tab"    # só os testes cujo nome contém "Tab"
```

Também dá para ver no navegador: com o servidor local rodando, acesse [http://localhost:8000/tests/](http://localhost:8000/tests/).

Toda feature nova ou correção de bug deve vir acompanhada de testes em `tests/tests.js`.
