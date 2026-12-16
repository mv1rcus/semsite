# SemSite

O SemSite é um SaaS feito pra quem vende sites: freelancers e agências.

Em vez de garimpar o Google Maps atrás de cliente, o SemSite encontra negócios locais que ainda não têm site nenhum, gera um site de demonstração pronto pra cada um e te ajuda a fechar a venda pelo WhatsApp.

## Deploy no Cloudflare Workers (wrangler)

Build e deploy pelo CLI:

```bash
npm install
npm run build
npx wrangler deploy --name gg
```

Antes do build, o `.env` local (não versionado) precisa das variáveis
públicas do Supabase, que são embutidas no bundle do navegador:

```
VITE_SUPABASE_URL=https://lwufnkxhrxkwatotuvzg.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=sb_publishable_...
```

Sem elas o deploy sobe, mas o app quebra no navegador ("Missing Supabase
environment variable(s)"). Os segredos do servidor (SUPABASE_SERVICE_ROLE_KEY,
BREVO_API_KEY, LOVABLE_CRON_SECRET etc.) ficam como secrets do worker
(`wrangler secret put`) e persistem entre deploys.

## Como funciona

1. **Ache negócios sem site** — pesquise por cidade e categoria em todo o Brasil e veja só os negócios que ainda não têm presença na web.
2. **Mostre o site pronto** — com um clique, o SemSite monta um site de demonstração pronto pra aquele negócio, com link curto pra enviar.
3. **Feche pelo WhatsApp** — cada negócio já vem com uma mensagem pronta oferecendo o site. Na aba "Meus links" você acompanha o funil de cada lead, quantas vezes o cliente abriu o demo e até quando o link fica no ar.
4. **Tudo grátis** — buscas sem limite, demonstrações, mensagem personalizada e análise, tudo liberado, sem plano pago.

## Google Maps grátis (sem custo)

A lista de leads continua vindo da Overture Maps. O Google entra só no card
do lead, como mapa e ficha de conferência — no botão "Ver no Google Maps":

- **Mapa embutido**: usa o Maps Embed API, que o Google oferece com uso
  ilimitado e sem cobrança, ou o embed de compartilhamento quando não há
  chave configurada. O iframe só carrega depois do clique, para a busca
  continuar leve.
- **Place ID (opcional)**: com `GOOGLE_MAPS_API_KEY` no servidor, o app
  resolve o Place ID do lead com a Places API pedindo **só** `places.id`
  (SKU "Text Search Essentials (IDs Only)", ilimitado e gratuito). Só o
  place_id é guardado em cache — nunca nome, telefone ou endereço vindos do
  Google.
- **O que não é grátis**: telefone, site, avaliação e horário **pela API**
  são campos Enterprise (pagos) e nunca são pedidos. Eles aparecem para o
  vendedor na ficha do Google dentro do mapa, não como dados da API.

Configuração (tudo opcional, ver `.env.example`):

- `VITE_GOOGLE_MAPS_EMBED_API_KEY`: chave do mapa embutido. Restrinja no
  Google Cloud a "Maps Embed API" e aos referenciadores do seu domínio.
- `GOOGLE_MAPS_API_KEY`: chave do servidor, só para o Place ID. Sem ela o
  mapa funciona do mesmo jeito, só sem o pin exato por Place ID.

## Grátis

O SemSite é 100% grátis: todos os recursos liberados para todas as contas, sem plano pago, sem limite de buscas e sem cobrança.

## Links

- **App no ar**: https://gg.semsite.workers.dev/
- **TikTok**: [@semsiteapp](https://www.tiktok.com/@ggsemsite)

---



## Design de demonstrações

Aplique a migração `20261217000000_demo_design.sql` antes do deploy. As demos novas salvam o design uma vez; abrir um link não chama IA. Demos antigas continuam usando a apresentação clássica. Um modelo clássico escolhido explicitamente também não chama IA.

A chamada a Workers AI só deve ser habilitada enquanto a conta estiver no plano Workers Free, que interrompe o serviço ao atingir a cota em vez de cobrar excedentes. Verifique o plano antes de configurar `SEMSITE_AI_FREE_CONFIRMED=true` e volte a desabilitar a integração antes de qualquer mudança de plano. Em produção use o binding `SEMSITE_AI`; não precisa de um novo token. Para testes REST opcionais, use um token dedicado de inferência em `SEMSITE_AI_TOKEN` e o ID da conta em `SEMSITE_AI_ACCOUNT`. Sem configuração, cota ou resposta válida, a demo utiliza um design local e a interface informa que não usou IA. Não passe pelo AI Gateway pago. Fonte: https://developers.cloudflare.com/workers-ai/platform/pricing/.

A foto principal é gerada pelo FLUX.1 [schnell] depois de escolher o design. Aplique também `20261217001000_demo_hero_cache.sql`. A foto fica no bucket privado `demo-hero` do Supabase; há cache por negócio ela nunca é regenerada ao abrir links. É tratada como imagem ilustrativa, não como foto real da empresa. Se a geração estiver indisponível, o app usa mídia ilustrativa de reserva. Foto de reserva de energia solar: [Michael Pointner / Pexels](https://www.pexels.com/photo/solar-panels-at-sunset-18316988/), sob a [licença Pexels](https://www.pexels.com/license/).
