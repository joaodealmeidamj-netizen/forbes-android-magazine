import type { ImageSource } from "expo-image";

export type Section = "Negócios" | "Dinheiro" | "Tecnologia";
export const sections: Section[] = ["Negócios", "Dinheiro", "Tecnologia"];

export type Story = {
  id: string;
  section: Section;
  title: string;
  deck: string;
  author: string;
  /** Minutes before now the story was published. */
  minutesAgo: number;
  readMinutes: number;
  image: ImageSource | number;
  body: string[];
};

/** Example stories: every name, company and figure here is invented. */
export const stories: Story[] = [
  {
    id: "sol-no-chao-de-fabrica",
    section: "Negócios",
    title: "A engenheira que pôs o sol no chão de fábrica",
    deck: "Helena Prado trocou um cargo de diretoria por um galpão em Campinas. Sete anos depois, a Solaris Norte fornece painéis para metade das indústrias do interior paulista.",
    author: "Marina Queiroz",
    minutesAgo: 48,
    readMinutes: 7,
    image: require("../assets/cover.jpg"),
    body: [
      "Quando Helena Prado pediu demissão, em 2019, o plano cabia em uma folha: fabricar no Brasil o que o país importava em contêineres. O galpão alugado em Campinas tinha goteiras, uma linha de montagem de segunda mão e doze funcionários.",
      "Hoje são 1.400 pessoas em três turnos. A Solaris Norte fechou o último ano com receita de R$ 2,1 bilhões e contratos assinados até 2029, puxados por indústrias que querem previsibilidade na conta de energia.",
      "O segredo, diz ela, nunca foi o painel. “Qualquer um monta um painel. O difícil é entregar na data, instalar sem parar a fábrica do cliente e estar lá quando algo quebra.” A empresa mantém equipes de manutenção a no máximo duas horas de cada cliente.",
      "O próximo passo é o mais arriscado: uma segunda fábrica, no Nordeste, para atender o mercado de usinas de grande porte. O investimento, de R$ 600 milhões, será o maior da história da companhia.",
      "Prado diz não ter pressa para abrir capital. “Bolsa é ferramenta, não troféu. Quando precisar da ferramenta, eu uso.”",
    ],
  },
  {
    id: "fintech-do-interior",
    section: "Dinheiro",
    title: "A fintech que cresceu longe da Faria Lima",
    deck: "Com sede em Ribeirão Preto, a Vereda atingiu 3 milhões de clientes emprestando para quem os bancos não enxergam.",
    author: "Caio Bittencourt",
    minutesAgo: 95,
    readMinutes: 5,
    image: require("../assets/a-fintech.jpg"),
    body: [
      "Os fundadores Davi Lacerda e Bianca Moura se conheceram em uma cooperativa de crédito rural. Foi lá que perceberam o tamanho do problema: produtores com safra garantida esperavam semanas por um empréstimo de capital de giro.",
      "A Vereda nasceu para resolver isso em horas. O modelo de análise usa notas fiscais, histórico de entrega e dados de clima, em vez de depender só do score tradicional.",
      "A inadimplência ficou em 2,3% no último trimestre, abaixo da média do setor. A empresa levantou R$ 480 milhões em sua rodada mais recente e diz que atingiu o ponto de equilíbrio em março.",
      "O desafio agora é crescer sem perder o que a tornou diferente. “Nosso gerente ainda conhece o cliente pelo nome”, diz Moura. “Isso não se escala com planilha.”",
    ],
  },
  {
    id: "chips-nacionais",
    section: "Tecnologia",
    title: "A aposta bilionária nos chips feitos no Brasil",
    deck: "Um consórcio de três empresas promete a primeira fábrica de semicondutores avançados do país até 2028.",
    author: "Rafael Tanaka",
    minutesAgo: 180,
    readMinutes: 6,
    image: require("../assets/a-chips.jpg"),
    body: [
      "O anúncio veio com números grandes: R$ 9 bilhões em investimento, 2.000 empregos diretos e uma planta em Minas Gerais capaz de produzir chips para a indústria automotiva.",
      "O consórcio Silício Sul reúne uma montadora, uma empresa de energia e um fundo de infraestrutura. A lógica é simples: garantir o fornecimento de um componente que parou linhas inteiras nos últimos anos.",
      "Especialistas ouvidos pela reportagem pedem cautela. Formar engenheiros leva tempo, e a concorrência asiática opera com escala incomparável.",
      "Ainda assim, o projeto já tem cliente: 40% da produção dos três primeiros anos está contratada.",
    ],
  },
  {
    id: "safra-recorde",
    section: "Negócios",
    title: "Safra recorde muda o mapa do agronegócio",
    deck: "Produtores do Centro-Oeste investem em armazéns próprios para não depender do frete na colheita.",
    author: "Luíza Camargo",
    minutesAgo: 320,
    readMinutes: 4,
    image: require("../assets/a-agro.jpg"),
    body: [
      "A colheita deste ano deve superar a anterior em 8%, segundo estimativas do setor. O gargalo deixou de ser a lavoura e passou a ser a estrada.",
      "Para escapar do frete caro no pico da safra, grupos como a Terra Alta estão construindo silos próprios. O investimento se paga em três colheitas, calcula a empresa.",
      "O movimento atrai fabricantes de equipamentos e bancos, que criaram linhas específicas para armazenagem.",
      "Quem guarda o grão escolhe a hora de vender. E, no agro, hora é margem.",
    ],
  },
  {
    id: "bolsa-pequenos",
    section: "Dinheiro",
    title: "O que os pequenos investidores estão comprando",
    deck: "Levantamento com 200 mil carteiras mostra a volta dos dividendos e a perda de fôlego das apostas de curto prazo.",
    author: "Caio Bittencourt",
    minutesAgo: 610,
    readMinutes: 5,
    image: require("../assets/a-bolsa.jpg"),
    body: [
      "Depois de dois anos perseguindo ações da moda, o investidor pessoa física voltou ao básico. Empresas que pagam dividendos regulares lideram as compras do trimestre.",
      "Energia, saneamento e bancos concentram 54% do dinheiro novo. Os papéis de crescimento acelerado, favoritos em 2024, perderam espaço.",
      "Para os analistas, é sinal de maturidade. “O investidor aprendeu que renda recorrente dorme melhor”, diz a estrategista Paula Rezende.",
      "O levantamento também mostra carteiras mais diversificadas: a média subiu de quatro para sete ativos.",
    ],
  },
  {
    id: "cafe-especial",
    section: "Negócios",
    title: "Como um torrador de bairro virou marca nacional",
    deck: "A Grão Mestre saiu de uma garagem em Belo Horizonte para 900 pontos de venda sem abrir mão da torra artesanal.",
    author: "Marina Queiroz",
    minutesAgo: 1500,
    readMinutes: 4,
    image: require("../assets/a-cafe.jpg"),
    body: [
      "Otávio Mendes torrava café nos fins de semana para os vizinhos. A fila na porta da garagem foi o primeiro estudo de mercado.",
      "A Grão Mestre cresceu comprando direto de 60 pequenos produtores, pagando acima da cotação em troca de exclusividade.",
      "O salto veio com as assinaturas: 85 mil clientes recebem café em casa todo mês, o que dá à empresa previsibilidade rara no varejo.",
      "Mendes ainda prova todos os lotes. “No dia em que eu parar de provar, a marca vira só uma embalagem.”",
    ],
  },
  {
    id: "data-centers",
    section: "Tecnologia",
    title: "A corrida pelos data centers chega ao Nordeste",
    deck: "Energia limpa e cabos submarinos transformam o litoral cearense em polo de infraestrutura digital.",
    author: "Rafael Tanaka",
    minutesAgo: 2900,
    readMinutes: 6,
    image: require("../assets/a-ia.jpg"),
    body: [
      "Três novos complexos de data centers foram anunciados no Ceará neste semestre, somando R$ 14 bilhões em investimentos.",
      "A atração é dupla: energia eólica e solar abundante e a chegada de cabos submarinos que ligam o estado à Europa e aos Estados Unidos.",
      "A demanda vem da inteligência artificial, que exige muito mais processamento do que os serviços de nuvem tradicionais.",
      "O desafio é a água para resfriamento. As empresas prometem sistemas de circuito fechado e reúso integral.",
    ],
  },
];

