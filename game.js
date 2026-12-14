/**
 * Motor 2D — Missão Recicla: Localiza Urbanismo
 * Auto-run fácil no celular: toque/segurar = pular, deslizar para baixo = abaixar.
 * 3 fases curtas + Super Chefão do Desperdício, viewport adaptativo (retrato mobile
 * ampliado e paisagem/desktop), anti-farm de pontos e pausa limpa.
 */
window.GameEngine = (() => {
  const COLLECTIBLE_TYPES = ['papel', 'pet', 'plastico', 'vidro', 'latinha'];
  const OBSTACLE_TYPES = ['comida', 'guardanapo', 'isopor', 'pilha', 'rejeito'];

  // Dimensões lógicas adaptativas (atualizadas conforme retrato mobile vs paisagem/desktop)
  let W = 960;
  let H = 540;
  let GROUND_Y = 448;
  let HERO_X = 140;
  let HERO_W = 58;
  let HERO_H = 88;
  let ITEM_SIZE = 50;
  let isPortraitMode = false;

  let canvas = null;
  let ctx = null;
  let rafId = null;
  let lastTs = 0;

  let state = null;
  let callbacks = {};

  // Controles de toque e teclado
  let jumpHeld = false;
  let jumpBufferTimer = 0;
  let touchStartY = null;
  let touchSwipedDown = false;

  function computeLayout() {
    const portrait = window.innerWidth <= 700 && window.innerHeight > window.innerWidth;
    isPortraitMode = portrait;
    if (portrait) {
      // Viewport vertical generoso: herói e itens ~2x maiores na tela do celular em pé!
      W = 540;
      H = 660;
      GROUND_Y = 566;
      HERO_X = 82;
      HERO_W = 70;
      HERO_H = 106;
      ITEM_SIZE = 60;
    } else {
      W = 960;
      H = 540;
      GROUND_Y = 448;
      HERO_X = 140;
      HERO_W = 58;
      HERO_H = 88;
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
        state.boss.x = W - (isPortraitMode ? 168 : 195);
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
      if (dy > 30 && !touchSwipedDown) {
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
    if (state) state.idleTime = 0;
    jumpHeld = true;
    jumpBufferTimer = 0.14;
  }

  function triggerJumpEnd() {
    jumpHeld = false;
  }

  function triggerDuck() {
    if (!state || state.paused || state.mode === 'celebrate') return;
    state.idleTime = 0;
    if (state.hero.y < GROUND_Y - HERO_H - 4) {
      state.hero.vy = Math.max(state.hero.vy, 540);
    }
    state.hero.duckTimer = 0.65;
    window.SoundFX.duck();
  }

  function emptyPhaseItems() {
    return { papel: 0, pet: 0, plastico: 0, vidro: 0, latinha: 0 };
  }

  function startSession(heroId) {
    computeLayout();
    const resolvedHero = heroId === 'maria_latinha' ? 'maria_latinha' : 'ze_coleta';
    state = {
      mode: 'phase', // 'phase' | 'celebrate' | 'boss' | 'idle'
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
      spawnTimer: 0.9,
      bannerTimer: 2.2,
      celebrateTimer: 0,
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
        x: W - (isPortraitMode ? 168 : 195),
        y: GROUND_Y - 190,
        w: isPortraitMode ? 148 : 160,
        h: 190,
        impact: 0,
        hitFlash: 0,
        stunned: 0,
        quizTriggered: false,
        throwTimer: 1.0,
      },
    };

    loadPhase(0);
    lastTs = performance.now();
    if (rafId) cancelAnimationFrame(rafId);
    rafId = requestAnimationFrame(loop);
  }

  function loadPhase(index) {
    const cfg = window.GAME_CONFIG.phases[index];
    state.mode = 'phase';
    state.phaseIndex = index;
    state.scoreAtPhaseStart = state.score;
    state.itemsAtPhaseStart = state.itemsCollected;
    state.phaseScore = 0;
    state.phaseItems = emptyPhaseItems();
    state.streak = 0;
    state.idleTime = 0;
    state.elapsed = 0;
    state.duration = cfg.durationSec;
    state.speed = isPortraitMode ? Math.round(cfg.speed * 0.88) : cfg.speed;
    state.lives = 3;
    state.entities = [];
    state.particles = [];
    state.spawnTimer = 0.85;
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
    const bCfg = window.GAME_CONFIG.boss;
    state.mode = 'boss';
    state.elapsed = 0;
    state.duration = bCfg.durationSec;
    state.speed = 230;
    state.lives = 3;
    state.idleTime = 0;
    state.entities = [];
    state.particles = [];
    state.hero.x = HERO_X;
    state.hero.y = GROUND_Y - HERO_H;
    state.hero.vy = 0;
    state.hero.duckTimer = 0;
    state.hero.invulnTimer = 0.6;
    state.boss.x = W - (isPortraitMode ? 168 : 195);
    state.boss.y = GROUND_Y - state.boss.h;
    state.boss.impact = 0;
    state.boss.hitFlash = 0;
    state.boss.stunned = 0;
    state.boss.quizTriggered = false;
    state.boss.throwTimer = 0.9;
    state.bannerTitle = 'SUPER CHEFÃO DO DESPERDÍCIO!';
    state.bannerSub = 'Colete recicláveis e desvie dos rejeitos!';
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
      addPopup(HERO_X + 44, state.hero.y - 20, `+${bonus} QUIZ!`, '#C8CE4A', '#273E24');
      if (isBossQuiz) {
        state.boss.impact = Math.min(100, state.boss.impact + 36);
        state.boss.hitFlash = 0.8;
        state.boss.stunned = 2.4;
        spawnBurst(state.boss.x + 70, state.boss.y + 80, '#C8CE4A', 26);
        addPopup(state.boss.x + 10, state.boss.y - 10, 'GOLPE ESPECIAL!', '#FFFDE8', '#FA551D');
        window.SoundFX.specialAttack();
      }
    }
    notifyHud();
  }

  function continueAfterPhaseQuiz() {
    if (!state) return;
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
        ? state.boss.impact / 100
        : state.mode === 'celebrate'
        ? 1
        : Math.min(1, state.elapsed / state.duration);
    const label =
      state.mode === 'boss'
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
      bossImpact: Math.round(state.boss.impact),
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

  function spawnPhaseWave() {
    const spawnX = W + 60;
    const roll = Math.random();

    // Anti-idle: se o jogador ficou > 3.2s sem tocar na tela, garante obstáculo no chão
    // para impedir acúmulo passivo de pontos sem jogar.
    if (state.idleTime > 3.2) {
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
        y: GROUND_Y - HERO_H - 72,
        size: ITEM_SIZE,
        vx: -state.speed,
        vy: 0,
      });
      state.spawnTimer = 1.45;
      return;
    }

    if (roll < 0.48) {
      // Arco aéreo de 3 recicláveis (exige um pulo gostoso para coletar!)
      const baseType = COLLECTIBLE_TYPES[Math.floor(Math.random() * COLLECTIBLE_TYPES.length)];
      for (let i = 0; i < 3; i++) {
        const arc = Math.sin((i / 2) * Math.PI) * 58 + HERO_H + 18;
        state.entities.push({
          kind: 'collectible',
          type: i === 1 ? COLLECTIBLE_TYPES[Math.floor(Math.random() * COLLECTIBLE_TYPES.length)] : baseType,
          x: spawnX + i * (ITEM_SIZE + 20),
          y: GROUND_Y - arc,
          size: ITEM_SIZE,
          vx: -state.speed,
          vy: 0,
        });
      }
      state.spawnTimer = 1.45;
    } else if (roll < 0.80) {
      // Obstáculo único no chão (pular!) + reciclável bônus acima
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
        y: GROUND_Y - HERO_H - 74,
        size: ITEM_SIZE,
        vx: -state.speed,
        vy: 0,
      });
      state.spawnTimer = 1.6;
    } else {
      // Obstáculo aéreo na altura da cabeça (abaixar!) + reciclável no chão para quem abaixou
      const obsType = OBSTACLE_TYPES[Math.floor(Math.random() * OBSTACLE_TYPES.length)];
      state.entities.push({
        kind: 'obstacle',
        type: obsType,
        x: spawnX,
        y: GROUND_Y - HERO_H - 18,
        size: ITEM_SIZE - 4,
        vx: -state.speed,
        vy: 0,
        aerial: true,
      });
      state.entities.push({
        kind: 'collectible',
        type: COLLECTIBLE_TYPES[Math.floor(Math.random() * COLLECTIBLE_TYPES.length)],
        x: spawnX + 10,
        y: GROUND_Y - ITEM_SIZE + 4,
        size: ITEM_SIZE - 4,
        vx: -state.speed,
        vy: 0,
      });
      state.spawnTimer = 1.65;
    }
  }

  function spawnBossProjectile() {
    const isCollectible = state.idleTime > 3.2 ? false : Math.random() < 0.66;
    const type = isCollectible
      ? COLLECTIBLE_TYPES[Math.floor(Math.random() * COLLECTIBLE_TYPES.length)]
      : OBSTACLE_TYPES[Math.floor(Math.random() * OBSTACLE_TYPES.length)];

    const lane = Math.random();
    let targetY = GROUND_Y - ITEM_SIZE + 2;
    if (isCollectible) {
      // Recicláveis do chefão vêm principalmente no alto ou meio (incentivando pulo ativo)
      targetY = lane < 0.65 ? GROUND_Y - HERO_H - 52 : GROUND_Y - ITEM_SIZE + 2;
    } else {
      targetY = lane < 0.55 ? GROUND_Y - ITEM_SIZE + 2 : GROUND_Y - HERO_H - 16;
    }

    const baseVx = isPortraitMode ? 220 : 255;
    state.entities.push({
      kind: isCollectible ? 'collectible' : 'obstacle',
      type,
      x: state.boss.x - 10,
      y: targetY,
      size: ITEM_SIZE,
      vx: -(baseVx + Math.random() * 50),
      vy: 0,
    });
    state.boss.throwTimer = state.boss.stunned > 0 ? 1.4 : 1.05;
  }

  function update(dt) {
    if (!state || state.paused || state.mode === 'idle') return;

    state.animTime += dt;

    // Estado de comemoração ao vencer a fase (confetes + pose alegre por 1.75s)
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
    if (state.mode === 'phase') {
      state.scrollX += state.speed * dt;
    } else {
      state.scrollX += 40 * dt;
    }

    if (state.bannerTimer > 0) state.bannerTimer -= dt;

    const hero = state.hero;
    const onGround = hero.y >= GROUND_Y - HERO_H - 0.5;
    if (onGround) {
      hero.coyoteTimer = 0.14;
      if (Math.random() < dt * 9) {
        state.particles.push({
          x: hero.x + 8,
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
      hero.vy = isPortraitMode ? -760 : -710;
      hero.coyoteTimer = 0;
      hero.duckTimer = 0;
      jumpBufferTimer = 0;
      spawnBurst(hero.x + HERO_W / 2, GROUND_Y - 4, '#FFFDE8', 6);
      window.SoundFX.jump();
    }

    const gravity = jumpHeld && hero.vy < 0 ? 1080 : 1920;
    hero.vy += gravity * dt;
    hero.y += hero.vy * dt;
    if (hero.y > GROUND_Y - HERO_H) {
      hero.y = GROUND_Y - HERO_H;
      hero.vy = 0;
    }

    if (state.mode === 'phase') {
      state.spawnTimer -= dt;
      if (state.spawnTimer <= 0 && state.elapsed < state.duration - 2.0) {
        spawnPhaseWave();
      }
    } else if (state.mode === 'boss') {
      if (state.boss.hitFlash > 0) state.boss.hitFlash -= dt;
      if (state.boss.stunned > 0) state.boss.stunned -= dt;
      state.boss.throwTimer -= dt;
      if (state.boss.throwTimer <= 0) {
        spawnBossProjectile();
      }

      if (!state.boss.quizTriggered && (state.boss.impact >= 45 || state.elapsed >= 13)) {
        state.boss.quizTriggered = true;
        state.paused = true;
        if (callbacks.onTriggerQuiz) {
          callbacks.onTriggerQuiz({ isBoss: true, phaseIndex: 3 });
        }
        return;
      }
    }

    const isDucking = hero.duckTimer > 0 && hero.y >= GROUND_Y - HERO_H - 12;
    const hbX = hero.x + 12;
    const hbW = HERO_W - 24;
    const hbY = isDucking ? hero.y + Math.round(HERO_H * 0.42) : hero.y + 10;
    const hbH = isDucking ? Math.round(HERO_H * 0.56) : HERO_H - 14;

    const maxPhaseScore = window.GAME_CONFIG.maxPhaseScore || 300;

    for (let i = state.entities.length - 1; i >= 0; i--) {
      const ent = state.entities[i];
      ent.x += ent.vx * dt;
      ent.y += ent.vy * dt;

      if (ent.x + ent.size < -70) {
        state.entities.splice(i, 1);
        continue;
      }

      const pad = ent.kind === 'collectible' ? -6 : 9;
      const ex = ent.x + pad;
      const ey = ent.y + pad;
      const es = ent.size - pad * 2;

      const overlaps =
        hbX < ex + es &&
        hbX + hbW > ex &&
        hbY < ey + es &&
        hbY + hbH > ey;

      if (overlaps) {
        if (ent.kind === 'collectible') {
          const canScore = state.mode === 'boss' || state.phaseScore < maxPhaseScore;
          if (canScore) {
            state.score += 10;
            if (state.mode === 'phase') state.phaseScore += 10;
          }
          state.itemsCollected += 1;
          state.streak += 1;
          if (state.phaseItems && ent.type in state.phaseItems) {
            state.phaseItems[ent.type] += 1;
          }
          spawnBurst(ent.x + ent.size / 2, ent.y + ent.size / 2, '#C8CE4A', 10);
          addPopup(ent.x + 16, ent.y, canScore ? '+10' : 'LIMITE!', '#C8CE4A', '#273E24');
          if (state.mode === 'boss') {
            state.boss.impact = Math.min(100, state.boss.impact + 14);
            state.boss.hitFlash = 0.25;
            window.SoundFX.bossHit();
          } else {
            window.SoundFX.collect(state.streak);
          }
          state.entities.splice(i, 1);
        } else if (hero.invulnTimer <= 0) {
          state.lives -= 1;
          state.streak = 0;
          hero.invulnTimer = 1.6;
          spawnBurst(hero.x + HERO_W / 2, hero.y + HERO_H / 2, '#FA551D', 14);
          addPopup(hero.x + 28, hero.y - 12, 'OPA! REJEITO!', '#FFFDE8', '#B91C1C');
          window.SoundFX.hurt();
          state.entities.splice(i, 1);

          if (state.lives <= 0) {
            if (state.mode === 'phase') {
              // ANTI-FARM: zera os pontos/itens coletados NESTA fase, mantendo fases concluídas e quizzes!
              state.score = state.scoreAtPhaseStart;
              state.itemsCollected = state.itemsAtPhaseStart;
              state.phaseScore = 0;
              state.phaseItems = emptyPhaseItems();
              state.streak = 0;
              state.bannerTitle = 'TENTANDO DE NOVO!';
              state.bannerSub = 'Os pontos desta fase recomeçam do zero.';
              state.bannerTimer = 2.2;
              state.lives = 3;
              state.elapsed = 0;
              state.entities = [];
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
      state.celebrateTimer = 1.75;
      state.entities = [];
      state.hero.y = GROUND_Y - HERO_H;
      state.hero.vy = 0;
      state.hero.duckTimer = 0;
      state.bannerTitle = '🎉 FASE SUPERADA!';
      state.bannerSub = `${window.GAME_CONFIG.phases[state.phaseIndex].name} concluída!`;
      state.bannerTimer = 1.75;
      spawnBurst(state.hero.x + HERO_W / 2, state.hero.y + 10, '#C8CE4A', 22);
      spawnBurst(W / 2, 160, '#FA551D', 24);
      window.SoundFX.phaseClear();
      notifyHud();
      return;
    }

    if (state.mode === 'boss') {
      if (state.boss.impact >= 100) {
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
    if (won) {
      state.bossDefeated = true;
      state.score += 250;
      window.SoundFX.victory();
    }
    if (callbacks.onSessionFinish) {
      callbacks.onSessionFinish(getSessionStats());
    }
  }

  function draw() {
    if (!ctx || !state) return;
    ctx.clearRect(0, 0, W, H);

    const bgType =
      state.mode === 'boss'
        ? 'boss'
        : window.GAME_CONFIG.phases[state.phaseIndex].bgType;

    window.Sprites.drawBackground(ctx, bgType, W, H, GROUND_Y, state.scrollX);

    if (state.mode === 'boss') {
      window.Sprites.drawBoss(
        ctx,
        state.boss.x,
        state.boss.y,
        state.boss.w,
        state.boss.h,
        state.animTime,
        state.boss.hitFlash,
        state.boss.stunned
      );
    }

    for (const ent of state.entities) {
      if (ent.kind === 'collectible') {
        window.Sprites.drawCollectible(ctx, ent.type, ent.x, ent.y, ent.size, state.animTime);
      } else {
        window.Sprites.drawObstacle(ctx, ent.type, ent.x, ent.y, ent.size, state.animTime);
      }
    }

    const celebrating = state.mode === 'celebrate';
    const isJumping = !celebrating && state.hero.y < GROUND_Y - HERO_H - 2;
    const isDucking = !celebrating && state.hero.duckTimer > 0 && !isJumping;
    window.Sprites.drawHero(ctx, state.heroId, state.hero.x, state.hero.y, HERO_W, HERO_H, {
      animTime: state.animTime,
      isJumping,
      isDucking,
      celebrating,
      hurtBlink: state.hero.invulnTimer > 0,
    });

    for (const p of state.particles) {
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // Popups flutuantes com fundo pílula de alto contraste (Item 11)
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (const pop of state.popups) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, pop.life / pop.maxLife);
      ctx.font = '400 22px "Anton", Impact, sans-serif';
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

    // Banner de entrada / fase superada / tentando de novo
    if (state.bannerTimer > 0) {
      const alpha = Math.min(1, state.bannerTimer * 1.4);
      const bw = Math.min(W - 36, 540);
      const bh = 104;
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.fillStyle = 'rgba(39, 62, 36, 0.94)';
      ctx.beginPath();
      ctx.roundRect(W / 2 - bw / 2, Math.round(H * 0.22), bw, bh, 18);
      ctx.fill();
      ctx.strokeStyle = '#C8CE4A';
      ctx.lineWidth = 4;
      ctx.stroke();

      ctx.fillStyle = '#FFFDE8';
      ctx.font = `400 ${isPortraitMode ? 30 : 36}px "Anton", Impact, sans-serif`;
      ctx.textAlign = 'center';
      ctx.fillText(state.bannerTitle, W / 2, Math.round(H * 0.22) + 46);

      ctx.fillStyle = '#C8CE4A';
      ctx.font = `700 ${isPortraitMode ? 15 : 17}px "Plus Jakarta Sans", sans-serif`;
      ctx.fillText(state.bannerSub, W / 2, Math.round(H * 0.22) + 80);
      ctx.restore();
    }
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
