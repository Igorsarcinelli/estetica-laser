# Estética & Laser

Site institucional da clínica Estética & Laser, feito em Node.js, Express e SQLite.
Programação para Internet, 2026/2, Multivix Vitória.
Caio Zotelle Mendes, Igor Sarcinelli Santos e Maria Eduarda Fasollo.

O histórico do projeto está em `CHECKPOINT1.md` (protótipo) e `CHECKPOINT2.md` (conteúdo semântico e banco de dados).

---

## Como rodar

Pré-requisito: **Node.js 22.13 ou mais novo**. Confira com `node -v`.

```bash
git clone <endereço do repositório>
cd estetica-laser
npm install
npm start
```

Depois disso:
- O site abre em **http://localhost:3000**.
- O painel fica em **http://localhost:3000/admin**. O usuário é `admin` e a senha aparece no terminal.
- Na primeira execução, o banco `data/clinica.db` é criado e preenchido sozinho.
- O aviso `ExperimentalWarning: SQLite is an experimental feature` é normal.

**Senha fixa para o painel (opcional):** copie `.env.exemplo` para `.env` e troque a senha. O arquivo `.env` não vai para o GitHub. Sem ele, o servidor sorteia uma senha nova a cada execução.

### Comandos

| Comando | O que faz |
|---|---|
| `npm install` | Instala a única dependência (Express) |
| `npm start` | Sobe o servidor em http://localhost:3000 |
| `npm run dev` | Igual ao `start`, mas reinicia sozinho quando um arquivo muda |
| `npm test` | Roda os testes automatizados (banco só na memória, não mexe no seu banco) |
| `npm run banco` | Mostra as tabelas, as colunas e os dados do banco |
| `npm run banco:zerar` | Apaga o banco. Ele é recriado com os dados iniciais no próximo `npm start` |

---

## Automação

- **Testes automatizados** (`test/site.test.js`). Usam o `node:test`, que já vem no Node. São 8 testes: páginas, metadados, gravação do contato, validação, SQL injection, login do painel, proteção contra CSRF e arquivos privados.
- **Integração contínua** (`.github/workflows/ci.yml`). A cada push no GitHub, o GitHub Actions faz o seguinte numa máquina limpa:
  1. `npm ci`
  2. `npm audit` (falha se houver vulnerabilidade alta)
  3. `npm test`

  O resultado aparece na aba **Actions** do repositório, com ✓ verde ou ✗ vermelho em cada commit.
- **Publicação automática (opcional)** no Render, a cada push na branch `main`. Os passos estão no fim deste README.

---

## Melhorias do Checkpoint Final

Nenhum grupo avaliou o nosso projeto no Teste Cruzado. Por isso, seguimos o caso especial da especificação: avaliamos o projeto nós mesmos, com as perguntas do relatório (o que está confuso, o que mudar, que falhas de segurança existem). Usamos o mesmo checklist que aplicamos no projeto que avaliamos.

### Implementadas

| # | Problema encontrado | Antes | Depois |
|---|---|---|---|
| 1 | **Painel sem login (segurança)** | Qualquer pessoa abria o `/admin`, via nome e telefone dos clientes (dados protegidos pela LGPD), excluía mensagens e cadastrava procedimentos | `/admin` e todos os `POST /admin/...` exigem usuário e senha. Sem login, a resposta é **401** |
| 2 | **Formulários aceitos vindos de outro site (CSRF)** | Uma página maliciosa podia enviar um POST para `/admin/contatos/1/excluir` usando o login do funcionário | POST com `Sec-Fetch-Site: cross-site` recebe **403** |
| 3 | **Contato sem limite de tamanho** | Um nome com 5.000 caracteres era gravado (201) | O servidor limita o nome a 100 caracteres, o telefone a 10 ou 11 dígitos e a mensagem a 1.000 caracteres. O excesso recebe **400**. O HTML também ganhou `maxlength` |
| 4 | **Instalar e rodar dependia de conhecer o projeto** | Só havia `start` e `banco`, e zerar o banco era apagar o arquivo à mão | Scripts `dev`, `test` e `banco:zerar`, README com o passo a passo, testes e CI |

Como funciona o login:
- É a autenticação **HTTP Basic**, nativa do navegador.
- A senha vem da variável `ADMIN_SENHA`. Se ela não existir, o servidor sorteia uma senha de 12 caracteres.
- A comparação usa `crypto.timingSafeEqual` sobre o hash SHA-256 da senha, para que o tempo de resposta não revele a senha.

### Verificadas, sem necessidade de mudança

| Verificação | Resultado |
|---|---|
| Arquivos do servidor expostos | `/server.js`, `/package.json` e `/data/clinica.db` respondem 404, porque o `express.static` só serve a pasta `public/`. Há um teste automatizado que garante isso |
| Dependências (`npm audit`) | 0 vulnerabilidades. O CI confere a cada push |
| SQL injection | Consultas parametrizadas desde o Checkpoint 2. Há um teste automatizado |
| XSS | `escapar()` no HTML e `<` no JSON-LD |

### Não implementadas, com justificativa

| Sugestão | Por que ficou de fora |
|---|---|
| Tela de login própria e tabela de usuários com senha em hash (scrypt/bcrypt) | Só a recepção da clínica usa o painel. O Basic Auth resolve sem dependência nova e sem guardar senha no banco. Com vários funcionários, cada um com sua conta, passa a valer a pena |
| Limite de tentativas de login (rate limit) | A senha sorteada tem cerca de 72 bits, o que torna força bruta inviável. Em produção, entraria o `express-rate-limit` |
| Endereços reais das unidades | Dependem da clínica, não de código. Quando chegarem, basta atualizar a tabela `unidades`: a página e o JSON-LD se atualizam sozinhos |
| Política de privacidade | É um texto jurídico que precisa vir da clínica. O consentimento do formulário já limita o uso do dado a responder o contato |

---

## Publicação automática no Render (opcional)

1. Suba o projeto para o GitHub.
2. Em https://render.com, crie um **New → Web Service** e conecte o repositório.
3. Preencha a configuração:
   - Build Command: `npm ci`
   - Start Command: `npm start`
   - Em **Environment**, crie `ADMIN_SENHA` com uma senha forte.
4. A cada push na `main`, o Render publica a versão nova sozinho, com HTTPS.

**Limite conhecido:** no plano gratuito, o disco é apagado a cada deploy. O banco volta aos dados iniciais e as mensagens de contato se perdem. Para uso real, seria preciso um disco persistente ou um banco gerenciado (PostgreSQL).
