/**
 * Sprites & Cenários Oficiais — Missão Recicla: Localiza Urbanismo (Super Rodada)
 * 100% assets novos em WebP transparente/otimizado:
 * - Novos modelos Coletor & Coletora (7 poses cada: idle, run, jump, duck, celebrate, hurt, throw)
 * - Fundos oficiais por trecho (Fachada -> Estação, Avenida + Caminhão, Triagem -> Prensa, Pátio do Chefão)
 * - Chefão Montanha de Rejeito, Blocos Surpresa, Plataformas, Coletáveis (com Lata Dourada), Power-ups e Rejeitos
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

  function loadImg(src) {
    const img = new Image();
    img.src = src;
    return img;
  }

  function isReady(img) {
    return Boolean(img && img.complete && img.naturalWidth > 0);
  }

  function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, r);
    ctx.closePath();
  }

  // 1. Personagens novos (7 poses cada, base-aligned em 512x512)
  const HERO_POSES = ['idle', 'run', 'jump', 'duck', 'celebrate', 'hurt', 'throw'];
  const heroImages = { ze_coleta: {}, maria_latinha: {} };
  ['ze_coleta', 'maria_latinha'].forEach((heroId) => {
    HERO_POSES.forEach((pose) => {
      heroImages[heroId][pose] = loadImg(`assets/heroes/${heroId}_${pose}.webp`);
    });
  });

  // 2. Coletáveis, Power-ups, Rejeitos, Plataformas, Props, Chefão e Fundos
  const itemImages = {
    latinha: loadImg('assets/items/latinha.webp'),
    pet: loadImg('assets/items/pet.webp'),
    plastico: loadImg('assets/items/pet.webp'),
    papel: loadImg('assets/items/papel.webp'),
    vidro: loadImg('assets/items/vidro.webp'),
    lata_dourada: loadImg('assets/items/lata_dourada.webp'),
    dourado: loadImg('assets/items/lata_dourada.webp'),
    raro: loadImg('assets/items/lata_dourada.webp'),
    destaque_lata: loadImg('assets/items/destaque_lata.webp'),
  };

  const powerupImages = {
    ima: loadImg('assets/powerups/ima.webp'),
    escudo: loadImg('assets/powerups/escudo.webp'),
    estrela: loadImg('assets/powerups/estrela.webp'),
    coracao: loadImg('assets/powerups/coracao.webp'),
  };

  const hazardImages = {
    rejeito: loadImg('assets/hazards/rejeito.webp'),
    organico: loadImg('assets/hazards/organico.webp'),
    comida: loadImg('assets/hazards/organico.webp'),
    guardanapo: loadImg('assets/hazards/rejeito.webp'),
    isopor: loadImg('assets/hazards/rejeito.webp'),
    pilha: loadImg('assets/hazards/pilha.webp'),
  };

  const platformImages = {
    cacamba: loadImg('assets/platforms/cacamba.webp'),
    bigbag: loadImg('assets/platforms/bigbag.webp'),
    esteira: loadImg('assets/platforms/esteira.webp'),
    fardos: loadImg('assets/platforms/fardos.webp'),
  };

  const propImages = {
    caminhao: loadImg('assets/props/caminhao.webp'),
    bloco_surpresa: loadImg('assets/props/bloco_surpresa.webp'),
    bloco_surpresa_usado: loadImg('assets/props/bloco_surpresa_usado.webp'),
  };

  const bossImage = loadImg('assets/boss/montanha.webp');

  const bgImages = {
    f1_fachada: loadImg('assets/bg/f1_fachada.webp'),
    f1_estacao: loadImg('assets/bg/f1_estacao.webp'),
    f2_avenida: loadImg('assets/bg/f2_avenida.webp'),
    f3_triagem: loadImg('assets/bg/f3_triagem.webp'),
    f3_prensa: loadImg('assets/bg/f3_prensa.webp'),
    boss_patio: loadImg('assets/bg/boss_patio.webp'),
  };

  function getHeroAvatar(heroId, pose = 'idle') {
    const id = heroId === 'maria_latinha' ? 'maria_latinha' : 'ze_coleta';
    const safePose = HERO_POSES.includes(pose) ? pose : 'idle';
    return `assets/heroes/${id}_${safePose}.webp`;
  }

  /**
   * Desenha o novo Coletor / Coletora com as 7 poses oficiais:
   * - Corrida derivada com bounce + leve inclinação dinâmica (nunca volta ao modelo antigo)
   * - Agachado real (~58% da altura de pé) com leve deslocamento de passo agachado
   * - Pose de arremesso ao LANÇAR no Chefão, dano ao bater e comemoração na vitória
   */
  function drawHero(ctx, heroId, x, y, w, h, groundY, state) {
    const {
      animTime = 0,
      isJumping = false,
      isDucking = false,
      isIdle = false,
      hurtBlink = false,
      celebrating = false,
      comboMult = 1,
      shieldActive = false,
      magnetActive = false,
      starActive = false,
      dizzyTimer = 0,
      throwAnimTimer = 0,
      heldItem = null,
    } = state || {};

    const bank = heroImages[heroId] || heroImages.ze_coleta;
    let poseKey = 'run';
    if (celebrating) {
      poseKey = 'celebrate';
    } else if (throwAnimTimer > 0) {
      poseKey = 'throw';
    } else if (dizzyTimer > 0.52) {
      poseKey = 'hurt';
    } else if (isJumping) {
      poseKey = 'jump';
    } else if (isDucking) {
      poseKey = 'duck';
    } else if (isIdle) {
      poseKey = 'idle';
    } else {
      poseKey = 'run';
    }

    const img = bank[poseKey] || bank.idle;
    const centerX = x + w / 2;
    const feetY = y + h;
    const jumpHeight = Math.max(0, groundY - feetY);
    const visualH = isDucking ? h * 0.58 : h;

    // 1. Sombra elíptica dinâmica no chão
    ctx.save();
    const shadowScale = Math.max(0.35, 1 - jumpHeight / 260);
    ctx.fillStyle = `rgba(22, 32, 20, ${0.36 * shadowScale})`;
    ctx.beginPath();
    ctx.ellipse(centerX, groundY - 2, (isDucking ? w * 0.66 : w * 0.56) * shadowScale, 8 * shadowScale, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    if (hurtBlink && !starActive && Math.floor(animTime * 16) % 2 === 0) {
      ctx.globalAlpha = 0.45;
    }

    ctx.save();
    ctx.translate(centerX, feetY);

    // Aura de Estrela (5s invencível)
    if (starActive) {
      ctx.save();
      const hue = (animTime * 360) % 360;
      const grad = ctx.createRadialGradient(0, -visualH * 0.5, 10, 0, -visualH * 0.5, h * 0.85);
      grad.addColorStop(0, `hsla(${hue}, 95%, 62%, 0.62)`);
      grad.addColorStop(0.6, `hsla(${(hue + 60) % 360}, 95%, 58%, 0.25)`);
      grad.addColorStop(1, 'rgba(250, 204, 21, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(0, -visualH * 0.5, h * 0.85, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Aura de Ímã
    if (magnetActive) {
      ctx.save();
      const mr = 48 + Math.sin(animTime * 12) * 8;
      ctx.strokeStyle = 'rgba(250, 85, 29, 0.8)';
      ctx.lineWidth = 3;
      ctx.setLineDash([8, 6]);
      ctx.beginPath();
      ctx.arc(0, -visualH * 0.5, mr, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Aura de Combo 2x/3x/4x
    if (comboMult >= 2 && !celebrating && !starActive) {
      const grad = ctx.createRadialGradient(0, -visualH * 0.5, 8, 0, -visualH * 0.5, h * 0.72);
      grad.addColorStop(0, comboMult >= 4 ? 'rgba(250, 85, 29, 0.44)' : 'rgba(250, 204, 21, 0.38)');
      grad.addColorStop(1, 'rgba(250, 204, 21, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(0, -visualH * 0.5, h * 0.72, 0, Math.PI * 2);
      ctx.fill();
    }

    // Desenho do sprite (todas as poses já estão alinhadas pela base 0.965 e duck já está em 58%!)
    if (isReady(img)) {
      const baseSize = h * 1.24;
      ctx.save();
      if (celebrating) {
        const hop = Math.abs(Math.sin(animTime * 9)) * 18;
        ctx.translate(0, -hop);
      } else if (poseKey === 'run') {
        // Ciclo de corrida animado a partir da pose nova: bounce + leve inclinação rítmica
        const stride = Math.sin(animTime * 14);
        const hop = Math.abs(stride) * 6.5;
        const lean = 0.03 + stride * 0.045;
        const stretchY = 1 + Math.abs(stride) * 0.03;
        const stretchX = 1 / stretchY;
        ctx.translate(0, -hop);
        ctx.rotate(lean);
        ctx.scale(stretchX, stretchY);
      } else if (poseKey === 'duck') {
        // Andar agachado derivado da pose agachada nova: leve deslocamento horizontal + balanço
        const waddle = Math.sin(animTime * 14);
        ctx.translate(waddle * 3.5, Math.abs(waddle) * 1.5);
        ctx.rotate(waddle * 0.035);
      } else if (poseKey === 'throw') {
        ctx.rotate(0.06);
      } else if (poseKey === 'hurt') {
        ctx.rotate(-0.12);
      }
      ctx.drawImage(img, -baseSize * 0.5, -baseSize * 0.965, baseSize, baseSize);
      ctx.restore();
    } else {
      ctx.fillStyle = PALETTE.orange;
      roundRect(ctx, -22, -visualH, 44, visualH, 10);
      ctx.fill();
    }

    // Bolha do Escudo
    if (shieldActive) {
      ctx.save();
      ctx.strokeStyle = PALETTE.cyan;
      ctx.fillStyle = 'rgba(56, 189, 248, 0.2)';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.arc(0, -visualH * 0.52, visualH * 0.66, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // Estrelinhas tontas ou selo de Combo/Estrela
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
    } else if (starActive && !celebrating) {
      ctx.font = '900 16px "Anton", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = PALETTE.gold;
      ctx.strokeStyle = PALETTE.greenDark;
      ctx.lineWidth = 3.5;
      const fy = -visualH - 16 + Math.sin(animTime * 11) * 3;
      ctx.strokeText('⭐ INVENCÍVEL!', 0, fy);
      ctx.fillText('⭐ INVENCÍVEL!', 0, fy);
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

    // Item reciclável capturado na mão do herói (Chefão)
    if (heldItem) {
      drawCollectible(ctx, heldItem, 16, -visualH * 0.68, 44, animTime);
    }

    ctx.restore();
    ctx.globalAlpha = 1;
  }

  /**
   * Desenha recicláveis e power-ups usando os novos sprites transparentes em WebP.
   * Regra visual absoluta: coletável brilha com anel dourado; power-up vem na bolha brilhante.
   */
  function drawCollectible(ctx, type, x, y, size, animTime) {
    const bob = Math.sin(animTime * 5.2 + x * 0.04) * 4.5;
    const cx = x + size / 2;
    const cy = y + size / 2 + bob;

    ctx.save();
    ctx.translate(cx, cy);

    const isPowerup = type === 'ima' || type === 'escudo' || type === 'estrela' || type === 'coracao';
    const isGolden = type === 'lata_dourada' || type === 'dourado' || type === 'raro';

    // Brilho sutil para destacar do fundo (especialmente lata dourada e power-ups)
    if (isGolden || isPowerup) {
      const auraColor = isGolden
        ? 'rgba(250, 204, 21, 0.62)'
        : type === 'coracao'
        ? 'rgba(244, 63, 94, 0.5)'
        : type === 'ima'
        ? 'rgba(250, 85, 29, 0.5)'
        : type === 'estrela'
        ? 'rgba(250, 204, 21, 0.65)'
        : 'rgba(56, 189, 248, 0.55)';
      const grad = ctx.createRadialGradient(0, 0, 4, 0, 0, size * 0.72);
      grad.addColorStop(0, auraColor);
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(0, 0, size * 0.72, 0, Math.PI * 2);
      ctx.fill();
      const pulse = 1 + Math.sin(animTime * 8) * 0.07;
      ctx.scale(pulse, pulse);
    } else {
      // Halo suave dourado para leitura instantânea no mobile
      const grad = ctx.createRadialGradient(0, 0, 4, 0, 0, size * 0.62);
      grad.addColorStop(0, 'rgba(250, 204, 21, 0.28)');
      grad.addColorStop(1, 'rgba(250, 204, 21, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(0, 0, size * 0.62, 0, Math.PI * 2);
      ctx.fill();
    }

    const img = isPowerup ? powerupImages[type] : itemImages[type] || itemImages.latinha;
    const drawSz = size * (isGolden ? 1.24 : 1.16);
    if (isReady(img)) {
      ctx.drawImage(img, -drawSz / 2, -drawSz / 2, drawSz, drawSz);
    } else {
      ctx.fillStyle = isGolden ? PALETTE.gold : PALETTE.lime;
      ctx.beginPath();
      ctx.arc(0, 0, size * 0.4, 0, Math.PI * 2);
      ctx.fill();
    }

    // Estrelinha piscante na lata dourada secreta
    if (isGolden) {
      const sp = 0.7 + Math.sin(animTime * 11) * 0.3;
      ctx.fillStyle = `rgba(255, 253, 232, ${sp})`;
      ctx.font = '900 13px "Anton", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('★', size * 0.38, -size * 0.32);
    }

    ctx.restore();
  }

  /**
   * Desenha rejeitos/obstáculos (saco bravo, orgânico flutuante, pilha em arco)
   * usando os novos assets com halo vermelho (nunca brilham com anel dourado).
   */
  function drawObstacle(ctx, type, x, y, size, animTime) {
    const cx = x + size / 2;
    const cy = y + size / 2;
    const wobble = Math.sin(animTime * 7 + x * 0.03) * 0.06;

    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(wobble);

    // Halo vermelho de perigo discreto (reforça distinção cor + forma)
    const grad = ctx.createRadialGradient(0, 0, 6, 0, 0, size * 0.65);
    grad.addColorStop(0, 'rgba(220, 38, 38, 0.34)');
    grad.addColorStop(1, 'rgba(220, 38, 38, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(0, 0, size * 0.65, 0, Math.PI * 2);
    ctx.fill();

    const img = hazardImages[type] || hazardImages.rejeito;
    const drawSz = size * 1.18;
    if (isReady(img)) {
      ctx.drawImage(img, -drawSz / 2, -drawSz / 2, drawSz, drawSz);
    } else {
      ctx.fillStyle = PALETTE.danger;
      roundRect(ctx, -size * 0.42, -size * 0.42, size * 0.84, size * 0.84, 8);
      ctx.fill();
    }

    ctx.restore();
  }

  /**
   * Plataformas das fases (caçamba, big bag, esteira, fardos) — rota alta com recompensa!
   */
  function drawPlatform(ctx, plat, animTime) {
    const img = platformImages[plat.style] || platformImages.cacamba;
    ctx.save();

    // Sombra sutil sob a plataforma
    ctx.fillStyle = 'rgba(20, 30, 18, 0.28)';
    roundRect(ctx, plat.x + 6, plat.y + plat.h - 4, plat.w - 12, 10, 5);
    ctx.fill();

    if (isReady(img)) {
      ctx.drawImage(img, plat.x, plat.y, plat.w, plat.h);
    } else {
      ctx.fillStyle = PALETTE.orange;
      roundRect(ctx, plat.x, plat.y, plat.w, plat.h, 8);
      ctx.fill();
      ctx.strokeStyle = PALETTE.greenDark;
      ctx.lineWidth = 3;
      ctx.stroke();
    }

    // Destaque sutil no topo pisável + setas se for esteira móvel
    ctx.fillStyle = 'rgba(200, 206, 74, 0.65)';
    ctx.fillRect(plat.x + 8, plat.y + 1, plat.w - 16, 3);

    if (plat.style === 'esteira') {
      ctx.fillStyle = 'rgba(255, 253, 232, 0.72)';
      ctx.font = '800 11px sans-serif';
      const offset = (animTime * 40) % 24;
      for (let gx = plat.x + 16 + offset; gx < plat.x + plat.w - 16; gx += 24) {
        ctx.fillText('▸', gx, plat.y + plat.h * 0.56);
      }
    }

    ctx.restore();
  }

  /**
   * Bloco surpresa laranja (chroma-keyed) — muda para cinza/usado após bater por baixo!
   */
  function drawSurpriseBlock(ctx, block, animTime) {
    const bump = block.bumpOffset || 0;
    const cx = block.x + block.size / 2;
    const cy = block.y + block.size / 2 - bump;
    const pulse = block.used ? 1 : 1 + Math.sin(animTime * 6) * 0.04;

    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(pulse, pulse);

    if (!block.used) {
      const grad = ctx.createRadialGradient(0, 0, 6, 0, 0, block.size * 0.78);
      grad.addColorStop(0, 'rgba(250, 204, 21, 0.55)');
      grad.addColorStop(1, 'rgba(250, 204, 21, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(0, 0, block.size * 0.78, 0, Math.PI * 2);
      ctx.fill();
    }

    const img = block.used ? propImages.bloco_surpresa_usado : propImages.bloco_surpresa;
    const drawSz = block.size * 1.12;
    if (isReady(img)) {
      ctx.drawImage(img, -drawSz / 2, -drawSz / 2, drawSz, drawSz);
    } else {
      ctx.fillStyle = block.used ? '#64748B' : PALETTE.orange;
      roundRect(ctx, -block.size / 2, -block.size / 2, block.size, block.size, 10);
      ctx.fill();
    }

    ctx.restore();
  }

  /**
   * Checkpoint visual no meio da fase (bandeira lima desenhada em código)
   */
  function drawCheckpoint(ctx, cp, groundY, animTime) {
    const x = cp.x;
    const poleH = 112;
    const topY = groundY - poleH;

    ctx.save();
    // Base do mastro
    ctx.fillStyle = PALETTE.greenDark;
    roundRect(ctx, x - 12, groundY - 10, 24, 10, 4);
    ctx.fill();

    // Mastro
    ctx.fillStyle = '#E2E8F0';
    ctx.strokeStyle = PALETTE.greenDark;
    ctx.lineWidth = 2.5;
    ctx.fillRect(x - 3, topY, 6, poleH - 8);
    ctx.strokeRect(x - 3, topY, 6, poleH - 8);

    // Esfera topo
    ctx.fillStyle = cp.triggered ? PALETTE.orange : PALETTE.lime;
    ctx.beginPath();
    ctx.arc(x, topY, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Bandeira ondulando
    const wave = Math.sin(animTime * 7) * 4;
    ctx.fillStyle = cp.triggered ? '#16A34A' : PALETTE.lime;
    ctx.strokeStyle = PALETTE.greenDark;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(x + 3, topY + 6);
    ctx.lineTo(x + 68, topY + 18 + wave);
    ctx.lineTo(x + 3, topY + 38);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = cp.triggered ? '#FFFDE8' : PALETTE.greenDark;
    ctx.font = '800 10px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(cp.triggered ? 'SALVO!' : 'META', x + 9, topY + 25 + wave * 0.35);
    ctx.restore();
  }

  /**
   * Fundos oficiais com enquadramento sem distorção (cenários quadrados 1280x1280),
   * transição suave entre trechos, parallax em 2 camadas e leve escurecimento para legibilidade mobile.
   */
  function drawScrollingSquareBg(ctx, img, W, H, groundY, scrollOffset, alpha = 1) {
    if (!isReady(img) || alpha <= 0.01) return false;
    ctx.save();
    ctx.globalAlpha = alpha;
    // Mantém proporção 1:1 sem distorção, cobrindo do topo (y<=0) até groundY com espelhamento alternado sem emenda!
    const tileSize = Math.max(Math.ceil(groundY / 0.82) + 24, H + 40, 740);
    const destY = Math.min(0, Math.round(groundY - tileSize * 0.82));
    const baseTileIdx = Math.floor(scrollOffset / tileSize);
    const offset = ((scrollOffset % tileSize) + tileSize) % tileSize;
    for (let k = -1; k <= Math.ceil(W / tileSize) + 1; k++) {
      const x = Math.floor(k * tileSize - offset);
      if (x > W + 4 || x + tileSize < -4) continue;
      const tileIdx = baseTileIdx + k;
      const mirror = ((tileIdx % 2) + 2) % 2 === 1;
      if (mirror) {
        ctx.save();
        ctx.translate(x + tileSize, destY);
        ctx.scale(-1, 1);
        ctx.drawImage(img, 0, 0, tileSize + 2, tileSize);
        ctx.restore();
      } else {
        ctx.drawImage(img, x, destY, tileSize + 2, tileSize);
      }
    }
    ctx.restore();
    return true;
  }

  function drawBackground(ctx, bgType, W, H, groundY, scrollX, animTime, subZone = 0, phaseProgress = 0) {
    ctx.save();

    if (bgType === 'boss') {
      const img = bgImages.boss_patio;
      if (isReady(img)) {
        // Cover sem distorção, ancorado na base para enquadrar pátio, montanha e contêiner laranja
        const scale = Math.max(W / img.width, H / img.height);
        const dw = img.width * scale;
        const dh = img.height * scale;
        const dx = (W - dw) * 0.62; // mostra bem o contêiner laranja à direita
        const dy = H - dh;
        ctx.drawImage(img, dx, dy, dw, dh);
      } else {
        ctx.fillStyle = '#3B1E4A';
        ctx.fillRect(0, 0, W, H);
      }
      // Leve scrim de legibilidade
      const scrim = ctx.createLinearGradient(0, 0, 0, groundY);
      scrim.addColorStop(0, 'rgba(18, 16, 38, 0.22)');
      scrim.addColorStop(0.65, 'rgba(18, 16, 38, 0.12)');
      scrim.addColorStop(1, 'rgba(18, 16, 38, 0.22)');
      ctx.fillStyle = scrim;
      ctx.fillRect(0, 0, W, groundY);
    } else if (bgType === 'sede') {
      const slowScroll = scrollX * 0.38;
      // Transição suave da Fachada da Sede -> Estação de Recicláveis
      const blend = Math.max(0, Math.min(1, (phaseProgress - 0.44) / 0.14));
      if (blend < 1) {
        drawScrollingSquareBg(ctx, bgImages.f1_fachada, W, H, groundY, slowScroll, 1);
      }
      if (blend > 0) {
        drawScrollingSquareBg(ctx, bgImages.f1_estacao, W, H, groundY, slowScroll, blend);
      }
      ctx.fillStyle = 'rgba(20, 34, 18, 0.14)';
      ctx.fillRect(0, 0, W, groundY);
    } else if (bgType === 'caminho') {
      const slowScroll = scrollX * 0.42;
      drawScrollingSquareBg(ctx, bgImages.f2_avenida, W, H, groundY, slowScroll, 1);
      ctx.fillStyle = 'rgba(28, 22, 16, 0.14)';
      ctx.fillRect(0, 0, W, groundY);

      // Caminhão de coleta recortado (chroma-keyed) no trecho final de chegada!
      if (phaseProgress >= 0.66 && isReady(propImages.caminhao)) {
        const truckProgress = Math.min(1, (phaseProgress - 0.66) / 0.22);
        const tw = Math.min(W * 0.56, 260);
        const th = tw * (propImages.caminhao.height / propImages.caminhao.width);
        const targetX = W - tw * 0.78;
        const startX = W + 40;
        const tx = startX + (targetX - startX) * truckProgress;
        const bounce = Math.sin(animTime * 10) * 1.5;
        ctx.drawImage(propImages.caminhao, tx, groundY - th + 6 + bounce, tw, th);
      }
    } else {
      // Fase 3: Galpão Beija-Flor (Triagem -> Prensa & Expedição)
      const slowScroll = scrollX * 0.36;
      const blend = Math.max(0, Math.min(1, (phaseProgress - 0.48) / 0.14));
      if (blend < 1) {
        drawScrollingSquareBg(ctx, bgImages.f3_triagem, W, H, groundY, slowScroll, 1);
      }
      if (blend > 0) {
        drawScrollingSquareBg(ctx, bgImages.f3_prensa, W, H, groundY, slowScroll, blend);
      }
      ctx.fillStyle = 'rgba(20, 30, 22, 0.16)';
      ctx.fillRect(0, 0, W, groundY);

      // Beija-flor animado voando no alto do galpão (assinatura da Cooperativa Beija-Flor!)
      const bx = ((animTime * 75) % (W + 140)) - 70;
      const by = Math.round(H * 0.2) + Math.sin(animTime * 5) * 18;
      ctx.save();
      ctx.translate(bx, by);
      const wing = Math.sin(animTime * 34) * 9;
      ctx.fillStyle = '#0D9488';
      ctx.beginPath();
      ctx.ellipse(0, 0, 12, 6, -0.15, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = PALETTE.lime;
      ctx.beginPath();
      ctx.moveTo(-2, -2);
      ctx.lineTo(-14, -12 + wing);
      ctx.lineTo(4, -5);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = PALETTE.orange;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(11, -1);
      ctx.lineTo(22, 1);
      ctx.stroke();
      ctx.restore();
    }

    // Camada frontal do chão jogável (parallax rápido 1.0x para leitura de velocidade e pulo!)
    const groundGrad = ctx.createLinearGradient(0, groundY, 0, H);
    if (bgType === 'boss') {
      groundGrad.addColorStop(0, '#4E3929');
      groundGrad.addColorStop(1, '#2B1F16');
    } else if (bgType === 'caminho') {
      groundGrad.addColorStop(0, '#475569');
      groundGrad.addColorStop(1, '#26303D');
    } else if (bgType === 'galpao') {
      groundGrad.addColorStop(0, '#576054');
      groundGrad.addColorStop(1, '#31382F');
    } else {
      groundGrad.addColorStop(0, '#4E6B47');
      groundGrad.addColorStop(1, '#273E24');
    }
    ctx.fillStyle = groundGrad;
    ctx.fillRect(0, groundY, W, H - groundY);

    // Meio-fio / faixa lima CicloTrash separando o chão claramente
    ctx.fillStyle = PALETTE.lime;
    ctx.fillRect(0, groundY - 2, W, 6);
    ctx.fillStyle = PALETTE.greenDark;
    ctx.fillRect(0, groundY + 4, W, 3);

    // Marcas de movimento no chão
    const dashStep = 72;
    const dashOff = ((scrollX % dashStep) + dashStep) % dashStep;
    ctx.fillStyle = 'rgba(255, 253, 232, 0.28)';
    for (let x = -dashOff; x < W + dashStep; x += dashStep) {
      ctx.fillRect(Math.floor(x), groundY + 24, 34, 6);
    }

    ctx.restore();
  }

  /**
   * Desenha o novo Chefão Montanha de Rejeito (assets/boss/montanha.webp) em 3 atos:
   * - Barra de 7 segmentos de HP visíveis
   * - Encolhe e racha conforme os atos avançam (Ato 2/3)
   * - Ponto fraco brilhante no topo durante Ato 3
   * - Na captura final, desmorona para dentro do contêiner laranja e a tampa fecha!
   */
  function drawBoss(ctx, x, y, w, h, animTime, hitFlash, bossState) {
    const {
      hpSegments = 7,
      maxSegments = 7,
      act = 1,
      weakSpotOpen = false,
      captureProgress = 0,
    } = bossState || {};

    const hpRatio = Math.max(0, Math.min(1, hpSegments / maxSegments));
    const groundY = y + h;

    ctx.save();

    // Captura final: Montanha cai dentro do contêiner laranja e a tampa fecha!
    if (captureProgress > 0) {
      const boxW = w * 1.05;
      const boxH = h * 0.66;
      const boxX = x + (w - boxW) / 2;
      const boxY = groundY - boxH;

      // Parte interna escura do contêiner
      ctx.fillStyle = '#7C2D12';
      roundRect(ctx, boxX, boxY, boxW, boxH, 14);
      ctx.fill();

      // Montanha encolhendo e afundando no contêiner
      const shrink = Math.max(0.08, 1 - captureProgress * 1.15);
      if (shrink > 0.1 && isReady(bossImage)) {
        const mw = w * shrink;
        const mh = h * shrink;
        const sinkY = boxY + boxH * 0.25 + captureProgress * 55;
        ctx.save();
        ctx.beginPath();
        ctx.rect(boxX - 20, 0, boxW + 40, boxY + boxH - 12);
        ctx.clip();
        ctx.drawImage(bossImage, x + (w - mw) / 2, sinkY - mh * 0.6, mw, mh);
        ctx.restore();
      }

      // Frente do contêiner laranja CicloTrash
      ctx.fillStyle = PALETTE.orange;
      ctx.strokeStyle = PALETTE.greenDark;
      ctx.lineWidth = 4;
      roundRect(ctx, boxX, boxY + 12, boxW, boxH - 12, 12);
      ctx.fill();
      ctx.stroke();

      // Símbolo ♻️ no contêiner
      ctx.fillStyle = PALETTE.cream;
      ctx.font = '400 32px "Anton", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('♻️ CAPTURADO!', boxX + boxW / 2, boxY + boxH * 0.64);

      // Tampa fechando em arco (0 -> 0.72 fecha)
      const lidT = Math.min(1, captureProgress / 0.72);
      const lidAngle = -(1 - lidT) * 1.45;
      ctx.save();
      ctx.translate(boxX + boxW, boxY + 12);
      ctx.rotate(lidAngle);
      ctx.fillStyle = PALETTE.greenDark;
      ctx.strokeStyle = PALETTE.lime;
      ctx.lineWidth = 3;
      roundRect(ctx, -boxW - 6, -18, boxW + 12, 22, 8);
      ctx.fill();
      ctx.stroke();
      ctx.restore();

      ctx.restore();
      return;
    }

    // Escala dinâmica conforme HP cai (encolhe gradualmente a cada golpe)
    const scale = 0.72 + hpRatio * 0.28;
    const drawW = w * 1.18 * scale;
    const drawH = h * 1.16 * scale;
    const shakeX = (hitFlash > 0 ? Math.sin(animTime * 65) * 9 : act >= 2 ? Math.sin(animTime * (act === 3 ? 28 : 16)) * (act === 3 ? 3.5 : 1.8) : 0);
    const breatheY = Math.sin(animTime * (act === 3 ? 6.5 : 3.5)) * 4;
    const drawX = x + (w - drawW) / 2 + shakeX;
    const drawY = groundY - drawH * 0.96 + breatheY;

    // Sombra no chão
    ctx.fillStyle = 'rgba(20, 18, 16, 0.42)';
    ctx.beginPath();
    ctx.ellipse(x + w / 2, groundY - 2, drawW * 0.45, 11, 0, 0, Math.PI * 2);
    ctx.fill();

    // Sprite oficial do Chefão Montanha de Rejeito
    if (isReady(bossImage)) {
      ctx.drawImage(bossImage, drawX, drawY, drawW, drawH);
    } else {
      ctx.fillStyle = '#475569';
      roundRect(ctx, drawX, drawY, drawW, drawH, 24);
      ctx.fill();
    }

    // Flash laranja/branco ao receber golpe
    if (hitFlash > 0) {
      ctx.save();
      ctx.globalAlpha = Math.min(0.65, hitFlash * 1.5);
      ctx.fillStyle = '#FFFDE8';
      ctx.beginPath();
      ctx.ellipse(x + w / 2, drawY + drawH * 0.5, drawW * 0.36, drawH * 0.38, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Rachaduras luminosas nos Atos 2 e 3 ("Desmoronamento" / "Fúria")
    if (act >= 2) {
      ctx.save();
      ctx.strokeStyle = act === 3 ? '#FA551D' : '#FACC15';
      ctx.lineWidth = act === 3 ? 3.5 : 2.5;
      ctx.beginPath();
      const cx = x + w / 2 + shakeX;
      const cy = drawY + drawH * 0.46;
      ctx.moveTo(cx - 24, cy - 18);
      ctx.lineTo(cx - 6, cy + 2);
      ctx.lineTo(cx - 18, cy + 26);
      if (act === 3) {
        ctx.moveTo(cx + 22, cy - 12);
        ctx.lineTo(cx + 4, cy + 10);
        ctx.lineTo(cx + 20, cy + 32);
      }
      ctx.stroke();
      ctx.restore();
    }

    // Ponto fraco brilhante no topo no Ato 3!
    if (act === 3 && weakSpotOpen) {
      const wx = x + w / 2 + shakeX;
      const wy = drawY + drawH * 0.14;
      const pulse = 1 + Math.sin(animTime * 16) * 0.16;
      ctx.save();
      ctx.translate(wx, wy);
      ctx.scale(pulse, pulse);
      const grad = ctx.createRadialGradient(0, 0, 3, 0, 0, 30);
      grad.addColorStop(0, 'rgba(250, 204, 21, 0.95)');
      grad.addColorStop(0.55, 'rgba(250, 85, 29, 0.65)');
      grad.addColorStop(1, 'rgba(250, 85, 29, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(0, 0, 30, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = '#FFFDE8';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, 0, 14, 0, Math.PI * 2);
      ctx.stroke();

      ctx.fillStyle = '#FFFDE8';
      ctx.font = '900 12px "Anton", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('CRÍTICO!', 0, -20);
      ctx.restore();
    }

    // Barra de HP em 7 segmentos visíveis acima do Chefão (centralizada sem vazar da borda)
    const barW = Math.min(w + 18, 168);
    const barH = 14;
    const canvasW = (ctx.canvas && ctx.canvas.width) || 420;
    const barX = Math.max(10, Math.min(canvasW - barW - 10, x + (w - barW) / 2));
    const barY = Math.max(18, drawY - 26);
    const segGap = 3;
    const segW = (barW - segGap * (maxSegments - 1)) / maxSegments;

    ctx.fillStyle = 'rgba(28, 38, 26, 0.92)';
    roundRect(ctx, barX - 4, barY - 4, barW + 8, barH + 8, 8);
    ctx.fill();

    for (let s = 0; s < maxSegments; s++) {
      const sx = barX + s * (segW + segGap);
      if (s < hpSegments) {
        ctx.fillStyle = act === 3 ? '#EF4444' : act === 2 ? '#FA551D' : '#C8CE4A';
      } else {
        ctx.fillStyle = 'rgba(255, 253, 232, 0.16)';
      }
      roundRect(ctx, sx, barY, segW, barH, 3);
      ctx.fill();
    }

    // Rótulo do Ato acima da barra de HP
    const actLabels = {
      1: 'ATO 1 · A MONTANHA ACORDA',
      2: 'ATO 2 · DESMORONAMENTO',
      3: 'ATO 3 · FÚRIA DO REJEITO',
    };
    ctx.font = '800 10px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.cream;
    ctx.strokeStyle = PALETTE.greenDark;
    ctx.lineWidth = 3;
    ctx.strokeText(actLabels[act] || '', barX + barW / 2, barY - 8);
    ctx.fillText(actLabels[act] || '', barX + barW / 2, barY - 8);

    ctx.restore();
  }

  return {
    PALETTE,
    getHeroAvatar,
    drawHero,
    drawCollectible,
    drawObstacle,
    drawPlatform,
    drawSurpriseBlock,
    drawCheckpoint,
    drawBackground,
    drawBoss,
  };
})();
