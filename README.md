# Clemensia — CRM para empresa de limpeza

App web (HTML + CSS + JavaScript puro) com banco de dados no **Firebase** (Firestore + Authentication).
Usa o **Vite** só como servidor de desenvolvimento e para empacotar o site na hora de publicar.

---

## Estrutura de pastas

```
clemensia/
├── index.html                 ← só o esqueleto das telas (landing, login, app, portal da equipe)
├── src/
│   ├── main.js                ← ponto de entrada: carrega o CSS e todos os módulos
│   ├── firebase-config.js     ← as chaves do SEU projeto Firebase (preencher)
│   ├── firebase.js            ← conecta no Firebase e define as coleções
│   ├── state.js               ← estado global, status padrão, cores, traduções (EN/ES/PT)
│   ├── router.js              ← navegação entre páginas
│   ├── styles/                ← CSS separado por assunto (main.css importa todos, na ordem)
│   ├── utils/format.js        ← datas, dinheiro, horários, escape de HTML
│   ├── components/            ← peças reutilizáveis: modal, toast, confirmação, fotos de notas
│   ├── data/live-data.js      ← leitura do Firestore (tempo real e consultas)
│   └── features/              ← uma pasta/arquivo por área do app
│       ├── auth.js  demo.js  dashboard.js  clients.js  staff.js
│       ├── settings.js  search.js  csv.js  crew-portal.js
│       ├── schedule/          ← agenda: dia, semana, mês, lista, tarefas
│       └── appointments/      ← agendamento: visualizar, editar, preço, notas, equipe, ações
├── firestore.rules            ← regras de segurança do banco
├── firestore.indexes.json     ← índices que as consultas do app precisam
├── firebase.json              ← configuração de hospedagem/deploy
└── package.json
```

**Onde mexer para…**

| Quero mudar…                         | Arquivo                                           |
|--------------------------------------|---------------------------------------------------|
| Cores / tema escuro                  | `src/styles/base.css`                             |
| Visual da agenda                     | `src/styles/schedule.css` + `src/features/schedule/` |
| Formulário de agendamento            | `src/features/appointments/job-form.js`           |
| Cálculo de preço / imposto           | `src/features/appointments/pricing.js`            |
| Textos do portal da equipe (ES/PT)   | `TRANSLATIONS` em `src/state.js`                  |
| Dados de demonstração                | `src/features/demo.js`                            |

> Os botões no HTML chamam funções pelo nome (`onclick="saveJob()"`). Por isso essas funções
> ficam penduradas em `window.` (ex.: `window.saveJob = ...`). Se criar uma função nova que
> é chamada por um `onclick`, lembre de fazer o mesmo.

---

## Rodando no computador

