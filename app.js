/**
 * Controlador de Telas — Missão Recicla: Localiza Urbanismo (Rodada 2)
 * - Quiz com rótulo fiel à fase atual + feedback educativo ao errar (sem "Isso!")
 * - Fórmula exata "faltam X pts" (geral e 1º da área) + meta diária 800 pts
 * - Placar por área com barra visual + campeão da área destacado
 * - Tutorial jogável de 10s na primeira partida + botão Copiar Link + som na Home
 */
(() => {
  const $ = (sel) => document.querySelector(sel);
  const $$ = (sel) => Array.from(document.querySelectorAll(sel));

  const PUBLIC_URL = 'https://marcusaffonso9-pixel.github.io/missao-recicla-localiza/';
  const DAILY_GOAL = 800;

  let currentPlayer = null;
  let selectedHeroId = 'ze_coleta';
  let sessionQuestionIds = [];
  let factIndex = Math.floor(Math.random() * window.GAME_CONFIG.impactFacts.length);
  let activeQuizContext = null;
  let pendingPhaseClearIndex = null;
  let adminUnlocked = false;
  let sessionsPlayedThisDevice = Number(localStorage.getItem('mr_runs_count') || '0');
  let bossQuizInterval = null;
  let lastSessionScore = 0;

  let secretTapCount = 0;
  let secretTapResetTimer = null;

  function showScreen(id) {
    $$('.screen').forEach((s) => s.classList.remove('active'));
    const el = $(`#${id}`);
    if (el) el.classList.add('active');
    window.scrollTo({ top: 0, behavior: 'smooth' });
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
    const zeUrl = window.Sprites.getHeroAvatar('ze_coleta');
    const mariaUrl = window.Sprites.getHeroAvatar('maria_latinha');

    $('#showcase-ze').src = zeUrl;
    $('#showcase-maria').src = mariaUrl;
    $('#card-img-ze').src = zeUrl;
    $('#card-img-maria').src = mariaUrl;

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
      const heroId = getActiveHeroId();
      const hero = window.GAME_CONFIG.heroes[heroId] || window.GAME_CONFIG.heroes.ze_coleta;
      wrap.innerHTML = `
        <div class="player-chip">
          <img src="${window.Sprites.getHeroAvatar(hero.id)}" alt="${hero.name}" style="object-fit:contain;background:#FFF;" />
          <span>${escapeHtml(currentPlayer.name)} · ${escapeHtml(currentPlayer.area)} (${hero.name})</span>
        </div>
        <div><button class="small-link" id="btn-switch-player">Trocar jogador / personagem</button></div>
      `;
      $('#btn-switch-player').addEventListener('click', () => {
        window.SoundFX.click();
        $('#input-name').value = currentPlayer.name;
        $('#input-area').value = currentPlayer.area;
        syncHeroCardSelection();
        showScreen('screen-register');
      });

      if (howtoChip) {
        howtoChip.innerHTML = `
          <div class="player-chip" style="margin-bottom:8px;">
            <img src="${window.Sprites.getHeroAvatar(hero.id)}" alt="${hero.name}" style="object-fit:contain;background:#FFF;" />
            <span>Jogando com <strong>${hero.name}</strong></span>
            <button class="small-link" id="btn-howto-change-hero" style="margin-left:4px;">Trocar</button>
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
      showScreen('screen-register');
    }
  }

  function pickQuestionForStage(isBoss, phaseIndex) {
    const bank = window.GAME_CONFIG.quizBank;
    let preferredId = null;

    if (sessionsPlayedThisDevice === 0) {
      preferredId = isBoss ? window.GAME_CONFIG.boss.fixedQuestionId : window.GAME_CONFIG.phases[phaseIndex].fixedQuestionId;
    }

    let q = preferredId ? bank.find((item) => item.id === preferredId && !sessionQuestionIds.includes(item.id)) : null;

    if (!q) {
      const pool = bank.filter((item) => !sessionQuestionIds.includes(item.id));
      q = pool[Math.floor(Math.random() * pool.length)] || bank[0];
    }

    sessionQuestionIds.push(q.id);
    return q;
  }

  function clearBossQuizTimer() {
    if (bossQuizInterval) {
      clearInterval(bossQuizInterval);
      bossQuizInterval = null;
    }
    $('#quiz-timer-badge').style.display = 'none';
    $('#quiz-timer-bar-wrap').style.display = 'none';
  }

  // Item 4: rótulo sempre fiel à fase atual + feedback educativo sem "Isso!" quando erra
  function cleanExplanationForWrong(rawFeedback) {
    return String(rawFeedback || '')
      .replace(/^(Isso!|Quinzenal!|Sim!)\s*/i, '')
      .trim();
  }

  function openQuizModal({ isBoss, phaseIndex }) {
    clearBossQuizTimer();
    activeQuizContext = { isBoss, phaseIndex };
    const q = pickQuestionForStage(isBoss, phaseIndex);
    const phaseCfg = !isBoss ? window.GAME_CONFIG.phases[phaseIndex] : null;

    $('#quiz-badge').textContent = isBoss
      ? '⚡ PERGUNTA-RELÂMPAGO DO CHEFÃO'
      : `QUIZ · ${phaseCfg ? phaseCfg.name.toUpperCase() : `FASE ${phaseIndex + 1}`}`;
    $('#quiz-title').textContent = isBoss ? 'GOLPE ESPECIAL!' : 'ATITUDE AMBIENTAL';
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
    const quizOpenedAt = performance.now();

    const finalizeAnswer = (chosenBtn, isCorrect, timedOut = false) => {
      if (answered) return;
      answered = true;
      clearBossQuizTimer();
      $$('.quiz-opt').forEach((b) => (b.disabled = true));

      const correctIdx = indexed.findIndex((o) => o.isCorrect);
      const correctText = correctIdx >= 0 ? indexed[correctIdx].text : '';
      const elapsedSec = (performance.now() - quizOpenedAt) / 1000;
      const maxSpeedWindow = isBoss ? 12 : 10;
      const maxSpeedBonus = isBoss ? 40 : 30;
      const speedBonus = isCorrect
        ? Math.max(0, Math.round(((maxSpeedWindow - Math.min(maxSpeedWindow, elapsedSec)) / maxSpeedWindow) * maxSpeedBonus))
        : 0;

      if (isCorrect && chosenBtn) {
        chosenBtn.classList.add('correct');
        window.SoundFX.quizCorrect();
        const totalPts = (isBoss ? 100 : 50) + speedBonus;
        const speedTxt = speedBonus > 0 ? ` (+${speedBonus} rapidez!)` : '';
        const bonusTxt = isBoss ? `+${totalPts} pts${speedTxt} · Lixeira 100%!` : `+${totalPts} pts${speedTxt}`;
        fb.textContent = `✅ Mandou bem! (${bonusTxt}) ${q.feedback}`;
      } else {
        if (chosenBtn) chosenBtn.classList.add('wrong');
        if (correctIdx >= 0) optsWrap.children[correctIdx].classList.add('correct');
        window.SoundFX.quizWrong();
        const expl = cleanExplanationForWrong(q.feedback);
        fb.textContent = timedOut
          ? `⏱️ Tempo esgotado! A resposta certa é "${correctText}". ${expl}`
          : `💡 Quase lá! A resposta certa é "${correctText}". ${expl}`;
      }
      fb.classList.add('show');
      $('#btn-quiz-next').style.display = 'inline-flex';

      window.GameEngine.applyQuizResult(isCorrect, isBoss, speedBonus);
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

    if (isBoss) {
      const totalMs = 12000;
      const startMs = performance.now();
      const badge = $('#quiz-timer-badge');
      const barWrap = $('#quiz-timer-bar-wrap');
      const bar = $('#quiz-timer-bar');
      badge.style.display = 'inline-block';
      barWrap.style.display = 'block';
      badge.textContent = '⚡ 12s';
      bar.style.width = '100%';

      bossQuizInterval = setInterval(() => {
        const left = Math.max(0, totalMs - (performance.now() - startMs));
        badge.textContent = `⚡ ${Math.ceil(left / 1000)}s`;
        bar.style.width = `${(left / totalMs) * 100}%`;
        if (left <= 0) {
          finalizeAnswer(null, false, true);
        }
      }, 100);
    }

    $('#overlay-quiz').classList.add('active');
  }

  function openPhaseClearModal({ phaseIndex, phaseName, phaseItems, phaseScore, totalScore, heroId }) {
    pendingPhaseClearIndex = phaseIndex;
    $('#pc-hero-img').src = window.Sprites.getHeroAvatar(heroId);
    $('#pc-phase-name').textContent = `${phaseName.toUpperCase()} SUPERADA!`;

    const meta = [
      { key: 'papel', icon: '📦', label: 'Papel' },
      { key: 'pet', icon: '🧴', label: 'PET' },
      { key: 'plastico', icon: '♻️', label: 'Plástico' },
      { key: 'vidro', icon: '🍾', label: 'Vidro' },
      { key: 'latinha', icon: '🥫', label: 'Latinha' },
    ];

    let sumItems = 0;
    $('#pc-items-grid').innerHTML = meta
      .map((m) => {
        const qt = phaseItems[m.key] || 0;
        sumItems += qt;
        return `
          <div class="pc-item-box">
            <span class="ic">${m.icon}</span>
            <span class="nm">${m.label}</span>
            <span class="qt">${qt}</span>
          </div>
        `;
      })
      .join('');

    $('#pc-total-items').textContent = sumItems;
    $('#pc-phase-pts').textContent = `+${phaseScore}`;
    $('#pc-total-pts').textContent = totalScore;

    $('#overlay-phase-clear').classList.add('active');
  }

  function closeQuizAndContinue() {
    window.SoundFX.click();
    clearBossQuizTimer();
    $('#overlay-quiz').classList.remove('active');
    if (!activeQuizContext) return;
    if (activeQuizContext.isBoss) {
      window.GameEngine.resume();
    } else {
      window.GameEngine.continueAfterPhaseQuiz();
    }
    activeQuizContext = null;
  }

  function startNewRun() {
    sessionQuestionIds = [];
    window.SoundFX.unlock();
    const heroId = getActiveHeroId();
    if (currentPlayer && currentPlayer.hero !== heroId) {
      currentPlayer.hero = heroId;
      window.GameBackend.savePlayer(currentPlayer);
    }
    const runTutorial = !localStorage.getItem('mr_tut_done');
    showScreen('screen-game');
    window.GameEngine.startSession(heroId, { runTutorial });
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
    }, 1200);
  }

  async function handleSessionFinish(stats) {
    sessionsPlayedThisDevice += 1;
    localStorage.setItem('mr_runs_count', String(sessionsPlayedThisDevice));
    lastSessionScore = stats.score;

    const heroId = getActiveHeroId();
    await window.GameBackend.recordSession({
      playerName: currentPlayer.name,
      area: currentPlayer.area,
      hero: heroId,
      score: stats.score,
      itemsCollected: stats.itemsCollected,
      bossDefeated: stats.bossDefeated,
      quizCorrect: stats.quizCorrect,
      quizTotal: stats.quizTotal,
      stars: stats.stars || 0,
      heartsRemaining: stats.heartsRemaining || 0,
      totalTimeSec: stats.totalTimeSec || 0,
    });

    const data = await window.GameBackend.getRankings();
    const myKey = window.GameBackend.makePlayerKey(currentPlayer.name, currentPlayer.area);
    const myPosIdx = data.generalAll.findIndex(
      (p) => (p.player_key || window.GameBackend.makePlayerKey(p.player_name, p.area)) === myKey
    );
    const myRank = myPosIdx >= 0 ? myPosIdx + 1 : 1;
    const myBestScore = myPosIdx >= 0 ? data.generalAll[myPosIdx].score : stats.score;

    $('#res-title').textContent = stats.bossDefeated
      ? 'SUPER CHEFÃO CAPTURADO!'
      : 'MISSÃO CONCLUÍDA!';
    $('#res-score').textContent = stats.score;
    $('#res-items').textContent = stats.itemsCollected;
    $('#res-quiz').textContent = `${stats.quizCorrect}/${stats.quizTotal}`;

    // Meta diária de 800 pts (Item 9)
    const goalEl = $('#res-daily-goal');
    if (stats.score >= DAILY_GOAL) {
      goalEl.className = 'daily-goal-banner achieved';
      goalEl.innerHTML = `🏅 <strong>META DO DIA BATIDA!</strong> Você superou os ${DAILY_GOAL} pontos! (${stats.stars || 0}/9 ⭐)`;
    } else {
      const faltaMeta = DAILY_GOAL - stats.score;
      goalEl.className = 'daily-goal-banner';
      goalEl.innerHTML = `🎯 Meta de hoje: <strong>${DAILY_GOAL} pts</strong> — faltam só <strong>${faltaMeta} pts</strong>! (${stats.stars || 0}/9 ⭐)`;
    }

    const coletaNum = ((data.totalSessions - 1) % 65) + 1;
    $('#res-coleta').textContent = `Você fez a coleta nº ${coletaNum} de 65 do Programa Localiza Recicla!`;

    const fact = window.GAME_CONFIG.impactFacts[factIndex % window.GAME_CONFIG.impactFacts.length];
    factIndex += 1;
    $('#res-fact-title').textContent = fact.highlight;
    $('#res-fact-text').textContent = fact.text;

    const nudge = $('#res-nudge');
    if (myPosIdx > 0) {
      const above = data.generalAll[myPosIdx - 1];
      const diff = Math.max(1, above.score - myBestScore + 1);
      nudge.textContent = `Você está em ${myRank}º no geral (melhor: ${myBestScore} pts) — faltam ${diff} pts para passar ${above.player_name} (${myRank - 1}º)!`;
      nudge.style.display = 'block';
    } else if (myRank === 1) {
      nudge.textContent = `🏆 Você está em 1º lugar no ranking geral com ${myBestScore} pts!`;
      nudge.style.display = 'block';
    } else {
      nudge.style.display = 'none';
    }

    const areaNudge = $('#res-area-nudge');
    const sameArea = data.generalAll.filter(
      (p) => p.area.trim().toLowerCase() === currentPlayer.area.trim().toLowerCase()
    );
    if (sameArea.length > 0) {
      const leader = sameArea[0];
      const leaderKey = leader.player_key || window.GameBackend.makePlayerKey(leader.player_name, leader.area);
      if (leaderKey === myKey) {
        areaNudge.textContent = `👑 Você é o 1º lugar da área ${currentPlayer.area}!`;
      } else {
        const diffArea = Math.max(1, leader.score - myBestScore + 1);
        areaNudge.textContent = `🔥 Faltam ${diffArea} pts para alcançar o 1º lugar da área ${currentPlayer.area} (${leader.player_name})!`;
      }
      areaNudge.style.display = 'block';
    } else {
      areaNudge.style.display = 'none';
    }

    showScreen('screen-result');
    lockResultButtonsBriefly();
  }

  async function renderRankings(tab = 'general') {
    const data = await window.GameBackend.getRankings();
    const list = $('#rank-list');
    const ruleNote = $('#rank-rule-note');
    const pinned = $('#rank-my-pinned');
    pinned.innerHTML = '';

    $$('.tab-btn').forEach((b) => b.classList.toggle('active', b.dataset.tab === tab));

    const myKey = currentPlayer ? window.GameBackend.makePlayerKey(currentPlayer.name, currentPlayer.area) : null;

    const formatMeta = (p) => {
      const parts = [escapeHtml(p.area)];
      if (p.stars > 0) parts.push(`⭐ ${p.stars}/9`);
      if (p.quiz_total > 0) parts.push(`Quiz ${p.quiz_correct}/${p.quiz_total}`);
      if (p.total_time_sec > 0) parts.push(`⏱️ ${p.total_time_sec}s`);
      return parts.join(' · ');
    };

    if (tab === 'general') {
      ruleNote.style.display = 'block';
      ruleNote.textContent =
        'Vale a maior pontuação por pessoa (nome + área). Desempate: Pontos → Corações/Estrelas → Acertos no Quiz → Menor tempo total.';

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
              <img class="rank-avatar" src="${window.Sprites.getHeroAvatar(p.hero)}" alt="${p.hero}" style="object-fit:contain;background:#FFF;" />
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
              <img class="rank-avatar" src="${window.Sprites.getHeroAvatar(me.hero)}" alt="${me.hero}" style="object-fit:contain;background:#FFF;" />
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
      // Item 15: Placar por área com regra escrita, campeão destacado e barra visual comparativa!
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
      ? '🟢 Conectado ao Supabase (Ranking Online Compartilhado)'
      : '🟡 Modo Local (preencha supabase.url e supabase.anonKey em config.js)';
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

  function openPauseModal() {
    if (window.GameEngine.isPaused()) return;
    window.SoundFX.click();
    window.GameEngine.pause();
    $('#overlay-pause').classList.add('active');
  }

  function openConfirmExitModal() {
    window.SoundFX.click();
    window.GameEngine.pause();
    $('#overlay-pause').classList.remove('active');
    $('#overlay-confirm-exit').classList.add('active');
  }

  function bindEvents() {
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

    $('#form-register').addEventListener('submit', (e) => {
      e.preventDefault();
      window.SoundFX.click();
      const name = $('#input-name').value.trim();
      const area = $('#input-area').value.trim();
      if (name.length < 2 || !area) return;

      currentPlayer = {
        name,
        area,
        hero: currentPlayer ? currentPlayer.hero : selectedHeroId,
      };
      selectedHeroId = getActiveHeroId();
      syncHeroCardSelection();
      window.GameBackend.savePlayer(currentPlayer);
      updatePlayerChips();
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

    $('#btn-skip-tut').addEventListener('click', () => {
      window.SoundFX.click();
      window.GameEngine.skipTutorial();
    });

    $('#btn-pause').addEventListener('click', openPauseModal);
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
      clearBossQuizTimer();
      window.GameEngine.stop();
      $('#overlay-confirm-exit').classList.remove('active');
      $('#overlay-pause').classList.remove('active');
      $('#overlay-phase-clear').classList.remove('active');
      $('#overlay-quiz').classList.remove('active');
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

    $('#btn-pc-to-quiz').addEventListener('click', () => {
      window.SoundFX.click();
      $('#overlay-phase-clear').classList.remove('active');
      if (pendingPhaseClearIndex !== null) {
        const idx = pendingPhaseClearIndex;
        pendingPhaseClearIndex = null;
        openQuizModal({ isBoss: false, phaseIndex: idx });
      }
    });

    $('#btn-quiz-next').addEventListener('click', closeQuizAndContinue);

    $('#btn-play-again').addEventListener('click', () => {
      window.SoundFX.click();
      startNewRun();
    });

    $('#btn-share-whatsapp').addEventListener('click', () => {
      window.SoundFX.click();
      const heroName = window.GAME_CONFIG.heroes[getActiveHeroId()]?.name || 'Zé Coleta';
      const msg = `♻️ Fiz ${lastSessionScore} pontos no jogo *Missão Recicla: Localiza Urbanismo* jogando com ${heroName}! Tente bater meu recorde: ${PUBLIC_URL}`;
      window.open(`https://wa.me/?text=${encodeURIComponent(msg)}`, '_blank', 'noopener');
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

    $('#form-admin-login').addEventListener('submit', async (e) => {
      e.preventDefault();
      const pass = $('#input-admin-pass').value.trim();
      if (pass === window.GAME_CONFIG.adminPasscode) {
        adminUnlocked = true;
        $('#admin-login-box').style.display = 'none';
        $('#admin-dashboard').style.display = 'block';
        $('#admin-pass-error').textContent = '';
        await loadAdminDashboard();
      } else {
        $('#admin-pass-error').textContent = 'Senha incorreta.';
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
        ['Posição', 'Nome', 'Área', 'Personagem', 'Melhor Pontuação', 'Itens Coletados', 'Chefão Vencido', 'Data'],
        data.generalAll.map((p, i) => [
          i + 1,
          p.player_name,
          p.area,
          window.GAME_CONFIG.heroes[p.hero]?.name || p.hero,
          p.score,
          p.items_collected,
          p.boss_defeated ? 'Sim' : 'Não',
          p.created_at,
        ])
      );
    });

    $('#btn-export-sessions').addEventListener('click', async () => {
      const data = await window.GameBackend.getRankings();
      window.GameBackend.downloadCSV(
        'missao-recicla-participantes-partidas.csv',
        ['Nome', 'Área', 'Personagem', 'Pontuação', 'Itens', 'Quiz Acertos', 'Quiz Total', 'Chefão Vencido', 'Data'],
        data.sessions.map((s) => [
          s.player_name,
          s.area,
          window.GAME_CONFIG.heroes[s.hero]?.name || s.hero,
          s.score,
          s.items_collected,
          s.quiz_correct,
          s.quiz_total,
          s.boss_defeated ? 'Sim' : 'Não',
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
        'Tem certeza que deseja ZERAR todo o ranking, partidas e estatísticas do quiz? Essa ação não pode ser desfeita.'
      );
      if (!ok) return;
      try {
        await window.GameBackend.resetRanking(window.GAME_CONFIG.adminPasscode);
        alert('Ranking e estatísticas zerados com sucesso!');
        await loadAdminDashboard();
      } catch (err) {
        alert(`Erro ao zerar: ${err.message}`);
      }
    });
  }

  function init() {
    populateAreas();
    renderHeroCards();
    currentPlayer = window.GameBackend.getSavedPlayer();
    if (currentPlayer && currentPlayer.hero) {
      selectedHeroId = currentPlayer.hero;
    }
    syncHeroCardSelection();
    updatePlayerChips();
    syncMuteIcons();

    window.GameEngine.init($('#game-canvas'), {
      onHudUpdate(hud) {
        $('#hud-hearts').textContent = '❤️'.repeat(Math.max(0, hud.lives)) + '🤍'.repeat(Math.max(0, 3 - hud.lives));
        $('#hud-score').textContent = `${hud.score} PTS`;

        const buffs = [];
        if (hud.comboMult >= 4) buffs.push('💥4X');
        else if (hud.comboMult === 3) buffs.push('⚡3X');
        else if (hud.comboMult === 2) buffs.push('🔥2X');
        if (hud.magnetSec > 0) buffs.push(`🧲${hud.magnetSec}s`);
        if (hud.shield) buffs.push('🛡️');
        $('#hud-buffs').textContent = buffs.join(' ');

        $('#btn-skip-tut').style.display = hud.mode === 'tutorial' ? 'inline-block' : 'none';

        // Botão grande LANÇAR LIXEIRA visível no Chefão com carga em tempo real!
        const btnThrow = $('#btn-throw-bin');
        if (hud.mode === 'boss') {
          btnThrow.style.display = 'flex';
          const ready = hud.bossCharge >= 34;
          btnThrow.classList.toggle('ready', ready);
          $('#throw-charge-txt').textContent =
            hud.bossCharge >= 100
              ? 'CARGA 100% — PRONTO!'
              : ready
              ? `CARGA ${hud.bossCharge}% — TOQUE PARA LANÇAR!`
              : `CARGA ${hud.bossCharge}% (COLETE RECICLÁVEIS)`;
        } else {
          btnThrow.style.display = 'none';
          btnThrow.classList.remove('ready');
        }

        $('#hud-phase').textContent =
          hud.mode === 'boss' || hud.mode === 'boss_capture'
            ? `CHEFÃO HP ${hud.bossHp}% · ${hud.timeLeft}s`
            : `${hud.label} · ${hud.timeLeft}s`;
        $('#hud-bar-fill').style.width = `${Math.round(hud.progress * 100)}%`;
      },
      onRequestPause: openPauseModal,
      onPhaseClear: openPhaseClearModal,
      onTriggerQuiz: openQuizModal,
      onSessionFinish: handleSessionFinish,
    });

    bindEvents();

    if (window.location.hash === '#admin') {
      showScreen('screen-admin');
    }
  }

  document.addEventListener('DOMContentLoaded', init);
})();
