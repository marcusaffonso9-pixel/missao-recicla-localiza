/**
 * Controlador de Telas — Missão Recicla: Localiza Urbanismo (Rodada 9)
 * - Nova trajetória em 4 fases + Super Chefão (Sede → Rua → Caminhão → Cooperativa → Chefão) com mapa de 5 nós
 * - Transição curta "CARREGANDO O CAMINHÃO!" entre Fase 2A e 2B (sem quiz entre elas)
 * - Mini-etapa central de Triagem na Esteira na Fase 3 com 3 baias grandes tocáveis
 * - Chefão mais difícil (14 segmentos = 28 meios-pontos, 100s, Escudo de Saco no Ato 2, Chuva de Rejeito no Ato 3)
 * - Fim de fase manual (replay sem farm ou avançar), zero avisos técnicos, números oficiais 14/12/2026
 */
(() => {
  const $ = (sel) => document.querySelector(sel);
  const $$ = (sel) => Array.from(document.querySelectorAll(sel));

  const PUBLIC_URL = 'https://marcusaffonso9-pixel.github.io/missao-recicla-localiza/';
  const DAILY_GOAL = (window.GAME_CONFIG && window.GAME_CONFIG.dailyGoal) || 1800;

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
    const icon = window.SoundFX.isMuted() ? '🔇' : '🔊';
    if ($('#btn-mute')) $('#btn-mute').textContent = icon;
    if ($('#btn-mute-home')) $('#btn-mute-home').textContent = icon;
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

    $('#showcase-ze').src = zeUrl;
    $('#showcase-maria').src = mariaUrl;
    $('#card-img-ze').src = window.Sprites.getHeroAvatar('ze_coleta', 'celebrate');
    $('#card-img-maria').src = window.Sprites.getHeroAvatar('maria_latinha', 'celebrate');

    $$('.hero-card').forEach((card) => {
      card.addEventListener('click', () => {
        window.SoundFX.click();
        selectedHeroId = card.dataset.hero;
        if (currentPlayer) {
          currentPlayer.hero = selectedHeroId;
          window.GameBackend.savePlayer(currentPlayer);
        }
        $$('.hero-card').forEach((c) => c.classList.toggle('selected', c.dataset.hero === selectedHeroId));
      });
    });
  }

  function updatePlayerChips() {
    const wrap = $('#home-player-wrap');
    const howtoChip = $('#howto-hero-chip');

    if (currentPlayer) {
      const portrait = getPlayerPortraitUrl(currentPlayer, 'idle');
      const isPhoto = hasConsentedPhoto(currentPlayer);
      const imgStyle = isPhoto ? 'object-fit:cover;' : 'object-fit:contain;background:#FFF;';

      wrap.innerHTML = `
        <div class="player-chip">
          <img src="${portrait}" alt="${escapeHtml(currentPlayer.name)}" style="${imgStyle}" />
          <span><strong>${escapeHtml(currentPlayer.name)}</strong> · ${escapeHtml(currentPlayer.area)}</span>
        </div>
        <div><button class="small-link" id="btn-switch-player">Editar cadastro / foto / avatar</button></div>
      `;
      $('#btn-switch-player').addEventListener('click', () => {
        window.SoundFX.click();
        $('#input-name').value = currentPlayer.name;
        $('#input-area').value = currentPlayer.area;
        syncPhotoPreviewUI(currentPlayer.photoUrl || '', Boolean(currentPlayer.photoConsent && currentPlayer.photoUrl));
        syncHeroCardSelection();
        showScreen('screen-register');
      });

      if (howtoChip) {
        howtoChip.innerHTML = `
          <div class="player-chip" style="margin-bottom:8px;">
            <img src="${portrait}" alt="${escapeHtml(currentPlayer.name)}" style="${imgStyle}" />
            <span>Herói: <strong>${escapeHtml(currentPlayer.name)}</strong></span>
            <button class="small-link" id="btn-howto-change-hero" style="margin-left:4px;">Trocar avatar</button>
          </div>
        `;
        $('#btn-howto-change-hero').addEventListener('click', () => {
          window.SoundFX.click();
          syncHeroCardSelection();
          showScreen('screen-hero');
        });
      }
    } else {
      wrap.innerHTML = '';
      if (howtoChip) howtoChip.innerHTML = '';
    }
  }

  function handlePlayClick() {
    window.SoundFX.unlock();
    window.SoundFX.click();
    if (currentPlayer) {
      updatePlayerChips();
      showScreen('screen-howto');
    } else {
      syncPhotoPreviewUI('', false);
      showScreen('screen-register');
    }
  }

  // =========================================================================
  // MAPA DE PROGRESSO ETAPA POR ETAPA — 5 NÓS (SEDE → RUA → CAMINHÃO → COOPERATIVA → CHEFÃO)
  // =========================================================================
  const MAP_POINTS = [
    { x: 55, y: 87 },
    { x: 26, y: 74 },
    { x: 50, y: 65 },
    { x: 70, y: 55 },
    { x: 35, y: 41 },
  ];
  const MAP_BEZIER_CTRL = [
    { x: 41, y: 81 }, // 0 -> 1 (Sede -> Rua)
    { x: 38, y: 69 }, // 1 -> 2 (Rua -> Caminhão)
    { x: 61, y: 61 }, // 2 -> 3 (Caminhão -> Cooperativa)
    { x: 52, y: 48 }, // 3 -> 4 (Cooperativa -> Chefão)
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

  function advanceFromMap() {
    clearMapTimers();
    const cb = mapContinueCallback;
    mapContinueCallback = null;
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
    const duration = 1250;
    const start = performance.now();
    traveler.classList.add('walking');

    const step = (now) => {
      const rawT = Math.min(1, (now - start) / duration);
      // Ease in-out cúbico suave
      const t = rawT < 0.5 ? 2 * rawT * rawT : 1 - Math.pow(-2 * rawT + 2, 2) / 2;
      const mt = 1 - t;
      const x = mt * mt * p0.x + 2 * mt * t * p1.x + t * t * p2.x;
      const y = mt * mt * p0.y + 2 * mt * t * p1.y + t * t * p2.y;
      traveler.style.left = `${x.toFixed(2)}%`;
      traveler.style.top = `${y.toFixed(2)}%`;

      const fIdx = Math.floor((now - start) / 110);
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

  function showProgressMap(stageIndex, onContinue, options = {}) {
    clearMapTimers();
    mapContinueCallback = onContinue;
    const { animateFromPrev = false, partialScore = 0 } = options;
    saveMapProgress(stageIndex, partialScore);

    const stageTitles = [
      'PRÓXIMA: FASE 1 · COLETA INTERNA (A SEDE)',
      'PRÓXIMA: FASE 2A · COLETA EXTERNA (A RUA)',
      'PRÓXIMA: FASE 2B · TRANSPORTE NO CAMINHÃO',
      'PRÓXIMA: FASE 3 · TRIAGEM NO GALPÃO BEIJA-FLOR',
      'DESAFIO FINAL: PÁTIO DO CHEFÃO!',
    ];
    const stageSubs = [
      'Etapa 1 liberada! Vença cada parada da rota para desbloquear a próxima.',
      'Coleta interna concluída! Saia para a rua levando os materiais até o caminhão.',
      'Caminhão carregado! Organize a carga no baú rumo à Cooperativa Beija-Flor.',
      'Chegamos à Cooperativa! Faça a triagem na esteira e encare o Galpão Beija-Flor.',
      'Todas as 4 etapas vencidas! O Pátio do Super Chefão foi desbloqueado!',
    ];

    $('#map-title').textContent = stageTitles[stageIndex] || 'MAPA DA MISSÃO';
    $('#map-sub').textContent = stageSubs[stageIndex] || '';
    $('#map-pill').textContent = stageIndex === 4 ? '🔥 DESAFIO FINAL' : `ETAPA ${stageIndex + 1} DE 5`;
    $('#map-score-pill').textContent = `${partialScore} PTS`;

    const btnGo = $('#btn-map-go');
    btnGo.textContent = stageIndex === 4 ? 'ENCARAR O SUPER CHEFÃO! 🔥' : `INICIAR ETAPA ${stageIndex + 1} →`;

    const traveler = $('#map-traveler');
    const heroId = getActiveHeroId();
    $('#map-traveler-hero').src = window.Sprites.getHeroAvatar(heroId, 'idle');
    $('#map-traveler-bird').src = 'assets/bird/beijaflor_fly1.webp';

    const applyNodeVisuals = (unlockedUpTo, justUnlockedIdx = -1) => {
      $$('#map-board .map-node').forEach((node) => {
        const idx = Number(node.dataset.stage);
        const dot = node.querySelector('.map-dot');
        node.classList.remove('current', 'cleared', 'locked', 'unlock-pop');
        if (idx < unlockedUpTo) {
          node.classList.add('cleared');
          dot.innerHTML = '<img class="map-star-img" src="assets/elements/star_gold.webp" alt="Estrela" />';
        } else if (idx === unlockedUpTo) {
          node.classList.add('current');
          if (idx === justUnlockedIdx) node.classList.add('unlock-pop');
          dot.textContent = MAP_STAGE_ICONS[idx] || String(idx + 1);
        } else {
          node.classList.add('locked');
          dot.textContent = '🔒';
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
      applyNodeVisuals(prevIdx, -1);

      const prevNode = $(`#map-board .map-node[data-stage="${prevIdx}"]`);
      if (prevNode) {
        prevNode.classList.remove('current');
        prevNode.classList.add('cleared');
        prevNode.querySelector('.map-dot').innerHTML = '<img class="map-star-img" src="assets/elements/star_gold.webp" alt="Estrela" />';
      }
      $('#map-status-hint').textContent = 'Desbloqueando próxima parada...';
      showScreen('screen-map');

      // 1) Acende trilha -> 2) Herói e Beija-flor caminham ao longo da curva -> 3) Cadeado abre!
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
        }, 380);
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
  // QUIZ DAS 3 FRAÇÕES (Quiz 1 = Reciclável, Quiz 2 = Orgânico, Quiz 3 = Rejeito)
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

    const totalMs = 12000;
    const quizOpenedAt = performance.now();
    const timerBadge = $('#quiz-timer-badge');
    const timerBar = $('#quiz-timer-bar');
    timerBadge.textContent = '⏱️ 12s';
    timerBar.style.width = '100%';
    timerBar.className = 'quiz-timer-bar';

    const finalizeAnswer = (chosenBtn, isCorrect, timedOut = false) => {
      if (answered) return;
      answered = true;
      clearQuizTimer();
      $$('.quiz-opt').forEach((b) => (b.disabled = true));

      const correctIdx = indexed.findIndex((o) => o.isCorrect);
      const correctText = correctIdx >= 0 ? indexed[correctIdx].text : '';
      const elapsedMs = Math.min(totalMs, performance.now() - quizOpenedAt);
      const leftRatio = Math.max(0, (totalMs - elapsedMs) / totalMs);
      const speedBonus = isCorrect ? Math.round(leftRatio * 30) : 0;

      if (isCorrect && chosenBtn) {
        chosenBtn.classList.add('correct');
        window.SoundFX.quizCorrect();
        const totalPts = 50 + speedBonus;
        fb.textContent = `✅ +50 acerto +${speedBonus} rapidez = +${totalPts} pts! ${q.feedback}`;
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
      $('#btn-quiz-next').style.display = 'inline-flex';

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
  // FIM DE FASE MANUAL: "JOGAR NOVAMENTE A FASE" OU "AVANÇAR PARA A PRÓXIMA"
  // =========================================================================
  function openPhaseResultModal(data) {
    pendingPhaseResultData = data;
    const latestStats = window.GameEngine.getSessionStats();
    const rec = window.GameEngine.getPhaseRecord(data.phaseIndex);

    $('#pc-hero-img').src = window.Sprites.getHeroAvatar(data.heroId, 'celebrate');
    $('#pc-pill').textContent = data.improvedRecord ? '🏆 NOVO RECORDE DA FASE!' : '🎉 FASE SUPERADA!';
    $('#pc-phase-name').textContent = `${data.phaseName.toUpperCase()} CONCLUÍDA`;

    const starsCount = (rec && rec.bestStars) || data.bestStars || 1;
    $('#pc-stars-row').textContent = '⭐'.repeat(starsCount) + '☆'.repeat(Math.max(0, 3 - starsCount));
    const cargoBonusNote = data.truckCargoBonus > 0
      ? `🚛 Carga organizada no baú rendeu +${data.truckCargoBonus} pts bônus! `
      : '';
    $('#pc-subtitle').textContent = cargoBonusNote + (data.quizAlreadyDone
      ? 'Replay concluído! Vale sempre a sua melhor passagem (sem duplicar pontos).'
      : data.loadingTruckAfter
      ? 'Materiais da rua prontos para embarque! Repita a fase ou carregue o caminhão.'
      : 'Você escolhe: quer repetir para tentar mais pontos ou avançar no mapa?');

    const goldenPill = $('#pc-golden-pill');
    if (data.goldenFound || (rec && rec.goldenFound)) {
      goldenPill.className = 'pc-golden-pill';
      goldenPill.textContent = '★ Lata Dourada Secreta desta fase: ENCONTRADA!';
    } else {
      goldenPill.className = 'pc-golden-pill missing';
      goldenPill.textContent = '☆ Lata Dourada Secreta ainda escondida na rota alta desta fase';
    }

    const meta = [
      { key: 'papel', img: 'assets/items/papel.webp', label: 'Papel' },
      { key: 'pet', img: 'assets/items/pet.webp', label: 'PET' },
      { key: 'vidro', img: 'assets/items/vidro.webp', label: 'Vidro' },
      { key: 'latinha', img: 'assets/items/latinha.webp', label: 'Latinha' },
      { key: 'organico', img: 'assets/organics/banana.webp', label: 'Orgânico' },
      { key: 'lata_dourada', img: 'assets/items/lata_dourada.webp', label: 'Ouro' },
    ];

    const phaseItems = { ...(data.phaseItems || {}) };
    if (data.goldenFound || (rec && rec.goldenFound)) {
      phaseItems.lata_dourada = Math.max(1, phaseItems.lata_dourada || 0);
    }
    $('#pc-items-grid').innerHTML = meta
      .map((m) => `
        <div class="pc-item-box">
          <img class="pc-ic-img" src="${m.img}" alt="${m.label}" />
          <span class="nm">${m.label}</span>
          <span class="qt">${phaseItems[m.key] || 0}</span>
        </div>
      `)
      .join('');

    $('#pc-total-items').textContent = `♻️ ${data.attemptRecyclables || 0} · 🍌 ${data.attemptOrganics || 0}`;
    $('#pc-phase-pts').textContent = `+${(rec && rec.bestScore) || data.bestScore || 0}`;
    $('#pc-total-pts').textContent = latestStats ? latestStats.score : data.totalScore;

    const isLastPhase = data.phaseIndex === window.GAME_CONFIG.phases.length - 1;
    const btnAdv = $('#btn-pc-advance');
    if (data.loadingTruckAfter) {
      btnAdv.textContent = 'CARREGAR O CAMINHÃO 🚛 →';
    } else if (isLastPhase) {
      btnAdv.textContent = 'AVANÇAR PARA O CHEFÃO →';
    } else {
      btnAdv.textContent = 'AVANÇAR PARA A PRÓXIMA →';
    }

    $('#overlay-phase-clear').classList.add('active');
  }

  function handlePhaseFinished(data) {
    // Fase 1 (Reciclável), 2B (Orgânico) e 3 (Rejeito) têm Quiz na 1ª conclusão;
    // Fase 2A (A Rua) NÃO tem quiz — passa direto ao resultado e à transição "CARREGANDO O CAMINHÃO!"
    if (data.hasQuizAfter && !data.quizAlreadyDone) {
      openQuizModal({ phaseIndex: data.phaseIndex, phaseFinishData: data });
    } else {
      openPhaseResultModal(data);
    }
  }

  function closeQuizToPhaseResult() {
    window.SoundFX.click();
    clearQuizTimer();
    $('#overlay-quiz').classList.remove('active');
    if (!activeQuizContext) return;
    const data = activeQuizContext.phaseFinishData;
    activeQuizContext = null;
    if (data) {
      openPhaseResultModal(data);
    }
  }

  function proceedToNextMapStage() {
    const nextStage = window.GameEngine.getNextStageIndex();
    const st = window.GameEngine.getSessionStats();
    showProgressMap(
      nextStage,
      () => {
        showScreen('screen-game');
        window.GameEngine.advanceAfterPhaseResult();
      },
      { animateFromPrev: true, partialScore: st ? st.score : 0 }
    );
  }

  function openTruckLoadingTransition(data) {
    const heroId = (data && data.heroId) || getActiveHeroId();
    const latest = window.GameEngine.getSessionStats();
    const rec = (latest && latest.recyclablesCollected) || (data && data.totalRecyclables) || 0;
    const org = (latest && latest.organicsCollected) || (data && data.totalOrganics) || 0;
    if ($('#tl-hero-img')) $('#tl-hero-img').src = window.Sprites.getHeroAvatar(heroId, 'throw');
    if ($('#tl-rec-count')) $('#tl-rec-count').textContent = `♻️ ${rec} recicláveis no baú`;
    if ($('#tl-org-count')) $('#tl-org-count').textContent = `🍌 ${org} orgânicos`;
    window.SoundFX.truckAlert();
    $('#overlay-truck-loading').classList.add('active');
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
    proceedToNextMapStage();
  }

  function handlePhaseReplay() {
    window.SoundFX.click();
    $('#overlay-phase-clear').classList.remove('active');
    pendingPhaseResultData = null;
    showScreen('screen-game');
    window.GameEngine.replayCurrentPhase();
  }

  function startNewRun() {
    sessionQuestionIds = [];
    clearMapProgress();
    window.SoundFX.unlock();
    const heroId = getActiveHeroId();
    if (currentPlayer && currentPlayer.hero !== heroId) {
      currentPlayer.hero = heroId;
      window.GameBackend.savePlayer(currentPlayer);
    }
    $('#hud-player-name').textContent = currentPlayer ? currentPlayer.name : '';

    // Mapa inicial: SÓ Fase 1 ativa (Fases 2, 3 e Chefão com cadeado!)
    showProgressMap(
      0,
      () => {
        showScreen('screen-game');
        window.GameEngine.startSession(heroId);
      },
      { animateFromPrev: false, partialScore: 0 }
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

    const maxStars = stats.maxStars || (window.GAME_CONFIG && window.GAME_CONFIG.maxStars) || 12;
    const goalEl = $('#res-daily-goal');
    if (stats.score >= DAILY_GOAL) {
      goalEl.className = 'daily-goal-banner achieved';
      goalEl.innerHTML = `🏅 <strong>META DO DIA BATIDA!</strong> Você superou os ${DAILY_GOAL.toLocaleString('pt-BR')} pontos! (${stats.stars || 0}/${maxStars} ⭐)`;
    } else {
      const faltaMeta = DAILY_GOAL - stats.score;
      goalEl.className = 'daily-goal-banner';
      goalEl.innerHTML = `🎯 Meta de hoje: <strong>${DAILY_GOAL.toLocaleString('pt-BR')} pts</strong> — faltam só <strong>${faltaMeta} pts</strong>! (${stats.stars || 0}/${maxStars} ⭐)`;
    }

    const coletaNum = ((Math.max(1, data.totalSessions) - 1) % 68) + 1;
    $('#res-coleta').textContent = `Você fez a coleta nº ${coletaNum} de 68 do Programa Localiza Recicla!`;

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
    const maxStars = (window.GAME_CONFIG && window.GAME_CONFIG.maxStars) || 12;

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
    // Anti-congelamento: pausa automática ao perder visibilidade ou foco
    document.addEventListener('visibilitychange', () => {
      if (document.hidden && window.GameEngine.isActiveGameplay()) {
        openPauseModal('visibility');
      }
    });
    window.addEventListener('blur', () => {
      if (window.GameEngine.isActiveGameplay()) {
        openPauseModal('visibility');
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
      window.SoundFX.click();
      const name = $('#input-name').value.trim();
      const area = $('#input-area').value.trim();
      if (name.length < 2 || !area) return;

      const consentGiven = Boolean($('#input-photo-consent') && $('#input-photo-consent').checked);
      const finalPhoto = draftPhotoUrl && consentGiven ? draftPhotoUrl : '';

      currentPlayer = {
        name,
        area,
        hero: currentPlayer ? currentPlayer.hero : selectedHeroId,
        photoUrl: finalPhoto,
        photoConsent: Boolean(finalPhoto && consentGiven),
      };
      selectedHeroId = getActiveHeroId();
      syncHeroCardSelection();
      window.GameBackend.savePlayer(currentPlayer);
      updatePlayerChips();
      $('#hero-screen-title').textContent = `${name.toUpperCase()}, ESCOLHA SEU AVATAR`;
      showScreen('screen-hero');
    });

    $('#btn-back-home-reg').addEventListener('click', () => {
      window.SoundFX.click();
      showScreen('screen-home');
    });

    $('#btn-confirm-hero').addEventListener('click', () => {
      window.SoundFX.click();
      currentPlayer.hero = selectedHeroId;
      window.GameBackend.savePlayer(currentPlayer);
      updatePlayerChips();
      showScreen('screen-howto');
    });

    $('#btn-start-game').addEventListener('click', () => {
      window.SoundFX.click();
      startNewRun();
    });

    // Mapa avança apenas quando o jogador toca no botão (sem avanço automático apressado!)
    $('#btn-map-go').addEventListener('click', () => {
      window.SoundFX.click();
      advanceFromMap();
    });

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
      window.GameEngine.stop();
      $('#overlay-confirm-exit').classList.remove('active');
      $('#overlay-pause').classList.remove('active');
      $('#overlay-phase-clear').classList.remove('active');
      $('#overlay-quiz').classList.remove('active');
      if ($('#overlay-truck-loading')) $('#overlay-truck-loading').classList.remove('active');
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

    // Botões grandes da Triagem na Esteira (Fase 3 central)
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

    // Transição curta "CARREGANDO O CAMINHÃO!" (Fase 2A -> Mapa desbloqueia 2B)
    if ($('#btn-truck-loading-go')) {
      $('#btn-truck-loading-go').addEventListener('click', () => {
        window.SoundFX.click();
        $('#overlay-truck-loading').classList.remove('active');
        proceedToNextMapStage();
      });
    }

    // Quiz -> vai para a tela manual de resultado da fase (Replay ou Avançar)!
    $('#btn-quiz-next').addEventListener('click', closeQuizToPhaseResult);

    // Botões manuais do fim de fase (sem avanço automático nem clique acidental fora!)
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
      $('#home-daily-goal').innerHTML = `🎯 Meta de hoje: <strong>${DAILY_GOAL.toLocaleString('pt-BR')} pontos</strong> — você consegue bater?`;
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

        if ($('#hud-fractions')) {
          $('#hud-fractions').textContent = `♻️ ${hud.recyclables || 0} · 🍌 ${hud.organics || 0}`;
        }
        const compEl = $('#hud-compost');
        const compTxt = $('#hud-compost-txt');
        if (compEl && compTxt) {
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

        const isBoss = hud.mode === 'boss' || hud.mode === 'boss_capture' || hud.mode === 'boss_timeout';
        const isSorting = hud.mode === 'sorting';
        const runnerControls = $('#runner-controls');
        const sortControls = $('#sort-controls');
        if (runnerControls) runnerControls.style.display = isSorting ? 'none' : 'flex';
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
              : hud.bossCriticalReady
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
            ? `CHEFÃO ATO ${hud.bossAct} · HP ${hpFmt}/${hud.bossSegments || 14} · ${hud.timeLeft}s`
            : `${hud.label} · ${hud.timeLeft}s`;
        $('#hud-bar-fill').style.width = `${Math.round(hud.progress * 100)}%`;
      },
      onRequestPause: openPauseModal,
      onPhaseFinished: handlePhaseFinished,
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
