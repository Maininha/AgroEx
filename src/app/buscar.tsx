import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  StyleSheet,
  Text,
  View,
  TouchableOpacity,
  TextInput,
  SafeAreaView,
  StatusBar,
  ScrollView,
  Image,
  ActivityIndicator,
  RefreshControl,
  Alert,
  Platform,
} from 'react-native';
import { supabase } from '../services/supabase';
import Detalhes, { ProdutoDetalhes } from './detalhes';
import Editar from './editar';

interface BuscarProps {
  termoInicial?: string;
  perfil?: 'produtor' | 'comprador';
  onVoltarInicio?: () => void;
  onAbrirAnunciar?: () => void;
  onAbrirCompras?: () => void;
  onAbrirPerfil?: () => void;
}

type CategoriaAgro =
  | 'Frutas e Hortaliças'
  | 'Derivados Vegetais'
  | 'Animais Vivos'
  | 'Derivados Animais';

interface ProdutoBanco {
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

const CATEGORIAS_FILTRO: ('Todas' | CategoriaAgro)[] = [
  'Todas',
  'Frutas e Hortaliças',
  'Derivados Vegetais',
  'Animais Vivos',
  'Derivados Animais',
];

function normalizarTexto(texto: string): string {
  return texto
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();
}

function classificarCategoriaProduto(item: ProdutoBanco): CategoriaAgro {
  const catSalva = normalizarTexto(item.categoria || '');
  if (catSalva.includes('fruta') || catSalva.includes('hortali')) {
    return 'Frutas e Hortaliças';
  }
  if (catSalva.includes('derivados vegetais') || catSalva.includes('vegetal')) {
    return 'Derivados Vegetais';
  }
  if (catSalva.includes('animais vivos') || catSalva.includes('vivo')) {
    return 'Animais Vivos';
  }
  if (catSalva.includes('derivados animais') || catSalva.includes('animal')) {
    return 'Derivados Animais';
  }

  const texto = normalizarTexto(
    `${item.titulo || ''} ${item.nome || ''} ${item.descricao || ''}`
  );

  if (
    /(leite|queijo|nata|manteiga|requeijao|mel|ovo|ovos|carne|toucinho|linguica|banha|iogurte|coalhada)/.test(
      texto
    )
  ) {
    return 'Derivados Animais';
  }

  if (
    /(gado|boi|vaca|bezerro|garrote|novilha|bode|cabra|caprino|ovelha|carneiro|ovino|porco|suino|leitao|galinha|frango|galo|pato|peru|cavalo|egua|jumento|mula|abelha|enxame)/.test(
      texto
    )
  ) {
    return 'Animais Vivos';
  }

  if (
    /(caju|manga|banana|goiaba|acerola|mamao|melancia|melao|laranja|limao|maracuja|pinha|graviola|umbu|siriguela|uva|abacaxi|coco|alface|coentro|cebolinha|tomate|cebola|pimentao|cenoura|beterraba|repolho|couve|abobora|jerimum|macaxeira|mandioca|inhame|batata|quiabo|maxixe|pepino|verdura|hortalica|fruta)/.test(
      texto
    )
  ) {
    return 'Frutas e Hortaliças';
  }

  return 'Derivados Vegetais';
}

function formatarPrecoBRL(valor?: number): string {
  const numero = Number(valor || 0);
  return `R$ ${numero.toFixed(2).replace('.', ',')}`;
}

function obterIniciais(nome?: string): string {
  if (!nome) return 'AG';
  const partes = nome.trim().split(/\s+/);
  if (partes.length === 1) return partes[0].slice(0, 2).toUpperCase();
  return `${partes[0][0]}${partes[partes.length - 1][0]}`.toUpperCase();
}

function escolherIconeProduto(titulo?: string, categoria?: CategoriaAgro): string {
  const t = normalizarTexto(titulo || '');
  if (t.includes('leite')) return '🥛';
  if (t.includes('queijo') || t.includes('manteiga') || t.includes('nata')) return '🧀';
  if (t.includes('mel')) return '🍯';
  if (t.includes('ovo')) return '🥚';
  if (t.includes('milho') || t.includes('pamonha') || t.includes('fuba')) return '🌽';
  if (t.includes('feijao') || t.includes('fava')) return '🫘';
  if (t.includes('farinha') || t.includes('goma') || t.includes('tapioca')) return '🌾';
  if (t.includes('caju') || t.includes('manga') || t.includes('fruta')) return '🥭';
  if (t.includes('banana')) return '🍌';
  if (t.includes('tomate') || t.includes('alface') || t.includes('coentro')) return '🥬';
  if (t.includes('gado') || t.includes('boi') || t.includes('vaca')) return '🐂';
  if (t.includes('bode') || t.includes('cabra') || t.includes('ovelha')) return '🐐';
  if (t.includes('porco') || t.includes('suino')) return '🐖';
  if (t.includes('galinha') || t.includes('frango')) return '🐓';

  if (categoria === 'Frutas e Hortaliças') return '🥬';
  if (categoria === 'Animais Vivos') return '🐂';
  if (categoria === 'Derivados Animais') return '🧀';
  return '🌽';
}

export default function Buscar({
  termoInicial = '',
  perfil = 'comprador',
  onVoltarInicio,
  onAbrirAnunciar,
  onAbrirCompras,
  onAbrirPerfil,
}: BuscarProps) {
  const isProdutor = perfil === 'produtor';

  const [termoBusca, setTermoBusca] = useState(termoInicial);
  const [categoriaFiltro, setCategoriaFiltro] = useState<'Todas' | CategoriaAgro>('Todas');
  const [cidadeFiltro, setCidadeFiltro] = useState<string | null>(null);
  const [ordenacao, setOrdenacao] = useState<'recentes' | 'preco'>('recentes');
  const [produtoSelecionado, setProdutoSelecionado] = useState<
    (ProdutoDetalhes & {
      id?: string;
      produtorId?: string | null;
      precoNumerico?: number;
      imagemUrl?: string | null;
    }) | null
  >(null);
  const [produtoEditando, setProdutoEditando] = useState<ProdutoBanco | null>(null);
  const [usuarioLogadoId, setUsuarioLogadoId] = useState<string | null>(null);

  const [todosProdutos, setTodosProdutos] = useState<ProdutoBanco[]>([]);
  const [carregando, setCarregando] = useState(true);
  const [atualizando, setAtualizando] = useState(false);

  useEffect(() => {
    setTermoBusca(termoInicial);
  }, [termoInicial]);

  const buscarProdutosDoBanco = useCallback(async () => {
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      setUsuarioLogadoId(user?.id || null);

      const { data, error } = await supabase
        .from('produtos')
        .select('*')
        .order('id', { ascending: false });

      if (error) {
        throw error;
      }

      const listaCategorizada = (data || []).map((item) => ({
        ...item,
        categoria: classificarCategoriaProduto(item),
      }));

      setTodosProdutos(listaCategorizada);
    } catch {
      setTodosProdutos([]);
    } finally {
      setCarregando(false);
      setAtualizando(false);
    }
  }, []);

