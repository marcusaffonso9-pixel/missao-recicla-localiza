/**
 * Backend de Ranking e Telemetria — Missão Recicla: Localiza Urbanismo
 * Suporta Supabase REST API (quando configurado em config.js) com fallback
 * automático em localStorage para testes internos imediatos.
 */
window.GameBackend = (() => {
  const LS_PLAYER = 'mr_player_v1';
  const LS_SESSIONS = 'mr_sessions_v1';
  const LS_QUIZ = 'mr_quiz_v1';

  function isOnline() {
    const sb = window.GAME_CONFIG.supabase;
    return Boolean(sb && sb.url && sb.anonKey);
  }

  function makePlayerKey(name, area) {
    return `${name.trim().toLowerCase()}::${area.trim().toLowerCase()}`;
  }

  function sbHeaders() {
    const { anonKey } = window.GAME_CONFIG.supabase;
    return {
      'Content-Type': 'application/json',
      apikey: anonKey,
      Authorization: `Bearer ${anonKey}`,
    };
  }

  async function sbFetch(path, options = {}) {
    const base = window.GAME_CONFIG.supabase.url.replace(/\/+$/, '');
    const res = await fetch(`${base}/rest/v1/${path}`, {
      ...options,
      headers: { ...sbHeaders(), ...(options.headers || {}) },
    });
    if (!res.ok) {
      const txt = await res.text();
      throw new Error(`Supabase error ${res.status}: ${txt}`);
    }
    const text = await res.text();
    return text ? JSON.parse(text) : null;
  }

  // Perfil salvo no aparelho (nome + área + herói)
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

    if (isOnline()) {
      try {
        await sbFetch('quiz_answers', {
          method: 'POST',
          body: JSON.stringify(row),
          headers: { Prefer: 'return=minimal' },
        });
        return;
      } catch (err) {
        console.warn('Falha ao enviar quiz ao Supabase, salvando local:', err);
      }
    }

    const list = JSON.parse(localStorage.getItem(LS_QUIZ) || '[]');
    list.push(row);
    localStorage.setItem(LS_QUIZ, JSON.stringify(list));
  }

  // Salvar sessão completa (com campos de desempate: estrelas, corações restantes e tempo total)
  async function recordSession({
    playerName,
    area,
    hero,
    score,
    itemsCollected,
    bossDefeated,
    quizCorrect,
    quizTotal,
    stars = 0,
    heartsRemaining = 0,
    totalTimeSec = 0,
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
      stars: Math.round(stars || 0),
      hearts_remaining: Math.round(heartsRemaining || 0),
      total_time_sec: Math.round(totalTimeSec || 0),
    };

    if (isOnline()) {
      try {
        await sbFetch('game_sessions', {
          method: 'POST',
          body: JSON.stringify(fullRow),
          headers: { Prefer: 'return=minimal' },
        });
        return fullRow;
      } catch (err) {
        // Fallback gracioso caso o banco Supabase ainda não tenha as 3 colunas extras
        try {
          await sbFetch('game_sessions', {
            method: 'POST',
            body: JSON.stringify(baseRow),
            headers: { Prefer: 'return=minimal' },
          });
          return fullRow;
        } catch (err2) {
          console.warn('Falha ao enviar sessão ao Supabase, salvando local:', err2);
        }
      }
    }

    const list = JSON.parse(localStorage.getItem(LS_SESSIONS) || '[]');
    list.push(fullRow);
    localStorage.setItem(LS_SESSIONS, JSON.stringify(list));
    return fullRow;
  }

  async function fetchAllSessions() {
    if (isOnline()) {
      try {
        return await sbFetch('game_sessions?select=*&order=score.desc,created_at.asc&limit=5000');
      } catch (err) {
        console.warn('Erro ao ler sessões do Supabase:', err);
      }
    }
    return JSON.parse(localStorage.getItem(LS_SESSIONS) || '[]');
  }

  async function fetchAllQuizAnswers() {
    if (isOnline()) {
      try {
        return await sbFetch('quiz_answers?select=*&limit=10000');
      } catch (err) {
        console.warn('Erro ao ler quiz do Supabase:', err);
      }
    }
    return JSON.parse(localStorage.getItem(LS_QUIZ) || '[]');
  }

  /**
   * Comparador oficial de desempate (Frente 4):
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

  /**
   * Calcula Ranking Geral (melhor pontuação por pessoa: nome + área)
   * e Ranking por Área (média das melhores pontuações + melhor da área).
   */
  async function getRankings() {
    const sessions = await fetchAllSessions();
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
      mode: isOnline() ? 'online' : 'local',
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

  async function resetRanking(passcode) {
    if (passcode !== window.GAME_CONFIG.adminPasscode) {
      throw new Error('Senha administrativa inválida.');
    }

    if (isOnline()) {
      await sbFetch('rpc/reset_game_ranking', {
        method: 'POST',
        body: JSON.stringify({ passcode }),
      });
    }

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
    isOnline,
    makePlayerKey,
    getSavedPlayer,
    savePlayer,
    clearSavedPlayer,
    recordQuizAnswer,
    recordSession,
    getRankings,
    getQuizStats,
    resetRanking,
    downloadCSV,
  };
})();
