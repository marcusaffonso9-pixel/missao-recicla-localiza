/**
 * Motor 2D — Missão Recicla: Localiza Urbanismo (Rodada 2)
 * - Viewport retrato ampliado (420x680) para celular em pé (390x844)
 * - Tutorial jogável de 10s na primeira partida
 * - Combo 2x (5+ seguidos) + itens especiais (dourado +50, coração, ímã 5s, escudo)
 * - Anti-farm e Chefão anti-inatividade com barra de HP encolhendo
 * - Aviso antecipado de rejeito aéreo, tremidinha, vibração e limpeza total entre fases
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
      // Viewport retrato amplo: herói e itens bem grandes, sem céu vazio desperdiçado!
      W = 420;
      H = 680;
      GROUND_Y = 588;
      HERO_X = 68;
      HERO_W = 84;
      HERO_H = 124;
      ITEM_SIZE = 62;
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
      if (!state || state.paused || state.mode === 'idle' || state.mode === 'celebrate') return;
      if (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW') {
        e.preventDefault();
        triggerJumpStart();
      } else if (e.code === 'ArrowDown' || e.code === 'KeyS') {
        e.preventDefault();
        triggerDuck();
      } else if (e.code === 'Escape' || e.code === 'KeyP') {
        e.preventDefault();
        if (callbacks.onRequestPause) callbacks.onRequestPause();
      }
    });
    window.addEventListener('keyup', (e) => {
      if (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW') {
        jumpHeld = false;
      }
    });

    canvas.addEventListener('touchstart', (e) => {
      if (!state || state.paused || state.mode === 'idle' || state.mode === 'celebrate') return;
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
      if (dy > 28 && !touchSwipedDown) {
        touchSwipedDown = true;
        jumpHeld = false;
        triggerDuck();
      }
    }, { passive: false });

    canvas.addEventListener('touchend', () => {
      jumpHeld = false;
      touchStartY = null;
    });

    canvas.addEventListener('mousedown', (e) => {
      if (!state || state.paused || state.mode === 'idle' || state.mode === 'celebrate') return;
      if (e.button !== 0) return;
      window.SoundFX.unlock();
      triggerJumpStart();
    });
    window.addEventListener('mouseup', () => {
      jumpHeld = false;
    });
  }

  function triggerJumpStart() {
    if (state) {
      state.idleTime = 0;
      state.activeActionTimer = 1.9;
    }
    jumpHeld = true;
    jumpBufferTimer = 0.15;
  }

  function triggerJumpEnd() {
    jumpHeld = false;
  }

  function triggerDuck() {
    if (!state || state.paused || state.mode === 'celebrate') return;
    state.idleTime = 0;
    state.activeActionTimer = 1.9;
    if (state.hero.y < GROUND_Y - HERO_H - 4) {
      state.hero.vy = Math.max(state.hero.vy, 560);
    }
    state.hero.duckTimer = 0.68;
    window.SoundFX.duck();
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
    state.shakeTimer = 0;
  }

  function startSession(heroId, options = {}) {
    computeLayout();
    const resolvedHero = heroId === 'maria_latinha' ? 'maria_latinha' : 'ze_coleta';
    const bossW = isPortraitMode ? 142 : 162;
    const bossH = isPortraitMode ? 178 : 192;

    state = {
      mode: 'phase', // 'tutorial' | 'phase' | 'celebrate' | 'boss' | 'idle'
      paused: false,
      heroId: resolvedHero,
      phaseIndex: 0,
      score: 0,
      scoreAtPhaseStart: 0,
      itemsAtPhaseStart: 0,
      phaseScore: 0,
      phaseItems: emptyPhaseItems(),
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
      duration: 24,
      speed: 235,
      lives: 3,
      entities: [],
      particles: [],
      popups: [],
      aerialWarnings: [],
      spawnTimer: 0.9,
      specialTimer: 7.5,
      bannerTimer: 2.0,
      celebrateTimer: 0,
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
        hp: 100, // encolhe de 100 até 0!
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

  // Item 16: Tutorial jogável de 10 segundos na primeira vez
  function loadTutorial() {
    clearTransientEffects();
    state.mode = 'tutorial';
    state.elapsed = 0;
    state.duration = 10;
    state.speed = isPortraitMode ? 185 : 215;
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
    state.speed = isPortraitMode ? Math.round(cfg.speed * 0.84) : cfg.speed;
    state.lives = 3;
    state.spawnTimer = 0.85;
    state.specialTimer = 7 + Math.random() * 4;
    state.hero.x = HERO_X;
    state.hero.y = GROUND_Y - HERO_H;
    state.hero.vy = 0;
    state.hero.duckTimer = 0;
    state.hero.invulnTimer = 0.6;
    state.bannerTitle = cfg.name.toUpperCase();
    state.bannerSub = cfg.location;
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
    state.hero.x = HERO_X;
    state.hero.y = GROUND_Y - HERO_H;
    state.hero.vy = 0;
    state.hero.duckTimer = 0;
    state.hero.invulnTimer = 0.6;
    state.boss.hp = 100;
    state.boss.hitFlash = 0;
    state.boss.stunned = 0;
    state.boss.quizTriggered = false;
    state.boss.throwTimer = 0.9;
    state.bannerTitle = 'SUPER CHEFÃO DO DESPERDÍCIO!';
    state.bannerSub = 'Pule para pegar recicláveis e zerar o HP dele!';
    state.bannerTimer = 2.4;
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

  function applyQuizResult(isCorrect, isBossQuiz) {
    if (!state) return;
    state.quizTotal += 1;
    if (isCorrect) {
      state.quizCorrect += 1;
      const bonus = isBossQuiz ? 100 : 50;
      state.score += bonus;
      if (isBossQuiz) {
        state.boss.hp = Math.max(0, state.boss.hp - 36);
        state.boss.hitFlash = 0.8;
        state.boss.stunned = 2.4;
        spawnBurst(state.boss.x + state.boss.w / 2, state.boss.y + 80, '#C8CE4A', 28);
        addPopup(state.boss.x + 20, state.boss.y + 20, 'GOLPE ESPECIAL!', '#FFFDE8', '#FA551D');
        window.SoundFX.specialAttack();
        vibrate([35, 25, 60]);
      }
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
    return {
      score: state.score,
      itemsCollected: state.itemsCollected,
      bossDefeated: state.bossDefeated,
      quizCorrect: state.quizCorrect,
      quizTotal: state.quizTotal,
      heroId: state.heroId,
    };
  }

  function notifyHud() {
    if (!callbacks.onHudUpdate || !state) return;
    const progress =
      state.mode === 'boss'
        ? (100 - state.boss.hp) / 100
        : state.mode === 'celebrate'
        ? 1
        : Math.min(1, state.elapsed / state.duration);
    const label =
      state.mode === 'tutorial'
        ? 'TREINO RÁPIDO'
        : state.mode === 'boss'
        ? 'SUPER CHEFÃO'
        : window.GAME_CONFIG.phases[state.phaseIndex].name;
    callbacks.onHudUpdate({
      score: state.score,
      lives: state.lives,
      items: state.itemsCollected,
      progress,
      label,
      mode: state.mode,
      timeLeft: Math.max(0, Math.ceil(state.duration - state.elapsed)),
      bossHp: Math.round(state.boss.hp),
      combo: state.streak >= 5,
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

  function queueAerialHazard(yPos, speed) {
    // Item 14: aviso visual antecipado antes de entrar rejeito aéreo!
    state.aerialWarnings.push({ y: yPos + ITEM_SIZE / 2, life: 0.65, maxLife: 0.65 });
    const obsType = OBSTACLE_TYPES[Math.floor(Math.random() * OBSTACLE_TYPES.length)];
    state.entities.push({
      kind: 'obstacle',
      type: obsType,
      x: W + 115,
      y: yPos,
      size: ITEM_SIZE - 4,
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
      state.spawnTimer = 1.4;
      return;
    }

    if (roll < 0.48) {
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
      state.spawnTimer = 1.45;
    } else if (roll < 0.8) {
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
      state.spawnTimer = 1.6;
    } else {
      const aerialY = GROUND_Y - HERO_H - 12;
      queueAerialHazard(aerialY, state.speed);
      state.entities.push({
        kind: 'collectible',
        type: COLLECTIBLE_TYPES[Math.floor(Math.random() * COLLECTIBLE_TYPES.length)],
        x: W + 120,
        y: GROUND_Y - ITEM_SIZE + 4,
        size: ITEM_SIZE - 4,
        vx: -state.speed,
        vy: 0,
      });
      state.spawnTimer = 1.75;
    }
  }

  function spawnSpecialItem() {
    // Item 10: dourado (+50), coracao (+1 vida), ima (5s), escudo (anti-rejeito)
    let type = SPECIAL_TYPES[Math.floor(Math.random() * SPECIAL_TYPES.length)];
    if (type === 'coracao' && state.lives >= 3) type = 'dourado';
    if (type === 'escudo' && state.shieldActive) type = 'ima';
    state.entities.push({
      kind: 'special',
      type,
      x: W + 70,
      y: GROUND_Y - HERO_H - 64,
      size: ITEM_SIZE,
      vx: -state.speed,
      vy: 0,
    });
  }

  function spawnBossProjectile() {
    // Item 5: Chefão não premia inatividade — se o jogador não age, arremessa rejeito no chão!
    const playerIdle = state.idleTime > 2.6;
    const isCollectible = playerIdle ? false : Math.random() < 0.64;
    const type = isCollectible
      ? COLLECTIBLE_TYPES[Math.floor(Math.random() * COLLECTIBLE_TYPES.length)]
      : OBSTACLE_TYPES[Math.floor(Math.random() * OBSTACLE_TYPES.length)];

    let targetY = GROUND_Y - ITEM_SIZE + 2;
    if (isCollectible) {
      // Recicláveis do chefão vêm SEMPRE em altura de pulo (exigem ação do jogador!)
      targetY = GROUND_Y - HERO_H - 58;
    } else {
      const high = !playerIdle && Math.random() < 0.4;
      targetY = high ? GROUND_Y - HERO_H - 12 : GROUND_Y - ITEM_SIZE + 2;
      if (high) {
        state.aerialWarnings.push({ y: targetY + ITEM_SIZE / 2, life: 0.55, maxLife: 0.55 });
      }
    }

    const baseVx = isPortraitMode ? 210 : 255;
    state.entities.push({
      kind: isCollectible ? 'collectible' : 'obstacle',
      type,
      x: state.boss.x - 10,
      y: targetY,
      size: ITEM_SIZE,
      vx: -(baseVx + Math.random() * 45),
      vy: 0,
    });
    state.boss.throwTimer = state.boss.stunned > 0 ? 1.45 : 1.05;
  }

  function update(dt) {
    if (!state || state.paused || state.mode === 'idle') return;

    state.animTime += dt;
    if (state.shakeTimer > 0) state.shakeTimer = Math.max(0, state.shakeTimer - dt);
    if (state.dizzyTimer > 0) state.dizzyTimer = Math.max(0, state.dizzyTimer - dt);
    if (state.magnetTimer > 0) state.magnetTimer = Math.max(0, state.magnetTimer - dt);
    if (state.activeActionTimer > 0) state.activeActionTimer = Math.max(0, state.activeActionTimer - dt);

    for (let i = state.aerialWarnings.length - 1; i >= 0; i--) {
      state.aerialWarnings[i].life -= dt;
      if (state.aerialWarnings[i].life <= 0) state.aerialWarnings.splice(i, 1);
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
    state.scrollX += (state.mode === 'boss' ? 40 : state.speed) * dt;
    if (state.bannerTimer > 0) state.bannerTimer -= dt;

    // Física do herói (coyote time 150ms + buffer 150ms)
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
    if (hero.duckTimer > 0) hero.duckTimer -= dt;
    if (hero.invulnTimer > 0) hero.invulnTimer -= dt;

    if (jumpBufferTimer > 0 && hero.coyoteTimer > 0) {
      hero.vy = isPortraitMode ? -790 : -720;
      hero.coyoteTimer = 0;
      hero.duckTimer = 0;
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

    // Spawns por modo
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
        state.bannerSub = 'Deslize para baixo ou toque em ABAIXAR!';
        state.bannerTimer = 2.6;
        queueAerialHazard(GROUND_Y - HERO_H - 12, state.speed * 0.92);
      } else if (state.elapsed >= state.duration) {
        localStorage.setItem('mr_tut_done', '1');
        loadPhase(0);
        return;
      }
    } else if (state.mode === 'phase') {
      state.spawnTimer -= dt;
      if (state.spawnTimer <= 0 && state.elapsed < state.duration - 2.0) {
        spawnPhaseWave();
      }
      state.specialTimer -= dt;
      if (state.specialTimer <= 0 && state.elapsed < state.duration - 3.5) {
        spawnSpecialItem();
        state.specialTimer = 8.5 + Math.random() * 4.5;
      }
    } else if (state.mode === 'boss') {
      if (state.boss.hitFlash > 0) state.boss.hitFlash -= dt;
      if (state.boss.stunned > 0) state.boss.stunned -= dt;
      state.boss.throwTimer -= dt;
      if (state.boss.throwTimer <= 0) {
        spawnBossProjectile();
      }
      if (!state.boss.quizTriggered && (state.boss.hp <= 55 || state.elapsed >= 13)) {
        state.boss.quizTriggered = true;
        state.paused = true;
        if (callbacks.onTriggerQuiz) {
          callbacks.onTriggerQuiz({ isBoss: true, phaseIndex: 3 });
        }
        return;
      }
    }

    // Hitbox perdoadora (Item 14)
    const isDucking = hero.duckTimer > 0 && hero.y >= GROUND_Y - HERO_H - 12;
    const hbX = hero.x + Math.round(HERO_W * 0.2);
    const hbW = Math.round(HERO_W * 0.6);
    const hbY = isDucking ? hero.y + Math.round(HERO_H * 0.46) : hero.y + Math.round(HERO_H * 0.14);
    const hbH = isDucking ? Math.round(HERO_H * 0.52) : Math.round(HERO_H * 0.82);

    const maxPhaseScore = window.GAME_CONFIG.maxPhaseScore || 350;

    for (let i = state.entities.length - 1; i >= 0; i--) {
      const ent = state.entities[i];

      // Ímã (5s) puxa recicláveis próximos suavemente para o herói!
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
          if (ent.type === 'dourado') {
            const pts = state.mode === 'phase' ? Math.min(50, Math.max(0, maxPhaseScore - state.phaseScore)) : 50;
            state.score += pts;
            if (state.mode === 'phase') state.phaseScore += pts;
            addPopup(ent.x + 14, ent.y, pts > 0 ? `+${pts} OURO!` : 'OURO!', '#FACC15', '#78350F');
          } else if (ent.type === 'coracao') {
            state.lives = Math.min(3, state.lives + 1);
            addPopup(ent.x + 14, ent.y, '+1 ❤️ VIDA!', '#FFFDE8', '#DC2626');
          } else if (ent.type === 'ima') {
            state.magnetTimer = 5.0;
            addPopup(ent.x + 14, ent.y, '🧲 ÍMÃ 5s!', '#FFFDE8', '#FA551D');
          } else if (ent.type === 'escudo') {
            state.shieldActive = true;
            addPopup(ent.x + 14, ent.y, '🛡️ ESCUDO!', '#FFFDE8', '#1B198C');
          }
          spawnBurst(ent.x + ent.size / 2, ent.y + ent.size / 2, '#FACC15', 16);
          window.SoundFX.quizCorrect();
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

          // Item 5: No Chefão só conta se o jogador agiu (pulou/agachou) recentemente!
          if (state.mode === 'boss' && state.activeActionTimer <= 0) {
            state.entities.splice(i, 1);
            continue;
          }

          state.streak += 1;
          const mult = state.streak >= 5 ? 2 : 1;
          const basePts = 10 * mult;
          const canScore = state.mode === 'boss' || state.phaseScore < maxPhaseScore;
          const pts = state.mode === 'phase' ? Math.min(basePts, Math.max(0, maxPhaseScore - state.phaseScore)) : basePts;

          if (pts > 0) {
            state.score += pts;
            if (state.mode === 'phase') state.phaseScore += pts;
          }
          state.itemsCollected += 1;
          if (state.phaseItems && ent.type in state.phaseItems) {
            state.phaseItems[ent.type] += 1;
          }
          spawnBurst(ent.x + ent.size / 2, ent.y + ent.size / 2, mult === 2 ? '#FACC15' : '#C8CE4A', 11);
          addPopup(
            ent.x + 16,
            ent.y,
            pts > 0 ? (mult === 2 ? `+${pts} 2X!` : `+${pts}`) : 'TETO!',
            mult === 2 ? '#FACC15' : '#C8CE4A',
            '#273E24'
          );
          if (state.mode === 'boss') {
            state.boss.hp = Math.max(0, state.boss.hp - 15);
            state.boss.hitFlash = 0.25;
            window.SoundFX.bossHit();
          } else {
            window.SoundFX.collect(state.streak);
          }
          vibrate(14);
          state.entities.splice(i, 1);
        } else if (hero.invulnTimer <= 0) {
          if (state.mode === 'tutorial') {
            addPopup(hero.x + 28, hero.y - 12, 'ABAIXE A TEMPO!', '#FFFDE8', '#FA551D');
            state.entities.splice(i, 1);
            continue;
          }

          // Escudo anti-rejeito absorve 1 batida!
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

          state.lives -= 1;
          state.streak = 0;
          state.shakeTimer = 0.24;
          state.dizzyTimer = 1.1;
          hero.invulnTimer = 1.6;
          spawnBurst(hero.x + HERO_W / 2, hero.y + HERO_H / 2, '#FA551D', 14);
          addPopup(hero.x + 28, hero.y - 12, 'OPA! REJEITO!', '#FFFDE8', '#B91C1C');
          window.SoundFX.hurt();
          vibrate(45);
          state.entities.splice(i, 1);

          if (state.lives <= 0) {
            if (state.mode === 'phase') {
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
            } else {
              finishBoss(false);
              return;
            }
          }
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
      state.mode = 'celebrate';
      state.celebrateTimer = 1.7;
      state.entities = [];
      state.popups = [];
      state.aerialWarnings = [];
      state.hero.y = GROUND_Y - HERO_H;
      state.hero.vy = 0;
      state.hero.duckTimer = 0;
      state.bannerTitle = '🎉 FASE SUPERADA!';
      state.bannerSub = `${window.GAME_CONFIG.phases[state.phaseIndex].name} concluída!`;
      state.bannerTimer = 1.7;
      spawnBurst(state.hero.x + HERO_W / 2, state.hero.y + 10, '#C8CE4A', 22);
      spawnBurst(W / 2, 160, '#FA551D', 24);
      window.SoundFX.phaseClear();
      vibrate([35, 30, 55]);
      notifyHud();
      return;
    }

    if (state.mode === 'boss') {
      if (state.boss.hp <= 0) {
        finishBoss(true);
        return;
      }
      if (state.elapsed >= state.duration) {
        finishBoss(false);
        return;
      }
    }

    notifyHud();
  }

  function finishBoss(won) {
    state.paused = true;
    state.mode = 'idle';
    clearTransientEffects();
    if (won) {
      state.bossDefeated = true;
      state.score += 250;
      window.SoundFX.victory();
      vibrate([40, 30, 40, 30, 80]);
    }
    if (callbacks.onSessionFinish) {
      callbacks.onSessionFinish(getSessionStats());
    }
  }

  function draw() {
    if (!ctx || !state) return;
    ctx.clearRect(0, 0, W, H);

    ctx.save();
    // Tremidinha ao perder coração (Item 11)
    if (state.shakeTimer > 0) {
      const mag = (state.shakeTimer / 0.24) * 8;
      ctx.translate((Math.random() - 0.5) * mag * 2, (Math.random() - 0.5) * mag * 2);
    }

    const bgType =
      state.mode === 'boss'
        ? 'boss'
        : state.mode === 'tutorial'
        ? 'sede'
        : window.GAME_CONFIG.phases[state.phaseIndex].bgType;

    window.Sprites.drawBackground(ctx, bgType, W, H, GROUND_Y, state.scrollX, state.animTime);

    if (state.mode === 'boss') {
      window.Sprites.drawBoss(
        ctx,
        state.boss.x,
        state.boss.y,
        state.boss.w,
        state.boss.h,
        state.animTime,
        state.boss.hitFlash,
        state.boss.stunned,
        state.boss.hp
      );
    }

    for (const ent of state.entities) {
      if (ent.kind === 'collectible' || ent.kind === 'special') {
        window.Sprites.drawCollectible(ctx, ent.type, ent.x, ent.y, ent.size, state.animTime);
      } else {
        window.Sprites.drawObstacle(ctx, ent.type, ent.x, ent.y, ent.size, state.animTime);
      }
    }

    // Aviso antecipado antes de rejeito aéreo (Item 14)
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

    const celebrating = state.mode === 'celebrate';
    const isJumping = !celebrating && state.hero.y < GROUND_Y - HERO_H - 2;
    const isDucking = !celebrating && state.hero.duckTimer > 0 && !isJumping;
    window.Sprites.drawHero(ctx, state.heroId, state.hero.x, state.hero.y, HERO_W, HERO_H, GROUND_Y, {
      animTime: state.animTime,
      isJumping,
      isDucking,
      celebrating,
      hurtBlink: state.hero.invulnTimer > 0,
      comboActive: state.streak >= 5,
      shieldActive: state.shieldActive,
      magnetActive: state.magnetTimer > 0,
      dizzyTimer: state.dizzyTimer,
    });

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
      ctx.font = '400 21px "Anton", Impact, sans-serif';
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
      ctx.font = `400 ${isPortraitMode ? 28 : 34}px "Anton", Impact, sans-serif`;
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

  return {
    init,
    startSession,
    skipTutorial,
    pause,
    resume,
    isPaused,
    stop,
    triggerJumpStart,
    triggerJumpEnd,
    triggerDuck,
    applyQuizResult,
    continueAfterPhaseQuiz,
    getSessionStats,
  };
})();
