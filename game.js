/**
 * Motor 2D — Missão Recicla: Localiza Urbanismo (Rodada 3)
 * 1) Agachamento real (58% altura, segurar ABAIXAR, hitbox reduzida, folga >=20% sob rejeitos aéreos + sombra no chão)
 * 2) Chefão com ação: coletar carrega a lixeira -> botão LANÇAR joga contêiner em arco -> 3 acertos capturam e fecham a tampa!
 * 3) Fases de 42-50s com velocidade crescente (+36%), trechos temáticos a cada ~15s, chuva dourada (5s), sequência rápida e respiros
 * 4) Combo progressivo 2x->3x->4x, itens raros (50-100 pts), estrelas por fase e tempo total para desempate
 */
window.GameEngine = (() => {
  const COLLECTIBLE_TYPES = ['papel', 'pet', 'plastico', 'vidro', 'latinha'];
  const OBSTACLE_TYPES = ['comida', 'guardanapo', 'isopor', 'pilha', 'rejeito'];
  const SPECIAL_TYPES = ['dourado', 'coracao', 'ima', 'escudo'];

  let W = 960;
  let H = 540;
  let GROUND_Y = 448;
  let HERO_X = 140;
  let HERO_W = 64;
  let HERO_H = 96;
  let ITEM_SIZE = 52;
  let isPortraitMode = false;

  let canvas = null;
  let ctx = null;
  let rafId = null;
  let lastTs = 0;

  let state = null;
  let callbacks = {};

  let jumpHeld = false;
  let duckHeld = false;
  let jumpBufferTimer = 0;
  let touchStartY = null;
  let touchSwipedDown = false;

  function vibrate(pattern) {
    try {
      if (navigator && typeof navigator.vibrate === 'function') {
        navigator.vibrate(pattern);
      }
    } catch {}
  }

  function computeLayout() {
    const portrait = window.innerWidth <= 720 && window.innerHeight > window.innerWidth;
    isPortraitMode = portrait;
    if (portrait) {
      W = 420;
      H = 680;
      GROUND_Y = 588;
      HERO_X = 64;
      HERO_W = 84;
      HERO_H = 124;
      ITEM_SIZE = 60;
    } else {
      W = 960;
      H = 540;
      GROUND_Y = 448;
      HERO_X = 140;
      HERO_W = 64;
      HERO_H = 96;
      ITEM_SIZE = 52;
    }
    if (canvas) {
      canvas.width = W;
      canvas.height = H;
    }
  }

  function init(canvasEl, cb) {
    canvas = canvasEl;
    ctx = canvas.getContext('2d');
    callbacks = cb || {};
    computeLayout();
    window.addEventListener('resize', () => {
      const wasPortrait = isPortraitMode;
      computeLayout();
      if (state && wasPortrait !== isPortraitMode) {
        state.hero.x = HERO_X;
        state.hero.y = Math.min(state.hero.y, GROUND_Y - HERO_H);
        state.boss.w = isPortraitMode ? 142 : 162;
        state.boss.h = isPortraitMode ? 178 : 192;
        state.boss.x = W - state.boss.w - 14;
        state.boss.y = GROUND_Y - state.boss.h;
      }
    });
    bindControls();
  }

  function bindControls() {
    window.addEventListener('keydown', (e) => {
      if (!state || state.paused || state.mode === 'idle' || state.mode === 'celebrate' || state.mode === 'boss_capture') return;
      if (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW') {
        e.preventDefault();
        triggerJumpStart();
      } else if (e.code === 'ArrowDown' || e.code === 'KeyS') {
        e.preventDefault();
        triggerDuckStart();
      } else if ((e.code === 'Enter' || e.code === 'KeyF' || e.code === 'ShiftLeft' || e.code === 'ShiftRight') && state.mode === 'boss') {
        e.preventDefault();
        triggerThrowBin();
      } else if (e.code === 'Escape' || e.code === 'KeyP') {
        e.preventDefault();
        if (callbacks.onRequestPause) callbacks.onRequestPause();
      }
    });
    window.addEventListener('keyup', (e) => {
      if (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW') {
        jumpHeld = false;
      } else if (e.code === 'ArrowDown' || e.code === 'KeyS') {
        duckHeld = false;
      }
    });

    canvas.addEventListener('touchstart', (e) => {
      if (!state || state.paused || state.mode === 'idle' || state.mode === 'celebrate' || state.mode === 'boss_capture') return;
      e.preventDefault();
      window.SoundFX.unlock();
      const t = e.touches[0];
      touchStartY = t.clientY;
      touchSwipedDown = false;
      triggerJumpStart();
    }, { passive: false });

    canvas.addEventListener('touchmove', (e) => {
      if (!state || state.paused || touchStartY === null) return;
      e.preventDefault();
      const dy = e.touches[0].clientY - touchStartY;
      if (dy > 26 && !touchSwipedDown) {
        touchSwipedDown = true;
        jumpHeld = false;
        triggerDuckStart();
      }
    }, { passive: false });

    canvas.addEventListener('touchend', () => {
      jumpHeld = false;
      duckHeld = false;
      touchStartY = null;
    });

    canvas.addEventListener('mousedown', (e) => {
      if (!state || state.paused || state.mode === 'idle' || state.mode === 'celebrate' || state.mode === 'boss_capture') return;
      if (e.button !== 0) return;
      window.SoundFX.unlock();
      triggerJumpStart();
    });
    window.addEventListener('mouseup', () => {
      jumpHeld = false;
      duckHeld = false;
    });
  }

  function triggerJumpStart() {
    if (state) {
      state.idleTime = 0;
      state.activeActionTimer = 1.9;
    }
    duckHeld = false;
    jumpHeld = true;
    jumpBufferTimer = 0.15;
  }

  function triggerJumpEnd() {
    jumpHeld = false;
  }

  function triggerDuckStart() {
    if (!state || state.paused || state.mode === 'celebrate' || state.mode === 'boss' || state.mode === 'boss_capture') return;
    state.idleTime = 0;
    state.activeActionTimer = 1.9;
    duckHeld = true;
    if (state.hero.y < GROUND_Y - HERO_H - 4) {
      state.hero.vy = Math.max(state.hero.vy, 620);
    }
    if (state.hero.duckTimer <= 0.1) {
      window.SoundFX.duck();
    }
    state.hero.duckTimer = 0.85;
  }

  function triggerDuckEnd() {
    duckHeld = false;
  }

  function triggerDuck() {
    triggerDuckStart();
    duckHeld = false;
  }

  // Rodada 4 Frente 1: Lançar de volta o resíduo capturado na pilha do Super Chefão!
  function triggerThrowBin() {
    if (!state || state.paused || state.mode !== 'boss') return false;
    if (!state.boss.heldItem) {
      addPopup(state.hero.x + 44, state.hero.y - 16, 'CAPTURE UM RECICLÁVEL!', '#FFFDE8', '#FA551D');
      return false;
    }
    if (state.thrownBins.length >= 2) return false;

    const itemType = state.boss.heldItem;
    state.boss.heldItem = null;
    state.idleTime = 0;
    state.activeActionTimer = 2.0;

    const startX = state.hero.x + HERO_W * 0.72;
    const startY = state.hero.y + HERO_H * 0.35;
    const targetX = state.boss.x + state.boss.w * 0.45;
    const targetY = state.boss.y + state.boss.h * 0.45;

    state.thrownBins.push({
      t: 0,
      duration: 0.56,
      startX,
      startY,
      targetX,
      targetY,
      arcH: isPortraitMode ? 175 : 155,
      itemType,
      angle: 0,
    });

    window.SoundFX.throwBin();
    vibrate(20);
    notifyHud();
    return true;
  }

  function getComboMultiplier(streak) {
    if (streak >= 15) return 4;
    if (streak >= 10) return 3;
    if (streak >= 5) return 2;
    return 1;
  }

  function emptyPhaseItems() {
    return { papel: 0, pet: 0, plastico: 0, vidro: 0, latinha: 0 };
  }

  function clearTransientEffects() {
    if (!state) return;
    state.entities = [];
    state.particles = [];
    state.popups = [];
    state.aerialWarnings = [];
    state.thrownBins = [];
    state.shakeTimer = 0;
  }

  // Calcula posição Y exata de rejeito aéreo: base >= 17% da altura do herói ACIMA da cabeça agachada (58%),
  // acertando quem fica de pé (90%) e passando livre 100% das vezes ao agachar!
  function getAerialObstacleY(obsSize) {
    return Math.round(GROUND_Y - HERO_H * 0.75 - obsSize);
  }

  function startSession(heroId, options = {}) {
    computeLayout();
    const resolvedHero = heroId === 'maria_latinha' ? 'maria_latinha' : 'ze_coleta';
    const bossW = isPortraitMode ? 142 : 162;
    const bossH = isPortraitMode ? 178 : 192;

    state = {
      mode: 'phase', // 'tutorial' | 'phase' | 'celebrate' | 'boss' | 'boss_capture' | 'idle'
      paused: false,
      heroId: resolvedHero,
      phaseIndex: 0,
      score: 0,
      scoreAtPhaseStart: 0,
      itemsAtPhaseStart: 0,
      phaseScore: 0,
      phaseItems: emptyPhaseItems(),
      phaseStars: [0, 0, 0],
      heartsRemainingTotal: 0,
      totalTimeSec: 0,
      streak: 0,
      idleTime: 0,
      activeActionTimer: 0,
      itemsCollected: 0,
      quizCorrect: 0,
      quizTotal: 0,
      bossDefeated: false,
      animTime: 0,
      scrollX: 0,
      elapsed: 0,
      duration: 42,
      baseSpeed: 235,
      speed: 235,
      subZone: 0,
      lives: 3,
      entities: [],
      particles: [],
      popups: [],
      aerialWarnings: [],
      thrownBins: [],
      spawnTimer: 0.9,
      specialTimer: 8.0,
      goldenRainTimer: 0,
      goldenRainSpawn: 0,
      miniSeqDone: false,
      goldenRainDone: false,
      rareItemDone: false,
      breatherTimer: 0,
      bannerTimer: 2.0,
      celebrateTimer: 0,
      captureTimer: 0,
      lidSlammed: false,
      shakeTimer: 0,
      magnetTimer: 0,
      shieldActive: false,
      dizzyTimer: 0,
      tutorialStep: 0,
      bannerTitle: '',
      bannerSub: '',
      hero: {
        x: HERO_X,
        y: GROUND_Y - HERO_H,
        vy: 0,
        coyoteTimer: 0,
        duckTimer: 0,
        invulnTimer: 0,
      },
      boss: {
        x: W - bossW - 14,
        y: GROUND_Y - bossH,
        w: bossW,
        h: bossH,
        hp: 100,
        charge: 0, // 0..100 (3 recicláveis = 100%)
        hitsLanded: 0,
        hitFlash: 0,
        stunned: 0,
        quizTriggered: false,
        throwTimer: 1.0,
      },
    };

    if (options.runTutorial) {
      loadTutorial();
    } else {
      loadPhase(0);
    }

    lastTs = performance.now();
    if (rafId) cancelAnimationFrame(rafId);
    rafId = requestAnimationFrame(loop);
  }

  function loadTutorial() {
    clearTransientEffects();
    state.mode = 'tutorial';
    state.elapsed = 0;
    state.duration = 10;
    state.baseSpeed = isPortraitMode ? 185 : 215;
    state.speed = state.baseSpeed;
    state.tutorialStep = 0;
    state.lives = 3;
    state.hero.x = HERO_X;
    state.hero.y = GROUND_Y - HERO_H;
    state.hero.vy = 0;
    state.hero.duckTimer = 0;
    state.bannerTitle = 'TREINO RÁPIDO (10s)!';
    state.bannerSub = '👆 Toque em PULAR para pegar os recicláveis!';
    state.bannerTimer = 3.0;
    state.paused = false;
    notifyHud();
  }

  function skipTutorial() {
    if (!state || state.mode !== 'tutorial') return;
    localStorage.setItem('mr_tut_done', '1');
    loadPhase(0);
  }

  function loadPhase(index) {
    clearTransientEffects();
    const cfg = window.GAME_CONFIG.phases[index];
    state.mode = 'phase';
    state.phaseIndex = index;
    state.scoreAtPhaseStart = state.score;
    state.itemsAtPhaseStart = state.itemsCollected;
    state.phaseScore = 0;
    state.phaseItems = emptyPhaseItems();
    state.streak = 0;
    state.idleTime = 0;
    state.magnetTimer = 0;
    state.shieldActive = false;
    state.dizzyTimer = 0;
    state.elapsed = 0;
    state.duration = cfg.durationSec;
    state.baseSpeed = isPortraitMode ? Math.round(cfg.speed * 0.84) : cfg.speed;
    state.speed = state.baseSpeed;
    state.subZone = 0;
    state.lives = 3;
    state.spawnTimer = 0.85;
    state.specialTimer = 8.5 + Math.random() * 4;
    state.goldenRainTimer = 0;
    state.miniSeqDone = false;
    state.goldenRainDone = false;
    state.rareItemDone = false;
    state.breatherTimer = 0;
    state.hero.x = HERO_X;
    state.hero.y = GROUND_Y - HERO_H;
    state.hero.vy = 0;
    state.hero.duckTimer = 0;
    state.hero.invulnTimer = 0.6;
    state.bannerTitle = cfg.name.toUpperCase();
    state.bannerSub = cfg.subZones ? cfg.subZones[0] : cfg.location;
    state.bannerTimer = 2.0;
    state.paused = false;
    notifyHud();
  }

  function startBoss() {
    clearTransientEffects();
    const bCfg = window.GAME_CONFIG.boss;
    state.mode = 'boss';
    state.elapsed = 0;
    state.duration = bCfg.durationSec;
    state.speed = 230;
    state.lives = 3;
    state.idleTime = 0;
    state.activeActionTimer = 0;
    state.magnetTimer = 0;
    state.dizzyTimer = 0;
    duckHeld = false;
    state.hero.x = HERO_X;
    state.hero.y = GROUND_Y - HERO_H;
    state.hero.vy = 0;
    state.hero.duckTimer = 0;
    state.hero.invulnTimer = 0.6;
    state.boss.hp = 100;
    state.boss.heldItem = null;
    state.boss.telegraphTimer = 0;
    state.boss.pendingThrow = null;
    state.boss.hitsLanded = 0;
    state.boss.hitFlash = 0;
    state.boss.stunned = 0;
    state.boss.throwTimer = 0.9;
    state.captureTimer = 0;
    state.lidSlammed = false;
    state.bannerTitle = 'SUPER CHEFÃO DO DESPERDÍCIO!';
    state.bannerSub = 'Pule os rejeitos, capture recicláveis e LANCE de volta!';
    state.bannerTimer = 2.6;
    state.paused = false;
    notifyHud();
  }

  function pause() {
    if (state) state.paused = true;
  }

  function resume() {
    if (state) {
      state.paused = false;
      lastTs = performance.now();
    }
  }

  function isPaused() {
    return Boolean(state && state.paused);
  }

  function stop() {
    if (rafId) cancelAnimationFrame(rafId);
    rafId = null;
    if (state) state.mode = 'idle';
  }

  function applyQuizResult(isCorrect, isBossQuiz, speedBonus = 0) {
    if (!state) return;
    state.quizTotal += 1;
    if (isCorrect) {
      state.quizCorrect += 1;
      const base = 50;
      const bonus = base + Math.max(0, Math.round(speedBonus));
      state.score += bonus;
    }
    notifyHud();
  }

  function continueAfterPhaseQuiz() {
    if (!state) return;
    clearTransientEffects();
    if (state.phaseIndex + 1 < window.GAME_CONFIG.phases.length) {
      loadPhase(state.phaseIndex + 1);
    } else {
      startBoss();
    }
  }

  function getSessionStats() {
    if (!state) return null;
    const totalStars = state.phaseStars.reduce((a, b) => a + b, 0);
    return {
      score: state.score,
      itemsCollected: state.itemsCollected,
      bossDefeated: state.bossDefeated,
      quizCorrect: state.quizCorrect,
      quizTotal: state.quizTotal,
      heroId: state.heroId,
      stars: totalStars,
      heartsRemaining: state.heartsRemainingTotal,
      totalTimeSec: Math.round(state.totalTimeSec),
    };
  }

  function notifyHud() {
    if (!callbacks.onHudUpdate || !state) return;
    const progress =
      state.mode === 'boss' || state.mode === 'boss_capture'
        ? (100 - state.boss.hp) / 100
        : state.mode === 'celebrate'
        ? 1
        : Math.min(1, state.elapsed / state.duration);
    const cfg = window.GAME_CONFIG.phases[state.phaseIndex];
    const subLabel = cfg && cfg.subZones ? cfg.subZones[state.subZone] : '';
    const label =
      state.mode === 'tutorial'
        ? 'TREINO RÁPIDO'
        : state.mode === 'boss' || state.mode === 'boss_capture'
        ? 'SUPER CHEFÃO'
        : `${cfg.name}${subLabel ? ` · ${subLabel}` : ''}`;

    callbacks.onHudUpdate({
      score: state.score,
      lives: state.lives,
      items: state.itemsCollected,
      progress,
      label,
      mode: state.mode,
      timeLeft: Math.max(0, Math.ceil(state.duration - state.elapsed)),
      bossHp: Math.round(state.boss.hp),
      bossHeldItem: state.boss.heldItem,
      bossHits: state.boss.hitsLanded,
      comboMult: getComboMultiplier(state.streak),
      magnetSec: Math.ceil(state.magnetTimer),
      shield: state.shieldActive,
    });
  }

  function spawnBurst(x, y, color, count = 12) {
    for (let i = 0; i < count; i++) {
      const ang = (Math.PI * 2 * i) / count + Math.random() * 0.4;
      const spd = 80 + Math.random() * 190;
      state.particles.push({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 60,
        life: 0.45 + Math.random() * 0.25,
        maxLife: 0.7,
        size: 4 + Math.random() * 4,
        color,
      });
    }
  }

  function addPopup(x, y, text, color, bgColor = '#273E24') {
    state.popups.push({ x, y, text, color, bgColor, life: 0.9, maxLife: 0.9 });
  }

  function queueAerialHazard(speed, xOffset = 120) {
    const obsSize = ITEM_SIZE - 4;
    const yPos = getAerialObstacleY(obsSize);
    state.aerialWarnings.push({ y: yPos + obsSize / 2, life: 0.7, maxLife: 0.7 });
    const obsType = OBSTACLE_TYPES[Math.floor(Math.random() * OBSTACLE_TYPES.length)];
    state.entities.push({
      kind: 'obstacle',
      type: obsType,
      x: W + xOffset,
      y: yPos,
      size: obsSize,
      vx: -speed,
      vy: 0,
      aerial: true,
    });
  }

  function spawnPhaseWave() {
    const spawnX = W + 60;
    const roll = Math.random();

    if (state.idleTime > 3.0) {
      const obsType = OBSTACLE_TYPES[Math.floor(Math.random() * OBSTACLE_TYPES.length)];
      state.entities.push({
        kind: 'obstacle',
        type: obsType,
        x: spawnX,
        y: GROUND_Y - ITEM_SIZE + 2,
        size: ITEM_SIZE - 4,
        vx: -state.speed,
        vy: 0,
      });
      state.entities.push({
        kind: 'collectible',
        type: COLLECTIBLE_TYPES[Math.floor(Math.random() * COLLECTIBLE_TYPES.length)],
        x: spawnX + 2,
        y: GROUND_Y - HERO_H - 76,
        size: ITEM_SIZE,
        vx: -state.speed,
        vy: 0,
      });
      state.spawnTimer = 1.35;
      return;
    }

    if (roll < 0.46) {
      const baseType = COLLECTIBLE_TYPES[Math.floor(Math.random() * COLLECTIBLE_TYPES.length)];
      for (let i = 0; i < 3; i++) {
        const arc = Math.sin((i / 2) * Math.PI) * 56 + HERO_H + 14;
        state.entities.push({
          kind: 'collectible',
          type: i === 1 ? COLLECTIBLE_TYPES[Math.floor(Math.random() * COLLECTIBLE_TYPES.length)] : baseType,
          x: spawnX + i * (ITEM_SIZE + 16),
          y: GROUND_Y - arc,
          size: ITEM_SIZE,
          vx: -state.speed,
          vy: 0,
        });
      }
      state.spawnTimer = 1.4;
    } else if (roll < 0.76) {
      const obsType = OBSTACLE_TYPES[Math.floor(Math.random() * OBSTACLE_TYPES.length)];
      state.entities.push({
        kind: 'obstacle',
        type: obsType,
        x: spawnX,
        y: GROUND_Y - ITEM_SIZE + 2,
        size: ITEM_SIZE - 4,
        vx: -state.speed,
        vy: 0,
      });
      state.entities.push({
        kind: 'collectible',
        type: COLLECTIBLE_TYPES[Math.floor(Math.random() * COLLECTIBLE_TYPES.length)],
        x: spawnX + 2,
        y: GROUND_Y - HERO_H - 78,
        size: ITEM_SIZE,
        vx: -state.speed,
        vy: 0,
      });
      state.spawnTimer = 1.55;
    } else {
      queueAerialHazard(state.speed, 120);
      state.entities.push({
        kind: 'collectible',
        type: COLLECTIBLE_TYPES[Math.floor(Math.random() * COLLECTIBLE_TYPES.length)],
        x: W + 122,
        y: GROUND_Y - ITEM_SIZE + 6,
        size: ITEM_SIZE - 4,
        vx: -state.speed,
        vy: 0,
      });
      state.spawnTimer = 1.7;
    }
  }

  function spawnSpecialItem(forceType = null) {
    let type = forceType || SPECIAL_TYPES[Math.floor(Math.random() * SPECIAL_TYPES.length)];
    if (type === 'coracao' && state.lives >= 3) type = 'dourado';
    if (type === 'escudo' && state.shieldActive) type = 'ima';

    const yPos = type === 'raro'
      ? GROUND_Y - HERO_H - 108 - Math.round(Math.random() * 24)
      : GROUND_Y - HERO_H - 64;

    state.entities.push({
      kind: 'special',
      type,
      rareValue: type === 'raro' ? [50, 75, 100][Math.floor(Math.random() * 3)] : 50,
      x: W + 70,
      y: yPos,
      size: ITEM_SIZE,
      vx: -state.speed,
      vy: 0,
    });
  }

  // Rodada 4 Frente 1: Telegrafia antes de cada arremesso do Chefão!
  // Rejeitos vêm sempre no chão (pulo resolve tudo); capturáveis vêm em pé OU no alto (pular)!
  function queueBossTelegraph() {
    const needItem = !state.boss.heldItem;
    const isCollectible = needItem ? Math.random() < 0.56 : Math.random() < 0.34;
    const type = isCollectible
      ? COLLECTIBLE_TYPES[Math.floor(Math.random() * COLLECTIBLE_TYPES.length)]
      : OBSTACLE_TYPES[Math.floor(Math.random() * OBSTACLE_TYPES.length)];

    const obsSize = ITEM_SIZE - 4;
    let targetY = GROUND_Y - obsSize + 2;
    let high = false;
    if (isCollectible) {
      high = Math.random() < 0.52;
      targetY = high
        ? GROUND_Y - HERO_H - 92 // altura ideal no ápice do pulo
        : GROUND_Y - Math.round(HERO_H * 0.56); // altura em pé!
    }

    state.boss.pendingThrow = { isCollectible, type, targetY, high };
    state.boss.telegraphTimer = 0.52;
  }

  function releaseBossThrow() {
    const p = state.boss.pendingThrow;
    if (!p) return;
    state.boss.pendingThrow = null;

    // Ritmo crescente conforme o HP do Chefão cai (+30% velocidade)
    const pace = 1 + ((100 - state.boss.hp) / 100) * 0.32;
    const baseVx = (isPortraitMode ? 205 : 255) * pace;
    const obsSize = ITEM_SIZE - 4;

    state.entities.push({
      kind: p.isCollectible ? 'collectible' : 'obstacle',
      type: p.type,
      x: state.boss.x - 10,
      y: p.targetY,
      size: p.isCollectible ? ITEM_SIZE : obsSize,
      vx: -(baseVx + Math.random() * 35),
      vy: 0,
      aerial: false, // no Chefão nunca exige agachar — pulo resolve tudo!
    });

    const baseInterval = Math.max(0.88, 1.38 - ((100 - state.boss.hp) / 100) * 0.42);
    state.boss.throwTimer = state.boss.stunned > 0 ? baseInterval * 1.3 : baseInterval;
  }

  function update(dt) {
    if (!state || state.paused || state.mode === 'idle') return;

    state.animTime += dt;
    if (state.mode === 'phase' || state.mode === 'boss') {
      state.totalTimeSec += dt;
    }
    if (state.shakeTimer > 0) state.shakeTimer = Math.max(0, state.shakeTimer - dt);
    if (state.dizzyTimer > 0) state.dizzyTimer = Math.max(0, state.dizzyTimer - dt);
    if (state.magnetTimer > 0) state.magnetTimer = Math.max(0, state.magnetTimer - dt);
    if (state.activeActionTimer > 0) state.activeActionTimer = Math.max(0, state.activeActionTimer - dt);

    for (let i = state.aerialWarnings.length - 1; i >= 0; i--) {
      state.aerialWarnings[i].life -= dt;
      if (state.aerialWarnings[i].life <= 0) state.aerialWarnings.splice(i, 1);
    }

    // Vitória do Chefão: animação da pilha sendo capturada no contêiner e tampa fechando!
    if (state.mode === 'boss_capture') {
      state.captureTimer += dt;
      if (!state.lidSlammed && state.captureTimer >= 0.72) {
        state.lidSlammed = true;
        state.shakeTimer = 0.25;
        window.SoundFX.lidSlam();
        vibrate([45, 30, 70]);
        spawnBurst(state.boss.x + state.boss.w / 2, state.boss.y + 40, '#C8CE4A', 30);
      }
      if (Math.random() < dt * 32) {
        const colors = ['#FA551D', '#C8CE4A', '#FFFDE8', '#1B198C'];
        state.particles.push({
          x: Math.random() * W,
          y: -10,
          vx: (Math.random() - 0.5) * 90,
          vy: 130 + Math.random() * 140,
          life: 1.4,
          maxLife: 1.4,
          size: 6 + Math.random() * 5,
          color: colors[Math.floor(Math.random() * colors.length)],
        });
      }
      for (let i = state.particles.length - 1; i >= 0; i--) {
        const p = state.particles[i];
        p.life -= dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        if (p.life <= 0) state.particles.splice(i, 1);
      }
      if (state.captureTimer >= 2.2) {
        finishBoss(true);
      }
      return;
    }

    if (state.mode === 'celebrate') {
      state.celebrateTimer -= dt;
      if (Math.random() < dt * 28) {
        const colors = ['#FA551D', '#C8CE4A', '#FFFDE8', '#1B198C'];
        state.particles.push({
          x: Math.random() * W,
          y: -10,
          vx: (Math.random() - 0.5) * 90,
          vy: 120 + Math.random() * 140,
          life: 1.4,
          maxLife: 1.4,
          size: 6 + Math.random() * 5,
          color: colors[Math.floor(Math.random() * colors.length)],
        });
      }
      for (let i = state.particles.length - 1; i >= 0; i--) {
        const p = state.particles[i];
        p.life -= dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        if (p.life <= 0) state.particles.splice(i, 1);
      }
      if (state.celebrateTimer <= 0) {
        state.paused = true;
        const cfg = window.GAME_CONFIG.phases[state.phaseIndex];
        clearTransientEffects();
        if (callbacks.onPhaseClear) {
          callbacks.onPhaseClear({
            phaseIndex: state.phaseIndex,
            phaseName: cfg.name,
            phaseItems: { ...state.phaseItems },
            phaseScore: state.phaseScore,
            phaseStars: state.phaseStars[state.phaseIndex],
            totalScore: state.score,
            heroId: state.heroId,
          });
        } else if (callbacks.onTriggerQuiz) {
          callbacks.onTriggerQuiz({ isBoss: false, phaseIndex: state.phaseIndex });
        }
      }
      return;
    }

    state.elapsed += dt;
    state.idleTime += dt;

    // Velocidade crescente nas fases (+36% no terço final!) — Frente 3
    if (state.mode === 'phase') {
      const pct = Math.min(1, state.elapsed / state.duration);
      state.speed = Math.round(state.baseSpeed * (1 + pct * 0.36));

      // Trechos temáticos a cada ~15 segundos
      const newSub = pct >= 0.67 ? 2 : pct >= 0.34 ? 1 : 0;
      if (newSub !== state.subZone) {
        state.subZone = newSub;
        const cfg = window.GAME_CONFIG.phases[state.phaseIndex];
        if (cfg.subZones && cfg.subZones[newSub]) {
          state.bannerTitle = `📍 ${cfg.subZones[newSub].toUpperCase()}`;
          state.bannerSub = newSub === 2 ? 'Reta final — velocidade aumentada!' : 'Seguindo a travessia!';
          state.bannerTimer = 1.8;
        }
      }
    }

    state.scrollX += (state.mode === 'boss' ? 40 : state.speed) * dt;
    if (state.bannerTimer > 0) state.bannerTimer -= dt;

    // Física do herói (coyote time 150ms + buffer 150ms + segurar ABAIXAR!)
    const hero = state.hero;
    const onGround = hero.y >= GROUND_Y - HERO_H - 0.5;
    if (onGround) {
      hero.coyoteTimer = 0.15;
      if (Math.random() < dt * 9) {
        state.particles.push({
          x: hero.x + 12,
          y: GROUND_Y - 4,
          vx: -65 - Math.random() * 40,
          vy: -18 - Math.random() * 25,
          life: 0.28,
          maxLife: 0.28,
          size: 3.5 + Math.random() * 2.5,
          color: 'rgba(255, 253, 232, 0.75)',
        });
      }
    } else {
      hero.coyoteTimer = Math.max(0, hero.coyoteTimer - dt);
    }

    if (jumpBufferTimer > 0) jumpBufferTimer -= dt;
    if (duckHeld) {
      hero.duckTimer = Math.max(hero.duckTimer, 0.22);
    } else if (hero.duckTimer > 0) {
      hero.duckTimer -= dt;
    }
    if (hero.invulnTimer > 0) hero.invulnTimer -= dt;

    if (jumpBufferTimer > 0 && hero.coyoteTimer > 0) {
      hero.vy = isPortraitMode ? -790 : -720;
      hero.coyoteTimer = 0;
      hero.duckTimer = 0;
      duckHeld = false;
      jumpBufferTimer = 0;
      spawnBurst(hero.x + HERO_W / 2, GROUND_Y - 4, '#FFFDE8', 6);
      window.SoundFX.jump();
    }

    const gravity = jumpHeld && hero.vy < 0 ? 1060 : 1920;
    hero.vy += gravity * dt;
    hero.y += hero.vy * dt;
    if (hero.y > GROUND_Y - HERO_H) {
      hero.y = GROUND_Y - HERO_H;
      hero.vy = 0;
    }

    // Spawns & Mini-desafios (Frente 3)
    if (state.mode === 'tutorial') {
      if (state.tutorialStep === 0 && state.elapsed >= 0.8) {
        state.tutorialStep = 1;
        for (let i = 0; i < 3; i++) {
          state.entities.push({
            kind: 'collectible',
            type: COLLECTIBLE_TYPES[i],
            x: W + 40 + i * (ITEM_SIZE + 14),
            y: GROUND_Y - HERO_H - 40 - Math.sin((i / 2) * Math.PI) * 35,
            size: ITEM_SIZE,
            vx: -state.speed,
            vy: 0,
          });
        }
      } else if (state.tutorialStep === 1 && state.elapsed >= 4.2) {
        state.tutorialStep = 2;
        state.bannerTitle = 'AGORA ABAIXE! 👇';
        state.bannerSub = 'Segure ABAIXAR ou deslize para passar por baixo!';
        state.bannerTimer = 2.6;
        queueAerialHazard(state.speed * 0.92, 120);
      } else if (state.elapsed >= state.duration) {
        localStorage.setItem('mr_tut_done', '1');
        loadPhase(0);
        return;
      }
    } else if (state.mode === 'phase') {
      // Mini-desafio 1 (~14s): Sequência rápida pulo -> abaixar + respiro de 2s
      if (!state.miniSeqDone && state.elapsed >= 13.5 && state.elapsed < state.duration - 10) {
        state.miniSeqDone = true;
        state.bannerTitle = '⚡ SEQUÊNCIA RÁPIDA!';
        state.bannerSub = 'Pule o baixo e abaixe no alto!';
        state.bannerTimer = 1.6;
        const obsSize = ITEM_SIZE - 4;
        state.entities.push({
          kind: 'obstacle',
          type: 'rejeito',
          x: W + 80,
          y: GROUND_Y - obsSize + 2,
          size: obsSize,
          vx: -state.speed,
          vy: 0,
        });
        queueAerialHazard(state.speed, 340);
        state.breatherTimer = 2.4;
      }

      // Mini-desafio 2 (~26s): Chuva de itens dourados por 5 segundos!
      if (!state.goldenRainDone && state.elapsed >= 25.5 && state.elapsed < state.duration - 8) {
        state.goldenRainDone = true;
        state.goldenRainTimer = 5.0;
        state.goldenRainSpawn = 0.25;
        state.bannerTitle = '✨ CHUVA DOURADA (5s)!';
        state.bannerSub = 'Aproveite o respiro e colete tudo!';
        state.bannerTimer = 1.8;
      }

      // Mini-desafio 3 (~36s): Item raro alto (+50 a +100 pts!)
      if (!state.rareItemDone && state.elapsed >= state.duration - 8.5) {
        state.rareItemDone = true;
        spawnSpecialItem('raro');
        addPopup(W - 90, 140, '💎 ITEM RARO!', '#2DD4BF', '#273E24');
      }

      if (state.goldenRainTimer > 0) {
        state.goldenRainTimer -= dt;
        state.goldenRainSpawn -= dt;
        if (state.goldenRainSpawn <= 0) {
          state.goldenRainSpawn = 0.52;
          state.entities.push({
            kind: 'collectible',
            type: COLLECTIBLE_TYPES[Math.floor(Math.random() * COLLECTIBLE_TYPES.length)],
            x: W + 40,
            y: GROUND_Y - HERO_H - 20 - Math.round(Math.random() * 75),
            size: ITEM_SIZE,
            vx: -state.speed,
            vy: 0,
          });
        }
        if (state.goldenRainTimer <= 0) {
          state.breatherTimer = 1.8;
        }
      } else if (state.breatherTimer > 0) {
        state.breatherTimer -= dt;
      } else {
        state.spawnTimer -= dt;
        if (state.spawnTimer <= 0 && state.elapsed < state.duration - 2.2) {
          spawnPhaseWave();
        }
      }

      state.specialTimer -= dt;
      if (state.specialTimer <= 0 && state.elapsed < state.duration - 4.0) {
        spawnSpecialItem();
        state.specialTimer = 10 + Math.random() * 5;
      }
    } else if (state.mode === 'boss') {
      if (state.boss.hitFlash > 0) state.boss.hitFlash -= dt;
      if (state.boss.stunned > 0) state.boss.stunned -= dt;

      if (state.boss.telegraphTimer > 0) {
        state.boss.telegraphTimer -= dt;
        if (state.boss.telegraphTimer <= 0) {
          releaseBossThrow();
        }
      } else {
        state.boss.throwTimer -= dt;
        if (state.boss.throwTimer <= 0) {
          queueBossTelegraph();
        }
      }

      // Atualizar resíduos devolvidos em arco contra o Chefão (7 acertos vencem!)
      const hitsToWin = window.GAME_CONFIG.boss.hitsToWin || 7;
      const dmgPerHit = Math.ceil(100 / hitsToWin); // 15% por golpe -> 7 acertos = 100%

      for (let i = state.thrownBins.length - 1; i >= 0; i--) {
        const b = state.thrownBins[i];
        b.t += dt / b.duration;
        b.angle += dt * 13;
        if (b.t >= 1) {
          state.boss.hp = Math.max(0, state.boss.hp - dmgPerHit);
          state.boss.hitsLanded += 1;
          state.boss.hitFlash = 0.45;
          state.shakeTimer = 0.22;
          state.score += 50;
          spawnBurst(b.targetX, b.targetY, '#FA551D', 20);
          spawnBurst(b.targetX, b.targetY, '#C8CE4A', 14);
          addPopup(b.targetX - 10, b.targetY - 24, `-${dmgPerHit}% HP! 💥`, '#FFFDE8', '#FA551D');
          window.SoundFX.bossHit();
          vibrate(35);
          state.thrownBins.splice(i, 1);

          if (state.boss.hp <= 0) {
            state.mode = 'boss_capture';
            state.captureTimer = 0;
            state.lidSlammed = false;
            state.entities = [];
            state.aerialWarnings = [];
            state.boss.pendingThrow = null;
            state.boss.telegraphTimer = 0;
            state.bannerTitle = '🎉 PILHA CAPTURADA!';
            state.bannerSub = 'Super Chefão vencido e tampado no contêiner!';
            state.bannerTimer = 2.2;
            window.SoundFX.victory();
            notifyHud();
            return;
          }
        }
      }
    }

    // Hitbox com folga generosa (agachamento só nas fases/tutorial; no Chefão só pula e lança)
    const isDucking = state.mode !== 'boss' && (duckHeld || hero.duckTimer > 0) && hero.y >= GROUND_Y - HERO_H - 12;
    const hbW = Math.round(HERO_W * 0.54);
    const hbX = hero.x + Math.round((HERO_W - hbW) / 2);
    const hbH = isDucking ? Math.round(HERO_H * 0.40) : Math.round(HERO_H * 0.86);
    const hbY = isDucking ? GROUND_Y - hbH - 2 : hero.y + Math.round(HERO_H * 0.08);

    const maxPhaseScore = window.GAME_CONFIG.maxPhaseScore || 650;

    for (let i = state.entities.length - 1; i >= 0; i--) {
      const ent = state.entities[i];

      if (state.magnetTimer > 0 && ent.kind === 'collectible') {
        const dx = (hero.x + HERO_W / 2) - (ent.x + ent.size / 2);
        const dy = (hero.y + HERO_H / 2) - (ent.y + ent.size / 2);
        const dist = Math.hypot(dx, dy);
        if (dist < 260 && dist > 1) {
          ent.x += (dx / dist) * 420 * dt;
          ent.y += (dy / dist) * 420 * dt;
        }
      }

      ent.x += ent.vx * dt;
      ent.y += ent.vy * dt;

      if (ent.x + ent.size < -80) {
        state.entities.splice(i, 1);
        continue;
      }

      const pad = ent.kind === 'obstacle' ? 12 : -6;
      const ex = ent.x + pad;
      const ey = ent.y + pad;
      const es = ent.size - pad * 2;

      const overlaps =
        hbX < ex + es &&
        hbX + hbW > ex &&
        hbY < ey + es &&
        hbY + hbH > ey;

      if (overlaps) {
        if (ent.kind === 'special') {
          if (ent.type === 'raro') {
            const rv = ent.rareValue || 75;
            const pts = state.mode === 'phase' ? Math.min(rv, Math.max(0, maxPhaseScore - state.phaseScore)) : rv;
            state.score += pts;
            if (state.mode === 'phase') state.phaseScore += pts;
            addPopup(ent.x + 14, ent.y, `+${pts} RARO! 💎`, '#2DD4BF', '#273E24');
            window.SoundFX.rareItem();
          } else if (ent.type === 'dourado') {
            const pts = state.mode === 'phase' ? Math.min(50, Math.max(0, maxPhaseScore - state.phaseScore)) : 50;
            state.score += pts;
            if (state.mode === 'phase') state.phaseScore += pts;
            addPopup(ent.x + 14, ent.y, pts > 0 ? `+${pts} OURO!` : 'OURO!', '#FACC15', '#78350F');
            window.SoundFX.quizCorrect();
          } else if (ent.type === 'coracao') {
            state.lives = Math.min(3, state.lives + 1);
            addPopup(ent.x + 14, ent.y, '+1 ❤️ VIDA!', '#FFFDE8', '#DC2626');
            window.SoundFX.quizCorrect();
          } else if (ent.type === 'ima') {
            state.magnetTimer = 5.0;
            addPopup(ent.x + 14, ent.y, '🧲 ÍMÃ 5s!', '#FFFDE8', '#FA551D');
            window.SoundFX.quizCorrect();
          } else if (ent.type === 'escudo') {
            state.shieldActive = true;
            addPopup(ent.x + 14, ent.y, '🛡️ ESCUDO!', '#FFFDE8', '#1B198C');
            window.SoundFX.quizCorrect();
          }
          spawnBurst(ent.x + ent.size / 2, ent.y + ent.size / 2, '#FACC15', 16);
          vibrate(25);
          state.entities.splice(i, 1);
        } else if (ent.kind === 'collectible') {
          if (state.mode === 'tutorial') {
            spawnBurst(ent.x + ent.size / 2, ent.y + ent.size / 2, '#C8CE4A', 10);
            addPopup(ent.x + 14, ent.y, 'ISSO AÍ! ♻️', '#C8CE4A', '#273E24');
            window.SoundFX.collect(2);
            state.entities.splice(i, 1);
            continue;
          }

          if (state.mode === 'boss') {
            // Captura automática em pé ou no pulo (1 resíduo por vez na mão)
            state.score += 10;
            state.itemsCollected += 1;
            if (!state.boss.heldItem) {
              state.boss.heldItem = ent.type;
              addPopup(ent.x + 16, ent.y, '♻️ CAPTUROU! LANCE!', '#C8CE4A', '#273E24');
              window.SoundFX.collect(5);
            } else {
              addPopup(ent.x + 16, ent.y, '+10 (LANCE A MÃO!)', '#C8CE4A', '#273E24');
              window.SoundFX.collect(2);
            }
            spawnBurst(ent.x + ent.size / 2, ent.y + ent.size / 2, '#C8CE4A', 12);
            vibrate(14);
            state.entities.splice(i, 1);
            continue;
          }

          const prevMult = getComboMultiplier(state.streak);
          state.streak += 1;
          const mult = getComboMultiplier(state.streak);
          if (mult > prevMult) {
            window.SoundFX.comboUp();
            addPopup(hero.x + 40, hero.y - 26, `🔥 COMBO ${mult}X!`, '#FACC15', '#1B198C');
          }

          const basePts = 10 * mult;
          const pts = Math.min(basePts, Math.max(0, maxPhaseScore - state.phaseScore));
          if (pts > 0) {
            state.score += pts;
            state.phaseScore += pts;
          }
          state.itemsCollected += 1;
          if (state.phaseItems && ent.type in state.phaseItems) {
            state.phaseItems[ent.type] += 1;
          }
          spawnBurst(ent.x + ent.size / 2, ent.y + ent.size / 2, mult >= 2 ? '#FACC15' : '#C8CE4A', 11);
          addPopup(
            ent.x + 16,
            ent.y,
            pts > 0 ? (mult >= 2 ? `+${pts} (${mult}X)` : `+${pts}`) : 'TETO!',
            mult >= 2 ? '#FACC15' : '#C8CE4A',
            '#273E24'
          );
          window.SoundFX.collect(state.streak);
          vibrate(14);
          state.entities.splice(i, 1);
        } else if (hero.invulnTimer <= 0) {
          if (state.mode === 'tutorial') {
            addPopup(hero.x + 28, hero.y - 12, 'ABAIXE A TEMPO!', '#FFFDE8', '#FA551D');
            state.entities.splice(i, 1);
            continue;
          }

          if (state.shieldActive) {
            state.shieldActive = false;
            hero.invulnTimer = 1.0;
            spawnBurst(hero.x + HERO_W / 2, hero.y + HERO_H / 2, '#38BDF8', 18);
            addPopup(hero.x + 28, hero.y - 12, '🛡️ PROTEGIDO!', '#FFFDE8', '#1B198C');
            window.SoundFX.bossHit();
            vibrate(25);
            state.entities.splice(i, 1);
            continue;
          }

          state.lives = Math.max(0, state.lives - 1);
          state.streak = 0;
          state.shakeTimer = 0.24;
          state.dizzyTimer = 1.1;
          hero.invulnTimer = 1.5;
          spawnBurst(hero.x + HERO_W / 2, hero.y + HERO_H / 2, '#FA551D', 14);
          addPopup(hero.x + 28, hero.y - 12, 'OPA! REJEITO!', '#FFFDE8', '#B91C1C');
          window.SoundFX.hurt();
          vibrate(45);
          state.entities.splice(i, 1);

          if (state.lives <= 0 && state.mode === 'phase') {
            state.score = state.scoreAtPhaseStart;
            state.itemsCollected = state.itemsAtPhaseStart;
            state.phaseScore = 0;
            state.phaseItems = emptyPhaseItems();
            state.streak = 0;
            state.magnetTimer = 0;
            state.shieldActive = false;
            state.bannerTitle = 'TENTANDO DE NOVO!';
            state.bannerSub = 'Os pontos desta fase recomeçam do zero.';
            state.bannerTimer = 2.2;
            state.lives = 3;
            state.elapsed = 0;
            state.entities = [];
            state.popups = [];
            hero.invulnTimer = 1.5;
          }
          // No Chefão: errar perde coração, mas NÃO zera a luta nem os pontos!
        }
      }
    }

    for (let i = state.particles.length - 1; i >= 0; i--) {
      const p = state.particles[i];
      p.life -= dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 420 * dt;
      if (p.life <= 0) state.particles.splice(i, 1);
    }
    for (let i = state.popups.length - 1; i >= 0; i--) {
      const pop = state.popups[i];
      pop.life -= dt;
      pop.y -= 48 * dt;
      if (pop.life <= 0) state.popups.splice(i, 1);
    }

    if (state.mode === 'phase' && state.elapsed >= state.duration) {
      // Estrelas da fase = corações restantes (1 a 3)
      state.phaseStars[state.phaseIndex] = Math.max(1, state.lives);
      state.heartsRemainingTotal += Math.max(0, state.lives);
      state.mode = 'celebrate';
      state.celebrateTimer = 1.7;
      state.entities = [];
      state.popups = [];
      state.aerialWarnings = [];
      state.hero.y = GROUND_Y - HERO_H;
      state.hero.vy = 0;
      state.hero.duckTimer = 0;
      duckHeld = false;
      state.bannerTitle = '🎉 FASE SUPERADA!';
      state.bannerSub = `${'⭐'.repeat(state.phaseStars[state.phaseIndex])} ${window.GAME_CONFIG.phases[state.phaseIndex].name}`;
      state.bannerTimer = 1.7;
      spawnBurst(state.hero.x + HERO_W / 2, state.hero.y + 10, '#C8CE4A', 22);
      spawnBurst(W / 2, 160, '#FA551D', 24);
      window.SoundFX.phaseClear();
      vibrate([35, 30, 55]);
      notifyHud();
      return;
    }

    if (state.mode === 'boss' && state.elapsed >= state.duration) {
      finishBoss(false);
      return;
    }

    notifyHud();
  }

  function finishBoss(won) {
    state.paused = true;
    state.mode = 'idle';
    const timeLeft = Math.max(0, state.duration - state.elapsed);
    clearTransientEffects();
    if (won) {
      state.bossDefeated = true;
      // Bônus vitória + bônus de tempo contínuo (Frente 4)
      const timeBonus = Math.round(timeLeft * 3);
      state.score += 250 + timeBonus;
      state.heartsRemainingTotal += Math.max(0, state.lives);
    }
    if (callbacks.onSessionFinish) {
      callbacks.onSessionFinish(getSessionStats());
    }
  }

  function draw() {
    if (!ctx || !state) return;
    ctx.clearRect(0, 0, W, H);

    ctx.save();
    if (state.shakeTimer > 0) {
      const mag = (state.shakeTimer / 0.24) * 8;
      ctx.translate((Math.random() - 0.5) * mag * 2, (Math.random() - 0.5) * mag * 2);
    }

    const bgType =
      state.mode === 'boss' || state.mode === 'boss_capture'
        ? 'boss'
        : state.mode === 'tutorial'
        ? 'sede'
        : window.GAME_CONFIG.phases[state.phaseIndex].bgType;

    window.Sprites.drawBackground(ctx, bgType, W, H, GROUND_Y, state.scrollX, state.animTime);

    // Matiz sutil por trecho temático (~15s) para reforçar sensação de travessia
    if (state.mode === 'phase' && state.subZone > 0) {
      ctx.fillStyle = state.subZone === 1 ? 'rgba(250, 204, 21, 0.06)' : 'rgba(250, 85, 29, 0.09)';
      ctx.fillRect(0, 0, W, GROUND_Y);
    }

    if (state.mode === 'boss' || state.mode === 'boss_capture') {
      const capProg = state.mode === 'boss_capture' ? Math.min(1, state.captureTimer / 1.1) : 0;
      window.Sprites.drawBoss(
        ctx,
        state.boss.x,
        state.boss.y,
        state.boss.w,
        state.boss.h,
        state.animTime,
        state.boss.hitFlash,
        state.boss.stunned,
        state.boss.hp,
        capProg
      );
    }

    // Entidades + sombra vermelha no chão abaixo de rejeitos aéreos (Frente 1)
    for (const ent of state.entities) {
      if (ent.kind === 'collectible' || ent.kind === 'special') {
        window.Sprites.drawCollectible(ctx, ent.type, ent.x, ent.y, ent.size, state.animTime);
      } else {
        if (ent.aerial) {
          ctx.save();
          ctx.fillStyle = 'rgba(220, 38, 38, 0.35)';
          ctx.beginPath();
          ctx.ellipse(ent.x + ent.size / 2, GROUND_Y - 3, ent.size * 0.48, 6, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#DC2626';
          ctx.font = '900 14px sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText('▼', ent.x + ent.size / 2, ent.y + ent.size + 14);
          ctx.restore();
        }
        window.Sprites.drawObstacle(ctx, ent.type, ent.x, ent.y, ent.size, state.animTime);
      }
    }

    // Telegrafia visual do próximo arremesso do Chefão (Frente 1)
    if (state.mode === 'boss' && state.boss.telegraphTimer > 0 && state.boss.pendingThrow) {
      const pt = state.boss.pendingThrow;
      const blink = Math.floor(state.animTime * 16) % 2 === 0;
      const tx = state.boss.x - 16;
      const ty = pt.targetY + ITEM_SIZE / 2;
      ctx.save();
      ctx.fillStyle = pt.isCollectible ? (blink ? '#16A34A' : '#273E24') : (blink ? '#DC2626' : '#FA551D');
      ctx.strokeStyle = pt.isCollectible ? '#C8CE4A' : '#FFFDE8';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.roundRect(tx - 64, ty - 18, 128, 36, 999);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#FFFDE8';
      ctx.font = '800 13px "Plus Jakarta Sans", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(pt.isCollectible ? (pt.high ? '♻️ PULE E PEGUE!' : '♻️ CAPTURAR!') : '⚠️ PULE!', tx, ty);
      ctx.restore();
    }

    // Resíduos capturados devolvidos em arco contra o Chefão (Frente 1)
    for (const b of state.thrownBins) {
      const x = b.startX + (b.targetX - b.startX) * b.t;
      const linearY = b.startY + (b.targetY - b.startY) * b.t;
      const y = linearY - Math.sin(b.t * Math.PI) * b.arcH;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(b.angle);
      window.Sprites.drawCollectible(ctx, b.itemType || 'latinha', -28, -28, 56, state.animTime);
      ctx.restore();
    }

    // Aviso antecipado de rejeito aéreo na borda direita (fases 1-3)
    for (const w of state.aerialWarnings) {
      const blink = Math.floor(state.animTime * 16) % 2 === 0;
      ctx.save();
      ctx.fillStyle = blink ? '#DC2626' : '#FA551D';
      ctx.strokeStyle = '#FFFDE8';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.roundRect(W - 116, w.y - 18, 108, 36, 10);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#FFFDE8';
      ctx.font = '800 13px "Plus Jakarta Sans", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('⚠️ ABAIXE!', W - 62, w.y);
      ctx.restore();
    }

    const celebrating = state.mode === 'celebrate' || state.mode === 'boss_capture';
    const isJumping = !celebrating && state.hero.y < GROUND_Y - HERO_H - 2;
    const isDucking = !celebrating && state.mode !== 'boss' && (duckHeld || state.hero.duckTimer > 0) && !isJumping;
    window.Sprites.drawHero(ctx, state.heroId, state.hero.x, state.hero.y, HERO_W, HERO_H, GROUND_Y, {
      animTime: state.animTime,
      isJumping,
      isDucking,
      celebrating,
      hurtBlink: state.hero.invulnTimer > 0,
      comboMult: getComboMultiplier(state.streak),
      shieldActive: state.shieldActive,
      magnetActive: state.magnetTimer > 0,
      dizzyTimer: state.dizzyTimer,
      heldItem: state.mode === 'boss' ? state.boss.heldItem : null,
    });

    // Indicador visual acima do herói no Chefão quando segura um resíduo pronto para lançar
    if (state.mode === 'boss' && state.boss.heldItem) {
      ctx.save();
      const bx = state.hero.x + HERO_W / 2;
      const by = state.hero.y - 18 + Math.sin(state.animTime * 10) * 3;
      ctx.fillStyle = '#273E24';
      ctx.strokeStyle = '#C8CE4A';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.roundRect(bx - 52, by - 14, 104, 26, 999);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#C8CE4A';
      ctx.font = '800 12px "Plus Jakarta Sans", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('🎯 LANCE!', bx, by - 1);
      ctx.restore();
    }

    for (const p of state.particles) {
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (const pop of state.popups) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, pop.life / pop.maxLife);
      ctx.font = '400 20px "Anton", Impact, sans-serif';
      const tw = ctx.measureText(pop.text).width;
      const pw = tw + 22;
      const ph = 32;
      const px = Math.max(pw / 2 + 8, Math.min(W - pw / 2 - 8, pop.x));
      ctx.fillStyle = pop.bgColor || '#273E24';
      ctx.strokeStyle = pop.color;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.roundRect(px - pw / 2, pop.y - ph / 2, pw, ph, 999);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = pop.color;
      ctx.fillText(pop.text, px, pop.y + 1);
      ctx.restore();
    }
    ctx.textBaseline = 'alphabetic';

    if (state.bannerTimer > 0) {
      const alpha = Math.min(1, state.bannerTimer * 1.4);
      const bw = Math.min(W - 28, 520);
      const bh = 98;
      const by = Math.round(H * 0.16);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.fillStyle = 'rgba(39, 62, 36, 0.94)';
      ctx.beginPath();
      ctx.roundRect(W / 2 - bw / 2, by, bw, bh, 18);
      ctx.fill();
      ctx.strokeStyle = '#C8CE4A';
      ctx.lineWidth = 4;
      ctx.stroke();

      ctx.fillStyle = '#FFFDE8';
      ctx.font = `400 ${isPortraitMode ? 27 : 34}px "Anton", Impact, sans-serif`;
      ctx.textAlign = 'center';
      ctx.fillText(state.bannerTitle, W / 2, by + 44);

      ctx.fillStyle = '#C8CE4A';
      ctx.font = `700 ${isPortraitMode ? 14 : 16}px "Plus Jakarta Sans", sans-serif`;
      ctx.fillText(state.bannerSub, W / 2, by + 76);
      ctx.restore();
    }

    ctx.restore();
  }

  function loop(ts) {
    const dt = Math.min(0.05, (ts - lastTs) / 1000);
    lastTs = ts;
    update(dt);
    draw();
    if (state && state.mode !== 'idle') {
      rafId = requestAnimationFrame(loop);
    }
  }

  // Helpers de inspeção para testes automatizados (agachamento e chefão)
  function debugInspect() {
    if (!state) return null;
    const isDucking = (duckHeld || state.hero.duckTimer > 0) && state.hero.y >= GROUND_Y - HERO_H - 12;
    const hbH = isDucking ? Math.round(HERO_H * 0.40) : Math.round(HERO_H * 0.80);
    const hbY = isDucking ? GROUND_Y - hbH - 2 : state.hero.y + Math.round(HERO_H * 0.14);
    const obsSize = ITEM_SIZE - 4;
    const aerialBottom = getAerialObstacleY(obsSize) + obsSize;
    return {
      mode: state.mode,
      phaseIndex: state.phaseIndex,
      lives: state.lives,
      score: state.score,
      isDucking,
      groundY: GROUND_Y,
      heroH: HERO_H,
      duckVisualTop: Math.round(GROUND_Y - HERO_H * 0.58),
      hitboxTop: hbY,
      aerialBottom,
      clearanceAboveDuckHeadPx: Math.round((GROUND_Y - HERO_H * 0.58) - aerialBottom),
      clearanceAboveHitboxPx: Math.round(hbY - aerialBottom),
      bossHp: state.boss.hp,
      bossCharge: state.boss.charge,
    };
  }

  return {
    init,
    startSession,
    loadPhase,
    startBoss,
    skipTutorial,
    pause,
    resume,
    isPaused,
    stop,
    triggerJumpStart,
    triggerJumpEnd,
    triggerDuckStart,
    triggerDuckEnd,
    triggerDuck,
    triggerThrowBin,
    applyQuizResult,
    continueAfterPhaseQuiz,
    getSessionStats,
    debugInspect,
  };
})();