  useEffect(() => {
    buscarProdutosDoBanco();
  }, [buscarProdutosDoBanco]);

  const onRefresh = () => {
    setAtualizando(true);
    buscarProdutosDoBanco();
  };

  const podeGerenciarProduto = (item: ProdutoBanco): boolean => {
    if (!isProdutor) return false;
    if (String(item.id).startsWith('exemplo-')) return false;
    if (item.produtor_id && usuarioLogadoId) {
      return item.produtor_id === usuarioLogadoId;
    }
    return true;
  };

  const excluirProdutoDireto = async (item: ProdutoBanco) => {
    if (!isProdutor) return;
    const tituloItem = item.titulo || item.nome || 'este produto';

    const executar = async () => {
      try {
        const { error } = await supabase
          .from('produtos')
          .delete()
          .eq('id', item.id);

        if (error) throw error;

        setTodosProdutos((prev) => prev.filter((p) => p.id !== item.id));
        if (Platform.OS === 'web') {
          window.alert('Produto excluído com sucesso!');
        } else {
          Alert.alert('Excluído', 'Produto excluído com sucesso!');
        }
      } catch (err: any) {
        const msg = err?.message || 'Não foi possível excluir o produto.';
        if (Platform.OS === 'web') {
          window.alert(`Erro\n\n${msg}`);
        } else {
          Alert.alert('Erro', msg);
        }
      }
    };

    if (Platform.OS === 'web') {
      if (window.confirm(`Deseja realmente excluir "${tituloItem}"?`)) {
        executar();
      }
    } else {
      Alert.alert(
        'Excluir Produto',
        `Deseja realmente excluir "${tituloItem}"?`,
        [
          { text: 'Cancelar', style: 'cancel' },
          { text: 'Excluir', style: 'destructive', onPress: executar },
        ]
      );
    }
  };

