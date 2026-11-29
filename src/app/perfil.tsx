import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Modal,
  Platform,
  RefreshControl,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { supabase } from '../services/supabase';

interface ProdutoBanco {
  id: string;
  titulo?: string;
  nome?: string;
  preco?: number;
  unidade?: string;
  quantidade?: number | string;
  localizacao?: string;
  municipio?: string;
  descricao?: string;
  produtor_id?: string | null;
  produtor_nome?: string;
}

interface PedidoBanco {
  id: string;
  created_at: string;
  produto_titulo: string;
  preco_unitario: number;
  unidade?: string;
  quantidade_solicitada: number | string;
  produtor_nome?: string;
  status?: string;
}

interface PerfilUsuarioBanco {
  nome: string;
  iniciais: string;
  localizacao: string;
  tipoPerfil: 'produtor' | 'comprador';
  telefone: string;
}

interface PerfilProps {
  perfil?: 'produtor' | 'comprador';
  onMudarPerfil?: (novoPerfil: 'produtor' | 'comprador') => void;
  onIrInicio?: () => void;
  onIrBuscar?: () => void;
  onIrAnunciar?: () => void;
  onIrCompras?: () => void;
  onIrPedidosProdutor?: () => void;
  onEditarProduto?: (produto: ProdutoBanco) => void;
  onSairApp?: () => void;
}

function obterIniciais(nome?: string): string {
  if (!nome) return 'AG';
  const partes = nome.trim().split(/\s+/);
  if (partes.length === 1) return partes[0].slice(0, 2).toUpperCase();
  return `${partes[0][0]}${partes[partes.length - 1][0]}`.toUpperCase();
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
      timeZone: 'America/Sao_Paulo',
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
    });
  } catch {
    return '';
  }
}

function formatarQuantidadeComUnidade(
  qtd?: number | string,
  unidade?: string,
  textoVazio = 'Disponível'
): string {
  if (qtd === null || qtd === undefined || qtd === '') return textoVazio;
  const unidadeLimpa = (unidade || '')
    .replace(/^Por\s+/i, '')
    .replace('/', '')
    .trim();

  if (typeof qtd === 'number') {
    return unidadeLimpa ? `${qtd} ${unidadeLimpa}` : String(qtd);
  }

  return String(qtd);
}

function ehApenasNumeros(texto?: string): boolean {
  if (!texto) return true;
  return /^\d+$/.test(texto.replace(/[\s()-]/g, ''));
}

function montarLocalizacao(registro: any): string {
  if (!registro) return '';
  if (registro.localizacao) return registro.localizacao;

  const partes = [
    registro.endereco || registro.onde_mora || registro.comunidade || registro.sitio,
    registro.municipio || registro.cidade,
  ].filter(Boolean);

  return partes.join(' • ');
}

