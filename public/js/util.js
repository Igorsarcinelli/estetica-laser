// Funções usadas por todas as páginas.

// Troca caracteres especiais por entidades HTML antes de colocar um texto
// dentro do innerHTML, para que ele nunca seja interpretado como código (XSS).
function escapar(texto) {
  return String(texto)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

// Faz uma requisição GET para a nossa API e devolve o JSON já convertido.
async function buscarAPI(endereco) {
  const resposta = await fetch(endereco);
  if (!resposta.ok) {
    throw new Error('Erro ' + resposta.status + ' ao buscar ' + endereco);
  }
  return resposta.json();
}

// Monta o link do WhatsApp com uma mensagem já preenchida.
function linkWhatsApp(numero, cidade) {
  const texto = 'Olá! Vim pelo site e gostaria de agendar uma avaliação na unidade ' + cidade + '.';
  return 'https://wa.me/' + numero + '?text=' + encodeURIComponent(texto);
}
