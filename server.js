// =============================================================
// BACK-END — Estética & Laser (Checkpoint 2)
// Servidor Node.js + Express. Ele tem quatro funções:
//   1. Entregar os arquivos do front-end (CSS, JS) da pasta /public
//   2. Oferecer uma API em JSON (/api/...) que o front-end consome com fetch
//   3. Gerar páginas HTML no próprio servidor (/procedimentos/:slug e /admin)
//   4. Gerar os metadados (title, description, Open Graph) e os dados
//      estruturados (JSON-LD/schema.org) de cada página A PARTIR DO BANCO
// Os dados ficam no SQLite (ver db.js). Toda consulta usa parâmetros (?).
// =============================================================

const express = require('express');
const crypto = require('crypto');
const fs = require('fs/promises');
const path = require('path');
const { db, inserirProcedimento } = require('./db');

const app = express();
const PORT = process.env.PORT || 3000;
const SITE = 'Estética & Laser';

app.set('trust proxy', 1); // publicado atrás de proxy HTTPS (Render): req.protocol passa a ser "https"
app.use(express.json());                         // corpo em JSON (formulário de contato via fetch)
app.use(express.urlencoded({ extended: false })); // corpo de <form method="post"> (painel /admin)

// -------------------------------------------------------------
// SEGURANÇA (Checkpoint Final)
// 1. Nenhum POST vindo de OUTRO site é aceito (proteção contra CSRF):
//    o navegador informa a origem no cabeçalho Sec-Fetch-Site.
// 2. O painel /admin exige usuário e senha (autenticação HTTP Basic,
//    nativa do navegador). A senha vem da variável de ambiente ADMIN_SENHA;
//    se ela não existir, o servidor sorteia uma e mostra no terminal.
// -------------------------------------------------------------
app.use((req, res, next) => {
  if (req.method === 'POST' && req.get('sec-fetch-site') === 'cross-site') {
    return res.status(403).json({ ok: false, erros: ['Requisição de outro site recusada.'] });
  }
  next();
});

const SENHA_ADMIN = process.env.ADMIN_SENHA || crypto.randomBytes(9).toString('base64url');
// compara os hashes (mesmo tamanho) com timingSafeEqual: o tempo de resposta não revela a senha
const hash = (texto) => crypto.createHash('sha256').update(texto).digest();

function exigirLogin(req, res, next) {
  const [tipo, credencial = ''] = (req.get('authorization') || '').split(' ');
  const recebido = tipo === 'Basic' ? Buffer.from(credencial, 'base64').toString('utf-8') : '';
  if (crypto.timingSafeEqual(hash(recebido), hash(`admin:${SENHA_ADMIN}`))) return next();
  res.set('WWW-Authenticate', 'Basic realm="Painel da clinica", charset="UTF-8"')
    .status(401).send('Acesso restrito à equipe da clínica.');
}
app.use('/admin', exigirLogin); // vale para GET /admin e para todos os POST /admin/...

// -------------------------------------------------------------
// CONSULTAS AO BANCO
// Todas são "preparadas": o SQL tem "?" e os valores vão separados.
// O valor digitado pelo usuário nunca vira parte do comando SQL,
// por isso não existe SQL injection.
// -------------------------------------------------------------
const sql = {
  procedimentos:  db.prepare('SELECT slug, nome, resumo FROM procedimentos ORDER BY id'),
  procedimento:   db.prepare('SELECT * FROM procedimentos WHERE slug = ?'),
  indicacoes:     db.prepare('SELECT texto FROM indicacoes WHERE procedimento_id = ? ORDER BY id'),
  unidades:       db.prepare('SELECT * FROM unidades ORDER BY id'),
  unidadesCidade: db.prepare('SELECT * FROM unidades WHERE cidade = ?'),
  unidadeId:      db.prepare('SELECT id FROM unidades WHERE cidade = ?'),
  novoContato:    db.prepare(`INSERT INTO contatos (nome, telefone, unidade_id, mensagem, consentimento_lgpd)
                              VALUES (?, ?, ?, ?, 1)`),
  contatos:       db.prepare(`SELECT c.id, c.nome, c.telefone, c.mensagem, c.recebido_em, u.cidade
                              FROM contatos c JOIN unidades u ON u.id = c.unidade_id
                              ORDER BY c.id DESC`),
  excluirContato: db.prepare('DELETE FROM contatos WHERE id = ?'),
};

// -------------------------------------------------------------
// Funções auxiliares
// -------------------------------------------------------------

