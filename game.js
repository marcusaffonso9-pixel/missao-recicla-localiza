/**
 * Motor 2D — Missão Recicla: Localiza Urbanismo (Super Rodada)
 * - Anti-congelamento: loop protegido com try/catch + reagendamento garantido no finally
 * - Fases estilo plataforma clássico (arte própria): coletáveis em arco, 2 blocos surpresa/fase,
 *   plataformas pisáveis (caçamba/big bag/esteira/fardos), 1 lata dourada secreta/fase,
 *   checkpoint visual no meio da fase (anti-farm preservado), power-ups (ímã, escudo, estrela 5s, coração)
 *   e curva "ensinar jogando" na Fase 1
 * - Super Chefão em 3 Atos (60s, 7 segmentos de HP, só PULAR + LANÇAR, críticos por timing,
 *   plataforma de sacos no Ato 2, ponto fraco no Ato 3, câmera lenta 0,4s no golpe final e captura no contêiner)
 */
window.GameEngine = (() => {
  const COLLECTIBLE_TYPES = ['latinha', 'pet', 'papel', 'vidro'];
  const POWERUP_TYPES = ['ima', 'escudo', 'estrela', 'coracao'];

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
      HERO_X = 56;
      HERO_W = 84;
      HERO_H = 124;
      ITEM_SIZE = 56;
    } else {
      W = 960;
      H = 540;
      GROUND_Y = 448;
      HERO_X = 140;
      HERO_W = 64;
      HERO_H = 96;
      ITEM_SIZE = 50;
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
        state.boss.w = isPortraitMode ? 148 : 176;
        state.boss.h = isPortraitMode ? 174 : 196;
        state.boss.x = W - state.boss.w - 10;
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
        if (callbacks.onRequestPause) callbacks.onRequestPause('manual');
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
      state.activeActionTimer = 2.0;
    }
    duckHeld = false;
    jumpHeld = true;
    jumpBufferTimer = 0.16;
  }

  function triggerJumpEnd() {
    jumpHeld = false;
  }

  function triggerDuckStart() {
    if (!state || state.paused || state.mode === 'celebrate' || state.mode === 'boss' || state.mode === 'boss_capture') return;
    state.idleTime = 0;
    state.activeActionTimer = 2.0;
    duckHeld = true;
    if (state.hero.y < GROUND_Y - HERO_H - 4 && !state.hero.onPlatform) {
      state.hero.vy = Math.max(state.hero.vy, 640);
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

  // Chefão: LANÇAR de volta o resíduo capturado (com crítico por timing/plataforma/ponto fraco!)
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
    state.hero.throwAnimTimer = 0.36;

    // Crit por timing: no ápice do pulo, de cima da plataforma do Ato 2, ou ponto fraco do Ato 3 aberto!
    const atJumpApex = state.hero.y < GROUND_Y - HERO_H - 46;
    const onArenaPlat = Boolean(state.hero.onPlatform);
    const hittingWeakSpot = state.boss.act === 3 && state.boss.weakSpotOpen;
    const isCrit = atJumpApex || onArenaPlat || hittingWeakSpot;

    const startX = state.hero.x + HERO_W * 0.72;
    const startY = state.hero.y + HERO_H * 0.35;
    const targetX = state.boss.x + state.boss.w * 0.48;
    const targetY = hittingWeakSpot
      ? state.boss.y + state.boss.h * 0.16
      : state.boss.y + state.boss.h * 0.44;

    state.thrownBins.push({
      t: 0,
      duration: 0.5,
      startX,
      startY,
      targetX,
      targetY,
      arcH: isPortraitMode ? 170 : 150,
      itemType,
      isCrit,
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
    return { papel: 0, pet: 0, vidro: 0, latinha: 0, lata_dourada: 0 };
  }

  function clearTransientEffects() {
    if (!state) return;
    state.entities = [];
    state.platforms = [];
    state.surpriseBlocks = [];
    state.checkpointFlag = null;
    state.particles = [];
    state.popups = [];
    state.aerialWarnings = [];
    state.thrownBins = [];
    state.shakeTimer = 0;
  }

  // Base do rejeito aéreo >= 17% acima da cabeça agachada (58% de HERO_H)
  function getAerialObstacleY(obsSize) {
    return Math.round(GROUND_Y - HERO_H * 0.75 - obsSize);
  }

  function scheduleLoop() {
    if (rafId) cancelAnimationFrame(rafId);
    rafId = requestAnimationFrame(loop);
  }

  function startSession(heroId, options = {}) {
    computeLayout();
    const resolvedHero = heroId === 'maria_latinha' ? 'maria_latinha' : 'ze_coleta';
    const bossW = isPortraitMode ? 148 : 176;
    const bossH = isPortraitMode ? 174 : 196;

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
      goldenCansFound: 0,
      goldenCanFoundThisPhase: false,
      heartsRemainingTotal: 0,
      totalTimeSec: 0,
      streak: 0,
      idleTime: 0,
      activeActionTimer: 0,
      itemsCollected: 0,
      quizCorrect: 0,
      quizTotal: 0,
      bossDefeated: false,
      bossPartialBonus: 0,
      animTime: 0,
      scrollX: 0,
      elapsed: 0,
      duration: 42,
      baseSpeed: 235,
      speed: 235,
      subZone: 0,
      lives: 3,
      entities: [],
      platforms: [],
      surpriseBlocks: [],
      checkpointFlag: null,
      checkpointReached: false,
      checkpointSpawned: false,
      checkpointData: null,
      usedBlockIds: new Set(),
      particles: [],
      popups: [],
      aerialWarnings: [],
      thrownBins: [],
      spawnTimer: 0.7,
      specialTimer: 9.0,
      breatherTimer: 0,
      burstElapsed: 0,
      phase1TeachStep: 0,
      block1Spawned: false,
      block2Spawned: false,
      secretCanSpawned: false,
      platformSpawnTimer: 6.5,
      bannerTimer: 2.0,
      celebrateTimer: 0,
      captureTimer: 0,
      slowMoTimer: 0,
      lidSlammed: false,
      shakeTimer: 0,
      magnetTimer: 0,
      starTimer: 0,
      shieldActive: false,
      dizzyTimer: 0,
      tutorialStep: 0,
      bannerTitle: '',
      bannerSub: '',
      hero: {
        x: HERO_X,
        y: GROUND_Y - HERO_H,
        vy: 0,
        onPlatform: false,
        coyoteTimer: 0,
        duckTimer: 0,
        invulnTimer: 0,
        throwAnimTimer: 0,
      },
      boss: {
        x: W - bossW - 10,
        y: GROUND_Y - bossH,
        w: bossW,
        h: bossH,
        maxSegments: 7,
        hpSegments: 7,
        act: 1,
        heldItem: null,
        telegraphTimer: 0,
        pendingThrow: null,
        throwTimer: 1.0,
        burstQueue: [],
        burstDelay: 0,
        consecutiveHazards: 0,
        timeSinceCapturable: 0,
        weakSpotOpen: false,
        weakSpotTimer: 1.5,
        arenaPlatform: null,
        lostTimeBonus: false,
        hitsLanded: 0,
        critsLanded: 0,
        hitFlash: 0,
      },
    };

    if (options.runTutorial) {
      loadTutorial();
    } else {
      loadPhase(0);
    }

    lastTs = performance.now();
    scheduleLoop();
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
    state.hero.onPlatform = false;
    state.bannerTitle = 'TREINO RÁPIDO (10s)!';
    state.bannerSub = '👆 Toque em PULAR para pegar os recicláveis!';
    state.bannerTimer = 2.8;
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
    state.goldenCanFoundThisPhase = false;
    state.checkpointReached = false;
    state.checkpointSpawned = false;
    state.checkpointData = null;
    state.usedBlockIds = new Set();
    state.phase1TeachStep = 0;
    state.block1Spawned = false;
    state.block2Spawned = false;
    state.secretCanSpawned = false;
    state.streak = 0;
    state.idleTime = 0;
    state.magnetTimer = 0;
    state.starTimer = 0;
    state.shieldActive = false;
    state.dizzyTimer = 0;
    state.elapsed = 0;
    state.duration = cfg.durationSec;
    state.baseSpeed = isPortraitMode ? Math.round(cfg.speed * 0.84) : cfg.speed;
    state.speed = state.baseSpeed;
    state.subZone = 0;
    state.lives = 3;
    state.spawnTimer = 0.75;
    state.platformSpawnTimer = index === 0 ? 15.5 : 5.5;
    state.specialTimer = 11 + Math.random() * 4;
    state.breatherTimer = 0;
    state.burstElapsed = 0;
    state.hero.x = HERO_X;
    state.hero.y = GROUND_Y - HERO_H;
    state.hero.vy = 0;
    state.hero.onPlatform = false;
    state.hero.duckTimer = 0;
    state.hero.invulnTimer = 0.6;
    state.hero.throwAnimTimer = 0;
    state.bannerTitle = cfg.name.toUpperCase();
    state.bannerSub = cfg.subZones ? cfg.subZones[0] : cfg.location;
    state.bannerTimer = 2.0;
    state.paused = false;
    notifyHud();
  }

  function startBoss() {
    clearTransientEffects();
    const bCfg = window.GAME_CONFIG.boss;
    const bossW = isPortraitMode ? 148 : 176;
    const bossH = isPortraitMode ? 174 : 196;
    state.mode = 'boss';
    state.elapsed = 0;
    state.duration = bCfg.durationSec || 60;
    state.speed = 230;
    state.lives = 3;
    state.idleTime = 0;
    state.activeActionTimer = 0;
    state.magnetTimer = 0;
    state.starTimer = 0;
    state.shieldActive = false;
    state.dizzyTimer = 0;
    state.slowMoTimer = 0;
    duckHeld = false;
    state.hero.x = HERO_X;
    state.hero.y = GROUND_Y - HERO_H;
    state.hero.vy = 0;
    state.hero.onPlatform = false;
    state.hero.duckTimer = 0;
    state.hero.invulnTimer = 0.6;
    state.hero.throwAnimTimer = 0;

    state.boss = {
      x: W - bossW - 10,
      y: GROUND_Y - bossH,
      w: bossW,
      h: bossH,
      maxSegments: bCfg.hitsToWin || 7,
      hpSegments: bCfg.hitsToWin || 7,
      act: 1,
      heldItem: null,
      telegraphTimer: 0,
      pendingThrow: null,
      throwTimer: 0.85,
      burstQueue: [],
      burstDelay: 0,
      consecutiveHazards: 0,
      timeSinceCapturable: 0,
      weakSpotOpen: false,
      weakSpotTimer: 1.5,
      arenaPlatform: null,
      lostTimeBonus: false,
      hitsLanded: 0,
      critsLanded: 0,
      hitFlash: 0,
    };

    state.captureTimer = 0;
    state.lidSlammed = false;
    state.bannerTitle = 'ATO 1 · A MONTANHA ACORDA!';
    state.bannerSub = 'Pule os rejeitos, capture recicláveis e LANCE no Chefão!';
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
      if (!rafId && state.mode !== 'idle') {
        scheduleLoop();
      }
    }
  }

  function isPaused() {
    return Boolean(state && state.paused);
  }

  function isActiveGameplay() {
    return Boolean(
      state &&
      !state.paused &&
      (state.mode === 'tutorial' || state.mode === 'phase' || state.mode === 'boss')
    );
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
      const bonus = 50 + Math.max(0, Math.round(speedBonus));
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

  function getNextStageIndex() {
    if (!state) return 0;
    return state.phaseIndex + 1; // 1 = Fase 2, 2 = Fase 3, 3 = Boss
  }

  function getSessionStats() {
    if (!state) return null;
    const totalStars = state.phaseStars.reduce((a, b) => a + b, 0);
    return {
      score: state.score,
      itemsCollected: state.itemsCollected,
      goldenCans: state.goldenCansFound,
      bossDefeated: state.bossDefeated,
      bossPartialBonus: state.bossPartialBonus,
      bossCrits: state.boss ? state.boss.critsLanded : 0,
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
    const isBoss = state.mode === 'boss' || state.mode === 'boss_capture';
    const progress = isBoss
      ? (state.boss.maxSegments - state.boss.hpSegments) / state.boss.maxSegments
      : state.mode === 'celebrate'
      ? 1
      : Math.min(1, state.elapsed / state.duration);
    const cfg = window.GAME_CONFIG.phases[state.phaseIndex];
    const subLabel = cfg && cfg.subZones ? cfg.subZones[state.subZone] : '';
    const label =
      state.mode === 'tutorial'
        ? 'TREINO RÁPIDO'
        : isBoss
        ? `CHEFÃO ATO ${state.boss.act}`
        : `${cfg.name}${subLabel ? ` · ${subLabel}` : ''}`;

    callbacks.onHudUpdate({
      score: state.score,
      lives: state.lives,
      items: state.itemsCollected,
      goldenCans: state.goldenCansFound,
      progress,
      label,
      mode: state.mode,
      timeLeft: Math.max(0, Math.ceil(state.duration - state.elapsed)),
      bossHpSegments: state.boss.hpSegments,
      bossMaxSegments: state.boss.maxSegments,
      bossAct: state.boss.act,
      bossHeldItem: state.boss.heldItem,
      bossHits: state.boss.hitsLanded,
      comboMult: getComboMultiplier(state.streak),
      magnetSec: Math.ceil(state.magnetTimer),
      starSec: Math.ceil(state.starTimer),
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
    state.popups.push({ x, y, text, color, bgColor, life: 0.95, maxLife: 0.95 });
  }

  function randCollectible() {
    return COLLECTIBLE_TYPES[Math.floor(Math.random() * COLLECTIBLE_TYPES.length)];
  }

  // Rejeito aéreo: sempre orgânico flutuante com aviso antecipado e sombra vermelha no chão
  function queueAerialHazard(speed, xOffset = 120) {
    const obsSize = ITEM_SIZE - 4;
    const yPos = getAerialObstacleY(obsSize);
    state.aerialWarnings.push({ y: yPos + obsSize / 2, life: 0.75, maxLife: 0.75 });
    state.entities.push({
      kind: 'obstacle',
      type: 'organico',
      x: W + xOffset,
      y: yPos,
      size: obsSize,
      vx: -speed,
      vy: 0,
      aerial: true,
    });
  }

  // Pilha em arco fixo (padrão legível de timing)
  function spawnArcBattery(spawnX, speed) {
    const obsSize = ITEM_SIZE - 6;
    state.entities.push({
      kind: 'obstacle',
      type: 'pilha',
      x: spawnX,
      y: GROUND_Y - obsSize - 10,
      baseY: GROUND_Y - obsSize - 10,
      arcAmp: isPortraitMode ? 96 : 82,
      arcPhase: 0,
      size: obsSize,
      vx: -speed * 1.05,
      vy: 0,
      bouncingArc: true,
    });
  }

  // Bloco surpresa (2 por fase: 1 acessível, 1 alto/escondido)
  function spawnSurpriseBlock(blockId, isHigh = false) {
    if (state.usedBlockIds.has(blockId)) return;
    const sz = isPortraitMode ? 52 : 48;
    const y = isHigh
      ? GROUND_Y - HERO_H - 135
      : GROUND_Y - HERO_H - 74;
    const rewards = ['coracao', 'escudo', 'ima', 'estrela', 'bonus'];
    let reward = rewards[Math.floor(Math.random() * rewards.length)];
    if (reward === 'coracao' && state.lives >= 3) reward = 'estrela';
    state.surpriseBlocks.push({
      id: blockId,
      x: W + 90,
      y,
      size: sz,
      vx: -state.speed,
      used: false,
      bumpOffset: 0,
      bumpVy: 0,
      reward,
    });
    if (isHigh) {
      // Plataforma de apoio um pouco antes para alcançar o bloco alto!
      spawnPlatformWithRoute(W - 60, false);
    }
  }

  // Plataformas estilo Mario World: rota alta com mais recicláveis, rota baixa segura
  function spawnPlatformWithRoute(startX = W + 80, includeSecretGolden = false) {
    const stylesByPhase = [
      ['cacamba', 'fardos'],
      ['cacamba', 'bigbag'],
      ['esteira', 'fardos'],
    ];
    const pool = stylesByPhase[state.phaseIndex] || ['cacamba', 'fardos'];
    const style = pool[Math.floor(Math.random() * pool.length)];
    const pw = isPortraitMode ? 168 : 196;
    const ph = style === 'esteira' ? 32 : 40;
    const py = GROUND_Y - HERO_H - (isPortraitMode ? 24 : 18);

    state.platforms.push({
      style,
      x: startX,
      y: py,
      baseY: py,
      w: pw,
      h: ph,
      vx: -state.speed,
      moving: style === 'esteira',
      phase: Math.random() * Math.PI * 2,
    });

    // Trilha de 3 coletáveis valiosos em cima da plataforma (rota alta!)
    for (let i = 0; i < 3; i++) {
      state.entities.push({
        kind: 'collectible',
        type: randCollectible(),
        x: startX + 18 + i * (ITEM_SIZE + 4),
        y: py - ITEM_SIZE - 8,
        size: ITEM_SIZE - 2,
        vx: -state.speed,
        vy: 0,
      });
    }

    // Lata dourada secreta escondida no topo / final da plataforma alta!
    if (includeSecretGolden && !state.goldenCanFoundThisPhase) {
      state.entities.push({
        kind: 'special',
        type: 'lata_dourada',
        isSecretGolden: true,
        x: startX + pw + 18,
        y: py - ITEM_SIZE - 56,
        size: ITEM_SIZE + 4,
        vx: -state.speed,
        vy: 0,
      });
    }
  }

  // Arco de coletáveis sobre obstáculo baixo (seguir o arco = pulo perfeito!)
  function spawnCollectibleArc(spawnX, withGroundObstacle = true) {
    if (withGroundObstacle) {
      const obsSize = ITEM_SIZE - 4;
      state.entities.push({
        kind: 'obstacle',
        type: 'rejeito',
        x: spawnX + ITEM_SIZE + 6,
        y: GROUND_Y - obsSize + 2,
        size: obsSize,
        vx: -state.speed,
        vy: 0,
      });
    }
    const baseType = randCollectible();
    for (let i = 0; i < 3; i++) {
      const arcLift = Math.sin((i / 2) * Math.PI) * 62;
      state.entities.push({
        kind: 'collectible',
        type: i === 1 ? randCollectible() : baseType,
        x: spawnX + i * (ITEM_SIZE + 10),
        y: GROUND_Y - HERO_H - 12 - arcLift,
        size: ITEM_SIZE,
        vx: -state.speed,
        vy: 0,
      });
    }
  }

  function spawnPhaseWave() {
    const spawnX = W + 60;

    // Anti-farm passivo: se ficou parado >3s sem interagir, vem saco bravo no chão + item no alto
    if (state.idleTime > 3.2 && !(state.phaseIndex === 0 && state.elapsed < 10)) {
      spawnCollectibleArc(spawnX, true);
      state.spawnTimer = 1.4;
      return;
    }

    // FASE 1: "Ensinar jogando" nos primeiros 15 segundos!
    if (state.phaseIndex === 0 && state.elapsed < 15.5) {
      if (state.elapsed < 9.5) {
        // 0–10s: SÓ coletáveis no chão / pulo suave, zero rejeito!
        for (let i = 0; i < 3; i++) {
          state.entities.push({
            kind: 'collectible',
            type: randCollectible(),
            x: spawnX + i * (ITEM_SIZE + 12),
            y: GROUND_Y - ITEM_SIZE - 6 - (i === 1 ? 26 : 0),
            size: ITEM_SIZE,
            vx: -state.speed,
            vy: 0,
          });
        }
        state.spawnTimer = 1.55;
        return;
      }
      if (state.phase1TeachStep === 0) {
        // ~10s: 1º rejeito alto com aviso "ABAIXE!"
        state.phase1TeachStep = 1;
        state.bannerTitle = '⚠️ REJEITO NO ALTO — ABAIXE!';
        state.bannerSub = 'Segure ABAIXAR ou deslize para passar por baixo!';
        state.bannerTimer = 2.1;
        queueAerialHazard(state.speed * 0.92, 130);
        state.spawnTimer = 2.4;
        return;
      }
      if (state.phase1TeachStep === 1 && state.elapsed >= 12.6) {
        // ~13s: 1º bloco surpresa
        state.phase1TeachStep = 2;
        state.block1Spawned = true;
        state.bannerTitle = '📦 BLOCO SURPRESA!';
        state.bannerSub = 'Pule e bata por baixo para liberar bônus!';
        state.bannerTimer = 2.0;
        spawnSurpriseBlock(`p${state.phaseIndex}_b1`, false);
        state.spawnTimer = 2.2;
        return;
      }
      state.spawnTimer = 0.8;
      return;
    }

    // Ritmo tensão–respiro (rajada 7s -> respiro 3s de coleta em arco)
    if (state.breatherTimer > 0) {
      spawnCollectibleArc(spawnX, false);
      state.spawnTimer = 1.45;
      return;
    }

    const roll = Math.random();
    if (roll < 0.34) {
      spawnCollectibleArc(spawnX, true);
      state.spawnTimer = 1.45;
    } else if (roll < 0.58) {
      queueAerialHazard(state.speed, 110);
      state.entities.push({
        kind: 'collectible',
        type: randCollectible(),
        x: W + 114,
        y: GROUND_Y - ITEM_SIZE + 4,
        size: ITEM_SIZE - 4,
        vx: -state.speed,
        vy: 0,
      });
      state.spawnTimer = 1.65;
    } else if (roll < 0.78) {
      // Pilha em arco fixo (timing)
      spawnArcBattery(spawnX, state.speed);
      state.entities.push({
        kind: 'collectible',
        type: randCollectible(),
        x: spawnX + 90,
        y: GROUND_Y - HERO_H - 46,
        size: ITEM_SIZE,
        vx: -state.speed,
        vy: 0,
      });
      state.spawnTimer = 1.6;
    } else {
      // Arco puro de coleta rápida
      spawnCollectibleArc(spawnX, false);
      state.spawnTimer = 1.3;
    }
  }

  function spawnPowerup(forceType = null, x = W + 70, y = null) {
    let type = forceType || POWERUP_TYPES[Math.floor(Math.random() * POWERUP_TYPES.length)];
    if (type === 'coracao' && state.lives >= 3) type = 'estrela';
    if (type === 'escudo' && state.shieldActive) type = 'ima';

    state.entities.push({
      kind: 'special',
      type,
      x,
      y: y !== null ? y : GROUND_Y - HERO_H - 64,
      size: ITEM_SIZE,
      vx: state.mode === 'boss' ? -(isPortraitMode ? 175 : 210) : -state.speed,
      vy: 0,
    });
  }

  // =========================================================================
  // SUPER CHEFÃO — 3 ATOS (60s, 7 segmentos de HP, só PULAR + LANÇAR)
  // =========================================================================
  function getBossActParams(act) {
    if (act === 1) {
      return { telegraph: 0.60, cadence: 1.40, capturableProb: 0.65, highProb: 0.40, speedMult: 1.0, burstCount: 1, breather: 0 };
    }
    if (act === 2) {
      return { telegraph: 0.45, cadence: 1.10, capturableProb: 0.55, highProb: 0.55, speedMult: 1.15, burstCount: 2, breather: 0 };
    }
    return { telegraph: 0.38, cadence: 0.90, capturableProb: 0.50, highProb: 0.60, speedMult: 1.25, burstCount: 3, breather: 1.20 };
  }

  function buildBossShot(params, forceCapturable = null) {
    const needItem = !state.boss.heldItem;
    let isCollectible;
    if (forceCapturable !== null) {
      isCollectible = forceCapturable;
    } else if (state.boss.consecutiveHazards >= 2 || state.boss.timeSinceCapturable >= 2.4) {
      // Garante abastecimento constante (nunca >4s sem capturável disponível!)
      isCollectible = true;
    } else {
      const prob = needItem ? params.capturableProb : params.capturableProb * 0.65;
      isCollectible = Math.random() < prob;
    }

    if (isCollectible) {
      state.boss.consecutiveHazards = 0;
    } else {
      state.boss.consecutiveHazards += 1;
    }

    const type = isCollectible
      ? randCollectible()
      : Math.random() < 0.55 ? 'rejeito' : 'pilha';

    const obsSize = ITEM_SIZE - 4;
    let targetY = GROUND_Y - obsSize + 2;
    let high = false;
    if (isCollectible) {
      high = Math.random() < params.highProb;
      // Altura baixa funciona tanto no chão quanto em cima da plataforma baixa do Ato 2; alta no ponto doce do pulo!
      targetY = high
        ? GROUND_Y - HERO_H - 68
        : GROUND_Y - Math.round(HERO_H * 0.68);
    }
    return { isCollectible, type, targetY, high, speedMult: params.speedMult };
  }

  function queueBossTelegraph() {
    const params = getBossActParams(state.boss.act);
    if (state.boss.act === 2) {
      // Ato 2: pares capturável + rejeito!
      const capFirst = state.boss.timeSinceCapturable >= 2.2 ? true : Math.random() < 0.55;
      state.boss.pendingThrow = buildBossShot(params, capFirst);
      state.boss.burstQueue = [buildBossShot(params, !capFirst)];
    } else if (state.boss.act === 3) {
      // Ato 3: rajada de 3 com pelo menos 1 capturável garantido + respiro 1.2s
      const s1 = buildBossShot(params, state.boss.timeSinceCapturable >= 2.2 ? true : null);
      const s2 = buildBossShot(params, null);
      const s3 = buildBossShot(params, !s1.isCollectible && !s2.isCollectible ? true : null);
      state.boss.pendingThrow = s1;
      state.boss.burstQueue = [s2, s3];
    } else {
      state.boss.pendingThrow = buildBossShot(params, null);
      state.boss.burstQueue = [];
    }
    state.boss.telegraphTimer = params.telegraph;
  }

  function releaseBossShot(shot) {
    if (!shot) return;
    if (shot.isCollectible) {
      state.boss.timeSinceCapturable = 0;
    }
    const baseVx = (isPortraitMode ? 215 : 265) * shot.speedMult;
    const obsSize = ITEM_SIZE - 4;
    state.entities.push({
      kind: shot.isCollectible ? 'collectible' : 'obstacle',
      type: shot.type,
      x: state.boss.x - 10,
      y: shot.targetY,
      size: shot.isCollectible ? ITEM_SIZE : obsSize,
      vx: -(baseVx + Math.random() * 24),
      vy: 0,
      aerial: false,
      bossProj: true,
    });
  }

  function triggerBossActTransition(newAct) {
    state.boss.act = newAct;
    state.shakeTimer = 0.35;
    window.SoundFX.actChange();
    vibrate([35, 25, 45]);

    // Ajuda entre atos: cai coração (se precisando) ou escudo do contêiner!
    const helperType = state.lives < 3 ? 'coracao' : 'escudo';
    spawnPowerup(helperType, state.boss.x - 20, GROUND_Y - HERO_H - 52);

    if (newAct === 2) {
      // Ato 2: monte de sacos cai na arena e vira plataforma baixa pisável (permite alcançar capturáveis baixos e altos!)
      const pw = isPortraitMode ? 112 : 148;
      const ph = 26;
      state.boss.arenaPlatform = {
        style: 'fardos',
        x: Math.round(HERO_X + (isPortraitMode ? 8 : 12)),
        y: GROUND_Y - 52,
        baseY: GROUND_Y - 52,
        w: pw,
        h: ph,
        vx: 0,
        moving: false,
      };
      state.bannerTitle = 'ATO 2 · DESMORONAMENTO!';
      state.bannerSub = 'Suba nos fardos para LANÇAR CRÍTICO (+100)!';
      state.bannerTimer = 2.4;
      spawnBurst(state.boss.arenaPlatform.x + pw / 2, state.boss.arenaPlatform.y, '#FA551D', 18);
    } else if (newAct === 3) {
      state.boss.weakSpotOpen = true;
      state.boss.weakSpotTimer = 1.5;
      state.bannerTitle = 'ATO 3 · FÚRIA DO REJEITO!';
      state.bannerSub = 'Acerte o ponto fraco brilhante no topo para CRÍTICO!';
      state.bannerTimer = 2.4;
    }
  }

  function update(rawDt) {
    if (!state || state.paused || state.mode === 'idle') return;

    // Câmera lenta curta (0,4s) no golpe final do Chefão!
    let dt = rawDt;
    if (state.slowMoTimer > 0) {
      state.slowMoTimer = Math.max(0, state.slowMoTimer - rawDt);
      dt = rawDt * 0.28;
    }

    state.animTime += dt;
    if (state.mode === 'phase' || state.mode === 'boss') {
      state.totalTimeSec += dt;
    }
    if (state.shakeTimer > 0) state.shakeTimer = Math.max(0, state.shakeTimer - rawDt);
    if (state.dizzyTimer > 0) state.dizzyTimer = Math.max(0, state.dizzyTimer - dt);
    if (state.magnetTimer > 0) state.magnetTimer = Math.max(0, state.magnetTimer - dt);
    if (state.starTimer > 0) state.starTimer = Math.max(0, state.starTimer - dt);
    if (state.activeActionTimer > 0) state.activeActionTimer = Math.max(0, state.activeActionTimer - dt);
    if (state.hero.throwAnimTimer > 0) state.hero.throwAnimTimer = Math.max(0, state.hero.throwAnimTimer - dt);

    for (let i = state.aerialWarnings.length - 1; i >= 0; i--) {
      state.aerialWarnings[i].life -= dt;
      if (state.aerialWarnings[i].life <= 0) state.aerialWarnings.splice(i, 1);
    }

    // Captura final do Chefão (montanha cai no contêiner e tampa fecha)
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
      updateParticlesAndPopups(dt);
      if (state.captureTimer >= 2.2) {
        finishBoss(true);
      }
      return;
    }

    // Comemoração de fim de fase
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
      updateParticlesAndPopups(dt);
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

    // Velocidade crescente + trechos temáticos + ritmo tensão/respiro nas fases
    if (state.mode === 'phase') {
      const pct = Math.min(1, state.elapsed / state.duration);
      state.speed = Math.round(state.baseSpeed * (1 + pct * 0.36));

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

      // Ciclo tensão (7s) -> respiro (3s de coleta em arco)
      if (state.breatherTimer > 0) {
        state.breatherTimer = Math.max(0, state.breatherTimer - dt);
      } else if (state.elapsed > 15) {
        state.burstElapsed += dt;
        if (state.burstElapsed >= 7.2) {
          state.burstElapsed = 0;
          state.breatherTimer = 3.0;
        }
      }

      // Checkpoint visual no meio da fase (~48%)
      if (!state.checkpointSpawned && pct >= 0.46) {
        state.checkpointSpawned = true;
        state.checkpointFlag = {
          x: W + 60,
          triggered: state.checkpointReached,
        };
      }

      // 2 blocos surpresa por fase (bloco 1 normal, bloco 2 alto/escondido)
      if (state.phaseIndex > 0 && !state.block1Spawned && pct >= 0.24) {
        state.block1Spawned = true;
        spawnSurpriseBlock(`p${state.phaseIndex}_b1`, false);
      }
      if (!state.block2Spawned && pct >= 0.74) {
        state.block2Spawned = true;
        spawnSurpriseBlock(`p${state.phaseIndex}_b2`, true);
      }

      // 1 Lata Dourada secreta escondida em plataforma alta (~60% da fase)
      if (!state.secretCanSpawned && pct >= 0.58) {
        state.secretCanSpawned = true;
        spawnPlatformWithRoute(W + 80, true);
      }

      // Plataformas regulares ao longo da fase
      state.platformSpawnTimer -= dt;
      if (state.platformSpawnTimer <= 0 && state.elapsed < state.duration - 4.5) {
        spawnPlatformWithRoute(W + 90, false);
        state.platformSpawnTimer = 7.5 + Math.random() * 3.0;
      }
    }

    state.scrollX += (state.mode === 'boss' ? 36 : state.speed) * dt;
    if (state.bannerTimer > 0) state.bannerTimer -= dt;

    // Atualizar plataformas e blocos surpresa
    const activePlatforms = state.mode === 'boss'
      ? (state.boss.arenaPlatform ? [state.boss.arenaPlatform] : [])
      : state.platforms;

    for (let i = state.platforms.length - 1; i >= 0; i--) {
      const pf = state.platforms[i];
      pf.x += pf.vx * dt;
      if (pf.moving) {
        pf.y = pf.baseY + Math.sin(state.animTime * 2.2 + pf.phase) * 14;
      }
      if (pf.x + pf.w < -100) state.platforms.splice(i, 1);
    }

    for (let i = state.surpriseBlocks.length - 1; i >= 0; i--) {
      const blk = state.surpriseBlocks[i];
      blk.x += blk.vx * dt;
      if (blk.bumpOffset > 0 || blk.bumpVy !== 0) {
        blk.bumpOffset += blk.bumpVy * dt;
        blk.bumpVy -= 520 * dt;
        if (blk.bumpOffset <= 0) {
          blk.bumpOffset = 0;
          blk.bumpVy = 0;
        }
      }
      if (blk.x + blk.size < -80) state.surpriseBlocks.splice(i, 1);
    }

    // Atualizar Checkpoint
    if (state.checkpointFlag) {
      state.checkpointFlag.x -= state.speed * dt;
      if (!state.checkpointFlag.triggered && state.checkpointFlag.x <= state.hero.x + HERO_W * 0.6) {
        state.checkpointFlag.triggered = true;
        state.checkpointReached = true;
        state.checkpointData = {
          elapsed: state.elapsed,
          score: state.score,
          itemsCollected: state.itemsCollected,
          phaseScore: state.phaseScore,
          phaseItems: { ...state.phaseItems },
          subZone: state.subZone,
        };
        window.SoundFX.checkpoint();
        spawnBurst(state.checkpointFlag.x, GROUND_Y - 90, '#C8CE4A', 18);
        addPopup(state.hero.x + 36, state.hero.y - 24, '🚩 CHECKPOINT SALVO!', '#C8CE4A', '#273E24');
      }
      if (state.checkpointFlag.x < -100) state.checkpointFlag = null;
    }

    // Física do herói (chão + plataformas pisáveis + coyote time + buffer de pulo)
    const hero = state.hero;
    const prevFeetY = hero.y + HERO_H;
    const onGround = hero.y >= GROUND_Y - HERO_H - 0.5;
    if (onGround || hero.onPlatform) {
      hero.coyoteTimer = 0.15;
      if (onGround && Math.random() < dt * 9) {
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
      hero.vy = isPortraitMode ? -795 : -725;
      hero.coyoteTimer = 0;
      hero.onPlatform = false;
      hero.duckTimer = 0;
      duckHeld = false;
      jumpBufferTimer = 0;
      spawnBurst(hero.x + HERO_W / 2, hero.y + HERO_H - 4, '#FFFDE8', 6);
      window.SoundFX.jump();
    }

    const gravity = jumpHeld && hero.vy < 0 ? 1050 : 1920;
    hero.vy += gravity * dt;
    hero.y += hero.vy * dt;
    hero.onPlatform = false;

    // Colisão de topo com plataformas pisáveis (one-way platform)
    const newFeetY = hero.y + HERO_H;
    if (hero.vy >= 0 && !duckHeld) {
      for (const pf of activePlatforms) {
        const horizMatch = hero.x + HERO_W * 0.75 > pf.x && hero.x + HERO_W * 0.25 < pf.x + pf.w;
        if (horizMatch && prevFeetY <= pf.y + 16 && newFeetY >= pf.y - 2) {
          hero.y = pf.y - HERO_H;
          hero.vy = 0;
          hero.onPlatform = true;
          break;
        }
      }
    }

    if (hero.y > GROUND_Y - HERO_H) {
      hero.y = GROUND_Y - HERO_H;
      hero.vy = 0;
    }

    // Colisão por baixo nos Blocos Surpresa (bater pulando!)
    if (hero.vy < 0) {
      for (const blk of state.surpriseBlocks) {
        if (blk.used) continue;
        const hxCenter = hero.x + HERO_W / 2;
        const hitX = hxCenter > blk.x - 10 && hxCenter < blk.x + blk.size + 10;
        const hitY = hero.y <= blk.y + blk.size + 8 && hero.y >= blk.y - 16;
        if (hitX && hitY) {
          blk.used = true;
          blk.bumpOffset = 2;
          blk.bumpVy = 180;
          hero.vy = 120;
          state.usedBlockIds.add(blk.id);
          window.SoundFX.blockHit();
          vibrate(22);
          spawnBurst(blk.x + blk.size / 2, blk.y, '#FACC15', 16);

          if (blk.reward === 'bonus') {
            const maxP = window.GAME_CONFIG.maxPhaseScore || 700;
            const pts = Math.min(50, Math.max(0, maxP - state.phaseScore));
            state.score += pts;
            state.phaseScore += pts;
            addPopup(blk.x + blk.size / 2, blk.y - 18, `+${pts} SURPRESA!`, '#FACC15', '#273E24');
          } else {
            // Libera o power-up logo acima do bloco!
            state.entities.push({
              kind: 'special',
              type: blk.reward,
              x: blk.x + 2,
              y: blk.y - ITEM_SIZE - 8,
              size: ITEM_SIZE,
              vx: -state.speed * 0.85,
              vy: 0,
            });
            addPopup(blk.x + blk.size / 2, blk.y - 18, '📦 SURPRESA!', '#FFFDE8', '#FA551D');
          }
        }
      }
    }

    // Spawns: Tutorial / Fase / Chefão 3 Atos
    if (state.mode === 'tutorial') {
      if (state.tutorialStep === 0 && state.elapsed >= 0.8) {
        state.tutorialStep = 1;
        for (let i = 0; i < 3; i++) {
          state.entities.push({
            kind: 'collectible',
            type: COLLECTIBLE_TYPES[i % COLLECTIBLE_TYPES.length],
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
      state.spawnTimer -= dt;
      if (state.spawnTimer <= 0 && state.elapsed < state.duration - 2.2) {
        spawnPhaseWave();
      }

      state.specialTimer -= dt;
      if (state.specialTimer <= 0 && state.elapsed > 14 && state.elapsed < state.duration - 4.0) {
        spawnPowerup();
        state.specialTimer = 11 + Math.random() * 4.5;
      }
    } else if (state.mode === 'boss') {
      if (state.boss.hitFlash > 0) state.boss.hitFlash -= dt;
      state.boss.timeSinceCapturable += dt;

      // Janela do ponto fraco brilhante no Ato 3 (1.5s aberto / 1.0s fechado)
      if (state.boss.act === 3) {
        state.boss.weakSpotTimer -= dt;
        if (state.boss.weakSpotTimer <= 0) {
          state.boss.weakSpotOpen = !state.boss.weakSpotOpen;
          state.boss.weakSpotTimer = state.boss.weakSpotOpen ? 1.5 : 1.0;
        }
      }

      // Telegrafia e rajadas do Chefão
      if (state.boss.telegraphTimer > 0) {
        state.boss.telegraphTimer -= dt;
        if (state.boss.telegraphTimer <= 0) {
          releaseBossShot(state.boss.pendingThrow);
          state.boss.pendingThrow = null;
          if (state.boss.burstQueue.length > 0) {
            state.boss.burstDelay = state.boss.act === 3 ? 0.36 : 0.44;
          } else {
            const p = getBossActParams(state.boss.act);
            state.boss.throwTimer = p.cadence + p.breather;
          }
        }
      } else if (state.boss.burstQueue.length > 0) {
        state.boss.burstDelay -= dt;
        if (state.boss.burstDelay <= 0) {
          releaseBossShot(state.boss.burstQueue.shift());
          if (state.boss.burstQueue.length > 0) {
            state.boss.burstDelay = state.boss.act === 3 ? 0.36 : 0.44;
          } else {
            const p = getBossActParams(state.boss.act);
            state.boss.throwTimer = p.cadence + p.breather;
          }
        }
      } else {
        state.boss.throwTimer -= dt;
        if (state.boss.throwTimer <= 0) {
          queueBossTelegraph();
        }
      }

      // Atualizar resíduos devolvidos em arco contra o Chefão (7 segmentos de HP!)
      for (let i = state.thrownBins.length - 1; i >= 0; i--) {
        const b = state.thrownBins[i];
        b.t += dt / b.duration;
        b.angle += dt * 13;
        if (b.t >= 1) {
          state.boss.hpSegments = Math.max(0, state.boss.hpSegments - 1);
          state.boss.hitsLanded += 1;
          state.boss.hitFlash = 0.45;
          const pts = b.isCrit ? 100 : 50;
          state.score += pts;

          if (b.isCrit) {
            state.boss.critsLanded += 1;
            state.shakeTimer = 0.32;
            spawnBurst(b.targetX, b.targetY, '#FACC15', 26);
            spawnBurst(b.targetX, b.targetY, '#FA551D', 18);
            addPopup(b.targetX - 10, b.targetY - 24, '💥 CRÍTICO! +100', '#FACC15', '#1B198C');
            window.SoundFX.criticalHit();
            vibrate([30, 20, 45]);
          } else {
            state.shakeTimer = 0.2;
            spawnBurst(b.targetX, b.targetY, '#FA551D', 18);
            spawnBurst(b.targetX, b.targetY, '#C8CE4A', 12);
            addPopup(b.targetX - 10, b.targetY - 24, 'ACERTO! +50 💥', '#FFFDE8', '#FA551D');
            window.SoundFX.bossHit();
            vibrate(30);
          }

          state.thrownBins.splice(i, 1);

          // Mudanças de Ato: HP 7->5 (Ato 2 em 5) e HP 5->2 (Ato 3 em 2)
          if (state.boss.hpSegments <= 0) {
            state.slowMoTimer = 0.4; // 0,4s de câmera lenta no golpe final!
            state.mode = 'boss_capture';
            state.captureTimer = 0;
            state.lidSlammed = false;
            state.entities = [];
            state.aerialWarnings = [];
            state.boss.pendingThrow = null;
            state.boss.burstQueue = [];
            state.boss.telegraphTimer = 0;
            state.bannerTitle = '🎉 MONTANHA CAPTURADA!';
            state.bannerSub = 'Super Chefão vencido e tampado no contêiner!';
            state.bannerTimer = 2.2;
            window.SoundFX.victory();
            notifyHud();
            return;
          } else if (state.boss.hpSegments === 5 && state.boss.act < 2) {
            triggerBossActTransition(2);
          } else if (state.boss.hpSegments === 2 && state.boss.act < 3) {
            triggerBossActTransition(3);
          }
        }
      }
    }

    // Hitbox com folga generosa (20–30% menor que o desenho; agachamento ~40% da altura)
    const isDucking = state.mode !== 'boss' && (duckHeld || hero.duckTimer > 0) && hero.y >= GROUND_Y - HERO_H - 12 && !hero.onPlatform;
    const hbW = Math.round(HERO_W * 0.54);
    const hbX = hero.x + Math.round((HERO_W - hbW) / 2);
    const hbH = isDucking ? Math.round(HERO_H * 0.40) : Math.round(HERO_H * 0.82);
    const hbY = isDucking ? GROUND_Y - hbH - 2 : hero.y + Math.round(HERO_H * 0.12);

    const maxPhaseScore = window.GAME_CONFIG.maxPhaseScore || 700;

    for (let i = state.entities.length - 1; i >= 0; i--) {
      const ent = state.entities[i];

      if (state.magnetTimer > 0 && ent.kind === 'collectible') {
        const dx = (hero.x + HERO_W / 2) - (ent.x + ent.size / 2);
        const dy = (hero.y + HERO_H / 2) - (ent.y + ent.size / 2);
        const dist = Math.hypot(dx, dy);
        if (dist < 270 && dist > 1) {
          ent.x += (dx / dist) * 440 * dt;
          ent.y += (dy / dist) * 440 * dt;
        }
      }

      ent.x += ent.vx * dt;
      if (ent.bouncingArc) {
        ent.arcPhase += dt * 4.4;
        ent.y = ent.baseY - Math.abs(Math.sin(ent.arcPhase)) * ent.arcAmp;
      } else {
        ent.y += ent.vy * dt;
      }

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
          if (ent.type === 'lata_dourada') {
            const pts = state.mode === 'phase' ? Math.min(100, Math.max(0, maxPhaseScore - state.phaseScore)) : 100;
            state.score += pts;
            if (state.mode === 'phase') {
              state.phaseScore += pts;
              state.phaseItems.lata_dourada = (state.phaseItems.lata_dourada || 0) + 1;
            }
            if (!state.goldenCanFoundThisPhase) {
              state.goldenCanFoundThisPhase = true;
              state.goldenCansFound += 1;
            }
            addPopup(ent.x + 14, ent.y, `★ LATA DOURADA! +${pts}`, '#FACC15', '#78350F');
            window.SoundFX.rareItem();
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
          } else if (ent.type === 'estrela') {
            state.starTimer = 5.0;
            addPopup(ent.x + 14, ent.y, '⭐ INVENCÍVEL 5s!', '#FACC15', '#1B198C');
            window.SoundFX.starPower();
          }
          spawnBurst(ent.x + ent.size / 2, ent.y + ent.size / 2, '#FACC15', 18);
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
            // Captura automática (+10 normal; +25 captura perfeita no ponto alto do pulo!)
            const isPerfectCap = hero.y < GROUND_Y - HERO_H - 42;
            const capPts = isPerfectCap ? 25 : 10;
            state.score += capPts;
            state.itemsCollected += 1;
            if (!state.boss.heldItem) {
              state.boss.heldItem = ent.type;
              addPopup(
                ent.x + 16,
                ent.y,
                isPerfectCap ? '⭐ CAPTURA PERFEITA! +25' : '♻️ CAPTUROU! LANCE!',
                isPerfectCap ? '#FACC15' : '#C8CE4A',
                '#273E24'
              );
              window.SoundFX.collect(isPerfectCap ? 6 : 4);
            } else {
              addPopup(ent.x + 16, ent.y, `+${capPts} (LANCE A MÃO!)`, '#C8CE4A', '#273E24');
              window.SoundFX.collect(2);
            }
            spawnBurst(ent.x + ent.size / 2, ent.y + ent.size / 2, isPerfectCap ? '#FACC15' : '#C8CE4A', 14);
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
        } else if (state.starTimer > 0) {
          // Estrela invencível destrói o obstáculo com brilho!
          spawnBurst(ent.x + ent.size / 2, ent.y + ent.size / 2, '#FACC15', 18);
          addPopup(ent.x + 16, ent.y, '⭐ INVENCÍVEL!', '#FACC15', '#1B198C');
          window.SoundFX.bossHit();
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
            // Anti-farm preservado: se já passou do checkpoint, reinicia dali sem duplicar itens!
            if (state.checkpointReached && state.checkpointData) {
              const cp = state.checkpointData;
              state.score = cp.score;
              state.itemsCollected = cp.itemsCollected;
              state.phaseScore = cp.phaseScore;
              state.phaseItems = { ...cp.phaseItems };
              state.elapsed = cp.elapsed;
              state.subZone = cp.subZone;
              state.bannerTitle = '🚩 RETOMANDO DO CHECKPOINT!';
              state.bannerSub = 'Pontos pós-checkpoint zerados — vamos lá!';
            } else {
              state.score = state.scoreAtPhaseStart;
              state.itemsCollected = state.itemsAtPhaseStart;
              state.phaseScore = 0;
              state.phaseItems = emptyPhaseItems();
              state.elapsed = 0;
              state.subZone = 0;
              state.phase1TeachStep = 0;
              state.bannerTitle = 'TENTANDO DE NOVO!';
              state.bannerSub = 'Os pontos desta fase recomeçam do zero.';
            }
            state.streak = 0;
            state.magnetTimer = 0;
            state.starTimer = 0;
            state.shieldActive = false;
            state.bannerTimer = 2.2;
            state.lives = 3;
            state.entities = [];
            state.platforms = [];
            state.surpriseBlocks = [];
            state.popups = [];
            hero.invulnTimer = 1.5;
          } else if (state.lives <= 0 && state.mode === 'boss') {
            // No Chefão: zerar corações perde APENAS o bônus de tempo (sem punição seca!)
            if (!state.boss.lostTimeBonus) {
              state.boss.lostTimeBonus = true;
              addPopup(hero.x + 40, hero.y - 26, 'SEM BÔNUS DE TEMPO — CONTINUE!', '#FFFDE8', '#FA551D');
            }
          }
        }
      }
    }

    updateParticlesAndPopups(dt);

    // Fim de fase -> celebração!
    if (state.mode === 'phase' && state.elapsed >= state.duration) {
      state.phaseStars[state.phaseIndex] = Math.max(1, state.lives);
      state.heartsRemainingTotal += Math.max(0, state.lives);
      state.mode = 'celebrate';
      state.celebrateTimer = 1.65;
      state.entities = [];
      state.platforms = [];
      state.surpriseBlocks = [];
      state.checkpointFlag = null;
      state.popups = [];
      state.aerialWarnings = [];
      state.hero.y = GROUND_Y - HERO_H;
      state.hero.vy = 0;
      state.hero.onPlatform = false;
      state.hero.duckTimer = 0;
      duckHeld = false;
      state.bannerTitle = '🎉 FASE SUPERADA!';
      state.bannerSub = `${'⭐'.repeat(state.phaseStars[state.phaseIndex])} ${window.GAME_CONFIG.phases[state.phaseIndex].name}`;
      state.bannerTimer = 1.65;
      spawnBurst(state.hero.x + HERO_W / 2, state.hero.y + 10, '#C8CE4A', 22);
      spawnBurst(W / 2, 160, '#FA551D', 24);
      window.SoundFX.phaseClear();
      vibrate([35, 30, 55]);
      notifyHud();
      return;
    }

    // Timeout do Chefão -> bônus parcial (+30 por segmento removido) + mensagem de incentivo!
    if (state.mode === 'boss' && state.elapsed >= state.duration) {
      finishBoss(false);
      return;
    }

    notifyHud();
  }

  function updateParticlesAndPopups(dt) {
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
  }

  function finishBoss(won) {
    state.paused = true;
    state.mode = 'idle';
    const timeLeft = Math.max(0, state.duration - state.elapsed);
    const segmentsRemoved = state.boss.maxSegments - state.boss.hpSegments;
    clearTransientEffects();
    if (won) {
      state.bossDefeated = true;
      state.bossPartialBonus = 0;
      const timeBonus = state.boss.lostTimeBonus ? 0 : Math.round(timeLeft * 3);
      state.score += 250 + timeBonus;
      state.heartsRemainingTotal += Math.max(0, state.lives);
    } else {
      state.bossDefeated = false;
      const partial = Math.max(0, segmentsRemoved * 30);
      state.bossPartialBonus = partial;
      state.score += partial;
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
      const mag = Math.min(1, state.shakeTimer / 0.25) * 8;
      ctx.translate((Math.random() - 0.5) * mag * 2, (Math.random() - 0.5) * mag * 2);
    }

    const bgType =
      state.mode === 'boss' || state.mode === 'boss_capture'
        ? 'boss'
        : state.mode === 'tutorial'
        ? 'sede'
        : window.GAME_CONFIG.phases[state.phaseIndex].bgType;

    const phaseProgress = state.duration > 0 ? Math.min(1, state.elapsed / state.duration) : 0;
    window.Sprites.drawBackground(ctx, bgType, W, H, GROUND_Y, state.scrollX, state.animTime, state.subZone, phaseProgress);

    // Checkpoint flag (meio da fase)
    if (state.checkpointFlag) {
      window.Sprites.drawCheckpoint(ctx, state.checkpointFlag, GROUND_Y, state.animTime);
    }

    // Plataformas das fases OU plataforma de fardos do Ato 2 do Chefão
    const plats = state.mode === 'boss'
      ? (state.boss.arenaPlatform ? [state.boss.arenaPlatform] : [])
      : state.platforms;
    for (const pf of plats) {
      window.Sprites.drawPlatform(ctx, pf, state.animTime);
    }

    // Blocos surpresa
    for (const blk of state.surpriseBlocks) {
      window.Sprites.drawSurpriseBlock(ctx, blk, state.animTime);
    }

    // Chefão Montanha de Rejeito
    if (state.mode === 'boss' || state.mode === 'boss_capture') {
      const capProg = state.mode === 'boss_capture' ? Math.min(1, state.captureTimer / 1.1) : 0;
      window.Sprites.drawBoss(ctx, state.boss.x, state.boss.y, state.boss.w, state.boss.h, state.animTime, state.boss.hitFlash, {
        hpSegments: state.boss.hpSegments,
        maxSegments: state.boss.maxSegments,
        act: state.boss.act,
        weakSpotOpen: state.boss.weakSpotOpen,
        captureProgress: capProg,
      });
    }

    // Entidades + sombras / trajetória no chão!
    for (const ent of state.entities) {
      if (ent.kind === 'collectible' || ent.kind === 'special') {
        if (ent.bossProj) {
          // Sombra dourada/verde no chão mostrando onde o capturável vai passar
          ctx.save();
          ctx.fillStyle = 'rgba(200, 206, 74, 0.42)';
          ctx.beginPath();
          ctx.ellipse(ent.x + ent.size / 2, GROUND_Y - 3, ent.size * 0.44, 5, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
        window.Sprites.drawCollectible(ctx, ent.type, ent.x, ent.y, ent.size, state.animTime);
      } else {
        if (ent.aerial || ent.bouncingArc || ent.bossProj) {
          ctx.save();
          ctx.fillStyle = 'rgba(220, 38, 38, 0.38)';
          ctx.beginPath();
          ctx.ellipse(ent.x + ent.size / 2, GROUND_Y - 3, ent.size * 0.48, 6, 0, 0, Math.PI * 2);
          ctx.fill();
          if (ent.aerial) {
            ctx.fillStyle = '#DC2626';
            ctx.font = '900 14px sans-serif';
            ctx.textAlign = 'center';
            ctx.fillText('▼', ent.x + ent.size / 2, ent.y + ent.size + 14);
          }
          ctx.restore();
        }
        window.Sprites.drawObstacle(ctx, ent.type, ent.x, ent.y, ent.size, state.animTime);
      }
    }

    // Telegrafia + linha de trajetória do próximo arremesso do Chefão
    if (state.mode === 'boss' && state.boss.telegraphTimer > 0 && state.boss.pendingThrow) {
      const pt = state.boss.pendingThrow;
      const blink = Math.floor(state.animTime * 16) % 2 === 0;
      const tx = state.boss.x - 16;
      const ty = pt.targetY + ITEM_SIZE / 2;

      ctx.save();
      // Linha tracejada indicando a altura/trajetória do arremesso
      ctx.strokeStyle = pt.isCollectible ? 'rgba(200, 206, 74, 0.65)' : 'rgba(220, 38, 38, 0.65)';
      ctx.lineWidth = 3;
      ctx.setLineDash([10, 8]);
      ctx.beginPath();
      ctx.moveTo(tx, ty);
      ctx.lineTo(HERO_X + HERO_W / 2, ty);
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.fillStyle = pt.isCollectible ? (blink ? '#16A34A' : '#273E24') : (blink ? '#DC2626' : '#FA551D');
      ctx.strokeStyle = pt.isCollectible ? '#C8CE4A' : '#FFFDE8';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.roundRect(tx - 66, ty - 18, 132, 36, 999);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#FFFDE8';
      ctx.font = '800 13px "Plus Jakarta Sans", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(pt.isCollectible ? (pt.high ? '♻️ PULE E PEGUE!' : '♻️ CAPTURAR!') : '⚠️ PULE!', tx, ty);
      ctx.restore();
    }

    // Resíduos devolvidos em arco contra o Chefão
    for (const b of state.thrownBins) {
      const x = b.startX + (b.targetX - b.startX) * b.t;
      const linearY = b.startY + (b.targetY - b.startY) * b.t;
      const y = linearY - Math.sin(b.t * Math.PI) * b.arcH;
      ctx.save();
      ctx.translate(x, y);
      if (b.isCrit) {
        const grad = ctx.createRadialGradient(0, 0, 4, 0, 0, 38);
        grad.addColorStop(0, 'rgba(250, 204, 21, 0.9)');
        grad.addColorStop(1, 'rgba(250, 85, 29, 0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(0, 0, 38, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.rotate(b.angle);
      window.Sprites.drawCollectible(ctx, b.itemType || 'latinha', -28, -28, 56, state.animTime);
      ctx.restore();
    }

    // Aviso antecipado de rejeito aéreo (fases 1-3)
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

    // Personagem (novos modelos Coletor/Coletora com todas as 7 poses!)
    const celebrating = state.mode === 'celebrate' || state.mode === 'boss_capture';
    const isJumping = !celebrating && !state.hero.onPlatform && state.hero.y < GROUND_Y - HERO_H - 2;
    const isDucking = !celebrating && state.mode !== 'boss' && (duckHeld || state.hero.duckTimer > 0) && !isJumping && !state.hero.onPlatform;
    window.Sprites.drawHero(ctx, state.heroId, state.hero.x, state.hero.y, HERO_W, HERO_H, GROUND_Y, {
      animTime: state.animTime,
      isJumping,
      isDucking,
      celebrating,
      hurtBlink: state.hero.invulnTimer > 0,
      comboMult: getComboMultiplier(state.streak),
      shieldActive: state.shieldActive,
      magnetActive: state.magnetTimer > 0,
      starActive: state.starTimer > 0,
      dizzyTimer: state.dizzyTimer,
      throwAnimTimer: state.hero.throwAnimTimer,
      heldItem: state.mode === 'boss' ? state.boss.heldItem : null,
    });

    // Balão acima do herói no Chefão quando segura um resíduo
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

    // Partículas e Popups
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

    // Banner temporário (nunca congela o jogo)
    if (state.bannerTimer > 0) {
      const alpha = Math.min(1, state.bannerTimer * 1.4);
      const bw = Math.min(W - 28, 520);
      const bh = 96;
      const by = Math.round(H * 0.14);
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
      ctx.font = `400 ${isPortraitMode ? 24 : 32}px "Anton", Impact, sans-serif`;
      ctx.textAlign = 'center';
      ctx.fillText(state.bannerTitle, W / 2, by + 42);

      ctx.fillStyle = '#C8CE4A';
      ctx.font = `700 ${isPortraitMode ? 13 : 16}px "Plus Jakarta Sans", sans-serif`;
      ctx.fillText(state.bannerSub, W / 2, by + 74);
      ctx.restore();
    }

    ctx.restore();
  }

  // Loop à prova de congelamento: try/catch + reagendamento garantido no finally!
  function loop(ts) {
    rafId = null;
    try {
      const dt = Math.max(0, Math.min(0.05, (ts - lastTs) / 1000));
      lastTs = ts;
      update(dt);
      draw();
    } catch (err) {
      console.error('Erro recuperado no loop do jogo:', err);
    } finally {
      if (state && state.mode !== 'idle') {
        rafId = requestAnimationFrame(loop);
      }
    }
  }

  function debugInspect() {
    if (!state) return null;
    const isDucking = (duckHeld || state.hero.duckTimer > 0) && state.hero.y >= GROUND_Y - HERO_H - 12 && !state.hero.onPlatform;
    const hbH = isDucking ? Math.round(HERO_H * 0.40) : Math.round(HERO_H * 0.82);
    const hbY = isDucking ? GROUND_Y - hbH - 2 : state.hero.y + Math.round(HERO_H * 0.12);
    const obsSize = ITEM_SIZE - 4;
    const aerialBottom = getAerialObstacleY(obsSize) + obsSize;
    return {
      mode: state.mode,
      paused: state.paused,
      phaseIndex: state.phaseIndex,
      elapsed: Number(state.elapsed.toFixed(2)),
      duration: state.duration,
      lives: state.lives,
      score: state.score,
      goldenCansFound: state.goldenCansFound,
      checkpointReached: state.checkpointReached,
      isDucking,
      groundY: GROUND_Y,
      heroH: HERO_H,
      duckVisualTop: Math.round(GROUND_Y - HERO_H * 0.58),
      hitboxTop: hbY,
      aerialBottom,
      clearanceAboveDuckHeadPx: Math.round((GROUND_Y - HERO_H * 0.58) - aerialBottom),
      clearanceAboveHitboxPx: Math.round(hbY - aerialBottom),
      bossHpSegments: state.boss.hpSegments,
      bossAct: state.boss.act,
      bossCrits: state.boss.critsLanded,
      bossWeakSpotOpen: state.boss.weakSpotOpen,
      bossHasPlatform: Boolean(state.boss.arenaPlatform),
      bossHeldItem: state.boss.heldItem,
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
    isActiveGameplay,
    stop,
    triggerJumpStart,
    triggerJumpEnd,
    triggerDuckStart,
    triggerDuckEnd,
    triggerDuck,
    triggerThrowBin,
    applyQuizResult,
    continueAfterPhaseQuiz,
    getNextStageIndex,
    getSessionStats,
    debugInspect,
  };
})();
