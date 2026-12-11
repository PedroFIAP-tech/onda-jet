# Onda Jet · Central de reservas

Bot de reservas no WhatsApp + painel de gestão do jet ski.

- **Cliente** fala com o bot no WhatsApp: escolhe plano, dia e horário livre, confirma e recebe o Pix.
- **Dúvidas** saem da base de respostas (menu ou IA). Se a pergunta não estiver na base, o bot chama a equipe.
- **Painel** mostra as reservas na hora, alerta quando o cliente precisa de alguém e deixa responder pelo próprio painel.

Stack: Next.js (App Router) · Supabase (Postgres + login) · WhatsApp Cloud API (Meta) · Gemini (opcional) · Vercel.

## Estrutura

```
app/api/whatsapp/route.ts   webhook da API oficial (Meta)
app/api/evolution/route.ts  webhook do modo QR Code (Evolution API)
evolution/                  docker-compose do servidor QR Code + passo a passo
lib/bot.ts                  fluxo do bot (menu, reserva, dúvidas, chamar equipe)
lib/agenda.ts               horários livres e criação da reserva
lib/whatsapp.ts             envio de texto, botões e listas
lib/ia.ts                   IA pra dúvida fora do menu (só responde com a base)
app/painel/...              painel: Hoje, WhatsApp, Respostas e preços
supabase/schema.sql         banco completo + dados iniciais
```

## Passo a passo pra subir (tudo no plano grátis)

### 1. Banco (Supabase)
1. Crie o projeto em supabase.com (região São Paulo).
2. SQL Editor > New query > cole `supabase/schema.sql` > Run.
   Depois, numa query nova, cole `supabase/migrations/002_fotos.sql` > Run (pasta das fotos e assinaturas).
3. Authentication > Users > Add user: crie seu e-mail e senha do painel.
4. Project Settings > API: copie **Project URL**, **anon key** e **service_role key**.

### 2. Vercel
1. vercel.com > Add New > Project > importe este repositório.
2. Em Environment Variables, cadastre tudo do `.env.example` (os valores do WhatsApp você pega no passo 3; dá pra voltar e editar depois).
3. Deploy. Anote a URL (ex.: `https://onda-jet.vercel.app`).

### 3. WhatsApp

**Sem conta na Meta?** Use o modo QR Code (Evolution API): passo a passo em [`evolution/LEIA-ME.md`](evolution/LEIA-ME.md).
O bot é o mesmo; os botões viram menu numerado.

**API oficial (Meta):**
1. developers.facebook.com > Create App > tipo Business > adicione **WhatsApp**.
2. WhatsApp > API Setup: copie o **Phone number ID** e o **token temporário** pra Vercel (`WA_PHONE_NUMBER_ID`, `WA_TOKEN`).
3. Ainda em API Setup, adicione seu número (e o do sócio) como destinatário de teste.
4. WhatsApp > Configuration > Webhook:
   - Callback URL: `https://SEU-SITE.vercel.app/api/whatsapp`
   - Verify token: o mesmo valor de `WA_VERIFY_TOKEN`
   - Clique em Verify and save e depois assine o campo **messages**.
5. Depois de mudar variável na Vercel, faça **Redeploy** pra valer.

### 4. Testar
Mande “oi” pro número de teste. O bot responde com o menu; reserve e veja aparecer em `/painel`.

## Rodar no computador
```bash
npm install
cp .env.example .env.local   # preencha
npm run dev
```
Pra a Meta alcançar o seu computador use um túnel (ex.: `ngrok http 3000`) e coloque a URL do túnel no webhook.

## Observações
- O token temporário da Meta expira em ~24h. Pra deixar fixo: Business Settings > System users > gerar token permanente com `whatsapp_business_messaging`.
- `SUPABASE_SERVICE_ROLE_KEY` nunca vai pro código nem pra print.
- Vercel Hobby é pra uso não comercial: serve pro protótipo. Quando começar a operar de verdade, passe pro plano Pro.
- Fluxo no píer: reserva > Assinar termo (cliente assina com o dedo) > Checklist de saída (fotos, combustível, horímetro; o cronômetro começa) > Checklist de entrada (calcula tempo extra) > Finalizada.
- Financeiro: faturamento, gastos, sua comissão (bruto ou líquido) e parte do dono por período.
- Próxima etapa: recurso “casa”.
