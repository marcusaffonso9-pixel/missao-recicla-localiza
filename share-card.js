/**
 * Gerador de Card de Compartilhamento (Story 1080x1920) — Missão Recicla: Localiza Urbanismo
 * Identidade CicloTrash / Rastilho: foto estilizada (ou avatar novo), nome, área, posição real
 * (omitida se desconhecida — nunca inventa #1), pontuação, estrelas, selo lata dourada secreta,
 * números oficiais atualizados e QR code + link.
 */
window.ShareCard = (() => {
  function loadImg(src) {
    return new Promise((resolve) => {
      if (!src) return resolve(null);
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => resolve(img);
      img.onerror = () => resolve(null);
      img.src = src;
    });
  }

  function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, r);
    ctx.closePath();
  }

  async function generate({
    playerName,
    area,
    score,
    rank = null,
    stars = 0,
    items = 0,
    recyclables = 0,
    organics = 0,
    goldenCans = 0,
    bossDefeated = false,
    photoUrl = '',
    avatarUrl = '',
  }) {
    const W = 1080;
    const H = 1920;
    const canvas = document.createElement('canvas');
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext('2d');

    const hasValidRank = Number.isInteger(rank) && rank > 0;

    // Fundo CicloTrash / Rastilho (verde-escuro com faixas diagonais vibrantes)
    ctx.fillStyle = '#273E24';
    ctx.fillRect(0, 0, W, H);

    ctx.fillStyle = 'rgba(250, 85, 29, 0.22)';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(W, 0);
    ctx.lineTo(W, 420);
    ctx.lineTo(0, 620);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = 'rgba(200, 206, 74, 0.14)';
    ctx.beginPath();
    ctx.arc(W - 90, 1460, 420, 0, Math.PI * 2);
    ctx.fill();

    // Moldura externa lima
    ctx.strokeStyle = '#C8CE4A';
    ctx.lineWidth = 14;
    roundRect(ctx, 32, 32, W - 64, H - 64, 44);
    ctx.stroke();

    // Selo topo
    ctx.fillStyle = '#FA551D';
    roundRect(ctx, W / 2 - 330, 82, 660, 62, 31);
    ctx.fill();
    ctx.fillStyle = '#FFFDE8';
    ctx.font = '800 28px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('LOCALIZA RECICLA  ·  CICLOTRASH', W / 2, 114);

    // Lata de destaque sutil no canto superior direito
    const highlightCan = await loadImg('assets/items/destaque_lata.webp');
    if (highlightCan) {
      ctx.save();
      ctx.globalAlpha = 0.9;
      ctx.drawImage(highlightCan, W - 210, 162, 138, 138);
      ctx.restore();
    }

    // Título principal
    ctx.font = '400 108px "Anton", Impact, sans-serif';
    ctx.fillStyle = '#FFFDE8';
    ctx.fillText('MISSÃO RECICLA', W / 2, 238);
    ctx.font = '800 34px "Plus Jakarta Sans", sans-serif';
    ctx.fillStyle = '#C8CE4A';
    ctx.fillText('LOCALIZA URBANISMO', W / 2, 312);

    // Moldura circular estilizada com foto consentida do jogador (ou avatar novo)
    const cx = W / 2;
    const cy = 548;
    const radius = 170;

    ctx.fillStyle = '#FA551D';
    ctx.beginPath();
    ctx.arc(cx, cy, radius + 18, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#FFFDE8';
    ctx.beginPath();
    ctx.arc(cx, cy, radius + 6, 0, Math.PI * 2);
    ctx.fill();

    const portraitImg = await loadImg(photoUrl || avatarUrl);
    if (portraitImg) {
      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, cy, radius, 0, Math.PI * 2);
      ctx.clip();
      ctx.fillStyle = '#FFFDE8';
      ctx.fillRect(cx - radius, cy - radius, radius * 2, radius * 2);
      if (photoUrl) {
        const scale = Math.max((radius * 2) / portraitImg.width, (radius * 2) / portraitImg.height);
        const dw = portraitImg.width * scale;
        const dh = portraitImg.height * scale;
        ctx.drawImage(portraitImg, cx - dw / 2, cy - dh / 2, dw, dh);
      } else {
        const pad = 16;
        const scale = Math.min((radius * 2 - pad) / portraitImg.width, (radius * 2 - pad) / portraitImg.height);
        const dw = portraitImg.width * scale;
        const dh = portraitImg.height * scale;
        ctx.drawImage(portraitImg, cx - dw / 2, cy - dh / 2 + 12, dw, dh);
      }
      ctx.restore();
    }

    // Selo de posição real no ranking (SOMENTE se rank conhecido — nunca inventar #1!)
    if (hasValidRank) {
      ctx.fillStyle = '#1B198C';
      ctx.strokeStyle = '#C8CE4A';
      ctx.lineWidth = 6;
      roundRect(ctx, cx + 78, cy + 88, 165, 74, 37);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#C8CE4A';
      ctx.font = '400 46px "Anton", Impact, sans-serif';
      ctx.fillText(`#${rank}`, cx + 160, cy + 127);
    }

    // Nome do colaborador e Área
    ctx.fillStyle = '#FFFDE8';
    ctx.font = '400 72px "Anton", Impact, sans-serif';
    const cleanName = String(playerName || 'Jogador').toUpperCase().slice(0, 24);
    ctx.fillText(cleanName, cx, 804);

    ctx.fillStyle = '#C8CE4A';
    roundRect(ctx, cx - 240, 846, 480, 52, 26);
    ctx.fill();
    ctx.fillStyle = '#273E24';
    ctx.font = '800 28px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(String(area || 'Localiza Urbanismo').toUpperCase().slice(0, 28), cx, 873);

    // Card creme central com pontuação + métricas
    ctx.fillStyle = '#FFFDE8';
    ctx.strokeStyle = '#FA551D';
    ctx.lineWidth = 8;
    roundRect(ctx, 84, 938, W - 168, 420, 36);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#273E24';
    ctx.font = '800 30px "Plus Jakarta Sans", sans-serif';
    ctx.fillText('MINHA PONTUAÇÃO', cx, 996);

    ctx.fillStyle = '#FA551D';
    ctx.font = '400 150px "Anton", Impact, sans-serif';
    ctx.fillText(`${score} PTS`, cx, 1114);

    // Caixinhas de métricas (se posição desconhecida, exibe só Estrelas e Coletados!)
    const maxStars = (window.GAME_CONFIG && window.GAME_CONFIG.maxStars) || 5;
    const recCount = recyclables || items || 0;
    const boxes = hasValidRank
      ? [
          { label: 'RANKING', val: `#${rank}` },
          { label: 'ESTRELAS', val: `${stars || 0}/${maxStars} ★` },
          { label: 'RECICLÁVEIS', val: `${recCount}` },
        ]
      : [
          { label: 'ESTRELAS', val: `${stars || 0}/${maxStars} ★` },
          { label: 'RECICLÁVEIS', val: `${recCount}` },
        ];

    const bw = boxes.length === 3 ? 264 : 390;
    const gap = 24;
    const startX = cx - (bw * boxes.length + gap * (boxes.length - 1)) / 2;
    boxes.forEach((b, i) => {
      const bx = startX + i * (bw + gap);
      ctx.fillStyle = '#273E24';
      roundRect(ctx, bx, 1192, bw, 112, 22);
      ctx.fill();
      ctx.fillStyle = '#C8CE4A';
      ctx.font = '400 46px "Anton", Impact, sans-serif';
      ctx.fillText(b.val, bx + bw / 2, 1236);
      ctx.fillStyle = '#FFFDE8';
      ctx.font = '800 19px "Plus Jakarta Sans", sans-serif';
      ctx.fillText(b.label, bx + bw / 2, 1280);
    });

    // Linha de 3 frações: ♻️ Recicláveis · 🍌 Orgânicos compostados
    ctx.fillStyle = '#273E24';
    ctx.font = '800 24px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(`♻️ ${recCount} recicláveis  ·  🍌 ${organics || 0} orgânicos`, cx, 1334);

    // Selos de conquista (Lata Dourada Secreta + Meta / Chefão)
    let badgeY = 1392;
    if (goldenCans > 0) {
      ctx.fillStyle = '#FACC15';
      ctx.strokeStyle = '#92400E';
      ctx.lineWidth = 4;
      roundRect(ctx, cx - 350, badgeY, 700, 56, 28);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#273E24';
      ctx.font = '800 26px "Plus Jakarta Sans", sans-serif';
      const canLabel = goldenCans > 1
        ? `★ ${goldenCans} LATAS DOURADAS SECRETAS ENCONTRADAS!`
        : '★ LATA DOURADA SECRETA ENCONTRADA!';
      ctx.fillText(canLabel, cx, badgeY + 29);
      badgeY += 68;
    }

    const goal = (window.GAME_CONFIG && window.GAME_CONFIG.dailyGoal) || 2500;
    if (score >= goal || bossDefeated) {
      ctx.fillStyle = '#16A34A';
      roundRect(ctx, cx - 350, badgeY, 700, 56, 28);
      ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      ctx.font = '800 26px "Plus Jakarta Sans", sans-serif';
      const badgeTxt = bossDefeated && score >= goal
        ? `CHEFÃO CAPTURADO + META ${goal.toLocaleString('pt-BR')}+ PTS!`
        : score >= goal
        ? `META DO DIA BATIDA (${goal.toLocaleString('pt-BR')}+ PTS)!`
        : 'SUPER CHEFÃO CAPTURADO NO CONTÊINER!';
      ctx.fillText(badgeTxt, cx, badgeY + 29);
    }

    // Rodapé com QR Code + link + números oficiais atualizados (14/12/2026)
    ctx.fillStyle = 'rgba(255, 253, 232, 0.1)';
    roundRect(ctx, 84, 1538, W - 168, 276, 28);
    ctx.fill();

    const qrImg = await loadImg('qrcode-missao-recicla.png');
    if (qrImg) {
      ctx.fillStyle = '#FFFDE8';
      roundRect(ctx, 118, 1564, 224, 224, 20);
      ctx.fill();
      ctx.drawImage(qrImg, 130, 1576, 200, 200);
    }

    ctx.textAlign = 'left';
    ctx.fillStyle = '#C8CE4A';
    ctx.font = '400 44px "Anton", Impact, sans-serif';
    ctx.fillText('JOGUE E BATA MEU RECORDE!', 376, 1618);

    ctx.fillStyle = '#FFFDE8';
    ctx.font = '700 25px "Plus Jakarta Sans", sans-serif';
    ctx.fillText('Aponte a câmera para o QR Code ou acesse:', 376, 1672);

    ctx.fillStyle = '#FA551D';
    ctx.font = '800 24px "Plus Jakarta Sans", sans-serif';
    ctx.fillText('marcusaffonso9-pixel.github.io/', 376, 1718);
    ctx.fillText('missao-recicla-localiza', 376, 1752);

    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(255, 253, 232, 0.92)';
    ctx.font = '700 18px "Plus Jakarta Sans", sans-serif';
    ctx.fillText('68 coletas em 3 anos · 6.770,3 kg recicláveis + 1.070 kg pneus = 7.840,3 kg desviados · Beija-Flor', cx, 1852);

    const dataUrl = canvas.toDataURL('image/png');
    const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
    return { dataUrl, blob };
  }

  return { generate };
})();
