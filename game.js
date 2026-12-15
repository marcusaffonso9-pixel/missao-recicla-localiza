/**
 * Motor 2D — Missão Recicla: Localiza Urbanismo (Rodada 8)
 * - Fases maiores (60/65/70s) com trechos temáticos, curva de velocidade/dificuldade explícita e respiros
 * - Checkpoint na metade de cada fase (bandeira lima segura) + rollback justo só do trecho pós-checkpoint (anti-farm)
 * - 3 Frações: Reciclável (+20), Orgânico (+10 + Compostagem 3/3 -> 8s bolha verde + 2x), Rejeito (machuca)
 * - Super Pulo (2x PULAR no ar ~1,65x) + ensino progressivo jogando na Fase 1
 * - Mascote Beija-flor guia MAIOR e à frente do herói, orientando cada movimento + 1 salvamento fatal por fase/chefão
 * - Super Chefão Cabo de Guerra (85s / 10 segmentos = 20 meios-pontos): cresce +8% ao acertar, encolhe ao levar dano (0,55x–1,30x),
 *   Medidor de Força do Herói (0–3 com Super Lançamento no Nível 3), timing crítico visual e tampa do contêiner fechando claramente
 * - Fim de fase manual (Jogar novamente valendo só a melhor passagem sem farm, ou Avançar) + tempo ativo real no ranking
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
  let ITEM_SIZE = 50;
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

  function clearInputs() {
    jumpHeld = false;
    duckHeld = false;
    jumpBufferTimer = 0;
    jumpTapQueued = false;
    touchStartY = null;
    touchSwipedDown = false;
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
        state.boss.x = W - state.boss.w - 14;
        state.boss.y = GROUND_Y - state.boss.h;
      }
    });
    bindControls();
  }

  function bindControls() {
    window.addEventListener('keydown', (e) => {
      if (!state || state.paused || state.mode === 'idle' || state.mode === 'celebrate' || state.mode === 'boss_capture' || state.mode === 'boss_timeout') return;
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
      if (!state || state.paused || state.mode === 'idle' || state.mode === 'celebrate' || state.mode === 'boss_capture' || state.mode === 'boss_timeout') return;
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
      if (!state || state.paused || state.mode === 'idle' || state.mode === 'celebrate' || state.mode === 'boss_capture' || state.mode === 'boss_timeout') return;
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
    if (!state || state.paused || state.mode === 'celebrate' || state.mode === 'boss' || state.mode === 'boss_capture' || state.mode === 'boss_timeout') return;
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

  function isHeroCriticalReady() {
    if (!state || state.mode !== 'boss' || !state.boss.heldItem) return false;
    const atJumpApex = state.hero.y < GROUND_Y - HERO_H - 44;
    const onArenaPlat = Boolean(state.hero.onPlatform);
    const hittingWeakSpot = state.boss.act === 3 && state.boss.weakSpotOpen;
    return atJumpApex || onArenaPlat || hittingWeakSpot;
  }

  function addHeroForceSteps(steps) {
    if (!state || state.mode !== 'boss') return;
    const prevLevel = state.boss.heroForceLevel;
    state.boss.heroForceSteps = Math.min(9, state.boss.heroForceSteps + steps);
    const newLevel = Math.min(3, Math.floor(state.boss.heroForceSteps / 3));
    state.boss.heroForceLevel = newLevel;
    if (newLevel > prevLevel) {
      window.SoundFX.powerUpTier(newLevel);
      spawnVfx('sparkle', state.hero.x + HERO_W / 2, state.hero.y + HERO_H / 2, 92, 0.45);
      if (newLevel === 3) {
        addPopup(state.hero.x + 48, state.hero.y - 26, '⚡ FORÇA TOTAL! PRÓXIMO = SUPER!', '#FACC15', '#1B198C');
      } else {
        addPopup(state.hero.x + 40, state.hero.y - 22, `⚡ FORÇA NÍVEL ${newLevel}!`, '#C8CE4A', '#273E24');
      }
    }
  }

  function dropHeroForceLevel() {
    if (!state || state.mode !== 'boss') return;
    const newLevel = Math.max(0, state.boss.heroForceLevel - 1);
    state.boss.heroForceLevel = newLevel;
    state.boss.heroForceSteps = newLevel * 3;
  }

  function recomputeBossTargetScale() {
    if (!state || !state.boss) return;
    const b = state.boss;
    const hpRatio = Math.max(0, b.hpHalfPoints / b.maxHalfPoints);
    // HP cheio = 1.15x -> HP zerando = 0.55x (pequeno para caber no contêiner!)
    const baseByHp = 0.55 + hpRatio * 0.60;
    const actFloor = b.act === 1 ? 0.90 : b.act === 2 ? 0.72 : 0.55;
    b.targetScale = Math.max(actFloor, Math.min(1.30, baseByHp + b.momentumBoost));
  }

  // Chefão: LANÇAR de volta o item capturado (com Super Lançamento no Nível 3 + Crítico por timing!)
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

    const atJumpApex = state.hero.y < GROUND_Y - HERO_H - 44;
    const onArenaPlat = Boolean(state.hero.onPlatform);
    const hittingWeakSpot = state.boss.act === 3 && state.boss.weakSpotOpen;
    const isCrit = atJumpApex || onArenaPlat || hittingWeakSpot;

    // Nível 3 ("FORÇA TOTAL") dispara SUPER LANÇAMENTO com dano dobrado e consome o nível 3!
    const isSuper = state.boss.heroForceLevel >= 3;
    if (isSuper) {
      state.boss.heroForceLevel = 0;
      state.boss.heroForceSteps = 0;
      state.boss.superThrowsLanded += 1;
    }

    const throwDuration = isSuper ? 0.34 : state.boss.heroForceLevel >= 2 ? 0.38 : 0.46;
    const startX = state.hero.x + HERO_W * 0.72;
    const startY = state.hero.y + HERO_H * 0.35;
    const targetX = state.boss.x + state.boss.w * 0.48;
    const targetY = hittingWeakSpot
      ? state.boss.y + state.boss.h * 0.16
      : state.boss.y + state.boss.h * 0.44;

    state.thrownBins.push({
      t: 0,
      duration: throwDuration,
      startX,
      startY,
      targetX,
      targetY,
      arcH: isPortraitMode ? 166 : 146,
      itemType,
      itemKind,
      isCrit,
      isSuper,
      angle: 0,
    });

    if (isSuper) {
      window.SoundFX.superThrow();
      vibrate([25, 15, 35]);
    } else {
      window.SoundFX.throwBin();
      vibrate(20);
    }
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
    if (state.vfx.length > 26) state.vfx.shift();
    state.vfx.push({ type, x, y, size, life: maxLife, maxLife, rot });
  }

  function scheduleLoop() {
    if (rafId) cancelAnimationFrame(rafId);
    rafId = requestAnimationFrame(loop);
  }

  // Recalcula placar total da partida a partir dos MELHORES registros de cada fase (replay SEM farm!)
  function computeConsolidatedScoreUpTo(excludePhaseIdx = -1) {
    let total = 0;
    let rec = 0;
    let org = 0;
    let activeSec = 0;
    let stars = 0;
    let golden = 0;
    for (let i = 0; i < state.phaseRecords.length; i++) {
      const r = state.phaseRecords[i];
      if (!r) continue;
      total += r.quizBonus || 0;
      if (i !== excludePhaseIdx) {
        total += r.bestScore || 0;
        rec += r.bestRecyclables || 0;
        org += r.bestOrganics || 0;
        activeSec += r.bestActiveTime || 0;
        stars += r.bestStars || 0;
      }
      if (r.goldenFound) golden += 1;
    }
    return { total, rec, org, activeSec, stars, golden };
  }

  function startSession(heroId, options = {}) {
    computeLayout();
    clearInputs();
    const resolvedHero = heroId === 'maria_latinha' ? 'maria_latinha' : 'ze_coleta';
    const bossW = isPortraitMode ? 148 : 176;
    const bossH = isPortraitMode ? 174 : 196;

    state = {
      mode: 'phase',
      paused: false,
      heroId: resolvedHero,
      phaseIndex: 0,
      phaseRecords: [null, null, null], // Guarda a MELHOR passagem de cada fase (replay sem farm!)
      score: 0,
      scoreAtPhaseStart: 0,
      recyclablesAtPhaseStart: 0,
      organicsAtPhaseStart: 0,
      phaseScore: 0,
      phaseRecyclables: 0,
      phaseOrganics: 0,
      phaseActiveTime: 0,
      phaseItems: emptyPhaseItems(),
      phaseStars: [0, 0, 0],
      goldenCansFound: 0,
      goldenCanFoundThisPhase: false,
      heartsRemainingTotal: 0,
      bossActiveTime: 0,
      bossScoreGained: 0,
      bossRecyclablesGained: 0,
      bossOrganicsGained: 0,
      streak: 0,
      idleTime: 0,
      activeActionTimer: 0,
      itemsCollected: 0,
      recyclablesCollected: 0,
      organicsCollected: 0,
      compostCharge: 0,
      compostTimer: 0,
      compostShield: false,
      compostEverActivated: false,
      birdSaveAvailable: true,
      quizCorrect: 0,
      quizTotal: 0,
      bossDefeated: false,
      bossPartialBonus: 0,
      bossWarmed: false,
      animTime: 0,
      scrollX: 0,
      elapsed: 0,
      duration: 60,
      baseSpeed: 235,
      speed: 235,
      currentSpeedMult: 1.0,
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
      spawnTimer: 1.0,
      hazardCooldown: 2.0,
      specialTimer: 12.0,
      breatherTimer: 0,
      burstElapsed: 0,
      phase1TeachStep: 0,
      teachSuccess: { superJump: 0, duck: 0, bossCrit: 0, bossNormalTipShown: false },
      block1Spawned: false,
      block2Spawned: false,
      secretCanSpawned: false,
      platformSpawnTimer: 6.5,
      bannerTimer: 2.0,
      celebrateTimer: 0,
      captureTimer: 0,
      timeoutTauntTimer: 0,
      slowMoTimer: 0,
      lidSlammed: false,
      shakeTimer: 0,
      magnetTimer: 0,
      starTimer: 0,
      shieldActive: false,
      dizzyTimer: 0,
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
        x: HERO_X + HERO_W + 42,
        y: GROUND_Y - HERO_H - 34,
        facingLeft: false,
        cheering: false,
        cheerTimer: 0,
        savingTimer: 0,
        callout: '',
        calloutTimer: 0,
        size: isPortraitMode ? 62 : 68,
      },
      boss: {
        x: W - bossW - 14,
        y: GROUND_Y - bossH,
        w: bossW,
        h: bossH,
        segments: 10,
        maxHalfPoints: 20,
        hpHalfPoints: 20,
        act: 1,
        scale: 1.15,
        targetScale: 1.15,
        momentumBoost: 0,
        heroForceSteps: 0,
        heroForceLevel: 0,
        superThrowsLanded: 0,
        animState: 'idle',
        stateTimer: 0,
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
      },
    };

    loadPhase(options.startPhaseIndex || 0, false);
    lastTs = performance.now();
    scheduleLoop();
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
    state.bird.x = HERO_X + HERO_W + 42;
    state.bird.y = GROUND_Y - HERO_H - 34;
    state.bird.facingLeft = false;
  }

  function loadPhase(index, isReplay = false) {
    clearTransientEffects();
    clearInputs();
    const cfg = window.GAME_CONFIG.phases[index];
    const baseConsolidated = computeConsolidatedScoreUpTo(index);
    const existingRec = state.phaseRecords[index];

    state.mode = 'phase';
    state.phaseIndex = index;
    state.scoreAtPhaseStart = baseConsolidated.total;
    state.recyclablesAtPhaseStart = baseConsolidated.rec;
    state.organicsAtPhaseStart = baseConsolidated.org;
    state.score = baseConsolidated.total;
    state.recyclablesCollected = baseConsolidated.rec;
    state.organicsCollected = baseConsolidated.org;
    state.itemsCollected = baseConsolidated.rec + baseConsolidated.org;

    state.phaseScore = 0;
    state.phaseRecyclables = 0;
    state.phaseOrganics = 0;
    state.phaseActiveTime = 0;
    state.phaseItems = emptyPhaseItems();
    state.goldenCanFoundThisPhase = Boolean(existingRec && existingRec.goldenFound);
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
    state.birdSaveAvailable = true; // Renova 1 salvamento do Beija-flor por fase!

    state.elapsed = 0;
    state.duration = cfg.durationSec;
    const rawBase = isPortraitMode ? Math.round(cfg.speed * 0.84) : cfg.speed;
    state.baseSpeed = rawBase;
    state.currentSpeedMult = cfg.speedMultStart || 1.0;
    state.speed = Math.round(rawBase * state.currentSpeedMult);
    state.subZone = 0;
    state.lives = 3;
    state.spawnTimer = 1.05;
    state.hazardCooldown = index === 0 ? 3.2 : 2.2;
    state.platformSpawnTimer = index === 0 ? 18.0 : 6.5;
    state.specialTimer = 13.0 + Math.random() * 4;
    state.breatherTimer = 0;
    state.burstElapsed = 0;

    resetHeroPosition();
    state.hero.invulnTimer = 1.25;
    state.bannerTitle = isReplay ? `🔄 ${cfg.name.toUpperCase()}` : cfg.name.toUpperCase();
    state.bannerSub = cfg.subZones ? cfg.subZones[0] : cfg.location;
    state.bannerTimer = 2.0;
    state.paused = false;
    if (isReplay) window.SoundFX.phaseReplay();
    notifyHud();
  }

  function replayCurrentPhase() {
    if (!state) return;
    loadPhase(state.phaseIndex, true);
    lastTs = performance.now();
    if (!rafId) scheduleLoop();
  }

  function advanceAfterPhaseResult() {
    if (!state) return;
    clearTransientEffects();
    if (state.phaseIndex + 1 < window.GAME_CONFIG.phases.length) {
      loadPhase(state.phaseIndex + 1, false);
    } else {
      startBoss();
    }
    lastTs = performance.now();
    if (!rafId) scheduleLoop();
  }

  function startBoss() {
    clearTransientEffects();
    clearInputs();
    if (window.Sprites && window.Sprites.warmBossAssets) {
      window.Sprites.warmBossAssets();
    }
    const bCfg = window.GAME_CONFIG.boss;
    const bossW = isPortraitMode ? 148 : 176;
    const bossH = isPortraitMode ? 174 : 196;

    const consolidated = computeConsolidatedScoreUpTo(-1);
    state.score = consolidated.total;
    state.recyclablesCollected = consolidated.rec;
    state.organicsCollected = consolidated.org;
    state.itemsCollected = consolidated.rec + consolidated.org;

    state.mode = 'boss';
    state.elapsed = 0;
    state.bossActiveTime = 0;
    state.bossScoreGained = 0;
    state.bossRecyclablesGained = 0;
    state.bossOrganicsGained = 0;
    state.duration = bCfg.durationSec || 85;
    state.speed = 230;
    state.lives = 3;
    state.birdSaveAvailable = true; // 1 salvamento do Beija-flor na luta do Chefão!
    state.idleTime = 0;
    state.activeActionTimer = 0;
    state.magnetTimer = 0;
    state.starTimer = 0;
    state.shieldActive = false;
    state.dizzyTimer = 0;
    state.slowMoTimer = 0;
    resetHeroPosition();
    state.hero.invulnTimer = 1.0;

    state.boss = {
      x: W - bossW - 14,
      y: GROUND_Y - bossH,
      w: bossW,
      h: bossH,
      segments: bCfg.segments || 10,
      maxHalfPoints: bCfg.maxHalfPoints || 20,
      hpHalfPoints: bCfg.maxHalfPoints || 20,
      act: 1,
      scale: 1.15,
      targetScale: 1.15,
      momentumBoost: 0,
      heroForceSteps: 0,
      heroForceLevel: 0,
      superThrowsLanded: 0,
      animState: 'roar',
      stateTimer: 0.72,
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
    state.timeoutTauntTimer = 0;
    state.lidSlammed = false;
    state.bannerTitle = 'ATO 1 · CABO DE GUERRA!';
    state.bannerSub = '♻️ encolhe o dobro! Pule + LANCE no brilho = CRÍTICO!';
    state.bannerTimer = 2.6;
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
      (state.mode === 'phase' || state.mode === 'boss')
    );
  }

  function stop() {
    if (rafId) cancelAnimationFrame(rafId);
    rafId = null;
    clearInputs();
    if (state) state.mode = 'idle';
  }

  function applyQuizResult(isCorrect, isBossQuiz, speedBonus = 0) {
    if (!state) return;
    const idx = state.phaseIndex;
    const rec = state.phaseRecords[idx];
    if (rec && rec.quizDone) return; // Quiz nunca repete no replay!

    state.quizTotal += 1;
    let bonus = 0;
    if (isCorrect) {
      state.quizCorrect += 1;
      bonus = 50 + Math.max(0, Math.round(speedBonus));
      state.score += bonus;
    }
    if (rec) {
      rec.quizDone = true;
      rec.quizBonus = bonus;
      rec.quizCorrect = Boolean(isCorrect);
    }
    notifyHud();
  }

  function getNextStageIndex() {
    if (!state) return 0;
    return state.phaseIndex + 1;
  }

  function getPhaseRecord(idx) {
    if (!state) return null;
    return state.phaseRecords[idx] || null;
  }

  function getSessionStats() {
    if (!state) return null;
    const consolidated = computeConsolidatedScoreUpTo(-1);
    const totalActiveTime = Math.round(consolidated.activeSec + (state.bossActiveTime || 0));
    const totalRec = consolidated.rec + (state.bossRecyclablesGained || 0);
    const totalOrg = consolidated.org + (state.bossOrganicsGained || 0);
    const totalStars = state.phaseRecords.reduce((acc, r) => acc + (r ? r.bestStars : 0), 0);
    const totalHearts = totalStars + (state.bossDefeated ? Math.max(0, state.lives) : 0);

    return {
      score: Math.max(state.score, consolidated.total + (state.bossScoreGained || 0)),
      itemsCollected: totalRec + totalOrg,
      recyclablesCollected: totalRec,
      organicsCollected: totalOrg,
      goldenCans: consolidated.golden,
      bossDefeated: state.bossDefeated,
      bossPartialBonus: state.bossPartialBonus,
      bossCrits: state.boss ? state.boss.critsLanded : 0,
      bossSuperThrows: state.boss ? state.boss.superThrowsLanded : 0,
      quizCorrect: state.quizCorrect,
      quizTotal: state.quizTotal,
      heroId: state.heroId,
      stars: totalStars,
      phaseStars: state.phaseRecords.map((r) => (r ? r.bestStars : 0)),
      heartsRemaining: totalHearts,
      totalTimeSec: totalActiveTime, // TEMPO DE JOGO ATIVO real (sem pausas, quizzes, mapa ou mortes descartadas!)
    };
  }

  function notifyHud() {
    if (!callbacks.onHudUpdate || !state) return;
    const isBoss = state.mode === 'boss' || state.mode === 'boss_capture' || state.mode === 'boss_timeout';
    const progress = isBoss
      ? (state.boss.maxHalfPoints - state.boss.hpHalfPoints) / state.boss.maxHalfPoints
      : state.mode === 'celebrate'
      ? 1
      : Math.min(1, state.elapsed / state.duration);
    const cfg = window.GAME_CONFIG.phases[state.phaseIndex];
    const subLabel = cfg && cfg.subZones ? cfg.subZones[state.subZone] : '';
    const label = isBoss
      ? `CHEFÃO ATO ${state.boss.act}`
      : `${cfg.name}${subLabel ? ` · ${subLabel}` : ''}`;

    callbacks.onHudUpdate({
      score: state.score,
      lives: state.lives,
      birdSaveAvailable: state.birdSaveAvailable,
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
      bossSegments: state.boss.segments,
      bossAct: state.boss.act,
      bossHeldItem: state.boss.heldItem,
      bossHeldKind: state.boss.heldKind,
      bossCriticalReady: isHeroCriticalReady(),
      bossForceLevel: state.boss.heroForceLevel,
      bossScale: state.boss.scale,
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
    if (state.popups.length > 10) state.popups.shift();
    state.popups.push({ x, y, text, color, bgColor, life: 0.95, maxLife: 0.95 });
  }

  function randCollectible() {
    return COLLECTIBLE_TYPES[Math.floor(Math.random() * COLLECTIBLE_TYPES.length)];
  }

  function randOrganic() {
    return ORGANIC_TYPES[Math.floor(Math.random() * ORGANIC_TYPES.length)];
  }

  // Garante que NUNCA surjam 2 obstáculos impossíveis em sequência!
  function canSpawnHazardAt(spawnX) {
    if (state.hazardCooldown > 0) return false;
    const minGap = Math.max(255, state.speed * 0.98);
    for (const ent of state.entities) {
      if (ent.kind === 'obstacle' && Math.abs(ent.x - spawnX) < minGap) {
        return false;
      }
    }
    if (state.checkpointFlag && Math.abs(state.checkpointFlag.x - spawnX) < 260) {
      return false;
    }
    return true;
  }

  function getCurrentHazardInterval() {
    const cfg = window.GAME_CONFIG.phases[state.phaseIndex];
    const pct = Math.min(1, state.elapsed / state.duration);
    const startI = cfg.hazardIntervalStart || 3.6;
    const endI = cfg.hazardIntervalEnd || 2.3;
    return startI + (endI - startI) * pct;
  }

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
    state.hazardCooldown = Math.max(1.35, getCurrentHazardInterval() * 0.65);
  }

  function spawnRollingHazard(spawnX, speed) {
    const obsSize = ITEM_SIZE - 4;
    state.entities.push({
      kind: 'obstacle',
      type: 'rejeito',
      x: spawnX,
      y: GROUND_Y - obsSize + 2,
      size: obsSize,
      vx: -speed * 1.16,
      vy: 0,
      rolling: true,
    });
    state.hazardCooldown = Math.max(1.35, getCurrentHazardInterval() * 0.65);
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
    state.hazardCooldown = Math.max(1.35, getCurrentHazardInterval() * 0.65);
  }

  // Blocos Surpresa garantidos (1 visível, 1 alto/escondido por fase) com recompensa saltando claramente!
  function spawnSurpriseBlock(blockId, isHigh = false) {
    if (state.usedBlockIds.has(blockId)) return;
    const sz = isPortraitMode ? 54 : 50;
    const y = isHigh ? GROUND_Y - HERO_H - 128 : GROUND_Y - HERO_H - 64;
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

  function spawnPlatformWithRoute(startX = W + 80, includeSecretGolden = false) {
    const stylesByPhase = [
      ['cacamba', 'fardos'],
      ['cacamba', 'bigbag'],
      ['esteira', 'fardos'],
    ];
    const pool = stylesByPhase[state.phaseIndex] || ['cacamba', 'fardos'];
    const style = pool[Math.floor(Math.random() * pool.length)];
    const pw = isPortraitMode ? 168 : 198;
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
        y: GROUND_Y - HERO_H - 134,
        size: ITEM_SIZE + 4,
        vx: -state.speed,
        vy: 0,
      });
    }
  }

  function spawnCollectibleArc(spawnX, withGroundObstacle = true, isHighSuperJumpArc = false) {
    if (withGroundObstacle && canSpawnHazardAt(spawnX + ITEM_SIZE + 6)) {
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
      state.hazardCooldown = Math.max(1.25, getCurrentHazardInterval() * 0.62);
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

    // Anti-farm passivo: jogador parado sem tocar na tela
    if (state.idleTime > 3.5 && !(state.phaseIndex === 0 && state.elapsed < 12)) {
      spawnCollectibleArc(spawnX, true, false);
      state.spawnTimer = 1.45;
      return;
    }

    // FASE 1 — TUTORIAL PROGRESSIVO EM ETAPAS (ensina uma mecânica de cada vez jogando!)
    if (state.phaseIndex === 0 && state.elapsed < 22.0) {
      if (state.phase1TeachStep === 0) {
        // Etapa 1: Coletáveis ♻️ no chão + 1 pulo simples!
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
        state.bannerTitle = '♻️ RECICLÁVEIS (+20 PTS)';
        state.bannerSub = 'Toque PULAR para saltar rejeitos no chão!';
        state.bannerTimer = 2.2;
        state.spawnTimer = 2.6;
        return;
      }
      if (state.phase1TeachStep === 1) {
        // Etapa 2: Pulo sobre rejeito de chão
        state.phase1TeachStep = 2;
        spawnCollectibleArc(spawnX + 10, true, false);
        state.spawnTimer = 2.9;
        return;
      }
      if (state.phase1TeachStep === 2) {
        // Etapa 3: Rejeito aéreo -> Agachar (Beija-flor abaixa e aponta!)
        state.phase1TeachStep = 3;
        state.bannerTitle = '⚠️ REJEITO ALTO — ABAIXE!';
        state.bannerSub = 'Segure ABAIXAR para passar livre por baixo!';
        state.bannerTimer = 2.1;
        queueAerialHazard(state.speed * 0.92, 130);
        state.spawnTimer = 3.1;
        return;
      }
      if (state.phase1TeachStep === 3) {
        // Etapa 4: Arco alto -> Super Pulo (2x PULAR)!
        state.phase1TeachStep = 4;
        state.bannerTitle = '🚀 PULAR 2x = SUPER PULO!';
        state.bannerSub = 'Toque PULAR de novo no ar para pegar o arco alto!';
        state.bannerTimer = 2.3;
        spawnCollectibleArc(spawnX + 30, false, true);
        state.spawnTimer = 3.0;
        return;
      }
      if (state.phase1TeachStep === 4) {
        // Etapa 5: 3 Orgânicos -> Compostagem Ativa!
        state.phase1TeachStep = 5;
        spawnOrganicLine(spawnX, 3, false);
        state.bannerTitle = '🍌 ORGÂNICO = COMPOSTAGEM!';
        state.bannerSub = 'Anel verde nunca machuca: 3 orgânicos = bolha protetora 🌱';
        state.bannerTimer = 2.3;
        state.spawnTimer = 3.0;
        return;
      }
      if (state.phase1TeachStep === 5) {
        // Etapa 6: 1º Bloco Surpresa visível!
        state.phase1TeachStep = 6;
        state.block1Spawned = true;
        state.bannerTitle = '📦 BLOCO SURPRESA!';
        state.bannerSub = 'Pule e bata por baixo para liberar bônus!';
        state.bannerTimer = 2.0;
        spawnSurpriseBlock(`p${state.phaseIndex}_b1`, false);
        state.spawnTimer = 2.6;
        return;
      }
      state.spawnTimer = 0.8;
      return;
    }

    // Fase 3, trecho 4 (Expedição Final · Fardos Prontos — últimos 15s): respiro premiado de coleta!
    if (state.phaseIndex === 2 && state.subZone === 3) {
      if (Math.random() < 0.52) {
        spawnCollectibleArc(spawnX, false, true);
      } else {
        spawnOrganicLine(spawnX, 2, false);
        spawnCollectibleArc(spawnX + 120, false, false);
      }
      state.spawnTimer = 1.45;
      return;
    }

    // Respiro (3s) entre rajadas de 6-8s: coleta generosa em arco!
    if (state.breatherTimer > 0) {
      spawnCollectibleArc(spawnX, false, Math.random() < 0.45);
      state.spawnTimer = 1.45;
      return;
    }

    const hazardAllowed = canSpawnHazardAt(spawnX);
    const roll = Math.random();

    if (roll < 0.25) {
      spawnCollectibleArc(spawnX, hazardAllowed, false);
      state.spawnTimer = 1.48;
    } else if (roll < 0.44) {
      // Orgânicos (anel verde) para carregar Compostagem
      spawnOrganicLine(spawnX, 2, Math.random() < 0.42);
      state.spawnTimer = 1.38;
    } else if (roll < 0.62) {
      // Arco alto para Super Pulo (rota alta vale mais + rota baixa segura com orgânico)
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
    } else if (roll < 0.78 && hazardAllowed) {
      // Rejeito aéreo + orgânico no chão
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
      state.spawnTimer = 1.72;
    } else if (roll < 0.90 && state.phaseIndex >= 1 && hazardAllowed) {
      // Padrão novo Fase 2/3: rejeito que ROLA em direção ao herói (pular com timing!)
      spawnRollingHazard(spawnX + 40, state.speed);
      spawnCollectibleArc(spawnX + 10, false, false);
      state.spawnTimer = 1.68;
    } else if (hazardAllowed) {
      // Pilha em arco fixo
      spawnArcBattery(spawnX, state.speed);
      state.entities.push({
        kind: 'collectible',
        type: randCollectible(),
        x: spawnX + 94,
        y: GROUND_Y - HERO_H - 52,
        size: ITEM_SIZE,
        vx: -state.speed,
        vy: 0,
      });
      state.spawnTimer = 1.65;
    } else {
      // Fallback seguro quando hazardCooldown está ativo
      spawnCollectibleArc(spawnX, false, false);
      state.spawnTimer = 1.35;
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
    if (state.compostTimer > 0) return;
    state.compostCharge = Math.min(3, state.compostCharge + 1);
    if (state.compostCharge >= 3) {
      state.compostCharge = 0;
      state.compostTimer = 8.0;
      state.compostShield = true;
      state.bird.cheering = true;
      state.bird.cheerTimer = 2.2;
      state.bird.callout = 'COMPOSTAGEM 🌱';
      state.bird.calloutTimer = 1.9;
      window.SoundFX.compostActivate();
      spawnVfx('sparkle', state.hero.x + HERO_W / 2, state.hero.y + HERO_H / 2, 110, 0.55);
      vibrate([25, 20, 35]);

      if (!state.compostEverActivated) {
        state.compostEverActivated = true;
        state.bannerTitle = '🌱 COMPOSTAGEM ATIVA (8s)!';
        state.bannerSub = 'Bolha verde protege de 1 rejeito + orgânicos valem 2×!';
        state.bannerTimer = 2.2;
      } else {
        addPopup(state.hero.x + 36, state.hero.y - 24, '🌱 COMPOSTAGEM ATIVA!', '#86EFAC', '#14532D');
      }
    }
  }

  // =========================================================================
  // SUPER CHEFÃO CABO DE GUERRA — 85s, 10 SEGMENTOS (20 MEIOS-PONTOS), 3 ATOS
  // =========================================================================
  function getBossActParams(act) {
    // Se a Montanha estiver no teto de tamanho (>=1.24x), telegrafia fica levemente mais ágil (0.9x), sem dano extra!
    const rushMult = state.boss && state.boss.scale >= 1.24 ? 0.9 : 1.0;
    if (act === 1) {
      return { telegraph: 0.60 * rushMult, cadence: 1.40, capturableProb: 0.66, highProb: 0.42, speedMult: 1.0, breather: 0 };
    }
    if (act === 2) {
      return { telegraph: 0.45 * rushMult, cadence: 1.10, capturableProb: 0.58, highProb: 0.52, speedMult: 1.15, breather: 0 };
    }
    return { telegraph: 0.38 * rushMult, cadence: 0.90, capturableProb: 0.54, highProb: 0.58, speedMult: 1.25, breather: 1.15 };
  }

  function buildBossShot(params, forceCapturable = null) {
    const needItem = !state.boss.heldItem;
    let isCapturable;
    if (forceCapturable !== null) {
      isCapturable = forceCapturable;
    } else if (state.boss.consecutiveHazards >= 2 || state.boss.timeSinceCapturable >= 2.5) {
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
      targetY = high
        ? GROUND_Y - HERO_H - 74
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
      highProj: Boolean(shot.high),
    });
  }

  function triggerBossActTransition(newAct) {
    state.boss.act = newAct;
    state.boss.animState = 'roar';
    state.boss.stateTimer = 0.78;
    state.shakeTimer = 0.36;
    recomputeBossTargetScale();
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
      state.bannerTimer = 2.2;
      spawnVfx('dust', state.boss.arenaPlatform.x + pw / 2, GROUND_Y - 24, 96, 0.5);
    } else if (newAct === 3) {
      state.boss.weakSpotOpen = true;
      state.boss.weakSpotTimer = 1.5;
      state.bannerTitle = 'ATO 3 · FÚRIA DO REJEITO!';
      state.bannerSub = 'Acerte o ponto fraco brilhando no topo!';
      state.bannerTimer = 2.2;
    }
  }

  // =========================================================================
  // BEIJA-FLOR GUIA — À FRENTE DO HERÓI, ORIENTA MOVIMENTOS SEM POLUIR!
  // =========================================================================
  function setBirdCallout(text, duration = 1.5, teachKey = null) {
    const bird = state.bird;
    if (!bird) return;
    // Regra anti-poluição: depois que o jogador acerta a ação 2x, o balão some e só o voo indica!
    if (teachKey && (state.teachSuccess[teachKey] || 0) >= 2) return;
    if (bird.calloutTimer > 0.25 && bird.callout !== text) return; // Máximo 1 aviso por vez!
    bird.callout = text;
    bird.calloutTimer = duration;
  }

  function updateBird(dt) {
    const bird = state.bird;
    if (!bird) return;
    if (bird.cheerTimer > 0) {
      bird.cheerTimer -= dt;
      if (bird.cheerTimer <= 0) bird.cheering = false;
    }
    if (bird.savingTimer > 0) {
      bird.savingTimer = Math.max(0, bird.savingTimer - dt);
    }
    if (bird.calloutTimer > 0) {
      bird.calloutTimer -= dt;
      if (bird.calloutTimer <= 0) bird.callout = '';
    }

    // Posição padrão: À FRENTE do herói, acima da cabeça, nunca atrás de obstáculos!
    let targetX = state.hero.x + HERO_W + (isPortraitMode ? 36 : 58);
    let targetY = Math.max(46, state.hero.y - 26);

    if (bird.savingTimer > 0) {
      // Mergulho heroico de salvamento na frente do herói!
      targetX = state.hero.x + HERO_W + 24;
      targetY = state.hero.y + HERO_H * 0.35;
    } else if (state.mode === 'celebrate' || state.mode === 'boss_capture') {
      bird.cheering = true;
      targetX = state.hero.x + HERO_W + 34;
      targetY = state.hero.y - 34;
    } else if (state.mode === 'phase') {
      // 1. Rejeito aéreo vindo -> abaixa à frente do herói indicando ABAIXE!
      const incomingAerial = state.entities.find(
        (e) => e.aerial && e.x > state.hero.x + 20 && e.x < state.hero.x + (isPortraitMode ? 240 : 380)
      );
      // 2. Checkpoint à frente -> voa até a bandeira!
      const cp = state.checkpointFlag && !state.checkpointFlag.triggered && state.checkpointFlag.x < W - 20 && state.checkpointFlag.x > state.hero.x - 10
        ? state.checkpointFlag
        : null;
      // 3. Bloco surpresa / Lata dourada / Arco alto próximos (sem entregar segredo longe demais!)
      const nearBlock = state.surpriseBlocks.find(
        (b) => !b.used && b.x > state.hero.x + 10 && b.x < state.hero.x + (isPortraitMode ? 230 : 320)
      );
      const nearGolden = state.entities.find(
        (e) => e.isSecretGolden && e.x > state.hero.x + 10 && e.x < state.hero.x + (isPortraitMode ? 260 : 360)
      );
      const nearHighArc = state.entities.find(
        (e) => e.highArc && e.x > state.hero.x + 20 && e.x < state.hero.x + (isPortraitMode ? 230 : 340)
      );

      if (incomingAerial) {
        targetX = state.hero.x + HERO_W + 42;
        targetY = GROUND_Y - 46; // Abaixa bem claro!
        setBirdCallout('ABAIXE! 👇', 1.2, 'duck');
      } else if (cp) {
        targetX = Math.min(W - 44, cp.x);
        targetY = GROUND_Y - 128;
        setBirdCallout('CHECKPOINT!', 1.2);
      } else if (nearGolden) {
        targetX = Math.min(W - 44, nearGolden.x - 12);
        targetY = Math.max(46, nearGolden.y - 26);
        setBirdCallout('LATA ★', 1.4);
      } else if (nearBlock) {
        targetX = Math.min(W - 44, nearBlock.x + nearBlock.size / 2);
        targetY = Math.max(46, nearBlock.y - 28);
        setBirdCallout('BLOCO! 📦', 1.2);
      } else if (nearHighArc) {
        targetX = Math.min(W - 44, nearHighArc.x);
        targetY = Math.max(46, nearHighArc.y - 26);
        setBirdCallout('PULAR 2x!', 1.3, 'superJump');
      }
    } else if (state.mode === 'boss') {
      // No Chefão: aponta ponto fraco exposto no Ato 3 ou capturável alto vindo!
      if (state.boss.act === 3 && state.boss.weakSpotOpen && state.boss.heldItem) {
        targetX = state.boss.x + state.boss.w * 0.42;
        targetY = Math.max(54, state.boss.y - 10);
        setBirdCallout('CRÍTICO! ⚡', 1.2, 'bossCrit');
      } else {
        const cap = state.entities.find(
          (e) => (e.kind === 'collectible' || e.kind === 'organic') && e.x > state.hero.x + 24 && e.x < state.boss.x - 12
        );
        if (cap) {
          targetX = Math.max(state.hero.x + HERO_W + 24, Math.min(W - 80, cap.x));
          targetY = Math.max(48, cap.y - 34);
          if (cap.highProj) {
            setBirdCallout('PULAR 2x!', 1.1, 'superJump');
          }
        }
      }
    }

    const dx = targetX - bird.x;
    const dy = targetY - bird.y;
    const lerp = Math.min(1, dt * 6.0);
    bird.x += dx * lerp;
    bird.y += dy * lerp;
    bird.facingLeft = dx < -22;
  }

  function update(rawDt) {
    if (!state || state.paused || state.mode === 'idle') return;

    let dt = rawDt;
    if (state.slowMoTimer > 0) {
      state.slowMoTimer = Math.max(0, state.slowMoTimer - rawDt);
      dt = rawDt * 0.30;
    }

    state.animTime += dt;
    if (state.mode === 'phase') {
      state.phaseActiveTime += dt;
    } else if (state.mode === 'boss') {
      state.bossActiveTime += dt;
    }

    if (state.shakeTimer > 0) state.shakeTimer = Math.max(0, state.shakeTimer - rawDt);
    if (state.dizzyTimer > 0) state.dizzyTimer = Math.max(0, state.dizzyTimer - dt);
    if (state.magnetTimer > 0) state.magnetTimer = Math.max(0, state.magnetTimer - dt);
    if (state.starTimer > 0) state.starTimer = Math.max(0, state.starTimer - dt);
    if (state.compostTimer > 0) {
      state.compostTimer = Math.max(0, state.compostTimer - dt);
      if (state.compostTimer <= 0) state.compostShield = false;
    }
    if (state.activeActionTimer > 0) state.activeActionTimer = Math.max(0, state.activeActionTimer - dt);
    if (state.hero.throwAnimTimer > 0) state.hero.throwAnimTimer = Math.max(0, state.hero.throwAnimTimer - dt);
    if (state.hero.landTimer > 0) state.hero.landTimer = Math.max(0, state.hero.landTimer - dt);
    if (state.hazardCooldown > 0) state.hazardCooldown = Math.max(0, state.hazardCooldown - dt);

    for (let i = state.aerialWarnings.length - 1; i >= 0; i--) {
      state.aerialWarnings[i].life -= dt;
      if (state.aerialWarnings[i].life <= 0) state.aerialWarnings.splice(i, 1);
    }

    updateBird(dt);

    // Clímax inequívoco da captura do Chefão (tampa fechando claramente com container_closed.webp!)
    if (state.mode === 'boss_capture') {
      // Usa rawDt após slow-mo breve para que a tampa feche e fique visível tempo suficiente!
      state.captureTimer += state.slowMoTimer > 0 ? rawDt * 0.35 : rawDt;
      if (!state.lidSlammed && state.captureTimer >= 0.63) {
        state.lidSlammed = true;
        state.shakeTimer = 0.30;
        state.bannerTitle = '🔒 TAMPA FECHADA! CHEFÃO CAPTURADO!';
        state.bannerSub = 'A Montanha coube certinho no contêiner!';
        state.bannerTimer = 2.0;
        window.SoundFX.lidSlam();
        vibrate([45, 30, 75]);
        spawnVfx('confetti', state.boss.x + state.boss.w / 2, state.boss.y + 40, 165, 1.0);
        spawnVfx('sparkle', state.boss.x + state.boss.w / 2, state.boss.y + 50, 130, 0.75);
      }
      if (state.lidSlammed && Math.random() < rawDt * 6) {
        spawnVfx('confetti', Math.random() * W, 80 + Math.random() * 140, 96, 0.85);
      }
      updateParticlesAndPopups(rawDt);
      if (state.captureTimer >= 2.35) {
        finishBoss(true);
      }
      return;
    }

    // Timeout do Chefão: breve crescimento de provocação ("volto na próxima!") antes do resumo acolhedor
    if (state.mode === 'boss_timeout') {
      state.timeoutTauntTimer += rawDt;
      state.boss.targetScale = Math.min(1.30, state.boss.targetScale + rawDt * 0.22);
      state.boss.scale += (state.boss.targetScale - state.boss.scale) * Math.min(1, rawDt * 6);
      state.boss.animState = 'roar';
      updateParticlesAndPopups(rawDt);
      if (state.timeoutTauntTimer >= 0.9) {
        finishBoss(false);
      }
      return;
    }

    // Comemoração de fim de fase -> vai para Quiz (na 1ª vez) ou direto para Resultado Manual da Fase (no replay!)
    if (state.mode === 'celebrate') {
      state.celebrateTimer -= dt;
      if (Math.random() < dt * 7) {
        spawnVfx('confetti', Math.random() * W, 90 + Math.random() * 140, 96, 0.8);
      }
      updateParticlesAndPopups(dt);
      if (state.celebrateTimer <= 0) {
        state.paused = true;
        const cfg = window.GAME_CONFIG.phases[state.phaseIndex];
        const rec = state.phaseRecords[state.phaseIndex];
        clearTransientEffects();
        if (callbacks.onPhaseFinished) {
          callbacks.onPhaseFinished({
            phaseIndex: state.phaseIndex,
            phaseName: cfg.name,
            quizAlreadyDone: Boolean(rec && rec.quizDone),
            phaseItems: { ...state.phaseItems },
            attemptScore: state.phaseScore,
            attemptRecyclables: state.phaseRecyclables,
            attemptOrganics: state.phaseOrganics,
            attemptStars: Math.max(1, state.lives),
            bestScore: rec ? rec.bestScore : state.phaseScore,
            bestStars: rec ? rec.bestStars : Math.max(1, state.lives),
            bestRecyclables: rec ? rec.bestRecyclables : state.phaseRecyclables,
            bestOrganics: rec ? rec.bestOrganics : state.phaseOrganics,
            goldenFound: Boolean(rec && rec.goldenFound),
            improvedRecord: Boolean(rec && rec.improvedLastRun),
            totalScore: state.score,
            heroId: state.heroId,
          });
        }
      }
      return;
    }

    state.elapsed += dt;
    state.idleTime += dt;

    if (state.mode === 'phase') {
      const cfg = window.GAME_CONFIG.phases[state.phaseIndex];
      const pct = Math.min(1, state.elapsed / state.duration);

      // Curva explícita de velocidade: sobe suave até o checkpoint, respira pós-checkpoint e sobe até o fim!
      const startM = cfg.speedMultStart || 1.0;
      const endM = cfg.speedMultEnd || 1.25;
      const postCpM = cfg.speedMultPostCp || Math.min(startM + 0.08, endM);
      let desiredMult;
      if (pct < 0.50) {
        const localT = pct / 0.50;
        desiredMult = startM + (endM * 0.88 - startM) * localT;
      } else {
        const localT = (pct - 0.50) / 0.50;
        desiredMult = postCpM + (endM - postCpM) * localT;
      }

      // Nunca acelera bruscamente no meio de um pulo!
      const heroGrounded = state.hero.y >= GROUND_Y - HERO_H - 1 || state.hero.onPlatform;
      if (heroGrounded) {
        state.currentSpeedMult += (desiredMult - state.currentSpeedMult) * Math.min(1, dt * 3.0);
        state.speed = Math.round(state.baseSpeed * state.currentSpeedMult);
      }

      // Troca de trechos temáticos (3 trechos em F1/F2, 4 trechos em F3)
      const zoneCount = (cfg.subZones && cfg.subZones.length) || 3;
      const newSub = Math.min(zoneCount - 1, Math.floor(pct * zoneCount));
      if (newSub !== state.subZone) {
        state.subZone = newSub;
        if (cfg.subZones && cfg.subZones[newSub]) {
          state.bannerTitle = `📍 ${cfg.subZones[newSub].toUpperCase()}`;
          state.bannerSub = newSub === zoneCount - 1 ? 'Reta final — capriche na coleta!' : 'Novo trecho da jornada!';
          state.bannerTimer = 1.9;
        }
      }

      // Pré-aquece os assets do Chefão em 80% da Fase 3 (evita queda/travamento na transição!)
      if (state.phaseIndex === 2 && !state.bossWarmed && pct >= 0.78) {
        state.bossWarmed = true;
        if (window.Sprites && window.Sprites.warmBossAssets) {
          window.Sprites.warmBossAssets();
        }
      }

      // Ritmo tensão-respiro: rajadas de 6–8s alternadas com 3s de respiro fácil!
      if (state.breatherTimer > 0) {
        state.breatherTimer = Math.max(0, state.breatherTimer - dt);
      } else if (state.elapsed > 22) {
        state.burstElapsed += dt;
        if (state.burstElapsed >= 7.2) {
          state.burstElapsed = 0;
          state.breatherTimer = 3.0;
        }
      }

      // Checkpoint na metade (~50%) em trecho SEGURO (remove obstáculos colados!)
      if (!state.checkpointSpawned && pct >= 0.475) {
        state.checkpointSpawned = true;
        state.checkpointFlag = { x: W + 70, triggered: state.checkpointReached };
        state.hazardCooldown = Math.max(state.hazardCooldown, 2.0);
        state.entities = state.entities.filter((e) => !(e.kind === 'obstacle' && e.x > W - 180));
      }

      // 2 Blocos Surpresa garantidos por fase (1 visível ~20%, 1 alto/escondido ~72%)
      if (state.phaseIndex > 0 && !state.block1Spawned && pct >= 0.20) {
        state.block1Spawned = true;
        spawnSurpriseBlock(`p${state.phaseIndex}_b1`, false);
      }
      if (!state.block2Spawned && pct >= 0.72) {
        state.block2Spawned = true;
        spawnSurpriseBlock(`p${state.phaseIndex}_b2`, true);
      }

      // 1 Lata Dourada Secreta por fase (na segunda metade, pós-checkpoint!)
      if (!state.secretCanSpawned && pct >= 0.62) {
        state.secretCanSpawned = true;
        spawnPlatformWithRoute(W + 80, true);
      }

      state.platformSpawnTimer -= dt;
      if (state.platformSpawnTimer <= 0 && state.elapsed < state.duration - 5.0) {
        spawnPlatformWithRoute(W + 90, false);
        state.platformSpawnTimer = 8.0 + Math.random() * 3.0;
      }
    }

    state.scrollX += (state.mode === 'boss' ? 36 : state.speed) * dt;
    if (state.bannerTimer > 0) state.bannerTimer -= dt;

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
      if (!state.checkpointFlag.triggered && state.checkpointFlag.x <= state.hero.x + HERO_W * 0.65) {
        state.checkpointFlag.triggered = true;
        state.checkpointReached = true;
        state.checkpointData = {
          elapsed: state.elapsed,
          phaseActiveTime: state.phaseActiveTime,
          score: state.score,
          recyclablesCollected: state.recyclablesCollected,
          organicsCollected: state.organicsCollected,
          phaseScore: state.phaseScore,
          phaseRecyclables: state.phaseRecyclables,
          phaseOrganics: state.phaseOrganics,
          phaseItems: { ...state.phaseItems },
          subZone: state.subZone,
        };
        state.bird.cheering = true;
        state.bird.cheerTimer = 1.6;
        state.bird.callout = 'SALVO! 🚩';
        state.bird.calloutTimer = 1.5;
        state.bannerTitle = '🚩 CHECKPOINT!';
        state.bannerSub = 'Metade concluída — seu progresso está salvo!';
        state.bannerTimer = 1.8;
        window.SoundFX.checkpoint();
        spawnVfx('confetti', state.checkpointFlag.x, GROUND_Y - 82, 100, 0.7);
        spawnVfx('sparkle', state.checkpointFlag.x, GROUND_Y - 82, 92, 0.5);
        vibrate([20, 15, 25]);
      }
      if (state.checkpointFlag.x < -100) state.checkpointFlag = null;
    }

    // Física do herói: Pulo normal + SUPER PULO (2º toque no ar!) + pouso com poeira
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
      hero.vy = isPortraitMode ? -655 : -605;
      hero.jumpsUsed = 2;
      hero.superJumping = true;
      hero.duckTimer = 0;
      duckHeld = false;
      jumpBufferTimer = 0;
      jumpTapQueued = false;
      state.teachSuccess.superJump += 1;
      spawnVfx('dust', hero.x + HERO_W / 2, hero.y + HERO_H - 4, 74, 0.42);
      spawnVfx('sparkle', hero.x + HERO_W / 2, hero.y + HERO_H - 12, 66, 0.38);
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

    // Colisão por baixo nos Blocos Surpresa (recompensa sobe com brilho e popup claro!)
    if (hero.vy < 0) {
      for (const blk of state.surpriseBlocks) {
        if (blk.used) continue;
        const hxCenter = hero.x + HERO_W / 2;
        const hitX = hxCenter > blk.x - 14 && hxCenter < blk.x + blk.size + 14;
        const hitY = hero.y <= blk.y + blk.size + 12 && hero.y >= blk.y - 18;
        if (hitX && hitY) {
          blk.used = true;
          blk.bumpOffset = 2;
          blk.bumpVy = 200;
          hero.vy = 110;
          state.usedBlockIds.add(blk.id);
          window.SoundFX.blockHit();
          vibrate(24);
          spawnVfx('sparkle', blk.x + blk.size / 2, blk.y - 6, 92, 0.5);
          spawnBurst(blk.x + blk.size / 2, blk.y, '#FACC15', 10);

          if (blk.reward === 'bonus') {
            const maxP = window.GAME_CONFIG.maxPhaseScore || 1650;
            const pts = Math.min(80, Math.max(0, maxP - state.phaseScore));
            state.score += pts;
            state.phaseScore += pts;
            addPopup(blk.x + blk.size / 2, blk.y - 24, `📦 SURPRESA! +${pts} PTS`, '#FACC15', '#273E24');
          } else {
            const rewardNames = {
              coracao: '❤️ VIDA',
              escudo: '🛡️ ESCUDO',
              ima: '🧲 ÍMÃ',
              estrela: '⭐ ESTRELA',
            };
            state.entities.push({
              kind: 'special',
              type: blk.reward,
              x: blk.x + 2,
              y: blk.y - ITEM_SIZE - 4,
              size: ITEM_SIZE,
              vx: -state.speed * 0.72,
              vy: -190,
              popGravity: 540,
              floorY: blk.y - ITEM_SIZE - 10,
            });
            addPopup(blk.x + blk.size / 2, blk.y - 24, `📦 SURPRESA: ${rewardNames[blk.reward] || 'BÔNUS'}!`, '#FFFDE8', '#FA551D');
          }
        }
      }
    }

    // Spawns das fases e lógica do Chefão Cabo de Guerra
    if (state.mode === 'phase') {
      state.spawnTimer -= dt;
      if (state.spawnTimer <= 0 && state.elapsed < state.duration - 2.4) {
        spawnPhaseWave();
      }
      state.specialTimer -= dt;
      if (state.specialTimer <= 0 && state.elapsed > 16 && state.elapsed < state.duration - 4.0) {
        spawnPowerup();
        state.specialTimer = 13.0 + Math.random() * 4.5;
      }
    } else if (state.mode === 'boss') {
      if (state.boss.hitFlash > 0) state.boss.hitFlash -= dt;
      // Transição suave de escala do Cabo de Guerra (0,3–0,5s easing)!
      state.boss.scale += (state.boss.targetScale - state.boss.scale) * Math.min(1, dt * 5.2);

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

      // Impacto dos arremessos no Chefão Cabo de Guerra (20 meios-pontos / 10 segmentos):
      // Reciclável: comum = 2 (+50), crítico = 3 (+100); Orgânico: comum = 1 (+25), crítico = 2 (+50)
      // Super Lançamento (Força Nível 3): DANO DOBRADO!
      for (let i = state.thrownBins.length - 1; i >= 0; i--) {
        const b = state.thrownBins[i];
        b.t += dt / b.duration;
        b.angle += dt * 13;
        if (b.t >= 1) {
          const isOrganic = b.itemKind === 'organic';
          const baseHalf = isOrganic ? (b.isCrit ? 2 : 1) : (b.isCrit ? 3 : 2);
          const dmgHalf = b.isSuper ? baseHalf * 2 : baseHalf;
          const basePts = isOrganic ? (b.isCrit ? 50 : 25) : (b.isCrit ? 100 : 50);
          const pts = b.isSuper ? basePts * 2 : basePts;

          state.boss.hpHalfPoints = Math.max(0, state.boss.hpHalfPoints - dmgHalf);
          state.boss.hitsLanded += 1;
          state.boss.hitFlash = 0.48;
          state.boss.animState = 'hurt';
          state.boss.stateTimer = 0.48;
          state.score += pts;
          state.bossScoreGained += pts;

          // Chefão ENCOLHE proporcionalmente ao dano + Herói ganha passos de Força!
          state.boss.momentumBoost = Math.max(-0.08, state.boss.momentumBoost - dmgHalf * 0.024);
          recomputeBossTargetScale();
          if (!b.isSuper) {
            addHeroForceSteps(b.isCrit ? 2 : 1);
          }

          const segLabel = (dmgHalf / 2).toFixed(dmgHalf % 2 === 1 ? 1 : 0);
          spawnVfx('explosion', b.targetX, b.targetY, b.isSuper ? 156 : b.isCrit ? 128 : 96, 0.48);
          if (b.isSuper) {
            state.boss.critsLanded += b.isCrit ? 1 : 0;
            state.shakeTimer = 0.40;
            spawnVfx('sparkle', b.targetX, b.targetY, 145, 0.55);
            addPopup(b.targetX - 10, b.targetY - 26, `⚡ SUPER! -${segLabel} HP (+${pts})`, '#FACC15', '#1B198C');
            window.SoundFX.criticalHit();
            vibrate([35, 20, 55]);
          } else if (b.isCrit) {
            state.boss.critsLanded += 1;
            state.teachSuccess.bossCrit += 1;
            state.shakeTimer = 0.30;
            spawnVfx('sparkle', b.targetX, b.targetY, 120, 0.5);
            addPopup(
              b.targetX - 10,
              b.targetY - 24,
              isOrganic ? `🌱 CRÍTICO! -${segLabel} HP (+${pts})` : `💥 CRÍTICO ♻️! -${segLabel} HP (+${pts})`,
              isOrganic ? '#86EFAC' : '#FACC15',
              '#1B198C'
            );
            window.SoundFX.criticalHit();
            vibrate([30, 20, 45]);
          } else {
            state.shakeTimer = 0.20;
            const showTip = !state.teachSuccess.bossNormalTipShown;
            if (showTip) state.teachSuccess.bossNormalTipShown = true;
            addPopup(
              b.targetX - 10,
              b.targetY - 24,
              showTip
                ? `-${segLabel} HP (+${pts}) · Pule p/ CRÍTICO!`
                : isOrganic
                ? `🍌 -${segLabel} HP (+${pts})`
                : `♻️ -${segLabel} HP (+${pts})`,
              isOrganic ? '#86EFAC' : '#FFFDE8',
              isOrganic ? '#14532D' : '#FA551D'
            );
            window.SoundFX.bossHit();
            vibrate(26);
          }

          state.thrownBins.splice(i, 1);

          if (state.boss.hpHalfPoints <= 0) {
            state.slowMoTimer = 0.38;
            state.boss.scale = 0.55;
            state.boss.targetScale = 0.55;
            state.boss.animState = 'defeated';
            state.mode = 'boss_capture';
            state.captureTimer = 0;
            state.lidSlammed = false;
            state.entities = [];
            state.aerialWarnings = [];
            state.boss.pendingThrow = null;
            state.boss.burstQueue = [];
            state.boss.telegraphTimer = 0;
            state.bannerTitle = '💥 GOLPE FINAL!';
            state.bannerSub = 'A Montanha encolheu e está caindo no contêiner!';
            state.bannerTimer = 0.65;
            window.SoundFX.victory();
            notifyHud();
            return;
          } else if (state.boss.hpHalfPoints <= 14 && state.boss.act < 2) {
            triggerBossActTransition(2);
          } else if (state.boss.hpHalfPoints <= 8 && state.boss.act < 3) {
            triggerBossActTransition(3);
          }
        }
      }
    }

    // Hitboxes justas: 62% largura, 80% altura (agachado ~42% -> folga garantida sob rejeitos aéreos!)
    const isDucking = state.mode !== 'boss' && (duckHeld || hero.duckTimer > 0) && hero.y >= GROUND_Y - HERO_H - 12 && !hero.onPlatform;
    const hbW = Math.round(HERO_W * 0.62);
    const hbX = hero.x + Math.round((HERO_W - hbW) / 2);
    const hbH = isDucking ? Math.round(HERO_H * 0.42) : Math.round(HERO_H * 0.80);
    const hbY = isDucking ? GROUND_Y - hbH - 2 : hero.y + Math.round(HERO_H * 0.14);

    const maxPhaseScore = window.GAME_CONFIG.maxPhaseScore || 1650;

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
      } else if (ent.popGravity) {
        ent.vy += ent.popGravity * dt;
        ent.y += ent.vy * dt;
        if (ent.y >= ent.floorY && ent.vy > 0) {
          ent.y = ent.floorY;
          ent.vy = 0;
          ent.popGravity = 0;
        }
      } else {
        ent.y += ent.vy * dt;
      }

      // Conta agachamento bem-sucedido quando um rejeito aéreo passa ileso por cima do herói agachado!
      if (ent.aerial && !ent.countedDuckPass && ent.x + ent.size < hero.x && isDucking) {
        ent.countedDuckPass = true;
        state.teachSuccess.duck += 1;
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
          if (state.mode === 'boss') {
            state.score += 5;
            state.bossScoreGained += 5;
            state.organicsCollected += 1;
            state.bossOrganicsGained += 1;
            state.itemsCollected += 1;
            addCompostCharge();
            addHeroForceSteps(1);
            if (!state.boss.heldItem) {
              state.boss.heldItem = ent.type;
              state.boss.heldKind = 'organic';
              addPopup(ent.x + 16, ent.y, '🍌 CAPTUROU! +5 🌱', '#86EFAC', '#14532D');
            } else {
              addPopup(ent.x + 16, ent.y, '+5 🍌 (+1 🌱)', '#86EFAC', '#14532D');
            }
            spawnBurst(ent.x + ent.size / 2, ent.y + ent.size / 2, '#22C55E', 8);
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
          state.phaseOrganics += 1;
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
          if (state.mode === 'boss') {
            const isPerfectCap = hero.y < GROUND_Y - HERO_H - 42;
            const capPts = isPerfectCap ? 25 : 10;
            state.score += capPts;
            state.bossScoreGained += capPts;
            state.recyclablesCollected += 1;
            state.bossRecyclablesGained += 1;
            state.itemsCollected += 1;
            addHeroForceSteps(1);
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
            spawnBurst(ent.x + ent.size / 2, ent.y + ent.size / 2, '#FACC15', 8);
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
          state.phaseRecyclables += 1;
          state.itemsCollected += 1;
          if (state.phaseItems && ent.type in state.phaseItems) {
            state.phaseItems[ent.type] += 1;
          }
          spawnBurst(ent.x + ent.size / 2, ent.y + ent.size / 2, '#FACC15', 8);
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
          // 1. Bolha verde de Compostagem absorve primeiro (e NÃO faz o Chefão crescer!)
          if (state.compostShield && state.compostTimer > 0) {
            state.compostShield = false;
            hero.invulnTimer = 1.05;
            spawnVfx('sparkle', hero.x + HERO_W / 2, hero.y + HERO_H / 2, 92, 0.45);
            addPopup(hero.x + 28, hero.y - 12, '🌱 COMPOSTAGEM PROTEGEU!', '#86EFAC', '#14532D');
            window.SoundFX.bossHit();
            vibrate(22);
            state.entities.splice(i, 1);
            continue;
          }

          // 2. Escudo ciano absorve
          if (state.shieldActive) {
            state.shieldActive = false;
            hero.invulnTimer = 1.05;
            spawnBurst(hero.x + HERO_W / 2, hero.y + HERO_H / 2, '#38BDF8', 14);
            addPopup(hero.x + 28, hero.y - 12, '🛡️ PROTEGIDO!', '#FFFDE8', '#1B198C');
            window.SoundFX.bossHit();
            vibrate(25);
            state.entities.splice(i, 1);
            continue;
          }

          // 3. SALVAMENTO DO BEIJA-FLOR (1x por fase e 1x no Chefão, SOMENTE no dano fatal: 1 -> 0!)
          if (state.lives === 1 && state.birdSaveAvailable) {
            state.birdSaveAvailable = false;
            state.bird.savingTimer = 0.85;
            state.bird.cheering = true;
            state.bird.cheerTimer = 1.5;
            state.bird.callout = 'TE SALVEI!';
            state.bird.calloutTimer = 1.4;
            hero.invulnTimer = 1.65;
            spawnBurst(ent.x + ent.size / 2, ent.y + ent.size / 2, '#C8CE4A', 14);
            spawnVfx('sparkle', hero.x + HERO_W, hero.y + HERO_H * 0.4, 104, 0.5);
            addPopup(hero.x + 48, hero.y - 18, '🐦 O BEIJA-FLOR TE SALVOU!', '#C8CE4A', '#273E24');
            window.SoundFX.birdSave();
            vibrate([25, 20, 35]);
            state.entities.splice(i, 1);
            continue;
          }

          // Dano efetivo!
          state.lives = Math.max(0, state.lives - 1);
          state.streak = 0;
          state.shakeTimer = 0.24;
          state.dizzyTimer = 1.05;
          hero.invulnTimer = 1.5;
          spawnVfx('explosion', hero.x + HERO_W / 2, hero.y + HERO_H / 2, 78, 0.36);
          window.SoundFX.hurt();
          vibrate(45);
          state.entities.splice(i, 1);

          // No Chefão: CABO DE GUERRA — Chefão CRESCE +8% e Herói perde 1 nível de Força!
          if (state.mode === 'boss') {
            state.boss.momentumBoost = Math.min(0.22, state.boss.momentumBoost + 0.08);
            recomputeBossTargetScale();
            state.boss.animState = 'roar';
            state.boss.stateTimer = 0.55;
            dropHeroForceLevel();
            window.SoundFX.bossGrow();

            if (state.lives <= 0) {
              state.boss.lostTimeBonus = true;
              state.boss.heroForceLevel = 0;
              state.boss.heroForceSteps = 0;
              state.lives = 3; // Renova corações para continuar lutando com a penalidade já aplicada!
              hero.invulnTimer = 1.8;
              state.bannerTitle = '👹 CHEFÃO CRESCEU! SEM BÔNUS DE TEMPO';
              state.bannerSub = 'Sua força zerou — capture recicláveis e vire o cabo de guerra!';
              state.bannerTimer = 2.4;
              addPopup(hero.x + 40, hero.y - 26, '👹 CHEFÃO CRESCEU +8%!', '#FCA5A5', '#991B1B');
            } else {
              addPopup(hero.x + 36, hero.y - 18, '👹 CHEFÃO CRESCEU +8%!', '#FCA5A5', '#991B1B');
            }
            continue;
          }

          addPopup(hero.x + 28, hero.y - 12, '⚠️ OPA! REJEITO!', '#FFFDE8', '#B91C1C');

          // Perdeu os 3 corações numa fase: volta ao Checkpoint (perdendo só o trecho pós-checkpoint) ou ao início!
          if (state.lives <= 0 && state.mode === 'phase') {
            const cfg = window.GAME_CONFIG.phases[state.phaseIndex];
            if (state.checkpointReached && state.checkpointData) {
              const cp = state.checkpointData;
              state.score = cp.score;
              state.recyclablesCollected = cp.recyclablesCollected;
              state.organicsCollected = cp.organicsCollected;
              state.itemsCollected = cp.recyclablesCollected + cp.organicsCollected;
              state.phaseScore = cp.phaseScore;
              state.phaseRecyclables = cp.phaseRecyclables;
              state.phaseOrganics = cp.phaseOrganics;
              state.phaseActiveTime = cp.phaseActiveTime;
              state.phaseItems = { ...cp.phaseItems };
              state.elapsed = cp.elapsed;
              state.subZone = cp.subZone;
              state.currentSpeedMult = cfg.speedMultPostCp || 1.10;
              state.speed = Math.round(state.baseSpeed * state.currentSpeedMult);
              state.bannerTitle = '🚩 VOLTANDO DO CHECKPOINT!';
              state.bannerSub = '1ª metade garantida! Respire e siga firme!';
            } else {
              state.score = state.scoreAtPhaseStart;
              state.recyclablesCollected = state.recyclablesAtPhaseStart;
              state.organicsCollected = state.organicsAtPhaseStart;
              state.itemsCollected = state.recyclablesCollected + state.organicsCollected;
              state.phaseScore = 0;
              state.phaseRecyclables = 0;
              state.phaseOrganics = 0;
              state.phaseActiveTime = 0;
              state.phaseItems = emptyPhaseItems();
              state.elapsed = 0;
              state.subZone = 0;
              state.phase1TeachStep = 0;
              state.currentSpeedMult = cfg.speedMultStart || 1.0;
              state.speed = Math.round(state.baseSpeed * state.currentSpeedMult);
              state.bannerTitle = 'TENTANDO DE NOVO!';
              state.bannerSub = 'Os pontos desta fase recomeçam do zero.';
            }
            state.streak = 0;
            state.magnetTimer = 0;
            state.starTimer = 0;
            state.shieldActive = false;
            // Medidor de compostagem mantém o que tinha; corações renovam cheios + invencibilidade + respiro!
            state.lives = 3;
            state.entities = [];
            state.platforms = [];
            state.surpriseBlocks = [];
            state.popups = [];
            state.aerialWarnings = [];
            state.hazardCooldown = 2.0; // Respiro pós-respawn!
            state.spawnTimer = 1.2;
            hero.invulnTimer = 1.8;
            state.bannerTimer = 2.0;
          }
        }
      }
    }

    updateParticlesAndPopups(dt);

    // Conclusão da fase -> salva MELHOR passagem (anti-farm no replay!) e entra em comemoração
    if (state.mode === 'phase' && state.elapsed >= state.duration) {
      const idx = state.phaseIndex;
      const attemptStars = Math.max(1, state.lives);
      const prev = state.phaseRecords[idx];
      const isBetter = !prev || state.phaseScore > prev.bestScore || (state.phaseScore === prev.bestScore && attemptStars > prev.bestStars);

      state.phaseRecords[idx] = {
        bestScore: isBetter ? state.phaseScore : prev.bestScore,
        bestStars: isBetter ? attemptStars : prev.bestStars,
        bestRecyclables: isBetter ? state.phaseRecyclables : prev.bestRecyclables,
        bestOrganics: isBetter ? state.phaseOrganics : prev.bestOrganics,
        bestActiveTime: isBetter ? state.phaseActiveTime : prev.bestActiveTime,
        bestItems: isBetter ? { ...state.phaseItems } : { ...prev.bestItems },
        quizDone: prev ? prev.quizDone : false,
        quizBonus: prev ? prev.quizBonus : 0,
        quizCorrect: prev ? prev.quizCorrect : false,
        goldenFound: Boolean((prev && prev.goldenFound) || state.goldenCanFoundThisPhase),
        improvedLastRun: Boolean(prev && isBetter && state.phaseScore > prev.bestScore),
      };

      // Reconsolida o placar global garantindo que só vale a MELHOR passagem de cada fase!
      const consolidated = computeConsolidatedScoreUpTo(-1);
      state.score = consolidated.total;
      state.recyclablesCollected = consolidated.rec;
      state.organicsCollected = consolidated.org;
      state.itemsCollected = consolidated.rec + consolidated.org;
      state.goldenCansFound = consolidated.golden;
      state.phaseStars[idx] = state.phaseRecords[idx].bestStars;

      state.mode = 'celebrate';
      state.celebrateTimer = 1.45;
      state.entities = [];
      state.platforms = [];
      state.surpriseBlocks = [];
      state.checkpointFlag = null;
      state.popups = [];
      state.aerialWarnings = [];
      resetHeroPosition();
      clearInputs();
      state.bannerTitle = '🎉 FASE SUPERADA!';
      state.bannerSub = `${'⭐'.repeat(attemptStars)} ${window.GAME_CONFIG.phases[idx].name}`;
      state.bannerTimer = 1.45;
      spawnVfx('confetti', W / 2, 160, 160, 0.9);
      window.SoundFX.phaseClear();
      vibrate([35, 30, 55]);
      notifyHud();
      return;
    }

    if (state.mode === 'boss' && state.elapsed >= state.duration) {
      state.mode = 'boss_timeout';
      state.timeoutTauntTimer = 0;
      state.entities = [];
      state.aerialWarnings = [];
      state.boss.pendingThrow = null;
      state.boss.burstQueue = [];
      state.bannerTitle = '⏱️ TEMPO ESGOTADO!';
      state.bannerSub = 'O Chefão escapou por pouco — seus pontos contam no ranking!';
      state.bannerTimer = 1.2;
      window.SoundFX.bossGrow();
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
      state.bossScoreGained += 250 + timeBonus;
    } else {
      state.bossDefeated = false;
      const partial = Math.max(0, segmentsRemoved * 30);
      state.bossPartialBonus = partial;
      state.score += partial;
      state.bossScoreGained += partial;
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

    const isBossMode = state.mode === 'boss' || state.mode === 'boss_capture' || state.mode === 'boss_timeout';
    const bgType = isBossMode ? 'boss' : window.GAME_CONFIG.phases[state.phaseIndex].bgType;
    const phaseProgress = state.duration > 0 ? Math.min(1, state.elapsed / state.duration) : 0;

    window.Sprites.drawBackground(
      ctx, bgType, W, H, GROUND_Y, state.scrollX, state.animTime,
      state.subZone, phaseProgress, state.currentSpeedMult || 1
    );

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

    if (isBossMode) {
      const capProg = state.mode === 'boss_capture' ? Math.min(1, state.captureTimer / 1.4) : 0;
      window.Sprites.drawBoss(ctx, state.boss.x, state.boss.y, state.boss.w, state.boss.h, state.animTime, state.boss.hitFlash, {
        hpHalfPoints: state.boss.hpHalfPoints,
        maxHalfPoints: state.boss.maxHalfPoints,
        segments: state.boss.segments,
        act: state.boss.act,
        animState: state.boss.animState,
        weakSpotOpen: state.boss.weakSpotOpen,
        captureProgress: capProg,
        bossScale: state.boss.scale,
      });

      if (state.mode === 'boss') {
        window.Sprites.drawTugOfWarHud(
          ctx, W, state.boss.heroForceLevel, state.boss.heroForceSteps, state.boss.scale, state.animTime
        );
      }
    }

    // Entidades das 3 frações + sombras de contato no chão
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
        window.Sprites.drawObstacle(ctx, ent.type, ent.x, ent.y, ent.size, state.animTime, Boolean(ent.rolling));
      }
    }

    // Telegrafia + linha de trajetória no Chefão
    if (state.mode === 'boss' && state.boss.telegraphTimer > 0 && state.boss.pendingThrow) {
      const pt = state.boss.pendingThrow;
      const blink = Math.floor(state.animTime * 16) % 2 === 0;
      const tx = state.boss.x - 18;
      const ty = pt.targetY + ITEM_SIZE / 2;

      ctx.save();
      const lineCol = pt.kind === 'collectible'
        ? 'rgba(250, 204, 21, 0.72)'
        : pt.kind === 'organic'
        ? 'rgba(34, 197, 94, 0.72)'
        : 'rgba(220, 38, 38, 0.72)';
      ctx.strokeStyle = lineCol;
      ctx.lineWidth = 3;
      ctx.setLineDash([10, 8]);
      ctx.beginPath();
      ctx.moveTo(tx, ty);
      ctx.lineTo(HERO_X + HERO_W / 2, ty);
      ctx.stroke();
      ctx.setLineDash([]);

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
      if (b.isSuper || b.isCrit) {
        const rad = b.isSuper ? 50 : 38;
        const grad = ctx.createRadialGradient(0, 0, 4, 0, 0, rad);
        grad.addColorStop(0, b.isSuper ? 'rgba(250, 204, 21, 0.96)' : 'rgba(250, 204, 21, 0.85)');
        grad.addColorStop(1, 'rgba(250, 85, 29, 0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(0, 0, rad, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.rotate(b.angle);
      const sz = b.isSuper ? 68 : 56;
      if (b.itemKind === 'organic') {
        window.Sprites.drawOrganic(ctx, b.itemType || 'banana', -sz / 2, -sz / 2, sz, state.animTime);
      } else {
        window.Sprites.drawCollectible(ctx, b.itemType || 'latinha', -sz / 2, -sz / 2, sz, state.animTime);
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

    // Herói
    const celebrating = state.mode === 'celebrate' || state.mode === 'boss_capture';
    const isJumping = !celebrating && !state.hero.onPlatform && state.hero.y < GROUND_Y - HERO_H - 2;
    const isDucking = !celebrating && !isBossMode && (duckHeld || state.hero.duckTimer > 0) && !isJumping && !state.hero.onPlatform;
    const critReady = isHeroCriticalReady();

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
      forceLevel: state.mode === 'boss' ? state.boss.heroForceLevel : 0,
      criticalReady: critReady,
    });

    // Mascote Beija-flor guia desenhado SEMPRE À FRENTE do herói e de todos os objetos!
    window.Sprites.drawBeijaFlor(ctx, state.bird, state.animTime);

    if (state.mode === 'boss' && state.boss.heldItem) {
      ctx.save();
      const bx = state.hero.x + HERO_W / 2;
      const by = state.hero.y - 20 + Math.sin(state.animTime * 10) * 3;
      const isSuper = state.boss.heroForceLevel >= 3;
      ctx.fillStyle = isSuper ? '#1B198C' : critReady ? '#CA8A04' : '#273E24';
      ctx.strokeStyle = isSuper || critReady ? '#FACC15' : (state.boss.heldKind === 'organic' ? '#22C55E' : '#C8CE4A');
      ctx.lineWidth = 2.5;
      const pillW = isSuper || critReady ? 142 : 114;
      ctx.beginPath();
      ctx.roundRect(bx - pillW / 2, by - 14, pillW, 26, 999);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#FFFDE8';
      ctx.font = '800 11.5px "Plus Jakarta Sans", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const lbl = isSuper
        ? '⚡ SUPER LANCE!'
        : critReady
        ? '✨ LANCE CRÍTICO!'
        : state.boss.heldKind === 'organic'
        ? '🍌 LANCE!'
        : '♻️ LANCE 2×!';
      ctx.fillText(lbl, bx, by - 1);
      ctx.restore();
    }

    // VFX oficiais + partículas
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
      ctx.font = '400 18px "Anton", Impact, sans-serif';
      const tw = ctx.measureText(pop.text).width;
      const pw = tw + 22;
      const ph = 30;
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

    // Banner COMPACTO e translúcido no topo extremo (NUNCA cobre herói, rejeitos ou ação!)
    if (state.bannerTimer > 0) {
      const alpha = Math.min(1, state.bannerTimer * 1.5);
      const bw = Math.min(W - 24, 460);
      const bh = 52;
      const by = isBossMode && state.mode === 'boss' ? 40 : 8;
      ctx.save();
      ctx.globalAlpha = alpha * 0.88;
      ctx.fillStyle = 'rgba(39, 62, 36, 0.90)';
      ctx.beginPath();
      ctx.roundRect(W / 2 - bw / 2, by, bw, bh, 14);
      ctx.fill();
      ctx.strokeStyle = '#C8CE4A';
      ctx.lineWidth = 2.5;
      ctx.stroke();

      ctx.globalAlpha = alpha;
      ctx.fillStyle = '#FFFDE8';
      ctx.font = `400 ${isPortraitMode ? 17 : 21}px "Anton", Impact, sans-serif`;
      ctx.textAlign = 'center';
      ctx.fillText(state.bannerTitle, W / 2, by + 23);

      ctx.fillStyle = '#C8CE4A';
      ctx.font = `700 ${isPortraitMode ? 11 : 12.5}px "Plus Jakarta Sans", sans-serif`;
      ctx.fillText(state.bannerSub, W / 2, by + 42);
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
      duration: state.duration,
      elapsed: Number(state.elapsed.toFixed(2)),
      phaseActiveTime: Number(state.phaseActiveTime.toFixed(2)),
      speed: state.speed,
      speedMult: Number((state.currentSpeedMult || 1).toFixed(2)),
      subZone: state.subZone,
      score: state.score,
      phaseScore: state.phaseScore,
      lives: state.lives,
      birdSaveAvailable: state.birdSaveAvailable,
      recyclables: state.recyclablesCollected,
      organics: state.organicsCollected,
      compostCharge: state.compostCharge,
      compostTimer: Number(state.compostTimer.toFixed(2)),
      compostShield: state.compostShield,
      checkpointReached: state.checkpointReached,
      bannerTitle: state.bannerTitle,
      hero: {
        x: Math.round(state.hero.x),
        y: Math.round(state.hero.y),
        vy: Math.round(state.hero.vy),
        jumpsUsed: state.hero.jumpsUsed,
        superJumping: state.hero.superJumping,
        isDucking,
      },
      bird: {
        x: Math.round(state.bird.x),
        y: Math.round(state.bird.y),
        size: state.bird.size,
        aheadOfHero: state.bird.x > state.hero.x,
        callout: state.bird.callout,
      },
      clearanceAboveDuckHeadPx: Math.round((GROUND_Y - HERO_H * 0.58) - aerialBottom),
      clearanceAboveHitboxPx: Math.round(hbY - aerialBottom),
      boss: {
        act: state.boss.act,
        hpHalfPoints: state.boss.hpHalfPoints,
        maxHalfPoints: state.boss.maxHalfPoints,
        segments: state.boss.segments,
        scale: Number(state.boss.scale.toFixed(3)),
        targetScale: Number(state.boss.targetScale.toFixed(3)),
        heroForceLevel: state.boss.heroForceLevel,
        heroForceSteps: state.boss.heroForceSteps,
        animState: state.boss.animState,
        heldItem: state.boss.heldItem,
        heldKind: state.boss.heldKind,
        criticalReady: isHeroCriticalReady(),
        lidSlammed: state.lidSlammed,
        captureTimer: Number(state.captureTimer.toFixed(2)),
      },
      phaseRecords: state.phaseRecords,
      sessionStats: getSessionStats(),
    };
  }

  return {
    init,
    startSession,
    pause,
    resume,
    isPaused,
    isActiveGameplay,
    stop,
    applyQuizResult,
    replayCurrentPhase,
    advanceAfterPhaseResult,
    getNextStageIndex,
    getPhaseRecord,
    getSessionStats,
    triggerJumpStart,
    triggerJumpEnd,
    triggerDuckStart,
    triggerDuckEnd,
    triggerDuck,
    triggerThrowBin,
    debugInspect,
    _startBossForTest: startBoss,
    _loadPhaseForTest: loadPhase,
  };
})();
