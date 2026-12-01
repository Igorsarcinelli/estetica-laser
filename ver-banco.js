// Mostra como os dados estão organizados no banco: npm run banco
// (para cada tabela: as colunas e as linhas gravadas)
const { db } = require('./db');
const tabelas = db.prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%'").all();
for (const { name } of tabelas) {
  console.log(`\n=== Tabela ${name} ===`);
  console.table(db.prepare(`PRAGMA table_info(${name})`).all()
    .map((c) => ({ coluna: c.name, tipo: c.type, obrigatoria: Boolean(c.notnull), chave: c.pk ? 'PK' : '' })));
  console.table(db.prepare(`SELECT * FROM ${name}`).all());
}
