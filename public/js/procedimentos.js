// Monta os cards de procedimentos (página inicial e página de procedimentos).
// Fluxo: o navegador pede GET /api/procedimentos → o servidor lê data/procedimentos.json
// e responde em JSON → este código transforma cada item em um <li> com um <article>.

const lista = document.getElementById('lista-procedimentos');
// Nível do título do card: h3 na home (abaixo do h2 "Procedimentos"), h2 na página de lista
const nivel = lista.dataset.nivel || 'h3';

async function carregarProcedimentos() {
  try {
    let procedimentos = await buscarAPI('/api/procedimentos');

    // Na página inicial, o <ul> tem data-limite="3": mostramos só os 3 primeiros
    const limite = lista.dataset.limite;
    if (limite) {
      procedimentos = procedimentos.slice(0, Number(limite));
    }

    lista.innerHTML = procedimentos.map((p) => `
      <li>
        <article class="card">
          <${nivel}>${escapar(p.nome)}</${nivel}>
          <p>${escapar(p.resumo)}</p>
          <div class="acoes">
            <a class="botao botao-pequeno" href="/procedimentos/${encodeURIComponent(p.slug)}">Saiba mais</a>
          </div>
        </article>
      </li>`).join('');
  } catch (erro) {
    console.error(erro);
    lista.innerHTML = '<li>Não foi possível carregar os procedimentos. Tente novamente mais tarde.</li>';
  }
}

carregarProcedimentos();
