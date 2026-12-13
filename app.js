/**
 * Controlador de Telas, Quiz, Ranking e Painel Admin
 * Missão Recicla: Localiza Urbanismo
 */
(() => {
  const $ = (sel) => document.querySelector(sel);
  const $$ = (sel) => Array.from(document.querySelectorAll(sel));

  let currentPlayer = null;
  let selectedHeroId = 'ze_coleta';
  let sessionQuestionIds = [];
  let factIndex = Math.floor(Math.random() * window.GAME_CONFIG.impactFacts.length);
  let activeQuizContext = null;
  let adminUnlocked = false;
  let sessionsPlayedThisDevice = Number(localStorage.getItem('mr_runs_count') || '0');

  function showScreen(id) {
    $$('.screen').forEach((s) => s.classList.remove('active'));
    const el = $(`#${id}`);
    if (el) el.classList.add('active');
    window.scrollTo({ top: 0, behavior: 'smooth' });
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

  function renderHeroCards() {
    const zeUrl = window.Sprites.getHeroAvatar('ze_coleta');
    const mariaUrl = window.Sprites.getHeroAvatar('maria_latinha');

    $('#showcase-ze').src = zeUrl;
    $('#showcase-maria').src = mariaUrl;
    $('#card-img-ze').src = zeUrl;
    $('#card-img-maria').src = mariaUrl;

    $$('.hero-card').forEach((card) => {
      card.addEventListener('click', () => {
        selectedHeroId = card.dataset.hero;
        $$('.hero-card').forEach((c) => c.classList.toggle('selected', c.dataset.hero === selectedHeroId));
      });
    });
  }

  function updateHomePlayerChip() {
    const wrap = $('#home-player-wrap');
    if (currentPlayer) {
      const hero = window.GAME_CONFIG.heroes[currentPlayer.hero] || window.GAME_CONFIG.heroes.ze_coleta;
      wrap.innerHTML = `
        <div class="player-chip">
          <img src="${window.Sprites.getHeroAvatar(hero.id)}" alt="${hero.name}" />
          <span>${escapeHtml(currentPlayer.name)} · ${escapeHtml(currentPlayer.area)}</span>
        </div>
        <div><button class="small-link" id="btn-switch-player">Trocar jogador / personagem</button></div>
      `;
      $('#btn-switch-player').addEventListener('click', () => {
        $('#input-name').value = currentPlayer.name;
        $('#input-area').value = currentPlayer.area;
        showScreen('screen-register');
      });
    } else {
      wrap.innerHTML = '';
    }
  }

  function escapeHtml(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  // Sorteio de 4 perguntas sem repetir na sessão:
  // Na 1ª partida usa as 3 perguntas-tema das fases + relâmpago (1, 2, 3, 16);
  // Nas partidas seguintes sorteia do banco de 16 perguntas sem repetir.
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

  function openQuizModal({ isBoss, phaseIndex }) {
    activeQuizContext = { isBoss, phaseIndex };
    const q = pickQuestionForStage(isBoss, phaseIndex);

    $('#quiz-badge').textContent = isBoss ? '⚡ PERGUNTA-RELÂMPAGO DO CHEFÃO' : `QUIZ · ${q.tema}`;
    $('#quiz-title').textContent = isBoss ? 'GOLPE ESPECIAL!' : 'ATITUDE AMBIENTAL';
    $('#quiz-question').textContent = q.pergunta;

    const fb = $('#quiz-feedback');
    fb.classList.remove('show');
    fb.textContent = '';
    $('#btn-quiz-next').style.display = 'none';

    // Embaralhar alternativas a cada partida (conforme banco-perguntas-quiz-localiza.md)
    const indexed = q.alternativas.map((text, idx) => ({ text, isCorrect: idx === q.correta }));
    for (let i = indexed.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [indexed[i], indexed[j]] = [indexed[j], indexed[i]];
    }

    const letters = ['A', 'B', 'C'];
    const optsWrap = $('#quiz-options');
    optsWrap.innerHTML = '';

    indexed.forEach((opt, i) => {
      const btn = document.createElement('button');
      btn.className = 'quiz-opt';
      btn.textContent = `${letters[i]}) ${opt.text}`;
      btn.addEventListener('click', () => {
        $$('.quiz-opt').forEach((b) => (b.disabled = true));
        if (opt.isCorrect) {
          btn.classList.add('correct');
          window.SoundFX.quizCorrect();
          fb.textContent = `✅ ${q.feedback}`;
        } else {
          btn.classList.add('wrong');
          // Destacar a correta
          const correctIdx = indexed.findIndex((o) => o.isCorrect);
          if (correctIdx >= 0) optsWrap.children[correctIdx].classList.add('correct');
          window.SoundFX.quizWrong();
          fb.textContent = `💡 ${q.feedback}`;
        }
        fb.classList.add('show');
        $('#btn-quiz-next').style.display = 'inline-flex';

        window.GameEngine.applyQuizResult(opt.isCorrect, isBoss);
        window.GameBackend.recordQuizAnswer({
          questionId: q.id,
          correct: opt.isCorrect,
          playerName: currentPlayer.name,
          area: currentPlayer.area,
        });
      });
      optsWrap.appendChild(btn);
    });

    $('#overlay-quiz').classList.add('active');
  }

  let pendingPhaseClearIndex = null;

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
    showScreen('screen-game');
    window.GameEngine.startSession(currentPlayer.hero);
  }

  async function handleSessionFinish(stats) {
    sessionsPlayedThisDevice += 1;
    localStorage.setItem('mr_runs_count', String(sessionsPlayedThisDevice));

    await window.GameBackend.recordSession({
      playerName: currentPlayer.name,
      area: currentPlayer.area,
      hero: currentPlayer.hero,
      score: stats.score,
      itemsCollected: stats.itemsCollected,
      bossDefeated: stats.bossDefeated,
      quizCorrect: stats.quizCorrect,
      quizTotal: stats.quizTotal,
    });

    const data = await window.GameBackend.getRankings();
    const myKey = window.GameBackend.makePlayerKey(currentPlayer.name, currentPlayer.area);
    const myPosIdx = data.generalAll.findIndex((p) => (p.player_key || window.GameBackend.makePlayerKey(p.player_name, p.area)) === myKey);
    const myRank = myPosIdx >= 0 ? myPosIdx + 1 : 1;

    $('#res-title').textContent = stats.bossDefeated
      ? 'SUPER CHEFÃO DERROTADO!'
      : 'MISSÃO CONCLUÍDA!';
    $('#res-score').textContent = stats.score;
    $('#res-items').textContent = stats.itemsCollected;
    $('#res-quiz').textContent = `${stats.quizCorrect}/${stats.quizTotal}`;

    const coletaNum = ((data.totalSessions - 1) % 65) + 1;
    $('#res-coleta').textContent = `Você fez a coleta nº ${coletaNum} de 65 do Programa Localiza Recicla!`;

    const fact = window.GAME_CONFIG.impactFacts[factIndex % window.GAME_CONFIG.impactFacts.length];
    factIndex += 1;
    $('#res-fact-title').textContent = fact.highlight;
    $('#res-fact-text').textContent = fact.text;

    const nudge = $('#res-nudge');
    if (myPosIdx > 0) {
      const above = data.generalAll[myPosIdx - 1];
      const diff = Math.max(1, above.score - data.generalAll[myPosIdx].score + 10);
      nudge.textContent = `Você está em ${myRank}º no ranking geral — faltam ${diff} pontos para passar o ${myRank - 1}º lugar!`;
      nudge.style.display = 'block';
    } else if (myRank === 1) {
      nudge.textContent = '🏆 Você está em 1º lugar no ranking geral! Jogue de novo para aumentar sua vantagem.';
      nudge.style.display = 'block';
    } else {
      nudge.style.display = 'none';
    }

    showScreen('screen-result');
  }

  async function renderRankings(tab = 'general') {
    const data = await window.GameBackend.getRankings();
    const list = $('#rank-list');
    const badge = $('#rank-mode-badge');

    badge.textContent = data.mode === 'online' ? '🟢 Ranking Online' : '🟡 Modo Teste Local (configure Supabase para ranking online)';
    badge.className = `mode-badge ${data.mode === 'online' ? 'online' : ''}`;

    $$('.tab-btn').forEach((b) => b.classList.toggle('active', b.dataset.tab === tab));

    const myKey = currentPlayer ? window.GameBackend.makePlayerKey(currentPlayer.name, currentPlayer.area) : null;

    if (tab === 'general') {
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
              <img class="rank-avatar" src="${window.Sprites.getHeroAvatar(p.hero)}" alt="${p.hero}" />
              <div class="rank-info">
                <div class="rank-name">${escapeHtml(p.player_name)}${isMe ? ' (você)' : ''}</div>
                <div class="rank-area">${escapeHtml(p.area)}</div>
              </div>
              <div class="rank-score">${p.score}</div>
            </div>
          `;
        })
        .join('');
    } else {
      if (data.areaRanking.length === 0) {
        list.innerHTML = '<p style="text-align:center;color:#546651;font-weight:700;">Nenhuma área pontuou ainda.</p>';
        return;
      }
      list.innerHTML = data.areaRanking
        .map((a, idx) => {
          const medal = idx === 0 ? '🏆' : `${idx + 1}º`;
          return `
            <div class="rank-row ${idx === 0 ? 'top-1' : ''}">
              <div class="rank-pos">${medal}</div>
              <div class="rank-info">
                <div class="rank-name">${escapeHtml(a.area)}</div>
                <div class="rank-area">${a.players} participante(s) · Melhor: ${a.bestScore} pts (${escapeHtml(a.topPlayer)})</div>
              </div>
              <div class="rank-score">${a.avgScore} <span style="font-size:0.65rem;font-family:sans-serif;color:#273E24;">média</span></div>
            </div>
          `;
        })
        .join('');
    }
  }

  // Painel Admin
  async function loadAdminDashboard() {
    const data = await window.GameBackend.getRankings();
    const quizStats = await window.GameBackend.getQuizStats();

    $('#adm-mode').textContent = data.mode === 'online' ? '🟢 Conectado ao Supabase' : '🟡 Modo Local (localStorage)';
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

  function bindEvents() {
    // Abertura
    $('#btn-play-home').addEventListener('click', () => {
      window.SoundFX.unlock();
      window.SoundFX.click();
      if (currentPlayer) {
        showScreen('screen-howto');
      } else {
        showScreen('screen-register');
      }
    });

    $('#btn-ranking-home').addEventListener('click', () => {
      window.SoundFX.click();
      showScreen('screen-ranking');
      renderRankings('general');
    });

    $('#btn-open-admin').addEventListener('click', () => {
      window.SoundFX.click();
      showScreen('screen-admin');
      if (adminUnlocked) loadAdminDashboard();
    });

    // Cadastro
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
      selectedHeroId = currentPlayer.hero;
      $$('.hero-card').forEach((c) => c.classList.toggle('selected', c.dataset.hero === selectedHeroId));
      window.GameBackend.savePlayer(currentPlayer);
      updateHomePlayerChip();
      showScreen('screen-hero');
    });

    $('#btn-back-home-reg').addEventListener('click', () => { window.SoundFX.click(); showScreen('screen-home'); });

    // Escolha do herói
    $('#btn-confirm-hero').addEventListener('click', () => {
      window.SoundFX.click();
      currentPlayer.hero = selectedHeroId;
      window.GameBackend.savePlayer(currentPlayer);
      updateHomePlayerChip();
      showScreen('screen-howto');
    });

    // Como jogar
    $('#btn-start-game').addEventListener('click', () => { window.SoundFX.click(); startNewRun(); });

    // HUD & Controles touch extras
    $('#btn-mute').addEventListener('click', () => {
      const m = window.SoundFX.toggleMute();
      $('#btn-mute').textContent = m ? '🔇' : '🔊';
    });

    $('#btn-exit-game').addEventListener('click', () => {
      window.SoundFX.click();
      window.GameEngine.stop();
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
    btnDuck.addEventListener('touchstart', (e) => { e.preventDefault(); window.GameEngine.triggerDuck(); }, { passive: false });
    btnDuck.addEventListener('mousedown', () => window.GameEngine.triggerDuck());

    // Quadro de fase superada -> Quiz da fase
    $('#btn-pc-to-quiz').addEventListener('click', () => {
      window.SoundFX.click();
      $('#overlay-phase-clear').classList.remove('active');
      if (pendingPhaseClearIndex !== null) {
        const idx = pendingPhaseClearIndex;
        pendingPhaseClearIndex = null;
        openQuizModal({ isBoss: false, phaseIndex: idx });
      }
    });

    // Quiz
    $('#btn-quiz-next').addEventListener('click', closeQuizAndContinue);

    // Resultado
    $('#btn-play-again').addEventListener('click', startNewRun);
    $('#btn-see-ranking').addEventListener('click', () => {
      showScreen('screen-ranking');
      renderRankings('general');
    });
    $('#btn-see-invite').addEventListener('click', () => showScreen('screen-final'));

    // Ranking
    $$('.tab-btn').forEach((btn) => {
      btn.addEventListener('click', () => renderRankings(btn.dataset.tab));
    });
    $('#btn-rank-play').addEventListener('click', () => {
      if (currentPlayer) startNewRun();
      else showScreen('screen-register');
    });
    $('#btn-rank-home').addEventListener('click', () => showScreen('screen-home'));

    // Tela final (convite apresentação)
    $('#btn-final-play').addEventListener('click', startNewRun);
    $('#btn-final-home').addEventListener('click', () => showScreen('screen-home'));

    // Admin login & ações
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
    updateHomePlayerChip();

    $('#btn-mute').textContent = window.SoundFX.isMuted() ? '🔇' : '🔊';

    window.GameEngine.init($('#game-canvas'), {
      onHudUpdate(hud) {
        $('#hud-hearts').textContent = '❤️'.repeat(Math.max(0, hud.lives)) + '🤍'.repeat(Math.max(0, 3 - hud.lives));
        $('#hud-score').textContent = `${hud.score} PTS`;
        $('#hud-phase').textContent =
          hud.mode === 'boss'
            ? `SUPER CHEFÃO · IMPACTO ${hud.bossImpact}%`
            : `${hud.label} · ${hud.timeLeft}s`;
        $('#hud-bar-fill').style.width = `${Math.round(hud.progress * 100)}%`;
      },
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
