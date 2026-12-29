/**
 * Controlador de Telas — Missão Recicla: Localiza Urbanismo (Prompt Final)
 * - Trajetória em 5 etapas: Sede (50s) → Rua (45s) → Caminhão Top-Down (48s) → Galpão (35s) + Triagem 60s → Chefão (100s / 16 seg)
 * - Transições enxutas em 1–2 cliques (Mapa + resumo integrados, abertura "HORA DA COLETA!", pausa com alerta antes da Triagem 60s)
 * - Bônus de rapidez do Quiz variando de verdade com o tempo de resposta (+50 acerto + até +40 rapidez)
 * - Explicação de teto de pontos e faixas de estrelas na tela final, números oficiais 14/12/2026 sem erros, zero avisos técnicos
 */
(() => {
  const $ = (sel) => document.querySelector(sel);
  const $$ = (sel) => Array.from(document.querySelectorAll(sel));

  const PUBLIC_URL = 'https://marcusaffonso9-pixel.github.io/missao-recicla-localiza/';
  const DAILY_GOAL = (window.GAME_CONFIG && window.GAME_CONFIG.dailyGoal) || 2500;

  let currentPlayer = null;
  let selectedHeroId = 'ze_coleta';
  let draftPhotoUrl = '';
  let sessionQuestionIds = [];
  let factIndex = Math.floor(Math.random() * window.GAME_CONFIG.impactFacts.length);
  let activeQuizContext = null;
  let pendingPhaseResultData = null;
  let adminUnlocked = false;
  let sessionAdminPass = '';
  let sessionsPlayedThisDevice = Number(localStorage.getItem('mr_runs_count') || '0');
  let quizTimerInterval = null;
  let mapWalkRaf = null;
  let mapUnlockTimeout = null;
  let mapContinueCallback = null;
  let mapReplayCallback = null;
  let sortingCountdownTimer = null;
  let visibilityPauseTimer = null;
  let presenceTimer = null;

  let lastSessionSummary = { score: 0, rank: null };
  let lastShareCard = null;

  let secretTapCount = 0;
  let secretTapResetTimer = null;

  function showScreen(id) {
    $$('.screen').forEach((s) => s.classList.remove('active'));
    const el = $(`#${id}`);
    if (el) el.classList.add('active');
    if (id !== 'screen-game' && id !== 'screen-map') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } else {
      window.scrollTo({ top: 0, behavior: 'instant' });
    }
  }

  function escapeHtml(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function syncMuteIcons() {
    const isMuted = window.SoundFX.isMuted();
    const icon = isMuted ? '🔇' : '🔊';
    if ($('#btn-mute')) $('#btn-mute').textContent = icon;
    const homeMute = $('#btn-mute-home');
    if (homeMute) {
      homeMute.classList.toggle('muted', isMuted);
      homeMute.setAttribute('aria-pressed', isMuted ? 'true' : 'false');
    }
  }

  function copyGameLink(btnEl) {
    window.SoundFX.click();
    const orig = btnEl.textContent;
    const done = () => {
      btnEl.textContent = '✅ LINK COPIADO!';
      setTimeout(() => { btnEl.textContent = orig; }, 1800);
    };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(PUBLIC_URL).then(done).catch(() => {
        window.prompt('Copie o link do jogo:', PUBLIC_URL);
      });
    } else {
      window.prompt('Copie o link do jogo:', PUBLIC_URL);
    }
  }

  function getActiveHeroId() {
    if (currentPlayer && currentPlayer.hero === 'maria_latinha') return 'maria_latinha';
    if (currentPlayer && currentPlayer.hero === 'ze_coleta') return 'ze_coleta';
    return selectedHeroId === 'maria_latinha' ? 'maria_latinha' : 'ze_coleta';
  }

  function hasConsentedPhoto(player) {
    if (!player) return false;
    const url = player.photoUrl || player.photo_url;
    if (!url) return false;
    if (player.photoConsent === false) return false;
    return true;
  }

  function getPlayerPortraitUrl(player, pose = 'idle') {
    if (hasConsentedPhoto(player)) {
      return player.photoUrl || player.photo_url;
    }
    return window.Sprites.getHeroAvatar((player && player.hero) || getActiveHeroId(), pose);
  }

  function processPhotoFile(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onerror = () => reject(new Error('Erro ao ler imagem'));
      reader.onload = () => {
        const img = new Image();
        img.onerror = () => reject(new Error('Imagem inválida'));
        img.onload = () => {
          const size = 256;
          const c = document.createElement('canvas');
          c.width = size;
          c.height = size;
          const ctx = c.getContext('2d');
          const minSide = Math.min(img.width, img.height);
          const sx = (img.width - minSide) / 2;
          const sy = (img.height - minSide) / 2;
          ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, size, size);
          resolve(c.toDataURL('image/jpeg', 0.8));
        };
        img.src = reader.result;
      };
      reader.readAsDataURL(file);
    });
  }

  function syncPhotoPreviewUI(url, consentChecked = null) {
    draftPhotoUrl = url || '';
    const img = $('#photo-preview-img');
    const ph = $('#photo-preview-placeholder');
    const rm = $('#btn-remove-photo');
    const chk = $('#input-photo-consent');
    if (draftPhotoUrl) {
      img.src = draftPhotoUrl;
      img.style.display = 'block';
      ph.style.display = 'none';
      rm.style.display = 'inline-block';
      if (consentChecked !== null && chk) chk.checked = Boolean(consentChecked);
    } else {
      img.style.display = 'none';
      img.src = '';
      ph.style.display = 'block';
      rm.style.display = 'none';
      if (chk) chk.checked = false;
    }
  }

  function populateAreas() {
    const sel = $('#input-area');
    sel.innerHTML = '<option value="">Selecione sua área...</option>';
    for (const area of window.GAME_CONFIG.areas) {
      const opt = document.createElement('option');
      opt.value = area;
      opt.textContent = area;
      sel.appendChild(opt);
    }
  }

  function syncHeroCardSelection() {
    const active = getActiveHeroId();
    selectedHeroId = active;
    $$('.hero-card').forEach((c) => c.classList.toggle('selected', c.dataset.hero === active));
  }

  function renderHeroCards() {
    const zeUrl = window.Sprites.getHeroAvatar('ze_coleta', 'idle');
    const mariaUrl = window.Sprites.getHeroAvatar('maria_latinha', 'idle');

    if ($('#showcase-ze')) $('#showcase-ze').src = zeUrl;
    if ($('#showcase-maria')) $('#showcase-maria').src = mariaUrl;
    if ($('#card-img-ze')) $('#card-img-ze').src = window.Sprites.getHeroAvatar('ze_coleta', 'celebrate');
    if ($('#card-img-maria')) $('#card-img-maria').src = window.Sprites.getHeroAvatar('maria_latinha', 'celebrate');

    const selectCard = (card) => {
      window.SoundFX.click();
      selectedHeroId = card.dataset.hero;
      if (currentPlayer) {
        currentPlayer.hero = selectedHeroId;
        window.GameBackend.savePlayer(currentPlayer);
      }
      $$('.hero-card').forEach((c) => c.classList.toggle('selected', c.dataset.hero === selectedHeroId));
    };

    $$('.hero-card').forEach((card) => {
      card.addEventListener('click', () => selectCard(card));
      card.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          selectCard(card);
        }
      });
    });
  }

  function openPlayerHub() {
    if (currentPlayer) {
      $('#input-name').value = currentPlayer.name || '';
      $('#input-area').value = currentPlayer.area || '';
      syncPhotoPreviewUI(currentPlayer.photoUrl || '', Boolean(currentPlayer.photoConsent && currentPlayer.photoUrl));
    } else {
      syncPhotoPreviewUI('', false);
    }
    syncHeroCardSelection();
    showScreen('screen-register');
  }

  function updatePlayerChips() {
    const wrap = $('#home-player-wrap');
    if (!wrap) return;

    if (currentPlayer) {
      const portrait = getPlayerPortraitUrl(currentPlayer, 'idle');
      const isPhoto = hasConsentedPhoto(currentPlayer);
      const imgStyle = isPhoto ? 'object-fit:cover;' : 'object-fit:contain;background:#FFF;';

      wrap.innerHTML = `
        <div class="player-chip">
          <img src="${portrait}" alt="${escapeHtml(currentPlayer.name)}" style="${imgStyle}" />
          <span><strong>${escapeHtml(currentPlayer.name)}</strong> · ${escapeHtml(currentPlayer.area)}</span>
          <button class="small-link" id="btn-switch-player" type="button" style="margin-left:4px;">Editar</button>
        </div>
      `;
      $('#btn-switch-player').addEventListener('click', () => {
        window.SoundFX.click();
        openPlayerHub();
      });
    } else {
      wrap.innerHTML = '';
    }
  }

  function handlePlayClick() {
    window.SoundFX.unlock();
    window.SoundFX.startAdventure();
    openPlayerHub();
  }

  // =========================================================================
  // MAPA DE PROGRESSO + RESUMO INTEGRADO — NOVO MAPA ISOMÉTRICO LIMPO (5 NÓS!)
  // =========================================================================
  const MAP_POINTS = [
    { x: 47, y: 84 }, // 0: Sede (coleta interna)
    { x: 18, y: 66 }, // 1: Rua (coleta externa)
    { x: 52, y: 53 }, // 2: Caminhão (transporte top-down)
    { x: 74, y: 44 }, // 3: Cooperativa (galpão + triagem 60s)
    { x: 31, y: 26 }, // 4: Chefão (lixão / destino certo)
  ];
  const MAP_BEZIER_CTRL = [
    { x: 26, y: 75 }, // 0 -> 1 (Sede -> Rua)
    { x: 34, y: 60 }, // 1 -> 2 (Rua -> Caminhão)
    { x: 65, y: 48 }, // 2 -> 3 (Caminhão -> Cooperativa)
    { x: 45, y: 40 }, // 3 -> 4 (Cooperativa -> Chefão)
  ];
  const MAP_STAGE_ICONS = ['🏢', '🛣️', '🚛', '🏭', '🔥'];
  const LS_MAP_SESSION = 'mr_map_session_v1';

  function saveMapProgress(stageIndex, partialScore = 0) {
    try {
      localStorage.setItem(LS_MAP_SESSION, JSON.stringify({ stageIndex, partialScore, ts: Date.now() }));
    } catch {}
  }

  function clearMapProgress() {
    try { localStorage.removeItem(LS_MAP_SESSION); } catch {}
  }

  function clearMapTimers() {
    if (mapWalkRaf) {
      cancelAnimationFrame(mapWalkRaf);
      mapWalkRaf = null;
    }
    if (mapUnlockTimeout) {
      clearTimeout(mapUnlockTimeout);
      mapUnlockTimeout = null;
    }
  }

  function clearSortingCountdown() {
    if (sortingCountdownTimer) {
      clearTimeout(sortingCountdownTimer);
      sortingCountdownTimer = null;
    }
  }

  function advanceFromMap() {
    clearMapTimers();
    const cb = mapContinueCallback;
    mapContinueCallback = null;
    mapReplayCallback = null;
    if (cb) cb();
  }

  function replayFromMap() {
    clearMapTimers();
    const cb = mapReplayCallback;
    mapContinueCallback = null;
    mapReplayCallback = null;
    if (cb) cb();
  }

  function animateTravelerAlongPath(fromIdx, toIdx, onDone) {
    const traveler = $('#map-traveler');
    const heroImg = $('#map-traveler-hero');
    const birdImg = $('#map-traveler-bird');
    const heroId = getActiveHeroId();
    const p0 = MAP_POINTS[fromIdx];
    const p1 = MAP_BEZIER_CTRL[fromIdx] || { x: (p0.x + MAP_POINTS[toIdx].x) / 2, y: (p0.y + MAP_POINTS[toIdx].y) / 2 };
    const p2 = MAP_POINTS[toIdx];

    const runFrames = ['run1', 'run2', 'run3', 'run4'];
    const birdFrames = ['assets/bird/beijaflor_fly1.webp', 'assets/bird/beijaflor_fly2.webp', 'assets/bird/beijaflor_fly3.webp'];
    const duration = 1100;
    const start = performance.now();
    traveler.classList.add('walking');

    const step = (now) => {
      const elapsedMs = Math.max(0, now - start);
      const rawT = Math.min(1, elapsedMs / duration);
      const t = rawT < 0.5 ? 2 * rawT * rawT : 1 - Math.pow(-2 * rawT + 2, 2) / 2;
      const mt = 1 - t;
      const x = mt * mt * p0.x + 2 * mt * t * p1.x + t * t * p2.x;
      const y = mt * mt * p0.y + 2 * mt * t * p1.y + t * t * p2.y;
      traveler.style.left = `${x.toFixed(2)}%`;
      traveler.style.top = `${y.toFixed(2)}%`;

      const fIdx = Math.floor(elapsedMs / 110);
      heroImg.src = window.Sprites.getHeroAvatar(heroId, runFrames[fIdx % runFrames.length]);
      birdImg.src = birdFrames[fIdx % birdFrames.length];

      if (rawT < 1) {
        mapWalkRaf = requestAnimationFrame(step);
      } else {
        traveler.classList.remove('walking');
        heroImg.src = window.Sprites.getHeroAvatar(heroId, 'celebrate');
        birdImg.src = 'assets/bird/beijaflor_cheer.webp';
        mapWalkRaf = null;
        if (onDone) onDone();
      }
    };
    mapWalkRaf = requestAnimationFrame(step);
  }

  function renderMapPhaseSummary(data) {
    const box = $('#map-phase-summary');
    if (!box) return;
    if (!data) {
      box.style.display = 'none';
      return;
    }
    const rec = window.GameEngine.getPhaseRecord(data.phaseIndex);
    const starsCount = (rec && rec.bestStars) || data.bestStars || 1;
    const bestScore = (rec && rec.bestScore) || data.bestScore || 0;
    const starsStr = '⭐'.repeat(starsCount) + '☆'.repeat(Math.max(0, 3 - starsCount));

    const thumb = $('#mps-thumb');
    if (thumb) {
      thumb.src = data.isTopDownTruck
        ? 'assets/props/caminhao_chegada.webp'
        : window.Sprites.getHeroAvatar(data.heroId || getActiveHeroId(), 'celebrate');
    }
    $('#mps-headline').textContent = data.isTopDownTruck
      ? '🚛 CHEGAMOS À COOPERATIVA BEIJA-FLOR!'
      : data.improvedRecord
      ? `🏆 NOVO RECORDE · ${data.phaseName.toUpperCase()}`
      : `🎉 ${data.phaseName.toUpperCase()} SUPERADA!`;

    const fracStr = data.isTopDownTruck
      ? `♻️ ${data.attemptRecyclables || 0} recicláveis coletados`
      : `♻️ ${data.attemptRecyclables || 0} · 🍌 ${data.attemptOrganics || 0}`;
    $('#mps-metrics').textContent = `${starsStr} · Melhor: +${bestScore} pts · ${fracStr}`;

    const goldenOk = Boolean(data.goldenFound || (rec && rec.goldenFound));
    $('#mps-note').textContent = data.isTopDownTruck
      ? 'Coletores acenando na chegada! Avance para a Cooperativa ou repita para melhorar sua pontuação.'
      : goldenOk
      ? '★ Lata Dourada Secreta encontrada nesta fase! Você pode repetir sem duplicar pontos ou avançar.'
      : '☆ Dica: ainda há uma Lata Dourada Secreta nesta fase! Avance ou toque em Repetir.';
    box.style.display = 'flex';
  }

  function showProgressMap(stageIndex, onContinue, options = {}) {
    clearMapTimers();
    mapContinueCallback = onContinue;
    const {
      animateFromPrev = false,
      partialScore = 0,
      phaseSummary = null,
      onReplay = null,
    } = options;
    mapReplayCallback = onReplay;
    saveMapProgress(stageIndex, partialScore);

    const stageTitles = [
      'PRÓXIMA: FASE 1 · COLETA INTERNA (A SEDE)',
      'PRÓXIMA: FASE 2A · COLETA EXTERNA (A RUA)',
      'PRÓXIMA: FASE 2B · CAMINHÃO TOP-DOWN',
      'PRÓXIMA: FASE 3 · GALPÃO + TRIAGEM (60s)',
      'DESAFIO FINAL: PÁTIO DO CHEFÃO!',
    ];
    const stageSubs = [
      'Etapa 1 liberada! Vença cada parada da rota para desbloquear a próxima.',
      'Coleta interna concluída! Saia para a rua levando os materiais até o caminhão.',
      'Hora da coleta top-down! Use ⬅ e ➡ para coletar só recicláveis e dourados até a cooperativa!',
      'Chegamos à Cooperativa! Corra pelo galpão e separe os materiais nos 60 segundos de triagem!',
      'Todas as etapas vencidas! O Pátio do Super Chefão foi desbloqueado!',
    ];

    $('#map-title').textContent = stageTitles[stageIndex] || 'MAPA DA MISSÃO';
    $('#map-sub').textContent = stageSubs[stageIndex] || '';
    $('#map-pill').textContent = stageIndex === 4 ? '🔥 DESAFIO FINAL' : `ETAPA ${stageIndex + 1} DE 5`;
    $('#map-score-pill').textContent = `${partialScore} PTS`;

    renderMapPhaseSummary(phaseSummary);

    const btnReplay = $('#btn-map-replay');
    if (btnReplay) {
      btnReplay.style.display = onReplay ? 'inline-flex' : 'none';
    }

    const btnGo = $('#btn-map-go');
    btnGo.textContent = stageIndex === 4
      ? 'ENCARAR O SUPER CHEFÃO! 🔥'
      : phaseSummary
      ? `AVANÇAR · ETAPA ${stageIndex + 1} →`
      : `INICIAR ETAPA ${stageIndex + 1} →`;

    const traveler = $('#map-traveler');
    const heroId = getActiveHeroId();
    $('#map-traveler-hero').src = window.Sprites.getHeroAvatar(heroId, 'idle');
    $('#map-traveler-bird').src = 'assets/bird/beijaflor_fly1.webp';

    // Correção E: garante ZERO cadeados residuais em nós já desbloqueados ou atuais!
    const applyNodeVisuals = (unlockedUpTo, justUnlockedIdx = -1) => {
      $$('#map-board .map-node').forEach((node) => {
        const idx = Number(node.dataset.stage);
        const dot = node.querySelector('.map-dot');
        node.classList.remove('current', 'cleared', 'locked', 'unlock-pop');
        dot.innerHTML = '';
        if (idx < unlockedUpTo) {
          node.classList.add('cleared');
          dot.innerHTML = '<img class="map-star-img" src="assets/elements/star_gold.webp" alt="Estrela" />';
        } else if (idx === unlockedUpTo) {
          node.classList.add('current');
          if (idx === justUnlockedIdx) node.classList.add('unlock-pop');
          dot.textContent = MAP_STAGE_ICONS[idx] || String(idx + 1);
        } else {
          node.classList.add('locked');
          dot.innerHTML = '<img class="map-lock-img" src="assets/ui/map_lock.webp" alt="Bloqueado" />';
        }
      });
    };

    for (let s = 0; s < 4; s++) {
      const pathEl = $(`#map-path-${s}`);
      if (!pathEl) continue;
      pathEl.classList.remove('lit', 'unlocking');
      if (s < stageIndex - (animateFromPrev ? 1 : 0)) {
        pathEl.classList.add('lit');
      }
    }

    if (animateFromPrev && stageIndex > 0) {
      const prevIdx = stageIndex - 1;
      traveler.style.left = `${MAP_POINTS[prevIdx].x}%`;
      traveler.style.top = `${MAP_POINTS[prevIdx].y}%`;
      // Já aplica todos os nós até stageIndex desbloqueados imediatamente para não haver cadeado residual se o usuário avançar rápido!
      applyNodeVisuals(stageIndex, -1);

      $('#map-status-hint').textContent = 'Avançando na rota...';
      showScreen('screen-map');

      requestAnimationFrame(() => {
        const seg = $(`#map-path-${prevIdx}`);
        if (seg) seg.classList.add('unlocking');
        mapUnlockTimeout = setTimeout(() => {
          animateTravelerAlongPath(prevIdx, stageIndex, () => {
            applyNodeVisuals(stageIndex, stageIndex);
            window.SoundFX.mapUnlock();
            if (seg) {
              seg.classList.remove('unlocking');
              seg.classList.add('lit');
            }
            $('#map-status-hint').textContent = 'Etapa liberada! Toque abaixo para jogar';
          });
        }, 280);
      });
    } else {
      traveler.style.left = `${MAP_POINTS[stageIndex].x}%`;
      traveler.style.top = `${MAP_POINTS[stageIndex].y}%`;
      applyNodeVisuals(stageIndex, -1);
      $('#map-status-hint').textContent = 'Toque abaixo quando estiver pronto!';
      showScreen('screen-map');
    }
  }

  // =========================================================================
  // QUIZ DAS 3 FRAÇÕES (F1 = Reciclável, F2B = Orgânico, F3 = Rejeito antes da Triagem)
  // Correção G: bônus de rapidez variando de verdade com o tempo de resposta!
  // =========================================================================
  const FRACTION_LABELS = {
    reciclavel: 'RECICLÁVEL ♻️',
    organico: 'ORGÂNICO 🍌',
    rejeito: 'REJEITO ⚠️',
  };

  function pickQuestionForStage(phaseIndex) {
    const bank = window.GAME_CONFIG.quizBank;
    const phaseCfg = window.GAME_CONFIG.phases[phaseIndex];
    const targetFraction = (phaseCfg && phaseCfg.quizFraction) || ['reciclavel', 'organico', 'rejeito'][phaseIndex] || 'reciclavel';

    let pool = bank.filter((item) => item.fracao === targetFraction && !sessionQuestionIds.includes(item.id));
    if (pool.length === 0) pool = bank.filter((item) => item.fracao === targetFraction);
    if (pool.length === 0) pool = bank.filter((item) => !sessionQuestionIds.includes(item.id));
    const q = pool[Math.floor(Math.random() * pool.length)] || bank[0];
    sessionQuestionIds.push(q.id);
    return q;
  }

  function clearQuizTimer() {
    if (quizTimerInterval) {
      clearInterval(quizTimerInterval);
      quizTimerInterval = null;
    }
  }

  function cleanExplanationForWrong(rawFeedback) {
    return String(rawFeedback || '')
      .replace(/^(Isso!|Quinzenal!|Sim!)\s*/i, '')
      .trim();
  }

  function openQuizModal({ phaseIndex, phaseFinishData }) {
    clearQuizTimer();
    activeQuizContext = { phaseIndex, phaseFinishData };
    const q = pickQuestionForStage(phaseIndex);
    const fracLabel = FRACTION_LABELS[q.fracao] || q.tema || 'ATITUDE AMBIENTAL';
    const phaseCfg = window.GAME_CONFIG.phases[phaseIndex];
    const phaseCode = (phaseCfg && phaseCfg.code) || String(phaseIndex + 1);

    $('#quiz-badge').textContent = `QUIZ FASE ${phaseCode} · ${fracLabel}`;
    $('#quiz-title').textContent = `FRAÇÃO: ${fracLabel}`;
    $('#quiz-question').textContent = q.pergunta;

    const fb = $('#quiz-feedback');
    fb.classList.remove('show');
    fb.textContent = '';
    $('#btn-quiz-next').style.display = 'none';

    const indexed = q.alternativas.map((text, idx) => ({ text, isCorrect: idx === q.correta }));
    for (let i = indexed.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [indexed[i], indexed[j]] = [indexed[j], indexed[i]];
    }

    const letters = ['A', 'B', 'C'];
    const optsWrap = $('#quiz-options');
    optsWrap.innerHTML = '';
    let answered = false;

    const totalMs = 15000;
    const quizOpenedAt = performance.now();
    const timerBadge = $('#quiz-timer-badge');
    const timerBar = $('#quiz-timer-bar');
    timerBadge.textContent = '⏱️ 15s';
    timerBar.style.width = '100%';
    timerBar.className = 'quiz-timer-bar';

    const finalizeAnswer = (chosenBtn, isCorrect, timedOut = false) => {
      if (answered) return;
      answered = true;
      clearQuizTimer();
      $$('.quiz-opt').forEach((b) => (b.disabled = true));

      const correctIdx = indexed.findIndex((o) => o.isCorrect);
      const correctText = correctIdx >= 0 ? indexed[correctIdx].text : '';
      const elapsedMs = Math.min(totalMs, Math.max(0, performance.now() - quizOpenedAt));
      const leftRatio = Math.max(0, (totalMs - elapsedMs) / totalMs);
      // Curva suave: responder em ~1s rende ~+36/+38; em ~5s rende ~+23; em ~10s rende ~+10; no último segundo ~+2!
      const speedBonus = isCorrect ? Math.round(Math.pow(leftRatio, 1.3) * 40) : 0;
      const secFmt = (elapsedMs / 1000).toFixed(1).replace('.', ',');

      if (isCorrect && chosenBtn) {
        chosenBtn.classList.add('correct');
        window.SoundFX.quizCorrect();
        const totalPts = 50 + speedBonus;
        fb.textContent = `✅ (${secFmt}s) +50 acerto +${speedBonus} rapidez = +${totalPts} pts! ${q.feedback}`;
      } else {
        if (chosenBtn) chosenBtn.classList.add('wrong');
        if (correctIdx >= 0) optsWrap.children[correctIdx].classList.add('correct');
        window.SoundFX.quizWrong();
        const expl = cleanExplanationForWrong(q.feedback);
        fb.textContent = timedOut
          ? `⏱️ Tempo esgotado! A resposta certa é "${correctText}". ${expl}`
          : `💡 A resposta certa é "${correctText}". ${expl}`;
      }
      fb.classList.add('show');
      const nextBtn = $('#btn-quiz-next');
      nextBtn.textContent = phaseFinishData && phaseFinishData.quizBeforeSorting
        ? 'IR PARA A TRIAGEM (60s) ⚙️ →'
        : 'CONTINUAR NO MAPA →';
      nextBtn.style.display = 'inline-flex';

      window.GameEngine.applyQuizResult(isCorrect, false, speedBonus);
      window.GameBackend.recordQuizAnswer({
        questionId: q.id,
        correct: isCorrect,
        playerName: currentPlayer.name,
        area: currentPlayer.area,
      });
    };

    indexed.forEach((opt, i) => {
      const btn = document.createElement('button');
      btn.className = 'quiz-opt';
      btn.textContent = `${letters[i]}) ${opt.text}`;
      btn.addEventListener('click', () => finalizeAnswer(btn, opt.isCorrect, false));
      optsWrap.appendChild(btn);
    });

    quizTimerInterval = setInterval(() => {
      const leftMs = Math.max(0, totalMs - (performance.now() - quizOpenedAt));
      const pct = (leftMs / totalMs) * 100;
      timerBadge.textContent = `⏱️ ${Math.ceil(leftMs / 1000)}s`;
      timerBar.style.width = `${pct}%`;
      if (pct <= 33) timerBar.className = 'quiz-timer-bar urgent';
      else if (pct <= 60) timerBar.className = 'quiz-timer-bar warn';
      else timerBar.className = 'quiz-timer-bar';
      if (leftMs <= 0) finalizeAnswer(null, false, true);
    }, 80);

    $('#overlay-quiz').classList.add('active');
  }

  // =========================================================================
  // TRANSIÇÕES ENXUTAS (1–2 CLIQUES): RESULTADO + MAPA COMBINADOS / CAMINHÃO / TRIAGEM 60s
  // =========================================================================
  function showCombinedMapAfterPhase(data) {
    pendingPhaseResultData = data;
    const nextStage = window.GameEngine.getNextStageIndex();
    const st = window.GameEngine.getSessionStats();
    showProgressMap(
      nextStage,
      () => {
        pendingPhaseResultData = null;
        showScreen('screen-game');
        window.GameEngine.advanceAfterPhaseResult();
      },
      {
        animateFromPrev: true,
        partialScore: st ? st.score : (data ? data.totalScore : 0),
        phaseSummary: data,
        onReplay: () => {
          pendingPhaseResultData = null;
          showScreen('screen-game');
          window.GameEngine.replayCurrentPhase();
        },
      }
    );
  }

  function openTruckLoadingTransition(data) {
    const latest = window.GameEngine.getSessionStats();
    const rec = (latest && latest.recyclablesCollected) || (data && data.totalRecyclables) || 0;
    const org = (latest && latest.organicsCollected) || (data && data.totalOrganics) || 0;
    if ($('#tl-rec-count')) $('#tl-rec-count').textContent = `♻️ ${rec} recicláveis até agora`;
    if ($('#tl-org-count')) $('#tl-org-count').textContent = `🍌 ${org} orgânicos`;
    saveMapProgress(2, latest ? latest.score : 0);
    window.SoundFX.truckHorn();
    $('#overlay-truck-loading').classList.add('active');
  }

  function openSortingIntroModal() {
    clearSortingCountdown();
    const heroId = getActiveHeroId();
    if ($('#si-hero-img')) {
      $('#si-hero-img').src = window.Sprites.getHeroAvatar(heroId, 'celebrate');
    }
    const cd = $('#si-countdown');
    const btn = $('#btn-start-sorting');
    if (cd) {
      cd.style.display = 'none';
      cd.textContent = '3';
    }
    if (btn) {
      btn.disabled = false;
      btn.style.display = 'inline-flex';
      btn.textContent = 'COMEÇAR A TRIAGEM! ⚙️';
    }
    $('#overlay-sorting-intro').classList.add('active');
  }

  function startSortingWithCountdown() {
    const btn = $('#btn-start-sorting');
    const cd = $('#si-countdown');
    if (btn) {
      btn.disabled = true;
      btn.style.display = 'none';
    }
    if (cd) {
      cd.style.display = 'block';
    }
    const steps = ['3', '2', '1', 'VAI!'];
    let idx = 0;
    const tick = () => {
      if (idx < steps.length) {
        if (cd) cd.textContent = steps[idx];
        window.SoundFX.countdownTick(idx === steps.length - 1);
        idx += 1;
        sortingCountdownTimer = setTimeout(tick, idx === steps.length ? 300 : 380);
      } else {
        sortingCountdownTimer = null;
        $('#overlay-sorting-intro').classList.remove('active');
        showScreen('screen-game');
        window.GameEngine.startDedicatedSortingStage();
      }
    };
    tick();
  }

  function handleSortingFinished(summary) {
    const st = window.GameEngine.getSessionStats();
    saveMapProgress(4, st ? st.score : 0);
    if ($('#ss-correct')) $('#ss-correct').textContent = summary.correct || 0;
    if ($('#ss-streak')) $('#ss-streak').textContent = `${summary.bestStreak || 0}×`;
    if ($('#ss-points')) $('#ss-points').textContent = `+${summary.points || 0}`;
    const badge = $('#ss-perfect-badge');
    if (badge) {
      badge.style.display = (summary.isPerfect || summary.perfect) ? 'block' : 'none';
    }
    $('#overlay-sorting-summary').classList.add('active');
  }

  function handlePhaseFinished(data) {
    // 1) Fase 3 Galpão (35s): Quiz de Rejeito -> Pausa com Alerta -> Triagem de 60s -> Direto para o Chefão!
    if (data.quizBeforeSorting) {
      if (data.hasQuizAfter && !data.quizAlreadyDone) {
        openQuizModal({ phaseIndex: data.phaseIndex, phaseFinishData: data });
      } else {
        openSortingIntroModal();
      }
      return;
    }
    // 2) Fase 1 (Reciclável) e Fase 2B Caminhão (Orgânico): Quiz -> Mapa com resumo integrado (1–2 cliques!)
    if (data.hasQuizAfter && !data.quizAlreadyDone) {
      openQuizModal({ phaseIndex: data.phaseIndex, phaseFinishData: data });
      return;
    }
    // 3) Fase 2A (A Rua): direto para abertura "HORA DA COLETA!" com caminhão de frente -> 1 clique para dirigir!
    if (data.loadingTruckAfter) {
      openTruckLoadingTransition(data);
      return;
    }
    // 4) Replays: Mapa com resumo integrado + botão Repetir / Avançar
    showCombinedMapAfterPhase(data);
  }

  function closeQuizToPhaseResult() {
    window.SoundFX.click();
    clearQuizTimer();
    $('#overlay-quiz').classList.remove('active');
    if (!activeQuizContext) return;
    const data = activeQuizContext.phaseFinishData;
    activeQuizContext = null;
    if (data && data.quizBeforeSorting) {
      openSortingIntroModal();
    } else if (data) {
      showCombinedMapAfterPhase(data);
    }
  }

  function handlePhaseAdvance() {
    window.SoundFX.click();
    $('#overlay-phase-clear').classList.remove('active');
    const finishedData = pendingPhaseResultData;
    pendingPhaseResultData = null;

    if (finishedData && finishedData.loadingTruckAfter) {
      openTruckLoadingTransition(finishedData);
      return;
    }
    showCombinedMapAfterPhase(finishedData);
  }

  function handlePhaseReplay() {
    window.SoundFX.click();
    $('#overlay-phase-clear').classList.remove('active');
    pendingPhaseResultData = null;
    showScreen('screen-game');
    window.GameEngine.replayCurrentPhase();
  }

  // Presença "jogando agora" no telão: ping ao iniciar e a cada 45s até concluir/sair.
  function startPresence() {
    stopPresence();
    if (!currentPlayer || !window.GameBackend.recordPresence) return;
    const ping = () => { try { window.GameBackend.recordPresence(currentPlayer.name, currentPlayer.area); } catch (e) {} };
    ping();
    presenceTimer = setInterval(ping, 45000);
  }
  function stopPresence() {
    if (presenceTimer) { clearInterval(presenceTimer); presenceTimer = null; }
  }

  function startNewRun() {
    startPresence();
    sessionQuestionIds = [];
    clearMapProgress();
    clearSortingCountdown();
    window.SoundFX.unlock();
    const heroId = getActiveHeroId();
    if (currentPlayer && currentPlayer.hero !== heroId) {
      currentPlayer.hero = heroId;
      window.GameBackend.savePlayer(currentPlayer);
    }
    $('#hud-player-name').textContent = currentPlayer ? currentPlayer.name : '';

    // Mapa inicial: SÓ Fase 1 ativa (demais etapas com cadeado!)
    showProgressMap(
      0,
      () => {
        showScreen('screen-game');
        window.GameEngine.startSession(heroId);
      },
      { animateFromPrev: false, partialScore: 0, phaseSummary: null, onReplay: null }
    );
  }

  function lockResultButtonsBriefly() {
    const btns = $$('#result-actions button');
    btns.forEach((b) => {
      b.disabled = true;
      b.classList.add('btn-locked');
    });
    setTimeout(() => {
      btns.forEach((b) => {
        b.disabled = false;
        b.classList.remove('btn-locked');
      });
    }, 1150);
  }

  function buildShareText(name, score, rank) {
    if (Number.isInteger(rank) && rank > 0) {
      return `Eu, ${name}, fiz ${score} pontos e estou em #${rank} no ranking do Missão Recicla: Localiza Urbanismo! Joga também: ${PUBLIC_URL}`;
    }
    return `Eu, ${name}, fiz ${score} pontos no Missão Recicla: Localiza Urbanismo! Joga também: ${PUBLIC_URL}`;
  }

  // NUNCA mostrar texto técnico (Supabase/config/chaves) para o colaborador!
  function renderFriendlyRankingNotice(el, mode, errorMsg) {
    if (!el) return;
    if (mode === 'online') {
      el.style.display = 'none';
      el.textContent = '';
    } else if (mode === 'error') {
      el.style.display = 'block';
      el.textContent = errorMsg || 'Não foi possível atualizar o ranking agora. Tente novamente em instantes.';
    } else {
      el.style.display = 'block';
      el.textContent = '🏆 Ranking compartilhado da semana em breve! Suas pontuações neste aparelho ficam salvas por enquanto.';
    }
  }

  async function handleSessionFinish(stats) {
    stopPresence();
    sessionsPlayedThisDevice += 1;
    localStorage.setItem('mr_runs_count', String(sessionsPlayedThisDevice));

    const heroId = getActiveHeroId();
    const consentedPhoto = hasConsentedPhoto(currentPlayer) ? currentPlayer.photoUrl : '';

    await window.GameBackend.recordSession({
      playerName: currentPlayer.name,
      area: currentPlayer.area,
      hero: heroId,
      score: stats.score,
      itemsCollected: stats.itemsCollected,
      goldenCans: stats.goldenCans || 0,
      bossDefeated: stats.bossDefeated,
      quizCorrect: stats.quizCorrect,
      quizTotal: stats.quizTotal,
      stars: stats.stars || 0,
      heartsRemaining: stats.heartsRemaining || 0,
      totalTimeSec: stats.totalTimeSec || 0,
      photoUrl: consentedPhoto,
    });

    const data = await window.GameBackend.getRankings();
    const myKey = window.GameBackend.makePlayerKey(currentPlayer.name, currentPlayer.area);
    const myPosIdx = data.generalAll.findIndex(
      (p) => (p.player_key || window.GameBackend.makePlayerKey(p.player_name, p.area)) === myKey
    );

    const myRank = data.mode === 'online' && myPosIdx >= 0 ? myPosIdx + 1 : null;
    const myBestScore = myPosIdx >= 0 ? data.generalAll[myPosIdx].score : stats.score;

    lastSessionSummary = { score: stats.score, rank: myRank };

    $('#res-podium-hero').src = window.Sprites.getHeroAvatar(heroId, 'celebrate');
    $('#res-title').textContent = stats.bossDefeated
      ? `MANDOU BEM, ${currentPlayer.name.toUpperCase()}!`
      : `MISSÃO CONCLUÍDA, ${currentPlayer.name.toUpperCase()}!`;

    const portrait = getPlayerPortraitUrl(currentPlayer, 'celebrate');
    const imgStyle = consentedPhoto ? 'object-fit:cover;' : 'object-fit:contain;background:#FFF;';
    const rankSuffix = myRank ? ` · #${myRank} no ranking` : '';
    const timeSuffix = stats.totalTimeSec > 0 ? ` · ⏱️ ${stats.totalTimeSec}s ativos` : '';
    $('#res-player-badge').innerHTML = `
      <img src="${portrait}" alt="${escapeHtml(currentPlayer.name)}" style="${imgStyle}" />
      <span>${escapeHtml(currentPlayer.name)} · ${escapeHtml(currentPlayer.area)}${rankSuffix}${timeSuffix}</span>
    `;

    const bossMsg = $('#res-boss-msg');
    if (!stats.bossDefeated) {
      bossMsg.textContent = stats.bossPartialBonus > 0
        ? `O Chefão escapou por pouco! Você garantiu +${stats.bossPartialBonus} pts pelo dano causado e seus pontos contam no ranking.`
        : 'O Chefão escapou por pouco! Seus pontos contam no ranking.';
      bossMsg.style.display = 'block';
    } else {
      bossMsg.style.display = 'none';
    }

    const goldenBadge = $('#res-golden-badge');
    if (stats.goldenCans > 0) {
      goldenBadge.textContent = `★ Selo desbloqueado: ${stats.goldenCans} Lata(s) Dourada(s) Secreta(s) encontrada(s)!`;
      goldenBadge.style.display = 'block';
    } else {
      goldenBadge.style.display = 'none';
    }

    renderFriendlyRankingNotice($('#res-backend-note'), data.mode, data.error);

    // Frações estritamente separadas na tela final!
    $('#res-score').textContent = stats.score;
    $('#res-recyclables').textContent = stats.recyclablesCollected || 0;
    $('#res-organics').textContent = stats.organicsCollected || 0;
    $('#res-quiz').textContent = `${stats.quizCorrect}/${stats.quizTotal}`;

    const maxStars = stats.maxStars || (window.GAME_CONFIG && window.GAME_CONFIG.maxStars) || 5;
    const goalEl = $('#res-daily-goal');
    if (stats.score >= DAILY_GOAL) {
      goalEl.className = 'daily-goal-banner achieved';
      goalEl.innerHTML = `🏅 <strong>META DO DIA BATIDA!</strong> Você superou os ${DAILY_GOAL.toLocaleString('pt-BR')} pontos! (${stats.stars || 1}/${maxStars} ⭐)`;
    } else {
      const faltaMeta = DAILY_GOAL - stats.score;
      goalEl.className = 'daily-goal-banner';
      goalEl.innerHTML = `🎯 Meta de hoje: <strong>${DAILY_GOAL.toLocaleString('pt-BR')} pts</strong> — faltam só <strong>${faltaMeta} pts</strong>! (${stats.stars || 1}/${maxStars} ⭐)`;
    }

    // Correção G: explicar na tela final o teto de pontos (7.170) e as faixas de estrelas!
    const explainerEl = $('#res-score-explainer');
    if (explainerEl && window.GAME_CONFIG) {
      const cfgMax = window.GAME_CONFIG.maxMatchScore || 7170;
      const breakdown = window.GAME_CONFIG.scoreBreakdown || [];
      const tiers = window.GAME_CONFIG.starTiers || [];
      let currentTier = tiers[0] || { stars: 1, minScore: 0, label: 'Iniciante' };
      let nextTier = null;
      for (let i = 0; i < tiers.length; i++) {
        if (stats.score >= tiers[i].minScore) {
          currentTier = tiers[i];
          nextTier = tiers[i + 1] || null;
        }
      }
      const tiersSummary = tiers
        .map((t) => `${t.stars}⭐ (${t.minScore.toLocaleString('pt-BR')})`)
        .join(' · ');
      const nextLine = nextTier
        ? `⭐ Sua faixa: <strong>${currentTier.label} (${currentTier.stars}/${maxStars}⭐)</strong> — faltam <strong>${Math.max(1, nextTier.minScore - stats.score).toLocaleString('pt-BR')} pts</strong> para a próxima estrela: <strong>${nextTier.stars}⭐ ${nextTier.label}</strong>!`
        : `🌟 Nível máximo atingido: <strong>${currentTier.label} (${maxStars}/${maxStars}⭐)</strong>!`;
      const pillsHtml = breakdown
        .map((b) => `<span class="score-cap-pill ${b.label.includes('Triagem') ? 'highlight' : ''}">${escapeHtml(b.label)}: até ${b.cap.toLocaleString('pt-BR')}</span>`)
        .join('');
      explainerEl.innerHTML = `
        <div class="score-explainer-title">📊 Teto da partida: ${cfgMax.toLocaleString('pt-BR')} pts</div>
        <div class="score-cap-grid">${pillsHtml}</div>
        <div class="star-tier-note">Faixas: ${tiersSummary}<br>${nextLine}</div>
      `;
    }

    // Correção C: texto claro e sem confusão (nunca usar o formato antigo de contagem por empresa!)
    $('#res-coleta').textContent = 'Programa Localiza Recicla: 68 coletas em 3 anos!';

    const fact = window.GAME_CONFIG.impactFacts[factIndex % window.GAME_CONFIG.impactFacts.length];
    factIndex += 1;
    $('#res-fact-title').textContent = fact.highlight;
    $('#res-fact-text').textContent = fact.text;

    const nudge = $('#res-nudge');
    if (myPosIdx > 0 && myRank) {
      const above = data.generalAll[myPosIdx - 1];
      const diff = Math.max(1, above.score - myBestScore + 1);
      nudge.textContent = `Você está em #${myRank} no geral (melhor: ${myBestScore} pts) — faltam ${diff} pts para passar ${above.player_name} (#${myRank - 1})!`;
      nudge.style.display = 'block';
    } else if (myRank === 1) {
      nudge.textContent = `🏆 Você está em #1 no ranking geral com ${myBestScore} pts!`;
      nudge.style.display = 'block';
    } else {
      nudge.style.display = 'none';
    }

    const areaNudge = $('#res-area-nudge');
    const sameArea = data.generalAll.filter(
      (p) => p.area.trim().toLowerCase() === currentPlayer.area.trim().toLowerCase()
    );
    if (sameArea.length > 0 && myRank) {
      const leader = sameArea[0];
      const leaderKey = leader.player_key || window.GameBackend.makePlayerKey(leader.player_name, leader.area);
      if (leaderKey === myKey) {
        areaNudge.textContent = `👑 Você é o #1 da área ${currentPlayer.area}!`;
      } else {
        const diffArea = Math.max(1, leader.score - myBestScore + 1);
        areaNudge.textContent = `🔥 Faltam ${diffArea} pts para alcançar o #1 da área ${currentPlayer.area} (${leader.player_name})!`;
      }
      areaNudge.style.display = 'block';
    } else {
      areaNudge.style.display = 'none';
    }

    lastShareCard = null;
    $('#share-card-box').style.display = 'none';
    showScreen('screen-result');
    lockResultButtonsBriefly();

    clearMapProgress();
    try {
      lastShareCard = await window.ShareCard.generate({
        playerName: currentPlayer.name,
        area: currentPlayer.area,
        score: stats.score,
        rank: myRank,
        stars: stats.stars || 0,
        items: stats.itemsCollected,
        recyclables: stats.recyclablesCollected || 0,
        organics: stats.organicsCollected || 0,
        goldenCans: stats.goldenCans || 0,
        bossDefeated: stats.bossDefeated,
        photoUrl: consentedPhoto,
        avatarUrl: window.Sprites.getHeroAvatar(heroId, 'celebrate'),
      });
      if (lastShareCard && lastShareCard.dataUrl) {
        $('#share-card-preview-img').src = lastShareCard.dataUrl;
        $('#share-card-box').style.display = 'block';
      }
    } catch (err) {
      console.warn('Erro ao gerar card de compartilhamento:', err);
    }
  }

  async function renderRankings(tab = 'general') {
    const data = await window.GameBackend.getRankings();
    const list = $('#rank-list');
    const ruleNote = $('#rank-rule-note');
    const pinned = $('#rank-my-pinned');
    pinned.innerHTML = '';

    renderFriendlyRankingNotice($('#rank-backend-alert'), data.mode, data.error);
    $$('.tab-btn').forEach((b) => b.classList.toggle('active', b.dataset.tab === tab));

    const myKey = currentPlayer ? window.GameBackend.makePlayerKey(currentPlayer.name, currentPlayer.area) : null;
    const maxStars = (window.GAME_CONFIG && window.GAME_CONFIG.maxStars) || 5;

    const formatMeta = (p) => {
      const parts = [escapeHtml(p.area)];
      if (p.stars > 0) parts.push(`⭐ ${p.stars}/${maxStars}`);
      if (p.golden_cans > 0) parts.push(`★ ${p.golden_cans} Ouro`);
      if (p.quiz_total > 0) parts.push(`Quiz ${p.quiz_correct}/${p.quiz_total}`);
      if (p.total_time_sec > 0) parts.push(`⏱️ ${p.total_time_sec}s`);
      return parts.join(' · ');
    };

    const renderAvatarImg = (p) => {
      const isMe = myKey && (p.player_key || window.GameBackend.makePlayerKey(p.player_name, p.area)) === myKey;
      const photo = p.photo_url || (isMe && hasConsentedPhoto(currentPlayer) ? currentPlayer.photoUrl : '');
      if (photo) {
        return `<img class="rank-avatar" src="${photo}" alt="${escapeHtml(p.player_name)}" style="object-fit:cover;" />`;
      }
      return `<img class="rank-avatar" src="${window.Sprites.getHeroAvatar(p.hero, 'idle')}" alt="${escapeHtml(p.player_name)}" style="object-fit:contain;background:#FFF;" />`;
    };

    if (tab === 'general') {
      ruleNote.style.display = 'block';
      ruleNote.textContent =
        'Vale a maior pontuação por pessoa (nome + área). Desempate: Pontos → Corações/Estrelas → Acertos no Quiz → Menor tempo ativo de jogo.';

      if (data.generalTop10.length === 0) {
        list.innerHTML = '<p style="text-align:center;color:#546651;font-weight:700;">Nenhuma partida registrada ainda. Seja o primeiro!</p>';
        return;
      }

      list.innerHTML = data.generalTop10
        .map((p, idx) => {
          const pKey = p.player_key || window.GameBackend.makePlayerKey(p.player_name, p.area);
          const isMe = myKey && pKey === myKey;
          const medal = idx === 0 ? '🥇' : idx === 1 ? '🥈' : idx === 2 ? '🥉' : `${idx + 1}º`;
          return `
            <div class="rank-row ${idx === 0 ? 'top-1' : ''} ${isMe ? 'is-me' : ''}">
              <div class="rank-pos">${medal}</div>
              ${renderAvatarImg(p)}
              <div class="rank-info">
                <div class="rank-name">${escapeHtml(p.player_name)}${isMe ? '<span class="you-pill">VOCÊ</span>' : ''}</div>
                <div class="rank-area">${formatMeta(p)}</div>
              </div>
              <div class="rank-score">${p.score}</div>
            </div>
          `;
        })
        .join('');

      if (myKey) {
        const myIdx = data.generalAll.findIndex(
          (p) => (p.player_key || window.GameBackend.makePlayerKey(p.player_name, p.area)) === myKey
        );
        if (myIdx >= 10) {
          const me = data.generalAll[myIdx];
          pinned.innerHTML = `
            <div style="font-size:0.74rem;font-weight:800;color:#1B198C;text-transform:uppercase;margin-bottom:4px;">Sua posição no ranking geral:</div>
            <div class="rank-row is-me">
              <div class="rank-pos">${myIdx + 1}º</div>
              ${renderAvatarImg(me)}
              <div class="rank-info">
                <div class="rank-name">${escapeHtml(me.player_name)}<span class="you-pill">VOCÊ</span></div>
                <div class="rank-area">${formatMeta(me)}</div>
              </div>
              <div class="rank-score">${me.score}</div>
            </div>
          `;
        }
      }
    } else {
      ruleNote.style.display = 'block';
      ruleNote.textContent =
        'Regra: disputa entre setores ordenada pela média das melhores pontuações de cada participante (desempate pelo maior recorde individual).';

      if (data.areaRanking.length === 0) {
        list.innerHTML = '<p style="text-align:center;color:#546651;font-weight:700;">Nenhuma área pontuou ainda.</p>';
        return;
      }

      const maxAvg = Math.max(1, ...data.areaRanking.map((a) => a.avgScore));

      list.innerHTML = data.areaRanking
        .map((a, idx) => {
          const medal = idx === 0 ? '🏆' : `${idx + 1}º`;
          const isMyArea = currentPlayer && currentPlayer.area.trim().toLowerCase() === a.area.trim().toLowerCase();
          const barPct = Math.max(8, Math.round((a.avgScore / maxAvg) * 100));
          return `
            <div class="rank-row ${idx === 0 ? 'top-1' : ''} ${isMyArea ? 'is-me' : ''}" style="flex-direction:column;align-items:stretch;gap:4px;">
              <div style="display:flex;align-items:center;gap:10px;">
                <div class="rank-pos">${medal}</div>
                <div class="rank-info">
                  <div class="rank-name">${escapeHtml(a.area)}${isMyArea ? '<span class="you-pill">SUA ÁREA</span>' : ''}</div>
                  <div class="rank-area">${a.players} participante(s) · 👑 Destaque: <strong>${escapeHtml(a.topPlayer)}</strong> (${a.bestScore} pts)</div>
                </div>
                <div class="rank-score">${a.avgScore} <span style="font-size:0.65rem;font-family:sans-serif;color:#273E24;">média</span></div>
              </div>
              <div class="area-bar-wrap"><div class="area-bar-fill" style="width:${barPct}%;"></div></div>
            </div>
          `;
        })
        .join('');
    }
  }

  async function loadAdminDashboard() {
    const data = await window.GameBackend.getRankings();
    const quizStats = await window.GameBackend.getQuizStats();

    $('#adm-mode').textContent = data.mode === 'online'
      ? '🟢 Conectado ao servidor de ranking compartilhado'
      : data.mode === 'error'
      ? '🔴 Erro de conexão com o servidor'
      : '🟡 Servidor de ranking ainda não conectado';
    $('#adm-mode').className = `mode-badge ${data.mode === 'online' ? 'online' : ''}`;
    $('#adm-players').textContent = data.totalPlayers;
    $('#adm-sessions').textContent = data.totalSessions;
    $('#adm-items').textContent = data.totalItems;

    const tbody = $('#adm-quiz-body');
    const sorted = [...quizStats].sort((a, b) => (a.accuracy ?? 101) - (b.accuracy ?? 101));
    tbody.innerHTML = sorted
      .map(
        (q) => `
        <tr>
          <td>#${q.id}</td>
          <td>${escapeHtml(q.pergunta)}</td>
          <td>${q.total}</td>
          <td>${q.accuracy === null ? '—' : `${q.accuracy}%`}</td>
        </tr>
      `
      )
      .join('');
  }

  function openPauseModal(reason = 'manual') {
    if (!window.GameEngine.isActiveGameplay() && reason !== 'manual') return;
    if (window.GameEngine.isPaused()) return;
    if (reason === 'manual') window.SoundFX.click();
    window.GameEngine.pause();
    $('#pause-title').textContent = 'PAUSADO — TOQUE PARA CONTINUAR';
    $('#pause-desc').textContent = reason === 'visibility'
      ? 'Você trocou de aba ou saiu da tela. Seu progresso está salvo — toque abaixo para retomar!'
      : 'Respire fundo e toque abaixo para retomar a coleta!';
    $('#overlay-pause').classList.add('active');
  }

  function openConfirmExitModal() {
    window.SoundFX.click();
    window.GameEngine.pause();
    $('#overlay-pause').classList.remove('active');
    $('#overlay-confirm-exit').classList.add('active');
  }

  function bindEvents() {
    // Correção E: pausa automática só com troca real de aba (visibilitychange com debounce de 300ms; sem blur acidental ao segurar botões!)
    document.addEventListener('visibilitychange', () => {
      clearTimeout(visibilityPauseTimer);
      if (document.hidden && window.GameEngine.isActiveGameplay()) {
        visibilityPauseTimer = setTimeout(() => {
          if (document.hidden && window.GameEngine.isActiveGameplay()) {
            openPauseModal('visibility');
          }
        }, 300);
      }
    });

    $('#secret-admin-pill').addEventListener('click', () => {
      secretTapCount += 1;
      clearTimeout(secretTapResetTimer);
      secretTapResetTimer = setTimeout(() => { secretTapCount = 0; }, 2500);
      if (secretTapCount >= 5) {
        secretTapCount = 0;
        showScreen('screen-admin');
        if (adminUnlocked) loadAdminDashboard();
      }
    });

    $('#btn-mute-home').addEventListener('click', () => {
      window.SoundFX.toggleMute();
      syncMuteIcons();
    });

    $('#btn-play-home').addEventListener('click', handlePlayClick);

    $('#btn-ranking-home').addEventListener('click', () => {
      window.SoundFX.click();
      showScreen('screen-ranking');
      renderRankings('general');
    });

    $('#btn-toggle-home-qr').addEventListener('click', () => {
      window.SoundFX.click();
      const box = $('#home-qr-box');
      box.style.display = box.style.display === 'none' ? 'block' : 'none';
    });

    $('#btn-copy-link-home').addEventListener('click', (e) => copyGameLink(e.currentTarget));
    $('#btn-copy-link-result').addEventListener('click', (e) => copyGameLink(e.currentTarget));
    $('#btn-copy-link-final').addEventListener('click', (e) => copyGameLink(e.currentTarget));

    $('#btn-pick-photo').addEventListener('click', () => {
      window.SoundFX.click();
      $('#input-photo').click();
    });

    $('#input-photo').addEventListener('change', async (e) => {
      const file = e.target.files && e.target.files[0];
      if (!file) return;
      try {
        const dataUrl = await processPhotoFile(file);
        syncPhotoPreviewUI(dataUrl, false);
      } catch (err) {
        alert('Não foi possível carregar essa imagem. Você pode tentar outra ou jogar sem foto.');
      }
      e.target.value = '';
    });

    $('#btn-remove-photo').addEventListener('click', () => {
      window.SoundFX.click();
      syncPhotoPreviewUI('', false);
    });

    $('#form-register').addEventListener('submit', (e) => {
      e.preventDefault();
      window.SoundFX.unlock();
      const name = $('#input-name').value.trim();
      const area = $('#input-area').value.trim();
      if (name.length < 2 || !area) return;

      const consentGiven = Boolean($('#input-photo-consent') && $('#input-photo-consent').checked);
      const finalPhoto = draftPhotoUrl && consentGiven ? draftPhotoUrl : '';

      currentPlayer = {
        name,
        area,
        hero: selectedHeroId === 'maria_latinha' ? 'maria_latinha' : 'ze_coleta',
        photoUrl: finalPhoto,
        photoConsent: Boolean(finalPhoto && consentGiven),
      };
      selectedHeroId = getActiveHeroId();
      syncHeroCardSelection();
      window.GameBackend.savePlayer(currentPlayer);
      updatePlayerChips();
      window.SoundFX.startAdventure();
      startNewRun();
    });

    if ($('#btn-toggle-help')) {
      $('#btn-toggle-help').addEventListener('click', () => {
        window.SoundFX.click();
        const panel = $('#hub-help-panel');
        const btn = $('#btn-toggle-help');
        const open = panel.style.display === 'none';
        panel.style.display = open ? 'flex' : 'none';
        btn.setAttribute('aria-expanded', open ? 'true' : 'false');
        btn.classList.toggle('open', open);
      });
    }

    $('#btn-back-home-reg').addEventListener('click', () => {
      window.SoundFX.click();
      showScreen('screen-home');
    });

    // Mapa integrado com resumo da fase: 1–2 cliques (Repetir ou Avançar)!
    $('#btn-map-go').addEventListener('click', () => {
      window.SoundFX.click();
      advanceFromMap();
    });
    if ($('#btn-map-replay')) {
      $('#btn-map-replay').addEventListener('click', () => {
        window.SoundFX.click();
        replayFromMap();
      });
    }

    $('#btn-pause').addEventListener('click', () => openPauseModal('manual'));
    $('#btn-resume-game').addEventListener('click', () => {
      window.SoundFX.click();
      $('#overlay-pause').classList.remove('active');
      window.GameEngine.resume();
    });
    $('#btn-pause-exit').addEventListener('click', openConfirmExitModal);

    $('#btn-mute').addEventListener('click', () => {
      window.SoundFX.toggleMute();
      syncMuteIcons();
    });

    $('#btn-exit-game').addEventListener('click', openConfirmExitModal);

    $('#btn-cancel-exit').addEventListener('click', () => {
      window.SoundFX.click();
      $('#overlay-confirm-exit').classList.remove('active');
      window.GameEngine.resume();
    });

    $('#btn-confirm-exit').addEventListener('click', () => {
      window.SoundFX.click();
      clearQuizTimer();
      clearMapTimers();
      clearSortingCountdown();
      stopPresence();
      window.GameEngine.stop();
      $('#overlay-confirm-exit').classList.remove('active');
      $('#overlay-pause').classList.remove('active');
      $('#overlay-phase-clear').classList.remove('active');
      $('#overlay-quiz').classList.remove('active');
      if ($('#overlay-truck-loading')) $('#overlay-truck-loading').classList.remove('active');
      if ($('#overlay-sorting-intro')) $('#overlay-sorting-intro').classList.remove('active');
      if ($('#overlay-sorting-summary')) $('#overlay-sorting-summary').classList.remove('active');
      showScreen('screen-home');
    });

    const btnJump = $('#btn-touch-jump');
    btnJump.addEventListener('touchstart', (e) => { e.preventDefault(); window.GameEngine.triggerJumpStart(); }, { passive: false });
    btnJump.addEventListener('touchend', () => window.GameEngine.triggerJumpEnd());
    btnJump.addEventListener('mousedown', () => window.GameEngine.triggerJumpStart());
    btnJump.addEventListener('mouseup', () => window.GameEngine.triggerJumpEnd());

    const btnDuck = $('#btn-touch-duck');
    btnDuck.addEventListener('touchstart', (e) => { e.preventDefault(); window.GameEngine.triggerDuckStart(); }, { passive: false });
    btnDuck.addEventListener('touchend', () => window.GameEngine.triggerDuckEnd());
    btnDuck.addEventListener('touchcancel', () => window.GameEngine.triggerDuckEnd());
    btnDuck.addEventListener('mousedown', () => window.GameEngine.triggerDuckStart());
    btnDuck.addEventListener('mouseup', () => window.GameEngine.triggerDuckEnd());
    btnDuck.addEventListener('mouseleave', () => window.GameEngine.triggerDuckEnd());

    const btnThrow = $('#btn-throw-bin');
    btnThrow.addEventListener('touchstart', (e) => { e.preventDefault(); window.GameEngine.triggerThrowBin(); }, { passive: false });
    btnThrow.addEventListener('click', () => window.GameEngine.triggerThrowBin());

    // Botões grandes ESQUERDA / DIREITA do Caminhão Top-Down (Fase 2B)
    const bindTruckDirBtn = (sel, dir) => {
      const btn = $(sel);
      if (!btn) return;
      let lastTouch = 0;
      btn.addEventListener('touchstart', (e) => {
        e.preventDefault();
        lastTouch = Date.now();
        window.GameEngine.triggerTruckLane(dir);
      }, { passive: false });
      btn.addEventListener('click', () => {
        if (Date.now() - lastTouch < 350) return;
        window.GameEngine.triggerTruckLane(dir);
      });
    };
    bindTruckDirBtn('#btn-truck-left', -1);
    bindTruckDirBtn('#btn-truck-right', 1);

    // Botões grandes da Triagem na Esteira (60s)
    const bindSortBtn = (sel, fraction) => {
      const btn = $(sel);
      if (!btn) return;
      let lastTouch = 0;
      btn.addEventListener('touchstart', (e) => {
        e.preventDefault();
        lastTouch = Date.now();
        window.GameEngine.triggerSortBin(fraction);
      }, { passive: false });
      btn.addEventListener('click', () => {
        if (Date.now() - lastTouch < 350) return;
        window.GameEngine.triggerSortBin(fraction);
      });
    };
    bindSortBtn('#btn-sort-reciclavel', 'reciclavel');
    bindSortBtn('#btn-sort-organico', 'organico');
    bindSortBtn('#btn-sort-rejeito', 'rejeito');

    // Abertura "HORA DA COLETA!" (Fase 2A -> 1 clique direto para dirigir o Caminhão Top-Down!)
    if ($('#btn-truck-loading-go')) {
      $('#btn-truck-loading-go').addEventListener('click', () => {
        window.SoundFX.click();
        $('#overlay-truck-loading').classList.remove('active');
        showScreen('screen-game');
        window.GameEngine.advanceAfterPhaseResult();
      });
    }

    // Pausa com alerta antes da Triagem 60s -> contagem 3-2-1 após o toque!
    if ($('#btn-start-sorting')) {
      $('#btn-start-sorting').addEventListener('click', () => {
        window.SoundFX.click();
        startSortingWithCountdown();
      });
    }

    // Fim dos 60s de triagem -> 1 clique direto para o Super Chefão!
    if ($('#btn-sorting-to-boss')) {
      $('#btn-sorting-to-boss').addEventListener('click', () => {
        window.SoundFX.click();
        $('#overlay-sorting-summary').classList.remove('active');
        showScreen('screen-game');
        window.GameEngine.startBoss();
      });
    }

    // Quiz -> vai para Mapa integrado (ou Pausa da Triagem após Fase 3!)
    $('#btn-quiz-next').addEventListener('click', closeQuizToPhaseResult);

    // Fallback manual do modal antigo (caso acionado)
    $('#btn-pc-advance').addEventListener('click', handlePhaseAdvance);
    $('#btn-pc-replay').addEventListener('click', handlePhaseReplay);

    $('#btn-play-again').addEventListener('click', () => {
      window.SoundFX.click();
      startNewRun();
    });

    $('#btn-share-result').addEventListener('click', async () => {
      window.SoundFX.click();
      const text = buildShareText(currentPlayer.name, lastSessionSummary.score, lastSessionSummary.rank);
      if (lastShareCard && lastShareCard.blob && navigator.share) {
        try {
          const slug = currentPlayer.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'resultado';
          const file = new File([lastShareCard.blob], `missao-recicla-${slug}.png`, { type: 'image/png' });
          if (navigator.canShare && navigator.canShare({ files: [file] })) {
            await navigator.share({
              title: 'Missão Recicla: Localiza Urbanismo',
              text,
              files: [file],
            });
            return;
          }
        } catch (err) {
          if (err && err.name === 'AbortError') return;
        }
      }
      window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, '_blank', 'noopener');
    });

    $('#btn-download-card').addEventListener('click', () => {
      window.SoundFX.click();
      if (!lastShareCard || !lastShareCard.dataUrl) return;
      const slug = currentPlayer.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'resultado';
      const a = document.createElement('a');
      a.href = lastShareCard.dataUrl;
      a.download = `missao-recicla-${slug}.png`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
    });

    $('#btn-see-ranking').addEventListener('click', () => {
      window.SoundFX.click();
      showScreen('screen-ranking');
      renderRankings('general');
    });

    $('#btn-see-invite').addEventListener('click', () => {
      window.SoundFX.click();
      showScreen('screen-final');
    });

    $$('.tab-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        window.SoundFX.click();
        renderRankings(btn.dataset.tab);
      });
    });
    $('#btn-rank-play').addEventListener('click', handlePlayClick);
    $('#btn-rank-home').addEventListener('click', () => {
      window.SoundFX.click();
      showScreen('screen-home');
    });

    $('#btn-final-play').addEventListener('click', () => {
      window.SoundFX.click();
      startNewRun();
    });
    $('#btn-final-home').addEventListener('click', () => {
      window.SoundFX.click();
      showScreen('screen-home');
    });

    // Login do Admin 100% validado no servidor via RPC (ZERO senha no JS!)
    $('#form-admin-login').addEventListener('submit', async (e) => {
      e.preventDefault();
      const pass = $('#input-admin-pass').value.trim();
      const submitBtn = $('#btn-admin-login-submit');
      $('#admin-pass-error').textContent = '';
      submitBtn.disabled = true;
      submitBtn.textContent = 'VALIDANDO NO SERVIDOR...';

      const res = await window.GameBackend.verifyAdminPasscode(pass);
      submitBtn.disabled = false;
      submitBtn.textContent = 'ENTRAR NO ADMIN';

      if (res.ok) {
        adminUnlocked = true;
        sessionAdminPass = pass;
        $('#input-admin-pass').value = '';
        $('#admin-login-box').style.display = 'none';
        $('#admin-dashboard').style.display = 'block';
        await loadAdminDashboard();
      } else {
        $('#admin-pass-error').textContent = res.message || 'Senha administrativa inválida.';
      }
    });

    $('#btn-adm-back').addEventListener('click', () => {
      window.location.hash = '';
      showScreen('screen-home');
    });

    $('#btn-export-ranking').addEventListener('click', async () => {
      const data = await window.GameBackend.getRankings();
      window.GameBackend.downloadCSV(
        'missao-recicla-ranking-geral.csv',
        ['Posição', 'Nome', 'Área', 'Avatar', 'Melhor Pontuação', 'Estrelas', 'Latas Douradas', 'Itens Coletados', 'Chefão Capturado', 'Tempo Ativo (s)', 'Data'],
        data.generalAll.map((p, i) => [
          i + 1,
          p.player_name,
          p.area,
          window.GAME_CONFIG.heroes[p.hero]?.role || p.hero,
          p.score,
          p.stars || 0,
          p.golden_cans || 0,
          p.items_collected,
          p.boss_defeated ? 'Sim' : 'Não',
          p.total_time_sec || '',
          p.created_at,
        ])
      );
    });

    $('#btn-export-sessions').addEventListener('click', async () => {
      const data = await window.GameBackend.getRankings();
      window.GameBackend.downloadCSV(
        'missao-recicla-participantes-partidas.csv',
        ['Nome', 'Área', 'Avatar', 'Pontuação', 'Estrelas', 'Latas Douradas', 'Itens', 'Quiz Acertos', 'Quiz Total', 'Chefão Capturado', 'Tempo Ativo (s)', 'Data'],
        data.sessions.map((s) => [
          s.player_name,
          s.area,
          window.GAME_CONFIG.heroes[s.hero]?.role || s.hero,
          s.score,
          s.stars || 0,
          s.golden_cans || 0,
          s.items_collected,
          s.quiz_correct,
          s.quiz_total,
          s.boss_defeated ? 'Sim' : 'Não',
          s.total_time_sec || '',
          s.created_at,
        ])
      );
    });

    $('#btn-export-quiz').addEventListener('click', async () => {
      const stats = await window.GameBackend.getQuizStats();
      window.GameBackend.downloadCSV(
        'missao-recicla-acertos-quiz.csv',
        ['ID', 'Tema', 'Pergunta', 'Respostas', 'Acertos', 'Erros', '% Acerto'],
        stats.map((q) => [q.id, q.tema, q.pergunta, q.total, q.correct, q.wrong, q.accuracy === null ? '' : `${q.accuracy}%`])
      );
    });

    $('#btn-reset-ranking').addEventListener('click', async () => {
      const ok = window.confirm(
        'Tem certeza que deseja ZERAR todo o ranking, partidas e estatísticas do quiz no servidor? Essa ação não pode ser desfeita.'
      );
      if (!ok) return;
      try {
        await window.GameBackend.resetRanking(sessionAdminPass);
        alert('Ranking e estatísticas zerados com sucesso no servidor!');
        await loadAdminDashboard();
      } catch (err) {
        alert(`Erro ao zerar: ${err.message}`);
      }
    });
  }

  function init() {
    window.Sprites.preloadAll();
    populateAreas();
    renderHeroCards();

    if ($('#home-daily-goal')) {
      $('#home-daily-goal').innerHTML = `🎯 Meta do dia: <strong>${DAILY_GOAL.toLocaleString('pt-BR')} pts</strong>`;
    }

    currentPlayer = window.GameBackend.getSavedPlayer();
    if (currentPlayer && currentPlayer.hero) {
      selectedHeroId = currentPlayer.hero;
    }
    syncHeroCardSelection();
    updatePlayerChips();
    syncMuteIcons();

    window.GameEngine.init($('#game-canvas'), {
      onHudUpdate(hud) {
        const lostCount = Math.max(0, 3 - hud.lives);
        const heartsHtml =
          '❤️'.repeat(Math.max(0, hud.lives)) +
          '<img class="hud-heart-lost" src="assets/vfx/heart_off.webp" alt="Coração perdido" />'.repeat(lostCount);
        $('#hud-hearts').innerHTML = heartsHtml;

        const birdSaveEl = $('#hud-bird-save');
        if (birdSaveEl) {
          birdSaveEl.classList.toggle('used', !hud.birdSaveAvailable);
          birdSaveEl.title = hud.birdSaveAvailable
            ? 'Salvamento do Beija-flor disponível (1× nesta fase)'
            : 'Salvamento do Beija-flor já usado nesta fase';
        }

        $('#hud-score').textContent = `${hud.score} PTS`;

        const isBoss = hud.mode === 'boss' || hud.mode === 'boss_capture' || hud.mode === 'boss_timeout';
        const isSorting = hud.mode === 'sorting';
        const isTruck = hud.mode === 'truck' || Boolean(hud.isTopDownTruck);

        if ($('#hud-fractions')) {
          $('#hud-fractions').textContent = isTruck
            ? `♻️ ${hud.recyclables || 0}`
            : `♻️ ${hud.recyclables || 0} · 🍌 ${hud.organics || 0}`;
        }
        const compEl = $('#hud-compost');
        const compTxt = $('#hud-compost-txt');
        if (compEl && compTxt) {
          compEl.style.display = (isTruck || isSorting) ? 'none' : 'inline-flex';
          if (hud.compostSec > 0) {
            compEl.classList.add('active');
            compTxt.textContent = `🌱 ${hud.compostSec}s`;
          } else {
            compEl.classList.remove('active');
            compTxt.textContent = `${hud.compostCharge || 0}/3`;
          }
        }

        const buffs = [];
        if (hud.comboMult >= 4) buffs.push('💥4X');
        else if (hud.comboMult === 3) buffs.push('⚡3X');
        else if (hud.comboMult === 2) buffs.push('🔥2X');
        if (hud.starSec > 0) buffs.push(`⭐${hud.starSec}s`);
        if (hud.magnetSec > 0) buffs.push(`🧲${hud.magnetSec}s`);
        if (hud.shield) buffs.push('🛡️');
        $('#hud-buffs').textContent = buffs.join(' ');

        const runnerControls = $('#runner-controls');
        const truckControls = $('#truck-controls');
        const sortControls = $('#sort-controls');
        if (runnerControls) runnerControls.style.display = (isSorting || isTruck) ? 'none' : 'flex';
        if (truckControls) truckControls.style.display = isTruck ? 'flex' : 'none';
        if (sortControls) sortControls.style.display = isSorting ? 'flex' : 'none';

        $('#btn-touch-duck').style.display = isBoss ? 'none' : 'flex';
        const btnThrow = $('#btn-throw-bin');
        if (isBoss) {
          btnThrow.style.display = 'flex';
          const ready = Boolean(hud.bossHeldItem) && !hud.bossBagShield;
          btnThrow.classList.toggle('ready', ready);
          $('#throw-charge-txt').textContent = hud.bossBagShield
            ? '🛡️ ESCUDO! ESPERE'
            : hud.bossHeldItem
            ? (hud.bossForceLevel >= 3
              ? '⚡ SUPER LANÇAR (+1 HP)!'
              : hud.bossCriticalReady && !hud.bossCritCooldown
              ? '✨ LANÇAR = CRÍTICO!'
              : hud.bossHeldKind === 'organic'
              ? '🍌 LANÇAR ORGÂNICO!'
              : '♻️ LANÇAR (2× DANO!)')
            : 'CAPTURE UM ITEM';
        } else {
          btnThrow.style.display = 'none';
          btnThrow.classList.remove('ready');
        }

        const hpSegExact = ((hud.bossHpHalfPoints || 0) / 2);
        const hpFmt = Number.isInteger(hpSegExact) ? String(hpSegExact) : hpSegExact.toFixed(1);
        $('#hud-phase').textContent =
          isBoss
            ? `CHEFÃO ATO ${hud.bossAct} · HP ${hpFmt}/${hud.bossSegments || 16} · ${hud.timeLeft}s`
            : `${hud.label} · ${hud.timeLeft}s`;
        $('#hud-bar-fill').style.width = `${Math.round(hud.progress * 100)}%`;
      },
      onRequestPause: openPauseModal,
      onPhaseFinished: handlePhaseFinished,
      onSortingFinished: handleSortingFinished,
      onSessionFinish: handleSessionFinish,
    });

    bindEvents();

    if (window.location.hash === '#admin') {
      showScreen('screen-admin');
    }
    window.addEventListener('hashchange', () => {
      if (window.location.hash === '#admin') {
        showScreen('screen-admin');
        if (adminUnlocked) loadAdminDashboard();
      }
    });
  }

  document.addEventListener('DOMContentLoaded', init);
})();
