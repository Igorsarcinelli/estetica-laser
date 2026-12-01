// Testes automatizados: npm test
// Usam o test runner que já vem no Node (node:test), sem instalar nada.
// O banco é criado só na memória (DB_ARQUIVO=:memory:), então os testes
// nunca mexem no data/clinica.db de vocês.
process.env.DB_ARQUIVO = ':memory:';
process.env.ADMIN_SENHA = 'senha-de-teste';

const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const app = require('../server');

let servidor, url;
before(() => new Promise((ok) => { servidor = app.listen(0, () => { url = `http://localhost:${servidor.address().port}`; ok(); }); }));
after(() => servidor.close());

const login = 'Basic ' + Buffer.from('admin:senha-de-teste').toString('base64');
const contato = (dados) => fetch(`${url}/api/contato`, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ nome: 'Ana Teste', telefone: '(27) 99999-0000', unidade: 'Serra', mensagem: 'Quero agendar', consentimento: true, ...dados }),
});

test('páginas principais respondem 200', async () => {
  for (const pagina of ['/', '/procedimentos.html', '/unidades.html', '/contato.html', '/procedimentos/peeling']) {
    assert.equal((await fetch(url + pagina)).status, 200, pagina);
  }
});

test('metadados e JSON-LD saem do banco', async () => {
  const html = await (await fetch(`${url}/procedimentos/peeling`)).text();
  assert.match(html, /<title>Peeling \| Estética &amp; Laser<\/title>/);
  assert.match(html, /"@type": "Service"/);
});

test('contato válido é gravado (201)', async () => {
  assert.equal((await contato({})).status, 201);
});

test('contato inválido é recusado pelo servidor (400)', async () => {
  assert.equal((await contato({ nome: '' })).status, 400);
  assert.equal((await contato({ telefone: '123' })).status, 400);
  assert.equal((await contato({ unidade: 'Cidade que não existe' })).status, 400);
  assert.equal((await contato({ consentimento: false })).status, 400);
  assert.equal((await contato({ nome: 'A'.repeat(101) })).status, 400);
  assert.equal((await contato({ mensagem: 'x'.repeat(1001) })).status, 400);
});

test('SQL injection é gravado como texto e a tabela continua existindo', async () => {
  assert.equal((await contato({ nome: "Ana'); DROP TABLE contatos;--" })).status, 201);
  const painel = await (await fetch(`${url}/admin`, { headers: { Authorization: login } })).text();
  assert.match(painel, /Ana&#39;\); DROP TABLE contatos;--/);
});

test('/admin exige login', async () => {
  assert.equal((await fetch(`${url}/admin`)).status, 401);
  const errada = 'Basic ' + Buffer.from('admin:errada').toString('base64');
  assert.equal((await fetch(`${url}/admin`, { headers: { Authorization: errada } })).status, 401);
  assert.equal((await fetch(`${url}/admin`, { headers: { Authorization: login } })).status, 200);
  assert.equal((await fetch(`${url}/admin/contatos/1/excluir`, { method: 'POST', redirect: 'manual' })).status, 401);
});

test('POST vindo de outro site é recusado (CSRF)', async () => {
  const r = await fetch(`${url}/admin/contatos/1/excluir`, {
    method: 'POST', redirect: 'manual', headers: { Authorization: login, 'Sec-Fetch-Site': 'cross-site' },
  });
  assert.equal(r.status, 403);
});

test('arquivos do servidor não são públicos', async () => {
  for (const arquivo of ['/server.js', '/db.js', '/package.json', '/data/clinica.db', '/data/unidades.json']) {
    assert.equal((await fetch(url + arquivo)).status, 404, arquivo);
  }
});
