/**
 * Motor 2D — Missão Recicla: Localiza Urbanismo (Rodada 9)
 * - Nova estrutura: 4 fases (50/45/45/55s) + Super Chefão (100s / 14 segmentos = 28 meios-pontos)
 *   F1 Coleta Interna (Sede) -> F2A Coleta Externa (Rua) -> F2B Transporte (Dentro do Caminhão) -> F3 Triagem (Galpão + Esteira) -> Chefão!
 * - Novos obstáculos físicos distintos dos itens em todas as fases (ensino pelo Beija-flor na 1ª aparição, sem tirar coração na 1ª vez)
 * - Fase 2B Dentro do Caminhão: pilha crescendo, balde na parede, Curva/Freio/Lombada telegrafados e bônus Carga Completa +150
 * - Fase 3 Triagem na Esteira (~20s centrais): 3 baias tocáveis (♻️/🍌/🗑️), ritmo crescente, sem perda de coração, Triagem Perfeita +120
 * - Chefão mais difícil: 28 meios-pontos / 100s, Super Lançamento +1 meio-ponto (não dobra dano), Escudo de Saco no Ato 2, Chuva de Rejeito no Ato 3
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
        if (state.sorting) state.sorting.zoneX = Math.round(W * 0.42);
      }
    });
    bindControls();
  }

  let touchStartX = null;

  function bindControls() {
    window.addEventListener('keydown', (e) => {
      if (!state || state.paused || state.mode === 'idle' || state.mode === 'celebrate' || state.mode === 'boss_capture' || state.mode === 'boss_timeout') return;

      if (state.mode === 'truck') {
        if (e.code === 'ArrowLeft' || e.code === 'KeyA') {
          e.preventDefault();
          if (!e.repeat) triggerTruckLane(-1);
        } else if (e.code === 'ArrowRight' || e.code === 'KeyD') {
          e.preventDefault();
          if (!e.repeat) triggerTruckLane(1);
        } else if (e.code === 'Escape' || e.code === 'KeyP') {
          e.preventDefault();
          if (callbacks.onRequestPause) callbacks.onRequestPause('manual');
        }
        return;
      }

      if (state.mode === 'sorting') {
        if (e.code === 'Digit1' || e.code === 'ArrowLeft' || e.code === 'KeyA') {
          e.preventDefault();
          triggerSortBin('reciclavel');
        } else if (e.code === 'Digit2' || e.code === 'ArrowDown' || e.code === 'KeyS') {
          e.preventDefault();
          triggerSortBin('organico');
        } else if (e.code === 'Digit3' || e.code === 'ArrowRight' || e.code === 'KeyD') {
          e.preventDefault();
          triggerSortBin('rejeito');
        } else if (e.code === 'Escape' || e.code === 'KeyP') {
          e.preventDefault();
          if (callbacks.onRequestPause) callbacks.onRequestPause('manual');
        }
        return;
      }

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
      if (!state || state.paused || state.mode === 'idle' || state.mode === 'celebrate' || state.mode === 'boss_capture' || state.mode === 'boss_timeout' || state.mode === 'sorting') return;
      e.preventDefault();
      window.SoundFX.unlock();
      const t = e.touches[0];
      if (state.mode === 'truck') {
        const rect = canvas.getBoundingClientRect();
        touchStartX = t.clientX;
        const relX = (t.clientX - rect.left) / Math.max(1, rect.width);
        triggerTruckLane(relX < 0.5 ? -1 : 1);
        return;
      }
      touchStartY = t.clientY;
      touchSwipedDown = false;
      triggerJumpStart();
    }, { passive: false });

    canvas.addEventListener('touchmove', (e) => {
      if (!state || state.paused || state.mode === 'sorting') return;
      if (state.mode === 'truck') {
        if (touchStartX === null) return;
        e.preventDefault();
        const dx = e.touches[0].clientX - touchStartX;
        if (Math.abs(dx) > 36) {
          triggerTruckLane(dx < 0 ? -1 : 1);
          touchStartX = e.touches[0].clientX;
        }
        return;
      }
      if (touchStartY === null) return;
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
      touchStartX = null;
    });

    canvas.addEventListener('mousedown', (e) => {
      if (!state || state.paused || state.mode === 'idle' || state.mode === 'celebrate' || state.mode === 'boss_capture' || state.mode === 'boss_timeout' || state.mode === 'sorting') return;
      if (e.button !== 0) return;
      window.SoundFX.unlock();
      if (state.mode === 'truck') {
        const rect = canvas.getBoundingClientRect();
        const relX = (e.clientX - rect.left) / Math.max(1, rect.width);
        triggerTruckLane(relX < 0.5 ? -1 : 1);
        return;
      }
      triggerJumpStart();
    });
    window.addEventListener('mouseup', () => {
      jumpHeld = false;
      duckHeld = false;
    });
  }

  function triggerTruckLane(dir) {
    if (!state || state.paused || state.mode !== 'truck' || !state.topDown) return false;
    const td = state.topDown;
    const next = Math.max(0, Math.min(2, td.lane + (dir < 0 ? -1 : 1)));
    if (next === td.lane) return false;
    td.lane = next;
    state.idleTime = 0;
    state.activeActionTimer = 2.0;
    window.SoundFX.laneSwitch();
    vibrate(10);
    return true;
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
    if (!state || state.paused || state.mode === 'celebrate' || state.mode === 'boss' || state.mode === 'boss_capture' || state.mode === 'boss_timeout' || state.mode === 'sorting' || state.mode === 'truck') return;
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

  // =========================================================================
  // ETAPA DEDICADA DE TRIAGEM NA ESTEIRA (60 SEGUNDOS · +30 × 1/2/3 · META 25+)
  // =========================================================================
  function spawnSortingItem() {
    const s = state.sorting;
    const roll = Math.random();
    let fraction, type;
    if (roll < 0.44) {
      fraction = 'reciclavel';
      type = randCollectible();
    } else if (roll < 0.74) {
      fraction = 'organico';
      type = randOrganic();
    } else {
      fraction = 'rejeito';
      type = Math.random() < 0.55 ? 'rejeito' : 'pilha';
    }
    s.items.push({
      id: ++s.nextId,
      fraction,
      type,
      x: W + 34,
    });
  }

  function startDedicatedSortingStage() {
    if (!state) return;
    clearTransientEffects();
    clearInputs();
    const cfg = window.GAME_CONFIG.phases[3] || {};
    const dur = cfg.sortingDurationSec || 60;
    state.mode = 'sorting';
    state.paused = false;
    state.subZone = 1;
    state.sorting = {
      elapsed: 0,
      duration: dur,
      maxScore: cfg.sortingMaxScore || 1600,
      zoneX: Math.round(W * 0.44),
      beltSpeed: isPortraitMode ? 120 : 155,
      spawnTimer: 0.45,
      items: [],
      flying: [],
      nextId: 0,
      correct: 0,
      errors: 0,
      streak: 0,
      bestStreak: 0,
      pointsGained: 0,
      sortAnimTimer: 0,
      perfectCelebration: 0,
      done: false,
    };
    spawnSortingItem();
    state.bird.x = Math.round(W * 0.44);
    state.bird.y = Math.round(H * 0.36);
    state.bird.callout = 'SEPARE! ♻️';
    state.bird.calloutTimer = 2.0;
    lastTs = performance.now();
    if (!rafId) scheduleLoop();
    notifyHud();
  }

  function triggerSortBin(chosenFraction) {
    if (!state || state.paused || state.mode !== 'sorting' || !state.sorting) return false;
    const s = state.sorting;
    if (s.items.length === 0) return false;

    let targetIdx = 0;
    let bestDist = Infinity;
    for (let i = 0; i < s.items.length; i++) {
      const d = Math.abs(s.items[i].x - s.zoneX);
      if (s.items[i].x < W + 6 && d < bestDist) {
        bestDist = d;
        targetIdx = i;
      }
    }
    const it = s.items[targetIdx];
    if (!it || it.x > W + 16) return false;

    const beltMidY = Math.round(H * (isPortraitMode ? 0.50 : 0.48)) + Math.round((isPortraitMode ? 68 : 74) * 0.34);
    s.sortAnimTimer = 0.25;
    s.lastSortedBin = chosenFraction;
    const tx = chosenFraction === 'reciclavel' ? W * 0.19 : chosenFraction === 'organico' ? W * 0.50 : W * 0.81;
    const ty = H - 56;

    if (it.fraction === chosenFraction) {
      s.correct += 1;
      s.streak += 1;
      if (s.streak > s.bestStreak) s.bestStreak = s.streak;

      const mult = s.streak >= 10 ? 3 : s.streak >= 5 ? 2 : 1;
      const rawPts = 30 * mult;
      const pts = Math.min(rawPts, Math.max(0, s.maxScore - s.pointsGained));
      s.pointsGained += pts;
      state.score += pts;
      state.sortingScoreGained = (state.sortingScoreGained || 0) + pts;

      if (it.fraction === 'reciclavel') {
        state.recyclablesCollected += 1;
        state.itemsCollected += 1;
        state.sortingRecyclablesGained = (state.sortingRecyclablesGained || 0) + 1;
      } else if (it.fraction === 'organico') {
        state.organicsCollected += 1;
        state.itemsCollected += 1;
        state.sortingOrganicsGained = (state.sortingOrganicsGained || 0) + 1;
      }

      if (s.correct >= 25 && s.errors <= 2) {
        s.perfectCelebration = 1.5;
      }

      s.flying.push({
        fraction: it.fraction,
        type: it.type,
        sx: it.x,
        sy: beltMidY,
        tx,
        ty,
        t: 0,
        wrong: false,
      });
      s.items.splice(targetIdx, 1);

      spawnVfx('sparkle', it.x, beltMidY, 68, 0.35);
      const popLbl = mult >= 3 ? `+${pts} 💥3×!` : mult === 2 ? `+${pts} 🔥2×!` : `+${pts} ✓`;
      addPopup(it.x, beltMidY - 26, popLbl, mult >= 2 ? '#FACC15' : '#C8CE4A', '#273E24');
      window.SoundFX.sortCorrect(s.streak);
      vibrate(12);
    } else {
      s.errors += 1;
      s.streak = 0;
      s.flying.push({
        fraction: it.fraction,
        type: it.type,
        sx: it.x,
        sy: beltMidY,
        tx,
        ty,
        t: 0,
        wrong: true,
      });
      s.items.splice(targetIdx, 1);

      const rightName = it.fraction === 'reciclavel' ? '♻️ RECICLÁVEL' : it.fraction === 'organico' ? '🍌 COMPOSTAGEM' : '🗑️ REJEITO';
      addPopup(s.zoneX, beltMidY - 26, `ERA ${rightName}! (seq. zerada)`, '#FCA5A5', '#991B1B');
      window.SoundFX.sortRetry();
      vibrate(22);
    }
    notifyHud();
    return true;
  }

  function finishSortingStage() {
    const s = state.sorting;
    if (!s || s.done) return;
    s.done = true;
    state.paused = true;
    window.SoundFX.whistle();

    const isPerfect = s.correct >= 25 && s.errors <= 2;
    let perfectBonus = 0;
    if (isPerfect) {
      perfectBonus = Math.min(200, Math.max(0, s.maxScore - s.pointsGained));
      s.pointsGained += perfectBonus;
      state.score += perfectBonus;
      state.sortingScoreGained = (state.sortingScoreGained || 0) + perfectBonus;
    }

    const rec3 = state.phaseRecords[3];
    if (rec3 && s.correct >= 25) {
      rec3.bestStars = Math.max(rec3.bestStars || 1, 3);
    }

    state.sortingActiveTime = (state.sortingActiveTime || 0) + Math.round(s.elapsed);
    const summary = {
      correct: s.correct,
      errors: s.errors,
      bestStreak: s.bestStreak,
      points: s.pointsGained,
      isPerfect,
      perfectBonus,
      totalScore: state.score,
    };
    state.sortingSummary = summary;
    clearTransientEffects();
    notifyHud();

    if (callbacks.onSortingFinished) {
      callbacks.onSortingFinished(summary);
    }
  }

  // =========================================================================
  // CHEFÃO — FORÇA, CRÍTICO COM RESISTÊNCIA ANTI-SPAM, ESCUDO (ATO 2) & CHUVA (ATO 3)
  // =========================================================================
  function isHeroCriticalReady() {
    if (!state || state.mode !== 'boss' || !state.boss.heldItem) return false;
    if (state.boss.bagShieldTimer > 0) return false;
    if (state.boss.critCooldown > 0) return false;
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
        addPopup(state.hero.x + 48, state.hero.y - 26, '⚡ FORÇA TOTAL! SUPER +1 HP!', '#FACC15', '#1B198C');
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
    const baseByHp = 0.55 + hpRatio * 0.60;
    const actFloor = b.act === 1 ? 0.90 : b.act === 2 ? 0.72 : 0.55;
    b.targetScale = Math.max(actFloor, Math.min(1.30, baseByHp + b.momentumBoost));
  }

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
    const rawCrit = atJumpApex || onArenaPlat || hittingWeakSpot;
    // Anti-spam (Prompt Final B): o crítico é decidido no lançamento. O 1º lançamento
    // no brilho reserva o cooldown de 5.5s; lançamentos seguidos viram dano normal.
    const critAllowed = (state.boss.critCooldown || 0) <= 0;
    const isCrit = rawCrit && critAllowed;
    const critBlocked = rawCrit && !critAllowed;
    if (isCrit) state.boss.critCooldown = 5.5;

    // Super Lançamento (Nível 3): NÃO dobra mais o dano! Soma +1 meio-ponto + muitos pontos!
    const isSuper = state.boss.heroForceLevel >= 3;
    if (isSuper) {
      state.boss.heroForceLevel = 0;
      state.boss.heroForceSteps = 0;
      state.boss.superThrowsLanded += 1;
    }

    const throwDuration = isSuper ? 0.34 : state.boss.heroForceLevel >= 2 ? 0.38 : 0.45;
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
      critBlocked,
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
    const numPhases = window.GAME_CONFIG.phases.length;

    state = {
      mode: 'phase',
      paused: false,
      heroId: resolvedHero,
      phaseIndex: 0,
      phaseRecords: Array(numPhases).fill(null),
      score: 0,
      scoreAtPhaseStart: 0,
      recyclablesAtPhaseStart: 0,
      organicsAtPhaseStart: 0,
      phaseScore: 0,
      phaseRecyclables: 0,
      phaseOrganics: 0,
      phaseActiveTime: 0,
      phaseItems: emptyPhaseItems(),
      phaseStars: Array(numPhases).fill(0),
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
      seenObstacles: new Set(),
      firstPuddleSlipped: false,
      fastBeltTimer: 0,
      quizCorrect: 0,
      quizTotal: 0,
      bossDefeated: false,
      bossPartialBonus: 0,
      bossWarmed: false,
      animTime: 0,
      scrollX: 0,
      elapsed: 0,
      duration: 50,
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
      truck: {
        pileCount: 0,
        pileTarget: 16,
        eventTimer: 6.0,
        pendingEvent: null,
        pendingCountdown: 0,
        activeEvent: null,
        activeTimer: 0,
        tiltDeg: 0,
        brakeGlow: 0,
        bumpJolt: 0,
        cargoBonus: 0,
      },
      sorting: null,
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
        segments: 14,
        maxHalfPoints: 28,
        hpHalfPoints: 28,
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
        throwTimer: 0.85,
        burstQueue: [],
        burstDelay: 0,
        consecutiveHazards: 0,
        timeSinceCapturable: 0,
        timeSinceRecyclable: 0,
        weakSpotOpen: false,
        weakSpotTimer: 1.5,
        bagShieldCooldown: 8.5,
        bagShieldTimer: 0,
        rainCooldown: 9.5,
        rainTelegraphTimer: 0,
        rainPendingSpots: [],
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

    state.mode = cfg.isTopDownTruck ? 'truck' : 'phase';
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
    state.fastBeltTimer = 0;
    state.birdSaveAvailable = true;
    state.sorting = null;

    if (cfg.isTopDownTruck) {
      const layout = window.Sprites.getTopDownRoadLayout(W, H);
      state.topDown = {
        lane: 1,
        truckX: layout.lanes[1],
        tiltRad: 0,
        scrollY: 0,
        roadSpeed: 265,
        spawnItemTimer: 0.45,
        spawnObsTimer: 1.4,
        goldenSpawned: 0,
        goldenTimes: [11, 27, 40],
        items: [],
        obstacles: [],
        checkpointBannerY: null,
        invulnTimer: 1.2,
        warnedObsCount: 0,
      };
      state.bird.x = Math.max(28, layout.roadLeft - 14);
      state.bird.y = layout.truckY - 24;
      state.bird.callout = 'SÓ RECICLÁVEL!';
      state.bird.calloutTimer = 2.4;
    } else {
      state.topDown = null;
    }

    state.elapsed = 0;
    state.duration = cfg.durationSec;
    const rawBase = isPortraitMode ? Math.round(cfg.speed * 0.84) : cfg.speed;
    state.baseSpeed = rawBase;
    state.currentSpeedMult = cfg.speedMultStart || 1.0;
    state.speed = Math.round(rawBase * state.currentSpeedMult);
    state.subZone = 0;
    state.lives = 3;
    state.spawnTimer = 0.95;
    state.hazardCooldown = index === 0 ? 2.6 : 1.9;
    state.platformSpawnTimer = index === 0 ? 15.0 : 6.0;
    state.specialTimer = 12.0 + Math.random() * 4;
    state.breatherTimer = 0;
    state.burstElapsed = 0;

    resetHeroPosition();
    state.hero.invulnTimer = 1.25;
    state.bannerTitle = isReplay ? `🔄 ${cfg.name.toUpperCase()}` : cfg.name.toUpperCase();
    state.bannerSub = cfg.isTopDownTruck
      ? '⬅ / ➡ Desvie de buracos e sacos · Colete SÓ RECICLÁVEIS!'
      : (cfg.subZones ? cfg.subZones[0] : cfg.location);
    state.bannerTimer = 2.2;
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
    state.score = consolidated.total + (state.sortingScoreGained || 0);
    state.recyclablesCollected = consolidated.rec + (state.sortingRecyclablesGained || 0);
    state.organicsCollected = consolidated.org + (state.sortingOrganicsGained || 0);
    state.itemsCollected = state.recyclablesCollected + state.organicsCollected;

    state.mode = 'boss';
    state.elapsed = 0;
    state.bossActiveTime = 0;
    state.bossScoreGained = 0;
    state.bossRecyclablesGained = 0;
    state.bossOrganicsGained = 0;
    state.duration = bCfg.durationSec || 100;
    state.speed = 230;
    state.lives = 3;
    state.birdSaveAvailable = true;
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
      segments: bCfg.segments || 16,
      maxHalfPoints: bCfg.maxHalfPoints || 32,
      hpHalfPoints: bCfg.maxHalfPoints || 32,
      maxScore: bCfg.maxScore || 1800,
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
      throwTimer: 0.8,
      burstQueue: [],
      burstDelay: 0,
      consecutiveHazards: 0,
      timeSinceCapturable: 0,
      timeSinceRecyclable: 0,
      weakSpotOpen: false,
      weakSpotTimer: 1.5,
      critCooldown: 0,
      bagShieldCooldown: 7.5,
      bagShieldTimer: 0,
      rainCooldown: 7.5,
      rainTelegraphTimer: 0,
      rainPendingSpots: [],
      arenaPlatform: null,
      lostTimeBonus: false,
      hitsLanded: 0,
      critsLanded: 0,
      hitFlash: 0,
    };

    state.captureTimer = 0;
    state.timeoutTauntTimer = 0;
    state.lidSlammed = false;
    state.bannerTitle = 'ATO 1 · CABO DE GUERRA (16 SEG)!';
    state.bannerSub = '♻️ destrói o dobro! Acerte no brilho p/ CRÍTICO!';
    state.bannerTimer = 2.6;
    state.paused = false;
    window.SoundFX.bossRoar();
    lastTs = performance.now();
    if (!rafId) scheduleLoop();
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
      (state.mode === 'phase' || state.mode === 'truck' || state.mode === 'sorting' || state.mode === 'boss')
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
    if (rec && rec.quizDone) return;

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
    const totalActiveTime = Math.round(consolidated.activeSec + (state.sortingActiveTime || 0) + (state.bossActiveTime || 0));
    const totalRec = consolidated.rec + (state.sortingRecyclablesGained || 0) + (state.bossRecyclablesGained || 0);
    const totalOrg = consolidated.org + (state.sortingOrganicsGained || 0) + (state.bossOrganicsGained || 0);
    const phaseHeartsStars = state.phaseRecords.reduce((acc, r) => acc + (r ? r.bestStars : 0), 0);
    const totalHearts = phaseHeartsStars + (state.bossDefeated ? Math.max(0, state.lives) : 0);
    const finalScore = Math.max(
      state.score,
      consolidated.total + (state.sortingScoreGained || 0) + (state.bossScoreGained || 0)
    );
    const tiers = (window.GAME_CONFIG && window.GAME_CONFIG.starTiers) || [
      { stars: 1, minScore: 0 },
      { stars: 2, minScore: 1200 },
      { stars: 3, minScore: 2500 },
      { stars: 4, minScore: 3800 },
      { stars: 5, minScore: 5200 },
    ];
    let matchStars = 1;
    for (const t of tiers) {
      if (finalScore >= t.minScore) matchStars = t.stars;
    }

    return {
      score: finalScore,
      itemsCollected: totalRec + totalOrg,
      recyclablesCollected: totalRec,
      organicsCollected: totalOrg,
      goldenCans: consolidated.golden,
      sortingSummary: state.sortingSummary || null,
      sortingScore: state.sortingScoreGained || 0,
      bossDefeated: state.bossDefeated,
      bossPartialBonus: state.bossPartialBonus,
      bossCrits: state.boss ? state.boss.critsLanded : 0,
      bossSuperThrows: state.boss ? state.boss.superThrowsLanded : 0,
      quizCorrect: state.quizCorrect,
      quizTotal: state.quizTotal,
      heroId: state.heroId,
      stars: matchStars,
      maxStars: window.GAME_CONFIG.maxStars || 5,
      phaseStars: state.phaseRecords.map((r) => (r ? r.bestStars : 0)),
      heartsRemaining: totalHearts,
      totalTimeSec: totalActiveTime,
    };
  }

  function notifyHud() {
    if (!callbacks.onHudUpdate || !state) return;
    const isBoss = state.mode === 'boss' || state.mode === 'boss_capture' || state.mode === 'boss_timeout';
    const isSorting = state.mode === 'sorting';
    const isTruck = state.mode === 'truck';
    const progress = isBoss
      ? (state.boss.maxHalfPoints - state.boss.hpHalfPoints) / state.boss.maxHalfPoints
      : isSorting && state.sorting
      ? Math.min(1, state.sorting.elapsed / state.sorting.duration)
      : state.mode === 'celebrate'
      ? 1
      : Math.min(1, state.elapsed / state.duration);
    const cfg = window.GAME_CONFIG.phases[state.phaseIndex];
    const subLabel = cfg && cfg.subZones ? cfg.subZones[state.subZone] : '';
    const kmStr = isTruck ? `${(progress * 8.0).toFixed(1).replace('.', ',')} km` : '';
    const label = isBoss
      ? `CHEFÃO ATO ${state.boss.act}`
      : isSorting
      ? 'TRIAGEM NA ESTEIRA (60s)'
      : isTruck
      ? `CAMINHÃO DA COLETA · ${kmStr}`
      : `${cfg.name}${subLabel ? ` · ${subLabel}` : ''}`;

    const timeLeft = isSorting && state.sorting
      ? Math.max(0, Math.ceil(state.sorting.duration - state.sorting.elapsed))
      : Math.max(0, Math.ceil(state.duration - state.elapsed));

    callbacks.onHudUpdate({
      score: state.score,
      lives: state.lives,
      birdSaveAvailable: state.birdSaveAvailable,
      recyclables: isTruck ? state.phaseRecyclables : state.recyclablesCollected,
      organics: state.organicsCollected,
      isTopDownTruck: isTruck,
      compostCharge: state.compostCharge,
      compostSec: Math.ceil(state.compostTimer),
      compostShield: state.compostShield,
      goldenCans: state.goldenCansFound,
      progress,
      label,
      mode: state.mode,
      timeLeft,
      bossHpHalfPoints: state.boss.hpHalfPoints,
      bossMaxHalfPoints: state.boss.maxHalfPoints,
      bossSegments: state.boss.segments,
      bossAct: state.boss.act,
      bossHeldItem: state.boss.heldItem,
      bossHeldKind: state.boss.heldKind,
      bossCriticalReady: isHeroCriticalReady(),
      bossCritCooldown: state.boss.critCooldown > 0,
      bossBagShield: state.boss.bagShieldTimer > 0,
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

  function canSpawnHazardAt(spawnX) {
    if (state.hazardCooldown > 0) return false;
    const minGap = Math.max(240, state.speed * 0.90);
    for (const ent of state.entities) {
      if ((ent.kind === 'obstacle' || ent.kind === 'physical') && Math.abs(ent.x - spawnX) < minGap) {
        return false;
      }
    }
    if (state.checkpointFlag && Math.abs(state.checkpointFlag.x - spawnX) < 250) {
      return false;
    }
    return true;
  }

  function getCurrentHazardInterval() {
    const cfg = window.GAME_CONFIG.phases[state.phaseIndex];
    const pct = Math.min(1, state.elapsed / state.duration);
    const startI = cfg.hazardIntervalStart || 3.2;
    const endI = cfg.hazardIntervalEnd || 2.0;
    return startI + (endI - startI) * pct;
  }

  // =========================================================================
  // OBSTÁCULOS FÍSICOS NOVOS POR FASE (sem anel/halo — 1ª aparição não tira coração!)
  // =========================================================================
  function spawnPhysicalObstacle(type, spawnX) {
    const isFirstTime = !state.seenObstacles.has(type);
    state.seenObstacles.add(type);
    const baseSize = ITEM_SIZE;
    let ent = null;
    let teachHint = 'PULA!';

    if (type === 'cone') {
      ent = { kind: 'physical', type, x: spawnX, y: GROUND_Y - 46, w: 42, h: 46, size: 46, vx: -state.speed, vy: 0, action: 'jump' };
      teachHint = 'PULA!';
    } else if (type === 'puddle') {
      ent = { kind: 'physical', type, x: spawnX, y: GROUND_Y - 18, w: 72, h: 18, size: 54, vx: -state.speed, vy: 0, nonLethalSlip: true, action: 'jump' };
      teachHint = 'PULA POÇA!';
    } else if (type === 'cart') {
      ent = { kind: 'physical', type, x: spawnX, y: GROUND_Y - 52, w: 62, h: 52, size: 54, vx: -state.speed * 1.06, vy: 0, action: 'jump' };
      teachHint = 'PULA!';
    } else if (type === 'door') {
      ent = { kind: 'physical', type, x: spawnX, y: GROUND_Y - 68, w: 38, h: 68, size: 54, vx: -state.speed, vy: 0, doorPhase: Math.random() * Math.PI, doorOpenFrac: 0, action: 'jump' };
      teachHint = 'TIMING!';
    } else if (type === 'cone_barricade') {
      ent = { kind: 'physical', type, x: spawnX, y: GROUND_Y - 50, w: 66, h: 50, size: 54, vx: -state.speed, vy: 0, action: 'jump' };
      teachHint = 'PULA!';
    } else if (type === 'manhole') {
      ent = { kind: 'physical', type, x: spawnX, y: GROUND_Y - 18, w: 96, h: 18, size: 64, vx: -state.speed, vy: 0, requiresSuperJump: true, action: 'super' };
      teachHint = 'PULAR 2x!';
    } else if (type === 'bike') {
      const bh = 46;
      const by = getAerialObstacleY(bh);
      state.aerialWarnings.push({ y: by + bh / 2, life: 0.78, maxLife: 0.78 });
      ent = { kind: 'physical', type, x: spawnX + 60, y: by, w: 74, h: bh, size: bh, vx: -state.speed * 1.12, vy: 0, aerial: true, action: 'duck' };
      teachHint = 'ABAIXA!';
    } else if (type === 'branch') {
      const bh = 44;
      const by = getAerialObstacleY(bh);
      state.aerialWarnings.push({ y: by + bh / 2, life: 0.78, maxLife: 0.78 });
      ent = { kind: 'physical', type, x: spawnX + 60, y: by, w: 80, h: bh, size: bh, vx: -state.speed, vy: 0, aerial: true, action: 'duck' };
      teachHint = 'ABAIXA!';
    } else if (type === 'sliding_crate') {
      ent = { kind: 'physical', type, x: spawnX, y: GROUND_Y - 46, w: 48, h: 46, size: 48, vx: -state.speed * 1.14, vy: 0, action: 'jump' };
      teachHint = 'PULA!';
    } else if (type === 'tipping_stack') {
      ent = { kind: 'physical', type, x: spawnX, y: GROUND_Y - 54, w: 54, h: 54, size: 54, vx: -state.speed, vy: 0, action: 'jump' };
      teachHint = 'PULA!';
    } else if (type === 'forklift_low') {
      const fh = 44;
      const fy = getAerialObstacleY(fh);
      state.aerialWarnings.push({ y: fy + fh / 2, life: 0.78, maxLife: 0.78 });
      ent = { kind: 'physical', type, x: spawnX + 60, y: fy, w: 76, h: fh, size: fh, vx: -state.speed * 1.05, vy: 0, aerial: true, action: 'duck' };
      teachHint = 'ABAIXA!';
    } else if (type === 'forklift_high') {
      ent = { kind: 'physical', type, x: spawnX, y: GROUND_Y - 52, w: 68, h: 52, size: 54, vx: -state.speed * 1.05, vy: 0, action: 'jump' };
      teachHint = 'PULA!';
    } else if (type === 'falling_bale') {
      ent = { kind: 'physical', type, x: spawnX + 40, y: 44, w: 54, h: 44, size: 50, vx: -state.speed * 0.92, vy: 0, fallTelegraph: 0.78, action: 'jump' };
      teachHint = 'DESVIE!';
    } else if (type === 'fast_belt') {
      ent = { kind: 'physical', type, x: spawnX, y: GROUND_Y - 12, w: 92, h: 12, size: 60, vx: -state.speed, vy: 0, isTurboBelt: true, action: 'turbo' };
      teachHint = 'TURBO! ⚡';
    } else if (type === 'tipping_bags') {
      ent = { kind: 'physical', type, x: spawnX, y: GROUND_Y - 56, w: 56, h: 56, size: 56, vx: -state.speed, vy: 0, tipAngle: 0, action: 'jump' };
      teachHint = 'PULA!';
    }

    if (!ent) return;
    ent.firstAppearance = isFirstTime;
    ent.teachHint = teachHint;
    state.entities.push(ent);

    if (isFirstTime) {
      state.bird.callout = teachHint;
      state.bird.calloutTimer = 1.8;
    }

    // Arco de coletáveis sobre obstáculos de chão premia o pulo bem feito!
    if (!ent.aerial && !ent.isTurboBelt && type !== 'falling_bale') {
      spawnCollectibleArc(spawnX - 24, false, type === 'manhole');
    }
    state.hazardCooldown = Math.max(1.15, getCurrentHazardInterval() * 0.60);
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
    state.hazardCooldown = Math.max(1.15, getCurrentHazardInterval() * 0.60);
  }

  function spawnRollingHazard(spawnX, speed) {
    const obsSize = ITEM_SIZE - 4;
    state.entities.push({
      kind: 'obstacle',
      type: 'rejeito',
      x: spawnX,
      y: GROUND_Y - obsSize + 2,
      size: obsSize,
      vx: -speed * 1.20,
      vy: 0,
      rolling: true,
    });
    state.hazardCooldown = Math.max(1.15, getCurrentHazardInterval() * 0.60);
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
    state.hazardCooldown = Math.max(1.15, getCurrentHazardInterval() * 0.60);
  }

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
      ['fardos', 'bigbag'], // 2B Caminhão: pilhas altas de caixas/fardos!
      ['esteira', 'fardos'],
    ];
    const pool = stylesByPhase[state.phaseIndex] || ['cacamba', 'fardos'];
    const style = pool[Math.floor(Math.random() * pool.length)];
    const pw = isPortraitMode ? 164 : 196;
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
      state.hazardCooldown = Math.max(1.15, getCurrentHazardInterval() * 0.58);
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

  // =========================================================================
  // FASE 2B — EVENTOS TELEGRAFADOS DENTRO DO CAMINHÃO (CURVA / FREIO / LOMBADA)
  // =========================================================================
  function updateTruckEvents(dt) {
    const tr = state.truck;
    if (tr.brakeGlow > 0) tr.brakeGlow = Math.max(0, tr.brakeGlow - dt * 1.4);
    if (Math.abs(tr.bumpJolt) > 0.2) tr.bumpJolt *= Math.pow(0.08, dt);
    else tr.bumpJolt = 0;

    if (tr.activeEvent) {
      tr.activeTimer -= dt;
      if (tr.activeEvent === 'curve') {
        tr.tiltDeg += (4.5 - tr.tiltDeg) * Math.min(1, dt * 5);
      }
      if (tr.activeTimer <= 0) {
        tr.activeEvent = null;
      }
    } else {
      tr.tiltDeg += (0 - tr.tiltDeg) * Math.min(1, dt * 4);
    }

    if (tr.pendingEvent) {
      tr.pendingCountdown -= dt;
      if (tr.pendingCountdown <= 0) {
        const ev = tr.pendingEvent;
        tr.pendingEvent = null;
        tr.activeEvent = ev;
        tr.activeTimer = 2.6;
        if (ev === 'curve') {
          spawnPlatformWithRoute(W + 40, false);
          spawnPhysicalObstacle('sliding_crate', W + 100);
        } else if (ev === 'brake') {
          tr.brakeGlow = 1.6;
          queueAerialHazard(state.speed * 1.15, 90);
        } else if (ev === 'bump') {
          tr.bumpJolt = -14;
          state.shakeTimer = 0.24;
          spawnCollectibleArc(W + 40, false, true);
          spawnPhysicalObstacle('tipping_stack', W + 110);
        }
        tr.eventTimer = 7.2 + Math.random() * 2.4;
      }
    } else if (state.elapsed > 4.0 && state.elapsed < state.duration - 5.5) {
      tr.eventTimer -= dt;
      if (tr.eventTimer <= 0) {
        const pool = ['curve', 'brake', 'bump'];
        const chosen = pool[Math.floor(Math.random() * pool.length)];
        tr.pendingEvent = chosen;
        tr.pendingCountdown = 0.8; // Aviso exato 0,8s antes com som e Beija-flor!
        window.SoundFX.truckAlert();
        if (chosen === 'curve') {
          state.bannerTitle = '↪️ CURVA À DIREITA!';
          state.bannerSub = 'Piso inclina — pule para a pilha alta e desvie das caixas!';
          state.bird.callout = 'CURVA! ⬆';
        } else if (chosen === 'brake') {
          state.bannerTitle = '🛑 FREIO!';
          state.bannerSub = 'A carga desliza — segure ABAIXAR!';
          state.bird.callout = 'FREIO! 👇';
          tr.brakeGlow = 0.9;
        } else {
          state.bannerTitle = '〰️ LOMBADA!';
          state.bannerSub = 'A carga pula — use PULAR 2x (Super Pulo)!';
          state.bird.callout = 'PULAR 2x!';
        }
        state.bird.calloutTimer = 1.6;
        state.bannerTimer = 1.7;
      }
    }
  }

  function spawnPhaseWave() {
    const spawnX = W + 60;
    const cfg = window.GAME_CONFIG.phases[state.phaseIndex];

    if (state.idleTime > 3.5 && !(state.phaseIndex === 0 && state.elapsed < 10)) {
      spawnCollectibleArc(spawnX, true, false);
      state.spawnTimer = 1.35;
      return;
    }

    // FASE 1 — Ensino progressivo rápido (18s iniciais)
    if (state.phaseIndex === 0 && state.elapsed < 18.0) {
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
        state.bannerTitle = '♻️ COLETA INTERNA (+20 PTS)';
        state.bannerSub = 'Pule os obstáculos e colete recicláveis!';
        state.bannerTimer = 2.0;
        state.spawnTimer = 2.1;
        return;
      }
      if (state.phase1TeachStep === 1) {
        state.phase1TeachStep = 2;
        spawnPhysicalObstacle('cone', spawnX + 10);
        state.spawnTimer = 2.4;
        return;
      }
      if (state.phase1TeachStep === 2) {
        state.phase1TeachStep = 3;
        state.bannerTitle = '⚠️ REJEITO ALTO — ABAIXE!';
        state.bannerSub = 'Segure ABAIXAR para passar livre por baixo!';
        state.bannerTimer = 1.9;
        queueAerialHazard(state.speed * 0.92, 120);
        state.spawnTimer = 2.5;
        return;
      }
      if (state.phase1TeachStep === 3) {
        state.phase1TeachStep = 4;
        state.bannerTitle = '🚀 PULAR 2x = SUPER PULO!';
        state.bannerSub = 'Toque PULAR de novo no ar para pegar o arco alto!';
        state.bannerTimer = 2.1;
        spawnCollectibleArc(spawnX + 20, false, true);
        state.spawnTimer = 2.5;
        return;
      }
      if (state.phase1TeachStep === 4) {
        state.phase1TeachStep = 5;
        spawnOrganicLine(spawnX, 3, false);
        state.bannerTitle = '🍌 ORGÂNICO = COMPOSTAGEM!';
        state.bannerSub = 'Anel verde nunca machuca: 3 orgânicos = bolha protetora 🌱';
        state.bannerTimer = 2.0;
        state.spawnTimer = 2.4;
        return;
      }
      if (state.phase1TeachStep === 5) {
        state.phase1TeachStep = 6;
        state.block1Spawned = true;
        spawnSurpriseBlock(`p${state.phaseIndex}_b1`, false);
        state.spawnTimer = 2.2;
        return;
      }
      state.spawnTimer = 0.8;
      return;
    }

    // Respiro curto (2.8s)
    if (state.breatherTimer > 0) {
      spawnCollectibleArc(spawnX, false, Math.random() < 0.45);
      state.spawnTimer = 1.35;
      return;
    }

    const hazardAllowed = canSpawnHazardAt(spawnX);
    const roll = Math.random();

    // Fase 2B — Dentro do Caminhão (muitos recicláveis deslizando para empilhar + caixas/orgânicos)
    if (cfg.isTruckPhase) {
      if (roll < 0.34) {
        spawnCollectibleArc(spawnX, false, Math.random() < 0.35);
        state.spawnTimer = 1.25;
      } else if (roll < 0.54) {
        spawnOrganicLine(spawnX, 2, false);
        state.spawnTimer = 1.25;
      } else if (roll < 0.78 && hazardAllowed) {
        spawnPhysicalObstacle(Math.random() < 0.55 ? 'sliding_crate' : 'tipping_stack', spawnX);
        state.spawnTimer = 1.48;
      } else if (hazardAllowed) {
        spawnCollectibleArc(spawnX, true, false);
        state.spawnTimer = 1.45;
      } else {
        spawnCollectibleArc(spawnX, false, false);
        state.spawnTimer = 1.20;
      }
      return;
    }

    // Obstáculos físicos exclusivos de cada fase (~42% das ondas quando hazardAllowed!)
    if (hazardAllowed && roll < 0.44) {
      if (state.phaseIndex === 0) {
        const f1Obs = ['cone', 'puddle', 'cart', 'door'];
        spawnPhysicalObstacle(f1Obs[Math.floor(Math.random() * f1Obs.length)], spawnX);
      } else if (state.phaseIndex === 1) {
        const f2aObs = ['cone_barricade', 'manhole', 'bike', 'branch'];
        if (Math.random() < 0.25) {
          spawnRollingHazard(spawnX + 20, state.speed);
          spawnCollectibleArc(spawnX - 10, false, false);
        } else {
          spawnPhysicalObstacle(f2aObs[Math.floor(Math.random() * f2aObs.length)], spawnX);
        }
      } else {
        const f3Obs = ['forklift_low', 'forklift_high', 'falling_bale', 'fast_belt', 'tipping_bags'];
        spawnPhysicalObstacle(f3Obs[Math.floor(Math.random() * f3Obs.length)], spawnX);
      }
      state.spawnTimer = 1.45;
      return;
    }

    if (roll < 0.62) {
      spawnCollectibleArc(spawnX, hazardAllowed, false);
      state.spawnTimer = 1.35;
    } else if (roll < 0.78) {
      spawnOrganicLine(spawnX, 2, Math.random() < 0.4);
      state.spawnTimer = 1.30;
    } else if (roll < 0.90) {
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
      state.spawnTimer = 1.45;
    } else if (hazardAllowed) {
      if (Math.random() < 0.55) {
        queueAerialHazard(state.speed, 110);
      } else {
        spawnArcBattery(spawnX, state.speed);
      }
      state.spawnTimer = 1.48;
    } else {
      spawnCollectibleArc(spawnX, false, false);
      state.spawnTimer = 1.25;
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
        state.bannerSub = 'Bolha verde protege de 1 golpe + orgânicos valem 2×!';
        state.bannerTimer = 2.2;
      } else {
        addPopup(state.hero.x + 36, state.hero.y - 24, '🌱 COMPOSTAGEM ATIVA!', '#86EFAC', '#14532D');
      }
    }
  }

  // =========================================================================
  // CHEFÃO MAIS DIFÍCIL — 14 SEGMENTOS (28 MEIOS-PONTOS), 100s, ESCUDO & CHUVA
  // =========================================================================
  function getBossActParams(act) {
    const rushMult = state.boss && state.boss.scale >= 1.24 ? 0.90 : 1.0;
    // Cadência ~15% mais rápida por ato em relação à Rodada 8!
    if (act === 1) {
      return { telegraph: 0.54 * rushMult, cadence: 1.18, capturableProb: 0.64, highProb: 0.42, speedMult: 1.04, breather: 0 };
    }
    if (act === 2) {
      return { telegraph: 0.42 * rushMult, cadence: 0.94, capturableProb: 0.58, highProb: 0.52, speedMult: 1.18, breather: 0 };
    }
    return { telegraph: 0.35 * rushMult, cadence: 0.76, capturableProb: 0.55, highProb: 0.58, speedMult: 1.28, breather: 0.95 };
  }

  function buildBossShot(params, forceCapturable = null, forceRecyclableArg = false) {
    const needItem = !state.boss.heldItem;
    let isCapturable;
    if (forceCapturable !== null) {
      isCapturable = forceCapturable;
    } else if (state.boss.consecutiveHazards >= 2 || state.boss.timeSinceCapturable >= 2.2) {
      // Abastecimento justo garantido: capturável a cada <= 2,5s!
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
      // Reciclável garantido a cada <= 5s e proporção >= 62%!
      const forceRec = forceRecyclableArg || state.boss.timeSinceRecyclable >= 4.2;
      const isRecyclable = forceRec || Math.random() < 0.65;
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
      const capFirst = state.boss.timeSinceCapturable >= 2.0 ? true : Math.random() < 0.58;
      state.boss.pendingThrow = buildBossShot(params, capFirst);
      state.boss.burstQueue = [buildBossShot(params, !capFirst)];
    } else if (state.boss.act === 3) {
      // Rajadas duplas claras no Ato 3
      const s1 = buildBossShot(params, state.boss.timeSinceCapturable >= 2.0 ? true : null);
      const s2 = buildBossShot(params, !s1.isCapturable ? true : null);
      state.boss.pendingThrow = s1;
      state.boss.burstQueue = [s2];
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
      state.boss.stateTimer = 0.34;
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

  // Ato 3: CHUVA DE REJEITO (4 rejeitos escalonados com pressão real de desvio + reciclável garantido!)
  function triggerBossRejectRain() {
    const b = state.boss;
    const spots = [
      HERO_X + HERO_W * 0.15,
      HERO_X + (isPortraitMode ? 74 : 128),
      HERO_X + (isPortraitMode ? 142 : 240),
      HERO_X + (isPortraitMode ? 205 : 340),
    ];
    b.rainPendingSpots = spots;
    b.rainTelegraphTimer = 0.72;
    b.animState = 'roar';
    b.stateTimer = 0.65;
    state.bannerTitle = '🌧️ CHUVA DE REJEITO!';
    state.bannerSub = 'Desvie das sombras vermelhas — reciclável garantido em seguida!';
    state.bannerTimer = 2.0;
    state.bird.callout = 'CHUVA! ⚠️';
    state.bird.calloutTimer = 1.6;
    window.SoundFX.bossRainWarning();
  }

  function releaseBossRejectRain() {
    const b = state.boss;
    const obsSize = ITEM_SIZE - 5;
    b.rainPendingSpots.forEach((sx, idx) => {
      state.entities.push({
        kind: 'obstacle',
        type: idx % 2 === 0 ? 'rejeito' : 'pilha',
        x: sx,
        y: 28 - idx * 34,
        size: obsSize,
        vx: -48 - idx * 10,
        vy: 375 + idx * 18,
        bossProj: true,
        rainProj: true,
      });
    });
    b.rainPendingSpots = [];
    // Recompensa imediata por sobreviver: reciclável capturável garantido!
    const rewardShot = buildBossShot(getBossActParams(3), true, true);
    state.boss.burstQueue.unshift(rewardShot);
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
      state.boss.bagShieldCooldown = 5.5;
      state.bannerTitle = 'ATO 2 · DESMORONAMENTO & ESCUDO!';
      state.bannerSub = 'Cuidado com o Escudo de Saco! Suba nos fardos p/ CRÍTICO!';
      state.bannerTimer = 2.4;
      spawnVfx('dust', state.boss.arenaPlatform.x + pw / 2, GROUND_Y - 24, 96, 0.5);
    } else if (newAct === 3) {
      state.boss.weakSpotOpen = true;
      state.boss.weakSpotTimer = 1.5;
      state.boss.bagShieldTimer = 0;
      state.boss.rainCooldown = 5.0;
      state.bannerTitle = 'ATO 3 · FÚRIA & CHUVA DE REJEITO!';
      state.bannerSub = 'Acerte o ponto fraco no topo e sobreviva à chuva!';
      state.bannerTimer = 2.4;
    }
  }

  function setBirdCallout(text, duration = 1.5, teachKey = null) {
    const bird = state.bird;
    if (!bird) return;
    if (teachKey && (state.teachSuccess[teachKey] || 0) >= 2) return;
    if (bird.calloutTimer > 0.25 && bird.callout !== text) return;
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

    let targetX = state.hero.x + HERO_W + (isPortraitMode ? 36 : 58);
    let targetY = Math.max(46, state.hero.y - 26);

    if (state.mode === 'sorting' && state.sorting) {
      targetX = state.sorting.zoneX;
      targetY = Math.round(H * 0.52) - 62;
    } else if (bird.savingTimer > 0) {
      targetX = state.hero.x + HERO_W + 24;
      targetY = state.hero.y + HERO_H * 0.35;
    } else if (state.mode === 'celebrate' || state.mode === 'boss_capture') {
      bird.cheering = true;
      targetX = state.hero.x + HERO_W + 34;
      targetY = state.hero.y - 34;
    } else if (state.mode === 'phase') {
      const incomingAerial = state.entities.find(
        (e) => e.aerial && e.x > state.hero.x + 20 && e.x < state.hero.x + (isPortraitMode ? 240 : 380)
      );
      const cp = state.checkpointFlag && !state.checkpointFlag.triggered && state.checkpointFlag.x < W - 20 && state.checkpointFlag.x > state.hero.x - 10
        ? state.checkpointFlag
        : null;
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
        targetY = GROUND_Y - 46;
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
      if (state.boss.bagShieldTimer > 0) {
        targetX = state.boss.x - 24;
        targetY = state.boss.y + 30;
        setBirdCallout('ESPERE! 🛡️', 1.0);
      } else if (state.boss.act === 3 && state.boss.weakSpotOpen && state.boss.heldItem) {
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
          if (cap.highProj) setBirdCallout('PULAR 2x!', 1.1, 'superJump');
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
    if (state.mode === 'phase' || state.mode === 'truck') {
      state.phaseActiveTime += dt;
    } else if (state.mode === 'boss') {
      state.bossActiveTime += dt;
    }

    if (state.shakeTimer > 0) state.shakeTimer = Math.max(0, state.shakeTimer - rawDt);
    if (state.dizzyTimer > 0) state.dizzyTimer = Math.max(0, state.dizzyTimer - dt);
    if (state.magnetTimer > 0) state.magnetTimer = Math.max(0, state.magnetTimer - dt);
    if (state.starTimer > 0) state.starTimer = Math.max(0, state.starTimer - dt);
    if (state.fastBeltTimer > 0) state.fastBeltTimer = Math.max(0, state.fastBeltTimer - dt);
    if (state.compostTimer > 0) {
      state.compostTimer = Math.max(0, state.compostTimer - dt);
      if (state.compostTimer <= 0) state.compostShield = false;
    }
    if (state.activeActionTimer > 0) state.activeActionTimer = Math.max(0, state.activeActionTimer - dt);
    if (state.hero.throwAnimTimer > 0) state.hero.throwAnimTimer = Math.max(0, state.hero.throwAnimTimer - dt);
    if (state.hero.landTimer > 0) state.hero.landTimer = Math.max(0, state.hero.landTimer - dt);
    if (state.hazardCooldown > 0) state.hazardCooldown = Math.max(0, state.hazardCooldown - dt);
    if (state.bannerTimer > 0) state.bannerTimer -= dt;

    for (let i = state.aerialWarnings.length - 1; i >= 0; i--) {
      state.aerialWarnings[i].life -= dt;
      if (state.aerialWarnings[i].life <= 0) state.aerialWarnings.splice(i, 1);
    }

    // =====================================================================
    // MODO FASE 2B — CAMINHÃO TOP-DOWN (3 FAIXAS · SÓ RECICLÁVEIS + DOURADOS)
    // =====================================================================
    if (state.mode === 'truck' && state.topDown) {
      const cfg = window.GAME_CONFIG.phases[state.phaseIndex];
      const td = state.topDown;
      const layout = window.Sprites.getTopDownRoadLayout(W, H);
      state.elapsed += dt;
      state.idleTime += dt;
      if (td.invulnTimer > 0) td.invulnTimer = Math.max(0, td.invulnTimer - dt);

      const pct = Math.min(1, state.elapsed / state.duration);
      const mult = (cfg.speedMultStart || 1.0) + ((cfg.speedMultEnd || 1.42) - (cfg.speedMultStart || 1.0)) * pct;
      td.roadSpeed = Math.round(275 * mult);
      td.scrollY += td.roadSpeed * dt;

      const newSub = pct >= 0.85 ? 2 : pct >= 0.50 ? 1 : 0;
      if (newSub !== state.subZone) {
        state.subZone = newSub;
        if (newSub === 2) {
          state.bannerTitle = '🏭 CHEGANDO À COOPERATIVA BEIJA-FLOR!';
          state.bannerSub = 'Reta final da coleta — garanta os últimos recicláveis!';
          state.bannerTimer = 2.0;
        }
      }

      if (!state.checkpointReached && pct >= 0.50) {
        state.checkpointReached = true;
        td.checkpointBannerY = -28;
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
          subZone: 1,
          birdSaveAvailable: state.birdSaveAvailable,
        };
        state.bannerTitle = '🚩 CHECKPOINT · 4,0 KM!';
        state.bannerSub = 'Entrando na estrada rural rumo à Cooperativa Beija-Flor!';
        state.bannerTimer = 2.2;
        window.SoundFX.checkpoint();
        spawnVfx('confetti', W / 2, layout.truckY - 50, 120, 0.8);
      }
      if (td.checkpointBannerY !== null) {
        td.checkpointBannerY += td.roadSpeed * dt;
        if (td.checkpointBannerY > H + 80) td.checkpointBannerY = null;
      }

      const targetX = layout.lanes[td.lane];
      const dx = targetX - td.truckX;
      td.truckX += dx * Math.min(1, dt * 15);
      const desiredTilt = Math.max(-0.18, Math.min(0.18, dx * 0.0042));
      td.tiltRad += (desiredTilt - td.tiltRad) * Math.min(1, dt * 14);

      if (td.goldenSpawned < td.goldenTimes.length && state.elapsed >= td.goldenTimes[td.goldenSpawned]) {
        const gLane = (td.lane + 1 + (td.goldenSpawned % 2)) % 3;
        td.goldenSpawned += 1;
        td.items.push({
          lane: gLane,
          x: layout.lanes[gLane],
          y: -48,
          type: 'lata_dourada',
          isGolden: true,
        });
        state.bird.callout = '★ OURO +100!';
        state.bird.calloutTimer = 1.8;
      }

      td.spawnItemTimer -= dt;
      if (td.spawnItemTimer <= 0 && state.elapsed < state.duration - 2.2) {
        const lane = Math.floor(Math.random() * 3);
        const count = 2 + (Math.random() < 0.55 ? 1 : 0);
        const rType = randCollectible();
        for (let k = 0; k < count; k++) {
          td.items.push({
            lane,
            x: layout.lanes[lane],
            y: -42 - k * 56,
            type: rType,
            isGolden: false,
          });
        }
        td.spawnItemTimer = Math.max(0.88, 1.38 - pct * 0.38);
      }

      td.spawnObsTimer -= dt;
      if (td.spawnObsTimer <= 0 && state.elapsed > 2.2 && state.elapsed < state.duration - 2.5) {
        const blockedCount = pct > 0.35 && Math.random() < 0.42 ? 2 : 1;
        const allLanes = [0, 1, 2];
        const firstLane = allLanes.splice(Math.floor(Math.random() * allLanes.length), 1)[0];
        const chosen = [firstLane];
        if (blockedCount === 2) {
          chosen.push(allLanes.splice(Math.floor(Math.random() * allLanes.length), 1)[0]);
        }
        const safeLane = allLanes[0];

        for (const l of chosen) {
          const rObs = Math.random();
          const obType = rObs < 0.44 ? 'buraco' : rObs < 0.80 ? 'saco_lixo' : 'cones_barreira';
          td.obstacles.push({
            lane: l,
            x: layout.lanes[l],
            y: -48,
            size: 50,
            type: obType,
          });
        }
        if (blockedCount === 2) {
          td.items.push({
            lane: safeLane,
            x: layout.lanes[safeLane],
            y: -46,
            type: randCollectible(),
            isGolden: false,
          });
        }
        if (td.warnedObsCount < 3) {
          td.warnedObsCount += 1;
          state.bird.callout = 'DESVIA! ⚠️';
          state.bird.calloutTimer = 1.3;
        }
        const obsInt = (cfg.hazardIntervalStart || 2.2) - ((cfg.hazardIntervalStart || 2.2) - (cfg.hazardIntervalEnd || 1.35)) * pct;
        td.spawnObsTimer = Math.max(1.25, obsInt);
      }

      // Hitbox do caminhão MAIS ESTREITA QUE OS ESPELHOS (~54% largura, ~70% altura)
      const hitW = layout.truckW * 0.54;
      const hitH = layout.truckH * 0.70;
      const tLeft = td.truckX - hitW / 2;
      const tRight = td.truckX + hitW / 2;
      const tTop = layout.truckY - hitH / 2;
      const tBottom = layout.truckY + hitH / 2;
      const phaseCap = cfg.maxScore || 1000;

      for (let i = td.items.length - 1; i >= 0; i--) {
        const it = td.items[i];
        it.y += td.roadSpeed * dt;
        const r = it.isGolden ? 28 : 24;
        if (it.x + r > tLeft - 8 && it.x - r < tRight + 8 && it.y + r > tTop - 6 && it.y - r < tBottom + 6) {
          state.streak += 1;
          const combo = getComboMultiplier(state.streak);
          const rawPts = it.isGolden ? 100 : 20 * combo;
          const pts = Math.min(rawPts, Math.max(0, phaseCap - state.phaseScore));
          state.score += pts;
          state.phaseScore += pts;
          state.recyclablesCollected += 1;
          state.phaseRecyclables += 1;
          state.itemsCollected += 1;
          if (it.isGolden) {
            state.phaseItems.lata_dourada = (state.phaseItems.lata_dourada || 0) + 1;
            if (!state.goldenCanFoundThisPhase) {
              state.goldenCanFoundThisPhase = true;
              state.goldenCansFound += 1;
            }
            spawnVfx('sparkle', it.x, it.y, 92, 0.48);
            addPopup(it.x, it.y - 20, `★ DOURADO! +${pts}`, '#FACC15', '#1B198C');
            window.SoundFX.rareItem();
            vibrate([20, 12, 30]);
          } else {
            if (it.type in state.phaseItems) state.phaseItems[it.type] += 1;
            spawnVfx('sparkle', it.x, it.y, 58, 0.3);
            addPopup(it.x, it.y - 14, combo > 1 ? `+${pts} ♻️ ${combo}×` : `+${pts} ♻️`, '#C8CE4A', '#273E24');
            window.SoundFX.collect(state.streak);
            vibrate(10);
          }
          td.items.splice(i, 1);
          continue;
        }
        if (it.y > H + 60) td.items.splice(i, 1);
      }

      for (let i = td.obstacles.length - 1; i >= 0; i--) {
        const ob = td.obstacles[i];
        ob.y += td.roadSpeed * dt;
        const r = 18;
        if (td.invulnTimer <= 0 && ob.x + r > tLeft && ob.x - r < tRight && ob.y + r > tTop && ob.y - r < tBottom) {
          td.obstacles.splice(i, 1);
          if (state.lives === 1 && state.birdSaveAvailable) {
            state.birdSaveAvailable = false;
            td.invulnTimer = 1.8;
            state.shakeTimer = 0.2;
            state.bird.cheering = true;
            state.bird.callout = 'TE SALVEI! 🐦';
            state.bird.calloutTimer = 2.0;
            spawnVfx('sparkle', td.truckX, layout.truckY - 20, 110, 0.55);
            addPopup(td.truckX, layout.truckY - 40, '🐦 O BEIJA-FLOR TE SALVOU!', '#FFFDE8', '#15803D');
            window.SoundFX.birdSave();
            vibrate([25, 15, 35]);
            continue;
          }
          state.lives -= 1;
          state.streak = 0;
          td.invulnTimer = 1.5;
          state.shakeTimer = 0.28;
          spawnVfx('dust', td.truckX, layout.truckY, 76, 0.36);
          const obMsg = ob.type === 'buraco' ? '💥 BURACO!' : ob.type === 'cones_barreira' ? '🚧 BARREIRA!' : '⚠️ SACO NA PISTA!';
          addPopup(td.truckX, layout.truckY - 26, obMsg, '#FFFDE8', '#B91C1C');
          window.SoundFX.potholeHit();
          vibrate([35, 20, 35]);

          if (state.lives <= 0) {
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
              state.birdSaveAvailable = Boolean(cp.birdSaveAvailable);
              state.bannerTitle = '🚩 VOLTANDO DO CHECKPOINT (4,0 KM)!';
              state.bannerSub = '1ª metade garantida! Respire e siga até a Cooperativa!';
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
              state.birdSaveAvailable = true;
              td.goldenSpawned = 0;
              state.bannerTitle = 'TENTANDO DE NOVO!';
              state.bannerSub = 'Os pontos desta fase recomeçam do zero.';
            }
            state.lives = 3;
            state.streak = 0;
            td.lane = 1;
            td.truckX = layout.lanes[1];
            td.tiltRad = 0;
            td.items = [];
            td.obstacles = [];
            td.invulnTimer = 1.8;
            td.spawnObsTimer = 1.6;
            state.bannerTimer = 2.2;
          }
          continue;
        }
        if (ob.y > H + 60) td.obstacles.splice(i, 1);
      }

      const activeGolden = td.items.find((it) => it.isGolden && it.y > -20 && it.y < layout.truckY);
      const birdTargetX = activeGolden
        ? activeGolden.x + (activeGolden.lane === 2 ? -34 : 34)
        : Math.max(28, Math.min(W - 28, td.truckX + (td.lane === 2 ? -56 : 56)));
      const birdTargetY = activeGolden
        ? Math.max(70, activeGolden.y + 10)
        : layout.truckY - 26 + Math.sin(state.animTime * 5) * 10;
      state.bird.x += (birdTargetX - state.bird.x) * Math.min(1, dt * 7);
      state.bird.y += (birdTargetY - state.bird.y) * Math.min(1, dt * 7);
      if (state.bird.calloutTimer > 0) {
        state.bird.calloutTimer -= dt;
        if (state.bird.calloutTimer <= 0) {
          state.bird.callout = '';
          state.bird.cheering = false;
        }
      }

      updateParticlesAndPopups(dt);
      notifyHud();
      if (state.elapsed >= state.duration) {
        finishPhase();
      }
      return;
    }

    updateBird(dt);

    // =====================================================================
    // MODO TRIAGEM NA ESTEIRA DEDICADO (60 SEGUNDOS!)
    // =====================================================================
    if (state.mode === 'sorting' && state.sorting) {
      const s = state.sorting;
      s.elapsed += dt;
      if (s.sortAnimTimer > 0) s.sortAnimTimer = Math.max(0, s.sortAnimTimer - dt);
      if (s.perfectCelebration > 0) s.perfectCelebration = Math.max(0, s.perfectCelebration - dt);

      const prog = Math.min(1, s.elapsed / s.duration);
      const interval = Math.max(0.90, 1.60 - prog * 0.70);
      s.beltSpeed = Math.round((isPortraitMode ? 120 : 155) + prog * (isPortraitMode ? 88 : 115));

      s.spawnTimer -= dt;
      if (s.spawnTimer <= 0 && s.elapsed < s.duration - 1.0 && s.items.length < 4) {
        spawnSortingItem();
        s.spawnTimer = interval;
      }

      for (let i = s.items.length - 1; i >= 0; i--) {
        const it = s.items[i];
        it.x -= s.beltSpeed * dt;
        // Item que sai da esteira sem toque = só perde a chance, SEM punição!
        if (it.x < -36) {
          s.items.splice(i, 1);
        }
      }

      for (let i = s.flying.length - 1; i >= 0; i--) {
        s.flying[i].t += dt * 3.4;
        if (s.flying[i].t >= 1) s.flying.splice(i, 1);
      }

      updateParticlesAndPopups(dt);
      notifyHud();
      if (s.elapsed >= s.duration) {
        finishSortingStage();
      }
      return;
    }

    // Clímax da captura do Chefão (tampa fechando!)
    if (state.mode === 'boss_capture') {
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
            hasQuizAfter: Boolean(cfg.hasQuizAfter),
            quizBeforeSorting: Boolean(cfg.quizBeforeSorting),
            loadingTruckAfter: Boolean(cfg.loadingTruckAfter),
            isTopDownTruck: Boolean(cfg.isTopDownTruck),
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
            totalRecyclables: state.recyclablesCollected,
            totalOrganics: state.organicsCollected,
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

      const startM = cfg.speedMultStart || 1.0;
      const endM = cfg.speedMultEnd || 1.24;
      const postCpM = cfg.speedMultPostCp || Math.min(startM + 0.06, endM);
      let desiredMult;
      if (pct < 0.50) {
        desiredMult = startM + (endM * 0.86 - startM) * (pct / 0.50);
      } else {
        desiredMult = postCpM + (endM - postCpM) * ((pct - 0.50) / 0.50);
      }
      if (state.fastBeltTimer > 0) desiredMult *= 1.32;

      const heroGrounded = state.hero.y >= GROUND_Y - HERO_H - 1 || state.hero.onPlatform;
      if (heroGrounded) {
        state.currentSpeedMult += (desiredMult - state.currentSpeedMult) * Math.min(1, dt * 3.0);
        state.speed = Math.round(state.baseSpeed * state.currentSpeedMult);
      }

      const zoneCount = (cfg.subZones && cfg.subZones.length) || 3;
      const newSub = Math.min(zoneCount - 1, Math.floor(pct * zoneCount));
      if (newSub !== state.subZone) {
        state.subZone = newSub;
        if (cfg.subZones && cfg.subZones[newSub]) {
          state.bannerTitle = `📍 ${cfg.subZones[newSub].toUpperCase()}`;
          state.bannerSub = newSub === zoneCount - 1 ? 'Reta final — capriche na coleta!' : 'Seguindo a trajetória do resíduo!';
          state.bannerTimer = 1.9;
        }
      }

      if (state.phaseIndex === window.GAME_CONFIG.phases.length - 1 && !state.bossWarmed && pct >= 0.65) {
        state.bossWarmed = true;
        if (window.Sprites && window.Sprites.warmBossAssets) {
          window.Sprites.warmBossAssets();
        }
      }

      if (state.breatherTimer > 0) {
        state.breatherTimer = Math.max(0, state.breatherTimer - dt);
      } else if (state.elapsed > 14) {
        state.burstElapsed += dt;
        if (state.burstElapsed >= 6.5) {
          state.burstElapsed = 0;
          state.breatherTimer = 3.0;
        }
      }

      // Checkpoint: nasce em 43% para o herói cruzar exatamente na metade (~50%)!
      const cpPct = 0.43;
      if (!state.checkpointSpawned && pct >= cpPct) {
        state.checkpointSpawned = true;
        state.checkpointFlag = { x: W + 70, triggered: state.checkpointReached };
        state.hazardCooldown = Math.max(state.hazardCooldown, 2.2);
        state.entities = state.entities.filter((e) => !((e.kind === 'obstacle' || e.kind === 'physical') && e.x > W - 200));
      }

      if (state.phaseIndex > 0 && !state.block1Spawned && pct >= 0.20) {
        state.block1Spawned = true;
        spawnSurpriseBlock(`p${state.phaseIndex}_b1`, false);
      }
      if (!state.block2Spawned && pct >= 0.72) {
        state.block2Spawned = true;
        spawnSurpriseBlock(`p${state.phaseIndex}_b2`, true);
      }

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
          birdSaveAvailable: state.birdSaveAvailable,
        };
        state.breatherTimer = Math.max(state.breatherTimer, 2.8);
        state.hazardCooldown = Math.max(state.hazardCooldown, 2.2);
        state.bird.cheering = true;
        state.bird.cheerTimer = 1.6;
        state.bird.callout = 'SALVO! 🚩';
        state.bird.calloutTimer = 1.6;
        state.bannerTitle = '🚩 CHECKPOINT!';
        state.bannerSub = 'Metade garantida — tempo, pontos e salvamento salvos!';
        state.bannerTimer = 1.9;
        window.SoundFX.checkpoint();
        spawnVfx('confetti', state.checkpointFlag.x, GROUND_Y - 82, 100, 0.7);
        spawnVfx('sparkle', state.checkpointFlag.x, GROUND_Y - 82, 92, 0.5);
        vibrate([20, 15, 25]);
      }
      if (state.checkpointFlag.x < -100) state.checkpointFlag = null;
    }

    // Física do herói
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
      const impactVy = hero.vy;
      hero.y = GROUND_Y - HERO_H;
      hero.vy = 0;
      hero.jumpsUsed = 0;
      hero.superJumping = false;
      if (wasAirborne) {
        hero.landTimer = 0.11;
        spawnVfx('dust', hero.x + HERO_W / 2, GROUND_Y - 12, 58, 0.34);
        if (impactVy > 340) window.SoundFX.heroLand();
      }
    }

    // Colisão por baixo nos Blocos Surpresa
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
            const maxP = window.GAME_CONFIG.maxPhaseScore || 1550;
            const pts = Math.min(80, Math.max(0, maxP - state.phaseScore));
            state.score += pts;
            state.phaseScore += pts;
            addPopup(blk.x + blk.size / 2, blk.y - 24, `📦 SURPRESA! +${pts} PTS`, '#FACC15', '#273E24');
          } else {
            const rewardNames = { coracao: '❤️ VIDA', escudo: '🛡️ ESCUDO', ima: '🧲 ÍMÃ', estrela: '⭐ ESTRELA' };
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

    // Spawns das fases e lógica do Chefão
    if (state.mode === 'phase') {
      state.spawnTimer -= dt;
      if (state.spawnTimer <= 0 && state.elapsed < state.duration - 2.2) {
        spawnPhaseWave();
      }
      state.specialTimer -= dt;
      if (state.specialTimer <= 0 && state.elapsed > 14 && state.elapsed < state.duration - 4.0) {
        spawnPowerup();
        state.specialTimer = 12.5 + Math.random() * 4.5;
      }
    } else if (state.mode === 'boss') {
      const b = state.boss;
      if (b.hitFlash > 0) b.hitFlash -= dt;
      b.scale += (b.targetScale - b.scale) * Math.min(1, dt * 5.2);

      if (b.stateTimer > 0) {
        b.stateTimer -= dt;
        if (b.stateTimer <= 0) {
          b.animState = b.telegraphTimer > 0 ? 'windup' : 'idle';
        }
      }
      if (b.critCooldown > 0) {
        b.critCooldown = Math.max(0, b.critCooldown - dt);
      }
      b.timeSinceCapturable += dt;
      b.timeSinceRecyclable += dt;

      // Ato 2: ESCUDO DE SACO por 2,6s a cada 9,5s (bem perceptível + aviso do Beija-flor!)
      if (b.act === 2) {
        if (b.bagShieldTimer > 0) {
          b.bagShieldTimer = Math.max(0, b.bagShieldTimer - dt);
        } else {
          b.bagShieldCooldown -= dt;
          if (b.bagShieldCooldown <= 0) {
            b.bagShieldTimer = 2.6;
            b.bagShieldCooldown = 9.5;
            window.SoundFX.shieldClang();
            addPopup(b.x + b.w * 0.3, b.y + 18, '🛡️ ESCUDO! ESPERE ABRIR!', '#FCA5A5', '#7F1D1D');
            state.bird.callout = 'ESPERE! 🛡️';
            state.bird.calloutTimer = 2.2;
          }
        }
      } else {
        b.bagShieldTimer = 0;
      }

      // Ato 3: ponto fraco + CHUVA DE REJEITO (a cada 8,5s, 4 rejeitos escalonados!)
      if (b.act === 3) {
        b.weakSpotTimer -= dt;
        if (b.weakSpotTimer <= 0) {
          b.weakSpotOpen = !b.weakSpotOpen;
          b.weakSpotTimer = b.weakSpotOpen ? 1.6 : 1.1;
        }
        if (b.rainTelegraphTimer > 0) {
          b.rainTelegraphTimer -= dt;
          if (b.rainTelegraphTimer <= 0) {
            releaseBossRejectRain();
          }
        } else {
          b.rainCooldown -= dt;
          if (b.rainCooldown <= 0) {
            b.rainCooldown = 8.5;
            triggerBossRejectRain();
          }
        }
      }

      if (b.telegraphTimer > 0) {
        b.telegraphTimer -= dt;
        if (b.telegraphTimer <= 0) {
          releaseBossShot(b.pendingThrow);
          b.pendingThrow = null;
          if (b.burstQueue.length > 0) {
            b.burstDelay = b.act === 3 ? 0.34 : 0.42;
          } else {
            const p = getBossActParams(b.act);
            b.throwTimer = p.cadence + p.breather;
          }
        }
      } else if (b.burstQueue.length > 0) {
        b.burstDelay -= dt;
        if (b.burstDelay <= 0) {
          releaseBossShot(b.burstQueue.shift());
          if (b.burstQueue.length > 0) {
            b.burstDelay = b.act === 3 ? 0.34 : 0.42;
          } else {
            const p = getBossActParams(b.act);
            b.throwTimer = p.cadence + p.breather;
          }
        }
      } else {
        b.throwTimer -= dt;
        if (b.throwTimer <= 0) {
          queueBossTelegraph();
        }
      }

      // Impacto dos arremessos no Chefão (32 meios-pontos / 16 segmentos — 12–16 arremessos bons!):
      // Resistência a crítico repetido: crítico em cooldown (5,5s) vale dano normal!
      for (let i = state.thrownBins.length - 1; i >= 0; i--) {
        const tb = state.thrownBins[i];
        tb.t += dt / tb.duration;
        tb.angle += dt * 13;
        if (tb.t >= 1) {
          if (b.bagShieldTimer > 0) {
            spawnVfx('dust', tb.targetX - 18, tb.targetY, 72, 0.36);
            addPopup(tb.targetX - 24, tb.targetY - 22, '🛡️ ESCUDO! ESPERE ABRIR!', '#FCA5A5', '#991B1B');
            window.SoundFX.shieldClang();
            vibrate(25);
            if (tb.isCrit) b.critCooldown = 0; // crítico bloqueado pelo escudo não gasta o cooldown
            state.thrownBins.splice(i, 1);
            continue;
          }

          const isOrganic = tb.itemKind === 'organic';
          const critBlockedBySpam = Boolean(tb.critBlocked);
          const effectiveCrit = Boolean(tb.isCrit);

          const baseHalf = isOrganic ? (effectiveCrit ? 2 : 1) : (effectiveCrit ? 3 : 2);
          const dmgHalf = tb.isSuper ? baseHalf + 1 : baseHalf;
          const basePts = isOrganic ? (effectiveCrit ? 50 : 25) : (effectiveCrit ? 100 : 50);
          const rawPts = tb.isSuper ? basePts + 150 : basePts;
          const bossCap = b.maxScore || 1800;
          const pts = Math.min(rawPts, Math.max(0, bossCap - state.bossScoreGained));

          b.hpHalfPoints = Math.max(0, b.hpHalfPoints - dmgHalf);
          b.hitsLanded += 1;
          b.hitFlash = 0.46;
          b.animState = 'hurt';
          b.stateTimer = 0.46;
          state.score += pts;
          state.bossScoreGained += pts;

          b.momentumBoost = Math.max(-0.08, b.momentumBoost - dmgHalf * 0.018);
          recomputeBossTargetScale();
          if (!tb.isSuper) {
            addHeroForceSteps(effectiveCrit ? 2 : 1);
          }

          const segLabel = (dmgHalf / 2).toFixed(dmgHalf % 2 === 1 ? 1 : 0);
          spawnVfx('explosion', tb.targetX, tb.targetY, tb.isSuper ? 148 : effectiveCrit ? 124 : 94, 0.46);
          if (tb.isSuper) {
            b.critsLanded += effectiveCrit ? 1 : 0;
            state.shakeTimer = 0.36;
            spawnVfx('sparkle', tb.targetX, tb.targetY, 140, 0.52);
            addPopup(tb.targetX - 10, tb.targetY - 26, `⚡ SUPER! -${segLabel} HP (+${pts})`, '#FACC15', '#1B198C');
            window.SoundFX.criticalHit();
            vibrate([35, 20, 50]);
          } else if (effectiveCrit) {
            b.critsLanded += 1;
            state.teachSuccess.bossCrit += 1;
            state.shakeTimer = 0.28;
            spawnVfx('sparkle', tb.targetX, tb.targetY, 118, 0.48);
            addPopup(
              tb.targetX - 10,
              tb.targetY - 24,
              isOrganic ? `🌱 CRÍTICO! -${segLabel} HP (+${pts})` : `💥 CRÍTICO ♻️! -${segLabel} HP (+${pts})`,
              isOrganic ? '#86EFAC' : '#FACC15',
              '#1B198C'
            );
            window.SoundFX.criticalHit();
            vibrate([30, 20, 40]);
          } else {
            state.shakeTimer = 0.18;
            const showTip = !state.teachSuccess.bossNormalTipShown && !critBlockedBySpam;
            if (showTip) state.teachSuccess.bossNormalTipShown = true;
            addPopup(
              tb.targetX - 10,
              tb.targetY - 24,
              critBlockedBySpam
                ? `-${segLabel} HP (+${pts}) · Aguarde o brilho!`
                : showTip
                ? `-${segLabel} HP (+${pts}) · Pule no brilho = CRÍTICO!`
                : isOrganic
                ? `🍌 -${segLabel} HP (+${pts})`
                : `♻️ -${segLabel} HP (+${pts})`,
              isOrganic ? '#86EFAC' : '#FFFDE8',
              isOrganic ? '#14532D' : '#FA551D'
            );
            window.SoundFX.bossHit();
            vibrate(24);
          }

          state.thrownBins.splice(i, 1);

          // Atos em 32 meios-pontos: Ato 1 (32->22), Ato 2 (22->11), Ato 3 (11->0)
          if (b.hpHalfPoints <= 0) {
            state.slowMoTimer = 0.38;
            b.scale = 0.55;
            b.targetScale = 0.55;
            b.animState = 'defeated';
            state.mode = 'boss_capture';
            state.captureTimer = 0;
            state.lidSlammed = false;
            state.entities = [];
            state.aerialWarnings = [];
            b.pendingThrow = null;
            b.burstQueue = [];
            b.telegraphTimer = 0;
            b.bagShieldTimer = 0;
            b.rainTelegraphTimer = 0;
            b.rainPendingSpots = [];
            state.bannerTitle = '💥 GOLPE FINAL!';
            state.bannerSub = 'A Montanha encolheu e está caindo no contêiner!';
            state.bannerTimer = 0.65;
            window.SoundFX.victory();
            notifyHud();
            return;
          } else if (b.hpHalfPoints <= 22 && b.act < 2) {
            triggerBossActTransition(2);
          } else if (b.hpHalfPoints <= 11 && b.act < 3) {
            triggerBossActTransition(3);
          }
        }
      }
    }

    // Hitboxes
    const isDucking = state.mode !== 'boss' && (duckHeld || hero.duckTimer > 0) && hero.y >= GROUND_Y - HERO_H - 12 && !hero.onPlatform;
    const hbW = Math.round(HERO_W * 0.62);
    const hbX = hero.x + Math.round((HERO_W - hbW) / 2);
    const hbH = isDucking ? Math.round(HERO_H * 0.42) : Math.round(HERO_H * 0.80);
    const hbY = isDucking ? GROUND_Y - hbH - 2 : hero.y + Math.round(HERO_H * 0.14);

    const activePhaseCfg = window.GAME_CONFIG.phases[state.phaseIndex];
    const maxPhaseScore = (activePhaseCfg && activePhaseCfg.maxScore) || window.GAME_CONFIG.maxPhaseScore || 900;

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
      } else if (ent.type === 'falling_bale') {
        if (ent.fallTelegraph > 0) {
          ent.fallTelegraph -= dt;
        } else {
          ent.vy += 980 * dt;
          ent.y = Math.min(GROUND_Y - ent.h, ent.y + ent.vy * dt);
        }
      } else if (ent.type === 'door') {
        ent.doorPhase += dt * 2.6;
        ent.doorOpenFrac = (Math.sin(ent.doorPhase) + 1) * 0.5;
      } else if (ent.type === 'tipping_bags') {
        if (ent.x < W * 0.78) {
          ent.tipAngle = Math.max(-0.55, (ent.tipAngle || 0) - dt * 0.45);
        }
      } else if (ent.rainProj) {
        ent.vy += 420 * dt;
        ent.y += ent.vy * dt;
        if (ent.y > GROUND_Y + 20) {
          spawnVfx('dust', ent.x + ent.size / 2, GROUND_Y - 6, 48, 0.3);
          state.entities.splice(i, 1);
          continue;
        }
      } else {
        ent.y += ent.vy * dt;
      }

      if (ent.aerial && !ent.countedDuckPass && ent.x + (ent.w || ent.size) < hero.x && isDucking) {
        ent.countedDuckPass = true;
        state.teachSuccess.duck += 1;
      }

      if (ent.x + (ent.w || ent.size) < -90) {
        state.entities.splice(i, 1);
        continue;
      }

      // Porta de vidro aberta (>65%) ou fardo ainda na telegrafia não machuca!
      if (ent.type === 'door' && ent.doorOpenFrac > 0.65) continue;
      if (ent.type === 'falling_bale' && ent.fallTelegraph > 0) continue;

      const ewRaw = ent.w || ent.size;
      const ehRaw = ent.h || ent.size;
      const pad = (ent.kind === 'obstacle' || ent.kind === 'physical') ? 10 : -4;
      const ex = ent.x + pad;
      const ey = ent.y + (ent.type === 'puddle' || ent.type === 'manhole' || ent.type === 'fast_belt' ? 2 : pad);
      const ew = Math.max(10, ewRaw - pad * 2);
      const eh = Math.max(8, ehRaw - (ent.type === 'puddle' || ent.type === 'manhole' || ent.type === 'fast_belt' ? 2 : pad * 2));

      const overlaps =
        hbX < ex + ew &&
        hbX + hbW > ex &&
        hbY < ey + eh &&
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
            window.SoundFX.powerUpCollect();
          } else if (ent.type === 'ima') {
            state.magnetTimer = 5.0;
            addPopup(ent.x + 14, ent.y, '🧲 ÍMÃ 5s!', '#FFFDE8', '#FA551D');
            window.SoundFX.powerUpCollect();
          } else if (ent.type === 'escudo') {
            state.shieldActive = true;
            addPopup(ent.x + 14, ent.y, '🛡️ ESCUDO!', '#FFFDE8', '#1B198C');
            window.SoundFX.powerUpCollect();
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
        } else if (ent.isTurboBelt) {
          // Esteira rápida na Fase 3: acelera por 2s (divertido, não machuca!)
          if (state.fastBeltTimer <= 0.2) {
            state.fastBeltTimer = 2.0;
            addPopup(hero.x + 36, hero.y - 16, '⚡ ESTEIRA TURBO 2s!', '#38BDF8', '#0C4A6E');
            window.SoundFX.turboBelt();
          }
          state.entities.splice(i, 1);
        } else if (state.starTimer > 0) {
          spawnVfx('explosion', ent.x + ewRaw / 2, ent.y + ehRaw / 2, 74, 0.38);
          addPopup(ent.x + 16, ent.y, '⭐ INVENCÍVEL!', '#FACC15', '#1B198C');
          window.SoundFX.bossHit();
          state.entities.splice(i, 1);
        } else if (hero.invulnTimer <= 0) {
          // Poça d'água (escorrega: perde combo, sem tirar coração na 1ª vez!)
          if (ent.nonLethalSlip && !state.firstPuddleSlipped) {
            state.firstPuddleSlipped = true;
            state.streak = 0;
            hero.invulnTimer = 1.0;
            spawnBurst(hero.x + HERO_W / 2, GROUND_Y - 10, '#38BDF8', 10);
            addPopup(hero.x + 34, hero.y - 12, '💦 ESCORREGOU! -COMBO', '#E0F2FE', '#0369A1');
            window.SoundFX.slipPuddle();
            state.entities.splice(i, 1);
            continue;
          }

          // 1ª aparição de um obstáculo físico novo: ensina sem tirar coração (só combo)!
          if (ent.kind === 'physical' && ent.firstAppearance) {
            state.streak = 0;
            hero.invulnTimer = 1.1;
            addPopup(hero.x + 42, hero.y - 14, `💡 1ª VEZ: ${ent.teachHint || 'DESVIE!'}`, '#FACC15', '#1B198C');
            window.SoundFX.slipPuddle();
            state.entities.splice(i, 1);
            continue;
          }

          // 1. Bolha verde de Compostagem
          if (state.compostShield && state.compostTimer > 0) {
            state.compostShield = false;
            hero.invulnTimer = 1.05;
            spawnVfx('sparkle', hero.x + HERO_W / 2, hero.y + HERO_H / 2, 92, 0.45);
            addPopup(hero.x + 28, hero.y - 12, '🌱 COMPOSTAGEM PROTEGEU!', '#86EFAC', '#14532D');
            window.SoundFX.shieldAbsorb();
            vibrate(22);
            state.entities.splice(i, 1);
            continue;
          }

          // 2. Escudo ciano
          if (state.shieldActive) {
            state.shieldActive = false;
            hero.invulnTimer = 1.05;
            spawnBurst(hero.x + HERO_W / 2, hero.y + HERO_H / 2, '#38BDF8', 14);
            addPopup(hero.x + 28, hero.y - 12, '🛡️ PROTEGIDO!', '#FFFDE8', '#1B198C');
            window.SoundFX.shieldAbsorb();
            vibrate(25);
            state.entities.splice(i, 1);
            continue;
          }

          // 3. Salvamento do Beija-flor (1x por fase e 1x no Chefão, somente no dano fatal!)
          if (state.lives === 1 && state.birdSaveAvailable) {
            state.birdSaveAvailable = false;
            state.bird.savingTimer = 0.85;
            state.bird.cheering = true;
            state.bird.cheerTimer = 1.5;
            state.bird.callout = 'TE SALVEI!';
            state.bird.calloutTimer = 1.4;
            hero.invulnTimer = 1.65;
            spawnBurst(ent.x + ewRaw / 2, ent.y + ehRaw / 2, '#C8CE4A', 14);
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
              state.lives = 3;
              hero.invulnTimer = 1.8;
              state.bannerTitle = '👹 CHEFÃO CRESCEU! SEM BÔNUS DE TEMPO';
              state.bannerSub = 'Força zerada — capture recicláveis e vire o cabo de guerra!';
              state.bannerTimer = 2.4;
              addPopup(hero.x + 40, hero.y - 26, '👹 CHEFÃO CRESCEU +8%!', '#FCA5A5', '#991B1B');
            } else {
              addPopup(hero.x + 36, hero.y - 18, '👹 CHEFÃO CRESCEU +8%!', '#FCA5A5', '#991B1B');
            }
            continue;
          }

          addPopup(hero.x + 28, hero.y - 12, ent.kind === 'physical' ? '⚠️ OPA! OBSTÁCULO!' : '⚠️ OPA! REJEITO!', '#FFFDE8', '#B91C1C');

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
              state.birdSaveAvailable = Boolean(cp.birdSaveAvailable);
              state.currentSpeedMult = cfg.speedMultPostCp || 1.08;
              state.speed = Math.round(state.baseSpeed * state.currentSpeedMult);
              state.bannerTitle = '🚩 VOLTANDO DO CHECKPOINT!';
              state.bannerSub = '1ª metade garantida! Tempo, pontos e salvamento restaurados!';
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
              state.birdSaveAvailable = true;
              state.currentSpeedMult = cfg.speedMultStart || 1.0;
              state.speed = Math.round(state.baseSpeed * state.currentSpeedMult);
              state.bannerTitle = 'TENTANDO DE NOVO!';
              state.bannerSub = 'Os pontos desta fase recomeçam do zero.';
            }
            state.streak = 0;
            state.magnetTimer = 0;
            state.starTimer = 0;
            state.shieldActive = false;
            state.lives = 3;
            state.entities = [];
            state.platforms = [];
            state.surpriseBlocks = [];
            state.popups = [];
            state.aerialWarnings = [];
            state.hazardCooldown = 2.0;
            state.spawnTimer = 1.2;
            hero.invulnTimer = 1.8;
            state.bannerTimer = 2.0;
          }
        }
      }
    }

    updateParticlesAndPopups(dt);

    // Conclusão da fase
    if (state.mode === 'phase' && state.elapsed >= state.duration) {
      finishPhase();
      return;
    }

    if (state.mode === 'boss' && state.elapsed >= state.duration) {
      state.mode = 'boss_timeout';
      state.timeoutTauntTimer = 0;
      state.entities = [];
      state.aerialWarnings = [];
      state.boss.pendingThrow = null;
      state.boss.burstQueue = [];
      state.boss.rainPendingSpots = [];
      state.bannerTitle = '⏱️ TEMPO ESGOTADO!';
      state.bannerSub = 'O Chefão escapou por pouco — seus pontos contam no ranking!';
      state.bannerTimer = 1.2;
      window.SoundFX.bossGrow();
      return;
    }

    notifyHud();
  }

  function finishPhase() {
    const idx = state.phaseIndex;
    const cfg = window.GAME_CONFIG.phases[idx];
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

    const consolidated = computeConsolidatedScoreUpTo(-1);
    state.score = consolidated.total + (state.sortingScoreGained || 0);
    state.recyclablesCollected = consolidated.rec + (state.sortingRecyclablesGained || 0);
    state.organicsCollected = consolidated.org + (state.sortingOrganicsGained || 0);
    state.itemsCollected = state.recyclablesCollected + state.organicsCollected;
    state.goldenCansFound = consolidated.golden;
    state.phaseStars[idx] = state.phaseRecords[idx].bestStars;

    state.mode = 'celebrate';
    state.celebrateTimer = 1.35;
    state.entities = [];
    state.platforms = [];
    state.surpriseBlocks = [];
    state.checkpointFlag = null;
    state.popups = [];
    state.aerialWarnings = [];
    resetHeroPosition();
    clearInputs();
    state.bannerTitle = cfg.isTopDownTruck ? '🚛 CHEGAMOS À COOPERATIVA!' : '🎉 FASE SUPERADA!';
    state.bannerSub = `${'⭐'.repeat(attemptStars)} ${cfg.name}`;
    state.bannerTimer = 1.35;
    spawnVfx('confetti', W / 2, 160, 160, 0.9);
    window.SoundFX.phaseClear();
    vibrate([35, 30, 55]);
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
    const bossCap = state.boss.maxScore || 1800;
    clearTransientEffects();
    if (won) {
      state.bossDefeated = true;
      state.bossPartialBonus = 0;
      const timeBonus = state.boss.lostTimeBonus ? 0 : Math.round(timeLeft * 3);
      const bonus = Math.min(250 + timeBonus, Math.max(0, bossCap - state.bossScoreGained));
      state.score += bonus;
      state.bossScoreGained += bonus;
    } else {
      state.bossDefeated = false;
      const partial = Math.min(Math.max(0, segmentsRemoved * 30), Math.max(0, bossCap - state.bossScoreGained));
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

    // Desenho dedicado da Etapa de Triagem na Esteira (60s!)
    if (state.mode === 'sorting' && state.sorting) {
      window.Sprites.drawSortingStage(ctx, W, H, GROUND_Y, state.animTime, state.sorting, state.heroId, state.bird);
      for (const fx of state.vfx) window.Sprites.drawVfxSprite(ctx, fx);
      drawPopupsAndBanner(false);
      return;
    }

    // Desenho dedicado da Fase 2B — Caminhão Top-Down!
    if (state.mode === 'truck' && state.topDown) {
      ctx.save();
      if (state.shakeTimer > 0) {
        const mag = Math.min(1, state.shakeTimer / 0.25) * 7;
        ctx.translate((Math.random() - 0.5) * mag * 2, (Math.random() - 0.5) * mag * 2);
      }
      const phaseProgress = state.duration > 0 ? Math.min(1, state.elapsed / state.duration) : 0;
      window.Sprites.drawTopDownTruckStage(ctx, W, H, state.topDown, state.animTime, phaseProgress, state.bird, state.bannerTimer > 0);
      for (const fx of state.vfx) window.Sprites.drawVfxSprite(ctx, fx);
      ctx.restore();
      drawPopupsAndBanner(false);
      return;
    }

    ctx.save();
    if (state.shakeTimer > 0) {
      const mag = Math.min(1, state.shakeTimer / 0.25) * 8;
      ctx.translate((Math.random() - 0.5) * mag * 2, (Math.random() - 0.5) * mag * 2);
    }

    const isBossMode = state.mode === 'boss' || state.mode === 'boss_capture' || state.mode === 'boss_timeout';
    const cfg = window.GAME_CONFIG.phases[state.phaseIndex];
    const bgType = isBossMode ? 'boss' : (cfg.isTopDownTruck ? 'caminho' : cfg.bgType);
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
        critWindowOpen: state.boss.critCooldown <= 0 && state.boss.bagShieldTimer <= 0,
        bagShieldActive: state.boss.bagShieldTimer > 0,
        captureProgress: capProg,
        bossScale: state.boss.scale,
      });

      if (state.mode === 'boss') {
        window.Sprites.drawTugOfWarHud(
          ctx, W, state.boss.heroForceLevel, state.boss.heroForceSteps, state.boss.scale, state.animTime
        );
      }

      // Sombras no chão da CHUVA DE REJEITO no Ato 3!
      if (state.boss.rainTelegraphTimer > 0 && state.boss.rainPendingSpots.length > 0) {
        const pulse = 1 + Math.sin(state.animTime * 20) * 0.16;
        for (const sx of state.boss.rainPendingSpots) {
          drawGroundShadow(ctx, sx + 22, GROUND_Y - 3, 28 * pulse, 'rgba(220, 38, 38, 0.65)');
          ctx.save();
          ctx.fillStyle = '#DC2626';
          ctx.font = '900 18px "Anton", sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText('⚠️ ▼', sx + 22, GROUND_Y - 22);
          ctx.restore();
        }
      }
    }

    // Entidades: 3 frações + novos obstáculos físicos distintos!
    for (const ent of state.entities) {
      if (ent.kind === 'organic') {
        if (ent.bossProj) drawGroundShadow(ctx, ent.x + ent.size / 2, GROUND_Y - 3, ent.size * 0.44, 'rgba(34, 197, 94, 0.42)');
        window.Sprites.drawOrganic(ctx, ent.type, ent.x, ent.y, ent.size, state.animTime);
      } else if (ent.kind === 'collectible' || ent.kind === 'special') {
        if (ent.bossProj) drawGroundShadow(ctx, ent.x + ent.size / 2, GROUND_Y - 3, ent.size * 0.44, 'rgba(200, 206, 74, 0.44)');
        window.Sprites.drawCollectible(ctx, ent.type, ent.x, ent.y, ent.size, state.animTime);
      } else if (ent.kind === 'physical') {
        window.Sprites.drawPhysicalObstacle(ctx, ent, GROUND_Y, state.animTime);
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

    // Telegrafia no Chefão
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

    // Arremessos em arco contra o Chefão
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

    // Aviso antecipado de obstáculo/rejeito aéreo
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

    // Beija-flor guia sempre na camada frontal!
    window.Sprites.drawBeijaFlor(ctx, state.bird, state.animTime);

    if (state.mode === 'boss' && state.boss.heldItem) {
      ctx.save();
      const bx = state.hero.x + HERO_W / 2;
      const by = state.hero.y - 20 + Math.sin(state.animTime * 10) * 3;
      const isSuper = state.boss.heroForceLevel >= 3;
      const shieldUp = state.boss.bagShieldTimer > 0;
      ctx.fillStyle = shieldUp ? '#991B1B' : isSuper ? '#1B198C' : critReady ? '#CA8A04' : '#273E24';
      ctx.strokeStyle = shieldUp ? '#FCA5A5' : isSuper || critReady ? '#FACC15' : (state.boss.heldKind === 'organic' ? '#22C55E' : '#C8CE4A');
      ctx.lineWidth = 2.5;
      const pillW = isSuper || critReady || shieldUp ? 146 : 114;
      ctx.beginPath();
      ctx.roundRect(bx - pillW / 2, by - 14, pillW, 26, 999);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#FFFDE8';
      ctx.font = '800 11px "Plus Jakarta Sans", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const lbl = shieldUp
        ? '🛡️ ESPERE O ESCUDO!'
        : isSuper
        ? '⚡ SUPER LANCE!'
        : critReady
        ? '✨ LANCE CRÍTICO!'
        : state.boss.heldKind === 'organic'
        ? '🍌 LANCE!'
        : '♻️ LANCE 2×!';
      ctx.fillText(lbl, bx, by - 1);
      ctx.restore();
    }

    for (const fx of state.vfx) window.Sprites.drawVfxSprite(ctx, fx);
    for (const p of state.particles) {
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    drawPopupsAndBanner(isBossMode && state.mode === 'boss');
    ctx.restore();
  }

  function drawPopupsAndBanner(offsetForBossHud) {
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

    if (state.bannerTimer > 0 && state.mode !== 'sorting') {
      const alpha = Math.min(1, state.bannerTimer * 1.5);
      const bw = Math.min(W - 24, 460);
      const bh = 52;
      const by = offsetForBossHud ? 48 : 8;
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
      checkpointReached: state.checkpointReached,
      checkpointElapsed: state.checkpointData ? Number(state.checkpointData.elapsed.toFixed(2)) : null,
      seenObstacles: Array.from(state.seenObstacles),
      bannerTitle: state.bannerTitle,
      topDown: state.topDown ? {
        lane: state.topDown.lane,
        truckX: Math.round(state.topDown.truckX || 0),
        tiltDeg: Number((((state.topDown.tiltRad || 0) * 180) / Math.PI).toFixed(1)),
        itemsCount: state.topDown.items ? state.topDown.items.length : 0,
        obstaclesCount: state.topDown.obstacles ? state.topDown.obstacles.length : 0,
        goldenSpawned: state.topDown.goldenSpawned || 0,
        speed: Math.round(state.topDown.roadSpeed || 0),
      } : null,
      sorting: state.sorting ? {
        elapsed: Number(state.sorting.elapsed.toFixed(2)),
        duration: state.sorting.duration,
        correct: state.sorting.correct,
        errors: state.sorting.errors,
        streak: state.sorting.streak,
        bestStreak: state.sorting.bestStreak,
        points: state.sorting.pointsGained,
        itemsCount: state.sorting.items.length,
        nextFraction: state.sorting.items[0] ? state.sorting.items[0].fraction : null,
        nextItemX: state.sorting.items[0] ? Math.round(state.sorting.items[0].x) : null,
        done: state.sorting.done,
      } : null,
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
        bagShieldActive: state.boss.bagShieldTimer > 0,
        rainActive: state.boss.rainTelegraphTimer > 0,
        critCooldown: Number((state.boss.critCooldown || 0).toFixed(2)),
        critWindowOpen: (state.boss.critCooldown || 0) <= 0,
        animState: state.boss.animState,
        heldItem: state.boss.heldItem,
        heldKind: state.boss.heldKind,
        criticalReady: isHeroCriticalReady(),
        lidSlammed: state.lidSlammed,
        captureTimer: Number(state.captureTimer.toFixed(2)),
      },
      sessionStats: getSessionStats(),
    };
  }

  function _debugAction(cmd) {
    if (!state) return null;
    if (cmd === 'finish_phase') {
      const cfg = window.GAME_CONFIG.phases[state.phaseIndex];
      state.mode = cfg && cfg.isTopDownTruck ? 'truck' : 'phase';
      state.elapsed = Math.max(state.elapsed, state.duration - 0.02);
      return debugInspect();
    }
    if (cmd === 'finish_sorting') {
      if (state.sorting) {
        state.sorting.elapsed = state.sorting.duration;
      }
      return debugInspect();
    }
    if (cmd === 'checkpoint_death_test') {
      // Simula cruzar o checkpoint na metade com birdSaveAvailable=true, depois perder todas as vidas
      const cpTime = Number((state.duration * 0.50).toFixed(2));
      state.elapsed = cpTime + 8.0;
      state.phaseActiveTime = cpTime + 8.0;
      state.checkpointReached = true;
      state.checkpointData = {
        elapsed: cpTime,
        score: state.scoreAtPhaseStart + 240,
        recyclablesCollected: state.recyclablesAtPhaseStart + 8,
        organicsCollected: state.organicsAtPhaseStart + 3,
        phaseScore: 240,
        phaseRecyclables: 8,
        phaseOrganics: 3,
        phaseActiveTime: cpTime,
        phaseItems: { ...state.phaseItems },
        subZone: 1,
        birdSaveAvailable: true,
      };
      state.score = state.scoreAtPhaseStart + 380;
      state.phaseScore = 380;
      state.lives = 1;
      state.birdSaveAvailable = false; // gasto depois do checkpoint — precisa restaurar!
      state.hero.invulnTimer = 0;
      state.shieldActive = false;
      state.starTimer = 0;
      state.compostTimer = 0;
      if (state.mode === 'truck' && state.topDown) {
        const layout = window.Sprites.getTopDownRoadLayout(W, H);
        state.topDown.invulnTimer = 0;
        state.topDown.obstacles.push({
          type: 'buraco',
          lane: state.topDown.lane,
          x: state.topDown.truckX,
          y: layout.truckY,
        });
      } else {
        state.hero.y = GROUND_Y - HERO_H;
        state.hero.vy = 0;
        state.entities.push({
          kind: 'hazard',
          type: 'rejeito',
          x: state.hero.x + Math.round(HERO_W * 0.35),
          y: GROUND_Y - ITEM_SIZE,
          vx: -state.speed,
          vy: 0,
          size: ITEM_SIZE,
          collected: false,
          bobPhase: 0,
        });
      }
      return debugInspect();
    }
    if (cmd === 'truck_rural_mid') {
      if (state.mode === 'truck' && state.topDown) {
        state.elapsed = state.duration * 0.72;
        state.checkpointReached = true;
      }
      return debugInspect();
    }
    if (cmd === 'boss_crit_spam_test') {
      // Primeiro crítico no ápice do pulo (critCooldown=0 -> isCrit=true, ativa cooldown de 5.5s)
      state.boss.act = 1;
      state.boss.hpHalfPoints = 32;
      state.boss.bagShieldTimer = 0;
      state.boss.critCooldown = 0;
      state.boss.heroForceLevel = 1;
      state.hero.y = GROUND_Y - HERO_H - 95;
      state.hero.vy = 0;
      state.boss.heldItem = 'latinha';
      state.boss.heldKind = 'collectible';
      triggerThrowBin();
      const shot1 = state.thrownBins[state.thrownBins.length - 1];
      const cdAfter1 = state.boss.critCooldown;
      // Segundo lançamento imediato ainda no ar (spam!) -> isCrit DEVE ser false!
      state.boss.heldItem = 'pet';
      state.boss.heldKind = 'collectible';
      triggerThrowBin();
      const shot2 = state.thrownBins[state.thrownBins.length - 1];
      return {
        shot1Crit: shot1 ? shot1.isCrit : null,
        shot2Crit: shot2 ? shot2.isCrit : null,
        critCooldownAfterShot1: Number(cdAfter1.toFixed(2)),
      };
    }
    if (cmd === 'boss_act2_shield') {
      state.boss.act = 2;
      state.boss.hpHalfPoints = 20;
      state.boss.bagShieldTimer = 2.4;
      state.boss.heldItem = 'latinha';
      state.boss.heldKind = 'collectible';
      state.boss.heroForceLevel = 1;
      triggerThrowBin();
      return debugInspect();
    }
    if (cmd === 'boss_act3_rain') {
      state.boss.act = 3;
      state.boss.hpHalfPoints = 10;
      state.boss.bagShieldTimer = 0;
      state.boss.rainCooldown = 0.01;
      return debugInspect();
    }
    if (cmd === 'boss_win') {
      state.boss.act = 3;
      state.boss.hpHalfPoints = 1;
      state.boss.bagShieldTimer = 0;
      state.boss.heldItem = 'latinha';
      state.boss.heldKind = 'collectible';
      triggerThrowBin();
      return debugInspect();
    }
    return debugInspect();
  }

  return {
    init,
    startSession,
    startBoss,
    startDedicatedSortingStage,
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
    triggerTruckLane,
    triggerThrowBin,
    triggerSortBin,
    debugInspect,
    _debugAction,
    _startBossForTest: startBoss,
    _loadPhaseForTest: loadPhase,
    _startSortingForTest: startDedicatedSortingStage,
  };
})();
