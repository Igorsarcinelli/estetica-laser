// Formulário de contato.
// 1. Preenche o <select> de unidades com GET /api/unidades
// 2. No envio, manda os dados com POST /api/contato (corpo em JSON)
// 3. Mostra a resposta do servidor: sucesso (201) ou lista de erros (400)

const form = document.getElementById('form-contato');
const selectUnidade = document.getElementById('unidade');
const retorno = document.getElementById('retorno');

async function carregarOpcoes() {
  try {
    const unidades = await buscarAPI('/api/unidades');
    unidades.forEach((u) => {
      const opcao = document.createElement('option');
      opcao.value = u.cidade;
      opcao.textContent = u.cidade + ' - ' + u.uf;
      selectUnidade.appendChild(opcao);
    });
  } catch (erro) {
    console.error(erro);
  }
}

// Máscara do telefone: aceita só números (no máximo 11: DDD + 9 dígitos)
// e formata enquanto a pessoa digita: (27) 99999-9999 ou (27) 3333-4444
form.telefone.addEventListener('input', () => {
  const d = form.telefone.value.replace(/\D/g, '').slice(0, 11);
  const meio = d.length === 11 ? 7 : 6; // celular tem 5 dígitos antes do hífen; fixo, 4
  form.telefone.value =
    d.length > meio ? `(${d.slice(0, 2)}) ${d.slice(2, meio)}-${d.slice(meio)}` :
    d.length > 2    ? `(${d.slice(0, 2)}) ${d.slice(2)}` :
    d.length        ? `(${d}` : '';
});

function mostrarRetorno(tipo, conteudoHTML) {
  retorno.className = 'retorno ' + tipo;
  retorno.innerHTML = conteudoHTML;
}

form.addEventListener('submit', async (evento) => {
  evento.preventDefault(); // impede o navegador de recarregar a página

  const dados = {
    nome: form.nome.value,
    telefone: form.telefone.value,
    unidade: form.unidade.value,
    mensagem: form.mensagem.value,
    consentimento: form.consentimento.checked
  };

  const botao = form.querySelector('button');
  botao.disabled = true;
  botao.textContent = 'Enviando…';

  try {
    const resposta = await fetch('/api/contato', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(dados)
    });
    const resultado = await resposta.json();

    if (resultado.ok) {
      mostrarRetorno('sucesso', escapar(resultado.mensagem));
      form.reset();
    } else {
      const itens = resultado.erros.map((e) => '<li>' + escapar(e) + '</li>').join('');
      mostrarRetorno('erro', '<ul>' + itens + '</ul>');
    }
  } catch (erro) {
    console.error(erro);
    mostrarRetorno('erro', 'Não foi possível enviar agora. Tente novamente ou fale pelo WhatsApp.');
  } finally {
    botao.disabled = false;
    botao.textContent = 'Enviar mensagem';
  }
});

carregarOpcoes();
