// GERA O ÍCONE DO SITE (06/12/2026; pedido do dono: a imagem dele é o ícone da aba e dos favoritos).
// O ORIGINAL mora aqui ao lado: `scripts/icone-original.png` (o dono o pôs na raiz como `icone.png`; foi movido para cá para não poluir a raiz).
// Rodar: npm run icone   (de novo sempre que trocar o scripts/icone-original.png)
//
// O original é uma pixel art pequena e NÃO quadrada (a 1ª tinha 13×21; a de agora, 26×42). Os navegadores desenham o ícone num QUADRADO e o ampliam para as telas de alta resolução e para o
// ícone de favoritos do celular. Por isso este script:
//   1) põe a imagem no meio de um quadrado TRANSPARENTE (o lado maior dela), para ela não ser esticada;
//   2) amplia por um número INTEIRO de vezes, copiando cada pixel em um bloco (sem suavizar), para a pixel art continuar nítida;
//   3) grava em `public/icone.png` (a pasta que o Vite entrega como está; o index.html aponta para lá).
import { PNG } from "pngjs";
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), "..");
const LADO_MINIMO = 160; // (o ícone final tem pelo menos isto de lado: serve à aba, aos favoritos e à tela inicial do celular)

const original = PNG.sync.read(readFileSync(join(RAIZ, "scripts", "icone-original.png")));
const lado = Math.max(original.width, original.height);
const vezes = Math.max(1, Math.ceil(LADO_MINIMO / lado));
const final = new PNG({ width: lado * vezes, height: lado * vezes }); // (começa todo transparente)
const deslocX = Math.floor((lado - original.width) / 2);
const deslocY = Math.floor((lado - original.height) / 2);

for (let y = 0; y < original.height; y++) {
    for (let x = 0; x < original.width; x++) {
        const de = (y * original.width + x) * 4;
        const pixel = original.data.subarray(de, de + 4);
        // Cada pixel do original vira um bloco de vezes × vezes no final.
        for (let dy = 0; dy < vezes; dy++) {
            for (let dx = 0; dx < vezes; dx++) {
                const para = (((deslocY + y) * vezes + dy) * final.width + (deslocX + x) * vezes + dx) * 4;
                final.data.set(pixel, para);
            }
        }
    }
}

writeFileSync(join(RAIZ, "public", "icone.png"), PNG.sync.write(final));
console.log(`public/icone.png: ${final.width}×${final.height} (o original de ${original.width}×${original.height}, num quadrado de ${lado}, ampliado ${vezes} vezes)`);
