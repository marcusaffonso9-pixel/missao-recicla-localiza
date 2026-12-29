/**
 * Backend de Ranking e Telemetria — Missão Recicla: Localiza Urbanismo
 * - Ranking compartilhado via Supabase REST API (quando configurado em config.js).
 * - SEM fallback silencioso: quando o backend não está configurado ou falha na rede,
 *   retorna status explícito ('unconfigured' | 'error') para exibir aviso claro na tela.
 * - Segurança: ZERO senha administrativa no código do cliente; login e reset são validados
 *   exclusivamente no servidor via RPC (`verify_admin_passcode` / `reset_game_ranking`).
 */
window.GameBackend = (() => {
  const LS_PLAYER = 'mr_player_v1';
  const LS_SESSIONS = 'mr_sessions_v1';
  const LS_QUIZ = 'mr_quiz_v1';

  let lastConnectionState = 'unconfigured'; // 'online' | 'unconfigured' | 'error'
  let lastErrorMessage = '';

  function isConfigured() {
    const sb = window.GAME_CONFIG.supabase;
    return Boolean(sb && sb.url && sb.url.trim() && sb.anonKey && sb.anonKey.trim());
  }

  function isOnline() {
    return isConfigured() && lastConnectionState !== 'error';
  }

  function getStatus() {
    if (!isConfigured()) {
      return {
        state: 'unconfigured',
        message: '🏆 Ranking compartilhado da semana em breve! Suas pontuações neste aparelho ficam salvas por enquanto.',
      };
    }
    if (lastConnectionState === 'error') {
      return {
        state: 'error',
        message: lastErrorMessage || 'Não foi possível atualizar o ranking agora. Tente novamente em instantes.',
      };
    }
    return {
      state: 'online',
      message: 'Ranking oficial da semana conectado ao vivo.',
    };
  }

  function makePlayerKey(name, area) {
    return `${name.trim().toLowerCase()}::${area.trim().toLowerCase()}`;
  }

  function sbHeaders() {
    const { anonKey } = window.GAME_CONFIG.supabase;
    const key = (anonKey || '').trim();
    const headers = {
      'Content-Type': 'application/json',
      apikey: key,
    };
    // Chaves legadas JWT (eyJ...) usam Bearer; chaves modernas sb_publishable_ usam apenas apikey
    if (key.startsWith('eyJ')) {
      headers.Authorization = `Bearer ${key}`;
    }
    return headers;
  }

  async function sbFetch(path, options = {}) {
    const base = window.GAME_CONFIG.supabase.url.replace(/\/+$/, '');
    const res = await fetch(`${base}/rest/v1/${path}`, {
      ...options,
      headers: { ...sbHeaders(), ...(options.headers || {}) },
    });
    if (!res.ok) {
      const txt = await res.text();
      throw new Error(`Supabase ${res.status}: ${txt}`);
    }
    const text = await res.text();
    return text ? JSON.parse(text) : null;
  }

  // Perfil salvo no aparelho (nome + área + avatar + foto opcional com consentimento)
  function getSavedPlayer() {
    try {
      const raw = localStorage.getItem(LS_PLAYER);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  }

  function savePlayer(player) {
    localStorage.setItem(LS_PLAYER, JSON.stringify(player));
  }

  function clearSavedPlayer() {
    localStorage.removeItem(LS_PLAYER);
  }

  // Salvar resposta individual de quiz
  async function recordQuizAnswer({ questionId, correct, playerName, area }) {
    const row = {
      question_id: questionId,
      correct: Boolean(correct),
      player_name: playerName,
      area,
      created_at: new Date().toISOString(),
    };

    if (isConfigured()) {
      try {
        await sbFetch('quiz_answers', {
          method: 'POST',
          body: JSON.stringify(row),
          headers: { Prefer: 'return=minimal' },
        });
        lastConnectionState = 'online';
        lastErrorMessage = '';
        return { ok: true, mode: 'online' };
      } catch (err) {
        lastConnectionState = 'error';
        lastErrorMessage = 'Não foi possível enviar resposta do quiz ao servidor.';
        console.warn('Erro ao enviar quiz ao Supabase:', err);
        return { ok: false, mode: 'error', error: err.message };
      }
    }

    lastConnectionState = 'unconfigured';
    const list = JSON.parse(localStorage.getItem(LS_QUIZ) || '[]');
    list.push(row);
    localStorage.setItem(LS_QUIZ, JSON.stringify(list));
    return { ok: true, mode: 'unconfigured' };
  }

  // Presença "jogando agora" (dinâmica da apresentação): ping leve em quiz_answers
  // com question_id 50 (fora do banco de quiz 1-16, ignorado nas estatísticas).
  // Fire-and-forget: nunca bloqueia nem quebra o jogo se a rede falhar.
  function recordPresence(playerName, area) {
    if (!isConfigured() || !playerName) return;
    try {
      sbFetch('quiz_answers', {
        method: 'POST',
        body: JSON.stringify({
          question_id: 50,
          correct: false,
          player_name: String(playerName).trim(),
          area: String(area || '').trim(),
          created_at: new Date().toISOString(),
        }),
        headers: { Prefer: 'return=minimal' },
      }).catch(() => {});
    } catch (e) { /* presença é opcional */ }
  }

  // Salvar sessão completa (com campos de desempate, latas douradas e foto consentida)
  async function recordSession({
    playerName,
    area,
    hero,
    score,
    itemsCollected,
    goldenCans = 0,
    bossDefeated,
    quizCorrect,
    quizTotal,
    stars = 0,
    heartsRemaining = 0,
    totalTimeSec = 0,
    photoUrl = '',
  }) {
    const baseRow = {
      player_name: playerName.trim(),
      player_key: makePlayerKey(playerName, area),
      area: area.trim(),
      hero,
      score: Math.round(score),
      items_collected: itemsCollected,
      boss_defeated: Boolean(bossDefeated),
      quiz_correct: quizCorrect,
      quiz_total: quizTotal,
      created_at: new Date().toISOString(),
    };

    const fullRow = {
      ...baseRow,
      golden_cans: Math.round(goldenCans || 0),
      stars: Math.round(stars || 0),
      hearts_remaining: Math.round(heartsRemaining || 0),
      total_time_sec: Math.round(totalTimeSec || 0),
      photo_url: photoUrl || null,
    };

    if (isConfigured()) {
      try {
        await sbFetch('game_sessions', {
          method: 'POST',
          body: JSON.stringify(fullRow),
          headers: { Prefer: 'return=minimal' },
        });
        lastConnectionState = 'online';
        lastErrorMessage = '';
        return { ok: true, mode: 'online', row: fullRow };
      } catch (err) {
        // Fallback de compatibilidade de schema (se coluna golden_cans ainda não foi adicionada)
        try {
          const compatRow = { ...fullRow };
          delete compatRow.golden_cans;
          await sbFetch('game_sessions', {
            method: 'POST',
            body: JSON.stringify(compatRow),
            headers: { Prefer: 'return=minimal' },
          });
          lastConnectionState = 'online';
          lastErrorMessage = '';
          return { ok: true, mode: 'online', row: fullRow };
        } catch (err2) {
          lastConnectionState = 'error';
          lastErrorMessage = 'Falha ao enviar sua pontuação ao servidor do ranking online.';
          console.warn('Erro ao enviar sessão ao Supabase:', err2);
          return { ok: false, mode: 'error', error: err2.message, row: fullRow };
        }
      }
    }

    lastConnectionState = 'unconfigured';
    const list = JSON.parse(localStorage.getItem(LS_SESSIONS) || '[]');
    list.push(fullRow);
    localStorage.setItem(LS_SESSIONS, JSON.stringify(list));
    return { ok: true, mode: 'unconfigured', row: fullRow };
  }

  async function fetchAllSessions() {
    if (isConfigured()) {
      try {
        const rows = await sbFetch('game_sessions?select=*&order=score.desc,created_at.asc&limit=5000');
        lastConnectionState = 'online';
        lastErrorMessage = '';
        return { mode: 'online', rows: rows || [], error: '' };
      } catch (err) {
        lastConnectionState = 'error';
        lastErrorMessage = 'Não foi possível carregar o ranking online. Verifique a conexão e tente novamente.';
        console.warn('Erro ao ler sessões do Supabase:', err);
        return { mode: 'error', rows: [], error: lastErrorMessage };
      }
    }
    lastConnectionState = 'unconfigured';
    return {
      mode: 'unconfigured',
      rows: JSON.parse(localStorage.getItem(LS_SESSIONS) || '[]'),
      error: '',
    };
  }

  async function fetchAllQuizAnswers() {
    if (isConfigured()) {
      try {
        const rows = await sbFetch('quiz_answers?select=*&limit=10000');
        lastConnectionState = 'online';
        lastErrorMessage = '';
        return rows || [];
      } catch (err) {
        lastConnectionState = 'error';
        console.warn('Erro ao ler quiz do Supabase:', err);
        return [];
      }
    }
    return JSON.parse(localStorage.getItem(LS_QUIZ) || '[]');
  }

  /**
   * Comparador oficial de desempate:
   * 1) Maior pontuação
   * 2) Mais corações restantes / estrelas
   * 3) Mais acertos no quiz
   * 4) Menor tempo total (quando > 0)
   * 5) Quem atingiu primeiro
   */
  function compareSessions(a, b) {
    if ((b.score || 0) !== (a.score || 0)) return (b.score || 0) - (a.score || 0);
    const ha = (a.hearts_remaining ?? a.stars ?? 0);
    const hb = (b.hearts_remaining ?? b.stars ?? 0);
    if (hb !== ha) return hb - ha;
    if ((b.quiz_correct || 0) !== (a.quiz_correct || 0)) return (b.quiz_correct || 0) - (a.quiz_correct || 0);
    const ta = a.total_time_sec > 0 ? a.total_time_sec : 99999;
    const tb = b.total_time_sec > 0 ? b.total_time_sec : 99999;
    if (ta !== tb) return ta - tb;
    return a.created_at > b.created_at ? 1 : -1;
  }

  async function getRankings() {
    const res = await fetchAllSessions();
    const sessions = res.rows;
    const bestByPlayer = new Map();

    for (const s of sessions) {
      const key = s.player_key || makePlayerKey(s.player_name, s.area);
      const prev = bestByPlayer.get(key);
      if (!prev || compareSessions(s, prev) < 0) {
        bestByPlayer.set(key, s);
      }
    }

    const generalAll = Array.from(bestByPlayer.values()).sort(compareSessions);

    const byAreaMap = new Map();
    for (const p of generalAll) {
      if (!byAreaMap.has(p.area)) {
        byAreaMap.set(p.area, { area: p.area, totalScore: 0, players: 0, bestScore: 0, topPlayer: p.player_name });
      }
      const agg = byAreaMap.get(p.area);
      agg.totalScore += p.score;
      agg.players += 1;
      if (p.score > agg.bestScore) {
        agg.bestScore = p.score;
        agg.topPlayer = p.player_name;
      }
    }

    const areaRanking = Array.from(byAreaMap.values())
      .map((a) => ({
        ...a,
        avgScore: Math.round(a.totalScore / a.players),
      }))
      .sort((a, b) => b.avgScore - a.avgScore || b.bestScore - a.bestScore);

    const totalItems = sessions.reduce((acc, s) => acc + (s.items_collected || 0), 0);

    return {
      mode: res.mode, // 'online' | 'unconfigured' | 'error'
      error: res.error,
      totalSessions: sessions.length,
      totalPlayers: generalAll.length,
      totalItems,
      generalTop10: generalAll.slice(0, 10),
      generalAll,
      areaRanking,
      sessions,
    };
  }

  async function getQuizStats() {
    const answers = await fetchAllQuizAnswers();
    const map = new Map();
    for (const q of window.GAME_CONFIG.quizBank) {
      map.set(q.id, { id: q.id, tema: q.tema, pergunta: q.pergunta, total: 0, correct: 0, wrong: 0 });
    }
    for (const a of answers) {
      const entry = map.get(a.question_id);
      if (entry) {
        entry.total += 1;
        if (a.correct) entry.correct += 1;
        else entry.wrong += 1;
      }
    }
    return Array.from(map.values()).map((q) => ({
      ...q,
      accuracy: q.total > 0 ? Math.round((q.correct / q.total) * 100) : null,
    }));
  }

  // Validação administrativa 100% no servidor (ZERO senha no JavaScript público)
  async function verifyAdminPasscode(passcode) {
    if (!passcode || !passcode.trim()) {
      return { ok: false, message: 'Digite a senha administrativa.' };
    }
    if (!isConfigured()) {
      return {
        ok: false,
        message: 'Painel admin protegido no servidor: conecte o Supabase em config.js e rode o supabase-schema.sql para habilitar o login administrativo.',
      };
    }
    try {
      const valid = await sbFetch('rpc/verify_admin_passcode', {
        method: 'POST',
        body: JSON.stringify({ passcode: passcode.trim() }),
      });
      if (valid === true) {
        return { ok: true };
      }
      return { ok: false, message: 'Senha administrativa inválida.' };
    } catch (err) {
      return { ok: false, message: `Erro ao validar no servidor: ${err.message}` };
    }
  }

  async function resetRanking(passcode) {
    if (!isConfigured()) {
      throw new Error('Reset protegido no servidor: conecte o Supabase para zerar o ranking online.');
    }
    if (!passcode || !passcode.trim()) {
      throw new Error('Informe a senha administrativa para confirmar o reset no servidor.');
    }
    await sbFetch('rpc/reset_game_ranking', {
      method: 'POST',
      body: JSON.stringify({ passcode: passcode.trim() }),
    });
    localStorage.removeItem(LS_SESSIONS);
    localStorage.removeItem(LS_QUIZ);
    return true;
  }

  function downloadCSV(filename, headers, rows) {
    const escape = (val) => {
      const str = String(val ?? '');
      return `"${str.replace(/"/g, '""')}"`;
    };
    const lines = [headers.map(escape).join(',')];
    for (const r of rows) {
      lines.push(r.map(escape).join(','));
    }
    const blob = new Blob(['\uFEFF' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }

  return {
    isConfigured,
    isOnline,
    getStatus,
    makePlayerKey,
    getSavedPlayer,
    savePlayer,
    clearSavedPlayer,
    recordQuizAnswer,
    recordPresence,
    recordSession,
    getRankings,
    getQuizStats,
    verifyAdminPasscode,
    resetRanking,
    downloadCSV,
  };
})();
