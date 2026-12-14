/**
 * Gerador de Card de Compartilhamento (Story 1080x1920) — Missão Recicla: Localiza Urbanismo
 * Identidade CicloTrash / Rastilho: foto estilizada (ou avatar), nome, área, posição,
 * pontuação, estrelas, selo meta 800 pts, números reais e QR code + link.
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
    rank,
    stars,
    items,
    bossDefeated,
    photoUrl,
    avatarUrl,
  }) {
    const W = 1080;
    const H = 1920;
    const canvas = document.createElement('canvas');
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext('2d');

    // Fundo CicloTrash / Rastilho (verde-escuro com faixas diagonais vibrantes)
    ctx.fillStyle = '#273E24';
    ctx.fillRect(0, 0, W, H);

    // Formas geométricas dinâmicas no fundo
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
    roundRect(ctx, W / 2 - 330, 86, 660, 62, 31);
    ctx.fill();
    ctx.fillStyle = '#FFFDE8';
    ctx.font = '800 28px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('LOCALIZA RECICLA  ·  CICLOTRASH', W / 2, 118);

    // Título principal
    ctx.font = '400 108px "Anton", Impact, sans-serif';
    ctx.fillStyle = '#FFFDE8';
    ctx.fillText('MISSÃO RECICLA', W / 2, 245);
    ctx.font = '800 34px "Plus Jakarta Sans", sans-serif';
    ctx.fillStyle = '#C8CE4A';
    ctx.fillText('LOCALIZA URBANISMO', W / 2, 320);

    // Moldura circular estilizada com foto do jogador (ou avatar escolhido)
    const cx = W / 2;
    const cy = 560;
    const radius = 175;

    // Halo laranja/lima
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
        // Cover circular para foto real
        const scale = Math.max((radius * 2) / portraitImg.width, (radius * 2) / portraitImg.height);
        const dw = portraitImg.width * scale;
        const dh = portraitImg.height * scale;
        ctx.drawImage(portraitImg, cx - dw / 2, cy - dh / 2, dw, dh);
      } else {
        // Contain para avatar ilustrado transparente
        const pad = 20;
        const scale = Math.min((radius * 2 - pad) / portraitImg.width, (radius * 2 - pad) / portraitImg.height);
        const dw = portraitImg.width * scale;
        const dh = portraitImg.height * scale;
        ctx.drawImage(portraitImg, cx - dw / 2, cy - dh / 2 + 8, dw, dh);
      }
      ctx.restore();
    }

    // Selo de posição no ranking sobre a borda da foto
    ctx.fillStyle = '#1B198C';
    ctx.strokeStyle = '#C8CE4A';
    ctx.lineWidth = 6;
    roundRect(ctx, cx + 80, cy + 92, 165, 74, 37);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#C8CE4A';
    ctx.font = '400 46px "Anton", Impact, sans-serif';
    ctx.fillText(`#${rank || 1}`, cx + 162, cy + 131);

    // Nome do colaborador e Área
    ctx.fillStyle = '#FFFDE8';
    ctx.font = '400 72px "Anton", Impact, sans-serif';
    const cleanName = String(playerName || 'Jogador').toUpperCase().slice(0, 24);
    ctx.fillText(cleanName, cx, 822);

    ctx.fillStyle = '#C8CE4A';
    roundRect(ctx, cx - 230, 864, 460, 52, 26);
    ctx.fill();
    ctx.fillStyle = '#273E24';
    ctx.font = '800 28px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(String(area || 'Localiza Urbanismo').toUpperCase().slice(0, 28), cx, 891);

    // Card creme central com pontuação + métricas
    ctx.fillStyle = '#FFFDE8';
    ctx.strokeStyle = '#FA551D';
    ctx.lineWidth = 8;
    roundRect(ctx, 84, 960, W - 168, 430, 36);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#273E24';
    ctx.font = '800 30px "Plus Jakarta Sans", sans-serif';
    ctx.fillText('MINHA PONTUAÇÃO', cx, 1020);

    ctx.fillStyle = '#FA551D';
    ctx.font = '400 154px "Anton", Impact, sans-serif';
    ctx.fillText(`${score} PTS`, cx, 1142);

    // 3 caixinhas: Posição, Estrelas, Recicláveis
    const boxes = [
      { label: 'RANKING', val: `#${rank || 1}` },
      { label: 'ESTRELAS', val: `${stars || 0}/9 ★` },
      { label: 'RECICLÁVEIS', val: `${items || 0}` },
    ];
    const bw = 264;
    const gap = 24;
    const startX = cx - (bw * 3 + gap * 2) / 2;
    boxes.forEach((b, i) => {
      const bx = startX + i * (bw + gap);
      ctx.fillStyle = '#273E24';
      roundRect(ctx, bx, 1236, bw, 118, 22);
      ctx.fill();
      ctx.fillStyle = '#C8CE4A';
      ctx.font = '400 48px "Anton", Impact, sans-serif';
      ctx.fillText(b.val, bx + bw / 2, 1282);
      ctx.fillStyle = '#FFFDE8';
      ctx.font = '800 20px "Plus Jakarta Sans", sans-serif';
      ctx.fillText(b.label, bx + bw / 2, 1328);
    });

    // Selo Meta do Dia ou Chefão Capturado
    if (score >= 800 || bossDefeated) {
      ctx.fillStyle = '#16A34A';
      roundRect(ctx, cx - 320, 1424, 640, 62, 31);
      ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      ctx.font = '800 28px "Plus Jakarta Sans", sans-serif';
      const badgeTxt = score >= 800
        ? 'META DO DIA BATIDA (800+ PTS)!'
        : 'SUPER CHEFÃO CAPTURADO NO CONTÊINER!';
      ctx.fillText(badgeTxt, cx, 1456);
    }

    // Rodapé com QR Code + link + números reais do programa
    ctx.fillStyle = 'rgba(255, 253, 232, 0.1)';
    roundRect(ctx, 84, 1524, W - 168, 290, 28);
    ctx.fill();

    const qrImg = await loadImg('qrcode-missao-recicla.png');
    if (qrImg) {
      ctx.fillStyle = '#FFFDE8';
      roundRect(ctx, 118, 1554, 230, 230, 20);
      ctx.fill();
      ctx.drawImage(qrImg, 130, 1566, 206, 206);
    }

    ctx.textAlign = 'left';
    ctx.fillStyle = '#C8CE4A';
    ctx.font = '400 44px "Anton", Impact, sans-serif';
    ctx.fillText('JOGUE E BATA MEU RECORDE!', 382, 1608);

    ctx.fillStyle = '#FFFDE8';
    ctx.font = '700 26px "Plus Jakarta Sans", sans-serif';
    ctx.fillText('Aponte a câmera para o QR Code ou acesse:', 382, 1664);

    ctx.fillStyle = '#FA551D';
    ctx.font = '800 25px "Plus Jakarta Sans", sans-serif';
    ctx.fillText('marcusaffonso9-pixel.github.io/', 382, 1712);
    ctx.fillText('missao-recicla-localiza', 382, 1746);

    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(255, 253, 232, 0.85)';
    ctx.font = '700 22px "Plus Jakarta Sans", sans-serif';
    ctx.fillText('Programa Localiza Recicla: 65 coletas · 7.583,3 kg desviados · Cooperativa Beija-Flor', cx, 1852);

    const dataUrl = canvas.toDataURL('image/png');
    const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
    return { dataUrl, blob };
  }

  return { generate };
})();
