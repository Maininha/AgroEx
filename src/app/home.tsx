import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  Platform,
  RefreshControl,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { supabase } from '../services/supabase';
import Anunciar from './anunciar';
import Buscar from './buscar';
import Detalhes, { ProdutoDetalhes } from './detalhes';
import Editar from './editar';
import Perfil from './perfil';

interface HomeProps {
  perfil?: 'produtor' | 'comprador';
  onSair?: () => void;
}

export type CategoriaAgro =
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

interface PedidoBanco {
  id: string;
  created_at: string;
  produto_id: string;
  produto_titulo: string;
  produto_imagem?: string | null;
  preco_unitario: number;
  unidade?: string;
  quantidade_solicitada: string;
  comprador_id?: string | null;
  produtor_id?: string | null;
  produtor_nome?: string;
  localizacao?: string;
  status?: string;
}

const CATEGORIAS_LISTA: {
  nome: CategoriaAgro;
  icone: string;
  corFundo: string;
}[] = [
  { nome: 'Frutas e Hortaliças', icone: '🥬', corFundo: '#E6F2E8' },
  { nome: 'Derivados Vegetais', icone: '🌽', corFundo: '#F5EBD6' },
  { nome: 'Animais Vivos', icone: '🐂', corFundo: '#EFE3D6' },
  { nome: 'Derivados Animais', icone: '🧀', corFundo: '#F7EFE2' },
];

const OFERTAS_EXEMPLO: ProdutoBanco[] = [
  {
    id: 'exemplo-1',
    titulo: 'Queijo Coalho Artesanal',
    categoria: 'Derivados Animais',
    preco: 28.0,
    unidade: 'Por Kg',
    quantidade: '30 kg disponíveis',
    localizacao: 'Sítio São José • Água Branca',
    descricao:
      'Queijo Coalho produzido artesanalmente sem conservantes. Excelente prensagem e teor de sal equilibrado.',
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
    descricao:
      'Milho verde selecionado em sacas de 60kg, ideal para pamonha, canjica ou consumo direto.',
    produtor_nome: 'Assentamento Boa Esperança',
  },
];

