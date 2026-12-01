# Estética & Laser: Checkpoint 1

Programação para Internet, 2026/2, Multivix Vitória
Caio Zottele, Igor Sarcinelli e Maria Eduarda Fasollo

Protótipo do site institucional proposto no Trabalho 2, que substitui a página de links do Keepo (esteticaelaser.keepo.bio).

---

## 1. Como rodar

Pré-requisito: **Node.js 18 ou mais novo** (https://nodejs.org). Confira com `node -v`.

```bash
cd estetica-laser
npm install      # baixa o Express (só na primeira vez)
npm start        # sobe o servidor
```

Depois abra **http://localhost:3000** no navegador.

> **No dia da apresentação:** rodem `npm install` em casa, no notebook que vão usar, porque a rede do laboratório pode bloquear downloads. Os mapas dependem de internet. Se não houver internet, eles ficam em branco, mas o resto do site funciona.

---

## 2. Estrutura do projeto

```
estetica-laser/
├── server.js               ← BACK-END (Node + Express)
├── package.json            ← dependências e o comando "npm start"
├── data/                   ← "banco de dados" provisório em arquivos JSON
│   ├── procedimentos.json
│   ├── unidades.json
│   └── contatos.json       ← onde o formulário grava as mensagens
└── public/                 ← FRONT-END (entregue ao navegador como está)
    ├── index.html          ← página inicial
    ├── procedimentos.html
    ├── unidades.html
    ├── contato.html
    ├── css/style.css
    └── js/
        ├── util.js           ← funções comuns (fetch, escapar texto, link do WhatsApp)
        ├── procedimentos.js  ← monta os cards de procedimentos
        ├── unidades.js       ← monta os cards de unidades + filtro por cidade
        └── contato.js        ← envia o formulário
```

### Rotas do servidor

| Método | Rota | O que faz |
|---|---|---|
| GET | `/`, `/unidades.html`… | Entrega os arquivos da pasta `public` |
| GET | `/api/procedimentos` | Devolve a lista de procedimentos em JSON |
| GET | `/api/unidades` | Devolve as unidades em JSON |
| GET | `/api/unidades?cidade=Serra` | Devolve só as unidades daquela cidade (filtro feito no servidor) |
| POST | `/api/contato` | Recebe o formulário, valida e grava em `data/contatos.json` |
| GET | `/procedimentos/:slug` | **Monta no servidor** a página de um procedimento (ex.: `/procedimentos/peeling`) |

---

## 3. Onde está cada item do checkpoint

### Item 1: Arquitetura (conceitual)

```
   CLIENTE                                  SERVIDOR
┌──────────────┐   requisição HTTP    ┌────────────────────┐      ┌──────────────┐
│  Navegador   │ ───────────────────▶ │  Node.js + Express │ ───▶ │ arquivos JSON│
│ (celular/PC) │ ◀─────────────────── │     (server.js)    │ ◀─── │   (data/)    │
└──────────────┘   resposta HTTP      └────────────────────┘      └──────────────┘
        │          (HTML, CSS, JS
        │           ou dados JSON)
        └──── link wa.me ────▶ WhatsApp da unidade (serviço externo)
```

- **Cliente:** o navegador do paciente, quase sempre no celular (quem vem do Instagram).
- **Servidor:** o programa `server.js`, que roda em Node.js.
- **O que trafega:**
  - Na primeira visita: HTML, CSS e JS.
  - Depois: dados em JSON (lista de procedimentos, unidades, resposta do formulário).
  - Na página de procedimento: HTML já pronto, montado no servidor.
- **Hoje x proposta:** hoje o "servidor" é o do Keepo (terceiro) e só entrega uma página fixa. Na proposta, o servidor é da clínica e os dados ficam sob controle dela.

### Item 2: Protocolos (conceitual)

| Protocolo | Por que é necessário no projeto |
|---|---|
| **HTTP** | Toda a comunicação cliente↔servidor. Usamos os métodos **GET** (buscar páginas e dados) e **POST** (enviar o formulário), e os códigos **200** (ok), **201** (contato criado), **400** (formulário inválido) e **404** (página não existe). |
| **HTTPS (HTTP + TLS)** | Em produção é obrigatório: o formulário envia **nome e telefone**, que são dados pessoais protegidos pela LGPD. O TLS criptografa esses dados no caminho. No protótipo local usamos HTTP, porque é `localhost`. |
| **DNS** | Traduz o domínio próprio (ex.: `esteticaelaser.com.br`) para o IP do servidor. Um dos problemas do Keepo é justamente o domínio de terceiro. |
| **TCP/IP** | A base por baixo do HTTP: o TCP garante que os pacotes cheguem completos e em ordem. |
| **SMTP** *(próxima etapa)* | Se o formulário passar a avisar a recepção por e-mail. Hoje as mensagens só ficam gravadas em `contatos.json`. |

**Bônus ao vivo:** F12 → aba **Network** → recarregar a página de unidades. Aparecem o GET do HTML, do CSS, do JS e o GET `/api/unidades`, com status 200 e resposta em JSON. Depois, enviar o formulário vazio e mostrar o **POST** com status **400**.

### Item 3: HTML semântico (prático)

Arquivos: `public/*.html` e a função `paginaBase` em `server.js`.

| Tag | Onde e por quê |
|---|---|
| `<header>`, `<nav>`, `<main>`, `<footer>` | Estrutura de todas as páginas: cabeçalho com a marca, menu, conteúdo principal e rodapé. |
| `<section>` + `aria-labelledby` | Cada bloco temático (procedimentos, "como funciona"), ligado ao seu título. |
| `<article>` | Cada card de procedimento e de unidade: é um conteúdo independente, que faria sentido sozinho. |
| `<ul>` / `<ol>` | Os cards formam uma lista (`ul`); os passos do atendimento têm ordem (`ol`). |
| `<address>` | Endereço da unidade: é a tag própria para informação de contato. |
| `<dl>`, `<dt>`, `<dd>` | Ficha do procedimento (duração, sessões): pares termo → valor. |
| `<form>`, `<label for>` | Cada campo tem um rótulo ligado a ele: clicar no texto foca o campo, e o leitor de tela lê o nome certo. |
| `aria-current="page"` | Indica no menu a página atual. |
| `lang="pt-BR"`, `<title>` e `<meta name="description">` diferentes por página | SEO (aparecer no Google por cidade) e acessibilidade. |

Outras decisões:
- **Zoom liberado:** o `<meta viewport>` **não** tem `user-scalable=no`. Esse bloqueio era um dos problemas do Keepo.
- **Link "Pular para o conteúdo":** aparece ao apertar Tab e ajuda quem navega pelo teclado.

### Item 4: Stack (prático)

| Camada | Tecnologia | Por quê |
|---|---|---|
| Back-end | **Node.js + Express 5** | Usa a mesma linguagem do front (JavaScript). O servidor inteiro cabe em um arquivo. O Express resolve rotas e arquivos estáticos com poucas linhas. |
| Front-end | **HTML + CSS + JavaScript puro** | O site é pequeno e precisa ser leve no celular. Sem framework, o grupo explica cada linha. |
| Dados | **Arquivos JSON** | É o suficiente até o item 8 da ementa (banco de dados), quando entra um banco de verdade. |

Alternativas consideradas:
- **WordPress:** pronto, mas pesado, com plugins e manutenção de segurança, e pouco didático para a disciplina.
- **React / Next.js:** exagero para 4 páginas, porque exige etapa de build e deixa o código mais difícil de explicar.
- **PHP:** também serviria. Escolhemos Node para usar uma única linguagem no front e no back.
- **Continuar no Keepo / Linktree:** não resolve nenhum dos problemas levantados no Trabalho 2.

### Item 5: Geração dinâmica (prático): **dois tipos**

1. **No servidor (renderização no back-end):** a rota `/procedimentos/:slug` em `server.js` procura o procedimento no JSON e monta o HTML com *template string*. **Não existe** um arquivo `peeling.html`: a página nasce na hora da requisição.
2. **No navegador (renderização no front-end):** `procedimentos.js` e `unidades.js` buscam o JSON na API e montam os cards com `innerHTML`.

**Demonstração ao vivo:** abrir `data/procedimentos.json`, trocar o `resumo` do Peeling (ou copiar um bloco inteiro e criar um procedimento novo, com outro `slug`), salvar e recarregar o navegador. O card novo aparece, e a página `/procedimentos/<slug-novo>` passa a existir. **Não é preciso reiniciar o servidor**, porque ele lê o arquivo a cada requisição.

### Item 6: Front-end ↔ Back-end (prático)

Três exemplos de comunicação real:
1. **GET com parâmetro:** na página de unidades, o filtro de cidade faz `fetch('/api/unidades?cidade=Mantena')`. O **servidor** filtra e devolve só aquela unidade.
2. **Dados que alimentam o formulário:** o `<select>` de unidades do contato é preenchido com `GET /api/unidades`.
3. **POST:** o formulário envia os dados em JSON para `POST /api/contato`. O servidor:
   - **valida de novo** (não confia só no navegador);
   - exige o consentimento da LGPD;
   - grava em `data/contatos.json`;
   - responde `201` com a mensagem de sucesso, ou `400` com a lista de erros.

   O front mostra a resposta sem recarregar a página.

**Demonstração ao vivo:**
1. Enviar vazio → aparecem os erros que **vieram do servidor**.
2. Preencher e enviar → aparece a mensagem de sucesso.
3. Abrir `data/contatos.json` e mostrar a mensagem gravada.

---

## 4. Roteiro da apresentação (10 min, turma de terça, 06/10)

Os três falam, cada um por cerca de 3 minutos. Deixem o servidor já rodando, com o navegador aberto em `localhost:3000` e o VS Code aberto no projeto.

| Tempo | Quem | O que fazer |
|---|---|---|
| 0:00–1:00 | **Caio** | Problema: mostrar o Keepo no celular (só botões de WhatsApp, sem endereço, sem procedimentos, zoom bloqueado). Proposta: site próprio que responde às dúvidas básicas. |
| 1:00–3:30 | **Caio** | **Itens 1 e 2:** diagrama cliente→servidor→JSON e tabela de protocolos. Bônus: aba Network recarregando a página de unidades. |
| 3:30–6:30 | **Igor** | **Itens 3 e 4:** navegar pelas páginas. Abrir `unidades.html` no VS Code e apontar `header/nav/main/article/address`. Mostrar o zoom funcionando no modo celular do F12 (Ctrl+Shift+M). Explicar o stack e as alternativas descartadas. |
| 6:30–9:30 | **Maria Eduarda** | **Itens 5 e 6:** editar o `procedimentos.json` ao vivo e recarregar. Abrir `/procedimentos/peeling` e mostrar a função no `server.js`. Usar o filtro de cidade. Enviar o formulário vazio (erro 400) e depois preenchido (201), e abrir `contatos.json`. |
| 9:30–10:00 | **Caio** | O que falta: endereços e horários reais das unidades, banco de dados (item 8), HTTPS e domínio próprio, dados estruturados (SEO local), aviso por e-mail. |

---

## 5. Perguntas prováveis do professor

**Por que o formulário valida no servidor se o navegador já poderia validar?**
Porque qualquer pessoa pode mandar uma requisição direto para `/api/contato` sem passar pelo site (com o Postman ou o `curl`, por exemplo). A validação no navegador é só conforto. A que protege é a do servidor.

**O que é o `escapar()`?**
Ele troca `<`, `>`, `&` e aspas por códigos HTML. Sem isso, se alguém colocasse `<script>` no nome de um procedimento, o navegador executaria esse código (ataque XSS).

**Qual a diferença entre a página de procedimento e a lista de procedimentos?**
- A lista é montada **no navegador**: o HTML chega vazio, o JS busca o JSON e cria os cards.
- A página de um procedimento é montada **no servidor**: o HTML já chega pronto.

A segunda é melhor para o Google, porque o conteúdo já está no HTML.

**O que acontece se o JSON tiver erro de digitação?**
O servidor responde 500 ("erro interno") e continua de pé. Corrigindo o arquivo, tudo volta a funcionar sem reiniciar.

**Por que `async/await`?**
Ler arquivo e fazer requisição levam tempo. O `await` espera o resultado sem travar o servidor, que continua atendendo outras requisições nesse meio-tempo.

**O que é `express.static`?**
É o middleware que entrega os arquivos da pasta `public` como estão, sem precisar de uma rota para cada um.

**O que é `express.json()`?**
Ele lê o corpo da requisição POST, que chega como texto JSON, e transforma em objeto no `req.body`.

**Por que `201` e não `200` no contato?**
`201 Created` indica que um recurso novo foi criado: a mensagem gravada.

**Onde entra a LGPD?**
- O checkbox de consentimento é obrigatório, e o servidor recusa o envio sem ele.
- Só pedimos os dados necessários: nome e telefone.
- Registramos que houve consentimento (`consentimentoLGPD`).
- Falta: política de privacidade, HTTPS e prazo de exclusão dos dados.

**Por que não usar banco de dados?**
O checkpoint permite arquivo local até o item 8. Como toda leitura e gravação passa pelas funções `lerJSON`/`salvarJSON`, trocar por um banco depois muda só essas funções.

**Usaram IA?**
Respondam com sinceridade e mostrem que entendem o código. Os comentários no `server.js` e nos arquivos JS explicam cada parte.

---

## 6. Pendências conhecidas

- **Endereços e horários das unidades:** o JSON está com "a confirmar" e um horário de exemplo. É preciso pegar os dados reais com a clínica. Os WhatsApp são os mesmos da página atual no Keepo.
- **Mantena fica em Minas Gerais** (não no ES, como estava no Trabalho 2). No JSON já está como MG.
- Os mapas são buscados pelo nome da cidade. Com o endereço real, o mapa fica exato.
- O `contatos.json` é zerado manualmente (`[]`) antes da apresentação.
