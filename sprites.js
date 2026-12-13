/**
 * Arte própria (Canvas 2D) na paleta CicloTrash / Rastilho.
 * Zero personagens ou sprites de terceiros. Zero menção/item de pneu.
 */
window.Sprites = (() => {
  const PALETTE = {
    orange: '#FA551D',
    orangeDark: '#C93D0D',
    greenDark: '#273E24',
    greenMid: '#3C6335',
    lime: '#C8CE4A',
    indigo: '#1B198C',
    cream: '#FFFDE8',
    skin1: '#E5A97C',
    skin2: '#C68456',
    hairDark: '#2A1D17',
    danger: '#E53935',
    white: '#FFFFFF',
  };

  function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, r);
    ctx.closePath();
  }

  /**
   * Desenha Zé Coleta ou Maria Latinha em estilo herói clássico de plataforma 2D:
   * proporções cartunescas expressivas, macacão de coleta com botões brilhantes,
   * luvas grandes, botas animadas, pulo com punho erguido e squash & stretch!
   */
  function drawHero(ctx, heroId, x, y, w, h, state) {
    const isFemale = heroId === 'maria_latinha';
    const { animTime = 0, isJumping = false, isDucking = false, hurtBlink = false } = state || {};

    if (hurtBlink && Math.floor(animTime * 16) % 2 === 0) {
      ctx.globalAlpha = 0.42;
    }

    ctx.save();
    ctx.translate(x + w / 2, y + h);

    // Sombra dinâmica no chão
    if (!isJumping) {
      ctx.fillStyle = 'rgba(28, 38, 26, 0.28)';
      ctx.beginPath();
      ctx.ellipse(0, -2, isDucking ? w * 0.56 : w * 0.48, 6.5, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    const runPhase = animTime * 15;
    const stride = Math.sin(runPhase);
    const bounce = isJumping ? 0 : Math.abs(Math.cos(runPhase)) * 5;
    const legSwing = isJumping ? 0.65 : stride * 0.85;
    const bodyTilt = isDucking ? 0.24 : isJumping ? -0.06 : 0.08 + Math.sin(runPhase * 2) * 0.03;

    // Squash & stretch cartunesco
    let scaleX = 1;
    let scaleY = 1;
    if (isDucking) {
      scaleX = 1.22;
      scaleY = 0.64;
    } else if (isJumping) {
      scaleX = 0.94;
      scaleY = 1.07;
    } else {
      scaleX = 1 + Math.sin(runPhase * 2) * 0.04;
      scaleY = 1 - Math.sin(runPhase * 2) * 0.04;
    }

    ctx.translate(0, -bounce);
    ctx.scale(scaleX, scaleY);
    ctx.rotate(bodyTilt);

    // 1. Saco de coleta estiloso nas costas (balança com a corrida/pulo)
    ctx.save();
    ctx.translate(-19, -39);
    ctx.rotate(-0.22 + (isJumping ? -0.18 : stride * 0.14));
    ctx.fillStyle = PALETTE.greenDark;
    ctx.strokeStyle = PALETTE.cream;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(0, 0, 16, 20, 0.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Boca amarrada do saco
    ctx.fillStyle = PALETTE.lime;
    roundRect(ctx, -6, -23, 12, 6, 3);
    ctx.fill();
    // Emblema circular reciclável
    ctx.strokeStyle = PALETTE.lime;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.arc(0, 2, 6.5, 0, Math.PI * 1.65);
    ctx.stroke();
    ctx.restore();

    // 2. Braço de trás (correndo ou erguido)
    ctx.save();
    ctx.translate(-8, -42);
    ctx.rotate(isJumping ? 0.75 : legSwing * 0.9);
    ctx.fillStyle = PALETTE.orangeDark;
    ctx.strokeStyle = PALETTE.greenDark;
    ctx.lineWidth = 2.4;
    roundRect(ctx, -5, 0, 10, 17, 5);
    ctx.fill();
    ctx.stroke();
    // Luva branca estilo herói de game
    ctx.fillStyle = PALETTE.white;
    ctx.beginPath();
    ctx.arc(0, 17, 6.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    // 3. Pernas e Botas grandes estilo plataforma clássico
    const drawLeg = (angle, offsetX, isBack) => {
      ctx.save();
      ctx.translate(offsetX, -22);
      ctx.rotate(angle);
      ctx.fillStyle = isBack ? '#15136E' : PALETTE.indigo;
      ctx.strokeStyle = PALETTE.greenDark;
      ctx.lineWidth = 2.5;
      roundRect(ctx, -6, 0, 12, 16, 5);
      ctx.fill();
      ctx.stroke();
      // Bota chunky marrom/verde-escuro com sola lima
      ctx.fillStyle = '#5C3419';
      roundRect(ctx, -6, 11, 18, 10, 4.5);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = PALETTE.lime;
      ctx.fillRect(-5, 19, 16, 2.8);
      ctx.restore();
    };
    drawLeg(isJumping ? 0.55 : -legSwing, -6, true);
    drawLeg(isJumping ? -0.75 : legSwing, 6, false);

    // 4. Tronco — camisa laranja vivo + macacão azul-índigo com botões lima!
    ctx.fillStyle = PALETTE.orange;
    ctx.strokeStyle = PALETTE.greenDark;
    ctx.lineWidth = 2.8;
    roundRect(ctx, -16, -49, 32, 30, 10);
    ctx.fill();
    ctx.stroke();

    // Macacão clássico (peito + alças + botões amarelos/lima brilhantes)
    ctx.fillStyle = PALETTE.indigo;
    roundRect(ctx, -14, -36, 28, 17, 7);
    ctx.fill();
    ctx.stroke();
    // Alças
    ctx.fillRect(-10, -48, 5, 15);
    ctx.fillRect(5, -48, 5, 15);
    // Botões brilhantes
    ctx.fillStyle = PALETTE.lime;
    ctx.strokeStyle = PALETTE.greenDark;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(-7.5, -35, 3.2, 0, Math.PI * 2);
    ctx.arc(7.5, -35, 3.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // 5. Cabeça expressiva estilo personagem de game
    ctx.save();
    ctx.translate(2, -64);
    ctx.rotate(isJumping ? -0.08 : Math.sin(runPhase) * 0.04);

    // Rabo de cavalo saltitante da Maria Latinha (atrás da cabeça)
    if (isFemale) {
      const hairBounce = isJumping ? -0.5 : Math.sin(runPhase) * 0.35;
      ctx.save();
      ctx.translate(-14, -4);
      ctx.rotate(hairBounce);
      ctx.fillStyle = PALETTE.hairDark;
      ctx.strokeStyle = PALETTE.greenDark;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.ellipse(-7, 2, 11, 6.5, -0.35, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // Rosto arredondado
    ctx.fillStyle = isFemale ? PALETTE.skin2 : PALETTE.skin1;
    ctx.strokeStyle = PALETTE.greenDark;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.arc(0, 0, 16.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Orelha simpática
    ctx.beginPath();
    ctx.arc(-15, 2, 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Narizinho cartunesco
    ctx.fillStyle = isFemale ? '#B87549' : '#D99464';
    ctx.beginPath();
    ctx.ellipse(14.5, 2, 4.5, 3.5, 0.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Bochecha rosada
    ctx.fillStyle = 'rgba(250, 85, 29, 0.28)';
    ctx.beginPath();
    ctx.ellipse(7, 6, 4.2, 2.6, 0, 0, Math.PI * 2);
    ctx.fill();

    // Olho grande brilhante de game
    ctx.fillStyle = PALETTE.white;
    ctx.beginPath();
    ctx.ellipse(6.5, -2.5, 4.4, 5.4, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = PALETTE.greenDark;
    ctx.lineWidth = 1.8;
    ctx.stroke();

    ctx.fillStyle = PALETTE.indigo;
    ctx.beginPath();
    ctx.ellipse(7.8, -2.2, 2.3, 3.3, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = PALETTE.white;
    ctx.beginPath();
    ctx.arc(8.6, -3.8, 1.2, 0, Math.PI * 2);
    ctx.fill();

    // Sobrancelha animada
    ctx.strokeStyle = PALETTE.hairDark;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(2, isJumping ? -10 : -8.5);
    ctx.lineTo(10, isJumping ? -11.5 : -9.5);
    ctx.stroke();

    // Bigodinho simpático do Zé Coleta ou cílios da Maria Latinha
    if (!isFemale) {
      ctx.fillStyle = PALETTE.hairDark;
      ctx.beginPath();
      ctx.ellipse(9.5, 6.2, 6.5, 2.8, -0.1, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // Cílios expressivos
      ctx.strokeStyle = PALETTE.hairDark;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(2, -5.5);
      ctx.lineTo(0, -7.5);
      ctx.stroke();
    }

    // Sorriso alegre (boca aberta empolgada no pulo!)
    if (isJumping) {
      ctx.fillStyle = '#C62828';
      ctx.beginPath();
      ctx.arc(7, 8.5, 4.2, 0, Math.PI);
      ctx.fill();
    } else {
      ctx.strokeStyle = PALETTE.greenDark;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(6.5, 6.5, 4.5, 0.2, Math.PI * 0.85);
      ctx.stroke();
    }

    // Chapéu / Boné icônico (Zé Coleta) ou Bandana com emblema (Maria Latinha)
    if (!isFemale) {
      // Boné estilo herói de plataforma (laranja com emblema branco + aba verde-escuro)
      ctx.fillStyle = PALETTE.orange;
      ctx.strokeStyle = PALETTE.greenDark;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(-1, -5, 17, Math.PI * 0.98, Math.PI * 2.02);
      ctx.fill();
      ctx.stroke();
      // Aba longa para frente
      ctx.fillStyle = PALETTE.greenDark;
      roundRect(ctx, 2, -10.5, 21, 5.8, 3);
      ctx.fill();
      // Emblema circular branco/lima na frente do boné
      ctx.fillStyle = PALETTE.cream;
      ctx.beginPath();
      ctx.arc(5, -13.5, 5.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = PALETTE.greenDark;
      ctx.font = '900 8px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('Z', 5, -10.8);
    } else {
      // Franja + cabelo no topo
      ctx.fillStyle = PALETTE.hairDark;
      ctx.beginPath();
      ctx.arc(-1, -5, 16.5, Math.PI * 0.95, Math.PI * 2.05);
      ctx.fill();
      // Bandana larga lima + laço/emblema laranja
      ctx.fillStyle = PALETTE.lime;
      ctx.strokeStyle = PALETTE.greenDark;
      ctx.lineWidth = 2.2;
      roundRect(ctx, -16, -13.5, 32, 6.5, 3);
      ctx.fill();
      ctx.stroke();
      // Emblema laranja na bandana
      ctx.fillStyle = PALETTE.orange;
      ctx.beginPath();
      ctx.arc(6, -10.2, 5.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = PALETTE.cream;
      ctx.font = '900 7.5px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('M', 6, -7.6);
    }

    ctx.restore();

    // 6. Braço frontal — NO PULO ergue o punho para o alto (clássico estilo Super Mario!)
    ctx.save();
    ctx.translate(9, -43);
    const frontArmAngle = isJumping ? -2.45 : -legSwing * 0.9;
    ctx.rotate(frontArmAngle);
    ctx.fillStyle = PALETTE.orange;
    ctx.strokeStyle = PALETTE.greenDark;
    ctx.lineWidth = 2.5;
    roundRect(ctx, -5, 0, 10, 18, 5);
    ctx.fill();
    ctx.stroke();
    // Luva branca brilhante estilo herói clássico
    ctx.fillStyle = PALETTE.white;
    ctx.beginPath();
    ctx.arc(0, 18, 6.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    ctx.restore();
    ctx.globalAlpha = 1;
  }

  /**
   * Gera um avatar DataURL do herói para exibir na seleção e no ranking.
   */
  const avatarCache = {};
  function getHeroAvatar(heroId) {
    if (avatarCache[heroId]) return avatarCache[heroId];
    const c = document.createElement('canvas');
    c.width = 112;
    c.height = 112;
    const ctx = c.getContext('2d');
    ctx.fillStyle = heroId === 'maria_latinha' ? '#FFFDE8' : '#EEF2D5';
    ctx.beginPath();
    ctx.arc(56, 56, 52, 0, Math.PI * 2);
    ctx.fill();
    ctx.lineWidth = 5;
    ctx.strokeStyle = heroId === 'maria_latinha' ? PALETTE.orange : PALETTE.greenDark;
    ctx.stroke();
    drawHero(ctx, heroId, 28, 18, 54, 84, { animTime: 0.15, isJumping: true });
    avatarCache[heroId] = c.toDataURL('image/png');
    return avatarCache[heroId];
  }

  /**
   * Desenha itens recicláveis (+10 pts): papel, pet, plastico, vidro, latinha.
   */
  function drawCollectible(ctx, type, x, y, size, animTime) {
    const bob = Math.sin(animTime * 5 + x * 0.05) * 4;
    ctx.save();
    ctx.translate(x + size / 2, y + size / 2 + bob);

    // Aura luminosa lima
    const grad = ctx.createRadialGradient(0, 0, 4, 0, 0, size * 0.72);
    grad.addColorStop(0, 'rgba(200, 206, 74, 0.65)');
    grad.addColorStop(1, 'rgba(200, 206, 74, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(0, 0, size * 0.72, 0, Math.PI * 2);
    ctx.fill();

    // Base circular creme com contorno verde-escuro
    ctx.fillStyle = PALETTE.cream;
    ctx.strokeStyle = PALETTE.greenDark;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(0, 0, size * 0.44, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    if (type === 'papel') {
      // Caixa de papelão / pilha de papel
      ctx.fillStyle = '#D7A86E';
      ctx.strokeStyle = '#6E4720';
      ctx.lineWidth = 2;
      roundRect(ctx, -11, -9, 22, 18, 3);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#F3D6A4';
      ctx.fillRect(-11, -3, 22, 4);
      ctx.fillStyle = '#2563EB';
      ctx.fillRect(-4, -9, 8, 6);
    } else if (type === 'pet') {
      // Garrafa PET azul translúcida
      ctx.fillStyle = '#38BDF8';
      ctx.strokeStyle = '#0369A1';
      ctx.lineWidth = 2;
      roundRect(ctx, -7, -6, 14, 19, 5);
      ctx.fill();
      ctx.stroke();
      // Gargalo e tampa
      ctx.fillStyle = '#0284C7';
      ctx.fillRect(-4, -12, 8, 6);
      ctx.fillStyle = PALETTE.orange;
      ctx.fillRect(-4.5, -14, 9, 4);
      // Rótulo
      ctx.fillStyle = PALETTE.cream;
      ctx.fillRect(-6, 0, 12, 6);
    } else if (type === 'plastico') {
      // Embalagem plástica limpa
      ctx.fillStyle = PALETTE.orange;
      ctx.strokeStyle = PALETTE.greenDark;
      ctx.lineWidth = 2;
      roundRect(ctx, -9, -7, 18, 18, 5);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = PALETTE.lime;
      ctx.fillRect(-5, -12, 10, 5);
      ctx.fillStyle = PALETTE.cream;
      ctx.fillRect(-6, -1, 12, 5);
    } else if (type === 'vidro') {
      // Garrafa de vidro verde
      ctx.fillStyle = '#2E7D32';
      ctx.strokeStyle = '#1B4332';
      ctx.lineWidth = 2;
      roundRect(ctx, -7, -3, 14, 16, 4);
      ctx.fill();
      ctx.stroke();
      ctx.fillRect(-3.5, -13, 7, 11);
      // Brilho
      ctx.strokeStyle = '#A7F3D0';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-3, 0);
      ctx.lineTo(-3, 9);
      ctx.stroke();
    } else {
      // Latinha de alumínio
      ctx.fillStyle = '#E2E8F0';
      ctx.strokeStyle = '#475569';
      ctx.lineWidth = 2;
      roundRect(ctx, -8, -11, 16, 22, 4);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = PALETTE.indigo;
      ctx.fillRect(-8, -4, 16, 8);
      ctx.fillStyle = PALETTE.lime;
      ctx.fillRect(-5, -1, 10, 2.5);
    }

    ctx.restore();
  }

  /**
   * Desenha itens NÃO recicláveis / obstáculos (-1 vida):
   * comida, guardanapo, isopor, pilha, rejeito. (Zero pneu!)
   */
  function drawObstacle(ctx, type, x, y, size, animTime) {
    const pulse = 1 + Math.sin(animTime * 8) * 0.04;
    ctx.save();
    ctx.translate(x + size / 2, y + size / 2);
    ctx.scale(pulse, pulse);

    // Halos de alerta sutil
    ctx.fillStyle = 'rgba(229, 57, 53, 0.22)';
    ctx.beginPath();
    ctx.arc(0, 0, size * 0.56, 0, Math.PI * 2);
    ctx.fill();

    // Base escura com borda de alerta
    ctx.fillStyle = '#2B1F1E';
    ctx.strokeStyle = PALETTE.danger;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.arc(0, 0, size * 0.44, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    if (type === 'comida') {
      // Resto de maçã / orgânico
      ctx.fillStyle = '#EF4444';
      ctx.beginPath();
      ctx.ellipse(0, -8, 9, 4.5, 0, 0, Math.PI * 2);
      ctx.ellipse(0, 8, 9, 4.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#FEF3C7';
      ctx.fillRect(-3.5, -7, 7, 14);
      ctx.strokeStyle = '#78350F';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, -12);
      ctx.lineTo(2, -16);
      ctx.stroke();
    } else if (type === 'guardanapo') {
      // Guardanapo sujo amassado
      ctx.fillStyle = '#E5E7EB';
      ctx.beginPath();
      ctx.moveTo(-10, -4);
      ctx.lineTo(-4, -11);
      ctx.lineTo(8, -8);
      ctx.lineTo(11, 5);
      ctx.lineTo(0, 11);
      ctx.lineTo(-11, 6);
      ctx.closePath();
      ctx.fill();
      // Manchas de café/gordura
      ctx.fillStyle = '#92400E';
      ctx.beginPath();
      ctx.arc(-2, -1, 4.5, 0, Math.PI * 2);
      ctx.arc(4, 4, 3, 0, Math.PI * 2);
      ctx.fill();
    } else if (type === 'isopor') {
      // Bandeja de isopor sujo
      ctx.fillStyle = '#F8FAFC';
      ctx.strokeStyle = '#94A3B8';
      ctx.lineWidth = 1.8;
      roundRect(ctx, -12, -8, 24, 16, 4);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#B45309';
      ctx.beginPath();
      ctx.ellipse(1, 0, 6, 4, 0.3, 0, Math.PI * 2);
      ctx.fill();
    } else if (type === 'pilha') {
      // Pilha / bateria (coleta especial!)
      ctx.fillStyle = '#111827';
      ctx.strokeStyle = '#F59E0B';
      ctx.lineWidth = 2;
      roundRect(ctx, -8, -10, 16, 21, 3);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#F59E0B';
      ctx.fillRect(-4, -14, 8, 4);
      // Raio
      ctx.fillStyle = '#FBBF24';
      ctx.beginPath();
      ctx.moveTo(1, -6);
      ctx.lineTo(-4, 1);
      ctx.lineTo(0, 1);
      ctx.lineTo(-1, 8);
      ctx.lineTo(5, -1);
      ctx.lineTo(1, -1);
      ctx.closePath();
      ctx.fill();
    } else {
      // Saco de rejeito
      ctx.fillStyle = '#374151';
      ctx.strokeStyle = '#9CA3AF';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.ellipse(0, 3, 11, 11, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#EF4444';
      ctx.fillRect(-5, -9, 10, 4);
      // X de rejeito
      ctx.strokeStyle = '#F87171';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(-4, -1);
      ctx.lineTo(4, 7);
      ctx.moveTo(4, -1);
      ctx.lineTo(-4, 7);
      ctx.stroke();
    }

    ctx.restore();
  }

  /**
   * Desenha o Super Chefão do Desperdício (montanha de rejeito animada, arte própria).
   */
  function drawBoss(ctx, x, y, w, h, animTime, hitFlash, stunned) {
    ctx.save();
    const wobble = Math.sin(animTime * 5) * 5;
    ctx.translate(x + w / 2, y + h);

    if (hitFlash > 0) {
      ctx.filter = 'brightness(1.8)';
    }

    // Sombra pesada
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath();
    ctx.ellipse(0, -4, w * 0.52, 12, 0, 0, Math.PI * 2);
    ctx.fill();

    // Corpo principal (montanha irregular de rejeitos)
    ctx.fillStyle = '#332A2E';
    ctx.strokeStyle = PALETTE.orange;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(-w * 0.48, -8);
    ctx.quadraticCurveTo(-w * 0.52, -h * 0.5, -w * 0.34, -h * 0.78 + wobble);
    ctx.quadraticCurveTo(-w * 0.1, -h * 1.02 + wobble, 0, -h * 0.94 + wobble);
    ctx.quadraticCurveTo(w * 0.25, -h * 1.02 + wobble, w * 0.38, -h * 0.72 + wobble);
    ctx.quadraticCurveTo(w * 0.52, -h * 0.4, w * 0.48, -8);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Texturas de sacos/manchas no corpo
    ctx.fillStyle = '#4B3E44';
    ctx.beginPath();
    ctx.arc(-28, -45, 22, 0, Math.PI * 2);
    ctx.arc(26, -38, 24, 0, Math.PI * 2);
    ctx.arc(0, -78 + wobble, 26, 0, Math.PI * 2);
    ctx.fill();

    // Olhos brilhantes bravos (ou X quando atordoado)
    ctx.save();
    ctx.translate(-8, -h * 0.58 + wobble);
    if (stunned > 0) {
      ctx.strokeStyle = PALETTE.lime;
      ctx.lineWidth = 4;
      [-18, 18].forEach((ex) => {
        ctx.beginPath();
        ctx.moveTo(ex - 7, -7);
        ctx.lineTo(ex + 7, 7);
        ctx.moveTo(ex + 7, -7);
        ctx.lineTo(ex - 7, 7);
        ctx.stroke();
      });
    } else {
      ctx.fillStyle = PALETTE.orange;
      ctx.beginPath();
      ctx.arc(-18, 0, 10, 0, Math.PI * 2);
      ctx.arc(18, 0, 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = PALETTE.cream;
      ctx.beginPath();
      ctx.arc(-20, 0, 4, 0, Math.PI * 2);
      ctx.arc(16, 0, 4, 0, Math.PI * 2);
      ctx.fill();
      // Sobrancelhas bravas
      ctx.strokeStyle = '#111';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(-30, -14);
      ctx.lineTo(-8, -6);
      ctx.moveTo(30, -14);
      ctx.lineTo(8, -6);
      ctx.stroke();
    }

    // Boca zigue-zague
    ctx.strokeStyle = PALETTE.lime;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(-24, 24);
    ctx.lineTo(-12, 16);
    ctx.lineTo(0, 26);
    ctx.lineTo(12, 16);
    ctx.lineTo(24, 24);
    ctx.stroke();
    ctx.restore();

    // Braço que arremessa
    const armAngle = Math.sin(animTime * 6.5) * 0.45;
    ctx.save();
    ctx.translate(-w * 0.36, -h * 0.52);
    ctx.rotate(armAngle);
    ctx.fillStyle = '#3F3439';
    ctx.strokeStyle = PALETTE.orange;
    ctx.lineWidth = 3;
    roundRect(ctx, -32, -10, 36, 20, 10);
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    ctx.restore();
  }

  /**
   * Cenários parallax próprios para cada fase + arena do Chefão.
   */
  function drawBackground(ctx, bgType, width, height, groundY, scrollX) {
    if (bgType === 'sede') {
      // Fase 1: A Sede (Av. dos Alpes) — céu creme/ensolarado, prédio moderno, árvores
      const sky = ctx.createLinearGradient(0, 0, 0, groundY);
      sky.addColorStop(0, '#FFFDE8');
      sky.addColorStop(1, '#E8F3D6');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, width, groundY);

      // Sol estilizado laranja
      ctx.fillStyle = 'rgba(250, 85, 29, 0.22)';
      ctx.beginPath();
      ctx.arc(width - 120, 90, 56, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = PALETTE.orange;
      ctx.beginPath();
      ctx.arc(width - 120, 90, 34, 0, Math.PI * 2);
      ctx.fill();

      // Fachadas da sede em parallax lento
      const bOffset = -(scrollX * 0.2) % 340;
      for (let bx = bOffset - 340; bx < width + 340; bx += 340) {
        ctx.fillStyle = '#DCE5CC';
        roundRect(ctx, bx + 20, groundY - 190, 170, 190, 8);
        ctx.fill();
        ctx.fillStyle = PALETTE.greenDark;
        ctx.fillRect(bx + 20, groundY - 190, 170, 16);
        // Janelas
        ctx.fillStyle = '#9BB8A0';
        for (let r = 0; r < 3; r++) {
          for (let c = 0; c < 4; c++) {
            ctx.fillRect(bx + 36 + c * 36, groundY - 156 + r * 44, 24, 28);
          }
        }
        // Árvore de Goiânia
        ctx.fillStyle = '#6B4E37';
        ctx.fillRect(bx + 245, groundY - 76, 14, 76);
        ctx.fillStyle = PALETTE.greenMid;
        ctx.beginPath();
        ctx.arc(bx + 252, groundY - 96, 36, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = PALETTE.lime;
        ctx.beginPath();
        ctx.arc(bx + 264, groundY - 106, 18, 0, Math.PI * 2);
        ctx.fill();
      }

      // Calçada permeável da sede
      ctx.fillStyle = PALETTE.greenDark;
      ctx.fillRect(0, groundY, width, height - groundY);
      ctx.fillStyle = PALETTE.lime;
      ctx.fillRect(0, groundY, width, 6);
      const tileOffset = -(scrollX % 64);
      ctx.fillStyle = 'rgba(255,253,232,0.14)';
      for (let tx = tileOffset; tx < width + 64; tx += 64) {
        ctx.fillRect(tx, groundY + 18, 36, 10);
      }
    } else if (bgType === 'caminho') {
      // Fase 2: O Caminho da Coleta — avenida de Goiânia com ipês e horizonte
      const sky = ctx.createLinearGradient(0, 0, 0, groundY);
      sky.addColorStop(0, '#FFE8D6');
      sky.addColorStop(1, '#FFFDE8');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, width, groundY);

      // Skyline suave azul-índigo
      const sOffset = -(scrollX * 0.15) % 280;
      ctx.fillStyle = 'rgba(27, 25, 140, 0.12)';
      for (let sx = sOffset - 280; sx < width + 280; sx += 280) {
        ctx.fillRect(sx + 10, groundY - 140, 60, 140);
        ctx.fillRect(sx + 80, groundY - 210, 75, 210);
        ctx.fillRect(sx + 170, groundY - 165, 90, 165);
      }

      // Postes e Ipês amarelos/lima em parallax médio
      const pOffset = -(scrollX * 0.35) % 260;
      for (let px = pOffset - 260; px < width + 260; px += 260) {
        // Ipê
        ctx.fillStyle = '#5C4033';
        ctx.fillRect(px + 48, groundY - 82, 12, 82);
        ctx.fillStyle = PALETTE.lime;
        ctx.beginPath();
        ctx.arc(px + 54, groundY - 102, 34, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = PALETTE.orange;
        ctx.beginPath();
        ctx.arc(px + 40, groundY - 94, 16, 0, Math.PI * 2);
        ctx.fill();

        // Poste
        ctx.fillStyle = '#374151';
        ctx.fillRect(px + 185, groundY - 150, 6, 150);
        ctx.fillRect(px + 185, groundY - 150, 26, 5);
        ctx.fillStyle = PALETTE.cream;
        ctx.fillRect(px + 202, groundY - 145, 10, 5);
      }

      // Asfalto com faixa tracejada
      ctx.fillStyle = '#24292F';
      ctx.fillRect(0, groundY, width, height - groundY);
      ctx.fillStyle = PALETTE.orange;
      ctx.fillRect(0, groundY, width, 6);
      const dashOffset = -(scrollX % 90);
      ctx.fillStyle = PALETTE.lime;
      for (let dx = dashOffset; dx < width + 90; dx += 90) {
        ctx.fillRect(dx, groundY + 30, 48, 8);
      }
    } else if (bgType === 'galpao') {
      // Fase 3: O Galpão Beija-Flor — estrutura metálica, big-bags, faixa da cooperativa
      const bg = ctx.createLinearGradient(0, 0, 0, groundY);
      bg.addColorStop(0, '#273E24');
      bg.addColorStop(1, '#3B5C36');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, width, groundY);

      // Treliça do telhado
      const tOffset = -(scrollX * 0.25) % 160;
      ctx.strokeStyle = 'rgba(200, 206, 74, 0.28)';
      ctx.lineWidth = 3;
      for (let tx = tOffset - 160; tx < width + 160; tx += 160) {
        ctx.beginPath();
        ctx.moveTo(tx, 48);
        ctx.lineTo(tx + 80, 12);
        ctx.lineTo(tx + 160, 48);
        ctx.stroke();
        // Pilares
        ctx.fillStyle = 'rgba(255, 253, 232, 0.1)';
        ctx.fillRect(tx + 72, 48, 16, groundY - 48);
      }

      // Big-bags de recicláveis no fundo
      const bagOffset = -(scrollX * 0.35) % 280;
      for (let bx = bagOffset - 280; bx < width + 280; bx += 280) {
        ctx.fillStyle = '#E6E2C3';
        roundRect(ctx, bx + 20, groundY - 92, 76, 92, 10);
        ctx.fill();
        ctx.fillStyle = PALETTE.orange;
        ctx.fillRect(bx + 20, groundY - 62, 76, 12);

        ctx.fillStyle = '#D5E0C5';
        roundRect(ctx, bx + 115, groundY - 78, 70, 78, 10);
        ctx.fill();
        ctx.fillStyle = PALETTE.indigo;
        ctx.fillRect(bx + 115, groundY - 52, 70, 10);
      }

      // Esteira / piso do galpão
      ctx.fillStyle = '#1B2B19';
      ctx.fillRect(0, groundY, width, height - groundY);
      ctx.fillStyle = PALETTE.lime;
      ctx.fillRect(0, groundY, width, 7);
      const rollerOffset = -(scrollX % 50);
      ctx.fillStyle = PALETTE.orange;
      for (let rx = rollerOffset; rx < width + 50; rx += 50) {
        ctx.beginPath();
        ctx.arc(rx, groundY + 26, 7, 0, Math.PI * 2);
        ctx.fill();
      }
    } else {
      // Arena do Super Chefão — céu dramático azul-índigo e laranja
      const bg = ctx.createLinearGradient(0, 0, 0, groundY);
      bg.addColorStop(0, PALETTE.indigo);
      bg.addColorStop(0.65, '#3E1C5A');
      bg.addColorStop(1, '#FA551D');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, width, groundY);

      // Holofotes animados
      ctx.save();
      ctx.globalAlpha = 0.14;
      ctx.fillStyle = PALETTE.lime;
      ctx.beginPath();
      ctx.moveTo(140, groundY);
      ctx.lineTo(280, 0);
      ctx.lineTo(390, 0);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(width - 140, groundY);
      ctx.lineTo(width - 360, 0);
      ctx.lineTo(width - 240, 0);
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      // Piso da arena
      ctx.fillStyle = PALETTE.greenDark;
      ctx.fillRect(0, groundY, width, height - groundY);
      ctx.fillStyle = PALETTE.orange;
      ctx.fillRect(0, groundY, width, 7);
    }
  }

  return {
    PALETTE,
    drawHero,
    getHeroAvatar,
    drawCollectible,
    drawObstacle,
    drawBoss,
    drawBackground,
  };
})();
