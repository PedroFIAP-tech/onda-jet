# WhatsApp por QR Code (Evolution API)

Liga o bot num WhatsApp comum lendo um QR Code, sem precisar de conta na Meta.
O servidor roda no seu computador (ou numa VM) com Docker e um túnel deixa ele acessível pela internet.

> ⚠️ **Não-oficial.** O WhatsApp pode banir o número. Use um **chip separado**, nunca o número pessoal de ninguém.
> Quando o negócio rodar de verdade, migre pra API oficial (troque `WA_PROVIDER` pra `meta`).

Como funciona:

```
cliente  ->  WhatsApp (chip da Onda Jet)  ->  Evolution (seu PC)  ->  /api/evolution (Vercel)  ->  bot + banco
bot      ->  Evolution (pelo túnel https://xxxx.trycloudflare.com)  ->  WhatsApp do cliente
```

## 1. Instalar o Docker
- Windows ou Mac: instale o **Docker Desktop** (docker.com) e abra ele. No Windows ele pede o WSL 2: aceite e reinicie.
- Confira no terminal: `docker --version`

## 2. Subir o servidor
No terminal, dentro da pasta do projeto:

```bash
cd evolution
cp .env.example .env        # no Windows (PowerShell): copy .env.example .env
```

Abra o `evolution/.env` e troque `AUTHENTICATION_API_KEY` por uma senha grande (ex.: 40 letras e números). Depois:

```bash
docker compose up -d
```

Na primeira vez ele baixa as imagens (alguns minutos). Pra ver se subiu: `docker compose ps` (tudo `running`).

## 3. Pegar o endereço público (túnel)

```bash
docker compose logs tunnel
```

Procure uma linha com `https://alguma-coisa.trycloudflare.com`. Esse é o **EVOLUTION_URL**.
Ele **muda toda vez que o Docker reinicia**: se reiniciar, atualize na Vercel e faça Redeploy.

## 4. Conectar o WhatsApp (QR Code)
1. Abra no navegador do computador: `http://localhost:8080/manager`
2. Entre com a sua `AUTHENTICATION_API_KEY`.
3. Crie uma instância: nome **`ondajet`**, canal **Baileys** (WhatsApp Web).
4. Clique em conectar e leia o QR Code com o celular do chip da Onda Jet
   (WhatsApp > Aparelhos conectados > Conectar aparelho).

## 5. Ligar o webhook
Na instância `ondajet`, abra **Webhook** (em Eventos/Events), ative e preencha:
- **URL:** `https://onda-jet.vercel.app/api/evolution?token=SEU_TOKEN` (invente o `SEU_TOKEN`)
- **Webhook by events:** desligado · **Base64:** desligado
- **Eventos:** marque `MESSAGES_UPSERT`

Se preferir pelo terminal (troque CHAVE e SEU_TOKEN):

```bash
curl -X POST http://localhost:8080/webhook/set/ondajet \
  -H "apikey: CHAVE" -H "Content-Type: application/json" \
  -d '{"webhook":{"enabled":true,"url":"https://onda-jet.vercel.app/api/evolution?token=SEU_TOKEN","webhookByEvents":false,"webhookBase64":false,"events":["MESSAGES_UPSERT"]}}'
```

## 6. Variáveis na Vercel
Settings > Environment Variables:

| Nome | Valor |
|---|---|
| `WA_PROVIDER` | `evolution` |
| `EVOLUTION_URL` | o `https://...trycloudflare.com` do passo 3 |
| `EVOLUTION_API_KEY` | a `AUTHENTICATION_API_KEY` (Secret) |
| `EVOLUTION_INSTANCE` | `ondajet` |
| `EVOLUTION_WEBHOOK_TOKEN` | o mesmo `SEU_TOKEN` do passo 5 (Secret) |
| `GEMINI_API_KEY` | chave do Google AI Studio (opcional, pra IA das dúvidas) |

Depois: **Deployments > ⋯ > Redeploy**.

## 7. Testar
De **outro** celular, mande "oi" pro número do chip. O bot responde com o menu numerado.
Responda `1` pra reservar e siga. A reserva aparece no painel na hora.

## Problemas comuns
- **Bot não responde:** `docker compose ps` (tudo rodando?), o celular do chip tem internet?, o webhook tem o `?token=` igual ao da Vercel?
- **Mudou o endereço do túnel:** atualize `EVOLUTION_URL` na Vercel e faça Redeploy.
- **Desconectou o WhatsApp:** volte no manager e leia o QR de novo.
- **Ver erros do servidor:** `docker compose logs -f api` · **do bot:** Vercel > Logs.
- **Desligar tudo:** `docker compose down` (a conexão fica salva pra próxima).

O PC precisa ficar ligado com o Docker aberto pro bot funcionar. Pra deixar 24h sem o PC, dá pra rodar
o mesmo `docker-compose.yml` numa VM grátis (ex.: Oracle Cloud Free Tier).
