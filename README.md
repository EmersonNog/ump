# UMP Jóquei

PWA da Mocidade Presbiteriana. Os membros informam mensalidades e pagamentos de eventos enviando o comprovante, e a diretoria confere cada envio e marca como **pago** ou **não pago**.

**Stack:** Next.js 16 (App Router) · Tailwind CSS 4 · Supabase (Auth, Postgres com RLS, Storage) · Web Push (VAPID) · service worker próprio (`public/sw.js`).

Tudo cabe nos planos gratuitos: Supabase Free, Vercel Hobby e Web Push sem nenhum serviço pago.

## Funcionalidades

| Membro | Diretoria (admin) |
| --- | --- |
| Início em formato de feed: eventos do calendário e comunicados da diretoria (com o nome de quem publicou), com curtidas, comentários e "Vou / Não vou" | Publicar comunicados (texto + imagem) e moderar comentários |
| Stories da diretoria (24 h, um círculo por admin, anel cinza quando já viu) | Publicar story (foto/arte ou texto com fundo colorido), excluir e ver quem visualizou |
| Mensalidades: valor em aberto, meses do ano, "Pagar agora" | Fila de comprovantes em análise, com contador |
| Cadastro/login, recuperação de senha | Aprovar ou recusar novos cadastros |
| Total em aberto, chave Pix com botão "Copiar" | Conferir comprovante (imagem/PDF), marcar **Pago**, **Não pago** (com motivo) ou voltar para análise |
| Informar pagamento: foto/print/PDF (fotos são comprimidas no aparelho) | Criar eventos e gerar as 12 mensalidades do ano |
| Histórico com status e motivo de recusa; reenviar quando "não pago" | Situação de cada membro por cobrança (quem falta pagar) |
| Pix copia e cola e QR Code com o valor de cada cobrança já preenchido | Aprovar novos cadastros, promover admins, desativar membros |
| Calendário da UMP: vê a programação de cada dia e confirma se vai ou não | Cadastrar, editar e excluir eventos no calendário e ver quem confirmou |

- **O primeiro usuário cadastrado vira administrador automaticamente.** Os demais cadastros ficam **aguardando aprovação**: a pessoa não vê nada até um admin **Aprovar** em *Diretoria → Aprovações* (com contador no menu; os admins recebem notificação de cada novo cadastro). **Recusar** apaga a conta. Em *Membros*, **Desativar** bloqueia o acesso de quem já era membro.
- Nada é cobrado retroativamente de quem entra depois: as mensalidades contam a partir do mês em que o membro se cadastrou, e eventos com vencimento anterior ao dia do cadastro não aparecem para ele. Toda cobrança tem vencimento (obrigatório no banco); nos eventos ele é a data de referência. A data de cadastro é considerada no horário de Brasília. A regra fica em `valeParaMembro` (`src/lib/cobrancas.ts`) e vale igual na tela do membro e nas telas da diretoria.
- A segurança fica no banco (RLS): o membro só vê os próprios pagamentos, comprovantes e ficha; não altera status, cobranças, o próprio papel/situação nem as datas que o sistema usa. Conta inativa não lê nenhuma tabela.
- Trocar a senha logado exige a senha atual (pelo link de "Esqueci minha senha" não precisa). Sair desliga as notificações daquele aparelho.
- O Pix da UMP é fixo, definido em `src/lib/pix.ts` (`PIX_UMP`). Para trocar de conta, substitua o código copia e cola ali e publique. Se o código estiver inválido, o build falha em vez de publicar um Pix errado.

## Rodar localmente

Requisitos: Node 20+ e Docker (para o Supabase local).

```bash
npm install
npm run db:iniciar          # sobe o Supabase local e aplica supabase/migrations
cp .env.example .env.local  # preencha com as chaves exibidas pelo comando acima
npx web-push generate-vapid-keys   # cole as chaves VAPID no .env.local
npm run dev
```

Abra http://localhost:3000 e cadastre-se: você será o admin.

> O service worker roda também em `npm run dev`, mas o cache offline só funciona em produção (`npm run build && npm start`).
> Para testar notificações no celular é preciso HTTPS. Use o deploy ou `next dev --experimental-https`.

## Deploy (gratuito)

