export type CategoriaAgro =
  | 'Frutas e Hortaliças'
  | 'Derivados Vegetais'
  | 'Animais Vivos'
  | 'Derivados Animais';

export interface ProdutoBanco {
  id: string;
  titulo?: string;
  nome?: string;
  categoria?: string;
  preco?: number;
  unidade?: string;
  quantidade?: string;
  localizacao?: string;
  municipio?: string;
  descricao?: string;
  imagem_url?: string | null;
  produtor_id?: string | null;
  produtor_nome?: string;
  produtor_telefone?: string;
}

export const CATEGORIAS_LISTA: { nome: CategoriaAgro; icone: string; corFundo: string }[] = [
  { nome: 'Frutas e Hortaliças', icone: '🥬', corFundo: '#E6F2E8' },
  { nome: 'Derivados Vegetais', icone: '🌽', corFundo: '#F5EBD6' },
  { nome: 'Animais Vivos', icone: '🐂', corFundo: '#EFE3D6' },
  { nome: 'Derivados Animais', icone: '🧀', corFundo: '#F7EFE2' },
];

export const OFERTAS_EXEMPLO: ProdutoBanco[] = [
  {
    id: 'exemplo-1',
    titulo: 'Queijo Coalho Artesanal',
    categoria: 'Derivados Animais',
    preco: 28.0,
    unidade: 'Por Kg',
    quantidade: '30 kg disponíveis',
    localizacao: 'Sítio São José • Água Branca',
    descricao: 'Queijo Coalho artesanal sem conservantes. Prensagem e sal equilibrados.',
    produtor_nome: 'Seu Zé do Leite',
  },
  {
    id: 'exemplo-2',
    titulo: 'Milho Verde em Sacas',
    categoria: 'Derivados Vegetais',
    preco: 65.0,
    unidade: 'Por Saca',
    quantidade: '50 sacas',
    localizacao: "Assentamento • Olho d'Água",
    descricao: 'Milho verde selecionado em sacas de 60kg, ideal para pamonha ou canjica.',
    produtor_nome: 'Assentamento Boa Esperança',
  },
];

const normalizar = (s?: string) =>
  (s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');

export function classificarCategoriaProduto(item: ProdutoBanco): CategoriaAgro {
  const cat = normalizar(item.categoria);
  if (cat.includes('fruta') || cat.includes('hortali')) return 'Frutas e Hortaliças';
  if (cat.includes('derivados vegetais') || cat.includes('vegetal')) return 'Derivados Vegetais';
  if (cat.includes('animais vivos') || cat.includes('vivo')) return 'Animais Vivos';
  if (cat.includes('derivados animais') || cat.includes('animal')) return 'Derivados Animais';

  const txt = normalizar(`${item.titulo} ${item.nome} ${item.descricao}`);
  if (/(leite|queijo|nata|manteiga|requeijao|mel|ovo|carne|toucinho|linguica|banha|iogurte|coalhada)/.test(txt)) {
    return 'Derivados Animais';
  }
  if (/(gado|boi|vaca|bezerro|garrote|novilha|bode|cabra|caprino|ovelha|carneiro|ovino|porco|suino|leitao|galinha|frango|galo|pato|peru|cavalo|egua|jumento|mula|abelha|enxame)/.test(txt)) {
    return 'Animais Vivos';
  }
  if (/(caju|manga|banana|goiaba|acerola|mamao|melancia|melao|laranja|limao|maracuja|pinha|graviola|umbu|siriguela|uva|abacaxi|coco|alface|coentro|cebolinha|tomate|cebola|pimentao|cenoura|beterraba|repolho|couve|abobora|jerimum|macaxeira|mandioca|inhame|batata|quiabo|maxixe|pepino|verdura|hortalica|fruta)/.test(txt)) {
    return 'Frutas e Hortaliças';
  }
  return 'Derivados Vegetais';
}

export function escolherIconeProduto(titulo?: string, categoria?: CategoriaAgro): string {
  const t = normalizar(titulo);
  const mapa: [RegExp, string][] = [
    [/leite/, '🥛'], [/queijo|manteiga|nata/, '🧀'], [/mel/, '🍯'], [/ovo/, '🥚'],
    [/milho|pamonha|fuba/, '🌽'], [/feijao|fava/, '🫘'], [/farinha|goma|tapioca/, '🌾'],
    [/caju|manga|fruta/, '🥭'], [/banana/, '🍌'], [/tomate|alface|coentro/, '🥬'],
    [/gado|boi|vaca/, '🐂'], [/bode|cabra|ovelha/, '🐐'], [/porco|suino/, '🐖'],
    [/galinha|frango/, '🐓'],
  ];
  const achado = mapa.find(([rx]) => rx.test(t));
  if (achado) return achado[1];
  if (categoria === 'Frutas e Hortaliças') return '🥬';
  if (categoria === 'Animais Vivos') return '🐂';
  if (categoria === 'Derivados Animais') return '🧀';
  return '🌽';
}

export const formatarPrecoBRL = (valor?: number) =>
  `R$ ${Number(valor || 0).toFixed(2).replace('.', ',')}`;

export const formatarDataBR = (iso?: string) => {
  if (!iso) return '';
  try {
    return new Date(iso).toLocaleDateString('pt-BR', {
      day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit',
    });
  } catch {
    return '';
  }
};

export const obterIniciais = (nome?: string) => {
  if (!nome) return 'AG';
  const p = nome.trim().split(/\s+/);
  return p.length === 1
    ? p[0].slice(0, 2).toUpperCase()
    : `${p[0][0]}${p[p.length - 1][0]}`.toUpperCase();
};