# Exército

Teto de 120 soldados. As vagas vêm do castelo, do quartel, das fazendas, de cartas e da liderança do herói.

| Tropa | Vida | Dano | Vagas | Pede |
| --- | --- | --- | --- | --- |
| Recruta | 70 | 9 | 1 | nada |
| Espadachim | 125 | 16 | 1 | quartel 1 |
| Lanceiro | 110 | 20 | 1 | quartel 1 |
| Arqueiro | 65 | 14 | 1 | quartel 1 |
| Cavaleiro | 260 | 27 | 2 | quartel 2 |
| Berserker | 170 | 36 | 2 | quartel 2 |
| Mago de Batalha | 80 | 32 | 2 | Torre Mágica |
| Curandeiro | 85 | 16 | 2 | Templo |
| Cavaleiro Montado | 300 | 38 | 3 | Estábulo |
| Guarda Real | 420 | 44 | 3 | castelo 5, quartel 3 |
| Catapulta | 240 | 95 | 4 | castelo 4, quartel 3 |
| Golem de Pedra | 1.100 | 70 | 5 | castelo 3 e melhoria permanente |

O exército acompanha a horda: o dano cresce com o expoente 0,55 da vida dos inimigos, e a vida, com 0,5 do dano deles (`BALANCE.army`).

## Patentes

Recruta, Soldado (3 waves), Veterano (8), Elite (15), Capitão (25 waves e 30 abates) e Lendário (45 e 120). Há um capitão a cada doze soldados, no máximo seis, e no máximo duas lendas. Capitão tem nome, um de oito traços e uma função: linha de frente, resgate ou guarda do herói.

## Feridos e memorial

Quem cai fica 24 s no chão. Chegar perto por 1,2 s levanta. Com hospital, quem sobra no fim da batalha é recolhido e volta em cerca de 50 s. Quem morre vai para o memorial e pode voltar para lutar na wave 100.

## Ordens

Seguir, defender, atacar, manter posição, recuar, proteger o herói e defender um ponto. Formações: linha, coluna, círculo, V, parede de escudos (25% menos dano, marcha lenta) e livre. Três esquadrões podem ter ordens próprias.

## Moral

Vai de 0 a 100 e volta sozinha para 60. Abates, chefes caídos, waves vencidas e boas decisões sobem; baixas descem, e a de um capitão pesa dez vezes mais. O monumento põe um piso. Regras em `VeteranSystem.ts`.

## Chefes

Tropas causam 60% do dano em chefes e 40% nas partes do corpo deles. Elas percebem os avisos no chão: 50% de chance, mais 3,5% por nível, até 90%.
