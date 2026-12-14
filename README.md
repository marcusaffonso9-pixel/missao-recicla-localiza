# Missão Recicla: Localiza Urbanismo

Jogo web 2D de plataforma desenvolvido para o **Programa Localiza Recicla** (Localiza Urbanismo × **CicloTrash** × Cooperativa Beija-Flor).

- **Link público:** https://marcusaffonso9-pixel.github.io/missao-recicla-localiza/
- **Painel Admin:** https://marcusaffonso9-pixel.github.io/missao-recicla-localiza/#admin (ou clique na engrenagem ⚙️ no canto superior direito da tela inicial)
- **QR Code para cartaz/WhatsApp:** `qrcode-missao-recicla.png`

---

## Como configurar o Ranking Online (Supabase gratuito)

Enquanto as chaves do Supabase não forem preenchidas, o jogo já funciona em **modo teste local** (`localStorage`). Para ativar o ranking compartilhado entre todos os celulares na semana oficial:

1. Crie um projeto gratuito em [supabase.com](https://supabase.com).
2. No menu **SQL Editor**, cole e execute todo o conteúdo de [`supabase-schema.sql`](./supabase-schema.sql).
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

1. Acesse `/#admin` diretamente **ou** toque **5 vezes rápidas** no selo laranja `"LOCALIZA RECICLA · CICLOTRASH"` no topo da tela inicial (a engrenagem não fica visível ao público).
2. Digite a senha configurada em `config.js` (padrão forte: `CicloTrash#Localiza2026!`).
3. No painel você pode:
   - Ver total de participantes, partidas, itens coletados e a tabela de acertos por pergunta do quiz (ordenadas da menor % de acerto para a maior, pronta para o Slide 12 da apresentação).
   - Exportar **3 CSVs** (compatíveis com Excel em português):
     - `missao-recicla-ranking-geral.csv`
     - `missao-recicla-participantes-partidas.csv`
     - `missao-recicla-acertos-quiz.csv`
   - **Zerar ranking e estatísticas** antes de iniciar a semana oficial de jogo.
