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

  const tituloNorm = normalizar(`${item.titulo || ''} ${item.nome || ''}`);
  const txt = normalizar(`${item.titulo || ''} ${item.nome || ''} ${item.descricao || ''}`);

  const rxAnimaisVivos =
    /\b(gados?|bois?|vacas?|bezerros?|garrotes?|novilhas?|bodes?|cabras?|caprinos?|ovelhas?|carneiros?|ovinos?|porcos?|suinos?|leitoes|leitao|galinhas?|frangos?|galos?|patos?|perus?|cavalos?|eguas?|jumentos?|mulas?|abelhas?|enxames?)\b/;
  const rxDerivadosAnimais =
    /\b(leite|queijos?|nata|manteiga|requeijao|mel|ovos?|carnes?|toucinho|linguicas?|banha|iogurte|coalhada)\b/;
  const rxDerivadosVegetais =
    /\b(feijao|feijoes|fava|favas|milho|arroz|cafe|farinha|goma|tapioca|polvilho|fuba|rapadura|acucar|oleo|azeite|castanhas?|amendoim|mandioca|macaxeira|aipim|inhame|batata|batatas|germinado|sementes?|graos?|saca|sacas)\b/;
  const rxFrutasHortalicas =
    /\b(caju|cajus|manga|mangas|banana|bananas|goiaba|goiabas|acerola|mamao|melancia|melao|laranja|laranjas|limao|limoes|maracuja|pinha|graviola|umbu|siriguela|uva|uvas|abacaxi|coco|cocos|alface|coentro|cebolinha|tomate|tomates|cebola|cebolas|pimentao|cenoura|cenouras|beterraba|repolho|couve|abobora|jerimum|quiabo|maxixe|pepino|verduras?|hortalicas?|frutas?)\b/;

  // 1. Prioriza o que está no título do anúncio (evita que "galinha criada no milho" caia em milho)
  if (rxAnimaisVivos.test(tituloNorm)) return 'Animais Vivos';
  if (rxDerivadosAnimais.test(tituloNorm)) return 'Derivados Animais';
  if (rxDerivadosVegetais.test(tituloNorm)) return 'Derivados Vegetais';
  if (rxFrutasHortalicas.test(tituloNorm)) return 'Frutas e Hortaliças';

  // 2. Caso o título seja genérico, verifica título + descrição
  if (rxAnimaisVivos.test(txt)) return 'Animais Vivos';
  if (rxDerivadosAnimais.test(txt)) return 'Derivados Animais';
  if (rxDerivadosVegetais.test(txt)) return 'Derivados Vegetais';
  if (rxFrutasHortalicas.test(txt)) return 'Frutas e Hortaliças';

  return 'Derivados Vegetais';
}

export function escolherIconeProduto(titulo?: string, categoria?: CategoriaAgro): string {
  const t = normalizar(titulo);
  const mapa: [RegExp, string][] = [
    [/\bleite\b/, '🥛'],
    [/\b(queijos?|manteiga|nata|requeijao)\b/, '🧀'],
    [/\bmel\b/, '🍯'],
    [/\bovos?\b/, '🥚'],
    [/\b(milho|pamonha|fuba)\b/, '🌽'],
    [/\b(feijao|feijoes|fava|favas)\b/, '🫘'],
    [/\b(mandioca|macaxeira|aipim|inhame|batatas?)\b/, '🥔'],
    [/\b(farinha|goma|tapioca|arroz)\b/, '🌾'],
    [/\b(melancia|melao)\b/, '🍉'],
    [/\b(cajus?|mangas?|frutas?)\b/, '🥭'],
    [/\bbananas?\b/, '🍌'],
    [/\b(tomates?|alface|coentro|verduras?|hortalicas?)\b/, '🥬'],
    [/\b(gados?|bois?|vacas?|bezerros?)\b/, '🐂'],
    [/\b(bodes?|cabras?|ovelhas?|carneiros?)\b/, '🐐'],
    [/\b(porcos?|suinos?|leitao|leitoes)\b/, '🐖'],
    [/\b(galinhas?|frangos?|galos?)\b/, '🐓'],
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
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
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