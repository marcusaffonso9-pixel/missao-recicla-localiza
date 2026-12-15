/**
 * Efeitos sonoros ricos em Web Audio API (zero arquivos externos).
 * Sinaliza cada ação do jogo: pulo, agachar, coleta com combo, dano,
 * comemoração de fase superada, quiz, chefão e cliques de interface.
 */
window.SoundFX = (() => {
  let ctx = null;
  let muted = localStorage.getItem('mr_muted') === '1';

  function ensureCtx() {
    if (muted) return null;
    if (!ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      ctx = new AudioCtx();
    }
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    return ctx;
  }

  function tone(freq, duration, type = 'triangle', gainVal = 0.2, delay = 0, freqEnd = null) {
    const c = ensureCtx();
    if (!c) return;
    const now = c.currentTime + delay;
    const osc = c.createOscillator();
    const gain = c.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (freqEnd !== null) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, freqEnd), now + duration);
    }
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(gainVal, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    osc.connect(gain);
    gain.connect(c.destination);
    osc.start(now);
    osc.stop(now + duration + 0.025);
  }

  return {
    isMuted() {
      return muted;
    },
    toggleMute() {
      muted = !muted;
      localStorage.setItem('mr_muted', muted ? '1' : '0');
      if (!muted) this.click();
      return muted;
    },
    unlock() {
      ensureCtx();
    },
    click() {
      tone(520, 0.055, 'triangle', 0.14, 0, 680);
    },
    jump() {
      // Pulo clássico estilo plataforma 2D
      tone(290, 0.14, 'square', 0.12, 0, 620);
      tone(440, 0.12, 'triangle', 0.16, 0.04, 780);
    },
    duck() {
      // Deslizada / agachar rápida
      tone(320, 0.09, 'sine', 0.14, 0, 150);
    },
    collect(streak = 0) {
      // Som de moeda/reciclável que sobe levemente o tom em sequência!
      const boost = Math.min(streak, 6) * 45;
      tone(740 + boost, 0.075, 'square', 0.11, 0);
      tone(1108 + boost, 0.14, 'triangle', 0.18, 0.055);
    },
    hurt() {
      // Alerta claro de colisão com rejeito
      tone(240, 0.14, 'sawtooth', 0.18, 0, 120);
      tone(150, 0.22, 'square', 0.14, 0.08, 75);
    },
    phaseClear() {
      // Fanfarra clássica de FASE SUPERADA!
      const notes = [523.25, 659.25, 783.99, 1046.5, 783.99, 1046.5, 1318.5];
      const times = [0, 0.09, 0.18, 0.28, 0.42, 0.52, 0.66];
      const durs  = [0.1, 0.1, 0.1, 0.16, 0.1, 0.14, 0.42];
      notes.forEach((n, i) => {
        tone(n, durs[i], 'triangle', 0.22, times[i]);
        tone(n * 0.5, durs[i], 'square', 0.07, times[i]);
      });
    },
    quizCorrect() {
      tone(523.25, 0.11, 'triangle', 0.2, 0);
      tone(659.25, 0.11, 'triangle', 0.2, 0.08);
      tone(783.99, 0.13, 'triangle', 0.2, 0.16);
      tone(1046.5, 0.28, 'triangle', 0.22, 0.24);
    },
    quizWrong() {
      tone(300, 0.16, 'sawtooth', 0.14, 0, 220);
      tone(215, 0.26, 'sawtooth', 0.14, 0.14, 150);
    },
    bossHit() {
      tone(440, 0.09, 'square', 0.14, 0, 740);
      tone(660, 0.14, 'triangle', 0.18, 0.06, 980);
    },
    throwBin() {
      // Som de lançamento em arco da lixeira
      tone(280, 0.18, 'triangle', 0.18, 0, 620);
      tone(420, 0.14, 'sine', 0.12, 0.06, 760);
    },
    lidSlam() {
      // Som marcante da tampa do contêiner fechando + trava!
      tone(140, 0.16, 'sawtooth', 0.24, 0, 58);
      tone(95, 0.22, 'square', 0.2, 0.04, 48);
      tone(880, 0.09, 'triangle', 0.18, 0.16, 1320);
    },
    rareItem() {
      tone(880, 0.09, 'triangle', 0.2, 0);
      tone(1174, 0.1, 'triangle', 0.2, 0.07);
      tone(1568, 0.22, 'triangle', 0.22, 0.14);
    },
    comboUp() {
      tone(659, 0.08, 'square', 0.1, 0);
      tone(988, 0.14, 'triangle', 0.18, 0.06);
    },
    specialAttack() {
      tone(330, 0.12, 'sawtooth', 0.18, 0, 880);
      tone(523, 0.16, 'triangle', 0.22, 0.1, 1046);
      tone(784, 0.34, 'triangle', 0.24, 0.22, 1318);
    },
    blockHit() {
      tone(587.33, 0.08, 'square', 0.12, 0, 880);
      tone(1174.66, 0.16, 'triangle', 0.2, 0.05, 1318.5);
    },
    checkpoint() {
      tone(523.25, 0.1, 'triangle', 0.18, 0);
      tone(659.25, 0.1, 'triangle', 0.18, 0.08);
      tone(1046.5, 0.24, 'triangle', 0.22, 0.16);
    },
    criticalHit() {
      tone(330, 0.1, 'sawtooth', 0.2, 0, 880);
      tone(880, 0.16, 'square', 0.15, 0.05, 1320);
      tone(1320, 0.22, 'triangle', 0.22, 0.11, 1760);
    },
    starPower() {
      const notes = [659.25, 783.99, 1046.5, 1318.5];
      notes.forEach((n, i) => tone(n, 0.12, 'triangle', 0.2, i * 0.06));
    },
    actChange() {
      tone(190, 0.18, 'sawtooth', 0.2, 0, 110);
      tone(145, 0.28, 'square', 0.15, 0.12, 85);
    },
    superJump() {
      // Impulso aéreo distinto para o Super Pulo (2x PULAR)!
      tone(420, 0.12, 'triangle', 0.18, 0, 880);
      tone(660, 0.16, 'sine', 0.16, 0.05, 1180);
    },
    organicCollect() {
      // Som suave e orgânico (distinto do brilho metálico do reciclável)
      tone(520, 0.08, 'sine', 0.16, 0, 680);
      tone(740, 0.11, 'triangle', 0.14, 0.045);
    },
    compostActivate() {
      // Fanfarra curta verde da Compostagem Ativa (3/3 orgânicos!)
      const notes = [440, 554.37, 659.25, 880];
      notes.forEach((n, i) => tone(n, 0.14, 'triangle', 0.2, i * 0.065));
    },
    mapUnlock() {
      // Som de cadeado abrindo e caminho acendendo no Mapa!
      tone(587.33, 0.09, 'triangle', 0.18, 0);
      tone(880, 0.12, 'triangle', 0.18, 0.08);
      tone(1174.66, 0.22, 'sine', 0.2, 0.17);
    },
    bossRoar() {
      tone(160, 0.24, 'sawtooth', 0.24, 0, 72);
      tone(110, 0.34, 'square', 0.18, 0.08, 55);
    },
    bossGrow() {
      // Estouro grave quando a Montanha cresce +8%
      tone(125, 0.22, 'sawtooth', 0.24, 0, 180);
      tone(88, 0.28, 'square', 0.18, 0.06, 62);
    },
    birdSave() {
      // Trinado heroico do Beija-flor salvando o jogador do dano fatal!
      tone(784, 0.07, 'sine', 0.2, 0, 1046);
      tone(1046, 0.08, 'triangle', 0.2, 0.06, 1318);
      tone(1318, 0.16, 'sine', 0.22, 0.13, 1760);
    },
    powerUpTier(level = 2) {
      const base = level >= 3 ? 659.25 : 523.25;
      tone(base, 0.09, 'triangle', 0.18, 0);
      tone(base * 1.25, 0.1, 'triangle', 0.2, 0.07);
      tone(base * 1.5, 0.18, 'triangle', 0.22, 0.14);
    },
    superThrow() {
      // Super lançamento nível 3 (FORÇA TOTAL!)
      tone(320, 0.14, 'sawtooth', 0.2, 0, 960);
      tone(587.33, 0.16, 'triangle', 0.22, 0.05, 1318);
      tone(880, 0.2, 'sine', 0.18, 0.12, 1760);
    },
    phaseReplay() {
      tone(440, 0.08, 'triangle', 0.16, 0, 660);
      tone(660, 0.12, 'triangle', 0.16, 0.06, 880);
    },
    truckAlert() {
      // Alerta curto de curva / freio / lombada no caminhão
      tone(520, 0.09, 'square', 0.13, 0, 640);
      tone(640, 0.12, 'triangle', 0.16, 0.11, 520);
    },
    sortCorrect(streak = 0) {
      const boost = Math.min(streak, 10) * 35;
      tone(680 + boost, 0.07, 'triangle', 0.16, 0, 920 + boost);
      tone(980 + boost, 0.11, 'sine', 0.16, 0.05);
    },
    sortRetry() {
      tone(290, 0.11, 'triangle', 0.15, 0, 210);
    },
    shieldClang() {
      // Som metálico/abafado quando acerta o Escudo de Saco do Chefão
      tone(220, 0.12, 'square', 0.16, 0, 140);
      tone(340, 0.09, 'triangle', 0.12, 0.04, 180);
    },
    slipPuddle() {
      tone(460, 0.14, 'sine', 0.15, 0, 190);
    },
    bossRainWarning() {
      tone(310, 0.12, 'sawtooth', 0.16, 0, 220);
      tone(280, 0.12, 'sawtooth', 0.16, 0.14, 190);
    },
    laneSwitch() {
      tone(340, 0.06, 'sine', 0.11, 0, 480);
    },
    potholeHit() {
      tone(130, 0.18, 'sawtooth', 0.22, 0, 58);
      tone(90, 0.14, 'square', 0.14, 0.05, 45);
    },
    whistle() {
      // Apito claro de fim dos 60s da Triagem na Esteira!
      tone(2450, 0.18, 'sine', 0.16, 0, 2650);
      tone(2650, 0.28, 'triangle', 0.15, 0.18, 2380);
    },
    countdownTick(final = false) {
      if (final) {
        tone(880, 0.16, 'triangle', 0.2, 0, 1174);
      } else {
        tone(523.25, 0.08, 'triangle', 0.15, 0);
      }
    },
    startAdventure() {
      // Fanfarra rápida e vibrante ao iniciar o jogo na capa / central do jogador
      tone(523.25, 0.08, 'triangle', 0.18, 0);
      tone(659.25, 0.09, 'triangle', 0.19, 0.06);
      tone(783.99, 0.12, 'triangle', 0.2, 0.12);
      tone(1046.5, 0.22, 'sine', 0.2, 0.18);
    },
    powerUpCollect() {
      // Brilho mágico para coração, ímã e escudo (distinto do quiz)
      tone(659.25, 0.07, 'sine', 0.17, 0, 880);
      tone(880, 0.09, 'triangle', 0.19, 0.055, 1174.66);
      tone(1318.5, 0.16, 'sine', 0.18, 0.11);
    },
    shieldAbsorb() {
      // Som cristalino de proteção (escudo ou bolha de compostagem absorvendo impacto)
      tone(587.33, 0.09, 'sine', 0.18, 0, 392);
      tone(880, 0.13, 'triangle', 0.16, 0.04, 1046.5);
    },
    turboBelt() {
      // Impulso eletrônico ascendente da esteira turbo no galpão
      tone(340, 0.12, 'sawtooth', 0.12, 0, 780);
      tone(520, 0.15, 'triangle', 0.16, 0.05, 1120);
    },
    heroLand() {
      // Toque suave de aterrissagem após pulo alto
      tone(155, 0.055, 'sine', 0.09, 0, 82);
    },
    truckHorn() {
      // Buzina amigável dupla na entrada do caminhão top-down
      tone(392, 0.09, 'triangle', 0.15, 0);
      tone(493.88, 0.09, 'triangle', 0.12, 0);
      tone(392, 0.14, 'triangle', 0.16, 0.12);
      tone(493.88, 0.14, 'triangle', 0.13, 0.12);
    },
    victory() {
      const notes = [523.25, 659.25, 783.99, 1046.5, 987.77, 1046.5, 1318.5, 1567.98];
      const times = [0, 0.09, 0.18, 0.28, 0.42, 0.52, 0.64, 0.78];
      notes.forEach((n, i) => {
        tone(n, i === 7 ? 0.5 : 0.14, 'triangle', 0.22, times[i]);
        tone(n * 0.5, i === 7 ? 0.5 : 0.14, 'square', 0.06, times[i]);
      });
    },
  };
})();
