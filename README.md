# Davi e os Caranguejos — Recicle, junte pontos e salve a sereia! 🦀🍦

Jogo educativo de aventura no navegador. Davi limpa a praia recolhendo resíduos,
troca pontos por moedas, compra picolés mágicos com o vendedor, enfrenta
caranguejos (e o Polvo Octopus Tobias!) e salva a sereia.

> Cuidar do meio ambiente é uma aventura de herói!

- **Reciclagem:** garrafa plástica +10 pts, tampinha +15, canudo +20.
  A cada 100 pontos, você ganha 10 moedas.
- **5 picolés mágicos:** verde (super velocidade), azul (congelamento),
  laranja (super ataque), roxo (escudo) e vermelho (explosão).
- **Progresso salvo** no navegador (fases desbloqueadas, moedas, mochila,
  medalhas e recorde), com desbloqueio progressivo das fases.
- **Controles de toque** no celular/tablet, adaptados a cada fase.

## Como rodar

Pré-requisito: [Bun](https://bun.sh) (ou Node.js com npm).

```bash
bun install     # instala as dependências
bun run dev     # desenvolvimento em http://localhost:3000
bun run build   # build de produção em dist/
bun run preview # serve o build de produção
bun run lint    # checagem de tipos (tsc --noEmit)
```

Stack: React 19 + TypeScript + Vite, Phaser (fases 2D) e Three.js
(corrida 3D de jetski, carregada sob demanda só na Fase 7).

Trilhas da Fase 1 ("Praia do Davi") e das fases de ação/jetski
("Corrida nas Ondas"): composições originais sintetizadas para este jogo,
sem samples nem melodias de terceiros, embutidas como dados em
`src/assets/audio/` e carregadas só quando a fase pede a música.

## Controles

| Tecla | Ação |
| --- | --- |
| Setas ou A/D | Mover o Davi |
| Espaço, W ou ↑ | Pular (pulo duplo após o upgrade) / nadar para cima |
| X | Ataque de picolé |
| C | Super Ioiô (chefões) |
| E | Falar com o vendedor / interagir / abrir a prisão da sereia |
| 1–5 | Usar picolé mágico da mochila |
| I | Mochila |
| ESC | Pausar |
| Shift (Fase 7) | Nitro do jetski |

No celular ou tablet, use os botões de toque na parte inferior da tela
(andar, pular, atacar, falar, pausa — e variantes por fase, como
subir/descer nadando e NITRO/freio no jetski).

## As 9 fases

1. **Praia da Reciclagem** — recolha resíduos, fale com o vendedor e pegue a roupa de mergulho.
2. **Recife dos Caranguejos** — nade pelo recife, pegue o Scooter Aquático e recicle.
3. **Caverna Misteriosa** — plataformas móveis, cristais, armadilhas e passagem secreta.
4. **Covil do Polvo Octopus** — derrote o Octopus Tobias com o Super Ioiô e entre no portal.
5. **Fundo do Mar** — mergulhe, enfrente os peixes bravos e liberte a sereia.
6. **Ilha dos Coqueiros** — desvie dos cocos dos macacos e conquiste o jetski.
7. **Corrida de Jetski** — corrida 3D com nitro, rampas, boias, rivais e recicláveis.
8. **Ilha do Farol (RPG)** — explore, suba de nível, abra baús e vença o Rei Caranguejo.
9. **Voo de Asa Delta** — correntes de vento, minas, reciclagem nas alturas e pouso final.