1. **Supabase:** crie um projeto em [supabase.com](https://supabase.com) e aplique o banco:
   ```bash
   npx supabase login
   npx supabase link --project-ref SEU_PROJECT_REF
   npx supabase db push
   ```
2. Em **Authentication → URL Configuration**, defina o *Site URL* com o domínio do app e adicione `https://SEU-DOMINIO/auth/callback` em *Redirect URLs*.
3. **Vercel:** importe o repositório e configure as variáveis do `.env.example`: URL e chaves do Supabase (*Project Settings → API Keys*), as chaves VAPID e o `CRON_SECRET` (um texto longo e aleatório).
4. Acesse o site e cadastre a primeira conta, que será a do admin.

> **Projeto sempre ativo:** o Supabase Free pausa projetos com 7 dias de pouco uso. O `vercel.json` agenda o Vercel Cron (gratuito) para chamar `/api/manter-ativo` uma vez por dia. Essa rota faz uma consulta ao banco e só responde a quem envia o `CRON_SECRET`. Para conferir, veja em *Vercel → Settings → Cron Jobs*.

> O e-mail gratuito do Supabase tem limite baixo de envios por hora (confirmação de cadastro e recuperação de senha). Para uma mocidade costuma bastar. Se precisar de mais, configure um SMTP gratuito (por exemplo, Brevo ou Resend) em *Authentication → SMTP*.

## Instalação e notificações

- **Android / Chrome / Edge:** botão "Instalar" no app, ou menu do navegador → *Instalar app*.
- **iPhone (iOS 16.4+):** Safari → Compartilhar → *Adicionar à Tela de Início*. No iPhone, as notificações só funcionam com o app instalado.
- Para ativar, cada pessoa liga a chave em **Perfil → Notificações** (ou na tela *Aguardando aprovação*, para saber quando for aprovada).

Enquanto o app não estiver instalado, ele convida a instalar: um convite que sobe na tela (no primeiro acesso e depois
uma vez por dia de uso), um cartão no fim do feed (o "X" esconde até recarregar) e uma linha em **Perfil**. Os avisos só
param com o app instalado. No iPhone o Safari não informa ao site se o app está na Tela de Início; por isso o app aberto
pelo ícone grava na conta (`profiles.app_instalado_em`), e o Safari para de convidar quem já usa o app instalado.

Quem recebe notificação (só contas **ativas**; desativadas não recebem nada; quem aguarda aprovação recebe só os avisos
da própria conta):

| Notificação | Quando | Quem recebe |
| --- | --- | --- |
| Novo comprovante | Membro envia comprovante | Só admins |
| Novo cadastro aguardando aprovação | Alguém cria conta | Só admins |
| Pagamento confirmado ✅ / não aprovado | Admin marca pago ou não pago | Só o membro dono do pagamento |
| Nova cobrança / Mensalidades do ano | Admin cria cobrança com "avisar" | Todos (membros e admins) |
| Nova programação | Admin cria evento no calendário com "avisar" | Todos (membros e admins) |
| Comunicado da UMP | Admin publica comunicado com "Notificar os membros" | Todos (membros e admins) |
| Atualize sua ficha cadastral | Admin pede atualização das fichas | Todos (membros e admins) |
| Notificações ativadas 🔔 | A pessoa liga as notificações | Só ela (teste) |
| Cadastro aprovado 🎉 | Admin aprova o cadastro | Só a pessoa aprovada |

A notificação vai para o **aparelho**. Ao abrir o app, o aparelho passa a ser da conta logada nele, e **Sair** desliga as
notificações daquele aparelho — assim um aparelho usado antes por um admin não continua recebendo avisos da diretoria.

## Livro financeiro (Admin → Painel financeiro)

Substitui a planilha do livro: totais, entradas e saídas por mês, saldo acumulado, categorias, formas de pagamento,
sócios, conferência (sem categoria, sem forma, possíveis duplicados) e a lista de lançamentos, com filtros e edição.
Comprovante marcado como **pago** entra sozinho no livro (origem "App"); se voltar para análise ou for recusado, sai.
Os demais lançamentos têm origem "Livro" (livro e relatório bancário foram unificados).

**Exportar planilha** e **Relatório PDF** (só diretoria) seguem o ano escolhido no filtro (sem ano = livro completo):

- Planilha `.xlsx` (`/admin/painel/exportar[?ano=AAAA]`): abas *Resumo* (saldo anterior, entradas, saídas, saldo final e
  movimento por mês), *Por categoria* e *Lançamentos* (com saldo acumulado).
- Relatório `.pdf` (`/admin/painel/relatorio[?ano=AAAA]`), para o Conselho: capa, visão geral, evolução do saldo,
  composição por categoria, formas de pagamento e sócios e, no anexo, o movimento mês a mês. Gerado no servidor
  com `@react-pdf/renderer`; as fontes (Inter, licença OFL) ficam em `assets/relatorio/`.

Os dois usam `src/lib/livro.ts`, que lê e consolida o livro (totais, meses, categorias, formas e sócios).

Os dados da planilha não ficam no repositório (ele é público). Para importar (ou trocar pela versão nova da planilha;
os lançamentos do app são mantidos):

```bash
python scripts/importar-livro.py "Ump_Livro_Financeiro.xlsx" --substituir > livro.sql
psql "<url do banco>" -v ON_ERROR_STOP=1 -f livro.sql
```

## Estrutura

```
supabase/migrations/      tabelas, RLS, gatilhos, bucket "comprovantes"
public/sw.js              service worker (offline + push)
scripts/gerar-icones.mjs  gera os ícones do PWA (npm run icones)
src/proxy.ts              sessão Supabase + proteção de rotas
src/lib/                  clientes Supabase, push, formatação, regras de cobrança
src/app/(auth)/           entrar, cadastrar, recuperar e nova senha
src/app/(app)/            início, calendário, pagar, histórico, perfil
src/app/(app)/admin/      comprovantes, cobranças, membros, painel financeiro
src/lib/pix.ts            Pix fixo da UMP + geração do copia e cola com valor
```

Depois de alterar o banco, crie uma nova migration em `supabase/migrations/` e rode `npm run db:tipos`.
