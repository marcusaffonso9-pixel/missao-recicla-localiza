# Missão Recicla: Localiza Urbanismo

Jogo web 2D de plataforma desenvolvido para o **Programa Localiza Recicla** (Localiza Urbanismo × **CicloTrash** × Cooperativa Beija-Flor).

- **Link público:** https://marcusaffonso9-pixel.github.io/missao-recicla-localiza/
- **Painel Admin:** https://marcusaffonso9-pixel.github.io/missao-recicla-localiza/#admin (ou toque 5× no selo `"LOCALIZA RECICLA · CICLOTRASH"` no topo da tela inicial)
- **QR Code para cartaz/WhatsApp:** `qrcode-missao-recicla.png`

---

## Números oficiais do programa (confirmação Cooperativa Beija-Flor — 14/12/2026)

- **68 coletas** em três anos
- **7.840,3 kg** desviados do aterro (**6.770,3 kg** de recicláveis / ~6,8 t + **1.070 kg** de pneus)
- **12,93 t CO₂e** evitadas (**19,3 árvores** equivalentes)
- **41.021 kWh** economizados (**~273 residências** abastecidas por um mês)
- **R$ 1.354,06** de renda estimada à Cooperativa Beija-Flor

---

## Como ativar o Ranking Online e o Admin protegido no servidor (Supabase gratuito)

O código público não contém nenhuma senha administrativa. Para ativar o ranking compartilhado entre todos os celulares e o painel admin protegido no servidor:

1. Crie um projeto gratuito em [supabase.com](https://supabase.com).
2. Abra [`supabase-schema.sql`](./supabase-schema.sql), substitua `'DEFINA_SUA_SENHA_FORTE_AQUI'` pela sua senha secreta pessoal (ela será armazenada apenas como hash `bcrypt` no schema `private`, inacessível pela API pública) e execute o script no **SQL Editor** do Supabase.
3. Em **Project Settings → API**, copie a **Project URL** e a **anon public key**.
4. Abra [`config.js`](./config.js) e preencha:
   ```js
   supabase: {
     url: 'https://SEU-PROJETO.supabase.co',
     anonKey: 'SUA-ANON-KEY',
   },
   ```
5. Faça commit e push para `main` — o GitHub Pages atualiza automaticamente em ~1 minuto.

## Como atualizar a lista de áreas da Localiza Urbanismo

Edite o array `areas` no topo de [`config.js`](./config.js) assim que a Localiza confirmar os nomes oficiais dos setores (mantenha `"Outra"` no final).

## Acesso Admin (Exportar CSV e Zerar Ranking)

1. Acesse `/#admin` diretamente **ou** toque **5 vezes rápidas** no selo laranja `"LOCALIZA RECICLA · CICLOTRASH"` no topo da tela inicial.
2. Digite a senha secreta configurada no Supabase (validada exclusivamente no servidor via RPC `verify_admin_passcode`).
3. No painel você pode exportar **3 CSVs** (`ranking-geral`, `participantes-partidas`, `acertos-quiz`) e **zerar o ranking** via RPC `reset_game_ranking` antes de iniciar a semana oficial.
