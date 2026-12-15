/**
 * Configuração central — Missão Recicla: Localiza Urbanismo (Rodada 8)
 * Fases maiores (60/65/70s), Checkpoint na metade, curva de velocidade/dificuldade explícita,
 * 3 frações (Reciclável +20, Orgânico +10 + Compostagem, Rejeito), Super Pulo,
 * Chefão Cabo de Guerra (85s / 10 segmentos = 20 meios-pontos), fim de fase manual
 * e números oficiais confirmados 14/12/2026.
 * NUNCA coloque senhas administrativas neste arquivo público (validação 100% no servidor).
 */
window.GAME_CONFIG = {
  title: 'Missão Recicla: Localiza Urbanismo',
  subtitle: 'Programa Localiza Recicla · CicloTrash',

  // =========================================================================
  // ÁREAS DE TRABALHO (LISTA PROVISÓRIA — mantenha "Outra" por último)
  // =========================================================================
  areas: [
    'Administrativo',
    'Comercial',
    'Engenharia e Projetos',
    'Financeiro',
    'Jurídico',
    'Marketing',
    'Operações e Obras',
    'Pessoas / RH',
    'TI',
    'Outra',
  ],

  // =========================================================================
  // AVATARES ESCOLHÍVEIS (o nome exibido no jogo é sempre o nome do colaborador!)
  // =========================================================================
  heroes: {
    ze_coleta: {
      id: 'ze_coleta',
      name: 'Coletor',
      role: 'Coletor',
      tagline: 'Ágil na coleta e craque nas 3 frações!',
    },
    maria_latinha: {
      id: 'maria_latinha',
      name: 'Coletora',
      role: 'Coletora',
      tagline: 'Olho vivo para nenhum reciclável ou orgânico escapar!',
    },
  },

  // =========================================================================
  // DADOS REAIS DO PROGRAMA (Relatório Localiza Recicla — confirmação Beija-Flor 14/12/2026)
  // NÃO ALTERAR OS NÚMEROS OFICIAIS:
  // 68 coletas | 7.840,3 kg desviados | 6.770,3 kg recicláveis (+ 1.070 kg pneus)
  // 12,93 t CO₂e | 41.021 kWh | R$ 1.354,06 | 19,3 árvores | ~273 residências
  // (Nenhuma etapa ou item de pneu no jogo — pneus entram apenas no total desviado.)
  // =========================================================================
  impactFacts: [
    {
      highlight: '7.840,3 KG DESVIADOS DO ATERRO',
      text: 'Foram 6.770,3 kg de recicláveis (+ 1.070 kg de pneus) = 7.840,3 kg desviados do aterro em 68 coletas!',
    },
    {
      highlight: '68 COLETAS EM 3 ANOS',
      text: 'Constância que transforma: foram 68 coletas registradas no Programa Localiza Recicla, somando 6.770,3 kg de recicláveis destinados à cooperativa.',
    },
    {
      highlight: '12,93 t DE CO₂e EVITADAS',
      text: 'Reciclar reduz emissões na origem: a equipe evitou 12,93 toneladas de CO₂ equivalente (19,3 árvores equivalentes).',
    },
    {
      highlight: '41.021 kWh ECONOMIZADOS',
      text: 'Energia suficiente para abastecer cerca de 273 residências por um mês inteiro!',
    },
    {
      highlight: 'R$ 1.354,06 À COOPERATIVA BEIJA-FLOR',
      text: '100% dos 6.770,3 kg de recicláveis viraram trabalho formalizado e renda estimada de R$ 1.354,06 para os cooperados da Cooperativa Beija-Flor.',
    },
    {
      highlight: '19,3 ÁRVORES E SELO AMMA',
      text: 'Equivalente a 19,3 árvores preservadas e Selo de Sustentabilidade da AMMA Goiânia, renovado e válido até 2029.',
    },
  ],

  // =========================================================================
  // FASES DO JOGO — Rodada 8: 60s / 65s / 70s com curva explícita + checkpoint na metade
  // =========================================================================
  phases: [
    {
      id: 1,
      name: 'Fase 1: A Sede',
      location: 'Av. dos Alpes · Goiânia',
      theme: 'As 3 frações: reciclável, orgânico e rejeito',
      durationSec: 60,
      speed: 235,
      speedMultStart: 1.00,
      speedMultEnd: 1.25,
      speedMultPostCp: 1.08,
      hazardIntervalStart: 4.0,
      hazardIntervalEnd: 2.5,
      bgType: 'sede',
      quizFraction: 'reciclavel',
      subZones: ['Fachada da Sede', 'Estação de Recicláveis', 'Pátio Interno & Convivência'],
    },
    {
      id: 2,
      name: 'Fase 2: O Caminho da Coleta',
      location: 'Trajeto quinzenal até o galpão',
      theme: 'Logística quinzenal — 68 coletas e 6.770,3 kg recicláveis',
      durationSec: 65,
      speed: 235,
      speedMultStart: 1.10,
      speedMultEnd: 1.40,
      speedMultPostCp: 1.16,
      hazardIntervalStart: 3.5,
      hazardIntervalEnd: 2.2,
      bgType: 'caminho',
      quizFraction: 'organico',
      subZones: ['Av. dos Alpes', 'Ponto de Coleta do Bairro', 'Chegada à Cooperativa'],
    },
    {
      id: 3,
      name: 'Fase 3: O Galpão Beija-Flor',
      location: 'Cooperativa Beija-Flor',
      theme: 'Triagem, prensa e geração de renda',
      durationSec: 70,
      speed: 235,
      speedMultStart: 1.20,
      speedMultEnd: 1.55,
      speedMultPostCp: 1.24,
      hazardIntervalStart: 3.1,
      hazardIntervalEnd: 2.05,
      bgType: 'galpao',
      quizFraction: 'rejeito',
      subZones: ['Recepção & Pesagem', 'Triagem por Material', 'Prensa & Expedição', 'Expedição Final · Fardos Prontos'],
    },
  ],

  boss: {
    name: 'Super Chefão do Desperdício',
    subtitle: 'Cabo de guerra! Reciclável encolhe o dobro — reduza a Montanha até caber no contêiner!',
    durationSec: 85,
    segments: 10,
    maxHalfPoints: 20, // 10 segmentos x 2 meios-pontos cada
  },

  // =========================================================================
  // BANCO OFICIAL REVISADO DAS 3 FRAÇÕES (Quiz 1=Reciclável, Quiz 2=Orgânico, Quiz 3=Rejeito)
  // =========================================================================
  quizBank: [
    // --- GRUPO RECICLÁVEL ---
    {
      id: 1,
      fracao: 'reciclavel',
      tema: 'Reciclável ♻️',
      pergunta: 'Latinha de alumínio vazia vai para onde?',
      alternativas: ['Reciclável ♻️', 'Orgânico 🍌', 'Rejeito ⚠️'],
      correta: 0,
      feedback: 'Isso! Alumínio recicla infinitas vezes e vira renda na cooperativa.',
    },
    {
      id: 2,
      fracao: 'reciclavel',
      tema: 'Reciclável ♻️',
      pergunta: 'Caixa de papelão seca e limpa é:',
      alternativas: ['Rejeito', 'Reciclável', 'Orgânico'],
      correta: 1,
      feedback: 'Papelão seco é reciclável. Molhado ou engordurado, vira rejeito.',
    },
    {
      id: 3,
      fracao: 'reciclavel',
      tema: 'Reciclável ♻️',
      pergunta: 'Garrafa PET vazia, com a tampa:',
      alternativas: ['Só sem tampa recicla', 'Pode ir com tampa no reciclável', 'É rejeito'],
      correta: 1,
      feedback: 'Pode ir com tampa. O importante é estar vazia.',
    },
    {
      id: 4,
      fracao: 'reciclavel',
      tema: 'Reciclável ♻️ · Vidro',
      pergunta: 'Quebrou um copo de vidro. Qual a atitude certa?',
      alternativas: [
        'Jogar solto no reciclável',
        'Embalar com cuidado (caixa ou papel grosso) e identificar',
        'Misturar com o orgânico',
      ],
      correta: 1,
      feedback: 'Vidro é 100% reciclável, mas precisa ir embalado para não machucar quem tria.',
    },
    {
      id: 5,
      fracao: 'reciclavel',
      tema: 'Reciclável ♻️ · Programa Localiza',
      pergunta: 'De quanto em quanto tempo a coleta do Localiza Recicla passa na sede?',
      alternativas: ['Toda semana', 'A cada 15 dias', 'Uma vez por mês'],
      correta: 1,
      feedback: 'Quinzenal! Foram 68 coletas e 6.770,3 kg de recicláveis em três anos de programa.',
    },
    {
      id: 6,
      fracao: 'reciclavel',
      tema: 'Reciclável ♻️ · Cooperativa Beija-Flor',
      pergunta: 'Para onde vai o dinheiro da venda do material reciclável coletado?',
      alternativas: [
        'Para o aterro sanitário',
        'Para a renda dos cooperados da Beija-Flor',
        'Para a prefeitura',
      ],
      correta: 1,
      feedback: 'Isso! 100% dos 6.770,3 kg de recicláveis viraram renda (R$ 1.354,06) para os cooperados.',
    },
    {
      id: 7,
      fracao: 'reciclavel',
      tema: 'Reciclável ♻️ · 3 R',
      pergunta: 'Na ordem dos 3 R, o que vem primeiro?',
      alternativas: ['Reciclar', 'Reutilizar', 'Reduzir'],
      correta: 2,
      feedback: 'Reduzir, reutilizar e só então reciclar. Reciclar é o último passo, não o primeiro.',
    },

    // --- GRUPO ORGÂNICO ---
    {
      id: 8,
      fracao: 'organico',
      tema: 'Orgânico 🍌',
      pergunta: 'Casca de banana e resto de fruta são:',
      alternativas: ['Reciclável', 'Orgânico — viram compostagem', 'Rejeito perigoso'],
      correta: 1,
      feedback: 'Orgânico vira adubo na compostagem, não precisa ir para o aterro.',
    },
    {
      id: 9,
      fracao: 'organico',
      tema: 'Orgânico 🍌',
      pergunta: 'Borra de café e casca de ovo podem ir para:',
      alternativas: ['Compostagem', 'Reciclável', 'Pia'],
      correta: 0,
      feedback: 'Isso! São orgânicos e alimentam a compostagem.',
    },
    {
      id: 10,
      fracao: 'organico',
      tema: 'Orgânico 🍌 · Separação',
      pergunta: 'Resto de comida misturado no saco de reciclável:',
      alternativas: [
        'Ajuda a reciclagem',
        'Contamina o saco e pode mandar tudo para o aterro',
        'Não faz diferença',
      ],
      correta: 1,
      feedback: 'Orgânico tem lugar próprio. No reciclável, ele contamina o material seco.',
    },

    // --- GRUPO REJEITO ---
    {
      id: 11,
      fracao: 'rejeito',
      tema: 'Rejeito ⚠️',
      pergunta: 'Guardanapo sujo de gordura é:',
      alternativas: ['Reciclável', 'Orgânico', 'Rejeito'],
      correta: 2,
      feedback: 'Papel sujo não recicla nem composta bem: é rejeito.',
    },
    {
      id: 12,
      fracao: 'rejeito',
      tema: 'Rejeito ⚠️',
      pergunta: 'Copo descartável sujo de café vai para:',
      alternativas: [
        'Reciclável, porque é plástico',
        'Rejeito, porque está contaminado',
        'Orgânico',
      ],
      correta: 1,
      feedback: 'Material sujo contamina o reciclável. Melhor ainda: caneca reutilizável.',
    },
    {
      id: 13,
      fracao: 'rejeito',
      tema: 'Rejeito ⚠️ · Coleta Especial',
      pergunta: 'Pilha e bateria usadas vão para:',
      alternativas: ['Reciclável comum', 'Orgânico', 'Ponto de coleta especial'],
      correta: 2,
      feedback: 'Pilha tem metal perigoso: nunca no reciclável comum nem no rejeito de casa.',
    },
    {
      id: 14,
      fracao: 'rejeito',
      tema: 'Rejeito ⚠️ · Papelão molhado',
      pergunta: 'Papelão encharcado de água ainda recicla?',
      alternativas: [
        'Sim, sem problema',
        'Não — molhado, ele perde a fibra e vira rejeito',
        'Só se for papelão novo',
      ],
      correta: 1,
      feedback: 'Papel e papelão precisam estar secos. Molhou, virou rejeito.',
    },
    {
      id: 15,
      fracao: 'rejeito',
      tema: 'Rejeito ⚠️ · Óleo de cozinha',
      pergunta: 'Óleo de fritura usado deve ir:',
      alternativas: [
        'Na pia, com água quente',
        'No vaso sanitário',
        'Em garrafa fechada, para ponto de coleta',
      ],
      correta: 2,
      feedback: 'Óleo na pia contamina a água. Garrafa fechada e ponto de coleta!',
    },
    {
      id: 16,
      fracao: 'rejeito',
      tema: 'Rejeito ⚠️ · Eletrônicos',
      pergunta: 'Celular velho e carregador quebrado são:',
      alternativas: [
        'Reciclável comum',
        'Lixo eletrônico, com coleta específica',
        'Rejeito de aterro',
      ],
      correta: 1,
      feedback: 'Eletrônico tem metal valioso e componente perigoso: coleta específica.',
    },
  ],

  // Meta diária e teto anti-farm calibrados para fases de 60/65/70s + Chefão 85s
  dailyGoal: 1500,
  maxPhaseScore: 1650,

  // =========================================================================
  // BACKEND SUPABASE (Ranking online compartilhado + Admin protegido no servidor)
  // Preencha url e anonKey do projeto Supabase (veja supabase-schema.sql).
  // =========================================================================
  supabase: {
    url: '',       // Ex: 'https://SEU-PROJETO.supabase.co'
    anonKey: '',   // Ex: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...'
  },
};
