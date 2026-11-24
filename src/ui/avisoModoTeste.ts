// =====================================================================
// AVISO DO MODO DE TESTE (HTML): no modo LOCAL (sem servidor, ex.: o site publicado no Vercel) aparece uma faixa no alto da tela dizendo que aquela é uma mesa
// de DEMONSTRAÇÃO (nada fica salvo, só a pessoa vê) e que, para jogar de verdade, é preciso criar o próprio servidor. O ✕ esconde (até recarregar a página).
// A marcação fica no index.html (`#aviso-modo-teste`) e o visual em src/css/modoTeste.css.
// =====================================================================

/** Mostra o aviso (quem chama decide quando: só no modo local, e não nos testes automáticos). */
export function mostrarAvisoModoTeste(): void {
    const aviso = document.getElementById("aviso-modo-teste");
    const fechar = document.getElementById("aviso-modo-teste-fechar");
    if (!aviso || !fechar) return;
    aviso.hidden = false;
    fechar.addEventListener("click", () => (aviso.hidden = true), { once: true });
}
