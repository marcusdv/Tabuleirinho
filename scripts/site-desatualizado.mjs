// =====================================================================
// O SITE PRONTO (dist/) ESTÁ DESATUALIZADO? (08/12/2026; usado pelo iniciar_linux.sh e pelo iniciar_windows.bat)
//
// Quem baixou o CÓDIGO e mexe nele (o dono do projeto) pode ligar o servidor com um site velho: o servidor entrega a pasta dist/, que só muda com
// `npm run build`. Este script compara as datas: se algum arquivo do código do SITE (index.html, src/, public/) é mais novo que o dist/index.html,
// o site precisa ser gerado de novo.
//
// Resposta pelo CÓDIGO DE SAÍDA (para o .sh e o .bat lerem sem depender de texto):
//   0 = está em dia, ou não se aplica (o pacote pronto, sem src/: não há como gerar, e o iniciador segue com o dist que veio);
//   2 = precisa gerar (o dist/ não existe ou é mais velho que o código) E dá para gerar (há src/ e as ferramentas de desenvolvimento, node_modules/.bin/vite).
// O código do SERVIDOR (servidor/) não entra na conta: o Node o roda direto, sem compilar.
// =====================================================================

import { existsSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";

const raiz = join(import.meta.dirname, "..");
const caminho = (...partes) => join(raiz, ...partes);

// Sem o código-fonte ou sem as ferramentas de desenvolvimento: não há o que gerar (o iniciador confere o dist sozinho).
const temVite = existsSync(caminho("node_modules", ".bin", "vite")) || existsSync(caminho("node_modules", ".bin", "vite.cmd"));
if (!existsSync(caminho("src")) || !temVite) process.exit(0);

const site = caminho("dist", "index.html");
if (!existsSync(site)) process.exit(2);
const dataDoSite = statSync(site).mtimeMs;

/** Algum arquivo desta pasta (ou das de dentro) é mais novo que o site? Para no primeiro que achar. */
function temMaisNovo(pasta) {
    if (!existsSync(pasta)) return false;
    for (const item of readdirSync(pasta, { withFileTypes: true })) {
        const completo = join(pasta, item.name);
        if (item.isDirectory()) {
            if (temMaisNovo(completo)) return true;
        } else if (statSync(completo).mtimeMs > dataDoSite) return true;
    }
    return false;
}

const desatualizado = statSync(caminho("index.html")).mtimeMs > dataDoSite || temMaisNovo(caminho("src")) || temMaisNovo(caminho("public"));
process.exit(desatualizado ? 2 : 0);
