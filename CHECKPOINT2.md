# Estética & Laser: Checkpoint 2

Programação para Internet, 2026/2, Multivix Vitória
Caio Zotelle Mendes, Igor Sarcinelli Santos e Maria Eduarda Fasollo

Continuação do protótipo do Checkpoint 1 (o README antigo está em `CHECKPOINT1.md`). Este checkpoint cobre os itens 7 e 8 da ementa:
- **Item 7: Geração de conteúdo semântico.** Os metadados e o JSON-LD saem do banco.
- **Item 8: Integração com banco de dados.** O projeto usa SQLite.

---

## 1. Como rodar

Pré-requisito: **Node.js 22.13 ou mais novo**, porque usamos o SQLite que já vem no Node (`node:sqlite`). Confira com `node -v`.

```bash
npm install      # Express (única dependência)
npm start        # sobe o servidor → http://localhost:3000
npm run banco    # (outro terminal) mostra as tabelas, colunas e dados do banco
```

- Na primeira execução, o arquivo `data/clinica.db` é criado e preenchido com os dados de `data/procedimentos.json` e `data/unidades.json`. Daí em diante, esses JSON servem só como carga inicial.
- **Zerar o banco antes de apresentar:** pare o servidor, apague `data/clinica.db` e rode `npm start` de novo.
- O aviso `ExperimentalWarning: SQLite is an experimental feature` é normal.

| Página | Endereço |
|---|---|
| Site | http://localhost:3000 |
| Painel (mensagens + cadastro de procedimento) | http://localhost:3000/admin |

---

## 2. O que mudou desde o Checkpoint 1

| Antes (Checkpoint 1) | Agora (Checkpoint 2) |
|---|---|
| Dados em `data/*.json`, lidos com `fs.readFile` | Banco SQLite `data/clinica.db` com 4 tabelas (`db.js`) |
| Formulário gravava em `contatos.json` | `INSERT` parametrizado na tabela `contatos` |
| Filtro de cidade com `.filter()` em JavaScript | `SELECT ... WHERE cidade = ?` |
| Procedimento novo = editar o JSON à mão | Formulário em `/admin` faz o `INSERT` |
| `title` e `description` escritos à mão em cada HTML | Gerados pela função `seo()` a partir do banco |
| Sem Open Graph e sem dados estruturados | Open Graph em todas as páginas e JSON-LD (schema.org) gerado do banco |
| Títulos dos cards pulavam de `h1` para `h3` | Hierarquia de títulos corrigida (`h1 → h2 → h3`) |

---

## 3. Item 7: Geração de conteúdo semântico

### 3.1 HTML semântico e acessível
O HTML semântico já vinha do Checkpoint 1: `header`, `nav`, `main`, `article`, `address`, `dl`, `label for`, zoom liberado e link "Pular para o conteúdo". Neste checkpoint entrou:
- **Hierarquia de títulos sem saltos.** Nas páginas de lista, o card usa `h2` (atributo `data-nivel` no `<ul>`). Na home, usa `h3`, abaixo do `h2` "Procedimentos".
- **Trilha de navegação.** Na página de procedimento é um `<nav aria-label="Trilha de navegação">` com `<ol>` e `aria-current="page"`.
- **Páginas do servidor.** Ganharam o link "Pular para o conteúdo" e `main id="conteudo"`, e o menu marca a página certa.
- **Painel.** A tabela tem `<caption>` e `th scope="col"`, e cada botão Excluir tem `aria-label` com o nome da pessoa.
- **Imagens.** O site não usa `<img>`. Os mapas são `<iframe>` com `title`, e a imagem de prévia tem `og:image:alt`.

### 3.2 Metadados gerados a partir dos dados
A função `seo()` em `server.js` gera em todas as páginas:
- `title` e `meta description`;
- `link canonical`;
- Open Graph (`og:title`, `og:description`, `og:url`, `og:image`), que é a prévia do WhatsApp e das redes sociais.

- **Páginas estáticas** (`public/*.html`): o `<head>` tem só o marcador `<!--SEO-->`. O servidor lê o arquivo e troca o marcador pelos metadados gerados. Por exemplo, a descrição de `/unidades.html` é montada com a lista de cidades que vem do banco.
- **Página de procedimento** (`/procedimentos/:slug`): o `title` é o `nome` e a `description` é o `resumo` do registro no banco.
- **`/admin` e 404:** recebem `noindex`, para não aparecer no Google.

### 3.3 Dados estruturados (JSON-LD + schema.org)
| Página | Tipo schema.org | Gerado a partir de |
|---|---|---|
| `/` | `Organization` com `subOrganization` = cada unidade | tabela `unidades` |
| `/unidades.html` | `BeautySalon` (empresa local) para cada unidade: cidade, UF, telefone, horário | tabela `unidades` |
| `/procedimentos.html` | `ItemList` com o link de cada procedimento | tabela `procedimentos` |
| `/procedimentos/:slug` | `Service` + `BreadcrumbList` | linha do procedimento |

Cada unidade aponta para a empresa pelo `@id` (`parentOrganization`).

Cuidados:
- **Proteção do JSON-LD:** o `<` vira `<`, para que um texto do banco nunca feche a tag `<script>`.
- **Endereço:** enquanto estiver "a confirmar", ele não entra no JSON-LD.

