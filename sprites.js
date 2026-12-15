/**
 * Sprites, Animações & VFX Oficiais — Missão Recicla: Localiza Urbanismo (Rodada 8)
 * - Novos modelos Coletor/Coletora: corrida multi-frame (~12fps), super pulo, queda, pouso + poeira,
 *   agachado (58%), dano, preparação+arremesso, aura de Força (níveis 1-3) e brilho de timing crítico
 * - 3 frações vivas e inconfundíveis: Recicláveis (anel dourado + brilho), Orgânicos (anel verde), Rejeitos (halo vermelho + rolando)
 * - Plataformas vivas (esteira rolando, caçamba balançando, big bag respirando) e blocos surpresa evidentes
 * - Mascote Beija-flor guia MAIOR e sempre à frente do herói, com efeito de salvamento
 * - Chefão Cabo de Guerra em 6 poses (escala dinâmica 0,55x–1,30x ancorada no chão), barra de 10 segmentos (20 meios-pontos),
 *   HUD do Cabo de Guerra no topo e clímax inequívoco com tampa do contêiner fechando (container_open -> container_closed)
 * - Fase 3 alinhada à esteira (piso industrial limpo, sem "lava") + fundos vivos em parallax 2 camadas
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
    compost: '#22C55E',
    white: '#FFFFFF',
  };

  const allImages = [];
  function loadImg(src) {
    const img = new Image();
    img.decoding = 'async';
    img.src = src;
    allImages.push(img);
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

  // 1. Personagens novos (100% modelo novo!)
  const HERO_POSES = [
    'idle', 'run', 'run1', 'run2', 'run3', 'run4',
    'jump', 'jump_mid', 'super_jump', 'fall', 'land',
    'duck', 'crouch_prep', 'skid',
    'celebrate', 'hurt', 'hurt_down', 'guard',
    'throw_windup', 'throw', 'push', 'pickup',
  ];
  const heroImages = { ze_coleta: {}, maria_latinha: {} };
  ['ze_coleta', 'maria_latinha'].forEach((heroId) => {
    HERO_POSES.forEach((pose) => {
      heroImages[heroId][pose] = loadImg(`assets/heroes/${heroId}_${pose}.webp`);
    });
  });

  // 2. Recicláveis (anel dourado)
  const itemImages = {
    latinha: loadImg('assets/items/latinha.webp'),
    pet: loadImg('assets/items/pet.webp'),
    plastico: loadImg('assets/items/pet.webp'),
    papel: loadImg('assets/items/papel.webp'),
    vidro: loadImg('assets/items/vidro.webp'),
    lata_dourada: loadImg('assets/items/lata_dourada.webp'),
    destaque_lata: loadImg('assets/items/destaque_lata.webp'),
  };

  // 3. Orgânicos (anel verde — NUNCA machuca e carrega compostagem!)
  const organicImages = {
    banana: loadImg('assets/organics/banana.webp'),
    maca: loadImg('assets/organics/maca.webp'),
    ovo: loadImg('assets/organics/ovo.webp'),
    cafe: loadImg('assets/organics/cafe.webp'),
    folha: loadImg('assets/organics/folha.webp'),
  };

  // 4. Power-ups em bolhas
  const powerupImages = {
    ima: loadImg('assets/powerups/ima.webp'),
    escudo: loadImg('assets/powerups/escudo.webp'),
    estrela: loadImg('assets/powerups/estrela.webp'),
    coracao: loadImg('assets/powerups/coracao.webp'),
  };

  // 5. Rejeitos (halo vermelho — machuca e NÃO vale ponto)
  const hazardImages = {
    rejeito: loadImg('assets/hazards/rejeito.webp'),
    guardanapo: loadImg('assets/hazards/rejeito.webp'),
    organico_sujo: loadImg('assets/hazards/organico.webp'),
    rejeito_aereo: loadImg('assets/hazards/organico.webp'),
    pilha: loadImg('assets/hazards/pilha.webp'),
  };

  // 6. Plataformas
  const platformImages = {
    cacamba: loadImg('assets/platforms/cacamba.webp'),
    bigbag: loadImg('assets/platforms/bigbag.webp'),
    esteira: loadImg('assets/platforms/esteira.webp'),
    fardos: loadImg('assets/platforms/fardos.webp'),
  };

  // 7. Props, Elementos oficiais, VFX e Mascote Beija-flor
  const propImages = {
    caminhao: loadImg('assets/props/caminhao.webp'),
    caminhao_pequeno: loadImg('assets/props/caminhao_pequeno.webp'),
    bloco_surpresa: loadImg('assets/props/bloco_surpresa.webp'),
    bloco_surpresa_usado: loadImg('assets/elements/bloco_usado.webp'),
  };

  const elementImages = {
    checkpoint_flag: loadImg('assets/elements/checkpoint_flag.webp'),
    container_open: loadImg('assets/elements/container_open.webp'),
    container_closed: loadImg('assets/elements/container_closed.webp'),
    compost_bucket: loadImg('assets/elements/compost_bucket.webp'),
    confetti: loadImg('assets/elements/confetti.webp'),
    star_gold: loadImg('assets/elements/star_gold.webp'),
  };

  const vfxImages = {
    dust: loadImg('assets/vfx/dust.webp'),
    sparkle: loadImg('assets/vfx/sparkle.webp'),
    explosion: loadImg('assets/vfx/explosion.webp'),
    compost_bubble: loadImg('assets/vfx/compost_bubble.webp'),
    heart_off: loadImg('assets/vfx/heart_off.webp'),
    star_off: loadImg('assets/vfx/star_off.webp'),
  };

  const birdImages = {
    fly1: loadImg('assets/bird/beijaflor_fly1.webp'),
    fly2: loadImg('assets/bird/beijaflor_fly2.webp'),
    fly3: loadImg('assets/bird/beijaflor_fly3.webp'),
    cheer: loadImg('assets/bird/beijaflor_cheer.webp'),
  };

  // 8. Chefão em 6 poses
  const bossPoses = {
    idle: loadImg('assets/boss/boss_idle.webp'),
    throw: loadImg('assets/boss/boss_throw.webp'),
    windup: loadImg('assets/boss/boss_windup.webp'),
    roar: loadImg('assets/boss/boss_roar.webp'),
    hurt: loadImg('assets/boss/boss_hurt.webp'),
    defeated: loadImg('assets/boss/boss_defeated.webp'),
  };

  // 9. Fundos oficiais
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

  function preloadAll() {
    return Promise.all(
      allImages.map((img) => {
        if (img.complete) return Promise.resolve();
        return new Promise((res) => {
          img.addEventListener('load', res, { once: true });
          img.addEventListener('error', res, { once: true });
        });
      })
    );
  }

  // Pré-decodificação leve dos sprites do Chefão antes do fim da Fase 3 (evita pico na transição!)
  function warmBossAssets() {
    const list = [
      bgImages.boss_patio,
      elementImages.container_open,
      elementImages.container_closed,
      ...Object.values(bossPoses),
    ];
    list.forEach((img) => {
      if (img && typeof img.decode === 'function') {
        img.decode().catch(() => {});
      }
    });
  }

  const RUN_CYCLE = ['run1', 'run2', 'run3', 'run4', 'run2', 'run3'];

  function drawHero(ctx, heroId, x, y, w, h, groundY, state) {
    const {
      animTime = 0,
      runPhase = 0,
      vy = 0,
      isJumping = false,
      isSuperJumping = false,
      isDucking = false,
      isIdle = false,
      landTimer = 0,
      hurtBlink = false,
      celebrating = false,
      comboMult = 1,
      shieldActive = false,
      compostActive = false,
      magnetActive = false,
      starActive = false,
      dizzyTimer = 0,
      throwAnimTimer = 0,
      heldItem = null,
      heldKind = 'collectible',
      forceLevel = 0,
      criticalReady = false,
    } = state || {};

    const bank = heroImages[heroId] || heroImages.ze_coleta;
    let poseKey = 'run1';
    let scaleX = 1;
    let scaleY = 1;
    let extraY = 0;

    // Escala de força no Chefão: Nível 2 = +6%, Nível 3 ("FORÇA TOTAL") = +12%
    const forceScale = forceLevel >= 3 ? 1.12 : forceLevel === 2 ? 1.06 : 1.0;

    if (celebrating) {
      poseKey = 'celebrate';
      extraY = -Math.abs(Math.sin(animTime * 9)) * 16;
    } else if (throwAnimTimer > 0.24) {
      poseKey = 'throw_windup';
      scaleX = 0.96;
      scaleY = 1.03;
    } else if (throwAnimTimer > 0) {
      poseKey = 'throw';
      scaleX = 1.04;
      scaleY = 0.97;
    } else if (dizzyTimer > 0.72) {
      poseKey = 'hurt_down';
    } else if (dizzyTimer > 0.45) {
      poseKey = 'hurt';
    } else if (isJumping) {
      if (isSuperJumping && vy < 120) {
        poseKey = 'super_jump';
        scaleX = 0.94;
        scaleY = 1.07;
      } else if (vy > 110) {
        poseKey = 'fall';
        scaleX = 0.96;
        scaleY = 1.04;
      } else {
        poseKey = 'jump_mid';
        scaleX = 0.95;
        scaleY = 1.06;
      }
    } else if (isDucking) {
      poseKey = 'duck';
      const waddle = Math.sin(animTime * 13);
      scaleX = 1.04;
      scaleY = 0.97;
      extraY = Math.abs(waddle) * 1.5;
    } else if (landTimer > 0) {
      poseKey = 'land';
      const t = landTimer / 0.11;
      scaleX = 1 + 0.08 * t;
      scaleY = 1 - 0.08 * t;
    } else if (isIdle) {
      poseKey = 'idle';
      scaleY = 1 + Math.sin(animTime * 4) * 0.015;
    } else {
      const idx = Math.floor(runPhase) % RUN_CYCLE.length;
      poseKey = RUN_CYCLE[idx];
      const stepBob = Math.abs(Math.sin(runPhase * Math.PI * 0.5)) * 4.5;
      extraY = -stepBob;
    }

    const img = isReady(bank[poseKey]) ? bank[poseKey] : bank.run || bank.idle;
    const centerX = x + w / 2;
    const feetY = y + h;
    const jumpHeight = Math.max(0, groundY - feetY);
    const visualH = (isDucking ? h * 0.58 : h) * forceScale;

    // 1. Sombra de contato elíptica na linha do chão
    ctx.save();
    const shadowScale = Math.max(0.32, 1 - jumpHeight / 280) * forceScale;
    ctx.fillStyle = `rgba(22, 32, 20, ${0.38 * Math.min(1, shadowScale)})`;
    ctx.beginPath();
    ctx.ellipse(centerX, groundY - 2, (isDucking ? w * 0.66 : w * 0.56) * shadowScale, 8 * shadowScale, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    if (hurtBlink && !starActive && Math.floor(animTime * 16) % 2 === 0) {
      ctx.globalAlpha = 0.45;
    }

    ctx.save();
    ctx.translate(centerX, feetY);

    // Aura de Força do Herói no Chefão (Níveis 1-3)
    if (forceLevel >= 1 && !celebrating) {
      ctx.save();
      const pulse = 1 + Math.sin(animTime * (forceLevel >= 3 ? 14 : 8)) * 0.08;
      const rad = h * (forceLevel >= 3 ? 0.92 : forceLevel === 2 ? 0.78 : 0.65) * pulse;
      const grad = ctx.createRadialGradient(0, -visualH * 0.5, 8, 0, -visualH * 0.5, rad);
      if (forceLevel >= 3) {
        grad.addColorStop(0, 'rgba(250, 204, 21, 0.72)');
        grad.addColorStop(0.55, 'rgba(250, 85, 29, 0.36)');
        grad.addColorStop(1, 'rgba(250, 85, 29, 0)');
      } else if (forceLevel === 2) {
        grad.addColorStop(0, 'rgba(200, 206, 74, 0.52)');
        grad.addColorStop(1, 'rgba(200, 206, 74, 0)');
      } else {
        grad.addColorStop(0, 'rgba(250, 204, 21, 0.30)');
        grad.addColorStop(1, 'rgba(250, 204, 21, 0)');
      }
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(0, -visualH * 0.5, rad, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Brilho visual de JANELA DE CRÍTICO no Chefão (ensina o timing exato!)
    if (criticalReady && heldItem && !celebrating) {
      ctx.save();
      const ringR = visualH * 0.64 + Math.sin(animTime * 18) * 5;
      ctx.strokeStyle = '#FACC15';
      ctx.lineWidth = 4;
      ctx.setLineDash([10, 6]);
      ctx.beginPath();
      ctx.arc(0, -visualH * 0.52, ringR, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Aura de Estrela (5s invencível)
    if (starActive) {
      ctx.save();
      const hue = (animTime * 360) % 360;
      const grad = ctx.createRadialGradient(0, -visualH * 0.5, 10, 0, -visualH * 0.5, h * 0.85);
      grad.addColorStop(0, `hsla(${hue}, 95%, 62%, 0.62)`);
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

    // Chama / Brilho crescente de Combo (especialmente 3x / 4x!)
    if (comboMult >= 2 && !celebrating && !starActive) {
      const grad = ctx.createRadialGradient(0, -visualH * 0.5, 8, 0, -visualH * 0.5, h * (comboMult >= 3 ? 0.84 : 0.7));
      grad.addColorStop(0, comboMult >= 4 ? 'rgba(250, 85, 29, 0.56)' : comboMult === 3 ? 'rgba(250, 160, 29, 0.48)' : 'rgba(250, 204, 21, 0.36)');
      grad.addColorStop(1, 'rgba(250, 204, 21, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(0, -visualH * 0.5, h * (comboMult >= 3 ? 0.84 : 0.7), 0, Math.PI * 2);
      ctx.fill();

      if (comboMult >= 3) {
        ctx.save();
        for (let f = 0; f < 4; f++) {
          const fx = Math.sin(animTime * 12 + f * 1.6) * (w * 0.36);
          const fy = -((animTime * 68 + f * 28) % (visualH * 0.95));
          ctx.fillStyle = comboMult >= 4 ? 'rgba(250, 85, 29, 0.75)' : 'rgba(250, 204, 21, 0.72)';
          ctx.beginPath();
          ctx.arc(fx, fy, 4 + (f % 2) * 2, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }
    }

    // Desenho do sprite ancorado pela base (0.965)
    if (isReady(img)) {
      const baseSize = h * 1.24 * forceScale;
      ctx.save();
      ctx.translate(0, extraY);
      ctx.scale(scaleX, scaleY);
      ctx.drawImage(img, -baseSize * 0.5, -baseSize * 0.965, baseSize, baseSize);
      ctx.restore();
    } else {
      ctx.fillStyle = PALETTE.orange;
      roundRect(ctx, -22, -visualH, 44, visualH, 10);
      ctx.fill();
    }

    // Bolha verde oficial da Compostagem Ativa
    if (compostActive) {
      const bSz = visualH * 1.48 * (1 + Math.sin(animTime * 7) * 0.03);
      if (isReady(vfxImages.compost_bubble)) {
        ctx.save();
        ctx.globalAlpha = 0.86;
        ctx.drawImage(vfxImages.compost_bubble, -bSz / 2, -visualH * 0.54 - bSz / 2, bSz, bSz);
        ctx.restore();
      } else {
        ctx.strokeStyle = PALETTE.compost;
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(0, -visualH * 0.52, visualH * 0.68, 0, Math.PI * 2);
        ctx.stroke();
      }
    }

    // Bolha ciano do Escudo comum
    if (shieldActive) {
      ctx.save();
      ctx.strokeStyle = PALETTE.cyan;
      ctx.fillStyle = 'rgba(56, 189, 248, 0.18)';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.arc(0, -visualH * 0.52, visualH * 0.66, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // Indicadores sobre a cabeça
    if (dizzyTimer > 0) {
      for (let i = 0; i < 3; i++) {
        const ang = animTime * 8 + (i * Math.PI * 2) / 3;
        ctx.fillStyle = PALETTE.gold;
        ctx.beginPath();
        ctx.arc(Math.cos(ang) * 22, -visualH - 14 + Math.sin(ang) * 7, 4.5, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (forceLevel >= 3 && !celebrating) {
      drawHeadTag(ctx, '⚡ FORÇA TOTAL!', PALETTE.gold, -visualH - 18 + Math.sin(animTime * 12) * 3);
    } else if (starActive && !celebrating) {
      drawHeadTag(ctx, '⭐ INVENCÍVEL!', PALETTE.gold, -visualH - 16 + Math.sin(animTime * 11) * 3);
    } else if (compostActive && !celebrating) {
      drawHeadTag(ctx, '🌱 COMPOSTAGEM 2X!', '#86EFAC', -visualH - 16 + Math.sin(animTime * 9) * 3);
    } else if (comboMult >= 2 && !celebrating) {
      const col = comboMult >= 4 ? '#FA551D' : comboMult === 3 ? '#38BDF8' : PALETTE.gold;
      const lbl = comboMult >= 4 ? '💥 4X 💥' : comboMult === 3 ? '⚡ 3X ⚡' : '★ 2X ★';
      drawHeadTag(ctx, lbl, col, -visualH - 16 + Math.sin(animTime * 9) * 3);
    }

    // Item capturado na mão no Chefão
    if (heldItem) {
      if (heldKind === 'organic') {
        drawOrganic(ctx, heldItem, 16, -visualH * 0.68, 44, animTime);
      } else {
        drawCollectible(ctx, heldItem, 16, -visualH * 0.68, 44, animTime);
      }
    }

    ctx.restore();
    ctx.globalAlpha = 1;
  }

  function drawHeadTag(ctx, text, fill, y) {
    ctx.font = '900 16px "Anton", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = fill;
    ctx.strokeStyle = PALETTE.greenDark;
    ctx.lineWidth = 3.5;
    ctx.strokeText(text, 0, y);
    ctx.fillText(text, 0, y);
  }

  /**
   * Mascote Beija-flor guia — MAIOR, sempre à frente do herói/objetos e com aura de salvamento!
   */
  function drawBeijaFlor(ctx, bird, animTime) {
    if (!bird) return;
    const frames = ['fly1', 'fly2', 'fly3', 'fly2'];
    const pose = bird.cheering ? 'cheer' : frames[Math.floor(animTime * 15) % frames.length];
    const img = birdImages[pose] || birdImages.fly1;
    if (!isReady(img)) return;

    const bob = Math.sin(animTime * 7.5) * 6;
    const sz = (bird.size || 66) * (bird.savingTimer > 0 ? 1.2 : 1);
    const drawY = bird.y + bob;

    ctx.save();
    ctx.translate(bird.x, drawY);

    // Aura verde-dourada quando mergulha para salvar o jogador!
    if (bird.savingTimer > 0) {
      const grad = ctx.createRadialGradient(0, 0, 6, 0, 0, sz * 0.85);
      grad.addColorStop(0, 'rgba(250, 204, 21, 0.85)');
      grad.addColorStop(0.6, 'rgba(34, 197, 94, 0.45)');
      grad.addColorStop(1, 'rgba(34, 197, 94, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(0, 0, sz * 0.85, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // Leve brilho atrás para nunca se perder no fundo!
      const grad = ctx.createRadialGradient(0, 0, 4, 0, 0, sz * 0.56);
      grad.addColorStop(0, 'rgba(255, 253, 232, 0.42)');
      grad.addColorStop(1, 'rgba(255, 253, 232, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(0, 0, sz * 0.56, 0, Math.PI * 2);
      ctx.fill();
    }

    if (bird.facingLeft) ctx.scale(-1, 1);
    ctx.drawImage(img, -sz / 2, -sz / 2, sz, sz);
    ctx.restore();

    // Balão curto (máx. 2 palavras, limpo, clamped dentro do canvas)
    if (bird.callout && bird.calloutTimer > 0) {
      ctx.save();
      ctx.font = '800 11.5px "Plus Jakarta Sans", sans-serif';
      const tw = ctx.measureText(bird.callout).width;
      const pw = tw + 16;
      const canvasW = (ctx.canvas && ctx.canvas.width) || 420;
      const bx = Math.max(pw / 2 + 8, Math.min(canvasW - pw / 2 - 8, bird.x));
      const by = Math.max(24, drawY - sz * 0.54);
      ctx.fillStyle = 'rgba(39, 62, 36, 0.94)';
      ctx.strokeStyle = PALETTE.lime;
      ctx.lineWidth = 2;
      roundRect(ctx, bx - pw / 2, by - 12, pw, 22, 999);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = PALETTE.cream;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(bird.callout, bx, by - 1);
      ctx.restore();
    }
  }

  /**
   * Fração 1: RECICLÁVEIS (anel dourado pulsando + brilho mais intenso, +20 pts) e Power-ups
   */
  function drawCollectible(ctx, type, x, y, size, animTime) {
    const bob = Math.sin(animTime * 5.4 + x * 0.04) * 4.8;
    const cx = x + size / 2;
    const cy = y + size / 2 + bob;

    ctx.save();
    ctx.translate(cx, cy);

    const isPowerup = type === 'ima' || type === 'escudo' || type === 'estrela' || type === 'coracao';
    const isGolden = type === 'lata_dourada' || type === 'dourado' || type === 'raro';
    const ringPulse = 1 + Math.sin(animTime * 6.5 + x * 0.03) * 0.06;

    if (isGolden || isPowerup) {
      const auraColor = isGolden
        ? 'rgba(250, 204, 21, 0.72)'
        : type === 'coracao'
        ? 'rgba(244, 63, 94, 0.54)'
        : type === 'ima'
        ? 'rgba(250, 85, 29, 0.54)'
        : type === 'estrela'
        ? 'rgba(250, 204, 21, 0.70)'
        : 'rgba(56, 189, 248, 0.58)';
      const grad = ctx.createRadialGradient(0, 0, 4, 0, 0, size * 0.78);
      grad.addColorStop(0, auraColor);
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(0, 0, size * 0.78, 0, Math.PI * 2);
      ctx.fill();
      const pulse = 1 + Math.sin(animTime * 8.5) * 0.08;
      ctx.scale(pulse, pulse);
    } else {
      // Reciclável brilha mais que orgânico + anel dourado pulsante
      const grad = ctx.createRadialGradient(0, 0, 4, 0, 0, size * 0.68);
      grad.addColorStop(0, 'rgba(250, 204, 21, 0.44)');
      grad.addColorStop(1, 'rgba(250, 204, 21, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(0, 0, size * 0.68 * ringPulse, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = 'rgba(250, 204, 21, 0.55)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, size * 0.48 * ringPulse, 0, Math.PI * 2);
      ctx.stroke();
    }

    const img = isPowerup ? powerupImages[type] : itemImages[type] || itemImages.latinha;
    const drawSz = size * (isGolden ? 1.26 : 1.16);
    if (isReady(img)) {
      ctx.drawImage(img, -drawSz / 2, -drawSz / 2, drawSz, drawSz);
    }

    // Brilho ocasional (glint) nos recicláveis e estrela na lata dourada!
    if (isGolden && isReady(elementImages.star_gold)) {
      const sp = 0.72 + Math.sin(animTime * 11) * 0.28;
      ctx.globalAlpha = sp;
      ctx.drawImage(elementImages.star_gold, size * 0.14, -size * 0.56, 24, 24);
    } else if (!isPowerup) {
      const glint = Math.sin(animTime * 5 + x * 0.08);
      if (glint > 0.72) {
        const gAlpha = (glint - 0.72) / 0.28;
        ctx.fillStyle = `rgba(255, 253, 232, ${gAlpha * 0.95})`;
        const gx = size * 0.22;
        const gy = -size * 0.24;
        ctx.beginPath();
        ctx.moveTo(gx, gy - 7);
        ctx.lineTo(gx + 2, gy - 2);
        ctx.lineTo(gx + 7, gy);
        ctx.lineTo(gx + 2, gy + 2);
        ctx.lineTo(gx, gy + 7);
        ctx.lineTo(gx - 2, gy + 2);
        ctx.lineTo(gx - 7, gy);
        ctx.lineTo(gx - 2, gy - 2);
        ctx.closePath();
        ctx.fill();
      }
    }

    ctx.restore();
  }

  /**
   * Fração 2: ORGÂNICOS (anel verde pulsando suave, NUNCA machuca, +10 pts, carrega compostagem!)
   */
  function drawOrganic(ctx, type, x, y, size, animTime) {
    const bob = Math.sin(animTime * 4.6 + x * 0.05) * 4.2;
    const cx = x + size / 2;
    const cy = y + size / 2 + bob;
    const pulse = 1 + Math.sin(animTime * 5.2 + x * 0.04) * 0.045;

    ctx.save();
    ctx.translate(cx, cy);

    const grad = ctx.createRadialGradient(0, 0, 4, 0, 0, size * 0.64);
    grad.addColorStop(0, 'rgba(34, 197, 94, 0.34)');
    grad.addColorStop(1, 'rgba(34, 197, 94, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(0, 0, size * 0.64 * pulse, 0, Math.PI * 2);
    ctx.fill();

    const img = organicImages[type] || organicImages.banana;
    const drawSz = size * 1.18;
    if (isReady(img)) {
      ctx.drawImage(img, -drawSz / 2, -drawSz / 2, drawSz, drawSz);
    } else {
      ctx.fillStyle = PALETTE.compost;
      ctx.beginPath();
      ctx.arc(0, 0, size * 0.38, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  /**
   * Fração 3: REJEITOS (halo vermelho pulsando devagar, NÃO brilha, expressão brava/balanço ou rolando!)
   */
  function drawObstacle(ctx, type, x, y, size, animTime, rolling = false) {
    const cx = x + size / 2;
    const cy = y + size / 2;
    const rot = rolling ? -animTime * 7.5 : Math.sin(animTime * 7.5 + x * 0.03) * 0.08;
    const haloPulse = 1 + Math.sin(animTime * 4.2) * 0.07;

    ctx.save();
    ctx.translate(cx, cy);

    const grad = ctx.createRadialGradient(0, 0, 6, 0, 0, size * 0.68 * haloPulse);
    grad.addColorStop(0, 'rgba(220, 38, 38, 0.42)');
    grad.addColorStop(1, 'rgba(220, 38, 38, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(0, 0, size * 0.68 * haloPulse, 0, Math.PI * 2);
    ctx.fill();

    ctx.rotate(rot);
    const img = hazardImages[type] || hazardImages.rejeito;
    const drawSz = size * 1.16;
    if (isReady(img)) {
      ctx.drawImage(img, -drawSz / 2, -drawSz / 2, drawSz, drawSz);
    }
    ctx.restore();
  }

  /**
   * Plataformas vivas: esteira rolando, caçamba com leve balanço, big bag respirando, fardos sólidos
   */
  function drawPlatform(ctx, plat, animTime) {
    const img = platformImages[plat.style] || platformImages.cacamba;
    ctx.save();

    let swayY = 0;
    let scaleX = 1;
    let scaleY = 1;
    if (plat.style === 'cacamba') {
      swayY = Math.sin(animTime * 3.8 + (plat.phase || 0)) * 1.5;
    } else if (plat.style === 'bigbag') {
      const b = 1 + Math.sin(animTime * 3.2 + (plat.phase || 0)) * 0.018;
      scaleX = b;
      scaleY = 1 + (1 - b) * 0.5;
    }

    const cx = plat.x + plat.w / 2;
    const cy = plat.y + plat.h / 2 + swayY;

    ctx.fillStyle = 'rgba(20, 30, 18, 0.28)';
    roundRect(ctx, plat.x + 6, plat.y + plat.h - 4, plat.w - 12, 10, 5);
    ctx.fill();

    ctx.translate(cx, cy);
    ctx.scale(scaleX, scaleY);

    if (isReady(img)) {
      ctx.drawImage(img, -plat.w / 2, -plat.h / 2, plat.w, plat.h);
    } else {
      ctx.fillStyle = PALETTE.orange;
      roundRect(ctx, -plat.w / 2, -plat.h / 2, plat.w, plat.h, 8);
      ctx.fill();
    }

    // Linha superior pisável clara alinhada ao topo sólido da hitbox
    ctx.fillStyle = 'rgba(200, 206, 74, 0.82)';
    ctx.fillRect(-plat.w / 2 + 6, -plat.h / 2, plat.w - 12, 3.5);

    if (plat.style === 'esteira') {
      // Textura de esteira rolando claramente na direção do movimento
      ctx.fillStyle = 'rgba(255, 253, 232, 0.85)';
      ctx.font = '900 12px sans-serif';
      ctx.textBaseline = 'middle';
      const step = 22;
      const offset = ((animTime * 54) % step);
      for (let gx = -plat.w / 2 + 12 + offset; gx < plat.w / 2 - 12; gx += step) {
        ctx.fillText('▸', gx, 2);
      }
    }
    ctx.restore();
  }

  /**
   * Bloco Surpresa evidente (pulsa, brilha, leve balanço; vira bloco de pedra ao bater!)
   */
  function drawSurpriseBlock(ctx, block, animTime) {
    const bump = block.bumpOffset || 0;
    const cx = block.x + block.size / 2;
    const cy = block.y + block.size / 2 - bump;
    const pulse = block.used ? 1 : 1 + Math.sin(animTime * 6.5) * 0.06;
    const rock = block.used ? 0 : Math.sin(animTime * 3.5) * 0.04;

    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(pulse, pulse);
    ctx.rotate(rock);

    if (!block.used) {
      const grad = ctx.createRadialGradient(0, 0, 6, 0, 0, block.size * 0.92);
      grad.addColorStop(0, 'rgba(250, 204, 21, 0.72)');
      grad.addColorStop(0.55, 'rgba(250, 85, 29, 0.28)');
      grad.addColorStop(1, 'rgba(250, 204, 21, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(0, 0, block.size * 0.92, 0, Math.PI * 2);
      ctx.fill();
    }

    const img = block.used ? propImages.bloco_surpresa_usado : propImages.bloco_surpresa;
    const drawSz = block.size * 1.14;
    if (isReady(img)) {
      ctx.drawImage(img, -drawSz / 2, -drawSz / 2, drawSz, drawSz);
    }

    if (!block.used) {
      // Tag discreta "BATA!" abaixo/acima pulsante para ficar inconfundível
      ctx.rotate(-rock);
      ctx.font = '900 10px "Plus Jakarta Sans", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = PALETTE.cream;
      ctx.strokeStyle = PALETTE.greenDark;
      ctx.lineWidth = 3;
      ctx.strokeText('★ BÔNUS', 0, -block.size * 0.62);
      ctx.fillText('★ BÔNUS', 0, -block.size * 0.62);
    }
    ctx.restore();
  }

  /**
   * Bandeira de Checkpoint oficial assentada na linha do chão (levanta e ondula ao ativar!)
   */
  function drawCheckpoint(ctx, cp, groundY, animTime) {
    const x = cp.x;
    const sz = 114;
    ctx.save();
    if (cp.triggered) {
      const grad = ctx.createRadialGradient(x, groundY - sz * 0.6, 8, x, groundY - sz * 0.6, 68);
      grad.addColorStop(0, 'rgba(200, 206, 74, 0.68)');
      grad.addColorStop(1, 'rgba(200, 206, 74, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(x, groundY - sz * 0.6, 68, 0, Math.PI * 2);
      ctx.fill();
    }
    const waveTilt = cp.triggered ? Math.sin(animTime * 11) * 0.06 : 0;
    const lift = cp.triggered ? Math.sin(animTime * 9) * 3 : 0;
    ctx.translate(x, groundY);
    ctx.rotate(waveTilt);
    if (isReady(elementImages.checkpoint_flag)) {
      ctx.drawImage(elementImages.checkpoint_flag, -sz * 0.35, -sz * 0.965 - lift, sz, sz);
    }
    ctx.rotate(-waveTilt);

    if (cp.triggered) {
      ctx.fillStyle = '#16A34A';
      ctx.strokeStyle = PALETTE.cream;
      ctx.lineWidth = 2;
      roundRect(ctx, -40, -sz - 14, 80, 22, 999);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = PALETTE.cream;
      ctx.font = '800 10px "Plus Jakarta Sans", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('CHECKPOINT ★', 0, -sz - 3);
    } else {
      ctx.fillStyle = 'rgba(39, 62, 36, 0.86)';
      roundRect(ctx, -38, -sz - 12, 76, 18, 999);
      ctx.fill();
      ctx.fillStyle = PALETTE.lime;
      ctx.font = '800 9.5px "Plus Jakarta Sans", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('METADE 🚩', 0, -sz - 3);
    }
    ctx.restore();
  }

  function drawVfxSprite(ctx, fx) {
    const img = fx.type === 'confetti' ? elementImages.confetti : vfxImages[fx.type];
    if (!isReady(img)) return;
    const progress = 1 - fx.life / fx.maxLife;
    const alpha = Math.max(0, 1 - progress * 1.15);
    const sz = fx.size * (0.72 + progress * 0.55);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(fx.x, fx.y);
    if (fx.rot) ctx.rotate(fx.rot);
    ctx.drawImage(img, -sz / 2, -sz / 2, sz, sz);
    ctx.restore();
  }

  // Enquadramento limpo para paisagem (540px) E retrato (680px) alinhando o chão da arte a groundY!
  function drawScrollingSquareBg(ctx, img, W, H, groundY, scrollOffset, alpha = 1, groundAnchor = 0.84) {
    if (!isReady(img) || alpha <= 0.01) return false;
    ctx.save();
    ctx.globalAlpha = alpha;
    const tileSize = Math.max(Math.ceil(groundY / groundAnchor) + 8, Math.round(H * 1.05));
    const destY = Math.min(0, Math.round(groundY - tileSize * groundAnchor));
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

  function drawLivingAmbient(ctx, bgType, W, H, groundY, scrollX, animTime, speedMult = 1, subZone = 0) {
    ctx.save();

    // Nuvens suaves e pássaros distantes nas fases abertas (Sede e Avenida)
    if (bgType === 'sede' || bgType === 'caminho') {
      ctx.fillStyle = bgType === 'caminho' ? 'rgba(255, 240, 210, 0.30)' : 'rgba(255, 255, 255, 0.36)';
      for (let c = 0; c < 4; c++) {
        const cx = W - (((animTime * (12 + c * 4) + c * 290) % (W + 180)) - 90);
        const cy = 36 + (c % 2) * 34;
        ctx.beginPath();
        ctx.ellipse(cx, cy, 42 + c * 6, 14, 0, 0, Math.PI * 2);
        ctx.ellipse(cx + 22, cy - 6, 26, 11, 0, 0, Math.PI * 2);
        ctx.fill();
      }

      // Pássaros cruzando ao longe (nunca parecem coletável nem perigo!)
      ctx.strokeStyle = 'rgba(39, 62, 36, 0.38)';
      ctx.lineWidth = 1.8;
      for (let b = 0; b < 2; b++) {
        const bx = ((animTime * 28 + b * 410) % (W + 120)) - 60;
        const by = 52 + b * 24 + Math.sin(animTime * 3 + b * 2) * 6;
        const flap = Math.sin(animTime * 11 + b * 3) * 4;
        ctx.beginPath();
        ctx.moveTo(bx - 7, by + flap);
        ctx.quadraticCurveTo(bx - 3, by - 4, bx, by);
        ctx.quadraticCurveTo(bx + 3, by - 4, bx + 7, by + flap);
        ctx.stroke();
      }
    }

    // Fase 2: folhas ao vento + ponto de coleta do bairro no subZone 1
    if (bgType === 'caminho') {
      ctx.fillStyle = 'rgba(200, 206, 74, 0.55)';
      for (let lf = 0; lf < 5; lf++) {
        const lx = W - (((animTime * (90 + lf * 18) + lf * 185) % (W + 80)) - 40);
        const ly = groundY - 40 - ((lf * 55) % 150) + Math.sin(animTime * 4 + lf) * 14;
        ctx.beginPath();
        ctx.ellipse(lx, ly, 5, 2.5, animTime * 2 + lf, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Fase 3: cooperados estilizados trabalhando ao fundo (silhueta suave atrás da faixa jogável)
    if (bgType === 'galpao') {
      const workerScroll = (scrollX * 0.24) % 420;
      ctx.fillStyle = 'rgba(39, 62, 36, 0.22)';
      for (let k = -1; k <= Math.ceil(W / 420) + 1; k++) {
        const wx = k * 420 - workerScroll + 160;
        const bob = Math.abs(Math.sin(animTime * 3.5 + k)) * 3;
        // Silhueta discreta de cooperado organizando fardos ao fundo
        ctx.beginPath();
        ctx.arc(wx, groundY - 62 - bob, 7, 0, Math.PI * 2);
        ctx.fill();
        roundRect(ctx, wx - 8, groundY - 54 - bob, 16, 28, 5);
        ctx.fill();
      }
    }

    // Linhas de vento sutis quando a velocidade acelera no trecho final!
    if (speedMult > 1.22 && bgType !== 'boss') {
      const intensity = Math.min(1, (speedMult - 1.22) / 0.3);
      ctx.strokeStyle = `rgba(255, 253, 232, ${0.18 * intensity})`;
      ctx.lineWidth = 2;
      for (let w = 0; w < 4; w++) {
        const wx = W - (((animTime * 460 + w * 230) % (W + 140)) - 70);
        const wy = 90 + (w * 78) % Math.max(120, groundY - 140);
        ctx.beginPath();
        ctx.moveTo(wx, wy);
        ctx.lineTo(wx + 38, wy);
        ctx.stroke();
      }
    }

    ctx.restore();
  }

  function drawBackground(ctx, bgType, W, H, groundY, scrollX, animTime, subZone = 0, phaseProgress = 0, speedMult = 1) {
    ctx.save();

    if (bgType === 'boss') {
      const img = bgImages.boss_patio;
      if (isReady(img)) {
        const scale = Math.max(W / img.width, H / img.height);
        const dw = img.width * scale;
        const dh = img.height * scale;
        ctx.drawImage(img, (W - dw) * 0.62, H - dh, dw, dh);
      } else {
        ctx.fillStyle = '#3B1E4A';
        ctx.fillRect(0, 0, W, H);
      }
      const scrim = ctx.createLinearGradient(0, 0, 0, groundY);
      scrim.addColorStop(0, 'rgba(18, 16, 38, 0.22)');
      scrim.addColorStop(1, 'rgba(18, 16, 38, 0.20)');
      ctx.fillStyle = scrim;
      ctx.fillRect(0, 0, W, groundY);
    } else if (bgType === 'sede') {
      const slowScroll = scrollX * 0.36;
      const blend = Math.max(0, Math.min(1, (phaseProgress - 0.32) / 0.14));
      if (blend < 1) drawScrollingSquareBg(ctx, bgImages.f1_fachada, W, H, groundY, slowScroll, 1, 0.86);
      if (blend > 0) drawScrollingSquareBg(ctx, bgImages.f1_estacao, W, H, groundY, slowScroll, blend, 0.85);
      // Trecho 3 (Pátio Interno / Área de Convivência): toque sutil de luz verde/dourada acolhedora
      if (subZone >= 2) {
        ctx.fillStyle = 'rgba(200, 206, 74, 0.08)';
        ctx.fillRect(0, 0, W, groundY);
      }
      ctx.fillStyle = 'rgba(20, 34, 18, 0.14)';
      ctx.fillRect(0, 0, W, groundY);
    } else if (bgType === 'caminho') {
      const slowScroll = scrollX * 0.40;
      drawScrollingSquareBg(ctx, bgImages.f2_avenida, W, H, groundY, slowScroll, 1, 0.82);
      ctx.fillStyle = 'rgba(28, 22, 16, 0.14)';
      ctx.fillRect(0, 0, W, groundY);

      // Caminhão grande (660f996d...) apenas no trecho final de chegada à Cooperativa (nunca 2 caminhões juntos!)
      if (phaseProgress >= 0.68 && isReady(propImages.caminhao)) {
        const truckProgress = Math.min(1, (phaseProgress - 0.68) / 0.20);
        const tw = Math.min(W * 0.50, 250);
        const th = tw * (propImages.caminhao.height / propImages.caminhao.width);
        const targetX = W - tw * 0.82;
        const tx = (W + 40) + (targetX - (W + 40)) * truckProgress;
        const bounce = Math.sin(animTime * 10) * 1.4;
        ctx.drawImage(propImages.caminhao, tx, groundY - th + 4 + bounce, tw, th);
      }
    } else {
      // Fase 3 (Galpão Beija-Flor): alinhamento corrigido à base da esteira/prensa (0.77 / 0.75)
      const slowScroll = scrollX * 0.34;
      const blend = Math.max(0, Math.min(1, (phaseProgress - 0.48) / 0.14));
      if (blend < 1) drawScrollingSquareBg(ctx, bgImages.f3_triagem, W, H, groundY, slowScroll, 1, 0.77);
      if (blend > 0) drawScrollingSquareBg(ctx, bgImages.f3_prensa, W, H, groundY, slowScroll, blend, 0.75);
      ctx.fillStyle = 'rgba(20, 32, 24, 0.15)';
      ctx.fillRect(0, 0, W, groundY);
    }

    drawLivingAmbient(ctx, bgType, W, H, groundY, scrollX, animTime, speedMult, subZone);

    // Linha do chão única, sólida e limpa por fase (ZERO visual parecido com "lava"!)
    const groundGrad = ctx.createLinearGradient(0, groundY, 0, H);
    if (bgType === 'boss') {
      groundGrad.addColorStop(0, '#4E3929');
      groundGrad.addColorStop(1, '#2B1F16');
    } else if (bgType === 'caminho') {
      groundGrad.addColorStop(0, '#475569');
      groundGrad.addColorStop(1, '#26303D');
    } else if (bgType === 'galpao') {
      // Piso industrial limpo de concreto do galpão (cinza-esverdeado)
      groundGrad.addColorStop(0, '#646E63');
      groundGrad.addColorStop(1, '#3A4139');
    } else {
      groundGrad.addColorStop(0, '#4E6B47');
      groundGrad.addColorStop(1, '#273E24');
    }
    ctx.fillStyle = groundGrad;
    ctx.fillRect(0, groundY, W, H - groundY);

    ctx.fillStyle = bgType === 'galpao' ? '#EAB308' : PALETTE.lime;
    ctx.fillRect(0, groundY - 2, W, 5);
    ctx.fillStyle = PALETTE.greenDark;
    ctx.fillRect(0, groundY + 3, W, 3);

    const dashStep = 72;
    const dashOff = ((scrollX % dashStep) + dashStep) % dashStep;
    ctx.fillStyle = 'rgba(255, 253, 232, 0.26)';
    for (let x = -dashOff; x < W + dashStep; x += dashStep) {
      ctx.fillRect(Math.floor(x), groundY + 22, 34, 5);
    }
    ctx.restore();
  }

  /**
   * HUD do Cabo de Guerra no topo da arena do Chefão (Herói × Montanha)
   */
  function drawTugOfWarHud(ctx, W, heroForceLevel, heroForceSteps, bossScale, animTime) {
    const barW = Math.min(W - 24, 340);
    const barH = 26;
    const bx = Math.round((W - barW) / 2);
    const by = 8;

    ctx.save();
    ctx.fillStyle = 'rgba(24, 34, 22, 0.88)';
    ctx.strokeStyle = PALETTE.lime;
    ctx.lineWidth = 2;
    roundRect(ctx, bx, by, barW, barH, 999);
    ctx.fill();
    ctx.stroke();

    // Calcula equilíbrio do cabo de guerra: 0 = Montanha dominando, 1 = Herói dominando
    const heroPower = Math.min(1, heroForceSteps / 9);
    const bossPower = Math.max(0, Math.min(1, (bossScale - 0.55) / 0.75));
    const tugRatio = Math.max(0.12, Math.min(0.88, 0.5 + (heroPower - bossPower) * 0.42));

    const innerX = bx + 42;
    const innerW = barW - 84;
    const innerY = by + 6;
    const innerH = barH - 12;

    // Lado Herói (lima/verde)
    ctx.fillStyle = heroForceLevel >= 3 ? '#FACC15' : '#22C55E';
    roundRect(ctx, innerX, innerY, innerW * tugRatio, innerH, 999);
    ctx.fill();

    // Lado Montanha (laranja/vermelho)
    ctx.fillStyle = bossScale >= 1.18 ? '#DC2626' : '#FA551D';
    roundRect(ctx, innerX + innerW * tugRatio, innerY, innerW * (1 - tugRatio), innerH, 999);
    ctx.fill();

    // Marcador central do cabo de guerra
    const mx = innerX + innerW * tugRatio;
    ctx.fillStyle = '#FFFDE8';
    ctx.strokeStyle = PALETTE.greenDark;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(mx, by + barH / 2, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Ícone e nível do Herói (esquerda)
    ctx.font = '800 11px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = heroForceLevel >= 3 ? '#FACC15' : '#C8CE4A';
    ctx.fillText(`⚡${heroForceLevel}/3`, bx + 7, by + barH / 2 + 0.5);

    // Ícone e tamanho da Montanha (direita)
    ctx.textAlign = 'right';
    ctx.fillStyle = bossScale >= 1.15 ? '#FCA5A5' : '#FFFDE8';
    ctx.fillText(`👹${Math.round(bossScale * 100)}%`, bx + barW - 7, by + barH / 2 + 0.5);

    ctx.restore();
  }

  /**
   * Chefão Cabo de Guerra (escala dinâmica 0.55x–1.30x, 10 segmentos = 20 meios-pontos)
   * + Contêiner visível + Clímax inequívoco da tampa fechando (container_open -> container_closed)!
   */
  function drawBoss(ctx, x, y, w, h, animTime, hitFlash, bossState) {
    const {
      hpHalfPoints = 20,
      maxHalfPoints = 20,
      segments = 10,
      act = 1,
      animState = 'idle',
      weakSpotOpen = false,
      captureProgress = 0,
      bossScale = 1.15,
    } = bossState || {};

    const groundY = y + h;
    const canvasW = (ctx.canvas && ctx.canvas.width) || 420;

    ctx.save();

    // Contêiner laranja sempre visível na arena durante a luta (alvo final onde a Montanha vai caber!)
    const contSz = Math.min(w * 1.12, 188);
    const contX = Math.min(canvasW - contSz - 4, x + (w - contSz) / 2 + 12);
    const contY = groundY - contSz * 0.94;

    if (captureProgress > 0) {
      // CLÍMAX INEQUÍVOCO: 0.00–0.44 Montanha pequena entra no contêiner aberto; 0.45–1.00 TAMPA FECHADA!
      const closed = captureProgress >= 0.45;
      if (!closed) {
        const sub = captureProgress / 0.45;
        if (isReady(elementImages.container_open)) {
          ctx.drawImage(elementImages.container_open, contX, contY, contSz, contSz);
        }
        const shrink = Math.max(0.14, 0.58 * (1 - sub * 0.78));
        const defImg = bossPoses.defeated || bossPoses.idle;
        if (isReady(defImg)) {
          const mw = w * shrink;
          const mh = h * shrink;
          const arcY = -Math.sin(sub * Math.PI) * 65;
          const sinkY = contY + contSz * 0.36 + sub * 36 + arcY;
          ctx.drawImage(defImg, contX + (contSz - mw) / 2, sinkY - mh * 0.65, mw, mh);
        }
      } else {
        const closeT = Math.min(1, (captureProgress - 0.45) / 0.25);
        const slamSquash = Math.sin(closeT * Math.PI);
        const sx = 1 + slamSquash * 0.14;
        const sy = 1 - slamSquash * 0.12;
        const bounceY = slamSquash * 8;

        // Flash dourado no momento exato do fechamento da tampa!
        if (closeT < 0.75) {
          const grad = ctx.createRadialGradient(
            contX + contSz / 2, contY + contSz * 0.35, 10,
            contX + contSz / 2, contY + contSz * 0.35, contSz * 0.78
          );
          grad.addColorStop(0, `rgba(250, 204, 21, ${(1 - closeT) * 0.85})`);
          grad.addColorStop(1, 'rgba(250, 204, 21, 0)');
          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.arc(contX + contSz / 2, contY + contSz * 0.35, contSz * 0.78, 0, Math.PI * 2);
          ctx.fill();
        }

        ctx.save();
        ctx.translate(contX + contSz / 2, groundY);
        ctx.scale(sx, sy);
        if (isReady(elementImages.container_closed)) {
          ctx.drawImage(elementImages.container_closed, -contSz / 2, -contSz * 0.94 - bounceY, contSz, contSz);
        }
        ctx.restore();

        // Selo grande e inconfundível sobre a tampa fechada!
        ctx.fillStyle = '#16A34A';
        ctx.strokeStyle = PALETTE.cream;
        ctx.lineWidth = 3;
        const tagW = 176;
        const tagX = Math.max(12, Math.min(canvasW - tagW - 12, contX + contSz / 2 - tagW / 2));
        roundRect(ctx, tagX, contY - 30, tagW, 30, 999);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = PALETTE.cream;
        ctx.font = '400 18px "Anton", sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('🔒 TAMPA FECHADA!', tagX + tagW / 2, contY - 14);
      }

      ctx.restore();
      return;
    }

    // Durante a luta: contêiner aberto discreto ao fundo/lado direito esperando a Montanha encolher!
    if (isReady(elementImages.container_open)) {
      const bgContSz = contSz * 0.76;
      ctx.save();
      ctx.globalAlpha = 0.86;
      ctx.drawImage(elementImages.container_open, canvasW - bgContSz - 4, groundY - bgContSz * 0.94, bgContSz, bgContSz);
      ctx.restore();
    }

    // Escala Cabo de Guerra (0.55x–1.30x) + respiração em idle, SEMPRE ancorada no chão e dentro da arena!
    const breathe = animState === 'idle' ? 1 + Math.sin(animTime * 3.8) * 0.025 : 1;
    const clampedScale = Math.max(0.55, Math.min(1.30, bossScale));
    const drawW = Math.min(canvasW * 0.44, w * 1.12 * clampedScale * breathe);
    const drawH = Math.min(groundY - 76, h * 1.10 * clampedScale * breathe);
    const shakeX =
      hitFlash > 0
        ? Math.sin(animTime * 65) * 9
        : animState === 'roar'
        ? Math.sin(animTime * 42) * 5
        : act >= 2
        ? Math.sin(animTime * (act === 3 ? 26 : 14)) * (act === 3 ? 3 : 1.5)
        : 0;
    const centerX = Math.min(canvasW - drawW * 0.52 - 4, x + w * 0.48);
    const drawX = centerX - drawW / 2 + shakeX;
    const drawY = groundY - drawH * 0.965;

    // Sombra de contato proporcional no chão
    ctx.fillStyle = 'rgba(20, 18, 16, 0.44)';
    ctx.beginPath();
    ctx.ellipse(centerX, groundY - 2, drawW * 0.44, 11, 0, 0, Math.PI * 2);
    ctx.fill();

    // Sprite correspondente ao estado atual da máquina de estados do vilão!
    const poseImg = bossPoses[animState] || bossPoses.idle;
    if (isReady(poseImg)) {
      ctx.drawImage(poseImg, drawX, drawY, drawW, drawH);
    }

    // Flash branco/vermelho ao receber dano
    if (hitFlash > 0) {
      ctx.save();
      ctx.globalAlpha = Math.min(0.6, hitFlash * 1.4);
      ctx.fillStyle = hitFlash > 0.25 ? '#FFFDE8' : '#FA551D';
      ctx.beginPath();
      ctx.ellipse(centerX, drawY + drawH * 0.52, drawW * 0.34, drawH * 0.36, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Ponto fraco brilhante no topo no Ato 3!
    if (act === 3 && weakSpotOpen) {
      const wx = centerX + shakeX;
      const wy = drawY + drawH * 0.14;
      const pulse = 1 + Math.sin(animTime * 16) * 0.16;
      ctx.save();
      ctx.translate(wx, wy);
      ctx.scale(pulse, pulse);
      const grad = ctx.createRadialGradient(0, 0, 3, 0, 0, 32);
      grad.addColorStop(0, 'rgba(250, 204, 21, 0.95)');
      grad.addColorStop(0.55, 'rgba(250, 85, 29, 0.65)');
      grad.addColorStop(1, 'rgba(250, 85, 29, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(0, 0, 32, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#FFFDE8';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, 0, 15, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#FFFDE8';
      ctx.font = '900 12px "Anton", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('CRÍTICO!', 0, -21);
      ctx.restore();
    }

    // Barra de HP em 10 segmentos visíveis (20 meios-pontos — cada dano orgânico já move a barra!)
    const barW = Math.min(w + 26, 186);
    const barH = 13;
    const barX = Math.max(10, Math.min(canvasW - barW - 10, centerX - barW / 2));
    const barY = Math.max(42, drawY - 22);
    const segGap = 2.5;
    const segW = (barW - segGap * (segments - 1)) / segments;

    ctx.fillStyle = 'rgba(28, 38, 26, 0.92)';
    roundRect(ctx, barX - 4, barY - 4, barW + 8, barH + 8, 8);
    ctx.fill();

    const segColor = act === 3 ? '#EF4444' : act === 2 ? '#FA551D' : '#C8CE4A';
    for (let s = 0; s < segments; s++) {
      const sx = barX + s * (segW + segGap);
      ctx.fillStyle = 'rgba(255, 253, 232, 0.16)';
      roundRect(ctx, sx, barY, segW, barH, 2.5);
      ctx.fill();

      const segVal = Math.max(0, Math.min(2, hpHalfPoints - s * 2));
      if (segVal === 2) {
        ctx.fillStyle = segColor;
        roundRect(ctx, sx, barY, segW, barH, 2.5);
        ctx.fill();
      } else if (segVal === 1) {
        ctx.fillStyle = segColor;
        roundRect(ctx, sx, barY, segW * 0.5, barH, 2.5);
        ctx.fill();
      }
    }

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
    ctx.strokeText(actLabels[act] || '', barX + barW / 2, barY - 7);
    ctx.fillText(actLabels[act] || '', barX + barW / 2, barY - 7);

    ctx.restore();
  }

  return {
    PALETTE,
    preloadAll,
    warmBossAssets,
    getHeroAvatar,
    drawHero,
    drawBeijaFlor,
    drawCollectible,
    drawOrganic,
    drawObstacle,
    drawPlatform,
    drawSurpriseBlock,
    drawCheckpoint,
    drawVfxSprite,
    drawBackground,
    drawTugOfWarHud,
    drawBoss,
  };
})();