// Troca caracteres especiais por entidades HTML (proteção contra XSS)
function escapar(texto) {
  return String(texto ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

// Transforma "Depilação a Laser" em "depilacao-a-laser" (usado na URL)
function criarSlug(texto) {
  return texto.normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
}

// Endereço do site (http://localhost:3000 no protótipo, o domínio real em produção)
const base = (req) => `${req.protocol}://${req.get('host')}`;

// -------------------------------------------------------------
// CONTEÚDO SEMÂNTICO: metadados + JSON-LD
// Cada página chama seo() com os dados que vieram do banco.
// Nada aqui é escrito à mão página por página.
// -------------------------------------------------------------
function seo(req, { titulo, descricao, caminho, tipo = 'website', ld = [], noindex = false }) {
  const url = base(req) + caminho;
  const tituloCompleto = titulo === SITE ? SITE : `${titulo} | ${SITE}`;
  // JSON dentro de <script>: troca "<" por \u003c para que nenhum texto do banco consiga fechar a tag
  const jsonld = (obj) => `<script type="application/ld+json">${JSON.stringify(obj, null, 2).replace(/</g, '\\u003c')}</script>`;
  return `
  <title>${escapar(tituloCompleto)}</title>
  <meta name="description" content="${escapar(descricao)}">
  ${noindex ? '<meta name="robots" content="noindex">' : `<link rel="canonical" href="${escapar(url)}">`}
  <meta property="og:type" content="${tipo}">
  <meta property="og:site_name" content="${escapar(SITE)}">
  <meta property="og:locale" content="pt_BR">
  <meta property="og:title" content="${escapar(tituloCompleto)}">
  <meta property="og:description" content="${escapar(descricao)}">
  <meta property="og:url" content="${escapar(url)}">
  <meta property="og:image" content="${base(req)}/og.png">
  <meta property="og:image:alt" content="Estética &amp; Laser — clínica de estética">
  <meta name="twitter:card" content="summary_large_image">
  ${ld.map(jsonld).join('\n  ')}`;
}

// schema.org: a empresa (uma só) ...
const organizacao = (req) => ({
  '@type': 'Organization',
  '@id': `${base(req)}/#organizacao`,
  name: SITE,
  url: `${base(req)}/`,
  logo: `${base(req)}/og.png`,
});

// ... e cada unidade como um estabelecimento local (BeautySalon), ligado à empresa pelo @id
const unidadeLD = (req, u) => ({
  '@type': 'BeautySalon',
  '@id': `${base(req)}/unidades.html#${criarSlug(u.cidade)}`,
  name: `${SITE} — ${u.cidade}`,
  image: `${base(req)}/og.png`,
  url: `${base(req)}/unidades.html`,
  telephone: `+${u.whatsapp}`,
  address: {
    '@type': 'PostalAddress',
    // enquanto o endereço for "a confirmar", ele não vai para os dados estruturados
    ...(!/confirmar/i.test(u.endereco) && { streetAddress: u.endereco }),
    addressLocality: u.cidade,
    addressRegion: u.uf,
    addressCountry: 'BR',
  },
  openingHours: u.horario_schema.split(';').map((h) => h.trim()),
  parentOrganization: { '@id': `${base(req)}/#organizacao` },
});

const trilha = (req, itens) => ({
  '@context': 'https://schema.org',
  '@type': 'BreadcrumbList',
  itemListElement: itens.map(([nome, caminho], i) => ({ '@type': 'ListItem', position: i + 1, name: nome, item: base(req) + caminho })),
});

// -------------------------------------------------------------
// PÁGINAS ESTÁTICAS + METADADOS GERADOS
// O HTML de public/*.html tem um marcador <!--SEO--> no <head>.
// O servidor troca o marcador pelos metadados gerados com os dados do banco.
// O resto da página continua sendo montado no navegador, como no Checkpoint 1.
// (Estas rotas vêm antes do express.static para o servidor poder preencher o marcador.)
// -------------------------------------------------------------
async function servirPagina(req, res, arquivo, dadosSeo) {
  const html = await fs.readFile(path.join(__dirname, 'public', arquivo), 'utf-8');
  res.send(html.replace('<!--SEO-->', seo(req, dadosSeo)));
}

app.get(['/', '/index.html'], (req, res) => {
  const unidades = sql.unidades.all();
  const procs = sql.procedimentos.all();
  return servirPagina(req, res, 'index.html', {
    titulo: SITE,
    caminho: '/',
    descricao: `${procs.map((p) => p.nome).join(', ')}. Clínica de estética com ${unidades.length} unidades: ${unidades.map((u) => u.cidade).join(', ')}.`,
    ld: [{ '@context': 'https://schema.org', ...organizacao(req), subOrganization: unidades.map((u) => unidadeLD(req, u)) }],
  });
});

app.get('/procedimentos.html', (req, res) => {
  const procs = sql.procedimentos.all();
  return servirPagina(req, res, 'procedimentos.html', {
    titulo: 'Procedimentos',
    caminho: '/procedimentos.html',
    descricao: `Conheça os ${procs.length} procedimentos da ${SITE}: ${procs.map((p) => p.nome.toLowerCase()).join(', ')}.`,
    ld: [{
      '@context': 'https://schema.org',
      '@type': 'ItemList',
      itemListElement: procs.map((p, i) => ({ '@type': 'ListItem', position: i + 1, name: p.nome, url: `${base(req)}/procedimentos/${p.slug}` })),
    }],
  });
});

app.get('/unidades.html', (req, res) => {
  const unidades = sql.unidades.all();
  return servirPagina(req, res, 'unidades.html', {
    titulo: 'Unidades',
    caminho: '/unidades.html',
    descricao: `Endereços, horários e WhatsApp das ${unidades.length} unidades da ${SITE}: ${unidades.map((u) => `${u.cidade}/${u.uf}`).join(', ')}.`,
    ld: [{ '@context': 'https://schema.org', '@graph': [organizacao(req), ...unidades.map((u) => unidadeLD(req, u))] }],
  });
});

app.get('/contato.html', (req, res) => servirPagina(req, res, 'contato.html', {
  titulo: 'Contato',
  caminho: '/contato.html',
  descricao: `Envie sua dúvida ou agende uma avaliação na ${SITE}.`,
}));

// Arquivos estáticos (CSS, JS, imagens)
app.use(express.static(path.join(__dirname, 'public')));

// -------------------------------------------------------------
// API (front-end ↔ back-end) — mesmas rotas do Checkpoint 1, agora lendo do banco
// -------------------------------------------------------------
app.get('/api/procedimentos', (req, res) => {
  res.json(sql.procedimentos.all());
});

app.get('/api/unidades', (req, res) => {
  const unidades = req.query.cidade
    ? sql.unidadesCidade.all(String(req.query.cidade)) // filtro feito pelo banco, com parâmetro
    : sql.unidades.all();
  res.json(unidades);
});

app.post('/api/contato', (req, res) => {
  const { nome, telefone, unidade, mensagem, consentimento } = req.body || {};

  // A validação é feita também no servidor: não dá para confiar só no navegador
  const erros = [];
  if (typeof nome !== 'string' || nome.trim().length < 3 || nome.length > 100) erros.push('Informe seu nome completo (até 100 caracteres).');
  if (typeof telefone !== 'string' || !/^\d{10,11}$/.test(telefone.replace(/\D/g, ''))) erros.push('Informe um telefone com DDD.');
  const unidadeEncontrada = typeof unidade === 'string' ? sql.unidadeId.get(unidade) : undefined;
  if (!unidadeEncontrada) erros.push('Escolha uma unidade.');
  if (typeof mensagem !== 'string' || mensagem.trim().length < 5 || mensagem.length > 1000) erros.push('Escreva sua mensagem (até 1000 caracteres).');
  if (consentimento !== true) erros.push('É preciso autorizar o uso dos dados (LGPD).');

  if (erros.length > 0) {
    return res.status(400).json({ ok: false, erros }); // 400 = requisição inválida
  }

  // INSERT parametrizado: os valores vão separados do SQL
  sql.novoContato.run(nome.trim(), telefone.trim(), unidadeEncontrada.id, mensagem.trim());

  res.status(201).json({ // 201 = recurso criado
    ok: true,
    mensagem: `Obrigado, ${nome.trim().split(' ')[0]}! A unidade ${unidade} vai retornar seu contato.`,
  });
});

// -------------------------------------------------------------
// PÁGINA GERADA NO SERVIDOR: /procedimentos/:slug
// O HTML, os metadados e o JSON-LD saem da mesma linha do banco.
// -------------------------------------------------------------
app.get('/procedimentos/:slug', (req, res) => {
  const p = sql.procedimento.get(req.params.slug);

  if (!p) {
    return res.status(404).send(paginaBase(req, { titulo: 'Procedimento não encontrado', caminho: req.path, descricao: 'Página não encontrada.', noindex: true },
      '<section class="container"><h1>Procedimento não encontrado</h1><p><a href="/procedimentos.html">Ver todos os procedimentos</a></p></section>'));
  }

  const indicacoes = sql.indicacoes.all(p.id).map((i) => i.texto);
  const caminho = `/procedimentos/${p.slug}`;
  const unidades = sql.unidades.all();

  const conteudo = `
    <article class="container detalhe">
      <nav aria-label="Trilha de navegação">
        <ol class="migalha">
          <li><a href="/">Início</a></li>
          <li><a href="/procedimentos.html">Procedimentos</a></li>
          <li aria-current="page">${escapar(p.nome)}</li>
        </ol>
      </nav>
      <h1>${escapar(p.nome)}</h1>
      <p class="lead">${escapar(p.descricao)}</p>

      <section aria-labelledby="t-indicado">
        <h2 id="t-indicado">Para quem é indicado</h2>
        <ul>${indicacoes.map((i) => `<li>${escapar(i)}</li>`).join('')}</ul>
      </section>

      <section aria-labelledby="t-como">
        <h2 id="t-como">Como funciona</h2>
        <dl class="ficha">
          <dt>Duração da sessão</dt><dd>${escapar(p.duracao)}</dd>
          <dt>Número de sessões</dt><dd>${escapar(p.sessoes)}</dd>
        </dl>
      </section>

      <section class="aviso" aria-labelledby="t-aval">
        <h2 id="t-aval">Avaliação</h2>
        <p>Todo procedimento começa com uma avaliação individual, em que a profissional analisa o tipo de pele e define o protocolo mais adequado.</p>
      </section>

      <p><a class="botao" href="/contato.html">Agendar avaliação</a></p>
    </article>`;

  res.send(paginaBase(req, {
    titulo: p.nome,
    descricao: p.resumo,
    caminho,
    tipo: 'article',
    ld: [{
      '@context': 'https://schema.org',
      '@type': 'Service',
      name: p.nome,
      description: p.descricao,
      serviceType: 'Procedimento estético',
      url: base(req) + caminho,
      provider: organizacao(req),
      areaServed: unidades.map((u) => ({ '@type': 'City', name: `${u.cidade} - ${u.uf}` })),
    }, trilha(req, [['Início', '/'], ['Procedimentos', '/procedimentos.html'], [p.nome, caminho]])],
  }, conteudo, 'procedimentos'));
});

// -------------------------------------------------------------
// PAINEL /admin — mostra o que está gravado no banco e permite
// excluir mensagens e cadastrar procedimentos (escrita pela aplicação)
// Protegido por exigirLogin (ver SEGURANÇA, no topo)
// -------------------------------------------------------------
app.get('/admin', (req, res) => res.send(painel(req)));

function painel(req, erro = '') {
  const contatos = sql.contatos.all();
  const linhas = contatos.map((c) => `
    <tr>
      <td>${c.id}</td><td>${escapar(c.nome)}</td><td>${escapar(c.telefone)}</td>
      <td>${escapar(c.cidade)}</td><td>${escapar(c.mensagem)}</td><td>${escapar(c.recebido_em)}</td>
      <td><form method="post" action="/admin/contatos/${c.id}/excluir">
        <button class="botao botao-pequeno" type="submit" aria-label="Excluir mensagem ${c.id} de ${escapar(c.nome)}">Excluir</button>
      </form></td>
    </tr>`).join('');

  return paginaBase(req, { titulo: 'Painel', caminho: '/admin', descricao: 'Painel interno da clínica.', noindex: true }, `
    <section class="container" aria-labelledby="t-contatos">
      <h1>Painel da clínica</h1>
      <h2 id="t-contatos">Mensagens recebidas (${contatos.length})</h2>
      ${contatos.length ? `<div class="tabela-rolagem"><table class="tabela">
        <caption>Mensagens enviadas pelo formulário de contato, da mais recente para a mais antiga</caption>
        <thead><tr><th scope="col">#</th><th scope="col">Nome</th><th scope="col">Telefone</th><th scope="col">Unidade</th><th scope="col">Mensagem</th><th scope="col">Recebida em</th><th scope="col">Ação</th></tr></thead>
        <tbody>${linhas}</tbody>
      </table></div>` : '<p>Nenhuma mensagem ainda.</p>'}
    </section>

    <section class="container" aria-labelledby="t-novo">
      <h2 id="t-novo">Cadastrar procedimento</h2>
      <p>Ao salvar, o procedimento entra no banco e o site gera sozinho a página, os metadados e o JSON-LD dele.</p>
      ${erro ? `<p class="retorno erro" role="alert">${escapar(erro)}</p>` : ''}
      <form class="formulario" method="post" action="/admin/procedimentos">
        <div class="campo"><label for="p-nome">Nome</label><input id="p-nome" name="nome" required maxlength="80"></div>
        <div class="campo"><label for="p-resumo">Resumo (vira a meta description)</label><input id="p-resumo" name="resumo" required maxlength="160"></div>
        <div class="campo"><label for="p-descricao">Descrição</label><textarea id="p-descricao" name="descricao" rows="3" required></textarea></div>
        <div class="campo"><label for="p-indicacoes">Indicações (uma por linha)</label><textarea id="p-indicacoes" name="indicacoes" rows="3" required></textarea></div>
        <div class="campo"><label for="p-duracao">Duração da sessão</label><input id="p-duracao" name="duracao" required></div>
        <div class="campo"><label for="p-sessoes">Número de sessões</label><input id="p-sessoes" name="sessoes" required></div>
        <p><button class="botao" type="submit">Cadastrar</button></p>
      </form>
    </section>`);
}

app.post('/admin/contatos/:id/excluir', (req, res) => {
  sql.excluirContato.run(Number(req.params.id)); // DELETE parametrizado
  res.redirect(303, '/admin');
});

app.post('/admin/procedimentos', (req, res) => {
  const campos = ['nome', 'resumo', 'descricao', 'indicacoes', 'duracao', 'sessoes'];
  const f = Object.fromEntries(campos.map((c) => [c, String(req.body?.[c] ?? '').trim()]));
  if (campos.some((c) => !f[c])) return res.status(400).send(painel(req, 'Preencha todos os campos.'));

  const slug = criarSlug(f.nome);
  try {
    inserirProcedimento({ ...f, slug, indicacoes: f.indicacoes.split('\n').map((l) => l.trim()).filter(Boolean) });
  } catch {
    // a coluna slug é UNIQUE: o banco recusa dois procedimentos com o mesmo nome
    return res.status(400).send(painel(req, 'Já existe um procedimento com esse nome.'));
  }
  res.redirect(303, `/procedimentos/${slug}`); // a página nova já existe
});

// -------------------------------------------------------------
// "Esqueleto" das páginas geradas no servidor
// -------------------------------------------------------------
function paginaBase(req, dadosSeo, conteudo, menuAtual = '') {
  const item = (href, texto, chave) => `<li><a href="${href}"${menuAtual === chave ? ' aria-current="page"' : ''}>${texto}</a></li>`;
  return `<!DOCTYPE html>
<html lang="pt-BR">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  ${seo(req, dadosSeo)}
  <link rel="icon" href="/favicon.svg" type="image/svg+xml">
  <link rel="stylesheet" href="/css/style.css">
</head>
<body>
  <a class="pular" href="#conteudo">Pular para o conteúdo</a>
  <header class="topo">
    <div class="container topo-conteudo">
      <a class="marca" href="/">Estética <span>&amp;</span> Laser</a>
      <nav aria-label="Menu principal">
        <ul>
          ${item('/', 'Início', 'inicio')}
          ${item('/procedimentos.html', 'Procedimentos', 'procedimentos')}
          ${item('/unidades.html', 'Unidades', 'unidades')}
          ${item('/contato.html', 'Contato', 'contato')}
        </ul>
      </nav>
    </div>
  </header>
  <main id="conteudo">${conteudo}</main>
  <footer class="rodape">
    <div class="container">
      <p>&copy; 2026 Estética &amp; Laser · Protótipo acadêmico — Multivix Vitória</p>
    </div>
  </footer>
</body>
</html>`;
}

// Qualquer outro endereço → 404
app.use((req, res) => {
  res.status(404).send(paginaBase(req, { titulo: 'Página não encontrada', caminho: req.path, descricao: 'Página não encontrada.', noindex: true },
    '<section class="container"><h1>Página não encontrada</h1><p><a href="/">Voltar ao início</a></p></section>'));
});

// Se algo der errado, responde 500 em vez de derrubar o servidor
app.use((err, req, res, next) => {
  console.error(err);
  res.status(500).json({ ok: false, erros: ['Erro interno no servidor.'] });
});

// Exporta o app para os testes automatizados (test/site.test.js).
// O servidor só "escuta" a porta quando o arquivo é executado com npm start.
if (require.main === module) {
  app.listen(PORT, () => {
    console.log(`Servidor rodando em http://localhost:${PORT}`);
    console.log(process.env.ADMIN_SENHA
      ? 'Painel /admin: usuário admin, senha definida em ADMIN_SENHA.'
      : `Painel /admin: usuário admin, senha ${SENHA_ADMIN} (sorteada nesta execução; defina ADMIN_SENHA para fixar).`);
  });
}

module.exports = app;