export function findStory(id: string | undefined): Story | undefined {
  return stories.find((s) => s.id === id);
}

/** "há 48 min", "há 3 h", "ontem", "há 2 dias". */
export function timeAgo(minutes: number): string {
  if (minutes < 60) return `há ${minutes} min`;
  if (minutes < 60 * 24) return `há ${Math.floor(minutes / 60)} h`;
  const days = Math.floor(minutes / (60 * 24));
  return days === 1 ? "ontem" : `há ${days} dias`;
}

export type RankingEntry = { name: string; detail: string; value: string };
export type Ranking = { id: string; short: string; title: string; note: string; entries: RankingEntry[] };

/** Example rankings: invented names and figures. */
export const rankings: Ranking[] = [
  {
    id: "fortunas",
    short: "Fortunas",
    title: "As maiores fortunas",
    note: "Patrimônio estimado",
    entries: [
      { name: "Augusto Villar", detail: "Mineração", value: "R$ 96,4 bi" },
      { name: "Regina Albuquerque", detail: "Bancos", value: "R$ 81,0 bi" },
      { name: "Henrique Sato", detail: "Papel e celulose", value: "R$ 64,7 bi" },
      { name: "Helena Prado", detail: "Energia solar", value: "R$ 38,2 bi" },
      { name: "Tomás Figueira", detail: "Varejo", value: "R$ 31,5 bi" },
      { name: "Clarice Nogueira", detail: "Saúde", value: "R$ 27,9 bi" },
      { name: "Otávio Mendes", detail: "Alimentos", value: "R$ 19,3 bi" },
      { name: "Ivone Castanho", detail: "Logística", value: "R$ 16,8 bi" },
    ],
  },
  {
    id: "empresas",
    short: "Empresas",
    title: "As empresas que mais crescem",
    note: "Crescimento da receita em 12 meses",
    entries: [
      { name: "Vereda", detail: "Crédito", value: "+212%" },
      { name: "Solaris Norte", detail: "Energia solar", value: "+148%" },
      { name: "Grão Mestre", detail: "Alimentos", value: "+121%" },
      { name: "Terra Alta", detail: "Agronegócio", value: "+96%" },
      { name: "Lume Saúde", detail: "Clínicas", value: "+84%" },
      { name: "Rota Sete", detail: "Logística", value: "+77%" },
      { name: "Silício Sul", detail: "Semicondutores", value: "+63%" },
      { name: "Porto Digital CE", detail: "Data centers", value: "+58%" },
    ],
  },
  {
    id: "sub30",
    short: "Sub-30",
    title: "Os nomes abaixo dos 30",
    note: "Em ordem de impacto no setor",
    entries: [
      { name: "Bianca Moura", detail: "Vereda", value: "29 anos" },
      { name: "Davi Lacerda", detail: "Vereda", value: "28 anos" },
      { name: "Yasmin Rocha", detail: "Lume Saúde", value: "27 anos" },
      { name: "Pedro Antunes", detail: "Rota Sete", value: "29 anos" },
      { name: "Lívia Tavares", detail: "Estúdio Âmbar", value: "26 anos" },
      { name: "Gabriel Okada", detail: "Silício Sul", value: "28 anos" },
      { name: "Marta Leal", detail: "Colmeia Educação", value: "25 anos" },
      { name: "João Vidal", detail: "Terra Alta", value: "29 anos" },
    ],
  },
];
