/**
 * Configuração central — Missão Recicla: Localiza Urbanismo
 * Edite este arquivo para atualizar a lista de áreas ou as chaves públicas do Supabase.
 * NUNCA coloque senhas administrativas neste arquivo público (a validação é 100% no servidor).
 */
window.GAME_CONFIG = {
  title: 'Missão Recicla: Localiza Urbanismo',
  subtitle: 'Programa Localiza Recicla · CicloTrash',

  // =========================================================================
  // ÁREAS DE TRABALHO (LISTA PROVISÓRIA)
  // Assim que a Localiza confirmar a lista oficial de áreas, basta editar abaixo.
  // Mantenha "Outra" como última opção.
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
      tagline: 'Ágil na coleta e craque na separação!',
    },
    maria_latinha: {
      id: 'maria_latinha',
      name: 'Coletora',
      role: 'Coletora',
      tagline: 'Olho vivo para nenhum reciclável escapar!',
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
      highlight: '68 COLETAS EM 3 ANOS',
      text: 'Constância que transforma: foram 68 coletas registradas no Programa Localiza Recicla em três anos de parceria.',
    },
    {
      highlight: '7.840,3 KG DESVIADOS DO ATERRO',
      text: 'Mais de 6,8 toneladas de recicláveis (6.770,3 kg) + 1.070 kg de pneus = 7.840,3 kg desviados do aterro!',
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
      text: '100% dos recicláveis viram trabalho formalizado e renda estimada de R$ 1.354,06 para os cooperados da Cooperativa Beija-Flor.',
    },
    {
      highlight: '19,3 ÁRVORES E SELO AMMA',
      text: 'Equivalente a 19,3 árvores preservadas e Selo de Sustentabilidade da AMMA Goiânia, renovado e válido até 2029.',
    },
  ],

  // =========================================================================
  // FASES DO JOGO (3 fases de 42-50s com trechos temáticos + Super Chefão em 3 atos)
  // =========================================================================
  phases: [
    {
      id: 1,
      name: 'Fase 1: A Sede',
      location: 'Av. dos Alpes · Goiânia',
      theme: 'Separação na fonte e acondicionamento',
      durationSec: 42,
      speed: 235,
      bgType: 'sede',
      subZones: ['Fachada da Sede', 'Calçada da Sede', 'Estação de Recicláveis'],
      fixedQuestionId: 1,
    },
    {
      id: 2,
      name: 'Fase 2: O Caminho da Coleta',
      location: 'Trajeto quinzenal até o galpão',
      theme: 'Logística quinzenal — 68 coletas em 3 anos',
      durationSec: 46,
      speed: 255,
      bgType: 'caminho',
      subZones: ['Avenida ao Entardecer', 'Rota da Coleta', 'Chegada do Caminhão'],
      fixedQuestionId: 2,
    },
    {
      id: 3,
      name: 'Fase 3: O Galpão Beija-Flor',
      location: 'Cooperativa Beija-Flor',
      theme: 'Triagem, prensa e geração de renda',
      durationSec: 50,
      speed: 270,
      bgType: 'galpao',
      subZones: ['Triagem & Esteira', 'Triagem de Fardos', 'Prensa & Expedição'],
      fixedQuestionId: 3,
    },
  ],

  boss: {
    name: 'Super Chefão do Desperdício',
    subtitle: 'Capture o reciclável e lance de volta em 3 atos!',
    durationSec: 60,
    hitsToWin: 7,
  },

  // =========================================================================
  // BANCO OFICIAL DE 16 PERGUNTAS (banco-perguntas-quiz-localiza.md)
  // =========================================================================
  quizBank: [
    {
      id: 1,
      tema: 'Fase 1 — A Sede',
      pergunta: 'Onde vai o copo descartável sujo de café?',
      alternativas: [
        'No reciclável, porque é plástico',
        'No rejeito/orgânico, porque está contaminado',
        'Na pia, depois de lavar bem',
      ],
      correta: 1,
      feedback: 'Isso! Material sujo contamina o reciclável. Copo usado vai para o rejeito — melhor ainda: caneca reutilizável.',
    },
    {
      id: 2,
      tema: 'Fase 2 — O Caminho da Coleta',
      pergunta: 'De quanto em quanto tempo a coleta do Localiza Recicla passa na sede?',
      alternativas: [
        'Toda semana',
        'A cada 15 dias',
        'Uma vez por mês',
      ],
      correta: 1,
      feedback: 'Quinzenal! Foram 68 coletas em três anos de programa.',
    },
    {
      id: 3,
      tema: 'Fase 3 — O Galpão Beija-Flor',
      pergunta: 'Para onde vai o dinheiro da venda do material reciclável coletado?',
      alternativas: [
        'Para o aterro sanitário',
        'Para a renda dos cooperados da Beija-Flor',
        'Para a prefeitura',
      ],
      correta: 1,
      feedback: 'Isso! 100% do material vira renda para os cooperados que fazem a triagem.',
    },
    {
      id: 4,
      tema: 'Pilhas e baterias',
      pergunta: 'Pilha usada vai para onde?',
      alternativas: [
        'No reciclável comum',
        'No lixo orgânico',
        'Em ponto de coleta especial',
      ],
      correta: 2,
      feedback: 'Isso! Pilha vai para coleta especial, nunca no reciclável comum.',
    },
    {
      id: 5,
      tema: 'Vidro quebrado',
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
      id: 6,
      tema: 'Papelão molhado',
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
      id: 7,
      tema: 'Latinha',
      pergunta: 'Antes de descartar a latinha de alumínio, o ideal é:',
      alternativas: [
        'Amassar e jogar no orgânico',
        'Esvaziar e colocar no reciclável',
        'Lavar com detergente e secar no sol',
      ],
      correta: 1,
      feedback: 'Esvaziou, reciclável. Não precisa lavar — só não deixar resto dentro.',
    },
    {
      id: 8,
      tema: 'Óleo de cozinha',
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
      id: 9,
      tema: 'Separação em casa',
      pergunta: 'Qual é o mínimo para separar em casa e já ajudar muito?',
      alternativas: [
        'Separar por cor de lixeira, 5 sacos',
        'Dois sacos: reciclável seco e o resto',
        'Não separar, a cooperativa resolve',
      ],
      correta: 1,
      feedback: 'Dois sacos já mudam o jogo: reciclável seco de um lado, resto do outro.',
    },
    {
      id: 10,
      tema: 'Eletrônicos',
      pergunta: 'Celular velho e carregador quebrado são:',
      alternativas: [
        'Reciclável comum',
        'Lixo eletrônico, com coleta específica',
        'Rejeito de aterro',
      ],
      correta: 1,
      feedback: 'Eletrônico tem metal valioso e componente perigoso: coleta específica.',
    },
    {
      id: 11,
      tema: 'Impressão',
      pergunta: 'Antes de imprimir um documento no trabalho, a atitude mais sustentável é:',
      alternativas: [
        'Imprimir frente e verso sempre',
        'Perguntar: precisa mesmo imprimir?',
        'Imprimir em papel reciclado, várias cópias',
      ],
      correta: 1,
      feedback: 'A folha mais sustentável é a que não foi impressa.',
    },
    {
      id: 12,
      tema: 'Contaminação',
      pergunta: 'Um resto de comida dentro do saco de reciclável pode:',
      alternativas: [
        'Não fazer diferença',
        'Contaminar o saco inteiro e mandar tudo para o aterro',
        'Ajudar a compostagem',
      ],
      correta: 1,
      feedback: 'Um item sujo pode condenar o saco todo. Reciclável vai seco e limpo de resto.',
    },
    {
      id: 13,
      tema: 'Garrafa PET',
      pergunta: 'Garrafa PET vazia: tampa vai junto?',
      alternativas: [
        'Não, tampa é rejeito',
        'Sim, pode ir com a tampa no reciclável',
        'Só sem o rótulo',
      ],
      correta: 1,
      feedback: 'Pode ir com tampa. O importante é estar vazia.',
    },
    {
      id: 14,
      tema: 'Consumo',
      pergunta: 'Na ordem dos 3 R, o que vem primeiro?',
      alternativas: [
        'Reciclar',
        'Reutilizar',
        'Reduzir',
      ],
      correta: 2,
      feedback: 'Reduzir, reutilizar e só então reciclar. Reciclar é o último passo, não o primeiro.',
    },
    {
      id: 15,
      tema: 'Orgânico',
      pergunta: 'Casca de banana e resto de fruta são:',
      alternativas: [
        'Reciclável',
        'Orgânico — viram compostagem',
        'Rejeito perigoso',
      ],
      correta: 1,
      feedback: 'Orgânico vira adubo na compostagem, não precisa ir para o aterro.',
    },
    {
      id: 16,
      tema: 'Descarte consciente',
      pergunta: 'Qual destes NÃO é reciclável comum?',
      alternativas: [
        'Latinha de alumínio',
        'Guardanapo sujo',
        'Garrafa PET',
      ],
      correta: 1,
      feedback: 'Guardanapo sujo é rejeito e contamina o papel reciclável.',
    },
  ],

  // Teto de pontos coletáveis por fase (anti-farm)
  maxPhaseScore: 700,

  // =========================================================================
  // BACKEND SUPABASE (Ranking online compartilhado + Admin protegido no servidor)
  // Preencha url e anonKey do projeto Supabase (veja supabase-schema.sql).
  // =========================================================================
  supabase: {
    url: '',       // Ex: 'https://SEU-PROJETO.supabase.co'
    anonKey: '',   // Ex: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...'
  },
};
