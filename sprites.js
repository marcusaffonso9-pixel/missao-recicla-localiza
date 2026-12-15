/**
 * Sprites, Animações & VFX Oficiais — Missão Recicla: Localiza Urbanismo (Rodada 7)
 * - Novos modelos Coletor/Coletora: ciclo de corrida multi-frame (~12fps), super pulo, queda,
 *   pouso com squash/poeira, agachado (58%), dano, preparação+arremesso, idle e comemoração
 * - 3 frações visualmente inconfundíveis: Recicláveis (anel dourado), Orgânicos (anel verde), Rejeitos (halo vermelho)
 * - Mascote Beija-flor animado em 4 frames voando ao lado do herói
 * - Chefão Montanha de Rejeito em 6 poses (idle, windup, throw, roar, hurt, defeated) + contêiner aberto/fechado
 * - VFX oficiais: poeira, brilho dourado, explosão, bolha verde de compostagem, bandeira checkpoint e bloco de pedra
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

  // 1. Personagens novos (poses de corrida, ação e base — 100% modelo novo!)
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

  // 3. Orgânicos (anel verde — sheet d333d0de..., NUNCA machuca e carrega compostagem!)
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

  // 7. Props, Elementos oficiais (dbd44e1c...), VFX (ce6d6fb5...) e Mascote Beija-flor (a1fcd73e...)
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

  // 8. Chefão em 6 poses (80279e7f...) + fallback montanha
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

  // Ciclo suave de corrida sincronizado com a velocidade da fase (~12fps)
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
    } = state || {};

    const bank = heroImages[heroId] || heroImages.ze_coleta;
    let poseKey = 'run1';
    let scaleX = 1;
    let scaleY = 1;
    let extraY = 0;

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
      // Squash sutil ao agachar + leve balanço de passo agachado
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
      // Leve bounce vertical sincronizado com o ciclo de passada
      const stepBob = Math.abs(Math.sin(runPhase * Math.PI * 0.5)) * 4.5;
      extraY = -stepBob;
    }

    const img = isReady(bank[poseKey]) ? bank[poseKey] : bank.run || bank.idle;
    const centerX = x + w / 2;
    const feetY = y + h;
    const jumpHeight = Math.max(0, groundY - feetY);
    const visualH = isDucking ? h * 0.58 : h;

    // 1. Sombra de contato elíptica sempre na linha do chão
    ctx.save();
    const shadowScale = Math.max(0.32, 1 - jumpHeight / 280);
    ctx.fillStyle = `rgba(22, 32, 20, ${0.38 * shadowScale})`;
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

    // Desenho do sprite ancorado pela base (0.965) com squash-and-stretch sutil
    if (isReady(img)) {
      const baseSize = h * 1.24;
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

    // Bolha verde oficial da Compostagem Ativa (ce6d6fb5...)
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
    } else if (starActive && !celebrating) {
      drawHeadTag(ctx, '⭐ INVENCÍVEL!', PALETTE.gold, -visualH - 16 + Math.sin(animTime * 11) * 3);
    } else if (compostActive && !celebrating) {
      drawHeadTag(ctx, '🌱 COMPOSTAGEM 2X!', '#86EFAC', -visualH - 16 + Math.sin(animTime * 9) * 3);
    } else if (comboMult >= 2 && !celebrating) {
      const col = comboMult >= 4 ? '#FA551D' : comboMult === 3 ? '#38BDF8' : PALETTE.gold;
      const lbl = comboMult >= 4 ? '💥 4X 💥' : comboMult === 3 ? '⚡ 3X ⚡' : '★ 2X ★';
      drawHeadTag(ctx, lbl, col, -visualH - 16 + Math.sin(animTime * 9) * 3);
    }

    // Item capturado na mão no Chefão (reciclável OU orgânico!)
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
   * Mascote Beija-flor animado (4 frames oficiais a1fcd73e...) voando ao lado do herói!
   */
  function drawBeijaFlor(ctx, bird, animTime) {
    if (!bird) return;
    const frames = ['fly1', 'fly2', 'fly3', 'fly2'];
    const pose = bird.cheering ? 'cheer' : frames[Math.floor(animTime * 14) % frames.length];
    const img = birdImages[pose] || birdImages.fly1;
    if (!isReady(img)) return;

    const bob = Math.sin(animTime * 7.5) * 6;
    const sz = bird.size || 54;
    ctx.save();
    ctx.translate(bird.x, bird.y + bob);
    if (bird.facingLeft) ctx.scale(-1, 1);
    ctx.drawImage(img, -sz / 2, -sz / 2, sz, sz);
    ctx.restore();

    if (bird.callout && bird.calloutTimer > 0) {
      ctx.save();
      ctx.font = '800 11px "Plus Jakarta Sans", sans-serif';
      const tw = ctx.measureText(bird.callout).width;
      const pw = tw + 16;
      const bx = bird.x;
      const by = bird.y + bob - sz * 0.56;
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
   * Fração 1: RECICLÁVEIS (anel dourado, brilha, +20 pts) e Power-ups em bolhas
   */
  function drawCollectible(ctx, type, x, y, size, animTime) {
    const bob = Math.sin(animTime * 5.2 + x * 0.04) * 4.2;
    const cx = x + size / 2;
    const cy = y + size / 2 + bob;

    ctx.save();
    ctx.translate(cx, cy);

    const isPowerup = type === 'ima' || type === 'escudo' || type === 'estrela' || type === 'coracao';
    const isGolden = type === 'lata_dourada' || type === 'dourado' || type === 'raro';

    if (isGolden || isPowerup) {
      const auraColor = isGolden
        ? 'rgba(250, 204, 21, 0.65)'
        : type === 'coracao'
        ? 'rgba(244, 63, 94, 0.5)'
        : type === 'ima'
        ? 'rgba(250, 85, 29, 0.5)'
        : type === 'estrela'
        ? 'rgba(250, 204, 21, 0.65)'
        : 'rgba(56, 189, 248, 0.55)';
      const grad = ctx.createRadialGradient(0, 0, 4, 0, 0, size * 0.74);
      grad.addColorStop(0, auraColor);
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(0, 0, size * 0.74, 0, Math.PI * 2);
      ctx.fill();
      const pulse = 1 + Math.sin(animTime * 8) * 0.07;
      ctx.scale(pulse, pulse);
    } else {
      const grad = ctx.createRadialGradient(0, 0, 4, 0, 0, size * 0.62);
      grad.addColorStop(0, 'rgba(250, 204, 21, 0.3)');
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
    }

    if (isGolden && isReady(elementImages.star_gold)) {
      const sp = 0.7 + Math.sin(animTime * 11) * 0.3;
      ctx.globalAlpha = sp;
      ctx.drawImage(elementImages.star_gold, size * 0.14, -size * 0.56, 22, 22);
    }

    ctx.restore();
  }

  /**
   * Fração 2: ORGÂNICOS (anel verde, sheet d333d0de..., NUNCA machuca, +10 pts, carrega compostagem!)
   */
  function drawOrganic(ctx, type, x, y, size, animTime) {
    const bob = Math.sin(animTime * 4.8 + x * 0.05) * 4.0;
    const cx = x + size / 2;
    const cy = y + size / 2 + bob;

    ctx.save();
    ctx.translate(cx, cy);

    const grad = ctx.createRadialGradient(0, 0, 4, 0, 0, size * 0.66);
    grad.addColorStop(0, 'rgba(34, 197, 94, 0.36)');
    grad.addColorStop(1, 'rgba(34, 197, 94, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(0, 0, size * 0.66, 0, Math.PI * 2);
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
   * Fração 3: REJEITOS (halo vermelho, não brilha, machuca!)
   * Rejeitos de chão assentam exatamente na linha do chão pela base.
   */
  function drawObstacle(ctx, type, x, y, size, animTime) {
    const cx = x + size / 2;
    const cy = y + size / 2;
    const wobble = Math.sin(animTime * 7 + x * 0.03) * 0.05;

    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(wobble);

    const grad = ctx.createRadialGradient(0, 0, 6, 0, 0, size * 0.66);
    grad.addColorStop(0, 'rgba(220, 38, 38, 0.38)');
    grad.addColorStop(1, 'rgba(220, 38, 38, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(0, 0, size * 0.66, 0, Math.PI * 2);
    ctx.fill();

    const img = hazardImages[type] || hazardImages.rejeito;
    const drawSz = size * 1.16;
    if (isReady(img)) {
      ctx.drawImage(img, -drawSz / 2, -drawSz / 2, drawSz, drawSz);
    }
    ctx.restore();
  }

  function drawPlatform(ctx, plat, animTime) {
    const img = platformImages[plat.style] || platformImages.cacamba;
    ctx.save();
    ctx.fillStyle = 'rgba(20, 30, 18, 0.3)';
    roundRect(ctx, plat.x + 6, plat.y + plat.h - 4, plat.w - 12, 10, 5);
    ctx.fill();

    if (isReady(img)) {
      ctx.drawImage(img, plat.x, plat.y, plat.w, plat.h);
    } else {
      ctx.fillStyle = PALETTE.orange;
      roundRect(ctx, plat.x, plat.y, plat.w, plat.h, 8);
      ctx.fill();
    }

    // Linha superior pisável clara alinhada ao topo sólido da hitbox
    ctx.fillStyle = 'rgba(200, 206, 74, 0.72)';
    ctx.fillRect(plat.x + 6, plat.y, plat.w - 12, 3);

    if (plat.style === 'esteira') {
      ctx.fillStyle = 'rgba(255, 253, 232, 0.75)';
      ctx.font = '800 11px sans-serif';
      const offset = (animTime * 40) % 24;
      for (let gx = plat.x + 16 + offset; gx < plat.x + plat.w - 16; gx += 24) {
        ctx.fillText('▸', gx, plat.y + plat.h * 0.56);
      }
    }
    ctx.restore();
  }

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
    const drawSz = block.size * 1.1;
    if (isReady(img)) {
      ctx.drawImage(img, -drawSz / 2, -drawSz / 2, drawSz, drawSz);
    }
    ctx.restore();
  }

  /**
   * Bandeira de Checkpoint oficial (dbd44e1c...) assentada na linha do chão!
   */
  function drawCheckpoint(ctx, cp, groundY, animTime) {
    const x = cp.x;
    const sz = 112;
    ctx.save();
    if (cp.triggered) {
      const grad = ctx.createRadialGradient(x, groundY - sz * 0.6, 8, x, groundY - sz * 0.6, 62);
      grad.addColorStop(0, 'rgba(200, 206, 74, 0.58)');
      grad.addColorStop(1, 'rgba(200, 206, 74, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(x, groundY - sz * 0.6, 62, 0, Math.PI * 2);
      ctx.fill();
    }
    if (isReady(elementImages.checkpoint_flag)) {
      ctx.drawImage(elementImages.checkpoint_flag, x - sz * 0.35, groundY - sz * 0.965, sz, sz);
    }
    if (cp.triggered) {
      ctx.fillStyle = '#16A34A';
      ctx.strokeStyle = PALETTE.cream;
      ctx.lineWidth = 2;
      roundRect(ctx, x - 34, groundY - sz - 10, 68, 22, 999);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = PALETTE.cream;
      ctx.font = '800 10px "Plus Jakarta Sans", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('SALVO! ★', x, groundY - sz + 1);
    }
    ctx.restore();
  }

  /**
   * Efeitos VFX baseados nos sprites oficiais (poeira, brilho dourado, explosão, confete)
   */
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

  function drawScrollingSquareBg(ctx, img, W, H, groundY, scrollOffset, alpha = 1) {
    if (!isReady(img) || alpha <= 0.01) return false;
    ctx.save();
    ctx.globalAlpha = alpha;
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
      scrim.addColorStop(1, 'rgba(18, 16, 38, 0.2)');
      ctx.fillStyle = scrim;
      ctx.fillRect(0, 0, W, groundY);
    } else if (bgType === 'sede') {
      const slowScroll = scrollX * 0.38;
      const blend = Math.max(0, Math.min(1, (phaseProgress - 0.44) / 0.14));
      if (blend < 1) drawScrollingSquareBg(ctx, bgImages.f1_fachada, W, H, groundY, slowScroll, 1);
      if (blend > 0) drawScrollingSquareBg(ctx, bgImages.f1_estacao, W, H, groundY, slowScroll, blend);
      ctx.fillStyle = 'rgba(20, 34, 18, 0.14)';
      ctx.fillRect(0, 0, W, groundY);
    } else if (bgType === 'caminho') {
      const slowScroll = scrollX * 0.42;
      drawScrollingSquareBg(ctx, bgImages.f2_avenida, W, H, groundY, slowScroll, 1);
      ctx.fillStyle = 'rgba(28, 22, 16, 0.14)';
      ctx.fillRect(0, 0, W, groundY);

      // Caminhão de coleta grande (660f996d... chroma recortado) apenas no trecho final de chegada (nunca os 2 juntos!)
      if (phaseProgress >= 0.68 && isReady(propImages.caminhao)) {
        const truckProgress = Math.min(1, (phaseProgress - 0.68) / 0.22);
        const tw = Math.min(W * 0.56, 260);
        const th = tw * (propImages.caminhao.height / propImages.caminhao.width);
        const targetX = W - tw * 0.8;
        const tx = (W + 40) + (targetX - (W + 40)) * truckProgress;
        const bounce = Math.sin(animTime * 10) * 1.4;
        ctx.drawImage(propImages.caminhao, tx, groundY - th + 4 + bounce, tw, th);
      }
    } else {
      const slowScroll = scrollX * 0.36;
      const blend = Math.max(0, Math.min(1, (phaseProgress - 0.48) / 0.14));
      if (blend < 1) drawScrollingSquareBg(ctx, bgImages.f3_triagem, W, H, groundY, slowScroll, 1);
      if (blend > 0) drawScrollingSquareBg(ctx, bgImages.f3_prensa, W, H, groundY, slowScroll, blend);
      ctx.fillStyle = 'rgba(20, 30, 22, 0.16)';
      ctx.fillRect(0, 0, W, groundY);
    }

    // Linha do chão única e visível por fase (parallax 1.0x)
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

    ctx.fillStyle = PALETTE.lime;
    ctx.fillRect(0, groundY - 2, W, 6);
    ctx.fillStyle = PALETTE.greenDark;
    ctx.fillRect(0, groundY + 4, W, 3);

    const dashStep = 72;
    const dashOff = ((scrollX % dashStep) + dashStep) % dashStep;
    ctx.fillStyle = 'rgba(255, 253, 232, 0.28)';
    for (let x = -dashOff; x < W + dashStep; x += dashStep) {
      ctx.fillRect(Math.floor(x), groundY + 24, 34, 6);
    }
    ctx.restore();
  }

  /**
   * Chefão Montanha de Rejeito em 6 poses (80279e7f...) + Contêiner oficial aberto/fechado (dbd44e1c...)
   * Barra de 7 segmentos com suporte a meios-pontos (14 meios-pontos totais!)
   */
  function drawBoss(ctx, x, y, w, h, animTime, hitFlash, bossState) {
    const {
      hpHalfPoints = 14,
      maxHalfPoints = 14,
      segments = 7,
      act = 1,
      animState = 'idle', // 'idle' | 'windup' | 'throw' | 'roar' | 'hurt' | 'defeated'
      weakSpotOpen = false,
      captureProgress = 0,
    } = bossState || {};

    const hpRatio = Math.max(0, Math.min(1, hpHalfPoints / maxHalfPoints));
    const groundY = y + h;

    ctx.save();

    // Captura final com o contêiner oficial aberto -> fechado!
    if (captureProgress > 0) {
      const contSz = Math.min(w * 1.18, 210);
      const contX = x + (w - contSz) / 2;
      const contY = groundY - contSz * 0.94;
      const closed = captureProgress >= 0.68;

      if (!closed) {
        // Montanha derrotada encolhendo para dentro do contêiner aberto
        if (isReady(elementImages.container_open)) {
          ctx.drawImage(elementImages.container_open, contX, contY, contSz, contSz);
        }
        const shrink = Math.max(0.1, 1 - captureProgress * 1.35);
        const defImg = bossPoses.defeated || bossPoses.idle;
        if (shrink > 0.12 && isReady(defImg)) {
          const mw = w * shrink;
          const mh = h * shrink;
          const sinkY = contY + contSz * 0.45 + captureProgress * 45;
          ctx.drawImage(defImg, x + (w - mw) / 2, sinkY - mh * 0.72, mw, mh);
        }
      } else {
        // Tampa fechada! Contêiner fechado com bounce de impacto
        const bounce = Math.sin(Math.min(1, (captureProgress - 0.68) * 6) * Math.PI) * 8;
        if (isReady(elementImages.container_closed)) {
          ctx.drawImage(elementImages.container_closed, contX, contY - bounce, contSz, contSz);
        }
        ctx.fillStyle = PALETTE.lime;
        ctx.strokeStyle = PALETTE.greenDark;
        ctx.lineWidth = 4;
        ctx.font = '400 24px "Anton", sans-serif';
        ctx.textAlign = 'center';
        ctx.strokeText('♻️ CAPTURADO!', x + w / 2, contY - 12);
        ctx.fillText('♻️ CAPTURADO!', x + w / 2, contY - 12);
      }

      ctx.restore();
      return;
    }

    // Escala com desmoronamento progressivo por ato + respiração em idle (1.00 <-> 1.03)
    const sizeScale = 0.76 + hpRatio * 0.24;
    const breathe = animState === 'idle' ? 1 + Math.sin(animTime * 3.8) * 0.025 : 1;
    const drawW = w * 1.24 * sizeScale * breathe;
    const drawH = h * 1.2 * sizeScale * breathe;
    const shakeX =
      hitFlash > 0
        ? Math.sin(animTime * 65) * 9
        : animState === 'roar'
        ? Math.sin(animTime * 42) * 5
        : act >= 2
        ? Math.sin(animTime * (act === 3 ? 26 : 14)) * (act === 3 ? 3 : 1.5)
        : 0;
    const drawX = x + (w - drawW) / 2 + shakeX;
    const drawY = groundY - drawH * 0.965;

    // Sombra de contato no chão
    ctx.fillStyle = 'rgba(20, 18, 16, 0.44)';
    ctx.beginPath();
    ctx.ellipse(x + w / 2, groundY - 2, drawW * 0.44, 11, 0, 0, Math.PI * 2);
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
      ctx.ellipse(x + w / 2, drawY + drawH * 0.52, drawW * 0.34, drawH * 0.36, 0, 0, Math.PI * 2);
      ctx.fill();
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

    // Barra de HP em 7 segmentos visíveis (suporta meio-segmento para dano de orgânico!)
    const barW = Math.min(w + 18, 168);
    const barH = 14;
    const canvasW = (ctx.canvas && ctx.canvas.width) || 420;
    const barX = Math.max(10, Math.min(canvasW - barW - 10, x + (w - barW) / 2));
    const barY = Math.max(18, drawY - 26);
    const segGap = 3;
    const segW = (barW - segGap * (segments - 1)) / segments;

    ctx.fillStyle = 'rgba(28, 38, 26, 0.92)';
    roundRect(ctx, barX - 4, barY - 4, barW + 8, barH + 8, 8);
    ctx.fill();

    const segColor = act === 3 ? '#EF4444' : act === 2 ? '#FA551D' : '#C8CE4A';
    for (let s = 0; s < segments; s++) {
      const sx = barX + s * (segW + segGap);
      ctx.fillStyle = 'rgba(255, 253, 232, 0.16)';
      roundRect(ctx, sx, barY, segW, barH, 3);
      ctx.fill();

      const segVal = Math.max(0, Math.min(2, hpHalfPoints - s * 2));
      if (segVal === 2) {
        ctx.fillStyle = segColor;
        roundRect(ctx, sx, barY, segW, barH, 3);
        ctx.fill();
      } else if (segVal === 1) {
        ctx.fillStyle = segColor;
        roundRect(ctx, sx, barY, segW * 0.5, barH, 3);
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
    ctx.strokeText(actLabels[act] || '', barX + barW / 2, barY - 8);
    ctx.fillText(actLabels[act] || '', barX + barW / 2, barY - 8);

    ctx.restore();
  }

  return {
    PALETTE,
    preloadAll,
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
    drawBoss,
  };
})();