### 3.4 Como demonstrar
1. **Ctrl + U** em `/procedimentos/peeling` e em `/procedimentos/clareamento`. É o mesmo código e saem metadados diferentes.
2. **Rich Results Test** (https://search.google.com/test/rich-results): ele não acessa `localhost`. Copiem o Ctrl + U de `/unidades.html` e colem na aba **Código**. O resultado esperado é "Empresas locais".
3. **Lighthouse:** F12 → Lighthouse → marcar Acessibilidade e SEO → Analisar.
4. **Prova da geração:** cadastrem "Limpeza de pele" em `/admin`. A página nova abre já com `title`, `description`, Open Graph e JSON-LD próprios, e o procedimento entra na lista da home e no `ItemList`.

---

## 4. Item 8: Integração com banco de dados

### 4.1 Banco e organização
**SQLite**, em um arquivo único `data/clinica.db`, acessado pelo módulo nativo `node:sqlite`. O SQL foi escrito pelo grupo, sem ORM.

```
unidades (id PK, cidade UNIQUE, uf, endereco, horario, horario_schema, whatsapp)
   │ 1
   │ N
contatos (id PK, nome, telefone, unidade_id FK→unidades, mensagem, consentimento_lgpd CHECK = 1, recebido_em)

procedimentos (id PK, slug UNIQUE, nome, resumo, descricao, duracao, sessoes)
   │ 1
   │ N
indicacoes (id PK, procedimento_id FK→procedimentos ON DELETE CASCADE, texto)
```

Para ver ao vivo: `npm run banco`.

### 4.2 Operações feitas pela aplicação
| Operação | Onde | SQL |
|---|---|---|
| Ler procedimentos e unidades | API e páginas | `SELECT` |
| Filtrar unidade por cidade | `/api/unidades?cidade=` | `SELECT ... WHERE cidade = ?` |
| Gravar mensagem do contato | `POST /api/contato` | `INSERT INTO contatos ...` |
| Excluir mensagem | botão Excluir em `/admin` | `DELETE FROM contatos WHERE id = ?` |
| Cadastrar procedimento | formulário em `/admin` | `INSERT` em `procedimentos` + `indicacoes`, numa **transação** |

### 4.3 Segurança
- **Consultas parametrizadas.** Todo SQL está no objeto `sql`, no topo de `server.js`, com `?`. O valor digitado vai separado e nunca vira comando. Teste ao vivo: enviar o contato com o nome `Ana'); DROP TABLE contatos;--`. Ele é gravado como texto e a tabela continua lá.
- **Validação no servidor,** como no Checkpoint 1, e o banco confere de novo:
  - a unidade precisa existir (`SELECT id ... WHERE cidade = ?`, mais a `FOREIGN KEY`);
  - `slug UNIQUE` impede procedimento duplicado;
  - `CHECK (consentimento_lgpd = 1)` impede gravar sem consentimento.
- **Escape na saída:** `escapar()` no HTML e `<` no JSON-LD. Um `<script>` gravado no banco aparece como texto.
- **Transação no cadastro de procedimento:** ou grava o procedimento e todas as indicações, ou não grava nada.

---

## 5. Roteiro da apresentação (10 min)

Deixem o servidor rodando, o banco zerado e abertos: o navegador em `localhost:3000`, o VS Code e um terminal.

| Tempo | Quem | O que fazer |
|---|---|---|
| 0:00–1:00 | **Caio** | Abertura: o que era o projeto no Checkpoint 1 e o que mudou (slide "Antes → depois"). |
| 1:00–4:00 | **Igor** | **Item 7.** Tab pelo site (pular para o conteúdo, foco). Ctrl + U em dois procedimentos: mostrar a função `seo()` e o JSON-LD. Colar o código de `/unidades.html` no Rich Results Test. |
| 4:00–7:30 | **Maria Eduarda** | **Item 8.** Enviar o contato pelo site → abrir `/admin` (a mensagem aparece) → Excluir. `npm run banco` para mostrar as tabelas. Explicar o objeto `sql` e o teste com `DROP TABLE`. |
| 7:30–9:00 | **Caio** | **Os dois itens juntos.** Cadastrar "Limpeza de pele" no `/admin`: a página nova já nasce com metadados e JSON-LD. Ctrl + U nela. |
| 9:00–10:00 | **Caio** | O que falta e encerramento. |

---

## 6. Perguntas prováveis

- **Por que SQLite?** Ele já vem no Node, não precisa instalar nem configurar servidor, e o banco inteiro é um arquivo. Para o volume de uma clínica é suficiente. Trocar por PostgreSQL mudaria basicamente o `db.js`, porque o SQL é quase o mesmo.
- **O que é consulta parametrizada?** O comando SQL vai com `?` e os valores vão separados. O banco nunca interpreta o valor como parte do comando, por isso não há SQL injection.
- **Por que gerar os metadados no servidor, e não no JavaScript do navegador?** O WhatsApp e as redes sociais não executam JavaScript para montar a prévia, e os buscadores leem o HTML primeiro. Os dados precisam chegar prontos no HTML.
- **Para que serve o JSON-LD?** Ele diz às máquinas *o que* cada coisa é (uma empresa local, um serviço, um horário), usando o vocabulário do schema.org. Com isso, o Google pode mostrar resultados ricos (endereço, horário, trilha).
- **Para que serve o `@id`?** Ele liga os objetos. Cada unidade diz que pertence à mesma `Organization`.
- **Por que uma tabela separada para as indicações?** Um procedimento tem várias indicações (relação 1:N). Guardar uma lista dentro de uma coluna quebraria a 1ª forma normal.
- **Por que transação no cadastro?** Se der erro no meio, não fica um procedimento sem as indicações.
- **O `/admin` não tem senha?** Ainda não. É uma simplificação do protótipo e o primeiro item do que falta. Ele já tem `noindex`.
- **O que acontece com os JSON antigos?** Viraram só a carga inicial (seed) do banco.

---

## 7. Pendências
- Login no `/admin`.
- Endereços reais das unidades. Quando entrarem no banco, vão sozinhos para a página e para o JSON-LD.
- Deploy com HTTPS e domínio próprio. A prévia do WhatsApp só aparece com o site publicado.
- Política de privacidade (LGPD).
