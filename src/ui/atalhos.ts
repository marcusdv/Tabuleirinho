// =====================================================================
// ATALHOS DE TECLADO de uma tecla só (a lista completa, com os de mouse, está em `docs/atalhos.md`; ao criar um atalho novo, acrescentar lá):
//   R  liga e desliga a régua (volta a Mover)
//   A  liga e desliga a ferramenta de ÁREA (a última forma escolhida; volta a Mover)
//   B  liga e desliga a BORRACHA dos desenhos (volta a Mover)
//   Q  abre e fecha a bolsa em tela cheia
// Não valem enquanto se digita num campo de texto, nem com Ctrl, Alt ou Cmd apertados (esses são do navegador e de outros atalhos).
// =====================================================================

export interface OpcoesAtalhos {
    /** R: liga a régua, ou volta a Mover se ela já estava ligada. */
    aoAlternarRegua(): void;
    /** A: liga a ferramenta de área, ou volta a Mover se ela já estava ligada. */
    aoAlternarArea(): void;
    /** B: liga a borracha dos desenhos, ou volta a Mover se ela já estava ligada (pedido do dono, 07/12/2026). */
    aoAlternarBorracha(): void;
    /** Q: abre a bolsa em tela cheia, ou a fecha se já estava aberta. */
    aoAlternarBolsa(): void;
    /** 1 a 9: rola o espaço do ACESSO RÁPIDO (06/12/2026); com Shift, rolagem de mestre. */
    aoNumero(numero: number, secreta: boolean): void;
}

export function criarAtalhos(opcoes: OpcoesAtalhos): void {
    document.addEventListener("keydown", (e) => {
        if (e.ctrlKey || e.altKey || e.metaKey || e.repeat || e.defaultPrevented) return;
        const alvo = e.target as HTMLElement | null;
        if (alvo?.closest("input, textarea, select, [contenteditable=true], [contenteditable='']")) return; // (digitando: a letra é do texto)
        // 1 a 9 (fila de cima ou teclado numérico): o ACESSO RÁPIDO. Pelo `code` (a tecla física): com Shift, o `key` vira "!", "@"... e o Shift aqui quer dizer "de mestre".
        const numero = /^(?:Digit|Numpad)([1-9])$/.exec(e.code)?.[1];
        if (numero) {
            e.preventDefault();
            opcoes.aoNumero(Number(numero), e.shiftKey);
            return;
        }
        const tecla = e.key.toLowerCase();
        if (tecla === "r") {
            e.preventDefault();
            opcoes.aoAlternarRegua();
        } else if (tecla === "a") {
            e.preventDefault();
            opcoes.aoAlternarArea();
        } else if (tecla === "b") {
            e.preventDefault();
            opcoes.aoAlternarBorracha();
        } else if (tecla === "q") {
            e.preventDefault();
            opcoes.aoAlternarBolsa();
        }
    });
}
