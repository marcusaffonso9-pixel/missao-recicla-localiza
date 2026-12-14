/**
 * Arte própria + frames transparentes oficiais (512->256, âncora na base 0.5, 0.97).
 * Paleta CicloTrash / Rastilho. Zero pneu no jogo. Acessível para daltonismo (formas distintas).
 */
window.Sprites = (() => {
  const PALETTE = {
    orange: '#FA551D',
    orangeDark: '#C93D0D',
    greenDark: '#273E24',
    greenMid: '#3C6335',
    lime: '#C8CE4A',
    indigo: '#1B198C',
    cream: '#FFFDE8',
    danger: '#DC2626',
    gold: '#FACC15',
    cyan: '#38BDF8',
    white: '#FFFFFF',
  };

  function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, r);
    ctx.closePath();
  }

  // Pré-carrega os 20 frames transparentes oficiais alinhados pela base (pés em y = 0.97)
  const HERO_POSES = [
    'idle', 'run1', 'run2', 'run3', 'jump', 'duck',
    'duckwalk1', 'duckwalk2', 'duckwalk3', 'duckwalk4',
  ];
  const heroImages = { ze_coleta: {}, maria_latinha: {} };

  ['ze_coleta', 'maria_latinha'].forEach((heroId) => {
    HERO_POSES.forEach((pose) => {
      const img = new Image();
      img.src = `assets/heroes/${heroId}_${pose}.png`;
      heroImages[heroId][pose] = img;
    });
  });

  /**
   * Desenha Zé Coleta ou Maria Latinha com os 20 frames transparentes alinhados pela base,
   * sombra elíptica dinâmica no chão, aura de combo/escudo/ímã e estrelinhas ao bater.
   */
  function drawHero(ctx, heroId, x, y, w, h, groundY, state) {
    const {
      animTime = 0,
      isJumping = false,
      isDucking = false,
      hurtBlink = false,
      celebrating = false,
      comboMult = 1,
      shieldActive = false,
      magnetActive = false,
      dizzyTimer = 0,
      heldItem = null,
    } = state || {};

    const bank = heroImages[heroId] || heroImages.ze_coleta;
    let poseKey = 'run1';
    if (celebrating || isJumping) {
      poseKey = 'jump';
    } else if (isDucking) {
      const duckFrames = ['duckwalk1', 'duckwalk2', 'duckwalk3', 'duckwalk4'];
      poseKey = duckFrames[Math.floor(animTime * 9) % duckFrames.length];
    } else {
      const runFrames = ['run1', 'run2', 'run3', 'run2'];
      poseKey = runFrames[Math.floor(animTime * 10.5) % runFrames.length];
    }

    const img = bank[poseKey];
    const ready = img && img.complete && img.naturalWidth > 0;
    const centerX = x + w / 2;
    const feetY = y + h;
    const jumpHeight = Math.max(0, groundY - feetY);

    // 1. Sombra elíptica sempre no chão — encolhe conforme o pulo sobe
    ctx.save();
    const shadowScale = Math.max(0.35, 1 - jumpHeight / 260);
    ctx.fillStyle = `rgba(28, 38, 26, ${0.32 * shadowScale})`;
    ctx.beginPath();
    ctx.ellipse(centerX, groundY - 2, (isDucking ? w * 0.68 : w * 0.56) * shadowScale, 8 * shadowScale, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    if (hurtBlink && Math.floor(animTime * 16) % 2 === 0) {
      ctx.globalAlpha = 0.45;
    }

    ctx.save();
    ctx.translate(centerX, feetY);

    const visualH = isDucking ? h * 0.58 : h;

    if (magnetActive) {
      ctx.save();
      const mr = 46 + Math.sin(animTime * 12) * 8;
      ctx.strokeStyle = 'rgba(250, 85, 29, 0.72)';
      ctx.lineWidth = 3;
      ctx.setLineDash([8, 6]);
      ctx.beginPath();
      ctx.arc(0, -visualH * 0.5, mr, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    if (comboMult >= 2 && !celebrating) {
      const grad = ctx.createRadialGradient(0, -visualH * 0.5, 8, 0, -visualH * 0.5, h * 0.72);
      grad.addColorStop(0, comboMult >= 4 ? 'rgba(250, 85, 29, 0.42)' : 'rgba(250, 204, 21, 0.36)');
      grad.addColorStop(1, 'rgba(250, 204, 21, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(0, -visualH * 0.5, h * 0.72, 0, Math.PI * 2);
      ctx.fill();
    }

    if (ready) {
      const celebrateHop = celebrating ? Math.abs(Math.sin(animTime * 10)) * 22 : 0;
      const baseSize = h * 1.28;
      if (isDucking) {
        // Agachado DE VERDADE: altura visual = 58% da altura de pé, ancorado pelos pés (0.97)!
        const drawH = baseSize * 0.58;
        const drawW = baseSize * 0.84;
        ctx.drawImage(img, -drawW * 0.5, -drawH * 0.97, drawW, drawH);
      } else {
        ctx.drawImage(img, -baseSize * 0.5, -baseSize * 0.97 - celebrateHop, baseSize, baseSize);
      }
    } else {
      ctx.fillStyle = PALETTE.orange;
      roundRect(ctx, -22, -visualH, 44, visualH, 10);
      ctx.fill();
    }

    if (shieldActive) {
      ctx.save();
      ctx.strokeStyle = PALETTE.cyan;
      ctx.fillStyle = 'rgba(56, 189, 248, 0.18)';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.arc(0, -visualH * 0.52, visualH * 0.68, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    if (dizzyTimer > 0) {
      for (let i = 0; i < 3; i++) {
        const ang = animTime * 8 + (i * Math.PI * 2) / 3;
        const sx = Math.cos(ang) * 22;
        const sy = -visualH - 14 + Math.sin(ang) * 7;
        ctx.fillStyle = PALETTE.gold;
        ctx.beginPath();
        ctx.arc(sx, sy, 4.5, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (comboMult >= 2 && !celebrating) {
      ctx.font = '900 18px "Anton", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = comboMult >= 4 ? '#FA551D' : comboMult === 3 ? '#38BDF8' : PALETTE.gold;
      ctx.strokeStyle = PALETTE.greenDark;
      ctx.lineWidth = 3.5;
      const fy = -visualH - 16 + Math.sin(animTime * 9) * 3;
      const lbl = comboMult >= 4 ? '💥 4X 💥' : comboMult === 3 ? '⚡ 3X ⚡' : '★ 2X ★';
      ctx.strokeText(lbl, 0, fy);
      ctx.fillText(lbl, 0, fy);
    }

    // Item capturado na mão do herói (pronto para LANÇAR de volta no Chefão!)
    if (heldItem) {
      drawCollectible(ctx, heldItem, 16, -visualH * 0.68, 42, animTime);
    }

    ctx.restore();
    ctx.globalAlpha = 1;
  }

  function getHeroAvatar(heroId) {
    const id = heroId === 'maria_latinha' ? 'maria_latinha' : 'ze_coleta';
    return `assets/heroes/${id}_jump.png`;
  }

  /**
   * Desenha recicláveis (+10) e itens especiais (dourado, coracao, ima, escudo).
   * SEM moldura branca retangular — apenas brilho suave + forma arredondada amigável (acessível!).
   */
  function drawCollectible(ctx, type, x, y, size, animTime) {
    const bob = Math.sin(animTime * 5.2 + x * 0.04) * 4.5;
    ctx.save();
    ctx.translate(x + size / 2, y + size / 2 + bob);

    // Itens especiais (Item 10 & Rodada 3 item raro 50-100 pts)
    if (type === 'dourado' || type === 'raro' || type === 'coracao' || type === 'ima' || type === 'escudo') {
      const auraColor =
        type === 'dourado' ? 'rgba(250, 204, 21, 0.65)' :
        type === 'raro' ? 'rgba(45, 212, 191, 0.72)' :
        type === 'coracao' ? 'rgba(244, 63, 94, 0.55)' :
        type === 'ima' ? 'rgba(250, 85, 29, 0.55)' :
        'rgba(56, 189, 248, 0.6)';

      const grad = ctx.createRadialGradient(0, 0, 4, 0, 0, size * 0.75);
      grad.addColorStop(0, auraColor);
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(0, 0, size * 0.75, 0, Math.PI * 2);
      ctx.fill();

      const pulse = 1 + Math.sin(animTime * 9) * 0.08;
      ctx.scale(pulse, pulse);

      if (type === 'raro') {
        // Diamante reciclável raro (50–100 pts!)
        ctx.fillStyle = '#2DD4BF';
        ctx.strokeStyle = PALETTE.greenDark;
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.moveTo(0, -size * 0.42);
        ctx.lineTo(size * 0.34, -size * 0.06);
        ctx.lineTo(0, size * 0.42);
        ctx.lineTo(-size * 0.34, -size * 0.06);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#FFFDE8';
        ctx.font = '900 11px "Anton", sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('RARO', 0, 1);
      } else if (type === 'dourado') {
        // Estrela dourada reciclável +50
        ctx.fillStyle = PALETTE.gold;
        ctx.strokeStyle = '#92400E';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        for (let i = 0; i < 10; i++) {
          const r = i % 2 === 0 ? size * 0.42 : size * 0.2;
          const a = (i * Math.PI) / 5 - Math.PI / 2;
          if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
          else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
        }
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#78350F';
        ctx.font = '900 13px "Anton", sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('+50', 0, 2);
      } else if (type === 'coracao') {
        ctx.fillStyle = '#EF4444';
        ctx.strokeStyle = '#FFFDE8';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(0, 12);
        ctx.bezierCurveTo(-18, -2, -16, -18, 0, -6);
        ctx.bezierCurveTo(16, -18, 18, -2, 0, 12);
        ctx.fill();
        ctx.stroke();
      } else if (type === 'ima') {
        ctx.strokeStyle = PALETTE.orange;
        ctx.lineWidth = 7;
        ctx.beginPath();
        ctx.arc(0, -2, 12, Math.PI, 0, false);
        ctx.lineTo(12, 12);
        ctx.moveTo(-12, -2);
        ctx.lineTo(-12, 12);
        ctx.stroke();
        ctx.fillStyle = '#E2E8F0';
        ctx.fillRect(-16, 8, 8, 6);
        ctx.fillRect(8, 8, 8, 6);
      } else {
        // Escudo
        ctx.fillStyle = PALETTE.cyan;
        ctx.strokeStyle = PALETTE.indigo;
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(0, -16);
        ctx.lineTo(15, -10);
        ctx.lineTo(13, 5);
        ctx.quadraticCurveTo(0, 18, 0, 18);
        ctx.quadraticCurveTo(0, 18, -13, 5);
        ctx.lineTo(-15, -10);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }

      ctx.restore();
      return;
    }

    // Aura suave verde-lima (sem círculo branco sólido!)
    const grad = ctx.createRadialGradient(0, 0, 4, 0, 0, size * 0.65);
    grad.addColorStop(0, 'rgba(200, 206, 74, 0.72)');
    grad.addColorStop(1, 'rgba(200, 206, 74, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(0, 0, size * 0.65, 0, Math.PI * 2);
    ctx.fill();

    const s = size / 48;
    ctx.scale(s, s);

    if (type === 'papel') {
      ctx.fillStyle = '#D7A86E';
      ctx.strokeStyle = '#5C3A18';
      ctx.lineWidth = 2.4;
      roundRect(ctx, -14, -11, 28, 22, 4);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#F3D6A4';
      ctx.fillRect(-14, -3, 28, 5);
      ctx.fillStyle = '#2563EB';
      ctx.fillRect(-5, -11, 10, 8);
    } else if (type === 'pet') {
      ctx.fillStyle = '#38BDF8';
      ctx.strokeStyle = '#075985';
      ctx.lineWidth = 2.4;
      roundRect(ctx, -9, -7, 18, 23, 6);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#0284C7';
      ctx.fillRect(-5, -14, 10, 7);
      ctx.fillStyle = PALETTE.orange;
      ctx.fillRect(-5.5, -17, 11, 5);
      ctx.fillStyle = PALETTE.cream;
      ctx.fillRect(-8, 1, 16, 7);
    } else if (type === 'plastico') {
      ctx.fillStyle = PALETTE.orange;
      ctx.strokeStyle = PALETTE.greenDark;
      ctx.lineWidth = 2.4;
      roundRect(ctx, -11, -8, 22, 22, 6);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = PALETTE.lime;
      ctx.fillRect(-6, -14, 12, 6);
      ctx.fillStyle = PALETTE.cream;
      ctx.fillRect(-8, 0, 16, 6);
    } else if (type === 'vidro') {
      ctx.fillStyle = '#2E7D32';
      ctx.strokeStyle = '#14331A';
      ctx.lineWidth = 2.4;
      roundRect(ctx, -9, -3, 18, 20, 5);
      ctx.fill();
      ctx.stroke();
      ctx.fillRect(-4.5, -16, 9, 13);
      ctx.strokeStyle = '#A7F3D0';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(-4, 0);
      ctx.lineTo(-4, 12);
      ctx.stroke();
    } else {
      ctx.fillStyle = '#E2E8F0';
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = 2.4;
      roundRect(ctx, -10, -13, 20, 26, 5);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = PALETTE.indigo;
      ctx.fillRect(-10, -5, 20, 10);
      ctx.fillStyle = PALETTE.lime;
      ctx.fillRect(-6, -1.5, 12, 3);
    }

    ctx.restore();
  }

  /**
   * Desenha itens NÃO recicláveis (-1 vida): forma pontiaguda de perigo (octógono/losango
   * com borda de alerta) para distinguir imediatamente mesmo para pessoas com daltonismo (Item 14).
   * Zero pneu!
   */
  function drawObstacle(ctx, type, x, y, size, animTime) {
    const pulse = 1 + Math.sin(animTime * 8) * 0.04;
    ctx.save();
    ctx.translate(x + size / 2, y + size / 2);
    ctx.scale(pulse, pulse);

    // Forma geométrica de alerta (losango pontiagudo / estrela de aviso) — distinta dos recicláveis suaves
    ctx.fillStyle = '#2B1618';
    ctx.strokeStyle = PALETTE.danger;
    ctx.lineWidth = 3;
    ctx.beginPath();
    const spikes = 8;
    for (let i = 0; i < spikes * 2; i++) {
      const r = i % 2 === 0 ? size * 0.52 : size * 0.4;
      const a = (i * Math.PI) / spikes + animTime * 0.6;
      if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
      else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    const s = size / 48;
    ctx.scale(s, s);

    if (type === 'comida') {
      ctx.fillStyle = '#EF4444';
      ctx.beginPath();
      ctx.ellipse(0, -8, 9, 4.5, 0, 0, Math.PI * 2);
      ctx.ellipse(0, 8, 9, 4.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#FEF3C7';
      ctx.fillRect(-3.5, -7, 7, 14);
    } else if (type === 'guardanapo') {
      ctx.fillStyle = '#E5E7EB';
      ctx.beginPath();
      ctx.moveTo(-10, -4);
      ctx.lineTo(-4, -11);
      ctx.lineTo(8, -8);
      ctx.lineTo(11, 5);
      ctx.lineTo(0, 11);
      ctx.lineTo(-11, 6);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#92400E';
      ctx.beginPath();
      ctx.arc(-2, -1, 4.5, 0, Math.PI * 2);
      ctx.arc(4, 4, 3, 0, Math.PI * 2);
      ctx.fill();
    } else if (type === 'isopor') {
      ctx.fillStyle = '#F8FAFC';
      ctx.strokeStyle = '#94A3B8';
      ctx.lineWidth = 1.8;
      roundRect(ctx, -11, -7, 22, 14, 3);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#B45309';
      ctx.beginPath();
      ctx.ellipse(1, 0, 5.5, 3.5, 0.3, 0, Math.PI * 2);
      ctx.fill();
    } else if (type === 'pilha') {
      ctx.fillStyle = '#111827';
      ctx.strokeStyle = '#F59E0B';
      ctx.lineWidth = 2;
      roundRect(ctx, -8, -10, 16, 20, 3);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#F59E0B';
      ctx.fillRect(-4, -14, 8, 4);
      ctx.fillStyle = '#FBBF24';
      ctx.beginPath();
      ctx.moveTo(1, -6);
      ctx.lineTo(-4, 1);
      ctx.lineTo(0, 1);
      ctx.lineTo(-1, 8);
      ctx.lineTo(5, -1);
      ctx.lineTo(1, -1);
      ctx.closePath();
      ctx.fill();
    } else {
      ctx.fillStyle = '#374151';
      ctx.strokeStyle = '#9CA3AF';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.ellipse(0, 3, 11, 11, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#EF4444';
      ctx.fillRect(-5, -9, 10, 4);
      ctx.strokeStyle = '#F87171';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(-4, -1);
      ctx.lineTo(4, 7);
      ctx.moveTo(4, -1);
      ctx.lineTo(-4, 7);
      ctx.stroke();
    }

    // Mini ícone "!" no canto superior para leitura imediata (daltonismo)
    ctx.fillStyle = PALETTE.danger;
    ctx.beginPath();
    ctx.arc(14, -14, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    ctx.font = '900 11px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('!', 14, -13.5);

    ctx.restore();
  }

  /**
   * Lixeira/contêiner CicloTrash lançada em arco pelo jogador contra o Super Chefão!
   */
  function drawThrownBin(ctx, x, y, size, angle) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    // Corpo do contêiner verde-escuro com faixa laranja e símbolo reciclável
    ctx.fillStyle = PALETTE.greenDark;
    ctx.strokeStyle = PALETTE.cream;
    ctx.lineWidth = 3;
    roundRect(ctx, -size * 0.45, -size * 0.42, size * 0.9, size * 0.84, 7);
    ctx.fill();
    ctx.stroke();
    // Tampa laranja
    ctx.fillStyle = PALETTE.orange;
    roundRect(ctx, -size * 0.52, -size * 0.54, size * 1.04, size * 0.18, 5);
    ctx.fill();
    ctx.stroke();
    // Símbolo ♻️
    ctx.fillStyle = PALETTE.lime;
    ctx.font = `900 ${Math.round(size * 0.46)}px sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('♻', 0, 4);
    ctx.restore();
  }

  /**
   * Super Chefão do Desperdício:
   * - Barra de HP encolhendo
   * - Pilha de resíduos encolhe e racha a cada golpe de lixeira
   * - Na vitória (captureProgress > 0), é capturado dentro de um contêiner e a tampa fecha!
   */
  function drawBoss(ctx, x, y, w, h, animTime, hitFlash, stunned, hpPct = 100, captureProgress = 0) {
    ctx.save();
    const tiredLevel = hpPct <= 35 ? 2 : hpPct <= 68 ? 1 : 0;
    const wobble = Math.sin(animTime * (tiredLevel === 2 ? 9 : 5)) * (tiredLevel === 2 ? 7 : 5);
    ctx.translate(x + w / 2, y + h);

    // Animação de vitória: contêiner captura a pilha e a tampa fecha!
    if (captureProgress > 0) {
      const p = Math.min(1, captureProgress);
      const cw = w * 0.96;
      const ch = h * 0.82;
      // Sombra
      ctx.fillStyle = 'rgba(0,0,0,0.35)';
      ctx.beginPath();
      ctx.ellipse(0, -4, cw * 0.54, 12, 0, 0, Math.PI * 2);
      ctx.fill();
      // Pilha encolhida entrando no contêiner
      if (p < 0.72) {
        const shrink = Math.max(0.15, 1 - p * 1.15);
        ctx.save();
        ctx.scale(shrink, shrink);
        ctx.fillStyle = '#332A2E';
        ctx.beginPath();
        ctx.arc(0, -ch * 0.65, w * 0.34, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      // Corpo do Contêiner CicloTrash
      ctx.fillStyle = PALETTE.greenDark;
      ctx.strokeStyle = PALETTE.lime;
      ctx.lineWidth = 4;
      roundRect(ctx, -cw / 2, -ch, cw, ch - 4, 12);
      ctx.fill();
      ctx.stroke();
      // Faixa laranja + ♻️
      ctx.fillStyle = PALETTE.orange;
      ctx.fillRect(-cw / 2 + 4, -ch * 0.62, cw - 8, 22);
      ctx.fillStyle = PALETTE.cream;
      ctx.font = '400 18px "Anton", Impact, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('CAPTURADO! ♻️', 0, -ch * 0.62 + 17);
      // Tampa articulada fechando com impacto!
      const lidT = Math.min(1, Math.max(0, (p - 0.35) / 0.4));
      const lidAngle = -1.45 * (1 - lidT);
      ctx.save();
      ctx.translate(cw / 2, -ch);
      ctx.rotate(lidAngle);
      ctx.fillStyle = PALETTE.orange;
      ctx.strokeStyle = PALETTE.cream;
      ctx.lineWidth = 3.5;
      roundRect(ctx, -cw - 6, -18, cw + 12, 20, 6);
      ctx.fill();
      ctx.stroke();
      ctx.restore();

      ctx.restore();
      return;
    }

    // Barra de vida do Chefão encolhendo acima da cabeça
    const barW = w * 0.94;
    const barH = 14;
    const barY = -h - 28;
    ctx.fillStyle = 'rgba(28, 38, 26, 0.88)';
    roundRect(ctx, -barW / 2 - 3, barY - 3, barW + 6, barH + 6, 8);
    ctx.fill();
    ctx.fillStyle = '#3F3439';
    roundRect(ctx, -barW / 2, barY, barW, barH, 6);
    ctx.fill();
    const fillW = Math.max(0, (barW * Math.max(0, Math.min(100, hpPct))) / 100);
    ctx.fillStyle = hpPct > 50 ? PALETTE.orange : hpPct > 25 ? PALETTE.gold : '#EF4444';
    if (fillW > 0) {
      roundRect(ctx, -barW / 2, barY, fillW, barH, 6);
      ctx.fill();
    }
    ctx.fillStyle = '#FFFDE8';
    ctx.font = '800 11px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`CHEFÃO HP ${Math.round(hpPct)}%`, 0, barY - 6);

    if (hitFlash > 0) {
      ctx.filter = 'brightness(1.85)';
    }

    // Sombra
    const pileScale = 0.68 + 0.32 * (Math.max(0, hpPct) / 100);
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath();
    ctx.ellipse(0, -4, w * 0.52 * pileScale, 12, 0, 0, Math.PI * 2);
    ctx.fill();

    // Pilha encolhe visivelmente a cada golpe!
    ctx.scale(pileScale, pileScale);

    ctx.fillStyle = '#332A2E';
    ctx.strokeStyle = PALETTE.orange;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(-w * 0.48, -8);
    ctx.quadraticCurveTo(-w * 0.52, -h * 0.5, -w * 0.34, -h * 0.78 + wobble);
    ctx.quadraticCurveTo(-w * 0.1, -h * 1.02 + wobble, 0, -h * 0.94 + wobble);
    ctx.quadraticCurveTo(w * 0.25, -h * 1.02 + wobble, w * 0.38, -h * 0.72 + wobble);
    ctx.quadraticCurveTo(w * 0.52, -h * 0.4, w * 0.48, -8);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#4B3E44';
    ctx.beginPath();
    ctx.arc(-28, -45, 22, 0, Math.PI * 2);
    ctx.arc(26, -38, 24, 0, Math.PI * 2);
    ctx.arc(0, -78 + wobble, 26, 0, Math.PI * 2);
    ctx.fill();

    // Rachaduras na pilha quando já tomou golpes
    if (hpPct < 90) {
      ctx.strokeStyle = PALETTE.lime;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(-24, -120);
      ctx.lineTo(-10, -96);
      ctx.lineTo(-22, -74);
      if (hpPct < 55) {
        ctx.moveTo(22, -110);
        ctx.lineTo(8, -84);
        ctx.lineTo(24, -56);
      }
      ctx.stroke();
    }

    // Rosto + expressões progressivas de cansaço
    ctx.save();
    ctx.translate(-8, -h * 0.58 + wobble);
    if (stunned > 0 || tiredLevel === 2) {
      ctx.strokeStyle = PALETTE.lime;
      ctx.lineWidth = 3.5;
      [-18, 18].forEach((ex) => {
        ctx.beginPath();
        ctx.moveTo(ex - 7, -6);
        ctx.lineTo(ex + 7, 6);
        ctx.moveTo(ex + 7, -6);
        ctx.lineTo(ex - 7, 6);
        ctx.stroke();
      });
      ctx.fillStyle = '#111';
      ctx.beginPath();
      ctx.ellipse(0, 24, 16, 10, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#FB7185';
      ctx.beginPath();
      ctx.ellipse(2, 31, 7, 6, 0, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillStyle = PALETTE.orange;
      ctx.beginPath();
      ctx.arc(-18, 0, 10, 0, Math.PI * 2);
      ctx.arc(18, 0, 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = PALETTE.cream;
      ctx.beginPath();
      ctx.arc(-20, 0, 4, 0, Math.PI * 2);
      ctx.arc(16, 0, 4, 0, Math.PI * 2);
      ctx.fill();
      if (tiredLevel === 1) {
        ctx.fillStyle = '#332A2E';
        ctx.fillRect(-30, -12, 24, 9);
        ctx.fillRect(6, -12, 24, 9);
      } else {
        ctx.strokeStyle = '#111';
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.moveTo(-30, -14);
        ctx.lineTo(-8, -6);
        ctx.moveTo(30, -14);
        ctx.lineTo(8, -6);
        ctx.stroke();
      }
      ctx.strokeStyle = PALETTE.lime;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(-24, 24);
      ctx.lineTo(-12, 16);
      ctx.lineTo(0, 26);
      ctx.lineTo(12, 16);
      ctx.lineTo(24, 24);
      ctx.stroke();
    }

    if (tiredLevel >= 1) {
      const dropY = ((animTime * 40) % 24) - 24;
      ctx.fillStyle = PALETTE.cyan;
      ctx.beginPath();
      ctx.arc(-34, dropY, 4.5, 0, Math.PI * 2);
      ctx.arc(36, dropY + 10, 3.8, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    // Braço
    const armAngle = Math.sin(animTime * 6.5) * 0.45;
    ctx.save();
    ctx.translate(-w * 0.36, -h * 0.52);
    ctx.rotate(armAngle);
    ctx.fillStyle = '#3F3439';
    ctx.strokeStyle = PALETTE.orange;
    ctx.lineWidth = 3;
    roundRect(ctx, -32, -10, 36, 20, 10);
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    ctx.restore();
  }

  /**
   * Cenários temáticos com parallax em 3 camadas (Item 13):
   * - Fase 1 (A Sede): céu matinal, placa "SEDE LOCALIZA", contêineres coloridos por material.
   * - Fase 2 (O Caminho da Coleta): céu dourado, skyline, ipês e caminhão da coleta no fundo.
   * - Fase 3 (O Galpão Beija-Flor): banner "GALPÃO BEIJA-FLOR", fardos rotulados e BEIJA-FLOR voando!
   */
  function drawBackground(ctx, bgType, width, height, groundY, scrollX, animTime = 0) {
    if (bgType === 'sede') {
      // Camada 1: Céu matinal limpo + nuvens suaves
      const sky = ctx.createLinearGradient(0, 0, 0, groundY);
      sky.addColorStop(0, '#CFEAF8');
      sky.addColorStop(0.55, '#FFFDE8');
      sky.addColorStop(1, '#E6F1D0');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, width, groundY);

      // Sol
      ctx.fillStyle = 'rgba(250, 85, 29, 0.2)';
      ctx.beginPath();
      ctx.arc(width - 80, 76, 52, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = PALETTE.orange;
      ctx.beginPath();
      ctx.arc(width - 80, 76, 30, 0, Math.PI * 2);
      ctx.fill();

      // Nuvens em parallax bem lento
      const cOff = -(scrollX * 0.08) % 320;
      ctx.fillStyle = 'rgba(255,255,255,0.75)';
      for (let cx = cOff - 320; cx < width + 320; cx += 320) {
        ctx.beginPath();
        ctx.arc(cx + 60, 70, 22, 0, Math.PI * 2);
        ctx.arc(cx + 84, 64, 28, 0, Math.PI * 2);
        ctx.arc(cx + 112, 72, 20, 0, Math.PI * 2);
        ctx.fill();
      }

      // Camada 2: Fachada da Sede Localiza com placa "SEDE LOCALIZA"
      const bOff = -(scrollX * 0.22) % 440;
      for (let bx = bOff - 440; bx < width + 440; bx += 440) {
        ctx.fillStyle = '#DCE5CC';
        roundRect(ctx, bx + 20, groundY - 250, 220, 250, 10);
        ctx.fill();
        ctx.fillStyle = PALETTE.greenDark;
        ctx.fillRect(bx + 20, groundY - 250, 220, 32);
        // Placa "SEDE LOCALIZA"
        ctx.fillStyle = PALETTE.lime;
        ctx.font = '400 18px "Anton", Impact, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('SEDE LOCALIZA', bx + 130, groundY - 228);
        // Janelas
        ctx.fillStyle = '#8FB49B';
        for (let r = 0; r < 3; r++) {
          for (let c = 0; c < 4; c++) {
            ctx.fillRect(bx + 36 + c * 48, groundY - 204 + r * 52, 34, 34);
          }
        }
        // Árvore
        ctx.fillStyle = '#6B4E37';
        ctx.fillRect(bx + 320, groundY - 104, 16, 104);
        ctx.fillStyle = PALETTE.greenMid;
        ctx.beginPath();
        ctx.arc(bx + 328, groundY - 128, 42, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = PALETTE.lime;
        ctx.beginPath();
        ctx.arc(bx + 344, groundY - 140, 20, 0, Math.PI * 2);
        ctx.fill();
      }

      // Camada 3: Contêineres coloridos de reciclagem (Papel, Plástico, Vidro, Metal)
      const binOff = -(scrollX * 0.45) % 420;
      const binColors = [
        { c: '#2563EB', l: 'PAP' },
        { c: '#DC2626', l: 'PLA' },
        { c: '#16A34A', l: 'VID' },
        { c: '#EAB308', l: 'MET' },
      ];
      for (let rx = binOff - 420; rx < width + 420; rx += 420) {
        binColors.forEach((b, idx) => {
          const x = rx + 60 + idx * 32;
          ctx.fillStyle = b.c;
          roundRect(ctx, x, groundY - 46, 26, 46, 4);
          ctx.fill();
          ctx.fillStyle = '#1E293B';
          ctx.fillRect(x - 2, groundY - 50, 30, 6);
          ctx.fillStyle = '#FFFFFF';
          ctx.font = '800 8px sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText(b.l, x + 13, groundY - 20);
        });
      }

      // Piso calçada permeável
      ctx.fillStyle = PALETTE.greenDark;
      ctx.fillRect(0, groundY, width, height - groundY);
      ctx.fillStyle = PALETTE.lime;
      ctx.fillRect(0, groundY, width, 6);
      const tileOff = -(scrollX % 64);
      ctx.fillStyle = 'rgba(255,253,232,0.16)';
      for (let tx = tileOff; tx < width + 64; tx += 64) {
        ctx.fillRect(tx, groundY + 18, 36, 10);
      }
    } else if (bgType === 'caminho') {
      // Fase 2: Fim de tarde dourado em Goiânia + skyline + caminhão da coleta + ipês
      const sky = ctx.createLinearGradient(0, 0, 0, groundY);
      sky.addColorStop(0, '#FDBA74');
      sky.addColorStop(0.55, '#FFEDD5');
      sky.addColorStop(1, '#FFFDE8');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, width, groundY);

      // Camada 1: Skyline
      const sOff = -(scrollX * 0.14) % 300;
      ctx.fillStyle = 'rgba(27, 25, 140, 0.16)';
      for (let sx = sOff - 300; sx < width + 300; sx += 300) {
        ctx.fillRect(sx + 10, groundY - 190, 68, 190);
        ctx.fillRect(sx + 90, groundY - 260, 82, 260);
        ctx.fillRect(sx + 186, groundY - 210, 96, 210);
      }

      // Camada 2: Caminhão da Coleta Quinzenal passando ao fundo
      const truckX = ((width + 260) - ((scrollX * 0.28) % (width + 420))) - 120;
      ctx.save();
      ctx.translate(truckX, groundY - 8);
      // Baú verde CicloTrash
      ctx.fillStyle = PALETTE.greenDark;
      roundRect(ctx, 0, -82, 118, 66, 8);
      ctx.fill();
      ctx.fillStyle = PALETTE.lime;
      ctx.font = '400 14px "Anton", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('COLETA 15 DIAS', 59, -46);
      // Cabine laranja
      ctx.fillStyle = PALETTE.orange;
      roundRect(ctx, 118, -64, 44, 48, 8);
      ctx.fill();
      ctx.fillStyle = '#BAE6FD';
      ctx.fillRect(134, -56, 22, 20);
      // Rodas (do caminhão de fundo — não é item de jogo)
      ctx.fillStyle = '#111827';
      ctx.beginPath();
      ctx.arc(32, -12, 14, 0, Math.PI * 2);
      ctx.arc(138, -12, 14, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // Camada 3: Ipês amarelos e postes
      const pOff = -(scrollX * 0.4) % 300;
      for (let px = pOff - 300; px < width + 300; px += 300) {
        ctx.fillStyle = '#5C4033';
        ctx.fillRect(px + 48, groundY - 102, 14, 102);
        ctx.fillStyle = PALETTE.gold;
        ctx.beginPath();
        ctx.arc(px + 55, groundY - 124, 38, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = PALETTE.lime;
        ctx.beginPath();
        ctx.arc(px + 38, groundY - 112, 20, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#374151';
        ctx.fillRect(px + 210, groundY - 175, 6, 175);
        ctx.fillRect(px + 210, groundY - 175, 28, 5);
      }

      // Asfalto
      ctx.fillStyle = '#24292F';
      ctx.fillRect(0, groundY, width, height - groundY);
      ctx.fillStyle = PALETTE.orange;
      ctx.fillRect(0, groundY, width, 6);
      const dashOff = -(scrollX % 90);
      ctx.fillStyle = PALETTE.lime;
      for (let dx = dashOff; dx < width + 90; dx += 90) {
        ctx.fillRect(dx, groundY + 28, 48, 8);
      }
    } else if (bgType === 'galpao') {
      // Fase 3: Galpão Beija-Flor — banner, fardos rotulados e BEIJA-FLOR voando!
      const bg = ctx.createLinearGradient(0, 0, 0, groundY);
      bg.addColorStop(0, '#1D321B');
      bg.addColorStop(0.5, '#2E4D2B');
      bg.addColorStop(1, '#3F663A');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, width, groundY);

      // Treliça metálica + Banner "GALPÃO BEIJA-FLOR"
      const tOff = -(scrollX * 0.22) % 380;
      ctx.strokeStyle = 'rgba(200, 206, 74, 0.25)';
      ctx.lineWidth = 3;
      for (let tx = tOff - 380; tx < width + 380; tx += 380) {
        ctx.beginPath();
        ctx.moveTo(tx, 54);
        ctx.lineTo(tx + 95, 16);
        ctx.lineTo(tx + 190, 54);
        ctx.lineTo(tx + 285, 16);
        ctx.lineTo(tx + 380, 54);
        ctx.stroke();

        // Banner da Cooperativa
        ctx.fillStyle = PALETTE.orange;
        roundRect(ctx, tx + 80, 62, 220, 42, 8);
        ctx.fill();
        ctx.strokeStyle = PALETTE.cream;
        ctx.lineWidth = 2.5;
        ctx.stroke();
        ctx.fillStyle = PALETTE.cream;
        ctx.font = '400 22px "Anton", Impact, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('GALPÃO BEIJA-FLOR', tx + 190, 91);
      }

      // Fardos de recicláveis com textura e rótulo do material
      const bales = [
        { color: '#D7A86E', band: '#2563EB', label: 'PAPEL' },
        { color: '#7DD3FC', band: '#0369A1', label: 'PET' },
        { color: '#CBD5E1', band: '#1B198C', label: 'LATINHA' },
        { color: '#86EFAC', band: '#166534', label: 'VIDRO' },
      ];
      const bagOff = -(scrollX * 0.36) % 440;
      for (let bx = bagOff - 440; bx < width + 440; bx += 440) {
        bales.forEach((b, idx) => {
          const x = bx + 20 + idx * 104;
          const bh = 86 + (idx % 2) * 18;
          ctx.fillStyle = b.color;
          roundRect(ctx, x, groundY - bh, 86, bh, 8);
          ctx.fill();
          // Faixas de amarração do fardo
          ctx.fillStyle = b.band;
          ctx.fillRect(x, groundY - bh + 22, 86, 18);
          ctx.strokeStyle = 'rgba(0,0,0,0.22)';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(x + 22, groundY - bh);
          ctx.lineTo(x + 22, groundY);
          ctx.moveTo(x + 64, groundY - bh);
          ctx.lineTo(x + 64, groundY);
          ctx.stroke();
          // Rótulo
          ctx.fillStyle = '#FFFFFF';
          ctx.font = '800 11px "Plus Jakarta Sans", sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText(b.label, x + 43, groundY - bh + 35);
        });
      }

      // Beija-flor animado voando pelo galpão! (Item 13)
      const birdX = ((animTime * 95) % (width + 140)) - 70;
      const birdY = 148 + Math.sin(animTime * 4.2) * 24;
      const wingFlap = Math.sin(animTime * 42) * 12;
      ctx.save();
      ctx.translate(birdX, birdY);
      // Asas batendo rápido
      ctx.fillStyle = PALETTE.lime;
      ctx.beginPath();
      ctx.ellipse(-4, -8 + wingFlap * 0.5, 14, 6, -0.5, 0, Math.PI * 2);
      ctx.fill();
      // Corpo turquesa/verde
      ctx.fillStyle = '#2DD4BF';
      ctx.beginPath();
      ctx.ellipse(0, 0, 14, 7, -0.1, 0, Math.PI * 2);
      ctx.fill();
      // Cabeça + bico longo
      ctx.fillStyle = '#0D9488';
      ctx.beginPath();
      ctx.arc(12, -3, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#FFFDE8';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(17, -3);
      ctx.lineTo(29, -1);
      ctx.stroke();
      ctx.restore();

      // Esteira / piso do galpão
      ctx.fillStyle = '#1B2B19';
      ctx.fillRect(0, groundY, width, height - groundY);
      ctx.fillStyle = PALETTE.lime;
      ctx.fillRect(0, groundY, width, 7);
      const rollerOff = -(scrollX % 50);
      ctx.fillStyle = PALETTE.orange;
      for (let rx = rollerOff; rx < width + 50; rx += 50) {
        ctx.beginPath();
        ctx.arc(rx, groundY + 26, 7, 0, Math.PI * 2);
        ctx.fill();
      }
    } else {
      // Arena do Super Chefão — céu noturno índigo/laranja dramático
      const bg = ctx.createLinearGradient(0, 0, 0, groundY);
      bg.addColorStop(0, PALETTE.indigo);
      bg.addColorStop(0.65, '#3E1C5A');
      bg.addColorStop(1, '#FA551D');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, width, groundY);

      ctx.save();
      ctx.globalAlpha = 0.14;
      ctx.fillStyle = PALETTE.lime;
      ctx.beginPath();
      ctx.moveTo(width * 0.18, groundY);
      ctx.lineTo(width * 0.34, 0);
      ctx.lineTo(width * 0.46, 0);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(width * 0.82, groundY);
      ctx.lineTo(width * 0.56, 0);
      ctx.lineTo(width * 0.68, 0);
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      ctx.fillStyle = PALETTE.greenDark;
      ctx.fillRect(0, groundY, width, height - groundY);
      ctx.fillStyle = PALETTE.orange;
      ctx.fillRect(0, groundY, width, 7);
    }
  }

  return {
    PALETTE,
    drawHero,
    getHeroAvatar,
    drawCollectible,
    drawObstacle,
    drawBoss,
    drawThrownBin,
    drawBackground,
  };
})();
