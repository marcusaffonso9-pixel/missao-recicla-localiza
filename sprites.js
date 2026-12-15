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
    caminhao_topdown: loadImg('assets/props/caminhao_topdown.webp'),
    caminhao_chegada: loadImg('assets/props/caminhao_chegada.webp'),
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

  // 8. Chefão em 6 poses + Escudo ilustrado do Ato 2
  const bossPoses = {
    idle: loadImg('assets/boss/boss_idle.webp'),
    throw: loadImg('assets/boss/boss_throw.webp'),
    windup: loadImg('assets/boss/boss_windup.webp'),
    roar: loadImg('assets/boss/boss_roar.webp'),
    hurt: loadImg('assets/boss/boss_hurt.webp'),
    defeated: loadImg('assets/boss/boss_defeated.webp'),
    shield: loadImg('assets/boss/boss_shield.webp'),
  };

  // 8B. Obstáculos físicos ilustrados (F1 Sede, F2A Rua, F3 Galpão)
  const physicalImages = {
    cone: loadImg('assets/obstacles/f1_cone.webp'),
    puddle: loadImg('assets/obstacles/f1_puddle.webp'),
    cart: loadImg('assets/obstacles/f1_cart.webp'),
    door: loadImg('assets/obstacles/f1_door.webp'),
    cone_barricade: loadImg('assets/obstacles/f2_barricade.webp'),
    manhole: loadImg('assets/obstacles/f2_manhole.webp'),
    bike: loadImg('assets/obstacles/f2_bike.webp'),
    branch: loadImg('assets/obstacles/f2_branch.webp'),
    forklift_high: loadImg('assets/obstacles/f3_forklift_ground.webp'),
    forklift_low: loadImg('assets/obstacles/f3_forklift_aerial.webp'),
    fast_belt: loadImg('assets/obstacles/f3_fast_belt.webp'),
  };

  // 8C. Obstáculos e pórtico da pista top-down (Fase 2B)
  const topDownImages = {
    buraco: loadImg('assets/obstacles/td_buraco.webp'),
    saco_lixo: loadImg('assets/obstacles/td_sacos.webp'),
    cones_barreira: loadImg('assets/obstacles/td_cones.webp'),
    checkpoint: loadImg('assets/obstacles/td_checkpoint.webp'),
  };

  // 8D. Kit ilustrado da Triagem de 60s (esteira, cooperados e 3 baias)
  const sortingImages = {
    belt: loadImg('assets/sorting/belt.webp'),
    worker_male: loadImg('assets/sorting/worker_male.webp'),
    worker_female: loadImg('assets/sorting/worker_female.webp'),
    bin_reciclavel: loadImg('assets/sorting/bin_reciclavel.webp'),
    bin_compostagem: loadImg('assets/sorting/bin_compostagem.webp'),
    bin_rejeito: loadImg('assets/sorting/bin_rejeito.webp'),
  };

  // 9. Fundos oficiais
  const bgImages = {
    f1_fachada: loadImg('assets/bg/f1_fachada.webp'),
    f1_estacao: loadImg('assets/bg/f1_estacao.webp'),
    f2_avenida: loadImg('assets/bg/f2_avenida.webp'),
    f2b_urbano_topdown: loadImg('assets/bg/f2b_urbano_topdown.webp'),
    f2b_rural_topdown: loadImg('assets/bg/f2b_rural_topdown.webp'),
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

  /**
   * Geometria compartilhada das 3 faixas da Fase 2B (Caminhão Top-Down)
   * As novas pistas HD 1280x1280 (urbana e rural) têm o asfalto alinhado em x = 0.370..0.630 (largura 0.260).
   */
  function getTopDownRoadLayout(W, H) {
    const isPortrait = H > W * 1.08;
    const srcSpan = isPortrait ? 0.50 : 0.72;
    const srcX0 = (1 - srcSpan) / 2;
    const tileH = Math.round(W / srcSpan); // 1:1 perfeito — ZERO deformação!

    const roadLeftNorm = (0.370 - srcX0) / srcSpan;
    const roadRightNorm = (0.630 - srcX0) / srcSpan;
    const roadLeft = Math.round(W * roadLeftNorm);
    const roadRight = Math.round(W * roadRightNorm);
    const roadW = Math.max(150, roadRight - roadLeft);
    const laneW = roadW / 3;
    const lanes = [
      Math.round(roadLeft + laneW * 0.5),
      Math.round(roadLeft + laneW * 1.5),
      Math.round(roadLeft + laneW * 2.5),
    ];

    const truckW = Math.min(Math.round(laneW * 0.88), isPortrait ? 66 : 74);
    const truckH = Math.round(truckW * (529 / 256));
    const truckY = Math.round(H - truckH * 0.56 - (isPortrait ? 24 : 18));

    return {
      isPortrait,
      srcSpan,
      srcX0,
      tileH,
      roadLeft,
      roadRight,
      roadW,
      laneW,
      lanes,
      truckW,
      truckH,
      truckY,
    };
  }

  function drawVerticalScrollingRoad(ctx, img, W, H, layout, scrollY, alpha = 1) {
    if (!isReady(img) || alpha <= 0) return;
    const sx = Math.round(img.naturalWidth * layout.srcX0);
    const sw = Math.round(img.naturalWidth * layout.srcSpan);
    const sh = img.naturalHeight;
    const tileH = layout.tileH;
    const offset = ((scrollY % tileH) + tileH) % tileH;

    ctx.save();
    ctx.globalAlpha = alpha;
    // Rola para baixo (caminhão avançando para cima!)
    for (let dy = offset - tileH; dy < H + tileH; dy += tileH) {
      ctx.drawImage(img, sx, 0, sw, sh, 0, Math.floor(dy), W, tileH + 1);
    }
    ctx.restore();
  }

  function drawTopDownObstacle(ctx, ob, animTime) {
    const cx = ob.x;
    const cy = ob.y;
    const sz = ob.size || 50;
    ctx.save();
    if (ob.type === 'buraco') {
      const img = topDownImages.buraco;
      if (isReady(img)) {
        const dw = sz * 1.18;
        const dh = dw * (img.naturalHeight / img.naturalWidth);
        ctx.drawImage(img, cx - dw / 2, cy - dh / 2, dw, dh);
      } else {
        ctx.fillStyle = '#111827';
        ctx.beginPath();
        ctx.ellipse(cx, cy, sz * 0.45, sz * 0.3, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (ob.type === 'cones_barreira') {
      const img = topDownImages.cones_barreira;
      ctx.fillStyle = 'rgba(15, 23, 42, 0.32)';
      ctx.beginPath();
      ctx.ellipse(cx + 3, cy + 5, sz * 0.56, sz * 0.22, 0, 0, Math.PI * 2);
      ctx.fill();
      if (isReady(img)) {
        const dw = sz * 1.24;
        const dh = dw * (img.naturalHeight / img.naturalWidth);
        ctx.drawImage(img, cx - dw / 2, cy - dh / 2, dw, dh);
      }
    } else {
      // Amontoado de sacos de lixo vistos de cima (90°) com halo vermelho suave
      const pulse = 1 + Math.sin(animTime * 9 + cy * 0.04) * 0.06;
      const grad = ctx.createRadialGradient(cx, cy, 4, cx, cy, sz * 0.66 * pulse);
      grad.addColorStop(0, 'rgba(239, 68, 68, 0.38)');
      grad.addColorStop(1, 'rgba(239, 68, 68, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(cx, cy, sz * 0.66 * pulse, 0, Math.PI * 2);
      ctx.fill();

      const img = topDownImages.saco_lixo || hazardImages.rejeito;
      if (isReady(img)) {
        const dw = sz * 1.16;
        const dh = dw * (img.naturalHeight / img.naturalWidth);
        ctx.drawImage(img, cx - dw / 2, cy - dh / 2, dw, dh);
      } else {
        ctx.fillStyle = '#1F2937';
        ctx.beginPath();
        ctx.arc(cx, cy, sz * 0.4, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  function drawTopDownTruckStage(ctx, W, H, td, animTime, phaseProgress, bird, hasTopBanner = false) {
    const layout = getTopDownRoadLayout(W, H);
    ctx.save();

    // 1. Pista vertical sem emenda: Urbano (Av. dos Alpes) -> transição suave 46%..54% -> Rural (Cooperativa)
    const ruralAlpha = Math.max(0, Math.min(1, (phaseProgress - 0.46) / 0.08));
    if (ruralAlpha < 1) {
      drawVerticalScrollingRoad(ctx, bgImages.f2b_urbano_topdown, W, H, layout, td.scrollY, 1);
    }
    if (ruralAlpha > 0) {
      drawVerticalScrollingRoad(ctx, bgImages.f2b_rural_topdown, W, H, layout, td.scrollY, ruralAlpha);
    }

    // 2. Pórtico de Checkpoint ilustrado na metade do trajeto (4,0 km · Urbano → Rural)
    if (td.checkpointBannerY !== null && td.checkpointBannerY > -70 && td.checkpointBannerY < H + 70) {
      const cy = td.checkpointBannerY;
      ctx.save();
      const gateImg = topDownImages.checkpoint;
      if (isReady(gateImg)) {
        const gw = layout.roadW + 34;
        const gh = Math.max(26, gw * (gateImg.naturalHeight / gateImg.naturalWidth));
        ctx.drawImage(gateImg, layout.roadLeft - 17, cy - gh / 2, gw, gh);
      }
      ctx.fillStyle = 'rgba(39, 62, 36, 0.92)';
      ctx.strokeStyle = '#C8CE4A';
      ctx.lineWidth = 2;
      const bw = Math.min(layout.roadW + 10, 224);
      roundRect(ctx, layout.roadLeft + (layout.roadW - bw) / 2, cy - 32, bw, 22, 999);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#FFFDE8';
      ctx.font = '800 10.5px "Plus Jakarta Sans", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('🚩 CHECKPOINT · 4,0 KM · RURAL', layout.roadLeft + layout.roadW / 2, cy - 21);
      ctx.restore();
    }

    // 3. Obstáculos na pista (buracos e sacos de lixo)
    for (const ob of td.obstacles) {
      drawTopDownObstacle(ctx, ob, animTime);
    }

    // 4. Coletáveis (APENAS RECICLÁVEIS +20 e DOURADOS ESPECIAIS +100!)
    for (const it of td.items) {
      const sz = it.isGolden ? 54 : 46;
      if (it.isGolden) {
        // Brilho estrelado especial para materiais dourados (+100)
        const pulse = 1 + Math.sin(animTime * 11 + it.y * 0.05) * 0.14;
        ctx.save();
        const grad = ctx.createRadialGradient(it.x, it.y, 4, it.x, it.y, sz * 0.85 * pulse);
        grad.addColorStop(0, 'rgba(250, 204, 21, 0.72)');
        grad.addColorStop(0.55, 'rgba(250, 204, 21, 0.25)');
        grad.addColorStop(1, 'rgba(250, 204, 21, 0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(it.x, it.y, sz * 0.85 * pulse, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      drawCollectible(ctx, it.type, it.x - sz / 2, it.y - sz / 2, sz, animTime);
      if (it.isGolden) {
        ctx.save();
        ctx.fillStyle = '#FACC15';
        ctx.strokeStyle = '#273E24';
        ctx.lineWidth = 3;
        ctx.font = '900 11px "Plus Jakarta Sans", sans-serif';
        ctx.textAlign = 'center';
        ctx.strokeText('★ +100', it.x, it.y - sz * 0.56);
        ctx.fillText('★ +100', it.x, it.y - sz * 0.56);
        ctx.restore();
      }
    }

    // 5. Caminhão Top-Down (sombra projetada via código + tilt leve ao trocar de faixa!)
    const tx = td.truckX;
    const ty = layout.truckY;
    const tw = layout.truckW;
    const th = layout.truckH;
    const blinkHide = td.invulnTimer > 0 && Math.floor(animTime * 16) % 2 === 0;

    if (!blinkHide) {
      ctx.save();
      ctx.translate(tx, ty);
      ctx.rotate(td.tiltRad || 0);

      // Sombra projetada realista no asfalto
      ctx.fillStyle = 'rgba(15, 23, 42, 0.42)';
      roundRect(ctx, -tw * 0.42 + 7, -th * 0.46 + 9, tw * 0.84, th * 0.92, 14);
      ctx.fill();

      const img = propImages.caminhao_topdown;
      if (isReady(img)) {
        ctx.drawImage(img, -tw / 2, -th / 2, tw, th);
      } else {
        ctx.fillStyle = PALETTE.orange;
        roundRect(ctx, -tw * 0.42, -th * 0.48, tw * 0.84, th * 0.96, 12);
        ctx.fill();
      }
      ctx.restore();
    }

    // 6. Beija-flor voando ao lado do caminhão (aponta item dourado e avisa obstáculo!)
    if (bird) {
      drawBeijaFlor(ctx, bird, animTime);
    }

    // 7. Placa discreta de quilometragem no topo direito (sem sobrepor nada!)
    const km = (phaseProgress * 8.0).toFixed(1).replace('.', ',');
    const kmLabel = phaseProgress >= 0.5 ? `🌾 Rural · ${km}/8 km` : `🏙️ Urbano · ${km}/8 km`;
    ctx.save();
    ctx.font = '800 10.5px "Plus Jakarta Sans", sans-serif';
    const kw = ctx.measureText(kmLabel).width + 18;
    const kx = W - kw - 10;
    const ky = hasTopBanner ? 66 : 10;
    ctx.fillStyle = 'rgba(39, 62, 36, 0.92)';
    ctx.strokeStyle = PALETTE.lime;
    ctx.lineWidth = 2;
    roundRect(ctx, kx, ky, kw, 24, 999);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = PALETTE.cream;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(kmLabel, kx + kw / 2, ky + 12);
    ctx.restore();

    ctx.restore();
  }

  /**
   * Obstáculos físicos ilustrados (alinhados pela base no chão ou faixa aérea — ZERO anel/halo!)
   */
  function drawPhysicalObstacle(ctx, ent, groundY, animTime) {
    const t = ent.type;
    const x = ent.x;
    const y = ent.y;
    const w = ent.w || ent.size;
    const h = ent.h || ent.size;
    const cx = x + w / 2;

    const drawBottomAligned = (img, targetW, targetH, offsetY = 0) => {
      if (!isReady(img)) return false;
      const ar = img.naturalWidth / Math.max(1, img.naturalHeight);
      let dw = targetW;
      let dh = dw / ar;
      if (dh > targetH) {
        dh = targetH;
        dw = dh * ar;
      }
      ctx.drawImage(img, cx - dw / 2, groundY - dh + offsetY, dw, dh);
      return true;
    };

    const drawBoxFit = (img, bx, by, bw, bh) => {
      if (!isReady(img)) return false;
      const ar = img.naturalWidth / Math.max(1, img.naturalHeight);
      let dw = bw;
      let dh = dw / ar;
      if (dh > bh) {
        dh = bh;
        dw = dh * ar;
      }
      ctx.drawImage(img, bx + (bw - dw) / 2, by + (bh - dh) / 2, dw, dh);
      return true;
    };

    ctx.save();

    if (t === 'cone') {
      ctx.fillStyle = 'rgba(0,0,0,0.22)';
      ctx.beginPath();
      ctx.ellipse(cx, groundY - 1, w * 0.5, 5, 0, 0, Math.PI * 2);
      ctx.fill();
      if (!drawBottomAligned(physicalImages.cone, w * 1.15, h * 1.12, 2)) {
        ctx.fillStyle = '#FA551D';
        roundRect(ctx, x, y, w, h, 4);
        ctx.fill();
      }
    } else if (t === 'cone_barricade') {
      ctx.fillStyle = 'rgba(0,0,0,0.24)';
      ctx.beginPath();
      ctx.ellipse(cx, groundY - 1, w * 0.56, 5.5, 0, 0, Math.PI * 2);
      ctx.fill();
      if (!drawBottomAligned(physicalImages.cone_barricade, w * 1.24, h * 1.22, 3)) {
        ctx.fillStyle = '#FA551D';
        roundRect(ctx, x, y, w, h, 4);
        ctx.fill();
      }
    } else if (t === 'puddle') {
      // Poça d'água ilustrada com cavalete amarelo de gota (escorrega na 1ª vez sem tirar coração!)
      if (!drawBottomAligned(physicalImages.puddle, w * 1.35, 54, 6)) {
        ctx.fillStyle = 'rgba(56, 189, 248, 0.78)';
        ctx.beginPath();
        ctx.ellipse(cx, groundY - 5, w * 0.54, 11, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (t === 'cart') {
      const bob = Math.abs(Math.sin(animTime * 10 + x * 0.03)) * 1.5;
      ctx.fillStyle = 'rgba(0,0,0,0.24)';
      ctx.beginPath();
      ctx.ellipse(cx, groundY - 1, w * 0.48, 5.5, 0, 0, Math.PI * 2);
      ctx.fill();
      if (!drawBottomAligned(physicalImages.cart, w * 1.18, h * 1.24, 2 - bob)) {
        ctx.fillStyle = '#FACC15';
        roundRect(ctx, x, y, w, h, 6);
        ctx.fill();
      }
    } else if (t === 'door') {
      // Porta deslizante de vidro ilustrada abrindo/fechando com sinalização clara!
      const openFrac = ent.doorOpenFrac || 0;
      const isOpen = openFrac > 0.65;
      ctx.globalAlpha = isOpen ? 0.32 : 0.96;
      const slideUp = openFrac * (h * 0.35);
      if (!drawBottomAligned(physicalImages.door, w * 1.75, h * 1.16, 2 - slideUp)) {
        ctx.fillStyle = isOpen ? 'rgba(34,197,94,0.25)' : 'rgba(147,197,253,0.68)';
        roundRect(ctx, x, y, w, h, 6);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      if (isOpen) {
        ctx.fillStyle = '#16A34A';
        ctx.font = '800 10px "Plus Jakarta Sans", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('ABERTA ✓', cx, y - 6);
      }
    } else if (t === 'manhole') {
      // Bueiro aberto ilustrado na rua (vão largo -> SUPER PULO!)
      if (!drawBottomAligned(physicalImages.manhole, w * 1.25, 48, 8)) {
        ctx.fillStyle = '#0F172A';
        roundRect(ctx, x + 6, groundY - 8, w - 12, 16, 6);
        ctx.fill();
      }
      ctx.fillStyle = '#FACC15';
      ctx.strokeStyle = '#1E293B';
      ctx.lineWidth = 3;
      ctx.font = '900 11.5px "Anton", sans-serif';
      ctx.textAlign = 'center';
      ctx.strokeText('🚀 2× PULE!', cx, groundY - 38);
      ctx.fillText('🚀 2× PULE!', cx, groundY - 38);
    } else if (t === 'bike') {
      // Ciclista ilustrado passando na faixa aérea (ABAIXAR!)
      const bob = Math.sin(animTime * 11 + x * 0.04) * 2;
      if (!drawBoxFit(physicalImages.bike, x - 6, y - 14 + bob, w + 12, h + 22)) {
        ctx.fillStyle = '#FA551D';
        roundRect(ctx, x, y, w, h, 8);
        ctx.fill();
      }
      ctx.fillStyle = '#FFFDE8';
      ctx.strokeStyle = '#1B198C';
      ctx.lineWidth = 3;
      ctx.font = '800 10px "Plus Jakarta Sans", sans-serif';
      ctx.textAlign = 'center';
      ctx.strokeText('⬇ ABAIXE!', cx, y + h + 13);
      ctx.fillText('⬇ ABAIXE!', cx, y + h + 13);
    } else if (t === 'branch') {
      // Galho baixo de árvore do cerrado ilustrado (ABAIXAR!)
      const sway = Math.sin(animTime * 4 + x * 0.02) * 2;
      if (!drawBoxFit(physicalImages.branch, x - 14, y - 18 + sway, w + 28, h + 26)) {
        ctx.fillStyle = '#15803D';
        roundRect(ctx, x, y, w, h, 8);
        ctx.fill();
      }
      ctx.fillStyle = '#FFFDE8';
      ctx.strokeStyle = '#14532D';
      ctx.lineWidth = 3;
      ctx.font = '800 10px "Plus Jakarta Sans", sans-serif';
      ctx.textAlign = 'center';
      ctx.strokeText('⬇ ABAIXE!', cx, y + h + 13);
      ctx.fillText('⬇ ABAIXE!', cx, y + h + 13);
    } else if (t === 'forklift_low') {
      // Empilhadeira com garfo erguido no alto (passar agachado por baixo do pallet!)
      const bob = Math.sin(animTime * 9) * 1.2;
      if (!drawBoxFit(physicalImages.forklift_low, x - 14, y - 18 + bob, w + 36, h + 38)) {
        ctx.fillStyle = '#F59E0B';
        roundRect(ctx, x, y, w, h, 6);
        ctx.fill();
      }
      ctx.fillStyle = '#FFFDE8';
      ctx.strokeStyle = '#9A3412';
      ctx.lineWidth = 3;
      ctx.font = '800 10px "Plus Jakarta Sans", sans-serif';
      ctx.textAlign = 'center';
      ctx.strokeText('⬇ ABAIXE!', cx, y + h + 13);
      ctx.fillText('⬇ ABAIXE!', cx, y + h + 13);
    } else if (t === 'forklift_high') {
      // Empilhadeira no chão carregando fardo baixo (PULAR!)
      const bob = Math.abs(Math.sin(animTime * 11)) * 1.4;
      ctx.fillStyle = 'rgba(0,0,0,0.26)';
      ctx.beginPath();
      ctx.ellipse(cx, groundY - 1, w * 0.62, 6, 0, 0, Math.PI * 2);
      ctx.fill();
      if (!drawBottomAligned(physicalImages.forklift_high, w * 1.48, h * 1.36, 2 - bob)) {
        ctx.fillStyle = '#EA580C';
        roundRect(ctx, x, y, w, h, 6);
        ctx.fill();
      }
    } else if (t === 'falling_bale') {
      // Sombra de aviso pulsante no chão + fardo caindo da prateleira!
      const pulse = 1 + Math.sin(animTime * 16) * 0.14;
      ctx.fillStyle = 'rgba(220, 38, 38, 0.45)';
      ctx.beginPath();
      ctx.ellipse(cx, groundY - 4, (w * 0.56) * pulse, 8, 0, 0, Math.PI * 2);
      ctx.fill();
      if (ent.fallTelegraph > 0) {
        ctx.fillStyle = '#DC2626';
        ctx.font = '900 18px "Anton", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('⚠️ ▼', cx, groundY - 18);
      } else {
        if (isReady(platformImages.fardos)) {
          ctx.drawImage(platformImages.fardos, x, y, w, h);
        } else {
          ctx.fillStyle = '#B45309';
          roundRect(ctx, x, y, w, h, 6);
          ctx.fill();
        }
      }
    } else if (t === 'fast_belt') {
      // Esteira turbo de piso ilustrada (acelera o herói por 2s — sem dano!)
      if (!drawBottomAligned(physicalImages.fast_belt, w * 1.28, 42, 4)) {
        ctx.fillStyle = '#0EA5E9';
        roundRect(ctx, x, groundY - 12, w, 12, 6);
        ctx.fill();
      }
      ctx.fillStyle = '#FACC15';
      ctx.strokeStyle = '#1B198C';
      ctx.lineWidth = 2.5;
      ctx.font = '900 10.5px "Plus Jakarta Sans", sans-serif';
      ctx.textAlign = 'center';
      ctx.strokeText('⚡ TURBO »', cx, groundY - 38);
      ctx.fillText('⚡ TURBO »', cx, groundY - 38);
    } else if (t === 'tipping_bags') {
      // Pilha de big bags tombando devagar (PULAR no timing!)
      const tilt = ent.tipAngle || -0.25;
      ctx.translate(cx, y + h);
      ctx.rotate(tilt);
      if (isReady(platformImages.bigbag)) {
        ctx.drawImage(platformImages.bigbag, -w / 2, -h, w, h);
      } else {
        ctx.fillStyle = '#E2E8F0';
        roundRect(ctx, -w / 2, -h, w, h, 8);
        ctx.fill();
      }
    }

    ctx.restore();
  }

  /**
   * Etapa Especial de TRIAGEM NA ESTEIRA (60s):
   * Cooperados ilustrados sorrindo atrás da esteira industrial, herói ao lado e as 3 caçambas/baias na base!
   */
  function drawSortingStage(ctx, W, H, groundY, animTime, sorting, heroId, bird) {
    ctx.save();
    // Fundo real do galpão de triagem
    drawScrollingSquareBg(ctx, bgImages.f3_triagem, W, H, groundY, 0, 1, 0.77);
    ctx.fillStyle = 'rgba(18, 30, 20, 0.22)';
    ctx.fillRect(0, 0, W, H);

    // Piso do galpão
    const gGrad = ctx.createLinearGradient(0, groundY, 0, H);
    gGrad.addColorStop(0, '#5B665A');
    gGrad.addColorStop(1, '#2D342C');
    ctx.fillStyle = gGrad;
    ctx.fillRect(0, groundY, W, H - groundY);

    const isPortrait = H > W * 1.08;
    const beltY = Math.round(H * (isPortrait ? 0.50 : 0.48));
    const beltH = isPortrait ? 68 : 74;

    // Cooperados ilustrados + Herói escolhido trabalhando juntos atrás da esteira!
    const wSize = isPortrait ? 90 : 106;
    const wY = beltY - wSize * 0.74;
    const bob1 = Math.sin(animTime * 4.2) * 3;
    const bob2 = Math.sin(animTime * 4.2 + 1.8) * 3;
    const heroActiveImg = (heroImages[heroId === 'maria_latinha' ? 'maria_latinha' : 'ze_coleta'] || heroImages.ze_coleta)[
      sorting.perfectCelebration > 0 ? 'celebrate' : sorting.sortAnimTimer > 0 ? 'throw' : 'idle'
    ];
    if (isReady(heroActiveImg)) {
      const hDrawH = wSize * 1.18;
      const hDrawW = hDrawH * (heroActiveImg.naturalWidth / Math.max(1, heroActiveImg.naturalHeight));
      ctx.drawImage(heroActiveImg, W * 0.14 - hDrawW / 2, beltY - hDrawH * 0.56 + bob1 * 0.6, hDrawW, hDrawH);
    }
    if (isReady(sortingImages.worker_male)) {
      const mw = wSize * (sortingImages.worker_male.naturalWidth / sortingImages.worker_male.naturalHeight);
      ctx.drawImage(sortingImages.worker_male, W * 0.34 - mw / 2, wY + bob1, mw, wSize);
    }
    if (isReady(sortingImages.worker_female)) {
      const fw = wSize * (sortingImages.worker_female.naturalWidth / sortingImages.worker_female.naturalHeight);
      ctx.drawImage(sortingImages.worker_female, W * 0.78 - fw / 2, wY + bob2, fw, wSize);
    }

    // Esteira industrial ilustrada em primeiro plano!
    if (isReady(sortingImages.belt)) {
      const beltDrawH = Math.round(beltH * 1.48);
      ctx.drawImage(sortingImages.belt, -12, beltY - 12, W + 24, beltDrawH);
    } else {
      ctx.fillStyle = '#1E293B';
      ctx.fillRect(0, beltY, W, beltH);
      ctx.fillStyle = '#EAB308';
      ctx.fillRect(0, beltY, W, 5);
      ctx.fillRect(0, beltY + beltH - 5, W, 5);
    }

    // Setas sutis animadas correndo sobre a cinta escura da esteira (sensação de movimento contínuo!)
    const step = 46;
    const off = ((animTime * sorting.beltSpeed * 0.7) % step);
    ctx.fillStyle = 'rgba(255, 253, 232, 0.26)';
    ctx.font = '900 16px sans-serif';
    ctx.textBaseline = 'middle';
    for (let x = W + step - off; x > -step; x -= step) {
      ctx.fillText('◂', x, beltY + beltH * 0.34);
    }

    // Zona alvo de triagem (destaca o item atual que precisa ir para a baia!)
    const zoneX = sorting.zoneX;
    const pulse = 1 + Math.sin(animTime * 9) * 0.05;
    ctx.save();
    ctx.strokeStyle = '#FACC15';
    ctx.fillStyle = 'rgba(250, 204, 21, 0.16)';
    ctx.lineWidth = 3.5;
    const zW = 86 * pulse;
    const zH = 82 * pulse;
    roundRect(ctx, zoneX - zW / 2, beltY + beltH * 0.34 - zH / 2, zW, zH, 16);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#FFFDE8';
    ctx.strokeStyle = '#273E24';
    ctx.lineWidth = 3;
    ctx.font = '800 11px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.strokeText('TOQUE NA BAIA!', zoneX, beltY - 16);
    ctx.fillText('TOQUE NA BAIA!', zoneX, beltY - 16);
    ctx.restore();

    // 3 Caçambas / Baias Coletoras Ilustradas perfeitamente niveladas na base recebendo os materiais!
    const bins = [
      { key: 'reciclavel', img: sortingImages.bin_reciclavel, x: W * 0.19, glow: '#FA551D' },
      { key: 'organico',   img: sortingImages.bin_compostagem, x: W * 0.50, glow: '#22C55E' },
      { key: 'rejeito',    img: sortingImages.bin_rejeito,     x: W * 0.81, glow: '#EF4444' },
    ];
    const binH = isPortrait ? Math.min(92, Math.max(66, (H - (beltY + beltH)) * 0.52)) : Math.min(94, Math.max(66, (H - (beltY + beltH)) * 0.58));
    const binBottomY = H - (isPortrait ? 14 : 10);
    for (const b of bins) {
      const hitPulse = sorting.lastSortedBin === b.key && sorting.sortAnimTimer > 0
        ? 1 + Math.sin((sorting.sortAnimTimer / 0.25) * Math.PI) * 0.12
        : 1;
      if (isReady(b.img)) {
        const bw = binH * 1.05 * hitPulse;
        const bh = binH * hitPulse;
        ctx.fillStyle = 'rgba(0, 0, 0, 0.28)';
        ctx.beginPath();
        ctx.ellipse(b.x, binBottomY - 2, bw * 0.42, 6, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.drawImage(b.img, b.x - bw / 2, binBottomY - bh, bw, bh);
      }
    }

    // Itens correndo na esteira (com seus anéis/halos oficiais!)
    const itemSz = 56;
    for (const it of sorting.items) {
      const ix = it.x - itemSz / 2;
      const iy = beltY + beltH * 0.34 - itemSz / 2;
      if (it.fraction === 'reciclavel') {
        drawCollectible(ctx, it.type, ix, iy, itemSz, animTime);
      } else if (it.fraction === 'organico') {
        drawOrganic(ctx, it.type, ix, iy, itemSz, animTime);
      } else {
        drawObstacle(ctx, it.type, ix, iy, itemSz, animTime, false);
      }
    }

    // Itens recém-separados voando em arco para a caçamba/baia escolhida!
    for (const fl of sorting.flying) {
      const fx = fl.sx + (fl.tx - fl.sx) * fl.t;
      const fy = fl.sy + (fl.ty - fl.sy) * fl.t - Math.sin(fl.t * Math.PI) * 58;
      if (fl.wrong) {
        ctx.save();
        ctx.globalAlpha = 0.72;
        ctx.fillStyle = 'rgba(220, 38, 38, 0.35)';
        ctx.beginPath();
        ctx.arc(fx, fy, 30, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      if (fl.fraction === 'reciclavel') {
        drawCollectible(ctx, fl.type, fx - 24, fy - 24, 48, animTime);
      } else if (fl.fraction === 'organico') {
        drawOrganic(ctx, fl.type, fx - 24, fy - 24, 48, animTime);
      } else {
        drawObstacle(ctx, fl.type, fx - 24, fy - 24, 48, animTime, false);
      }
    }

    // HUD completo dos 60s da Triagem: relógio grande, acertos, sequência/multiplicador e barra de meta!
    const timeLeft = Math.max(0, Math.ceil((sorting.duration || 60) - (sorting.elapsed || 0)));
    const mult = sorting.streak >= 10 ? 3 : sorting.streak >= 5 ? 2 : 1;
    const hudW = Math.min(W - 18, 430);
    const hx = (W - hudW) / 2;
    const hudH = 66;
    ctx.fillStyle = 'rgba(39, 62, 36, 0.94)';
    ctx.strokeStyle = timeLeft <= 10 ? '#EF4444' : PALETTE.lime;
    ctx.lineWidth = 2.5;
    roundRect(ctx, hx, 8, hudW, hudH, 14);
    ctx.fill();
    ctx.stroke();

    // Relógio grande à esquerda
    const clkW = 72;
    ctx.fillStyle = timeLeft <= 10 ? '#DC2626' : timeLeft <= 20 ? '#EA580C' : '#16A34A';
    roundRect(ctx, hx + 8, 16, clkW, 48, 10);
    ctx.fill();
    ctx.fillStyle = '#FFFDE8';
    ctx.font = '400 26px "Anton", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(`${timeLeft}s`, hx + 8 + clkW / 2, 41);

    // Métricas + multiplicador à direita do relógio
    const infoX = hx + clkW + 18;
    const infoW = hudW - clkW - 28;
    ctx.textAlign = 'left';
    ctx.fillStyle = '#FFFDE8';
    ctx.font = '400 15px "Anton", sans-serif';
    const multTxt = mult >= 3 ? ' · 💥 3× (+90)' : mult === 2 ? ' · 🔥 2× (+60)' : ' · +30';
    ctx.fillText(`TRIAGEM · ✅ ${sorting.correct} · SEQ ${sorting.streak}${multTxt}`, infoX, 24);

    // Barra de meta "TRIAGEM PERFEITA" (25+ acertos, ≤2 erros = +200 pts!)
    const goalPct = Math.min(1, sorting.correct / 25);
    const perfectAlive = sorting.errors <= 2;
    ctx.fillStyle = 'rgba(255, 253, 232, 0.16)';
    roundRect(ctx, infoX, 37, infoW, 12, 6);
    ctx.fill();
    ctx.fillStyle = !perfectAlive ? '#94A3B8' : goalPct >= 1 ? '#FACC15' : '#22C55E';
    roundRect(ctx, infoX, 37, Math.max(4, infoW * goalPct), 12, 6);
    ctx.fill();

    ctx.fillStyle = !perfectAlive ? '#CBD5E1' : goalPct >= 1 ? '#FACC15' : PALETTE.lime;
    ctx.font = '800 10px "Plus Jakarta Sans", sans-serif';
    const goalTxt = goalPct >= 1 && perfectAlive
      ? '🏆 TRIAGEM PERFEITA GARANTIDA! (+200 PTS)'
      : perfectAlive
      ? `Meta Perfeita: ${sorting.correct}/25 acertos · erros ${sorting.errors}/2 (+200 pts)`
      : `Acertos: ${sorting.correct} · continue faturando +${30 * mult} pts!`;
    ctx.fillText(goalTxt, infoX, 61);
    ctx.textBaseline = 'alphabetic';

    // Mascote Beija-flor incentivando acima da esteira
    drawBeijaFlor(ctx, bird, animTime);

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
      const slowScroll = scrollX * 0.34;
      const blend = Math.max(0, Math.min(1, (phaseProgress - 0.52) / 0.14));
      if (blend < 1) drawScrollingSquareBg(ctx, bgImages.f3_triagem, W, H, groundY, slowScroll, 1, 0.77);
      if (blend > 0) drawScrollingSquareBg(ctx, bgImages.f3_prensa, W, H, groundY, slowScroll, blend, 0.75);
      ctx.fillStyle = 'rgba(20, 32, 24, 0.15)';
      ctx.fillRect(0, 0, W, groundY);
    }

    drawLivingAmbient(ctx, bgType, W, H, groundY, scrollX, animTime, speedMult, subZone);

    const groundGrad = ctx.createLinearGradient(0, groundY, 0, H);
    if (bgType === 'boss') {
      groundGrad.addColorStop(0, '#4E3929');
      groundGrad.addColorStop(1, '#2B1F16');
    } else if (bgType === 'caminho') {
      groundGrad.addColorStop(0, '#475569');
      groundGrad.addColorStop(1, '#26303D');
    } else if (bgType === 'galpao') {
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
   * HUD legível do Cabo de Guerra no topo da arena do Chefão (Força do Herói × Tamanho da Montanha)
   */
  function drawTugOfWarHud(ctx, W, heroForceLevel, heroForceSteps, bossScale, animTime) {
    const barW = Math.min(W - 18, 376);
    const barH = 38;
    const bx = Math.round((W - barW) / 2);
    const by = 6;

    ctx.save();
    ctx.fillStyle = 'rgba(24, 34, 22, 0.92)';
    ctx.strokeStyle = heroForceLevel >= 3 ? '#FACC15' : PALETTE.lime;
    ctx.lineWidth = 2;
    roundRect(ctx, bx, by, barW, barH, 12);
    ctx.fill();
    ctx.stroke();

    const heroPower = Math.min(1, heroForceSteps / 9);
    const bossPower = Math.max(0, Math.min(1, (bossScale - 0.55) / 0.75));
    const tugRatio = Math.max(0.12, Math.min(0.88, 0.5 + (heroPower - bossPower) * 0.42));

    const innerX = bx + 68;
    const innerW = barW - 136;
    const innerY = by + 7;
    const innerH = 12;

    ctx.fillStyle = heroForceLevel >= 3 ? '#FACC15' : '#22C55E';
    roundRect(ctx, innerX, innerY, innerW * tugRatio, innerH, 999);
    ctx.fill();

    ctx.fillStyle = bossScale >= 1.18 ? '#DC2626' : '#FA551D';
    roundRect(ctx, innerX + innerW * tugRatio, innerY, innerW * (1 - tugRatio), innerH, 999);
    ctx.fill();

    const mx = innerX + innerW * tugRatio;
    ctx.fillStyle = '#FFFDE8';
    ctx.strokeStyle = PALETTE.greenDark;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(mx, innerY + innerH / 2, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.font = '800 10.5px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = heroForceLevel >= 3 ? '#FACC15' : '#C8CE4A';
    ctx.fillText(`⚡FORÇA ${heroForceLevel}/3`, bx + 7, innerY + innerH / 2);

    ctx.textAlign = 'right';
    ctx.fillStyle = bossScale >= 1.15 ? '#FCA5A5' : '#FFFDE8';
    ctx.fillText(`👹${Math.round(bossScale * 100)}%`, bx + barW - 7, innerY + innerH / 2);

    ctx.textAlign = 'center';
    ctx.fillStyle = heroForceLevel >= 3 ? '#FACC15' : 'rgba(255, 253, 232, 0.86)';
    ctx.font = '700 9.5px "Plus Jakarta Sans", sans-serif';
    const subMsg = heroForceLevel >= 3
      ? '⚡ FORÇA MÁXIMA! Próximo lançamento = SUPER (+1 HP extra!)'
      : 'Acerte para encolher a Montanha · Apanhar faz ela crescer!';
    ctx.fillText(subMsg, bx + barW / 2, by + 30);

    ctx.restore();
  }

  /**
   * Chefão Cabo de Guerra (14 segmentos = 28 meios-pontos, 100s, Escudo de Saco no Ato 2 + Tampa Fechando!)
   */
  function drawBoss(ctx, x, y, w, h, animTime, hitFlash, bossState) {
    const {
      hpHalfPoints = 28,
      maxHalfPoints = 28,
      segments = 14,
      act = 1,
      animState = 'idle',
      weakSpotOpen = false,
      bagShieldActive = false,
      captureProgress = 0,
      bossScale = 1.15,
    } = bossState || {};

    const groundY = y + h;
    const canvasW = (ctx.canvas && ctx.canvas.width) || 420;

    ctx.save();

    const contSz = Math.min(w * 1.12, 188);
    const contX = Math.min(canvasW - contSz - 4, x + (w - contSz) / 2 + 12);
    const contY = groundY - contSz * 0.94;

    if (captureProgress > 0) {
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

    if (isReady(elementImages.container_open)) {
      const bgContSz = contSz * 0.76;
      ctx.save();
      ctx.globalAlpha = 0.86;
      ctx.drawImage(elementImages.container_open, canvasW - bgContSz - 4, groundY - bgContSz * 0.94, bgContSz, bgContSz);
      ctx.restore();
    }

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

    ctx.fillStyle = 'rgba(20, 18, 16, 0.44)';
    ctx.beginPath();
    ctx.ellipse(centerX, groundY - 2, drawW * 0.44, 11, 0, 0, Math.PI * 2);
    ctx.fill();

    const poseImg = bossPoses[animState] || bossPoses.idle;
    if (isReady(poseImg)) {
      ctx.drawImage(poseImg, drawX, drawY, drawW, drawH);
    }

    // ESCUDO DE SUCATA ILUSTRADO (Ato 2): barreira robusta bloqueando arremessos por 2,6s!
    if (bagShieldActive) {
      ctx.save();
      const sh = drawH * 0.88;
      const shImg = bossPoses.shield;
      const sw = isReady(shImg) ? sh * (shImg.naturalWidth / Math.max(1, shImg.naturalHeight)) : 56;
      const sx = drawX - sw * 0.48;
      const sy = groundY - sh + 2;
      const pulse = 0.85 + Math.sin(animTime * 16) * 0.15;

      // Halo vermelho pulsante atrás do escudo para leitura imediata de "não lance agora!"
      const sg = ctx.createRadialGradient(sx + sw / 2, sy + sh / 2, 10, sx + sw / 2, sy + sh / 2, sh * 0.62);
      sg.addColorStop(0, `rgba(248, 113, 113, ${0.42 * pulse})`);
      sg.addColorStop(1, 'rgba(248, 113, 113, 0)');
      ctx.fillStyle = sg;
      ctx.beginPath();
      ctx.arc(sx + sw / 2, sy + sh / 2, sh * 0.62, 0, Math.PI * 2);
      ctx.fill();

      if (isReady(shImg)) {
        ctx.drawImage(shImg, sx, sy, sw, sh);
      } else {
        ctx.fillStyle = `rgba(30, 41, 59, ${0.76 * pulse})`;
        ctx.strokeStyle = '#F87171';
        ctx.lineWidth = 4;
        roundRect(ctx, sx, sy, 34, sh, 14);
        ctx.fill();
        ctx.stroke();
      }

      ctx.fillStyle = '#991B1B';
      ctx.strokeStyle = '#FFFDE8';
      ctx.lineWidth = 2;
      const pw = 136;
      const px = Math.max(8, Math.min(canvasW - pw - 8, sx + sw / 2 - pw / 2));
      roundRect(ctx, px, sy - 24, pw, 22, 999);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#FFFDE8';
      ctx.font = '800 10px "Plus Jakarta Sans", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('🛡️ ESCUDO! ESPERE', px + pw / 2, sy - 13);
      ctx.restore();
    }

    if (hitFlash > 0) {
      ctx.save();
      ctx.globalAlpha = Math.min(0.6, hitFlash * 1.4);
      ctx.fillStyle = hitFlash > 0.25 ? '#FFFDE8' : '#FA551D';
      ctx.beginPath();
      ctx.ellipse(centerX, drawY + drawH * 0.52, drawW * 0.34, drawH * 0.36, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    const critWindowOpen = bossState && bossState.critWindowOpen;
    if ((weakSpotOpen || critWindowOpen) && !bagShieldActive) {
      const wx = centerX + shakeX;
      const wy = drawY + drawH * (act === 3 && weakSpotOpen ? 0.14 : 0.28);
      const pulse = 1 + Math.sin(animTime * 15) * 0.14;
      ctx.save();
      ctx.translate(wx, wy);
      ctx.scale(pulse, pulse);
      const grad = ctx.createRadialGradient(0, 0, 3, 0, 0, 30);
      grad.addColorStop(0, 'rgba(250, 204, 21, 0.92)');
      grad.addColorStop(0.55, 'rgba(250, 85, 29, 0.55)');
      grad.addColorStop(1, 'rgba(250, 85, 29, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(0, 0, 30, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#FFFDE8';
      ctx.lineWidth = 2.8;
      ctx.beginPath();
      ctx.arc(0, 0, 14, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#FFFDE8';
      ctx.font = '900 11px "Anton", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('✨ CRÍTICO!', 0, -19);
      ctx.restore();
    }

    // Barra de HP em 16 segmentos visíveis (32 meios-pontos)
    const barW = Math.min(canvasW - 24, Math.max(w + 40, 224));
    const barH = 12;
    const barX = Math.max(10, Math.min(canvasW - barW - 10, centerX - barW / 2));
    const barY = Math.max(52, drawY - 22);
    const segGap = 1.6;
    const segW = (barW - segGap * (segments - 1)) / segments;

    ctx.fillStyle = 'rgba(28, 38, 26, 0.92)';
    roundRect(ctx, barX - 4, barY - 4, barW + 8, barH + 8, 8);
    ctx.fill();

    const segColor = act === 3 ? '#EF4444' : act === 2 ? '#FA551D' : '#C8CE4A';
    for (let s = 0; s < segments; s++) {
      const sx = barX + s * (segW + segGap);
      ctx.fillStyle = 'rgba(255, 253, 232, 0.16)';
      roundRect(ctx, sx, barY, segW, barH, 2);
      ctx.fill();

      const segVal = Math.max(0, Math.min(2, hpHalfPoints - s * 2));
      if (segVal === 2) {
        ctx.fillStyle = segColor;
        roundRect(ctx, sx, barY, segW, barH, 2);
        ctx.fill();
      } else if (segVal === 1) {
        ctx.fillStyle = segColor;
        roundRect(ctx, sx, barY, segW * 0.5, barH, 2);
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
    getTopDownRoadLayout,
    drawHero,
    drawBeijaFlor,
    drawCollectible,
    drawOrganic,
    drawObstacle,
    drawPhysicalObstacle,
    drawPlatform,
    drawSurpriseBlock,
    drawCheckpoint,
    drawVfxSprite,
    drawBackground,
    drawTopDownTruckStage,
    drawSortingStage,
    drawTugOfWarHud,
    drawBoss,
  };
})();
