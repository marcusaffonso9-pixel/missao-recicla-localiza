/**
 * Controlador de Telas — Missão Recicla: Localiza Urbanismo (Rodada 4)
 * 1) Chefão com 2 botões (PULAR + LANÇAR), zero quiz no meio, mensagem acolhedora no fim do tempo
 * 2) Barrinha de tempo verde->laranja + bônus explícito em TODOS os quizzes (só entre fases)
 * 3) O personagem é o colaborador (nome na partida, tela final, ranking e card)
 * 4) Foto opcional com recorte circular (<=256x256 JPEG) no cadastro, ranking e card
 * 5) Card Story 1080x1920 com Web Share API (imagem anexada) + Baixar imagem + texto limpo
 */
(() => {
  const $ = (sel) => document.querySelector(sel);
  const $$ = (sel) => Array.from(document.querySelectorAll(sel));

  const PUBLIC_URL = 'https://marcusaffonso9-pixel.github.io/missao-recicla-localiza/';
  const DAILY_GOAL = 800;

  let currentPlayer = null;
  let selectedHeroId = 'ze_coleta';
  let draftPhotoUrl = '';
  let sessionQuestionIds = [];
  let factIndex = Math.floor(Math.random() * window.GAME_CONFIG.impactFacts.length);
  let activeQuizContext = null;
  let pendingPhaseClearIndex = null;
  let adminUnlocked = false;
  let sessionsPlayedThisDevice = Number(localStorage.getItem('mr_runs_count') || '0');
  let quizTimerInterval = null;

  let lastSessionSummary = { score: 0, rank: 1 };
  let lastShareCard = null; // { dataUrl, blob }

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

  function getPlayerPortraitUrl(player) {
    if (player && (player.photoUrl || player.photo_url)) {
      return player.photoUrl || player.photo_url;
    }
    return window.Sprites.getHeroAvatar((player && player.hero) || getActiveHeroId());
  }

  // Recorte circular centralizado em 256x256 JPEG leve (Frente 4)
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

  function syncPhotoPreviewUI(url) {
    draftPhotoUrl = url || '';
    const img = $('#photo-preview-img');
    const ph = $('#photo-preview-placeholder');
    const rm = $('#btn-remove-photo');
    if (draftPhotoUrl) {
      img.src = draftPhotoUrl;
      img.style.display = 'block';
      ph.style.display = 'none';
      rm.style.display = 'inline-block';
    } else {
      img.style.display = 'none';
      img.src = '';
      ph.style.display = 'block';
      rm.style.display = 'none';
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
      const portrait = getPlayerPortraitUrl(currentPlayer);
      const isPhoto = Boolean(currentPlayer.photoUrl);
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
        syncPhotoPreviewUI(currentPlayer.photoUrl || '');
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
      syncPhotoPreviewUI('');
      showScreen('screen-register');
    }
  }

  function pickQuestionForStage(phaseIndex) {
    const bank = window.GAME_CONFIG.quizBank;
    let preferredId = null;

    if (sessionsPlayedThisDevice === 0) {
      preferredId = window.GAME_CONFIG.phases[phaseIndex].fixedQuestionId;
    }

    let q = preferredId ? bank.find((item) => item.id === preferredId && !sessionQuestionIds.includes(item.id)) : null;

    if (!q) {
      // Só perguntas de fase (exclui #16 que era do chefão ou inclui todas do banco variado)
      const pool = bank.filter((item) => !sessionQuestionIds.includes(item.id));
      q = pool[Math.floor(Math.random() * pool.length)] || bank[0];
    }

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

  // Frente 2: Barrinha de tempo visível (verde -> laranja) em TODOS os quizzes (só entre fases!)
  function openQuizModal({ phaseIndex }) {
    clearQuizTimer();
    activeQuizContext = { phaseIndex };
    const q = pickQuestionForStage(phaseIndex);
    const phaseCfg = window.GAME_CONFIG.phases[phaseIndex];

    $('#quiz-badge').textContent = `QUIZ · ${phaseCfg ? phaseCfg.name.toUpperCase() : `FASE ${phaseIndex + 1}`}`;
    $('#quiz-title').textContent = 'ATITUDE AMBIENTAL';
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
      if (pct <= 33) {
        timerBar.className = 'quiz-timer-bar urgent';
      } else if (pct <= 60) {
        timerBar.className = 'quiz-timer-bar warn';
      } else {
        timerBar.className = 'quiz-timer-bar';
      }
      if (leftMs <= 0) {
        finalizeAnswer(null, false, true);
      }
    }, 80);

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
    clearQuizTimer();
    $('#overlay-quiz').classList.remove('active');
    if (!activeQuizContext) return;
    window.GameEngine.continueAfterPhaseQuiz();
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
    $('#hud-player-name').textContent = currentPlayer ? currentPlayer.name : '';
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

  function buildShareText(name, score, rank) {
    return `Eu, ${name}, fiz ${score} pontos e estou em #${rank} no ranking do Missão Recicla: Localiza Urbanismo! Joga também: ${PUBLIC_URL}`;
  }

  async function handleSessionFinish(stats) {
    sessionsPlayedThisDevice += 1;
    localStorage.setItem('mr_runs_count', String(sessionsPlayedThisDevice));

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
      photoUrl: currentPlayer.photoUrl || '',
    });

    const data = await window.GameBackend.getRankings();
    const myKey = window.GameBackend.makePlayerKey(currentPlayer.name, currentPlayer.area);
    const myPosIdx = data.generalAll.findIndex(
      (p) => (p.player_key || window.GameBackend.makePlayerKey(p.player_name, p.area)) === myKey
    );
    const myRank = myPosIdx >= 0 ? myPosIdx + 1 : 1;
    const myBestScore = myPosIdx >= 0 ? data.generalAll[myPosIdx].score : stats.score;

    lastSessionSummary = { score: stats.score, rank: myRank };

    // Nome do colaborador em destaque na tela final (Frente 3)
    $('#res-title').textContent = stats.bossDefeated
      ? `MANDOU BEM, ${currentPlayer.name.toUpperCase()}!`
      : `MISSÃO CONCLUÍDA, ${currentPlayer.name.toUpperCase()}!`;

    const portrait = getPlayerPortraitUrl(currentPlayer);
    const imgStyle = currentPlayer.photoUrl ? 'object-fit:cover;' : 'object-fit:contain;background:#FFF;';
    $('#res-player-badge').innerHTML = `
      <img src="${portrait}" alt="${escapeHtml(currentPlayer.name)}" style="${imgStyle}" />
      <span>${escapeHtml(currentPlayer.name)} · ${escapeHtml(currentPlayer.area)} · #${myRank} no ranking</span>
    `;

    // Mensagem acolhedora se o tempo do Chefão acabou sem capturar (Frente 1)
    const bossMsg = $('#res-boss-msg');
    if (!stats.bossDefeated) {
      bossMsg.textContent = 'O Chefão escapou por pouco! Seus pontos contam no ranking.';
      bossMsg.style.display = 'block';
    } else {
      bossMsg.style.display = 'none';
    }

    $('#res-score').textContent = stats.score;
    $('#res-items').textContent = stats.itemsCollected;
    $('#res-quiz').textContent = `${stats.quizCorrect}/${stats.quizTotal}`;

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
    if (sameArea.length > 0) {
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

    // Gerar o Card Story 1080x1920 para compartilhamento (Frente 5)
    lastShareCard = null;
    $('#share-card-box').style.display = 'none';
    showScreen('screen-result');
    lockResultButtonsBriefly();

    try {
      lastShareCard = await window.ShareCard.generate({
        playerName: currentPlayer.name,
        area: currentPlayer.area,
        score: stats.score,
        rank: myRank,
        stars: stats.stars || 0,
        items: stats.itemsCollected,
        bossDefeated: stats.bossDefeated,
        photoUrl: currentPlayer.photoUrl || '',
        avatarUrl: window.Sprites.getHeroAvatar(heroId),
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

    $$('.tab-btn').forEach((b) => b.classList.toggle('active', b.dataset.tab === tab));

    const myKey = currentPlayer ? window.GameBackend.makePlayerKey(currentPlayer.name, currentPlayer.area) : null;

    const formatMeta = (p) => {
      const parts = [escapeHtml(p.area)];
      if (p.stars > 0) parts.push(`⭐ ${p.stars}/9`);
      if (p.quiz_total > 0) parts.push(`Quiz ${p.quiz_correct}/${p.quiz_total}`);
      if (p.total_time_sec > 0) parts.push(`⏱️ ${p.total_time_sec}s`);
      return parts.join(' · ');
    };

    const renderAvatarImg = (p) => {
      const photo = p.photo_url || (myKey && (p.player_key || window.GameBackend.makePlayerKey(p.player_name, p.area)) === myKey && currentPlayer?.photoUrl);
      if (photo) {
        return `<img class="rank-avatar" src="${photo}" alt="${escapeHtml(p.player_name)}" style="object-fit:cover;" />`;
      }
      return `<img class="rank-avatar" src="${window.Sprites.getHeroAvatar(p.hero)}" alt="${escapeHtml(p.player_name)}" style="object-fit:contain;background:#FFF;" />`;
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

    // Upload de foto opcional (Frente 4)
    $('#btn-pick-photo').addEventListener('click', () => {
      window.SoundFX.click();
      $('#input-photo').click();
    });

    $('#input-photo').addEventListener('change', async (e) => {
      const file = e.target.files && e.target.files[0];
      if (!file) return;
      try {
        const dataUrl = await processPhotoFile(file);
        syncPhotoPreviewUI(dataUrl);
      } catch (err) {
        alert('Não foi possível carregar essa imagem. Você pode tentar outra ou jogar sem foto.');
      }
      e.target.value = '';
    });

    $('#btn-remove-photo').addEventListener('click', () => {
      window.SoundFX.click();
      syncPhotoPreviewUI('');
    });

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
        photoUrl: draftPhotoUrl || '',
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
      clearQuizTimer();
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
        openQuizModal({ phaseIndex: idx });
      }
    });

    $('#btn-quiz-next').addEventListener('click', closeQuizAndContinue);

    $('#btn-play-again').addEventListener('click', () => {
      window.SoundFX.click();
      startNewRun();
    });

    // Frente 5: Compartilhar Card PNG via Web Share API (com fallback limpo para WhatsApp)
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
      // Fallback WhatsApp com texto limpo (nome + posição + pontuação + link, sem emoji quebrado)
      window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, '_blank', 'noopener');
    });

    // Baixar imagem PNG do Card (Frente 5)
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
        ['Posição', 'Nome', 'Área', 'Avatar', 'Melhor Pontuação', 'Estrelas', 'Itens Coletados', 'Chefão Capturado', 'Tempo (s)', 'Data'],
        data.generalAll.map((p, i) => [
          i + 1,
          p.player_name,
          p.area,
          window.GAME_CONFIG.heroes[p.hero]?.role || p.hero,
          p.score,
          p.stars || 0,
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
        ['Nome', 'Área', 'Avatar', 'Pontuação', 'Estrelas', 'Itens', 'Quiz Acertos', 'Quiz Total', 'Chefão Capturado', 'Tempo (s)', 'Data'],
        data.sessions.map((s) => [
          s.player_name,
          s.area,
          window.GAME_CONFIG.heroes[s.hero]?.role || s.hero,
          s.score,
          s.stars || 0,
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

        // Controles: nas fases = ABAIXAR + PULAR; no Chefão = APENAS LANÇAR + PULAR (2 botões!)
        const isBoss = hud.mode === 'boss' || hud.mode === 'boss_capture';
        $('#btn-touch-duck').style.display = isBoss ? 'none' : 'flex';
        const btnThrow = $('#btn-throw-bin');
        if (isBoss) {
          btnThrow.style.display = 'flex';
          const ready = Boolean(hud.bossHeldItem);
          btnThrow.classList.toggle('ready', ready);
          $('#throw-charge-txt').textContent = ready
            ? 'PRONTO! JOGUE DE VOLTA!'
            : 'CAPTURE UM RECICLÁVEL';
        } else {
          btnThrow.style.display = 'none';
          btnThrow.classList.remove('ready');
        }

        $('#hud-phase').textContent =
          isBoss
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
