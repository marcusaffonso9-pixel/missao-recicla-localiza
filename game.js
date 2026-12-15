/**
 * Motor 2D — Missão Recicla: Localiza Urbanismo (Rodada 7)
 * - 3 Frações: Reciclável (+20, anel dourado), Orgânico (+10, anel verde, nunca machuca, enche Compostagem 3/3 -> 8s bolha verde + 2x orgânicos), Rejeito (halo vermelho, machuca)
 * - Super Pulo (duplo clique em PULAR no ar: ~75% impulso extra, altura ~1,7x, poeira + pose alcançando alto, funciona nas fases e no Chefão)
 * - Fluidez 60fps: ciclo de corrida multi-frame (~12fps), squash-and-stretch sutil, pouso com poeira, Mascote Beija-flor guia animado (4 frames)
 * - Chefão em 6 poses (idle/windup/throw/roar/hurt/defeated) + 14 meios-pontos (7 segmentos) com dano dobrado de reciclável (2/3 vs 1/2)
 * - Anti-congelamento: loop protegido com try/catch/finally + pausa automática ao perder foco
 */
window.GameEngine = (() => {
  const COLLECTIBLE_TYPES = ['latinha', 'pet', 'papel', 'vidro'];
  const ORGANIC_TYPES = ['banana', 'maca', 'ovo', 'cafe', 'folha'];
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
  let jumpTapQueued = false;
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
      ITEM_SIZE = 54;
    } else {
      W = 960;
      H = 540;
      GROUND_Y = 448;
      HERO_X = 140;
      HERO_W = 64;
      HERO_H = 96;
      ITEM_SIZE = 48;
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
        if (!e.repeat) triggerJumpStart();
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
    jumpBufferTimer = 0.14;
    jumpTapQueued = true;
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

  // Chefão: LANÇAR de volta o item capturado (Reciclável destrói o DOBRO do Orgânico!)
  function triggerThrowBin() {
    if (!state || state.paused || state.mode !== 'boss') return false;
    if (!state.boss.heldItem) {
      addPopup(state.hero.x + 44, state.hero.y - 16, 'CAPTURE UM ITEM!', '#FFFDE8', '#FA551D');
      return false;
    }
    if (state.thrownBins.length >= 2) return false;

    const itemType = state.boss.heldItem;
    const itemKind = state.boss.heldKind || 'collectible';
    state.boss.heldItem = null;
    state.boss.heldKind = 'collectible';
    state.idleTime = 0;
    state.activeActionTimer = 2.0;
    state.hero.throwAnimTimer = 0.34;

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
      duration: 0.48,
      startX,
      startY,
      targetX,
      targetY,
      arcH: isPortraitMode ? 170 : 150,
      itemType,
      itemKind,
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
    return { papel: 0, pet: 0, vidro: 0, latinha: 0, organico: 0, lata_dourada: 0 };
  }

  function clearTransientEffects() {
    if (!state) return;
    state.entities = [];
    state.platforms = [];
    state.surpriseBlocks = [];
    state.checkpointFlag = null;
    state.particles = [];
    state.vfx = [];
    state.popups = [];
    state.aerialWarnings = [];
    state.thrownBins = [];
    state.shakeTimer = 0;
  }

  // Rejeito aéreo: base >= 17% acima da cabeça agachada (58% de HERO_H) — agachar SEMPRE resolve!
  function getAerialObstacleY(obsSize) {
    return Math.round(GROUND_Y - HERO_H * 0.75 - obsSize);
  }

  function spawnVfx(type, x, y, size = 72, maxLife = 0.45, rot = 0) {
    if (!state) return;
    if (state.vfx.length > 24) state.vfx.shift();
    state.vfx.push({ type, x, y, size, life: maxLife, maxLife, rot });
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
      mode: 'phase',
      paused: false,
      heroId: resolvedHero,
      phaseIndex: 0,
      score: 0,
      scoreAtPhaseStart: 0,
      recyclablesAtPhaseStart: 0,
      organicsAtPhaseStart: 0,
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
      recyclablesCollected: 0,
      organicsCollected: 0,
      compostCharge: 0, // 0..3 -> ativa Compostagem Ativa (8s)!
      compostTimer: 0,
      compostShield: false,
      compostEverActivated: false,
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
      vfx: [],
      popups: [],
      aerialWarnings: [],
      thrownBins: [],
      spawnTimer: 0.7,
      specialTimer: 10.0,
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
        runPhase: 0,
        onPlatform: false,
        jumpsUsed: 0,
        superJumping: false,
        landTimer: 0,
        coyoteTimer: 0,
        duckTimer: 0,
        invulnTimer: 0,
        throwAnimTimer: 0,
      },
      bird: {
        x: HERO_X - 24,
        y: GROUND_Y - HERO_H - 42,
        facingLeft: false,
        cheering: false,
        cheerTimer: 0,
        callout: '',
        calloutTimer: 0,
        size: isPortraitMode ? 52 : 56,
      },
      boss: {
        x: W - bossW - 10,
        y: GROUND_Y - bossH,
        w: bossW,
        h: bossH,
        segments: 7,
        maxHalfPoints: 14,
        hpHalfPoints: 14,
        act: 1,
        animState: 'idle',
        stateTimer: 0,
        heldItem: null,
        heldKind: 'collectible',
        telegraphTimer: 0,
        pendingThrow: null,
        throwTimer: 0.85,
        burstQueue: [],
        burstDelay: 0,
        consecutiveHazards: 0,
        timeSinceCapturable: 0,
        timeSinceRecyclable: 0,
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
      loadPhase(options.startPhaseIndex || 0);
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
    resetHeroPosition();
    state.bannerTitle = 'TREINO RÁPIDO (10s)!';
    state.bannerSub = '♻️ Reciclável (+20) · 🍌 Orgânico (+10) · PULAR 2x = SUPER PULO!';
    state.bannerTimer = 2.8;
    state.paused = false;
    notifyHud();
  }

  function resetHeroPosition() {
    state.hero.x = HERO_X;
    state.hero.y = GROUND_Y - HERO_H;
    state.hero.vy = 0;
    state.hero.onPlatform = false;
    state.hero.jumpsUsed = 0;
    state.hero.superJumping = false;
    state.hero.landTimer = 0;
    state.hero.duckTimer = 0;
    state.hero.throwAnimTimer = 0;
    state.bird.x = HERO_X - 20;
    state.bird.y = GROUND_Y - HERO_H - 42;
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
    state.recyclablesAtPhaseStart = state.recyclablesCollected;
    state.organicsAtPhaseStart = state.organicsCollected;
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
    state.spawnTimer = 0.7;
    state.platformSpawnTimer = index === 0 ? 16.5 : 5.5;
    state.specialTimer = 11.5 + Math.random() * 4;
    state.breatherTimer = 0;
    state.burstElapsed = 0;
    resetHeroPosition();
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
    resetHeroPosition();
    state.hero.invulnTimer = 0.6;

    state.boss = {
      x: W - bossW - 10,
      y: GROUND_Y - bossH,
      w: bossW,
      h: bossH,
      segments: bCfg.segments || 7,
      maxHalfPoints: bCfg.maxHalfPoints || 14,
      hpHalfPoints: bCfg.maxHalfPoints || 14,
      act: 1,
      animState: 'roar',
      stateTimer: 0.7,
      heldItem: null,
      heldKind: 'collectible',
      telegraphTimer: 0,
      pendingThrow: null,
      throwTimer: 0.9,
      burstQueue: [],
      burstDelay: 0,
      consecutiveHazards: 0,
      timeSinceCapturable: 0,
      timeSinceRecyclable: 0,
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
    state.bannerSub = '♻️ Reciclável destrói o dobro! PULAR 2x alcança os altos!';
    state.bannerTimer = 2.7;
    state.paused = false;
    window.SoundFX.bossRoar();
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
    return state.phaseIndex + 1;
  }

  function getSessionStats() {
    if (!state) return null;
    const totalStars = state.phaseStars.reduce((a, b) => a + b, 0);
    return {
      score: state.score,
      itemsCollected: state.recyclablesCollected + state.organicsCollected,
      recyclablesCollected: state.recyclablesCollected,
      organicsCollected: state.organicsCollected,
      goldenCans: state.goldenCansFound,
      bossDefeated: state.bossDefeated,
      bossPartialBonus: state.bossPartialBonus,
      bossCrits: state.boss ? state.boss.critsLanded : 0,
      quizCorrect: state.quizCorrect,
      quizTotal: state.quizTotal,
      heroId: state.heroId,
      stars: totalStars,
      phaseStars: [...state.phaseStars],
      heartsRemaining: state.heartsRemainingTotal,
      totalTimeSec: Math.round(state.totalTimeSec),
    };
  }

  function notifyHud() {
    if (!callbacks.onHudUpdate || !state) return;
    const isBoss = state.mode === 'boss' || state.mode === 'boss_capture';
    const progress = isBoss
      ? (state.boss.maxHalfPoints - state.boss.hpHalfPoints) / state.boss.maxHalfPoints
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
      recyclables: state.recyclablesCollected,
      organics: state.organicsCollected,
      compostCharge: state.compostCharge,
      compostSec: Math.ceil(state.compostTimer),
      compostShield: state.compostShield,
      goldenCans: state.goldenCansFound,
      progress,
      label,
      mode: state.mode,
      timeLeft: Math.max(0, Math.ceil(state.duration - state.elapsed)),
      bossHpHalfPoints: state.boss.hpHalfPoints,
      bossMaxHalfPoints: state.boss.maxHalfPoints,
      bossAct: state.boss.act,
      bossHeldItem: state.boss.heldItem,
      bossHeldKind: state.boss.heldKind,
      bossHits: state.boss.hitsLanded,
      comboMult: getComboMultiplier(state.streak),
      magnetSec: Math.ceil(state.magnetTimer),
      starSec: Math.ceil(state.starTimer),
      shield: state.shieldActive,
    });
  }

  function spawnBurst(x, y, color, count = 10) {
    for (let i = 0; i < count; i++) {
      if (state.particles.length > 64) state.particles.shift();
      const ang = (Math.PI * 2 * i) / count + Math.random() * 0.4;
      const spd = 75 + Math.random() * 175;
      state.particles.push({
        x, y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 55,
        life: 0.4 + Math.random() * 0.22,
        maxLife: 0.62,
        size: 3.5 + Math.random() * 3.5,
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

  function randOrganic() {
    return ORGANIC_TYPES[Math.floor(Math.random() * ORGANIC_TYPES.length)];
  }

  // Rejeito aéreo (para agachar — alto o bastante para não virar alvo de super pulo, base >=17% acima da cabeça agachada!)
  function queueAerialHazard(speed, xOffset = 120) {
    const obsSize = ITEM_SIZE - 4;
    const yPos = getAerialObstacleY(obsSize);
    state.aerialWarnings.push({ y: yPos + obsSize / 2, life: 0.78, maxLife: 0.78 });
    state.entities.push({
      kind: 'obstacle',
      type: 'rejeito_aereo',
      x: W + xOffset,
      y: yPos,
      size: obsSize,
      vx: -speed,
      vy: 0,
      aerial: true,
    });
  }

  function spawnArcBattery(spawnX, speed) {
    const obsSize = ITEM_SIZE - 6;
    state.entities.push({
      kind: 'obstacle',
      type: 'pilha',
      x: spawnX,
      y: GROUND_Y - obsSize,
      baseY: GROUND_Y - obsSize,
      arcAmp: isPortraitMode ? 94 : 80,
      arcPhase: 0,
      size: obsSize,
      vx: -speed * 1.04,
      vy: 0,
      bouncingArc: true,
    });
  }

  function spawnSurpriseBlock(blockId, isHigh = false) {
    if (state.usedBlockIds.has(blockId)) return;
    const sz = isPortraitMode ? 52 : 48;
    const y = isHigh ? GROUND_Y - HERO_H - 134 : GROUND_Y - HERO_H - 72;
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
      spawnPlatformWithRoute(W - 60, false);
    }
  }

  // Plataformas sólidas com rota alta premiada (recicláveis + possível Lata Dourada secreta alcançável por plataforma ou Super Pulo!)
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
    const py = GROUND_Y - HERO_H - (isPortraitMode ? 22 : 18);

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

    if (includeSecretGolden && !state.goldenCanFoundThisPhase) {
      state.entities.push({
        kind: 'special',
        type: 'lata_dourada',
        isSecretGolden: true,
        x: startX + pw + 18,
        y: GROUND_Y - HERO_H - 135, // Faixa C: alcançável com Super Pulo OU pulando da plataforma!
        size: ITEM_SIZE + 4,
        vx: -state.speed,
        vy: 0,
      });
    }
  }

  // Arco de coletáveis (Faixa B: pulo normal; ou Faixa C: arco alto de Super Pulo!)
  function spawnCollectibleArc(spawnX, withGroundObstacle = true, isHighSuperJumpArc = false) {
    if (withGroundObstacle) {
      const obsSize = ITEM_SIZE - 4;
      state.entities.push({
        kind: 'obstacle',
        type: 'rejeito',
        x: spawnX + ITEM_SIZE + 6,
        y: GROUND_Y - obsSize + 2, // Assentado exatamente na linha do chão!
        size: obsSize,
        vx: -state.speed,
        vy: 0,
      });
    }
    const baseLift = isHighSuperJumpArc ? HERO_H + 86 : HERO_H + 10;
    const arcPeak = isHighSuperJumpArc ? 58 : 56;
    const baseType = randCollectible();
    for (let i = 0; i < 3; i++) {
      const arcLift = Math.sin((i / 2) * Math.PI) * arcPeak;
      state.entities.push({
        kind: 'collectible',
        type: i === 1 ? randCollectible() : baseType,
        x: spawnX + i * (ITEM_SIZE + 10),
        y: GROUND_Y - baseLift - arcLift,
        size: ITEM_SIZE,
        vx: -state.speed,
        vy: 0,
        highArc: isHighSuperJumpArc,
      });
    }
  }

  // Trilha de Orgânicos (anel verde, +10 pts, enche balde de compostagem 0/3 -> 3/3!)
  function spawnOrganicLine(spawnX, count = 2, elevated = false) {
    for (let i = 0; i < count; i++) {
      state.entities.push({
        kind: 'organic',
        type: randOrganic(),
        x: spawnX + i * (ITEM_SIZE + 14),
        y: elevated ? GROUND_Y - HERO_H - 36 - i * 18 : GROUND_Y - ITEM_SIZE - 4,
        size: ITEM_SIZE,
        vx: -state.speed,
        vy: 0,
      });
    }
  }

  function spawnPhaseWave() {
    const spawnX = W + 60;

    // Anti-farm passivo
    if (state.idleTime > 3.2 && !(state.phaseIndex === 0 && state.elapsed < 10)) {
      spawnCollectibleArc(spawnX, true, false);
      state.spawnTimer = 1.4;
      return;
    }

    // FASE 1: "Ensinar jogando" as 3 frações + Super Pulo + Agachar + Bloco Surpresa!
    if (state.phaseIndex === 0 && state.elapsed < 17.0) {
      if (state.elapsed < 6.5) {
        // 0–6.5s: Recicláveis (+20 ♻️) e Orgânicos (+10 🍌) no chão!
        if (state.phase1TeachStep === 0) {
          state.phase1TeachStep = 1;
          for (let i = 0; i < 3; i++) {
            state.entities.push({
              kind: 'collectible',
              type: randCollectible(),
              x: spawnX + i * (ITEM_SIZE + 12),
              y: GROUND_Y - ITEM_SIZE - 4,
              size: ITEM_SIZE,
              vx: -state.speed,
              vy: 0,
            });
          }
          state.spawnTimer = 1.8;
        } else {
          // 3 orgânicos na sequência para o jogador experimentar a Compostagem Ativa!
          spawnOrganicLine(spawnX, 3, false);
          state.bannerTitle = '🍌 ORGÂNICO = COMPOSTAGEM!';
          state.bannerSub = 'Anel verde nunca machuca: pegue 3 para ativar a bolha 🌱';
          state.bannerTimer = 2.1;
          state.spawnTimer = 2.3;
        }
        return;
      }
      if (state.phase1TeachStep < 2) {
        // ~7.5s: Arco alto ensinando SUPER PULO com o Beija-flor apontando!
        state.phase1TeachStep = 2;
        state.bannerTitle = '🚀 PULAR 2x = SUPER PULO!';
        state.bannerSub = 'Toque PULAR de novo no ar para alcançar os arcos altos!';
        state.bannerTimer = 2.4;
        state.bird.callout = 'PULAR 2x! 🚀';
        state.bird.calloutTimer = 2.4;
        spawnCollectibleArc(spawnX + 30, false, true);
        state.spawnTimer = 2.4;
        return;
      }
      if (state.phase1TeachStep < 3) {
        // ~10.5s: 1º rejeito aéreo com aviso "ABAIXE!"
        state.phase1TeachStep = 3;
        state.bannerTitle = '⚠️ REJEITO NO ALTO — ABAIXE!';
        state.bannerSub = 'Halo vermelho machuca! Segure ABAIXAR para passar livre.';
        state.bannerTimer = 2.1;
        queueAerialHazard(state.speed * 0.92, 130);
        state.spawnTimer = 2.4;
        return;
      }
      if (state.phase1TeachStep < 4) {
        // ~13.5s: 1º bloco surpresa
        state.phase1TeachStep = 4;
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

    // Respiro (3s): coleta generosa em arco + orgânico
    if (state.breatherTimer > 0) {
      if (Math.random() < 0.45) {
        spawnCollectibleArc(spawnX, false, true); // Arco alto de Super Pulo!
      } else {
        spawnCollectibleArc(spawnX, false, false);
      }
      state.spawnTimer = 1.45;
      return;
    }

    const roll = Math.random();
    if (roll < 0.28) {
      spawnCollectibleArc(spawnX, true, false);
      state.spawnTimer = 1.45;
    } else if (roll < 0.48) {
      // Orgânicos (anel verde) + obstáculo leve ou rota limpa
      spawnOrganicLine(spawnX, 2, Math.random() < 0.45);
      state.spawnTimer = 1.35;
    } else if (roll < 0.66) {
      // Arco alto para Super Pulo (rota alta vale muito + rota baixa segura com orgânico)
      spawnCollectibleArc(spawnX, false, true);
      state.entities.push({
        kind: 'organic',
        type: randOrganic(),
        x: spawnX + ITEM_SIZE + 8,
        y: GROUND_Y - ITEM_SIZE - 4,
        size: ITEM_SIZE,
        vx: -state.speed,
        vy: 0,
      });
      state.spawnTimer = 1.55;
    } else if (roll < 0.84) {
      queueAerialHazard(state.speed, 110);
      state.entities.push({
        kind: 'organic',
        type: randOrganic(),
        x: W + 114,
        y: GROUND_Y - ITEM_SIZE + 2,
        size: ITEM_SIZE - 4,
        vx: -state.speed,
        vy: 0,
      });
      state.spawnTimer = 1.65;
    } else {
      spawnArcBattery(spawnX, state.speed);
      state.entities.push({
        kind: 'collectible',
        type: randCollectible(),
        x: spawnX + 92,
        y: GROUND_Y - HERO_H - 52,
        size: ITEM_SIZE,
        vx: -state.speed,
        vy: 0,
      });
      state.spawnTimer = 1.6;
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

  function addCompostCharge() {
    if (state.compostTimer > 0) return; // Já ativa
    state.compostCharge = Math.min(3, state.compostCharge + 1);
    if (state.compostCharge >= 3) {
      state.compostCharge = 0;
      state.compostTimer = 8.0;
      state.compostShield = true;
      state.bird.cheering = true;
      state.bird.cheerTimer = 2.4;
      state.bird.callout = 'COMPOSTAGEM 🌱';
      state.bird.calloutTimer = 2.2;
      window.SoundFX.compostActivate();
      spawnVfx('sparkle', state.hero.x + HERO_W / 2, state.hero.y + HERO_H / 2, 110, 0.55);
      vibrate([25, 20, 35]);

      if (!state.compostEverActivated) {
        state.compostEverActivated = true;
        state.bannerTitle = '🌱 COMPOSTAGEM ATIVA (8s)!';
        state.bannerSub = 'Orgânico vira proteção (bolha verde) e vale o dobro (+20)!';
        state.bannerTimer = 2.4;
      } else {
        addPopup(state.hero.x + 36, state.hero.y - 24, '🌱 COMPOSTAGEM ATIVA!', '#86EFAC', '#14532D');
      }
    }
  }

  // =========================================================================
  // SUPER CHEFÃO — 3 ATOS, 14 MEIOS-PONTOS (7 SEGMENTOS), 6 POSES
  // =========================================================================
  function getBossActParams(act) {
    if (act === 1) {
      return { telegraph: 0.58, cadence: 1.35, capturableProb: 0.68, highProb: 0.40, speedMult: 1.0, breather: 0 };
    }
    if (act === 2) {
      return { telegraph: 0.45, cadence: 1.08, capturableProb: 0.60, highProb: 0.52, speedMult: 1.15, breather: 0 };
    }
    return { telegraph: 0.38, cadence: 0.88, capturableProb: 0.55, highProb: 0.58, speedMult: 1.25, breather: 1.15 };
  }

  function buildBossShot(params, forceCapturable = null) {
    const needItem = !state.boss.heldItem;
    let isCapturable;
    if (forceCapturable !== null) {
      isCapturable = forceCapturable;
    } else if (state.boss.consecutiveHazards >= 2 || state.boss.timeSinceCapturable >= 2.4) {
      isCapturable = true;
    } else {
      const prob = needItem ? params.capturableProb : params.capturableProb * 0.65;
      isCapturable = Math.random() < prob;
    }

    if (isCapturable) {
      state.boss.consecutiveHazards = 0;
    } else {
      state.boss.consecutiveHazards += 1;
    }

    let kind = 'obstacle';
    let type = Math.random() < 0.55 ? 'rejeito' : 'pilha';
    if (isCapturable) {
      // Pelo menos ~65% dos capturáveis são RECICLÁVEIS (dano dobrado) — garante que a luta nunca trave em orgânico!
      const forceRecyclable = state.boss.timeSinceRecyclable >= 3.2;
      const isRecyclable = forceRecyclable || Math.random() < 0.68;
      if (isRecyclable) {
        kind = 'collectible';
        type = randCollectible();
      } else {
        kind = 'organic';
        type = randOrganic();
      }
    }

    const obsSize = ITEM_SIZE - 4;
    let targetY = GROUND_Y - obsSize + 2;
    let high = false;
    if (isCapturable) {
      high = Math.random() < params.highProb;
      // Alto = alcançável com pulo/super pulo; baixo = em pé ou na plataforma do Ato 2!
      targetY = high
        ? GROUND_Y - HERO_H - 72
        : GROUND_Y - Math.round(HERO_H * 0.68);
    }
    return { isCapturable, kind, type, targetY, high, speedMult: params.speedMult };
  }

  function queueBossTelegraph() {
    const params = getBossActParams(state.boss.act);
    if (state.boss.act === 2) {
      const capFirst = state.boss.timeSinceCapturable >= 2.2 ? true : Math.random() < 0.58;
      state.boss.pendingThrow = buildBossShot(params, capFirst);
      state.boss.burstQueue = [buildBossShot(params, !capFirst)];
    } else if (state.boss.act === 3) {
      const s1 = buildBossShot(params, state.boss.timeSinceCapturable >= 2.2 ? true : null);
      const s2 = buildBossShot(params, null);
      const s3 = buildBossShot(params, !s1.isCapturable && !s2.isCapturable ? true : null);
      state.boss.pendingThrow = s1;
      state.boss.burstQueue = [s2, s3];
    } else {
      state.boss.pendingThrow = buildBossShot(params, null);
      state.boss.burstQueue = [];
    }
    state.boss.telegraphTimer = params.telegraph;
    if (state.boss.stateTimer <= 0) {
      state.boss.animState = 'windup';
    }
  }

  function releaseBossShot(shot) {
    if (!shot) return;
    if (shot.isCapturable) {
      state.boss.timeSinceCapturable = 0;
      if (shot.kind === 'collectible') state.boss.timeSinceRecyclable = 0;
    }
    if (state.boss.stateTimer <= 0) {
      state.boss.animState = 'throw';
      state.boss.stateTimer = 0.36;
    }
    const baseVx = (isPortraitMode ? 215 : 265) * shot.speedMult;
    const obsSize = ITEM_SIZE - 4;
    state.entities.push({
      kind: shot.kind,
      type: shot.type,
      x: state.boss.x - 10,
      y: shot.targetY,
      size: shot.isCapturable ? ITEM_SIZE : obsSize,
      vx: -(baseVx + Math.random() * 22),
      vy: 0,
      aerial: false,
      bossProj: true,
    });
  }

  function triggerBossActTransition(newAct) {
    state.boss.act = newAct;
    state.boss.animState = 'roar';
    state.boss.stateTimer = 0.78;
    state.shakeTimer = 0.38;
    window.SoundFX.bossRoar();
    vibrate([35, 25, 45]);

    const helperType = state.lives < 3 ? 'coracao' : 'escudo';
    spawnPowerup(helperType, state.boss.x - 20, GROUND_Y - HERO_H - 52);

    if (newAct === 2) {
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
      spawnVfx('dust', state.boss.arenaPlatform.x + pw / 2, GROUND_Y - 24, 96, 0.5);
    } else if (newAct === 3) {
      state.boss.weakSpotOpen = true;
      state.boss.weakSpotTimer = 1.5;
      state.bannerTitle = 'ATO 3 · FÚRIA DO REJEITO!';
      state.bannerSub = 'Acerte o ponto fraco no topo com ♻️ para 3 meios-pontos!';
      state.bannerTimer = 2.4;
    }
  }

  function updateBird(dt) {
    const bird = state.bird;
    if (!bird) return;
    if (bird.cheerTimer > 0) {
      bird.cheerTimer -= dt;
      if (bird.cheerTimer <= 0) bird.cheering = false;
    }
    if (bird.calloutTimer > 0) {
      bird.calloutTimer -= dt;
      if (bird.calloutTimer <= 0) bird.callout = '';
    }

    // Procura item dourado ou arco alto próximo para mergulhar apontando!
    let targetX = state.hero.x - 16;
    let targetY = state.hero.y - 26;
    if (state.mode === 'celebrate' || state.mode === 'boss_capture') {
      bird.cheering = true;
      targetX = state.hero.x + HERO_W + 24;
      targetY = state.hero.y - 34;
    } else if (state.mode === 'phase') {
      const specialTarget = state.entities.find(
        (e) => (e.isSecretGolden || e.highArc) && e.x > state.hero.x + 30 && e.x < W - 16
      );
      if (specialTarget) {
        targetX = Math.min(W - 44, specialTarget.x - 14);
        targetY = Math.max(48, specialTarget.y - 26);
        if (specialTarget.isSecretGolden && bird.calloutTimer <= 0) {
          bird.callout = 'LATA DOURADA! ★';
          bird.calloutTimer = 1.8;
          bird.cheering = true;
          bird.cheerTimer = 1.2;
        }
      }
    }

    const dx = targetX - bird.x;
    const dy = targetY - bird.y;
    const lerp = Math.min(1, dt * 5.2);
    bird.x += dx * lerp;
    bird.y += dy * lerp;
    bird.facingLeft = dx < -18;
  }

  function update(rawDt) {
    if (!state || state.paused || state.mode === 'idle') return;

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
    if (state.compostTimer > 0) {
      state.compostTimer = Math.max(0, state.compostTimer - dt);
      if (state.compostTimer <= 0) {
        state.compostShield = false;
      }
    }
    if (state.activeActionTimer > 0) state.activeActionTimer = Math.max(0, state.activeActionTimer - dt);
    if (state.hero.throwAnimTimer > 0) state.hero.throwAnimTimer = Math.max(0, state.hero.throwAnimTimer - dt);
    if (state.hero.landTimer > 0) state.hero.landTimer = Math.max(0, state.hero.landTimer - dt);

    for (let i = state.aerialWarnings.length - 1; i >= 0; i--) {
      state.aerialWarnings[i].life -= dt;
      if (state.aerialWarnings[i].life <= 0) state.aerialWarnings.splice(i, 1);
    }

    updateBird(dt);

    // Captura final do Chefão no contêiner aberto -> fechado!
    if (state.mode === 'boss_capture') {
      state.captureTimer += dt;
      if (!state.lidSlammed && state.captureTimer >= 0.72) {
        state.lidSlammed = true;
        state.shakeTimer = 0.28;
        window.SoundFX.lidSlam();
        vibrate([45, 30, 70]);
        spawnVfx('confetti', state.boss.x + state.boss.w / 2, state.boss.y + 40, 150, 0.9);
        spawnVfx('sparkle', state.boss.x + state.boss.w / 2, state.boss.y + 50, 120, 0.7);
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
      if (Math.random() < dt * 7) {
        spawnVfx('confetti', Math.random() * W, 90 + Math.random() * 140, 96, 0.8);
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

      if (state.breatherTimer > 0) {
        state.breatherTimer = Math.max(0, state.breatherTimer - dt);
      } else if (state.elapsed > 17) {
        state.burstElapsed += dt;
        if (state.burstElapsed >= 7.2) {
          state.burstElapsed = 0;
          state.breatherTimer = 3.0;
        }
      }

      if (!state.checkpointSpawned && pct >= 0.46) {
        state.checkpointSpawned = true;
        state.checkpointFlag = { x: W + 60, triggered: state.checkpointReached };
      }

      if (state.phaseIndex > 0 && !state.block1Spawned && pct >= 0.24) {
        state.block1Spawned = true;
        spawnSurpriseBlock(`p${state.phaseIndex}_b1`, false);
      }
      if (!state.block2Spawned && pct >= 0.74) {
        state.block2Spawned = true;
        spawnSurpriseBlock(`p${state.phaseIndex}_b2`, true);
      }

      if (!state.secretCanSpawned && pct >= 0.58) {
        state.secretCanSpawned = true;
        spawnPlatformWithRoute(W + 80, true);
      }

      state.platformSpawnTimer -= dt;
      if (state.platformSpawnTimer <= 0 && state.elapsed < state.duration - 4.5) {
        spawnPlatformWithRoute(W + 90, false);
        state.platformSpawnTimer = 7.5 + Math.random() * 3.0;
      }
    }

    state.scrollX += (state.mode === 'boss' ? 36 : state.speed) * dt;
    if (state.bannerTimer > 0) state.bannerTimer -= dt;

    // Atualiza ciclo de corrida (~12fps proporcional à velocidade da fase)
    const speedRatio = state.mode === 'boss' ? 0.95 : state.speed / Math.max(180, state.baseSpeed);
    state.hero.runPhase += dt * 11.5 * speedRatio;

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

    if (state.checkpointFlag) {
      state.checkpointFlag.x -= state.speed * dt;
      if (!state.checkpointFlag.triggered && state.checkpointFlag.x <= state.hero.x + HERO_W * 0.6) {
        state.checkpointFlag.triggered = true;
        state.checkpointReached = true;
        state.checkpointData = {
          elapsed: state.elapsed,
          score: state.score,
          recyclablesCollected: state.recyclablesCollected,
          organicsCollected: state.organicsCollected,
          phaseScore: state.phaseScore,
          phaseItems: { ...state.phaseItems },
          subZone: state.subZone,
        };
        window.SoundFX.checkpoint();
        spawnVfx('sparkle', state.checkpointFlag.x, GROUND_Y - 82, 92, 0.5);
        addPopup(state.hero.x + 36, state.hero.y - 24, '🚩 CHECKPOINT SALVO!', '#C8CE4A', '#273E24');
      }
      if (state.checkpointFlag.x < -100) state.checkpointFlag = null;
    }

    // Física do herói: Pulo normal + SUPER PULO (2º clique no ar!) + pouso com poeira
    const hero = state.hero;
    const prevFeetY = hero.y + HERO_H;
    const wasAirborne = !hero.onPlatform && hero.y < GROUND_Y - HERO_H - 2;
    const onGround = hero.y >= GROUND_Y - HERO_H - 0.5;

    if (onGround || hero.onPlatform) {
      hero.coyoteTimer = 0.12;
      hero.jumpsUsed = 0;
      hero.superJumping = false;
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

    // 1º Pulo (no chão / plataforma / coyote time)
    if (jumpBufferTimer > 0 && hero.coyoteTimer > 0) {
      hero.vy = isPortraitMode ? -725 : -670;
      hero.coyoteTimer = 0;
      hero.onPlatform = false;
      hero.jumpsUsed = 1;
      hero.superJumping = false;
      hero.duckTimer = 0;
      duckHeld = false;
      jumpBufferTimer = 0;
      jumpTapQueued = false;
      spawnVfx('dust', hero.x + HERO_W * 0.45, hero.y + HERO_H - 12, 56, 0.34);
      window.SoundFX.jump();
    } else if (jumpTapQueued && hero.jumpsUsed === 1 && hero.coyoteTimer <= 0) {
      // SUPER PULO (2º clique em PULAR no ar: impulso extra -> altura total ~1,7x!)
      hero.vy = isPortraitMode ? -655 : -605;
      hero.jumpsUsed = 2;
      hero.superJumping = true;
      hero.duckTimer = 0;
      duckHeld = false;
      jumpBufferTimer = 0;
      jumpTapQueued = false;
      spawnVfx('dust', hero.x + HERO_W / 2, hero.y + HERO_H - 4, 72, 0.42);
      spawnVfx('sparkle', hero.x + HERO_W / 2, hero.y + HERO_H - 12, 64, 0.38);
      window.SoundFX.superJump();
      vibrate(16);
    }
    jumpTapQueued = false;

    const gravity = jumpHeld && hero.vy < 0 ? 1280 : 1960;
    hero.vy += gravity * dt;
    hero.y += hero.vy * dt;
    hero.onPlatform = false;

    const newFeetY = hero.y + HERO_H;
    if (hero.vy >= 0 && !duckHeld) {
      for (const pf of activePlatforms) {
        const horizMatch = hero.x + HERO_W * 0.75 > pf.x && hero.x + HERO_W * 0.25 < pf.x + pf.w;
        if (horizMatch && prevFeetY <= pf.y + 16 && newFeetY >= pf.y - 2) {
          hero.y = pf.y - HERO_H;
          hero.vy = 0;
          hero.onPlatform = true;
          hero.jumpsUsed = 0;
          hero.superJumping = false;
          if (wasAirborne) {
            hero.landTimer = 0.11;
            spawnVfx('dust', hero.x + HERO_W / 2, pf.y - 6, 52, 0.32);
          }
          break;
        }
      }
    }

    if (hero.y >= GROUND_Y - HERO_H) {
      hero.y = GROUND_Y - HERO_H;
      hero.vy = 0;
      hero.jumpsUsed = 0;
      hero.superJumping = false;
      if (wasAirborne) {
        hero.landTimer = 0.11;
        spawnVfx('dust', hero.x + HERO_W / 2, GROUND_Y - 12, 58, 0.34);
      }
    }

    // Colisão por baixo nos Blocos Surpresa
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
          spawnVfx('sparkle', blk.x + blk.size / 2, blk.y, 76, 0.45);

          if (blk.reward === 'bonus') {
            const maxP = window.GAME_CONFIG.maxPhaseScore || 1100;
            const pts = Math.min(60, Math.max(0, maxP - state.phaseScore));
            state.score += pts;
            state.phaseScore += pts;
            addPopup(blk.x + blk.size / 2, blk.y - 18, `+${pts} SURPRESA!`, '#FACC15', '#273E24');
          } else {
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

    // Spawns
    if (state.mode === 'tutorial') {
      if (state.tutorialStep === 0 && state.elapsed >= 0.8) {
        state.tutorialStep = 1;
        for (let i = 0; i < 3; i++) {
          state.entities.push({
            kind: i === 2 ? 'organic' : 'collectible',
            type: i === 2 ? 'banana' : COLLECTIBLE_TYPES[i],
            x: W + 40 + i * (ITEM_SIZE + 14),
            y: GROUND_Y - HERO_H - 36 - Math.sin((i / 2) * Math.PI) * 35,
            size: ITEM_SIZE,
            vx: -state.speed,
            vy: 0,
          });
        }
      } else if (state.tutorialStep === 1 && state.elapsed >= 4.2) {
        state.tutorialStep = 2;
        state.bannerTitle = 'AGORA ABAIXE! 👇';
        state.bannerSub = 'Segure ABAIXAR ou deslize sob o rejeito vermelho!';
        state.bannerTimer = 2.5;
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
      if (state.specialTimer <= 0 && state.elapsed > 15 && state.elapsed < state.duration - 4.0) {
        spawnPowerup();
        state.specialTimer = 11.5 + Math.random() * 4.5;
      }
    } else if (state.mode === 'boss') {
      if (state.boss.hitFlash > 0) state.boss.hitFlash -= dt;
      if (state.boss.stateTimer > 0) {
        state.boss.stateTimer -= dt;
        if (state.boss.stateTimer <= 0) {
          state.boss.animState = state.boss.telegraphTimer > 0 ? 'windup' : 'idle';
        }
      }
      state.boss.timeSinceCapturable += dt;
      state.boss.timeSinceRecyclable += dt;

      if (state.boss.act === 3) {
        state.boss.weakSpotTimer -= dt;
        if (state.boss.weakSpotTimer <= 0) {
          state.boss.weakSpotOpen = !state.boss.weakSpotOpen;
          state.boss.weakSpotTimer = state.boss.weakSpotOpen ? 1.5 : 1.0;
        }
      }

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

      // Impacto dos arremessos no Chefão (14 meios-pontos / 7 segmentos):
      // Reciclável: normal = 2 (+50), crítico = 3 (+100)
      // Orgânico:   normal = 1 (+25), crítico = 2 (+50)
      for (let i = state.thrownBins.length - 1; i >= 0; i--) {
        const b = state.thrownBins[i];
        b.t += dt / b.duration;
        b.angle += dt * 13;
        if (b.t >= 1) {
          const isOrganic = b.itemKind === 'organic';
          const dmgHalf = isOrganic ? (b.isCrit ? 2 : 1) : (b.isCrit ? 3 : 2);
          const pts = isOrganic ? (b.isCrit ? 50 : 25) : (b.isCrit ? 100 : 50);

          state.boss.hpHalfPoints = Math.max(0, state.boss.hpHalfPoints - dmgHalf);
          state.boss.hitsLanded += 1;
          state.boss.hitFlash = 0.48;
          state.boss.animState = 'hurt';
          state.boss.stateTimer = 0.48;
          state.score += pts;

          spawnVfx('explosion', b.targetX, b.targetY, b.isCrit ? 128 : 96, 0.46);
          if (b.isCrit) {
            state.boss.critsLanded += 1;
            state.shakeTimer = 0.32;
            spawnVfx('sparkle', b.targetX, b.targetY, 120, 0.5);
            addPopup(
              b.targetX - 10,
              b.targetY - 24,
              isOrganic ? `🌱 CRÍTICO ORGÂNICO! +${pts}` : `💥 CRÍTICO ♻️! +${pts}`,
              isOrganic ? '#86EFAC' : '#FACC15',
              '#1B198C'
            );
            window.SoundFX.criticalHit();
            vibrate([30, 20, 45]);
          } else {
            state.shakeTimer = 0.2;
            addPopup(
              b.targetX - 10,
              b.targetY - 24,
              isOrganic ? `🍌 +${pts} (♻️ dá 2× dano!)` : `♻️ ACERTO! +${pts}`,
              isOrganic ? '#86EFAC' : '#FFFDE8',
              isOrganic ? '#14532D' : '#FA551D'
            );
            window.SoundFX.bossHit();
            vibrate(28);
          }

          state.thrownBins.splice(i, 1);

          if (state.boss.hpHalfPoints <= 0) {
            state.slowMoTimer = 0.4;
            state.boss.animState = 'defeated';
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
          } else if (state.boss.hpHalfPoints <= 10 && state.boss.act < 2) {
            triggerBossActTransition(2);
          } else if (state.boss.hpHalfPoints <= 4 && state.boss.act < 3) {
            triggerBossActTransition(3);
          }
        }
      }
    }

    // Hitboxes justas: 64% da largura, 80% da altura (agachado ~42% da altura -> folga garantida sob rejeitos aéreos!)
    const isDucking = state.mode !== 'boss' && (duckHeld || hero.duckTimer > 0) && hero.y >= GROUND_Y - HERO_H - 12 && !hero.onPlatform;
    const hbW = Math.round(HERO_W * 0.62);
    const hbX = hero.x + Math.round((HERO_W - hbW) / 2);
    const hbH = isDucking ? Math.round(HERO_H * 0.42) : Math.round(HERO_H * 0.80);
    const hbY = isDucking ? GROUND_Y - hbH - 2 : hero.y + Math.round(HERO_H * 0.14);

    const maxPhaseScore = window.GAME_CONFIG.maxPhaseScore || 1100;

    for (let i = state.entities.length - 1; i >= 0; i--) {
      const ent = state.entities[i];

      if (state.magnetTimer > 0 && (ent.kind === 'collectible' || ent.kind === 'organic')) {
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

      const pad = ent.kind === 'obstacle' ? 12 : -4;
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
            spawnVfx('sparkle', ent.x + ent.size / 2, ent.y + ent.size / 2, 110, 0.55);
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
          spawnVfx('sparkle', ent.x + ent.size / 2, ent.y + ent.size / 2, 74, 0.42);
          vibrate(24);
          state.entities.splice(i, 1);
        } else if (ent.kind === 'organic') {
          // FRAÇÃO ORGÂNICO: NUNCA MACHUCA! +10 pts (ou +20 com Compostagem Ativa) + carrega compostagem!
          if (state.mode === 'tutorial') {
            addPopup(ent.x + 14, ent.y, '+10 🍌 ORGÂNICO!', '#86EFAC', '#14532D');
            window.SoundFX.organicCollect();
            state.entities.splice(i, 1);
            continue;
          }

          if (state.mode === 'boss') {
            state.score += 5;
            state.organicsCollected += 1;
            state.itemsCollected += 1;
            addCompostCharge();
            if (!state.boss.heldItem) {
              state.boss.heldItem = ent.type;
              state.boss.heldKind = 'organic';
              addPopup(ent.x + 16, ent.y, '🍌 CAPTUROU! +5 🌱', '#86EFAC', '#14532D');
            } else {
              addPopup(ent.x + 16, ent.y, '+5 🍌 (+1 🌱)', '#86EFAC', '#14532D');
            }
            spawnVfx('sparkle', ent.x + ent.size / 2, ent.y + ent.size / 2, 62, 0.35);
            window.SoundFX.organicCollect();
            vibrate(12);
            state.entities.splice(i, 1);
            continue;
          }

          const mult = getComboMultiplier(state.streak);
          const baseOrg = state.compostTimer > 0 ? 20 : 10;
          const pts = Math.min(baseOrg * mult, Math.max(0, maxPhaseScore - state.phaseScore));
          if (pts > 0) {
            state.score += pts;
            state.phaseScore += pts;
          }
          state.organicsCollected += 1;
          state.itemsCollected += 1;
          state.phaseItems.organico = (state.phaseItems.organico || 0) + 1;
          addCompostCharge();
          spawnBurst(ent.x + ent.size / 2, ent.y + ent.size / 2, '#22C55E', 8);
          addPopup(
            ent.x + 16,
            ent.y,
            pts > 0 ? `+${pts} 🍌${state.compostTimer > 0 ? ' 🌱' : ''}` : 'TETO!',
            '#86EFAC',
            '#14532D'
          );
          window.SoundFX.organicCollect();
          vibrate(10);
          state.entities.splice(i, 1);
        } else if (ent.kind === 'collectible') {
          // FRAÇÃO RECICLÁVEL: +20 pts (x combo 2x->4x)!
          if (state.mode === 'tutorial') {
            spawnVfx('sparkle', ent.x + ent.size / 2, ent.y + ent.size / 2, 64, 0.35);
            addPopup(ent.x + 14, ent.y, '+20 ♻️ RECICLÁVEL!', '#FACC15', '#273E24');
            window.SoundFX.collect(2);
            state.entities.splice(i, 1);
            continue;
          }

          if (state.mode === 'boss') {
            const isPerfectCap = hero.y < GROUND_Y - HERO_H - 42;
            const capPts = isPerfectCap ? 25 : 10;
            state.score += capPts;
            state.recyclablesCollected += 1;
            state.itemsCollected += 1;
            if (!state.boss.heldItem) {
              state.boss.heldItem = ent.type;
              state.boss.heldKind = 'collectible';
              addPopup(
                ent.x + 16,
                ent.y,
                isPerfectCap ? '⭐ CAPTURA PERFEITA! +25' : '♻️ CAPTUROU! LANCE!',
                isPerfectCap ? '#FACC15' : '#C8CE4A',
                '#273E24'
              );
              window.SoundFX.collect(isPerfectCap ? 6 : 4);
            } else {
              addPopup(ent.x + 16, ent.y, `+${capPts} ♻️`, '#C8CE4A', '#273E24');
              window.SoundFX.collect(2);
            }
            spawnVfx('sparkle', ent.x + ent.size / 2, ent.y + ent.size / 2, 72, 0.38);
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

          const basePts = 20 * mult;
          const pts = Math.min(basePts, Math.max(0, maxPhaseScore - state.phaseScore));
          if (pts > 0) {
            state.score += pts;
            state.phaseScore += pts;
          }
          state.recyclablesCollected += 1;
          state.itemsCollected += 1;
          if (state.phaseItems && ent.type in state.phaseItems) {
            state.phaseItems[ent.type] += 1;
          }
          spawnVfx('sparkle', ent.x + ent.size / 2, ent.y + ent.size / 2, 62, 0.34);
          addPopup(
            ent.x + 16,
            ent.y,
            pts > 0 ? (mult >= 2 ? `+${pts} ♻️ (${mult}X)` : `+${pts} ♻️`) : 'TETO!',
            mult >= 2 ? '#FACC15' : '#C8CE4A',
            '#273E24'
          );
          window.SoundFX.collect(state.streak);
          vibrate(14);
          state.entities.splice(i, 1);
        } else if (state.starTimer > 0) {
          spawnVfx('explosion', ent.x + ent.size / 2, ent.y + ent.size / 2, 74, 0.38);
          addPopup(ent.x + 16, ent.y, '⭐ INVENCÍVEL!', '#FACC15', '#1B198C');
          window.SoundFX.bossHit();
          state.entities.splice(i, 1);
        } else if (hero.invulnTimer <= 0) {
          if (state.mode === 'tutorial') {
            addPopup(hero.x + 28, hero.y - 12, 'ABAIXE A TEMPO!', '#FFFDE8', '#FA551D');
            state.entities.splice(i, 1);
            continue;
          }

          // Bolha verde de Compostagem Ativa absorve 1 rejeito sem perder coração!
          if (state.compostShield && state.compostTimer > 0) {
            state.compostShield = false;
            hero.invulnTimer = 1.0;
            spawnVfx('sparkle', hero.x + HERO_W / 2, hero.y + HERO_H / 2, 92, 0.45);
            addPopup(hero.x + 28, hero.y - 12, '🌱 COMPOSTAGEM PROTEGEU!', '#86EFAC', '#14532D');
            window.SoundFX.bossHit();
            vibrate(22);
            state.entities.splice(i, 1);
            continue;
          }

          if (state.shieldActive) {
            state.shieldActive = false;
            hero.invulnTimer = 1.0;
            spawnBurst(hero.x + HERO_W / 2, hero.y + HERO_H / 2, '#38BDF8', 14);
            addPopup(hero.x + 28, hero.y - 12, '🛡️ PROTEGIDO!', '#FFFDE8', '#1B198C');
            window.SoundFX.bossHit();
            vibrate(25);
            state.entities.splice(i, 1);
            continue;
          }

          state.lives = Math.max(0, state.lives - 1);
          state.streak = 0;
          state.shakeTimer = 0.24;
          state.dizzyTimer = 1.05;
          hero.invulnTimer = 1.5;
          spawnVfx('explosion', hero.x + HERO_W / 2, hero.y + HERO_H / 2, 78, 0.36);
          addPopup(hero.x + 28, hero.y - 12, '⚠️ OPA! REJEITO!', '#FFFDE8', '#B91C1C');
          window.SoundFX.hurt();
          vibrate(45);
          state.entities.splice(i, 1);

          if (state.lives <= 0 && state.mode === 'phase') {
            if (state.checkpointReached && state.checkpointData) {
              const cp = state.checkpointData;
              state.score = cp.score;
              state.recyclablesCollected = cp.recyclablesCollected;
              state.organicsCollected = cp.organicsCollected;
              state.itemsCollected = cp.recyclablesCollected + cp.organicsCollected;
              state.phaseScore = cp.phaseScore;
              state.phaseItems = { ...cp.phaseItems };
              state.elapsed = cp.elapsed;
              state.subZone = cp.subZone;
              state.bannerTitle = '🚩 RETOMANDO DO CHECKPOINT!';
              state.bannerSub = 'Pontos pós-checkpoint zerados — vamos lá!';
            } else {
              state.score = state.scoreAtPhaseStart;
              state.recyclablesCollected = state.recyclablesAtPhaseStart;
              state.organicsCollected = state.organicsAtPhaseStart;
              state.itemsCollected = state.recyclablesCollected + state.organicsCollected;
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
            if (!state.boss.lostTimeBonus) {
              state.boss.lostTimeBonus = true;
              addPopup(hero.x + 40, hero.y - 26, 'SEM BÔNUS DE TEMPO — CONTINUE!', '#FFFDE8', '#FA551D');
            }
          }
        }
      }
    }

    updateParticlesAndPopups(dt);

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
      resetHeroPosition();
      duckHeld = false;
      state.bannerTitle = '🎉 FASE SUPERADA!';
      state.bannerSub = `${'⭐'.repeat(state.phaseStars[state.phaseIndex])} ${window.GAME_CONFIG.phases[state.phaseIndex].name}`;
      state.bannerTimer = 1.65;
      spawnVfx('confetti', W / 2, 170, 160, 0.9);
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

  function updateParticlesAndPopups(dt) {
    for (let i = state.particles.length - 1; i >= 0; i--) {
      const p = state.particles[i];
      p.life -= dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 420 * dt;
      if (p.life <= 0) state.particles.splice(i, 1);
    }
    for (let i = state.vfx.length - 1; i >= 0; i--) {
      state.vfx[i].life -= dt;
      if (state.vfx[i].life <= 0) state.vfx.splice(i, 1);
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
    const segmentsRemoved = Math.floor((state.boss.maxHalfPoints - state.boss.hpHalfPoints) / 2);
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

    if (state.checkpointFlag) {
      window.Sprites.drawCheckpoint(ctx, state.checkpointFlag, GROUND_Y, state.animTime);
    }

    const plats = state.mode === 'boss'
      ? (state.boss.arenaPlatform ? [state.boss.arenaPlatform] : [])
      : state.platforms;
    for (const pf of plats) {
      window.Sprites.drawPlatform(ctx, pf, state.animTime);
    }

    for (const blk of state.surpriseBlocks) {
      window.Sprites.drawSurpriseBlock(ctx, blk, state.animTime);
    }

    if (state.mode === 'boss' || state.mode === 'boss_capture') {
      const capProg = state.mode === 'boss_capture' ? Math.min(1, state.captureTimer / 1.1) : 0;
      window.Sprites.drawBoss(ctx, state.boss.x, state.boss.y, state.boss.w, state.boss.h, state.animTime, state.boss.hitFlash, {
        hpHalfPoints: state.boss.hpHalfPoints,
        maxHalfPoints: state.boss.maxHalfPoints,
        segments: state.boss.segments,
        act: state.boss.act,
        animState: state.boss.animState,
        weakSpotOpen: state.boss.weakSpotOpen,
        captureProgress: capProg,
      });
    }

    // Entidades das 3 frações + sombras de contato no chão!
    for (const ent of state.entities) {
      if (ent.kind === 'organic') {
        if (ent.bossProj) {
          drawGroundShadow(ctx, ent.x + ent.size / 2, GROUND_Y - 3, ent.size * 0.44, 'rgba(34, 197, 94, 0.42)');
        }
        window.Sprites.drawOrganic(ctx, ent.type, ent.x, ent.y, ent.size, state.animTime);
      } else if (ent.kind === 'collectible' || ent.kind === 'special') {
        if (ent.bossProj) {
          drawGroundShadow(ctx, ent.x + ent.size / 2, GROUND_Y - 3, ent.size * 0.44, 'rgba(200, 206, 74, 0.44)');
        }
        window.Sprites.drawCollectible(ctx, ent.type, ent.x, ent.y, ent.size, state.animTime);
      } else {
        drawGroundShadow(ctx, ent.x + ent.size / 2, GROUND_Y - 2, ent.size * 0.46, 'rgba(220, 38, 38, 0.36)');
        if (ent.aerial) {
          ctx.save();
          ctx.fillStyle = '#DC2626';
          ctx.font = '900 14px sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText('▼', ent.x + ent.size / 2, ent.y + ent.size + 14);
          ctx.restore();
        }
        window.Sprites.drawObstacle(ctx, ent.type, ent.x, ent.y, ent.size, state.animTime);
      }
    }

    // Telegrafia + linha de trajetória no Chefão
    if (state.mode === 'boss' && state.boss.telegraphTimer > 0 && state.boss.pendingThrow) {
      const pt = state.boss.pendingThrow;
      const blink = Math.floor(state.animTime * 16) % 2 === 0;
      const tx = state.boss.x - 16;
      const ty = pt.targetY + ITEM_SIZE / 2;

      ctx.save();
      const lineCol = pt.kind === 'collectible'
        ? 'rgba(250, 204, 21, 0.7)'
        : pt.kind === 'organic'
        ? 'rgba(34, 197, 94, 0.7)'
        : 'rgba(220, 38, 38, 0.7)';
      ctx.strokeStyle = lineCol;
      ctx.lineWidth = 3;
      ctx.setLineDash([10, 8]);
      ctx.beginPath();
      ctx.moveTo(tx, ty);
      ctx.lineTo(HERO_X + HERO_W / 2, ty);
      ctx.stroke();
      ctx.setLineDash([]);

      // Alvo de chegada na faixa do herói!
      ctx.fillStyle = lineCol;
      ctx.beginPath();
      ctx.arc(HERO_X + HERO_W / 2, ty, 7, 0, Math.PI * 2);
      ctx.fill();

      const bgCol = pt.kind === 'collectible'
        ? (blink ? '#CA8A04' : '#273E24')
        : pt.kind === 'organic'
        ? (blink ? '#16A34A' : '#14532D')
        : (blink ? '#DC2626' : '#FA551D');
      ctx.fillStyle = bgCol;
      ctx.strokeStyle = '#FFFDE8';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.roundRect(tx - 68, ty - 18, 136, 36, 999);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#FFFDE8';
      ctx.font = '800 12px "Plus Jakarta Sans", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const txt = pt.kind === 'collectible'
        ? (pt.high ? '♻️ PULE E PEGUE!' : '♻️ RECICLÁVEL 2×!')
        : pt.kind === 'organic'
        ? '🍌 ORGÂNICO 🌱'
        : '⚠️ PULE!';
      ctx.fillText(txt, tx, ty);
      ctx.restore();
    }

    // Itens devolvidos em arco contra o Chefão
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
      if (b.itemKind === 'organic') {
        window.Sprites.drawOrganic(ctx, b.itemType || 'banana', -28, -28, 56, state.animTime);
      } else {
        window.Sprites.drawCollectible(ctx, b.itemType || 'latinha', -28, -28, 56, state.animTime);
      }
      ctx.restore();
    }

    // Aviso antecipado de rejeito aéreo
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

    // Mascote Beija-flor guia!
    window.Sprites.drawBeijaFlor(ctx, state.bird, state.animTime);

    // Herói com ciclo fluido, super pulo, queda, pouso e bolha verde de compostagem!
    const celebrating = state.mode === 'celebrate' || state.mode === 'boss_capture';
    const isJumping = !celebrating && !state.hero.onPlatform && state.hero.y < GROUND_Y - HERO_H - 2;
    const isDucking = !celebrating && state.mode !== 'boss' && (duckHeld || state.hero.duckTimer > 0) && !isJumping && !state.hero.onPlatform;
    window.Sprites.drawHero(ctx, state.heroId, state.hero.x, state.hero.y, HERO_W, HERO_H, GROUND_Y, {
      animTime: state.animTime,
      runPhase: state.hero.runPhase,
      vy: state.hero.vy,
      isJumping,
      isSuperJumping: state.hero.superJumping,
      isDucking,
      landTimer: state.hero.landTimer,
      celebrating,
      hurtBlink: state.hero.invulnTimer > 0,
      comboMult: getComboMultiplier(state.streak),
      shieldActive: state.shieldActive,
      compostActive: state.compostTimer > 0,
      magnetActive: state.magnetTimer > 0,
      starActive: state.starTimer > 0,
      dizzyTimer: state.dizzyTimer,
      throwAnimTimer: state.hero.throwAnimTimer,
      heldItem: state.mode === 'boss' ? state.boss.heldItem : null,
      heldKind: state.mode === 'boss' ? state.boss.heldKind : 'collectible',
    });

    if (state.mode === 'boss' && state.boss.heldItem) {
      ctx.save();
      const bx = state.hero.x + HERO_W / 2;
      const by = state.hero.y - 18 + Math.sin(state.animTime * 10) * 3;
      ctx.fillStyle = '#273E24';
      ctx.strokeStyle = state.boss.heldKind === 'organic' ? '#22C55E' : '#C8CE4A';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.roundRect(bx - 56, by - 14, 112, 26, 999);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = state.boss.heldKind === 'organic' ? '#86EFAC' : '#C8CE4A';
      ctx.font = '800 12px "Plus Jakarta Sans", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(state.boss.heldKind === 'organic' ? '🍌 LANCE!' : '♻️ LANCE 2×!', bx, by - 1);
      ctx.restore();
    }

    // VFX oficiais (poeira, brilho, explosão, confete) + partículas
    for (const fx of state.vfx) {
      window.Sprites.drawVfxSprite(ctx, fx);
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
      ctx.font = '400 19px "Anton", Impact, sans-serif';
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
      ctx.font = `400 ${isPortraitMode ? 23 : 31}px "Anton", Impact, sans-serif`;
      ctx.textAlign = 'center';
      ctx.fillText(state.bannerTitle, W / 2, by + 40);

      ctx.fillStyle = '#C8CE4A';
      ctx.font = `700 ${isPortraitMode ? 12.5 : 15}px "Plus Jakarta Sans", sans-serif`;
      ctx.fillText(state.bannerSub, W / 2, by + 72);
      ctx.restore();
    }

    ctx.restore();
  }

  function drawGroundShadow(ctx, cx, cy, rx, color) {
    ctx.save();
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx, 5.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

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
    const hbH = isDucking ? Math.round(HERO_H * 0.42) : Math.round(HERO_H * 0.80);
    const hbY = isDucking ? GROUND_Y - hbH - 2 : state.hero.y + Math.round(HERO_H * 0.14);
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
      recyclables: state.recyclablesCollected,
      organics: state.organicsCollected,
      compostCharge: state.compostCharge,
      compostTimer: Number(state.compostTimer.toFixed(2)),
      compostShield: state.compostShield,
      goldenCansFound: state.goldenCansFound,
      checkpointReached: state.checkpointReached,
      heroY: Math.round(state.hero.y),
      jumpsUsed: state.hero.jumpsUsed,
      superJumping: state.hero.superJumping,
      isDucking,
      groundY: GROUND_Y,
      heroH: HERO_H,
      clearanceAboveDuckHeadPx: Math.round((GROUND_Y - HERO_H * 0.58) - aerialBottom),
      clearanceAboveHitboxPx: Math.round(hbY - aerialBottom),
      bossHpHalfPoints: state.boss.hpHalfPoints,
      bossMaxHalfPoints: state.boss.maxHalfPoints,
      bossAct: state.boss.act,
      bossAnimState: state.boss.animState,
      bossCrits: state.boss.critsLanded,
      bossWeakSpotOpen: state.boss.weakSpotOpen,
      bossHasPlatform: Boolean(state.boss.arenaPlatform),
      bossHeldItem: state.boss.heldItem,
      bossHeldKind: state.boss.heldKind,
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