  const cidadesDisponiveis = useMemo(() => {
    const conjunto = new Set<string>();
    todosProdutos.forEach((p) => {
      const loc = (p.municipio || p.localizacao || '').trim();
      if (loc) conjunto.add(loc);
    });
    return Array.from(conjunto);
  }, [todosProdutos]);

  const alternarCidadeFiltro = () => {
    if (cidadesDisponiveis.length === 0) return;
    if (!cidadeFiltro) {
      setCidadeFiltro(cidadesDisponiveis[0]);
      return;
    }
    const idxAtual = cidadesDisponiveis.indexOf(cidadeFiltro);
    if (idxAtual === -1 || idxAtual === cidadesDisponiveis.length - 1) {
      setCidadeFiltro(null);
    } else {
      setCidadeFiltro(cidadesDisponiveis[idxAtual + 1]);
    }
  };

  const produtosFiltrados = useMemo(() => {
    const buscaNorm = normalizarTexto(termoBusca);

    const filtrados = todosProdutos.filter((item) => {
      const catItem = classificarCategoriaProduto(item);

      if (categoriaFiltro !== 'Todas' && catItem !== categoriaFiltro) {
        return false;
      }

      if (cidadeFiltro) {
        const locItem = normalizarTexto(item.municipio || item.localizacao || '');
        if (!locItem.includes(normalizarTexto(cidadeFiltro))) {
          return false;
        }
      }

      if (buscaNorm.length > 0) {
        const textoCompleto = normalizarTexto(
          `${item.titulo || ''} ${item.nome || ''} ${catItem} ${item.descricao || ''} ${
            item.localizacao || ''
          } ${item.municipio || ''} ${item.produtor_nome || ''}`
        );
        return textoCompleto.includes(buscaNorm);
      }

      return true;
    });

    if (ordenacao === 'preco') {
      return [...filtrados].sort(
        (a, b) => Number(a.preco || 0) - Number(b.preco || 0)
      );
    }

    return filtrados;
  }, [todosProdutos, termoBusca, categoriaFiltro, cidadeFiltro, ordenacao]);

  const abrirDetalhes = (item: ProdutoBanco) => {
    const tituloItem = item.titulo || item.nome || 'Produto Rural';
    const localItem = item.localizacao || item.municipio || 'Alto Sertão Alagoano';
    const produtorNome = item.produtor_nome || 'Produtor AGROEX';
    const catItem = classificarCategoriaProduto(item);
    const unidadeFormatada = item.unidade
      ? item.unidade.startsWith('/')
        ? item.unidade
        : `/${item.unidade.replace(/^Por\s+/i, '').toLowerCase()}`
      : '/unid';

    setProdutoSelecionado({
      id: item.id,
      produtorId: item.produtor_id || null,
      precoNumerico: Number(item.preco || 0),
      imagemUrl: item.imagem_url || null,
      titulo: tituloItem,
      subtitulo: `${catItem} • ${item.descricao || 'Produção regional direto do campo.'}`,
      preco: formatarPrecoBRL(item.preco),
      unidade: unidadeFormatada,
      produtor: produtorNome,
      iniciais: obterIniciais(produtorNome),
      local: localItem,
      quantidade: item.quantidade || 'Disponível',
      retirada: 'Na propriedade /\nEntrega',
      descricao:
        item.descricao ||
        `${tituloItem} (${catItem}) disponível em ${localItem}. Entre em contato para combinar retirada ou entrega.`,
      icone: escolherIconeProduto(tituloItem, catItem),
      corFundoImagem: '#3B2314',
    });
  };

