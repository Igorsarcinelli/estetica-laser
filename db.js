// =============================================================
// BANCO DE DADOS — SQLite (módulo nativo node:sqlite, Node 22.13+)
// Todo o banco fica em um único arquivo: data/clinica.db
// Na primeira execução as tabelas são criadas e preenchidas com os
// dados que antes ficavam em data/procedimentos.json e data/unidades.json.
// =============================================================

const { DatabaseSync } = require('node:sqlite');
const path = require('path');
const fs = require('fs');

// DB_ARQUIVO=:memory: nos testes automatizados (banco só na memória, apagado ao terminar)
const db = new DatabaseSync(process.env.DB_ARQUIVO || path.join(__dirname, 'data', 'clinica.db'));
db.exec('PRAGMA foreign_keys = ON'); // faz o SQLite respeitar as chaves estrangeiras

db.exec(`
  CREATE TABLE IF NOT EXISTS unidades (
    id        INTEGER PRIMARY KEY AUTOINCREMENT,
    cidade    TEXT NOT NULL UNIQUE,
    uf        TEXT NOT NULL,
    endereco  TEXT NOT NULL,
    horario   TEXT NOT NULL,           -- texto para pessoas: "Seg a sex, 8h às 18h"
    horario_schema TEXT NOT NULL,      -- formato do schema.org: "Mo-Fr 08:00-18:00; Sa 08:00-12:00"
    whatsapp  TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS procedimentos (
    id        INTEGER PRIMARY KEY AUTOINCREMENT,
    slug      TEXT NOT NULL UNIQUE,    -- parte da URL: /procedimentos/peeling
    nome      TEXT NOT NULL,
    resumo    TEXT NOT NULL,
    descricao TEXT NOT NULL,
    duracao   TEXT NOT NULL,
    sessoes   TEXT NOT NULL
  );

  -- Um procedimento tem várias indicações (relação 1:N)
  CREATE TABLE IF NOT EXISTS indicacoes (
    id              INTEGER PRIMARY KEY AUTOINCREMENT,
    procedimento_id INTEGER NOT NULL REFERENCES procedimentos(id) ON DELETE CASCADE,
    texto           TEXT NOT NULL
  );

  -- Mensagens do formulário de contato (antes: data/contatos.json)
  CREATE TABLE IF NOT EXISTS contatos (
    id                INTEGER PRIMARY KEY AUTOINCREMENT,
    nome              TEXT NOT NULL,
    telefone          TEXT NOT NULL,
    unidade_id        INTEGER NOT NULL REFERENCES unidades(id),
    mensagem          TEXT NOT NULL,
    consentimento_lgpd INTEGER NOT NULL CHECK (consentimento_lgpd = 1),
    recebido_em       TEXT NOT NULL DEFAULT (datetime('now', 'localtime'))
  );
`);

// Carga inicial: só roda se o banco estiver vazio
if (db.prepare('SELECT COUNT(*) AS total FROM unidades').get().total === 0) {
  const ler = (arquivo) => JSON.parse(fs.readFileSync(path.join(__dirname, 'data', arquivo), 'utf-8'));

  const insUnidade = db.prepare(`INSERT INTO unidades (cidade, uf, endereco, horario, horario_schema, whatsapp)
                                 VALUES (?, ?, ?, ?, ?, ?)`);
  for (const u of ler('unidades.json')) {
    insUnidade.run(u.cidade, u.uf, u.endereco, u.horario, u.horarioSchema, u.whatsapp);
  }

  for (const p of ler('procedimentos.json')) inserirProcedimento(p);
  console.log('Banco criado e preenchido com os dados iniciais.');
}

// Usada pela carga inicial e pelo formulário do painel
// Transação: ou grava o procedimento e todas as indicações, ou não grava nada
function inserirProcedimento(p) {
  db.exec('BEGIN');
  try {
  const { lastInsertRowid } = db.prepare(`INSERT INTO procedimentos (slug, nome, resumo, descricao, duracao, sessoes)
                                          VALUES (?, ?, ?, ?, ?, ?)`)
    .run(p.slug, p.nome, p.resumo, p.descricao, p.duracao, p.sessoes);
  const insIndicacao = db.prepare('INSERT INTO indicacoes (procedimento_id, texto) VALUES (?, ?)');
  for (const texto of p.indicacoes) insIndicacao.run(lastInsertRowid, texto);
    db.exec('COMMIT');
  } catch (erro) {
    db.exec('ROLLBACK');
    throw erro;
  }
}

module.exports = { db, inserirProcedimento };