Precisa do [Node.js](https://nodejs.org) (versão 18 ou mais nova).

```bash
npm install      # uma vez, baixa o Vite e o Firebase
npm run dev      # abre em http://localhost:5173 e recarrega sozinho quando salva
```

Sem preencher o Firebase, dá para testar tudo pelo botão **"Preview as admin"** / **"Preview as crew"** (modo demo, nada é salvo).

---

## Configurando o Firebase (uma vez)

1. Crie um projeto em <https://console.firebase.google.com>.
2. **Build → Firestore Database → Criar banco** (modo produção, região `southamerica-east1` ou `us-east1` se os clientes estão em NY).
3. **Build → Authentication → Sign-in method → E-mail/senha → Ativar.**
4. **Configurações do projeto → Seus apps → Web (`</>`)** → copie o objeto `firebaseConfig` para `src/firebase-config.js`.
5. **Não** crie usuários pelo console: cada empresa nasce pelo script da seção *Empresas e acessos*.
6. Instale a ferramenta de linha de comando e publique regras + índices:
   ```bash
   npm install -g firebase-tools
   firebase login
   firebase use --add          # escolhe o projeto
   firebase deploy --only firestore
   ```

## Empresas e acessos

Cada empresa tem seus dados separados em `companies/{id}/...` e cada login é ligado a uma empresa
por um documento `users/{uid}` (`companyId`, `staffId`, `role`). Sem esse documento, o login não acessa nada.

| Papel            | Pode                                                                        |
|------------------|-----------------------------------------------------------------------------|
| `owner`          | Tudo, inclusive criar/desativar logins da equipe (aba Staff) e mexer em Settings |
| `office manager` | Agenda, clientes, notas e tarefas. Não mexe em pessoas nem em Settings      |
| `cleaner`        | Vê só os próprios jobs do dia; só marca como concluído e lança gorjeta      |

**Nova empresa (só vocês fazem):** baixe a chave em *Configurações do projeto → Contas de serviço →
Gerar nova chave privada*, salve como `scripts/service-account.json` (é secreta, já está no `.gitignore`) e rode:
```bash
npm run create-company -- --company "Nome da Empresa" --name "Nome do Owner" --email owner@email.com --password senha123
```

**Equipe (o owner faz, pelo app):** aba **Staff → + Add Staff**, preenche o e-mail, marca
*"Create a login"* e define uma senha inicial. Desmarcar *Active* bloqueia o acesso; marcar de novo devolve.
Apagar a pessoa tira o acesso, mas o login continua existindo no Firebase Auth (dá para apagar lá à mão).

## Publicando o site

```bash
npm run deploy     # gera a pasta dist/ e sobe para o Firebase Hosting
```
O endereço fica `https://SEU-PROJETO.web.app`.

---

## Trabalhando as duas juntas

**Recomendado: GitHub + VS Code (+ Live Share quando quiserem editar ao mesmo tempo).**

1. Uma de vocês cria um repositório **privado** no GitHub e sobe esta pasta:
   ```bash
   git init
   git add .
   git commit -m "Estrutura inicial"
   git branch -M main
   git remote add origin https://github.com/USUARIO/clemensia.git
   git push -u origin main
   ```
2. Em *Settings → Collaborators*, convide a outra. Ela faz `git clone ...` e `npm install`.
3. Dia a dia: `git pull` antes de começar, `git add . && git commit -m "o que fiz" && git push` ao terminar.
   Mexendo em arquivos diferentes (ex.: uma na agenda, outra em clientes) quase nunca dá conflito —
   essa é a grande vantagem de ter separado tudo.
4. Para editar **ao vivo, no mesmo código, ao mesmo tempo**: extensão **Live Share** no VS Code.
   Uma inicia a sessão e manda o link; a outra entra e as duas digitam juntas (tipo Google Docs).

Sem instalar nada: **GitHub Codespaces** (abre o VS Code no navegador direto do repositório) também funciona com Live Share.

---

## Segurança — importante antes de usar com dados reais

- **Regras do banco:** `firestore.rules` separa as empresas e os papéis (ver *Empresas e acessos*).
  Depois de mudar esse arquivo, rode `firebase deploy --only firestore` — sem isso o banco continua
  com as regras antigas.
- **Dados reais no modo demo:** `src/features/demo.js` tem nomes, telefones, e-mails e endereços que
  parecem de clientes de verdade. O botão "Preview as admin" é público na página inicial — publicado
  na internet, qualquer pessoa veria esses dados. Troque por dados fictícios antes de publicar e
  mantenha o repositório privado.
- **Fotos nas notas:** são salvas como texto dentro do próprio documento do Firestore, e cada documento
  tem limite de **1 MB**. Umas 5–10 fotos numa nota e o salvamento falha. Quando isso incomodar,
  migrar para o **Firebase Storage** (guarda a foto e salva só o link).

## Correções feitas na reorganização

- Menu **Options** da agenda (Create Appointment, Create Task, Export, Import) dava erro e não fazia nada.
- Itens extras digitados no formulário de preço não eram salvos.
- Botão **Done** do seletor de equipe não atualizava o resumo.