  if (produtoEditando && isProdutor) {
    return (
      <Editar
        produtoId={produtoEditando.id}
        tituloInicial={produtoEditando.titulo || produtoEditando.nome || ''}
        precoInicial={String(produtoEditando.preco ?? '')}
        unidadeInicial={produtoEditando.unidade || 'Por Kg'}
        quantidadeInicial={produtoEditando.quantidade || ''}
        localizacaoInicial={
          produtoEditando.localizacao || produtoEditando.municipio || ''
        }
        descricaoInicial={produtoEditando.descricao || ''}
        onVoltar={() => setProdutoEditando(null)}
        onSalvar={() => {
          setProdutoEditando(null);
          buscarProdutosDoBanco();
        }}
        onRemover={() => {
          setProdutoEditando(null);
          buscarProdutosDoBanco();
        }}
      />
    );
  }

  if (produtoSelecionado) {
    return (
      <Detalhes
        produto={produtoSelecionado}
        onVoltar={() => setProdutoSelecionado(null)}
      />
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor="#52331D" />

      {/* Cabeçalho Marrom Escuro com Barra de Pesquisa e Filtros */}
      <View style={styles.topHeader}>
        <View style={styles.searchRow}>
          <TouchableOpacity
            style={styles.backArrowBtn}
            activeOpacity={0.7}
            onPress={onVoltarInicio}
          >
            <Text style={styles.backArrowText}>←</Text>
          </TouchableOpacity>

          <View style={styles.searchInputBox}>
            <Text style={styles.searchIcon}>🔍</Text>
            <TextInput
              style={styles.searchInput}
              placeholder="Buscar produtos, cidades ou produtores..."
              placeholderTextColor="#CBB8A6"
              value={termoBusca}
              onChangeText={setTermoBusca}
            />
            {termoBusca.length > 0 && (
              <TouchableOpacity onPress={() => setTermoBusca('')} activeOpacity={0.7}>
                <Text style={styles.clearSearchText}>✕</Text>
              </TouchableOpacity>
            )}
          </View>
        </View>

        {/* Chips de Filtro Rápido */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.filtersRow}
        >
          {cidadeFiltro ? (
            <TouchableOpacity
              style={styles.filterChipActive}
              activeOpacity={0.85}
              onPress={() => setCidadeFiltro(null)}
            >
              <Text style={styles.filterChipActiveText} numberOfLines={1}>
                📍 {cidadeFiltro}  ✕
              </Text>
            </TouchableOpacity>
          ) : (
            <TouchableOpacity
              style={styles.filterChip}
              activeOpacity={0.85}
              onPress={alternarCidadeFiltro}
            >
              <Text style={styles.filterChipText}>📍 Filtrar Local</Text>
            </TouchableOpacity>
          )}

          <TouchableOpacity
            style={[
              styles.filterChip,
              ordenacao === 'recentes' && styles.filterChipSelectedOutline,
            ]}
            activeOpacity={0.85}
            onPress={() => setOrdenacao('recentes')}
          >
            <Text style={styles.filterChipText}>Mais Recentes</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[
              styles.filterChip,
              ordenacao === 'preco' && styles.filterChipSelectedOutline,
            ]}
            activeOpacity={0.85}
            onPress={() => setOrdenacao('preco')}
          >
            <Text style={styles.filterChipText}>Menor Preço ⌄</Text>
          </TouchableOpacity>
        </ScrollView>

        {/* Chips das 4 Categorias */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={[styles.filtersRow, { marginTop: 8 }]}
        >
          {CATEGORIAS_FILTRO.map((cat) => {
            const selecionada = categoriaFiltro === cat;
            return (
              <TouchableOpacity
                key={cat}
                style={[
                  styles.filterChip,
                  selecionada && styles.filterChipCategoryActive,
                ]}
                activeOpacity={0.85}
                onPress={() => setCategoriaFiltro(cat)}
              >
                <Text
                  style={[
                    styles.filterChipText,
                    selecionada && { color: '#FFFFFF', fontWeight: '700' },
                  ]}
                >
                  {cat}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </View>

      {/* Lista de Resultados do Banco */}
      <ScrollView
        style={styles.body}
        contentContainerStyle={styles.bodyContent}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl refreshing={atualizando} onRefresh={onRefresh} />
        }
      >
        <View style={styles.resultsHeaderRow}>
          <Text style={styles.resultsCounter}>
            {carregando
              ? 'Buscando produtos no banco...'
              : `${produtosFiltrados.length} ${
                  produtosFiltrados.length === 1
                    ? 'produto encontrado'
                    : 'produtos encontrados'
                }`}
          </Text>

          <TouchableOpacity activeOpacity={0.7} onPress={onRefresh}>
            <Text style={styles.refreshLink}>↻ Atualizar</Text>
          </TouchableOpacity>
        </View>

        {carregando ? (
          <View style={styles.centerBox}>
            <ActivityIndicator size="large" color="#26673D" />
          </View>
        ) : produtosFiltrados.length === 0 ? (
          <View style={styles.emptyBox}>
            <Text style={{ fontSize: 32, marginBottom: 8 }}>🌾</Text>
            <Text style={styles.emptyTitle}>Nenhum produto encontrado</Text>
            <Text style={styles.emptySubtitle}>
              Tente limpar os filtros ou buscar por outro termo.
            </Text>
            {(termoBusca.length > 0 ||
              categoriaFiltro !== 'Todas' ||
              cidadeFiltro !== null) && (
              <TouchableOpacity
                style={styles.clearAllBtn}
                onPress={() => {
                  setTermoBusca('');
                  setCategoriaFiltro('Todas');
                  setCidadeFiltro(null);
                }}
              >
                <Text style={styles.clearAllBtnText}>Limpar Filtros</Text>
              </TouchableOpacity>
            )}
          </View>
        ) : (
          produtosFiltrados.map((item) => {
            const tituloItem = item.titulo || item.nome || 'Produto Rural';
            const localItem =
              item.localizacao || item.municipio || 'Alto Sertão Alagoano';
            const catItem = classificarCategoriaProduto(item);
            const unidadeCurta = item.unidade
              ? ` / ${item.unidade.replace(/^Por\s+/i, '').toLowerCase()}`
              : '';
            const gerenciavel = podeGerenciarProduto(item);

            return (
              <View key={item.id} style={styles.productCard}>
                {item.imagem_url ? (
                  <Image
                    source={{ uri: item.imagem_url }}
                    style={styles.productThumbImage}
                    resizeMode="cover"
                  />
                ) : (
                  <View style={[styles.productThumb, { backgroundColor: '#3B2314' }]}>
                    <Text style={{ fontSize: 32 }}>
                      {escolherIconeProduto(tituloItem, catItem)}
                    </Text>
                    <Text style={styles.productThumbTag}>ALAGOAS</Text>
                  </View>
                )}

                <View style={styles.productInfo}>
                  <Text style={styles.productCategoryTag}>{catItem}</Text>
                  <Text style={styles.productTitle} numberOfLines={1}>
                    {tituloItem}
                  </Text>
                  <Text style={styles.productPrice}>
                    {formatarPrecoBRL(item.preco)}
                    {unidadeCurta}
                  </Text>
                  <Text style={styles.productLocation} numberOfLines={1}>
                    📍 {localItem}
                  </Text>

                  <View style={styles.productBottomRow}>
                    <Text style={styles.productProducer} numberOfLines={1}>
                      Produtor: {item.produtor_nome || 'Produtor AGROEX'}
                    </Text>

                    {gerenciavel ? (
                      <View style={styles.ownerActionsRow}>
                        <TouchableOpacity
                          style={styles.editActionBtn}
                          activeOpacity={0.75}
                          onPress={() => setProdutoEditando(item)}
                        >
                          <Text style={styles.editActionText}>✏️ Editar</Text>
                        </TouchableOpacity>

                        <TouchableOpacity
                          style={styles.deleteActionBtn}
                          activeOpacity={0.75}
                          onPress={() => excluirProdutoDireto(item)}
                        >
                          <Text style={styles.deleteActionText}>🗑️ Excluir</Text>
                        </TouchableOpacity>
                      </View>
                    ) : (
                      <TouchableOpacity
                        activeOpacity={0.7}
                        onPress={() => abrirDetalhes(item)}
                      >
                        <Text style={styles.detailsLink}>
                          {isProdutor ? 'Ver Detalhes →' : '🛒 Comprar →'}
                        </Text>
                      </TouchableOpacity>
                    )}
                  </View>
                </View>
              </View>
            );
          })
        )}
      </ScrollView>

      {/* Barra de Navegação Inferior */}
      <View style={styles.bottomTabBar}>
        <TouchableOpacity
          style={styles.tabItem}
          onPress={onVoltarInicio}
          activeOpacity={0.8}
        >
          <Text style={styles.tabIcon}>🏠</Text>
          <Text style={styles.tabLabel}>Início</Text>
        </TouchableOpacity>

        <TouchableOpacity style={styles.tabItem} activeOpacity={0.8}>
          <Text style={styles.tabIcon}>🔍</Text>
          <Text style={[styles.tabLabel, styles.tabLabelActive]}>Buscar</Text>
        </TouchableOpacity>

        {isProdutor ? (
          <TouchableOpacity
            style={styles.tabItem}
            onPress={onAbrirAnunciar}
            activeOpacity={0.8}
          >
            <View style={styles.announceCircle}>
              <Text style={styles.announcePlus}>+</Text>
            </View>
            <Text style={styles.tabLabel}>Anunciar</Text>
          </TouchableOpacity>
        ) : (
          <TouchableOpacity
            style={styles.tabItem}
            onPress={onAbrirCompras || onVoltarInicio}
            activeOpacity={0.8}
          >
            <Text style={styles.tabIcon}>🛍️</Text>
            <Text style={styles.tabLabel}>Compras</Text>
          </TouchableOpacity>
        )}

        <TouchableOpacity
          style={styles.tabItem}
          onPress={onAbrirPerfil}
          activeOpacity={0.8}
        >
          <Text style={styles.tabIcon}>👤</Text>
          <Text style={styles.tabLabel}>Perfil</Text>
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#52331D',
  },
  topHeader: {
    backgroundColor: '#52331D',
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 14,
  },
  searchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  backArrowBtn: {
    paddingRight: 12,
    paddingVertical: 6,
  },
  backArrowText: {
    fontSize: 22,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  searchInputBox: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#6A462C',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#7F593D',
    height: 44,
    paddingHorizontal: 12,
  },
  searchIcon: {
    fontSize: 14,
    marginRight: 8,
  },
  searchInput: {
    flex: 1,
    fontSize: 14,
    color: '#FFFFFF',
  },
  clearSearchText: {
    fontSize: 13,
    color: '#D7C4B2',
    paddingLeft: 8,
  },
  filtersRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  filterChipActive: {
    backgroundColor: '#B5742E',
    borderRadius: 18,
    paddingHorizontal: 14,
    paddingVertical: 7,
    maxWidth: 190,
  },
  filterChipActiveText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  filterChip: {
    backgroundColor: '#6A462C',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#7F593D',
    paddingHorizontal: 14,
    paddingVertical: 7,
  },
  filterChipSelectedOutline: {
    borderColor: '#E59A4C',
  },
  filterChipCategoryActive: {
    backgroundColor: '#26673D',
    borderColor: '#3DDC84',
  },
  filterChipText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#F5ECE2',
  },
  body: {
    flex: 1,
    backgroundColor: '#FAF6EE',
  },
  bodyContent: {
    padding: 18,
    paddingBottom: 28,
  },
  resultsHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 14,
  },
  resultsCounter: {
    fontSize: 12,
    fontWeight: '600',
    color: '#7A6F64',
  },
  refreshLink: {
    fontSize: 12,
    fontWeight: '700',
    color: '#26673D',
  },
  centerBox: {
    paddingVertical: 40,
    alignItems: 'center',
  },
  emptyBox: {
    backgroundColor: '#F3ECE0',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#E5DAC8',
    padding: 24,
    alignItems: 'center',
    marginTop: 10,
  },
  emptyTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: '#4A2E1B',
    marginBottom: 4,
  },
  emptySubtitle: {
    fontSize: 12,
    color: '#7A6F64',
    textAlign: 'center',
    marginBottom: 14,
  },
  clearAllBtn: {
    backgroundColor: '#5C3A21',
    paddingHorizontal: 16,
    paddingVertical: 9,
    borderRadius: 10,
  },
  clearAllBtnText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
  },
  productCard: {
    flexDirection: 'row',
    backgroundColor: '#F3ECE0',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#E5DAC8',
    padding: 12,
    marginBottom: 14,
    alignItems: 'center',
  },
  productThumb: {
    width: 78,
    height: 78,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  productThumbImage: {
    width: 78,
    height: 78,
    borderRadius: 12,
    marginRight: 12,
    backgroundColor: '#E5DAC8',
  },
  productThumbTag: {
    fontSize: 8,
    fontWeight: '800',
    color: '#FFFFFF',
    marginTop: 2,
    letterSpacing: 0.5,
  },
  productInfo: {
    flex: 1,
  },
  productCategoryTag: {
    fontSize: 10,
    fontWeight: '700',
    color: '#B5742E',
    marginBottom: 2,
  },
  productTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: '#3D2B1F',
    marginBottom: 3,
  },
  productPrice: {
    fontSize: 13,
    fontWeight: '800',
    color: '#26673D',
    marginBottom: 4,
  },
  productLocation: {
    fontSize: 11,
    color: '#7A6F64',
    marginBottom: 8,
  },
  productBottomRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderTopWidth: 1,
    borderTopColor: '#E5DAC8',
    paddingTop: 6,
  },
  productProducer: {
    fontSize: 11,
    color: '#6E6459',
    flex: 1,
    marginRight: 6,
  },
  ownerActionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  editActionBtn: {
    backgroundColor: '#5C3A21',
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 8,
  },
  editActionText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  deleteActionBtn: {
    backgroundColor: '#C93B2B',
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 8,
  },
  deleteActionText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  detailsLink: {
    fontSize: 12,
    fontWeight: '700',
    color: '#26673D',
  },
  bottomTabBar: {
    flexDirection: 'row',
    backgroundColor: '#52331D',
    paddingVertical: 8,
    paddingHorizontal: 12,
    justifyContent: 'space-around',
    alignItems: 'center',
  },
  tabItem: {
    alignItems: 'center',
    justifyContent: 'center',
    flex: 1,
  },
  tabIcon: {
    fontSize: 18,
    marginBottom: 2,
  },
  tabLabel: {
    fontSize: 10,
    fontWeight: '600',
    color: '#CBB8A6',
  },
  tabLabelActive: {
    color: '#E59A4C',
    fontWeight: '800',
  },
  announceCircle: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: '#3DDC84',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 2,
  },
  announcePlus: {
    color: '#1A3A24',
    fontSize: 16,
    fontWeight: '900',
    lineHeight: 18,
  },
});