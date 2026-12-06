# Banco Compartilhado na Nuvem (Supabase) & Túnel Público (Cloudflare)

Este guia mostra como conectar o **SIG-Log People** a um banco **PostgreSQL hospedado no Supabase** (evitando que os dados fiquem restritos a uma única máquina) e como expor a aplicação com uma URL pública HTTPS via **Cloudflare Tunnel**.

---

## 1. Conectar ao Supabase (Banco Compartilhado)

1. Acesse [supabase.com](https://supabase.com) e crie um projeto gratuito (*New Project*).
2. Vá em **Connect / Project Settings → Database → Connection string → Session pooler** (porta `5432`, compatível com IPv4 e migrations).
3. Copie a URL e adicione no seu arquivo `.env` local (**nunca** suba o `.env` para o Git):

```env
PERSISTENCE=postgres
DATABASE_URL=postgresql://postgres.<REF>:<SUA_SENHA>@aws-0-<regiao>.pooler.supabase.com:5432/postgres?sslmode=require
POSTGRES_SSLMODE=require
```

> **Dica:** se a senha tiver caracteres especiais (`@`, `#`, `/`), faça *URL-encode* (`@` → `%40`).

4. Suba usando o arquivo Compose do Supabase (ele aplica as migrations `000`–`003` + seeds `001`–`002` direto no Supabase, sem subir Postgres local):

```powershell
docker compose -f docker-compose.supabase.yml up --build -d
```

Ou simplesmente execute o **`INICIAR_E_VALIDAR.bat`**, que detecta automaticamente `DATABASE_URL` no `.env` e escolhe o modo Supabase!

---

## 2. Expor URL Pública via Túnel (`cloudflared`)

Com o sistema rodando em `http://localhost:5005` (com banco local Docker ou Supabase):

1. Instale o Cloudflare Tunnel (uma vez só):
   ```powershell
   winget install Cloudflare.cloudflared
   ```
2. Abra o túnel apontando para a porta `5005`:
   ```powershell
   cloudflared tunnel --url http://localhost:5005
   ```
3. Ele imprimirá uma URL pública `https://<nome>.trycloudflare.com`. Qualquer colega ou avaliador acessa tanto o **Frontend** quanto a **API REST** por esse link enquanto o terminal permanecer aberto.