export default function Perfil({
  perfil = 'produtor',
  onMudarPerfil,
  onIrInicio,
  onIrBuscar,
  onIrAnunciar,
  onIrCompras,
  onIrPedidosProdutor,
  onEditarProduto,
  onSairApp,
}: PerfilProps) {
  const [sincronizacaoAtiva, setSincronizacaoAtiva] = useState(true);

  const [dadosUsuario, setDadosUsuario] = useState<PerfilUsuarioBanco>({
    nome: perfil === 'produtor' ? 'Produtor Rural' : 'Comprador Regional',
    iniciais: perfil === 'produtor' ? 'PR' : 'CR',
    localizacao: 'Alto Sertão Alagoano',
    tipoPerfil: perfil,
    telefone: '',
  });

  const [modalEditarVisivel, setModalEditarVisivel] = useState(false);
  const [modalSobreVisivel, setModalSobreVisivel] = useState(false);
  const [nomeEditado, setNomeEditado] = useState('');
  const [localEditado, setLocalEditado] = useState('');
  const [perfilEditado, setPerfilEditado] = useState<'produtor' | 'comprador'>(perfil);
  const [salvandoPerfil, setSalvandoPerfil] = useState(false);

  const [meusAnuncios, setMeusAnuncios] = useState<ProdutoBanco[]>([]);
  const [minhasCompras, setMinhasCompras] = useState<PedidoBanco[]>([]);
  const [carregando, setCarregando] = useState(true);
  const [atualizando, setAtualizando] = useState(false);

  const isProdutor = dadosUsuario.tipoPerfil === 'produtor';

  const exibirAlerta = (titulo: string, mensagem: string) => {
    if (Platform.OS === 'web') {
      window.alert(`${titulo}\n\n${mensagem}`);
    } else {
      Alert.alert(titulo, mensagem);
    }
  };

  const carregarDadosPerfilEProdutos = useCallback(async () => {
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();

      const meta = user?.user_metadata || {};
      const telefoneExtraido =
        meta.telefone ||
        meta.phone ||
        (user?.email?.endsWith('@agroex.app') ? user.email.split('@')[0] : '');

      let nomeUsuario =
        meta.nome_completo ||
        meta.nome ||
        meta.full_name ||
        meta.name ||
        '';

      let localUsuario = montarLocalizacao(meta);

      let tipoPerfilUsuario: 'produtor' | 'comprador' =
        (meta.perfil as 'produtor' | 'comprador') || perfil;

      let usuarioTabela: any = null;

      if (user?.id) {
        const { data } = await supabase
          .from('usuarios')
          .select('*')
          .eq('id', user.id)
          .maybeSingle();
        usuarioTabela = data;
      }

      if (!usuarioTabela && telefoneExtraido) {
        const { data } = await supabase
          .from('usuarios')
          .select('*')
          .eq('telefone', telefoneExtraido)
          .maybeSingle();
        usuarioTabela = data;
      }

      if (usuarioTabela) {
        nomeUsuario =
          usuarioTabela.nome_completo ||
          usuarioTabela.nome ||
          nomeUsuario;

        const localTabela = montarLocalizacao(usuarioTabela);
        if (localTabela) {
          localUsuario = localTabela;
        }

        if (
          usuarioTabela.perfil === 'produtor' ||
          usuarioTabela.perfil === 'comprador'
        ) {
          tipoPerfilUsuario = usuarioTabela.perfil;
        }
      }

      if (tipoPerfilUsuario === 'produtor') {
        const { data: produtosData, error: erroProdutos } = await supabase
          .from('produtos')
          .select('*')
          .order('id', { ascending: false });

        if (erroProdutos) throw erroProdutos;

        const listaProdutos = produtosData || [];
        const doProprioUsuario = user?.id
          ? listaProdutos.filter((p) => !p.produtor_id || p.produtor_id === user.id)
          : listaProdutos;

        setMeusAnuncios(doProprioUsuario);

        const primeiroProdutoComDados = doProprioUsuario.find(
          (p) =>
            (p.produtor_nome && !ehApenasNumeros(p.produtor_nome)) ||
            p.localizacao ||
            p.municipio
        );

        if ((!nomeUsuario || ehApenasNumeros(nomeUsuario)) && primeiroProdutoComDados?.produtor_nome) {
          nomeUsuario = primeiroProdutoComDados.produtor_nome;
        }

        if (!localUsuario && primeiroProdutoComDados) {
          localUsuario = montarLocalizacao(primeiroProdutoComDados);
        }
      } else {
        if (user?.id) {
          const { data: pedidosData } = await supabase
            .from('pedidos')
            .select('*')
            .eq('comprador_id', user.id)
            .order('created_at', { ascending: false });

          setMinhasCompras(pedidosData || []);
        } else {
          setMinhasCompras([]);
        }
      }

      const nomeFinal =
        nomeUsuario && !ehApenasNumeros(nomeUsuario)
          ? nomeUsuario
          : tipoPerfilUsuario === 'produtor'
          ? 'Produtor Rural'
          : 'Comprador Regional';

      const localFinal = localUsuario || 'Alto Sertão Alagoano';

      setDadosUsuario({
        nome: nomeFinal,
        iniciais: obterIniciais(nomeFinal),
        localizacao: localFinal,
        tipoPerfil: tipoPerfilUsuario,
        telefone: telefoneExtraido,
      });
    } catch {
      setMeusAnuncios([]);
      setMinhasCompras([]);
    } finally {
      setCarregando(false);
      setAtualizando(false);
    }
  }, [perfil]);

  useEffect(() => {
    carregarDadosPerfilEProdutos();
  }, [carregarDadosPerfilEProdutos]);

  const onRefresh = () => {
    setAtualizando(true);
    carregarDadosPerfilEProdutos();
  };

  const abrirModalEditarPerfil = () => {
    setNomeEditado(dadosUsuario.nome);
    setLocalEditado(dadosUsuario.localizacao);
    setPerfilEditado(dadosUsuario.tipoPerfil);
    setModalEditarVisivel(true);
  };

  const salvarAlteracoesPerfil = async () => {
    if (!nomeEditado.trim()) {
      exibirAlerta('Campo obrigatório', 'Informe o seu nome para salvar.');
      return;
    }

    setSalvandoPerfil(true);
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (user) {
        await supabase.auth.updateUser({
          data: {
            nome_completo: nomeEditado.trim(),
            localizacao: localEditado.trim(),
            perfil: perfilEditado,
          },
        });

        await supabase
          .from('usuarios')
          .update({
            nome_completo: nomeEditado.trim(),
            endereco: localEditado.trim(),
            perfil: perfilEditado,
          })
          .eq('id', user.id);
      }

      const nomeAtualizado = nomeEditado.trim();
      const localAtualizado = localEditado.trim() || 'Alto Sertão Alagoano';

      setDadosUsuario((prev) => ({
        ...prev,
        nome: nomeAtualizado,
        iniciais: obterIniciais(nomeAtualizado),
        localizacao: localAtualizado,
        tipoPerfil: perfilEditado,
      }));

      setModalEditarVisivel(false);

      if (onMudarPerfil && perfilEditado !== dadosUsuario.tipoPerfil) {
        onMudarPerfil(perfilEditado);
      }

      carregarDadosPerfilEProdutos();
      exibirAlerta('Perfil Atualizado', 'Suas informações foram salvas com sucesso!');
    } catch (err: any) {
      exibirAlerta(
        'Erro ao salvar',
        err?.message || 'Não foi possível atualizar o perfil.'
      );
    } finally {
      setSalvandoPerfil(false);
    }
  };

  const handleSair = async () => {
    try {
      await supabase.auth.signOut();
    } catch {
      // ignora erro caso já esteja deslogado
    }
    if (onSairApp) {
      onSairApp();
    }
  };

  const handleExcluirDireto = (item: ProdutoBanco) => {
    if (!isProdutor) return;
    const tituloItem = item.titulo || item.nome || 'este produto';

    const executarExclusao = async () => {
      try {
        const { error } = await supabase
          .from('produtos')
          .delete()
          .eq('id', item.id);

        if (error) throw error;

        setMeusAnuncios((prev) => prev.filter((p) => p.id !== item.id));
        exibirAlerta('Sucesso', 'Anúncio excluído com sucesso!');
      } catch (err: any) {
        exibirAlerta('Erro', err?.message || 'Não foi possível excluir o anúncio.');
      }
    };

    if (Platform.OS === 'web') {
      if (window.confirm(`Deseja realmente excluir "${tituloItem}"?`)) {
        executarExclusao();
      }
    } else {
      Alert.alert(
        'Excluir Anúncio',
        `Deseja realmente excluir "${tituloItem}"?`,
        [
          { text: 'Cancelar', style: 'cancel' },
          { text: 'Excluir', style: 'destructive', onPress: executarExclusao },
        ]
      );
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="light-content" />

      {/* Cabeçalho Marrom Escuro com Nome e Localização */}
      <View style={styles.topHeader}>
        <View style={styles.userRow}>
          <View style={styles.avatarCircle}>
            <Text style={styles.avatarText}>{dadosUsuario.iniciais}</Text>
          </View>

          <View style={styles.userInfo}>
            <Text style={styles.userName} numberOfLines={1}>
              {dadosUsuario.nome}
            </Text>
            <Text style={styles.userLocation} numberOfLines={2}>
              📍 {dadosUsuario.localizacao}
            </Text>
          </View>
        </View>

        <View style={styles.headerDivider} />

        {/* Estatísticas Dinâmicas */}
        <View style={styles.statsRow}>
          <View style={styles.statBox}>
            <Text style={styles.statGreenValue}>
              {isProdutor
                ? `${meusAnuncios.length} ${meusAnuncios.length === 1 ? 'Ativo' : 'Ativos'}`
                : `${minhasCompras.length} ${minhasCompras.length === 1 ? 'Pedido' : 'Pedidos'}`}
            </Text>
            <Text style={styles.statLabel}>
              {isProdutor ? 'Meus Anúncios' : 'Minhas Compras'}
            </Text>
          </View>

          <View style={styles.statBox}>
            <Text style={styles.statGoldValue}>
              {isProdutor ? 'Produtor' : 'Comprador'}
            </Text>
            <Text style={styles.statLabel}>Tipo de Conta</Text>
          </View>
        </View>
      </View>

      {/* Corpo Claro */}
      <ScrollView
        style={styles.body}
        contentContainerStyle={styles.bodyContent}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl refreshing={atualizando} onRefresh={onRefresh} />
        }
      >
        {isProdutor ? (
          <>
            {/* Cabeçalho da Seção: Gestão de Anúncios (Produtor) */}
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>Gestão de Anúncios</Text>

              <TouchableOpacity
                style={styles.newAdButton}
                activeOpacity={0.85}
                onPress={onIrAnunciar}
              >
                <Text style={styles.newAdButtonText}>+ Novo Anúncio</Text>
              </TouchableOpacity>
            </View>

            {carregando ? (
              <View style={styles.loadingBox}>
                <ActivityIndicator size="large" color="#26673D" />
                <Text style={styles.loadingText}>Carregando seus anúncios...</Text>
              </View>
            ) : meusAnuncios.length === 0 ? (
              <View style={styles.emptyAdsBox}>
                <Text style={styles.emptyAdsTitle}>Nenhum anúncio cadastrado</Text>
                <Text style={styles.emptyAdsSubtitle}>
                  Toque em "+ Novo Anúncio" para publicar sua produção no aplicativo.
                </Text>
              </View>
            ) : (
              meusAnuncios.map((item) => {
                const tituloItem = item.titulo || item.nome || 'Produto Rural';
                const unidadeCurta = item.unidade
                  ? `/${item.unidade.replace(/^Por\s+/i, '').toLowerCase()}`
                  : '';
                const qtdFormatada = formatarQuantidadeComUnidade(
                  item.quantidade,
                  item.unidade,
                  'Disponível'
                );
                const resumoItem = `${formatarPrecoBRL(item.preco)}${unidadeCurta} • ${qtdFormatada}`;

                return (
                  <View key={item.id} style={styles.adCard}>
                    <View style={styles.adInfo}>
                      <Text style={styles.adTitle} numberOfLines={1}>
                        {tituloItem}
                      </Text>
                      <Text style={styles.adSubtitle} numberOfLines={1}>
                        {resumoItem}
                      </Text>
                    </View>

                    <View style={styles.adActionsRow}>
                      {onEditarProduto && (
                        <TouchableOpacity
                          style={styles.editButton}
                          activeOpacity={0.8}
                          onPress={() => onEditarProduto(item)}
                        >
                          <Text style={styles.editButtonText}>Editar</Text>
                        </TouchableOpacity>
                      )}

                      <TouchableOpacity
                        style={styles.deleteButton}
                        activeOpacity={0.8}
                        onPress={() => handleExcluirDireto(item)}
                      >
                        <Text style={styles.deleteButtonText}>🗑️</Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                );
              })
            )}
          </>
        ) : (
          <>
            {/* Cabeçalho da Seção: Histórico de Compras (Comprador) */}
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>Minhas Compras</Text>

              <TouchableOpacity
                style={styles.newAdButton}
                activeOpacity={0.85}
                onPress={onIrBuscar}
              >
                <Text style={styles.newAdButtonText}>🔍 Buscar Ofertas</Text>
              </TouchableOpacity>
            </View>

            {carregando ? (
              <View style={styles.loadingBox}>
                <ActivityIndicator size="large" color="#26673D" />
                <Text style={styles.loadingText}>Carregando suas compras...</Text>
              </View>
            ) : minhasCompras.length === 0 ? (
              <View style={styles.emptyAdsBox}>
                <Text style={styles.emptyAdsTitle}>Nenhuma compra registrada</Text>
                <Text style={styles.emptyAdsSubtitle}>
                  Explore os produtos disponíveis na região e faça seu primeiro pedido.
                </Text>
              </View>
            ) : (
              minhasCompras.map((pedido) => {
                const qtdPedidoFormatada = formatarQuantidadeComUnidade(
                  pedido.quantidade_solicitada,
                  pedido.unidade,
                  '1'
                );

                return (
                  <View key={pedido.id} style={styles.adCard}>
                    <View style={styles.adInfo}>
                      <Text style={styles.adTitle} numberOfLines={1}>
                        {pedido.produto_titulo}
                      </Text>
                      <Text style={styles.adSubtitle} numberOfLines={1}>
                        {formatarPrecoBRL(pedido.preco_unitario)} • Qtd:{' '}
                        {qtdPedidoFormatada}
                      </Text>
                      <Text style={styles.orderMetaText} numberOfLines={1}>
                        Produtor: {pedido.produtor_nome || 'Produtor AGROEX'} •{' '}
                        {formatarDataBR(pedido.created_at)}
                      </Text>
                    </View>

                    <View style={styles.statusBadge}>
                      <Text style={styles.statusBadgeText}>
                        {(pedido.status || 'pendente').toUpperCase()}
                      </Text>
                    </View>
                  </View>
                );
              })
            )}
          </>
        )}

        {/* Seção Configurações da Conta */}
        <Text style={[styles.sectionTitle, { marginTop: 10, marginBottom: 6 }]}>
          Configurações & Informações
        </Text>

        <TouchableOpacity
          style={styles.optionCard}
          activeOpacity={0.8}
          onPress={abrirModalEditarPerfil}
        >
          <View style={styles.optionLeft}>
            <Text style={styles.optionIcon}>✏️</Text>
            <Text style={styles.optionText}>Editar Perfil</Text>
          </View>
          <Text style={styles.optionChevron}>Alterar dados / tipo ›</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.optionCard}
          activeOpacity={0.8}
          onPress={() => setModalSobreVisivel(true)}
        >
          <View style={styles.optionLeft}>
            <Text style={styles.optionIcon}>ℹ️</Text>
            <Text style={styles.optionText}>Sobre o App</Text>
          </View>
          <Text style={styles.optionChevron}>v2.4 ›</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.optionCard}
          activeOpacity={0.8}
          onPress={() => setSincronizacaoAtiva(!sincronizacaoAtiva)}
        >
          <View style={styles.optionLeft}>
            <Text style={styles.optionIcon}>📶</Text>
            <Text style={styles.optionText}>Sincronização Online</Text>
          </View>
          <Text
            style={[
              styles.optionStatusGreen,
              !sincronizacaoAtiva && { color: '#8C7F70' },
            ]}
          >
            {sincronizacaoAtiva ? 'Ativa' : 'Pausada'}
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.optionCard}
          activeOpacity={0.8}
          onPress={handleSair}
        >
          <View style={styles.optionLeft}>
            <Text style={styles.logoutIcon}>↪</Text>
            <Text style={styles.logoutText}>Sair do Aplicativo</Text>
          </View>
        </TouchableOpacity>
      </ScrollView>

      {/* Modal: Editar Perfil */}
      <Modal
        visible={modalEditarVisivel}
        transparent
        animationType="fade"
        onRequestClose={() => setModalEditarVisivel(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Editar Perfil</Text>
              <TouchableOpacity
                onPress={() => setModalEditarVisivel(false)}
                hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
              >
                <Text style={styles.modalCloseText}>✕</Text>
              </TouchableOpacity>
            </View>

            <Text style={styles.inputLabel}>Tipo de Conta</Text>
            <View style={styles.profileSwitchRow}>
              <TouchableOpacity
                style={[
                  styles.profileSwitchBtn,
                  perfilEditado === 'produtor' && styles.profileSwitchBtnActive,
                ]}
                activeOpacity={0.85}
                onPress={() => setPerfilEditado('produtor')}
              >
                <Text
                  style={[
                    styles.profileSwitchText,
                    perfilEditado === 'produtor' && styles.profileSwitchTextActive,
                  ]}
                >
                  🚜 Produtor
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[
                  styles.profileSwitchBtn,
                  perfilEditado === 'comprador' && styles.profileSwitchBtnActive,
                ]}
                activeOpacity={0.85}
                onPress={() => setPerfilEditado('comprador')}
              >
                <Text
                  style={[
                    styles.profileSwitchText,
                    perfilEditado === 'comprador' && styles.profileSwitchTextActive,
                  ]}
                >
                  🧺 Comprador
                </Text>
              </TouchableOpacity>
            </View>

            <Text style={styles.helperHint}>
              {perfilEditado === 'produtor'
                ? 'Como Produtor, você poderá publicar anúncios e gerenciar sua produção.'
                : 'Como Comprador, você poderá buscar ofertas e registrar suas compras.'}
            </Text>

            <Text style={styles.inputLabel}>Nome Completo</Text>
            <TextInput
              style={styles.modalInput}
              placeholder="Seu nome"
              placeholderTextColor="#9E9284"
              value={nomeEditado}
              onChangeText={setNomeEditado}
            />

            <Text style={styles.inputLabel}>Comunidade / Município</Text>
            <TextInput
              style={styles.modalInput}
              placeholder="Ex: Sítio São José • Delmiro Gouveia"
              placeholderTextColor="#9E9284"
              value={localEditado}
              onChangeText={setLocalEditado}
            />

            <View style={styles.modalActionsRow}>
              <TouchableOpacity
                style={styles.modalCancelBtn}
                onPress={() => setModalEditarVisivel(false)}
                disabled={salvandoPerfil}
              >
                <Text style={styles.modalCancelText}>Cancelar</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.modalSaveBtn}
                onPress={salvarAlteracoesPerfil}
                disabled={salvandoPerfil}
              >
                {salvandoPerfil ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <Text style={styles.modalSaveText}>Salvar Alterações</Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Modal: Sobre o App */}
      <Modal
        visible={modalSobreVisivel}
        transparent
        animationType="fade"
        onRequestClose={() => setModalSobreVisivel(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Sobre o AGROEX Sertão</Text>
              <TouchableOpacity
                onPress={() => setModalSobreVisivel(false)}
                hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
              >
                <Text style={styles.modalCloseText}>✕</Text>
              </TouchableOpacity>
            </View>

            <View style={styles.aboutLogoCenter}>
              <View style={styles.aboutLogoBox}>
                <Text style={{ fontSize: 32 }}>🌾</Text>
              </View>
              <Text style={styles.aboutAppName}>AGROEX SERTÃO</Text>
              <Text style={styles.aboutVersion}>
                Versão 2.4 • Alto Sertão Alagoano
              </Text>
            </View>

            <Text style={styles.aboutDescription}>
              O AGROEX Sertão é uma plataforma digital criada para conectar
              diretamente agricultores familiares, produtores rurais e
              compradores da região do Alto Sertão de Alagoas, eliminando
              intermediários e valorizando a produção local.
            </Text>

            <View style={styles.aboutFeaturesBox}>
              <Text style={styles.aboutFeatureItem}>
                🎙️ Acessibilidade com cadastro e anúncios por voz
              </Text>
              <Text style={styles.aboutFeatureItem}>
                🤝 Negociação direta entre produtor e comprador
              </Text>
              <Text style={styles.aboutFeatureItem}>
                🛍️ Registro organizado de ofertas e pedidos regionais
              </Text>
            </View>

            <TouchableOpacity
              style={[styles.modalSaveBtn, { width: '100%', marginTop: 8 }]}
              onPress={() => setModalSobreVisivel(false)}
            >
              <Text style={styles.modalSaveText}>Fechar</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* Barra de Navegação Inferior */}
      <View style={styles.bottomTabBar}>
        <TouchableOpacity
          style={styles.tabItem}
          onPress={onIrInicio}
          activeOpacity={0.8}
        >
          <Text style={styles.tabIcon}>🏠</Text>
          <Text style={styles.tabLabel}>Início</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.tabItem}
          onPress={onIrBuscar}
          activeOpacity={0.8}
        >
          <Text style={styles.tabIcon}>🔍</Text>
          <Text style={styles.tabLabel}>Buscar</Text>
        </TouchableOpacity>

        {isProdutor ? (
          <>
            <TouchableOpacity
              style={styles.tabItem}
              onPress={onIrAnunciar}
              activeOpacity={0.8}
            >
              <View style={styles.announceCircle}>
                <Text style={styles.announcePlus}>+</Text>
              </View>
              <Text style={styles.tabLabel}>Anunciar</Text>
            </TouchableOpacity>

            {onIrPedidosProdutor && (
              <TouchableOpacity
                style={styles.tabItem}
                onPress={onIrPedidosProdutor}
                activeOpacity={0.8}
              >
                <Text style={styles.tabIcon}>📦</Text>
                <Text style={styles.tabLabel}>Pedidos</Text>
              </TouchableOpacity>
            )}
          </>
        ) : (
          <TouchableOpacity
            style={styles.tabItem}
            onPress={onIrCompras || onIrInicio}
            activeOpacity={0.8}
          >
            <Text style={styles.tabIcon}>🛍️</Text>
            <Text style={styles.tabLabel}>Compras</Text>
          </TouchableOpacity>
        )}

        <TouchableOpacity style={styles.tabItem} activeOpacity={0.8}>
          <Text style={styles.tabIcon}>👤</Text>
          <Text style={[styles.tabLabel, styles.tabLabelActive]}>Perfil</Text>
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
    paddingHorizontal: 20,
    paddingTop: 18,
    paddingBottom: 20,
  },
  userRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  avatarCircle: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: '#9E663C',
    borderWidth: 2,
    borderColor: '#D6A679',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 14,
  },
  avatarText: {
    fontSize: 20,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  userInfo: {
    flex: 1,
  },
  userName: {
    fontSize: 18,
    fontWeight: '800',
    color: '#FFFFFF',
    marginBottom: 4,
  },
  userLocation: {
    fontSize: 13,
    color: '#E5D3C2',
    fontWeight: '500',
  },
  headerDivider: {
    height: 1,
    backgroundColor: '#694429',
    marginVertical: 16,
  },
  statsRow: {
    flexDirection: 'row',
    justifyContent: 'space-around',
  },
  statBox: {
    alignItems: 'center',
  },
  statGreenValue: {
    fontSize: 15,
    fontWeight: '800',
    color: '#3DDC84',
    marginBottom: 2,
  },
  statGoldValue: {
    fontSize: 15,
    fontWeight: '800',
    color: '#E59A4C',
    marginBottom: 2,
  },
  statLabel: {
    fontSize: 11,
    color: '#D7C4B2',
  },
  body: {
    flex: 1,
    backgroundColor: '#FAF6EE',
  },
  bodyContent: {
    padding: 20,
    paddingBottom: 28,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 14,
  },
  sectionTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: '#4A2E1B',
  },
  newAdButton: {
    backgroundColor: '#26673D',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  newAdButtonText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  loadingBox: {
    paddingVertical: 24,
    alignItems: 'center',
  },
  loadingText: {
    marginTop: 8,
    fontSize: 12,
    color: '#7A6F64',
  },
  emptyAdsBox: {
    backgroundColor: '#F3ECE0',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#E5DAC8',
    padding: 18,
    alignItems: 'center',
    marginBottom: 12,
  },
  emptyAdsTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: '#4A2E1B',
    marginBottom: 4,
  },
  emptyAdsSubtitle: {
    fontSize: 12,
    color: '#7A6F64',
    textAlign: 'center',
  },
  adCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#F3ECE0',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#E5DAC8',
    padding: 14,
    marginBottom: 12,
  },
  adInfo: {
    flex: 1,
    paddingRight: 10,
  },
  adTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: '#3D2B1F',
    marginBottom: 3,
  },
  adSubtitle: {
    fontSize: 12,
    color: '#7A6F64',
  },
  orderMetaText: {
    fontSize: 11,
    color: '#8C7E6A',
    marginTop: 2,
  },
  adActionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  editButton: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#D6C8B4',
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  editButtonText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#4A2E1B',
  },
  deleteButton: {
    backgroundColor: '#FDECEC',
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  deleteButtonText: {
    fontSize: 13,
  },
  statusBadge: {
    backgroundColor: '#D6F5E3',
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  statusBadgeText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#1E7E48',
  },
  optionCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#EADFD0',
    padding: 14,
    marginBottom: 10,
  },
  optionLeft: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  optionIcon: {
    fontSize: 16,
    marginRight: 10,
  },
  optionText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#3D2B1F',
  },
  optionChevron: {
    fontSize: 12,
    color: '#8C7E6A',
    fontWeight: '600',
  },
  optionStatusGreen: {
    fontSize: 12,
    fontWeight: '800',
    color: '#26673D',
  },
  logoutIcon: {
    fontSize: 16,
    marginRight: 10,
    color: '#B42318',
    fontWeight: '800',
  },
  logoutText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#B42318',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(28, 18, 12, 0.6)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  modalCard: {
    width: '100%',
    maxWidth: 400,
    backgroundColor: '#FAF6EE',
    borderRadius: 20,
    padding: 20,
    borderWidth: 1,
    borderColor: '#E5DAC8',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 14,
  },
  modalTitle: {
    fontSize: 17,
    fontWeight: '800',
    color: '#3D2B1F',
  },
  modalCloseText: {
    fontSize: 18,
    fontWeight: '700',
    color: '#7A6F64',
  },
  inputLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: '#4A2E1B',
    marginBottom: 6,
    marginTop: 8,
  },
  profileSwitchRow: {
    flexDirection: 'row',
    gap: 10,
  },
  profileSwitchBtn: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#D6C8B4',
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
  },
  profileSwitchBtnActive: {
    borderColor: '#26673D',
    backgroundColor: '#E6F2E8',
  },
  profileSwitchText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#5C5248',
  },
  profileSwitchTextActive: {
    color: '#26673D',
  },
  helperHint: {
    fontSize: 11,
    color: '#7A6F64',
    marginTop: 6,
    marginBottom: 4,
  },
  modalInput: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#D6C8B4',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    color: '#3D2B1F',
  },
  modalActionsRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 18,
  },
  modalCancelBtn: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#D6C8B4',
    alignItems: 'center',
  },
  modalCancelText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#5C5248',
  },
  modalSaveBtn: {
    flex: 1,
    backgroundColor: '#26673D',
    paddingVertical: 12,
    borderRadius: 10,
    alignItems: 'center',
  },
  modalSaveText: {
    fontSize: 13,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  aboutLogoCenter: {
    alignItems: 'center',
    marginVertical: 10,
  },
  aboutLogoBox: {
    width: 64,
    height: 64,
    borderRadius: 18,
    backgroundColor: '#5C3A21',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 8,
  },
  aboutAppName: {
    fontSize: 16,
    fontWeight: '800',
    color: '#3D2B1F',
  },
  aboutVersion: {
    fontSize: 11,
    color: '#7A6F64',
  },
  aboutDescription: {
    fontSize: 13,
    color: '#5C5248',
    lineHeight: 19,
    textAlign: 'center',
    marginVertical: 10,
  },
  aboutFeaturesBox: {
    backgroundColor: '#F3ECE0',
    borderRadius: 12,
    padding: 12,
    gap: 6,
    marginBottom: 10,
  },
  aboutFeatureItem: {
    fontSize: 12,
    color: '#3D2B1F',
    fontWeight: '600',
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