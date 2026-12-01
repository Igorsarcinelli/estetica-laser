// Monta os cards de unidades e o filtro por cidade.
// O filtro é feito no SERVIDOR: ao escolher uma cidade, pedimos
// GET /api/unidades?cidade=Serra e o back-end devolve só aquela unidade.

const lista = document.getElementById('lista-unidades');
const filtro = document.getElementById('filtro-cidade');
// Nível do título do card (h2, porque logo acima só existe o h1 da página)
const nivel = lista.dataset.nivel || 'h3';

function cardUnidade(u) {
  const local = u.cidade + ' - ' + u.uf;
  const mapa = 'https://maps.google.com/maps?q=' + encodeURIComponent('Estética e Laser ' + local) + '&output=embed';
  return `
    <li>
      <article class="card">
        <${nivel}>${escapar(local)}</${nivel}>
        <address>${escapar(u.endereco)}</address>
        <p><strong>Horário:</strong> ${escapar(u.horario)}</p>
        <iframe src="${mapa}" title="Mapa da unidade ${escapar(u.cidade)}" loading="lazy"></iframe>
        <div class="acoes">
          <a class="botao botao-whatsapp botao-pequeno" href="${linkWhatsApp(u.whatsapp, u.cidade)}" target="_blank" rel="noopener">WhatsApp da unidade</a>
        </div>
      </article>
    </li>`;
}

async function carregarUnidades(cidade) {
  lista.innerHTML = '<li class="carregando">Carregando unidades…</li>';
  try {
    const endereco = cidade ? '/api/unidades?cidade=' + encodeURIComponent(cidade) : '/api/unidades';
    const unidades = await buscarAPI(endereco);
    lista.innerHTML = unidades.map(cardUnidade).join('');
    return unidades;
  } catch (erro) {
    console.error(erro);
    lista.innerHTML = '<li>Não foi possível carregar as unidades. Tente novamente mais tarde.</li>';
    return [];
  }
}

// Primeira carga: todas as unidades. Com elas, preenchemos as opções do filtro.
carregarUnidades().then((unidades) => {
  unidades.forEach((u) => {
    const opcao = document.createElement('option');
    opcao.value = u.cidade;
    opcao.textContent = u.cidade + ' - ' + u.uf;
    filtro.appendChild(opcao);
  });
});

// Ao trocar a cidade, fazemos uma nova requisição ao servidor
filtro.addEventListener('change', () => carregarUnidades(filtro.value));