function classificarCategoriaProduto(item: ProdutoBanco): CategoriaAgro {
  const catSalva = (item.categoria || '').toLowerCase();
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

  const texto = `${item.titulo || ''} ${item.nome || ''} ${item.descricao || ''}`
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');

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

function formatarDataBR(isoDate?: string): string {
  if (!isoDate) return '';
  try {
    const d = new Date(isoDate);
    return d.toLocaleDateString('pt-BR', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return '';
  }
}

function obterIniciais(nome?: string): string {
  if (!nome) return 'AG';
  const partes = nome.trim().split(/\s+/);
  if (partes.length === 1) return partes[0].slice(0, 2).toUpperCase();
  return `${partes[0][0]}${partes[partes.length - 1][0]}`.toUpperCase();
}

function escolherIconeProduto(titulo?: string, categoria?: CategoriaAgro): string {
  const t = (titulo || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');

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

export default function Home({ perfil = 'produtor', onSair }: HomeProps) {
  const [perfilAtual, setPerfilAtual] = useState<'produtor' | 'comprador'>(perfil);
  const isProdutor = perfilAtual === 'produtor';

  const [abaAtiva, setAbaAtiva] = useState<
    'inicio' | 'buscar' | 'anunciar' | 'compras' | 'pedidos_produtor' | 'perfil'
  >('inicio');
  const [termoBuscaInicial, setTermoBuscaInicial] = useState('');
  const [produtoSelecionado, setProdutoSelecionado] = useState<ProdutoDetalhes | null>(null);
  const [produtoEditando, setProdutoEditando] = useState<ProdutoBanco | null>(null);
  const [usuarioLogadoId, setUsuarioLogadoId] = useState<string | null>(null);

  const [categoriaSelecionada, setCategoriaSelecionada] = useState<'Todas' | CategoriaAgro>('Todas');
  const [ofertas, setOfertas] = useState<ProdutoBanco[]>([]);
  const [carregandoOfertas, setCarregandoOfertas] = useState(true);
  const [atualizando, setAtualizando] = useState(false);

  const [minhasCompras, setMinhasCompras] = useState<PedidoBanco[]>([]);
  const [carregandoCompras, setCarregandoCompras] = useState(false);

  const [pedidosRecebidos, setPedidosRecebidos] = useState<PedidoBanco[]>([]);
  const [carregandoPedidosProdutor, setCarregandoPedidosProdutor] = useState(false);
  const [atualizandoPedidoId, setAtualizandoPedidoId] = useState<string | null>(null);

  useEffect(() => {
    setPerfilAtual(perfil);
  }, [perfil]);

  const exibirAlerta = (tituloMsg: string, mensagem: string) => {
    if (Platform.OS === 'web') {
      window.alert(`${tituloMsg}\n\n${mensagem}`);
    } else {
      Alert.alert(tituloMsg, mensagem);
    }
  };

  const carregarProdutosDoBanco = useCallback(async () => {
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      setUsuarioLogadoId(user?.id || null);

      const { data, error } = await supabase
        .from('produtos')
        .select('*')
        .order('id', { ascending: false });

      if (error) throw error;

      const listaBase = data && data.length > 0 ? data : OFERTAS_EXEMPLO;
      const listaCategorizada = listaBase.map((item) => ({
        ...item,
        categoria: classificarCategoriaProduto(item),
      }));

      setOfertas(listaCategorizada);
    } catch {
      setOfertas(
        OFERTAS_EXEMPLO.map((item) => ({
          ...item,
          categoria: classificarCategoriaProduto(item),
        }))
      );
    } finally {
      setCarregandoOfertas(false);
      setAtualizando(false);
    }
  }, []);

  const carregarMinhasCompras = useCallback(async () => {
    setCarregandoCompras(true);
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user) {
        setMinhasCompras([]);
        return;
      }

      const { data, error } = await supabase
        .from('pedidos')
        .select('*')
        .eq('comprador_id', user.id)
        .order('created_at', { ascending: false });

      if (error) throw error;
      setMinhasCompras(data || []);
    } catch {
      setMinhasCompras([]);
    } finally {
      setCarregandoCompras(false);
    }
  }, []);

  const carregarPedidosRecebidos = useCallback(async () => {
    setCarregandoPedidosProdutor(true);
    try {
      const { data, error } = await supabase
        .from('pedidos')
        .select('*')
        .order('created_at', { ascending: false });

      if (error) throw error;
      setPedidosRecebidos(data || []);
    } catch {
      setPedidosRecebidos([]);
    } finally {
      setCarregandoPedidosProdutor(false);
    }
  }, []);

  const alterarStatusPedidoProdutor = async (
    pedidoId: string,
    novoStatus: 'confirmado' | 'concluido' | 'cancelado'
  ) => {
    if (atualizandoPedidoId) return;
    setAtualizandoPedidoId(pedidoId);

    try {
      const { error } = await supabase
        .from('pedidos')
        .update({ status: novoStatus })
        .eq('id', pedidoId);

      if (error) throw error;

      setPedidosRecebidos((prev) =>
        prev.map((p) => (p.id === pedidoId ? { ...p, status: novoStatus } : p))
      );

      const msgs: Record<string, string> = {
        confirmado: 'Pedido confirmado com sucesso!',
        concluido: 'Pedido finalizado e marcado como entregue!',
        cancelado: 'Pedido recusado.',
      };

      exibirAlerta('Status Atualizado', msgs[novoStatus]);
    } catch (err: any) {
      exibirAlerta(
        'Erro ao atualizar pedido',
        err?.message || 'Não foi possível alterar o status no banco.'
      );
    } finally {
      setAtualizandoPedidoId(null);
    }
  };

  useEffect(() => {
    carregarProdutosDoBanco();
  }, [carregarProdutosDoBanco]);

  const onRefresh = () => {
    setAtualizando(true);
    carregarProdutosDoBanco();
  };

  const irParaInicio = () => {
    setProdutoEditando(null);
    setAbaAtiva('inicio');
    carregarProdutosDoBanco();
  };

  const abrirBusca = (termo = '') => {
    setTermoBuscaInicial(termo);
    setAbaAtiva('buscar');
  };

  const abrirAnunciar = () => {
    if (!isProdutor) return;
    setAbaAtiva('anunciar');
  };

  const abrirMinhasCompras = () => {
    setAbaAtiva('compras');
    carregarMinhasCompras();
  };

  const abrirPedidosProdutor = () => {
    setAbaAtiva('pedidos_produtor');
    carregarPedidosRecebidos();
  };

  const abrirPerfil = () => {
    setAbaAtiva('perfil');
  };

  const podeGerenciarProduto = (item: ProdutoBanco): boolean => {
    if (!isProdutor) return false;
    if (item.id.startsWith('exemplo-')) return false;
    if (item.produtor_id && usuarioLogadoId) {
      return item.produtor_id === usuarioLogadoId;
    }
    return true;
  };

  const excluirProdutoDireto = async (item: ProdutoBanco) => {
    const tituloItem = item.titulo || item.nome || 'este produto';

    const executar = async () => {
      try {
        const { error } = await supabase.from('produtos').delete().eq('id', item.id);
        if (error) throw error;

        setOfertas((prev) => prev.filter((p) => p.id !== item.id));
        exibirAlerta('Excluído', 'Produto excluído com sucesso!');
      } catch (err: any) {
        const msg = err?.message || 'Não foi possível excluir o produto.';
        exibirAlerta('Erro', msg);
      }
    };

    if (Platform.OS === 'web') {
      if (window.confirm(`Deseja realmente excluir "${tituloItem}"?`)) {
        executar();
      }
    } else {
      Alert.alert('Excluir Produto', `Deseja realmente excluir "${tituloItem}"?`, [
        { text: 'Cancelar', style: 'cancel' },
        { text: 'Excluir', style: 'destructive', onPress: executar },
      ]);
    }
  };

  const abrirDetalhesOferta = (item: ProdutoBanco) => {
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
      telefone: item.produtor_telefone,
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

  // Telas secundárias
  if (produtoEditando && isProdutor) {
    return (
      <Editar
        produtoId={produtoEditando.id}
        tituloInicial={produtoEditando.titulo || produtoEditando.nome || ''}
        precoInicial={String(produtoEditando.preco ?? '')}
        unidadeInicial={produtoEditando.unidade || 'Por Kg'}
        quantidadeInicial={produtoEditando.quantidade || ''}
        localizacaoInicial={produtoEditando.localizacao || produtoEditando.municipio || ''}
        descricaoInicial={produtoEditando.descricao || ''}
        onVoltar={() => setProdutoEditando(null)}
        onSalvar={() => {
          setProdutoEditando(null);
          carregarProdutosDoBanco();
        }}
        onRemover={() => {
          setProdutoEditando(null);
          carregarProdutosDoBanco();
        }}
      />
    );
  }

  if (produtoSelecionado) {
    return (
      <Detalhes
        produto={produtoSelecionado}
        onVoltar={() => {
          setProdutoSelecionado(null);
          if (abaAtiva === 'compras') {
            carregarMinhasCompras();
          }
        }}
      />
    );
  }

  if (abaAtiva === 'anunciar' && isProdutor) {
    return <Anunciar onFechar={irParaInicio} onConfirmar={irParaInicio} />;
  }

  if (abaAtiva === 'buscar') {
    return (
      <Buscar
        termoInicial={termoBuscaInicial}
        perfil={perfilAtual}
        onVoltarInicio={irParaInicio}
        onAbrirAnunciar={abrirAnunciar}
        onAbrirPerfil={abrirPerfil}
      />
    );
  }

  if (abaAtiva === 'perfil') {
    return (
      <Perfil
        perfil={perfilAtual}
        onMudarPerfil={(novoPerfil) => setPerfilAtual(novoPerfil)}
        onIrInicio={irParaInicio}
        onIrBuscar={() => abrirBusca('')}
        onIrAnunciar={abrirAnunciar}
        onIrCompras={abrirMinhasCompras}
        onIrPedidosProdutor={abrirPedidosProdutor}
        onEditarProduto={(prod) => setProdutoEditando(prod)}
        onSairApp={onSair}
      />
    );
  }

  const renderBottomBar = () => (
    <View style={styles.bottomTabBar}>
      <TouchableOpacity style={styles.tabItem} onPress={irParaInicio} activeOpacity={0.8}>
        <Text style={styles.tabIcon}>🏠</Text>
        <Text style={[styles.tabLabel, (abaAtiva as string) === 'inicio' && styles.tabLabelActive]}>
          Início
        </Text>
      </TouchableOpacity>

      <TouchableOpacity style={styles.tabItem} onPress={() => abrirBusca('')} activeOpacity={0.8}>
        <Text style={styles.tabIcon}>🔍</Text>
        <Text style={[styles.tabLabel, (abaAtiva as string) === 'buscar' && styles.tabLabelActive]}>
          Buscar
        </Text>
      </TouchableOpacity>

      {isProdutor ? (
        <>
          <TouchableOpacity style={styles.tabItem} onPress={abrirAnunciar} activeOpacity={0.8}>
            <View style={styles.announceCircle}>
              <Text style={styles.announcePlus}>+</Text>
            </View>
            <Text style={[styles.tabLabel, (abaAtiva as string) === 'anunciar' && styles.tabLabelActive]}>
              Anunciar
            </Text>
          </TouchableOpacity>

          <TouchableOpacity style={styles.tabItem} onPress={abrirPedidosProdutor} activeOpacity={0.8}>
            <Text style={styles.tabIcon}>📦</Text>
            <Text
              style={[
                styles.tabLabel,
                (abaAtiva as string) === 'pedidos_produtor' && styles.tabLabelActive,
              ]}
            >
              Pedidos
            </Text>
          </TouchableOpacity>
        </>
      ) : (
        <TouchableOpacity style={styles.tabItem} onPress={abrirMinhasCompras} activeOpacity={0.8}>
          <Text style={styles.tabIcon}>🛍️</Text>
          <Text style={[styles.tabLabel, (abaAtiva as string) === 'compras' && styles.tabLabelActive]}>
            Compras
          </Text>
        </TouchableOpacity>
      )}

      <TouchableOpacity style={styles.tabItem} onPress={abrirPerfil} activeOpacity={0.8}>
        <Text style={styles.tabIcon}>👤</Text>
        <Text style={[styles.tabLabel, (abaAtiva as string) === 'perfil' && styles.tabLabelActive]}>
          Perfil
        </Text>
      </TouchableOpacity>
    </View>
  );

  // Tela de Pedidos Recebidos (Produtor confirmar/finalizar pedidos)
  if (abaAtiva === 'pedidos_produtor' && isProdutor) {
    return (
      <SafeAreaView style={styles.homeContainer}>
        <StatusBar barStyle="light-content" />
        <View style={styles.homeTopHeader}>
          <View style={styles.homeHeaderRow}>
            <View style={styles.homeBrandRow}>
              <View style={styles.homeLogoBadge}>
                <Text style={{ fontSize: 18 }}>📦</Text>
              </View>
              <View>
                <Text style={styles.homeBrandTitle}>Pedidos Recebidos</Text>
                <Text style={styles.homeBrandSubtitle}>Confirme ou finalize entregas</Text>
              </View>
            </View>
            <TouchableOpacity style={styles.offlineBadge} onPress={carregarPedidosRecebidos}>
              <Text style={styles.offlineText}>↻ Atualizar</Text>
            </TouchableOpacity>
          </View>
        </View>

        <ScrollView style={styles.homeBody} contentContainerStyle={styles.homeBodyContent}>
          {carregandoPedidosProdutor ? (
            <ActivityIndicator size="large" color="#26673D" style={{ marginTop: 32 }} />
          ) : pedidosRecebidos.length === 0 ? (
            <View style={styles.emptyCategoryBox}>
              <Text style={{ fontSize: 28, marginBottom: 6 }}>📦</Text>
              <Text style={{ fontSize: 14, fontWeight: '700', color: '#4A2E1B', marginBottom: 4 }}>
                Nenhum pedido recebido ainda
              </Text>
              <TouchableOpacity style={styles.editActionBtn} onPress={irParaInicio}>
                <Text style={styles.editActionText}>Voltar ao Início</Text>
              </TouchableOpacity>
            </View>
          ) : (
            pedidosRecebidos.map((p) => {
              const statusAtual = (p.status || 'pendente').toLowerCase();
              const isPendente = statusAtual === 'pendente';
              const isConfirmado = statusAtual === 'confirmado';
              const ocupando = atualizandoPedidoId === p.id;

              return (
                <View key={p.id} style={styles.pedidoProdutorCard}>
                  <View style={styles.offerTopLine}>
                    <Text style={styles.offerTitle} numberOfLines={1}>
                      {p.produto_titulo}
                    </Text>

                    <View
                      style={[
                        styles.statusBadge,
                        isPendente && styles.statusPendente,
                        isConfirmado && styles.statusConfirmado,
                        statusAtual === 'concluido' && styles.statusConcluido,
                        statusAtual === 'cancelado' && styles.statusCancelado,
                      ]}
                    >
                      <Text style={styles.statusBadgeText}>
                        {statusAtual.toUpperCase()}
                      </Text>
                    </View>
                  </View>

                  <Text style={styles.offerLocation}>
                    📦 Quantidade: {p.quantidade_solicitada} • {formatarPrecoBRL(p.preco_unitario)}{' '}
                    {p.unidade || ''}
                  </Text>
                  <Text style={styles.offerLocation}>
                    📍 Local: {p.localizacao || 'A combinar'}
                  </Text>
                  <Text style={styles.offerQty}>
                    🕒 Data: {formatarDataBR(p.created_at)}
                  </Text>

                  {isPendente && (
                    <View style={styles.pedidoActionsRow}>
                      <TouchableOpacity
                        style={styles.confirmarPedidoBtn}
                        disabled={ocupando}
                        onPress={() => alterarStatusPedidoProdutor(p.id, 'confirmado')}
                      >
                        {ocupando ? (
                          <ActivityIndicator color="#FFFFFF" size="small" />
                        ) : (
                          <Text style={styles.confirmarPedidoText}>✓ Confirmar Pedido</Text>
                        )}
                      </TouchableOpacity>

                      <TouchableOpacity
                        style={styles.recusarPedidoBtn}
                        disabled={ocupando}
                        onPress={() => alterarStatusPedidoProdutor(p.id, 'cancelado')}
                      >
                        <Text style={styles.recusarPedidoText}>✕ Recusar</Text>
                      </TouchableOpacity>
                    </View>
                  )}

                  {isConfirmado && (
                    <TouchableOpacity
                      style={styles.concluirPedidoBtn}
                      disabled={ocupando}
                      onPress={() => alterarStatusPedidoProdutor(p.id, 'concluido')}
                    >
                      {ocupando ? (
                        <ActivityIndicator color="#FFFFFF" size="small" />
                      ) : (
                        <Text style={styles.confirmarPedidoText}>
                          ✓ Finalizar / Marcar como Entregue
                        </Text>
                      )}
                    </TouchableOpacity>
                  )}
                </View>
              );
            })
          )}
        </ScrollView>

        {renderBottomBar()}
      </SafeAreaView>
    );
  }

  // Tela de Histórico de Compras (Comprador)
  if (abaAtiva === 'compras' && !isProdutor) {
    return (
      <SafeAreaView style={styles.homeContainer}>
        <StatusBar barStyle="light-content" />
        <View style={styles.homeTopHeader}>
          <View style={styles.homeHeaderRow}>
            <View style={styles.homeBrandRow}>
              <View style={styles.homeLogoBadge}>
                <Text style={{ fontSize: 18 }}>🛍️</Text>
              </View>
              <View>
                <Text style={styles.homeBrandTitle}>Minhas Compras</Text>
                <Text style={styles.homeBrandSubtitle}>Histórico de pedidos registrados</Text>
              </View>
            </View>
            <TouchableOpacity style={styles.offlineBadge} onPress={carregarMinhasCompras}>
              <Text style={styles.offlineText}>↻ Atualizar</Text>
            </TouchableOpacity>
          </View>
        </View>

        <ScrollView style={styles.homeBody} contentContainerStyle={styles.homeBodyContent}>
          {carregandoCompras ? (
            <ActivityIndicator size="large" color="#26673D" style={{ marginTop: 32 }} />
          ) : minhasCompras.length === 0 ? (
            <View style={styles.emptyCategoryBox}>
              <Text style={{ fontSize: 28, marginBottom: 6 }}>🛒</Text>
              <Text style={{ fontSize: 14, fontWeight: '700', color: '#4A2E1B', marginBottom: 4 }}>
                Nenhuma compra registrada ainda
              </Text>
              <TouchableOpacity style={styles.editActionBtn} onPress={irParaInicio}>
                <Text style={styles.editActionText}>Ver Ofertas</Text>
              </TouchableOpacity>
            </View>
          ) : (
            minhasCompras.map((p) => (
              <View key={p.id} style={styles.offerCard}>
                {p.produto_imagem ? (
                  <Image source={{ uri: p.produto_imagem }} style={styles.offerThumbImage} />
                ) : (
                  <View style={[styles.offerThumb, { backgroundColor: '#3B2314' }]}>
                    <Text style={{ fontSize: 28 }}>📦</Text>
                  </View>
                )}
                <View style={styles.offerInfo}>
                  <View style={styles.offerTopLine}>
                    <Text style={styles.offerTitle} numberOfLines={1}>
                      {p.produto_titulo}
                    </Text>
                    <Text style={styles.offerPrice}>{formatarPrecoBRL(p.preco_unitario)}</Text>
                  </View>
                  <Text style={styles.offerLocation} numberOfLines={1}>
                    Produtor: {p.produtor_nome || 'Produtor AGROEX'} • {formatarDataBR(p.created_at)}
                  </Text>
                  <Text style={styles.offerQty}>
                    Qtd: {p.quantidade_solicitada} • Status: {(p.status || 'pendente').toUpperCase()}
                  </Text>
                </View>
              </View>
            ))
          )}
        </ScrollView>

        {renderBottomBar()}
      </SafeAreaView>
    );
  }

  const ofertasFiltradas =
    categoriaSelecionada === 'Todas'
      ? ofertas
      : ofertas.filter((item) => classificarCategoriaProduto(item) === categoriaSelecionada);

  const renderCardOferta = (item: ProdutoBanco) => {
    const tituloItem = item.titulo || item.nome || 'Produto Rural';
    const localItem = item.localizacao || item.municipio || 'Alto Sertão Alagoano';
    const catItem = classificarCategoriaProduto(item);
    const unidadeCurta = item.unidade
      ? `/${item.unidade.replace(/^Por\s+/i, '').toLowerCase()}`
      : '';
    const gerenciavel = podeGerenciarProduto(item);

    return (
      <View key={item.id} style={styles.offerCard}>
        {item.imagem_url ? (
          <Image source={{ uri: item.imagem_url }} style={styles.offerThumbImage} resizeMode="cover" />
        ) : (
          <View style={[styles.offerThumb, { backgroundColor: '#3B2314' }]}>
            <Text style={{ fontSize: 30 }}>{escolherIconeProduto(tituloItem, catItem)}</Text>
            <Text style={styles.offerThumbTag}>ALAGOAS</Text>
          </View>
        )}

        <View style={styles.offerInfo}>
          <View style={styles.offerTopLine}>
            <Text style={styles.offerTitle} numberOfLines={1}>
              {tituloItem}
            </Text>
            <Text style={styles.offerPrice}>
              {formatarPrecoBRL(item.preco)}
              {unidadeCurta}
            </Text>
          </View>

          <Text style={styles.offerLocation} numberOfLines={1}>
            📍 {localItem}
          </Text>

          <View style={styles.offerBottomLine}>
            <Text style={styles.offerQty} numberOfLines={1}>
              Qtd: {item.quantidade || 'Disponível'}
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
                style={styles.negotiateBtn}
                activeOpacity={0.7}
                onPress={() => abrirDetalhesOferta(item)}
              >
                <Text style={styles.negotiateText}>{isProdutor ? '💬 Negociar' : '🛒 Comprar'}</Text>
              </TouchableOpacity>
            )}
          </View>
        </View>
      </View>
    );
  };

  return (
    <SafeAreaView style={styles.homeContainer}>
      <StatusBar barStyle="light-content" />

      <View style={styles.homeTopHeader}>
        <View style={styles.homeHeaderRow}>
          <View style={styles.homeBrandRow}>
            <View style={styles.homeLogoBadge}>
              <Text style={{ fontSize: 18 }}>🌾</Text>
            </View>
            <View>
              <Text style={styles.homeBrandTitle}>AGROEX</Text>
              <Text style={styles.homeBrandSubtitle}>Alto Sertão Alagoano</Text>
            </View>
          </View>

          <View style={styles.offlineBadge}>
            <Text style={styles.offlineText}>{isProdutor ? '🌱 Produtor' : '🛒 Comprador'}</Text>
          </View>
        </View>

        <TouchableOpacity style={styles.searchBarFake} activeOpacity={0.85} onPress={() => abrirBusca('')}>
          <Text style={{ fontSize: 15, marginRight: 8 }}>🔍</Text>
          <Text style={styles.searchPlaceholder}>Buscar queijo, milho, gado, frutas...</Text>
        </TouchableOpacity>
      </View>

      <ScrollView
        style={styles.homeBody}
        contentContainerStyle={styles.homeBodyContent}
        refreshControl={<RefreshControl refreshing={atualizando} onRefresh={onRefresh} tintColor="#26673D" />}
      >
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Categorias</Text>
          {categoriaSelecionada !== 'Todas' && (
            <TouchableOpacity onPress={() => setCategoriaSelecionada('Todas')}>
              <Text style={styles.clearFilterText}>Ver todas</Text>
            </TouchableOpacity>
          )}
        </View>

        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.categoriesScroll}>
          {CATEGORIAS_LISTA.map((cat) => {
            const ativa = categoriaSelecionada === cat.nome;
            return (
              <TouchableOpacity
                key={cat.nome}
                style={[styles.categoryChip, ativa && styles.categoryChipActive]}
                activeOpacity={0.8}
                onPress={() => setCategoriaSelecionada(ativa ? 'Todas' : cat.nome)}
              >
                <View style={[styles.categoryIconBox, { backgroundColor: cat.corFundo }]}>
                  <Text style={{ fontSize: 20 }}>{cat.icone}</Text>
                </View>
                <Text style={[styles.categoryLabel, ativa && styles.categoryLabelActive]} numberOfLines={2}>
                  {cat.nome}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>
            {categoriaSelecionada === 'Todas' ? 'Ofertas Recentes' : categoriaSelecionada}
          </Text>
          <Text style={styles.countText}>{ofertasFiltradas.length} itens</Text>
        </View>

        {carregandoOfertas ? (
          <ActivityIndicator size="large" color="#26673D" style={{ marginTop: 28 }} />
        ) : ofertasFiltradas.length === 0 ? (
          <View style={styles.emptyCategoryBox}>
            <Text style={{ fontSize: 28, marginBottom: 6 }}>🌾</Text>
            <Text style={{ fontSize: 14, fontWeight: '700', color: '#4A2E1B', marginBottom: 4 }}>
              Nenhuma oferta nesta categoria
            </Text>
            <TouchableOpacity style={styles.editActionBtn} onPress={() => setCategoriaSelecionada('Todas')}>
              <Text style={styles.editActionText}>Mostrar todas as ofertas</Text>
            </TouchableOpacity>
          </View>
        ) : (
          ofertasFiltradas.map(renderCardOferta)
        )}
      </ScrollView>

      {renderBottomBar()}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  homeContainer: {
    flex: 1,
    backgroundColor: '#FAF6EE',
  },
  homeTopHeader: {
    backgroundColor: '#52331D',
    paddingHorizontal: 18,
    paddingTop: 14,
    paddingBottom: 18,
    borderBottomLeftRadius: 22,
    borderBottomRightRadius: 22,
  },
  homeHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 14,
  },
  homeBrandRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  homeLogoBadge: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: '#6E472B',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 10,
  },
  homeBrandTitle: {
    color: '#FFFFFF',
    fontSize: 17,
    fontWeight: '800',
    letterSpacing: 1,
  },
  homeBrandSubtitle: {
    color: '#E6C9A2',
    fontSize: 11,
    fontWeight: '500',
  },
  offlineBadge: {
    backgroundColor: '#6E472B',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 12,
  },
  offlineText: {
    color: '#FAF6EE',
    fontSize: 11,
    fontWeight: '700',
  },
  searchBarFake: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    paddingHorizontal: 14,
    height: 44,
  },
  searchPlaceholder: {
    color: '#8C7E6A',
    fontSize: 13,
  },
  homeBody: {
    flex: 1,
  },
  homeBodyContent: {
    padding: 18,
    paddingBottom: 32,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: '#3B2314',
  },
  clearFilterText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#26673D',
  },
  countText: {
    fontSize: 12,
    color: '#8C7E6A',
    fontWeight: '600',
  },
  categoriesScroll: {
    marginBottom: 20,
  },
  categoryChip: {
    width: 96,
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 10,
    marginRight: 10,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#EADFD0',
  },
  categoryChipActive: {
    borderColor: '#26673D',
    backgroundColor: '#F0F7F2',
  },
  categoryIconBox: {
    width: 42,
    height: 42,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 6,
  },
  categoryLabel: {
    fontSize: 11,
    fontWeight: '600',
    color: '#4A2E1B',
    textAlign: 'center',
  },
  categoryLabelActive: {
    color: '#26673D',
    fontWeight: '700',
  },
  offerCard: {
    flexDirection: 'row',
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 12,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#EADFD0',
  },
  offerThumb: {
    width: 78,
    height: 78,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  offerThumbImage: {
    width: 78,
    height: 78,
    borderRadius: 12,
    marginRight: 12,
  },
  offerThumbTag: {
    color: '#E6C9A2',
    fontSize: 8,
    fontWeight: '800',
    marginTop: 4,
    letterSpacing: 0.8,
  },
  offerInfo: {
    flex: 1,
    justifyContent: 'space-between',
  },
  offerTopLine: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 6,
  },
  offerTitle: {
    flex: 1,
    fontSize: 14,
    fontWeight: '700',
    color: '#3B2314',
  },
  offerPrice: {
    fontSize: 14,
    fontWeight: '800',
    color: '#26673D',
  },
  offerLocation: {
    fontSize: 11,
    color: '#7A6C59',
    marginVertical: 3,
  },
  offerBottomLine: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  offerQty: {
    fontSize: 11,
    color: '#8C7E6A',
    fontWeight: '600',
    flexShrink: 1,
  },
  negotiateBtn: {
    backgroundColor: '#26673D',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
  },
  negotiateText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '700',
  },
  ownerActionsRow: {
    flexDirection: 'row',
    gap: 6,
  },
  editActionBtn: {
    backgroundColor: '#F3ECE1',
    paddingHorizontal: 8,
    paddingVertical: 5,
    borderRadius: 8,
  },
  editActionText: {
    color: '#52331D',
    fontSize: 11,
    fontWeight: '700',
  },
  deleteActionBtn: {
    backgroundColor: '#FDECEC',
    paddingHorizontal: 8,
    paddingVertical: 5,
    borderRadius: 8,
  },
  deleteActionText: {
    color: '#B42318',
    fontSize: 11,
    fontWeight: '700',
  },
  emptyCategoryBox: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 24,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#EADFD0',
  },
  pedidoProdutorCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 14,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#EADFD0',
  },
  statusBadge: {
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: 8,
    backgroundColor: '#EFE8DA',
  },
  statusPendente: {
    backgroundColor: '#FFF3CD',
  },
  statusConfirmado: {
    backgroundColor: '#D6F5E3',
  },
  statusConcluido: {
    backgroundColor: '#D1E7DD',
  },
  statusCancelado: {
    backgroundColor: '#FDECEC',
  },
  statusBadgeText: {
    fontSize: 10,
    fontWeight: '800',
    color: '#3B2314',
  },
  pedidoActionsRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 12,
  },
  confirmarPedidoBtn: {
    flex: 2,
    backgroundColor: '#26673D',
    paddingVertical: 10,
    borderRadius: 10,
    alignItems: 'center',
  },
  concluirPedidoBtn: {
    marginTop: 12,
    backgroundColor: '#1E5631',
    paddingVertical: 10,
    borderRadius: 10,
    alignItems: 'center',
  },
  confirmarPedidoText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '800',
  },
  recusarPedidoBtn: {
    flex: 1,
    backgroundColor: '#FDECEC',
    paddingVertical: 10,
    borderRadius: 10,
    alignItems: 'center',
  },
  recusarPedidoText: {
    color: '#B42318',
    fontSize: 12,
    fontWeight: '700',
  },
  bottomTabBar: {
    flexDirection: 'row',
    backgroundColor: '#FFFFFF',
    borderTopWidth: 1,
    borderTopColor: '#EADFD0',
    paddingVertical: 8,
    paddingHorizontal: 12,
    justifyContent: 'space-around',
    alignItems: 'center',
  },
  tabItem: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabIcon: {
    fontSize: 18,
    marginBottom: 2,
  },
  tabLabel: {
    fontSize: 11,
    color: '#8C7E6A',
    fontWeight: '600',
  },
  tabLabelActive: {
    color: '#26673D',
    fontWeight: '800',
  },
  announceCircle: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: '#26673D',
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: -12,
    marginBottom: 2,
  },
  announcePlus: {
    color: '#FFFFFF',
    fontSize: 20,
    fontWeight: '700',
    lineHeight: 22,
  },
});