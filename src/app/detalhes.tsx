import React, { useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  Linking,
  Platform,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { sincronizarBancos } from '../database/sync';
import { supabase } from '../services/supabase';

export interface ProdutoDetalhes {
  id?: string;
  produtorId?: string | null;
  precoNumerico?: number;
  imagemUrl?: string | null;
  titulo: string;
  subtitulo: string;
  preco: string;
  unidade: string;
  produtor: string;
  iniciais: string;
  local: string;
  quantidade: number | string;
  retirada: string;
  descricao: string;
  icone: string;
  corFundoImagem: string;
  telefone?: string;
}

interface DetalhesProps {
  produto?: ProdutoDetalhes;
  onVoltar?: () => void;
}

const PRODUTO_PADRAO: ProdutoDetalhes = {
  titulo: 'Queijo Coalho Artesanal',
  subtitulo: 'Produção própria diária com leite fresco regional.',
  preco: 'R$ 28,00',
  unidade: '/kg',
  produtor: 'Seu Zé do Leite',
  iniciais: 'SZ',
  local: 'Sítio São José • Água Branca/AL',
  quantidade: 30,
  retirada: 'Na propriedade /\nEntrega',
  descricao:
    'Queijo Coalho produzido artesanalmente sem conservantes. Excelente prensagem e teor de sal equilibrado.',
  icone: '🧀',
  corFundoImagem: '#2D1B10',
  telefone: '5582993124588',
};

export default function Detalhes({
  produto = PRODUTO_PADRAO,
  onVoltar,
}: DetalhesProps) {
  const [quantidadePedido, setQuantidadePedido] = useState(1);
  const [localRetirada, setLocalRetirada] = useState('');
  const [finalizandoPedido, setFinalizandoPedido] = useState(false);

  const precoUnitario =
    produto.precoNumerico ??
    (parseFloat(
      produto.preco.replace(/[^\d,.-]/g, '').replace(',', '.')
    ) ||
      0);

  // Extrai o número máximo de estoque disponível (seja número puro ou texto legado)
  const estoqueDisponivel =
    typeof produto.quantidade === 'number'
      ? produto.quantidade
      : parseFloat(String(produto.quantidade).replace(/[^\d.]/g, '')) || 0;

  const unidadeLimpa = produto.unidade.replace('/', '').trim();
  const valorTotal = precoUnitario * quantidadePedido;

  const exibirAlerta = (tituloMsg: string, mensagem: string) => {
    if (Platform.OS === 'web') {
      window.alert(`${tituloMsg}\n\n${mensagem}`);
    } else {
      Alert.alert(tituloMsg, mensagem);
    }
  };

  const finalizarPedidoNoSupabase = async () => {
    if (finalizandoPedido) return;

    if (!produto.id) {
      exibirAlerta(
        'Produto de Demonstração',
        'Selecione um produto real cadastrado para finalizar o pedido.'
      );
      return;
    }

    if (estoqueDisponivel > 0 && quantidadePedido > estoqueDisponivel) {
      exibirAlerta(
        'Estoque Insuficiente',
        `A quantidade máxima disponível é ${estoqueDisponivel} ${unidadeLimpa}.`
      );
      return;
    }

    setFinalizandoPedido(true);

    try {
      const {
        data: { user },
        error: erroUsuario,
      } = await supabase.auth.getUser();

      if (erroUsuario) throw erroUsuario;

      // Objeto mapeado com tipos puros (UUID e Number) para acionar a Trigger de estoque
      const novoPedido = {
        produto_id: produto.id,
        produto_titulo: produto.titulo,
        produto_imagem: produto.imagemUrl || null,
        preco_unitario: Number(precoUnitario),
        unidade: produto.unidade,
        quantidade_solicitada: Number(quantidadePedido), // Número puro (ex: 2)
        comprador_id: user?.id || null,
        produtor_id: produto.produtorId || null,
        produtor_nome: produto.produtor,
        localizacao: localRetirada.trim() || produto.local,
        status: 'confirmado', // Aciona o desconto automático no banco
      };

      const { error } = await supabase
        .from('pedidos')
        .insert([novoPedido]);

      if (error) throw error;

      // Atualiza o banco local (WatermelonDB) com o estoque descontado pelo Supabase
      await sincronizarBancos().catch((e) =>
        console.warn('Aviso ao sincronizar após pedido:', e)
      );

      exibirAlerta(
        'Pedido Realizado com Sucesso!',
        `Produto: ${produto.titulo}\nQuantidade: ${quantidadePedido} ${unidadeLimpa}\nTotal: R$ ${valorTotal.toFixed(2).replace('.', ',')}`
      );
    } catch (err: any) {
      console.error('Erro ao finalizar pedido:', err);
      exibirAlerta(
        'Erro ao finalizar pedido',
        err?.message ||
          'Não foi possível gravar o pedido na tabela pedidos.'
      );
    } finally {
      setFinalizandoPedido(false);
    }
  };

  const abrirWhatsApp = () => {
    const numero = produto.telefone || '5582993124588';
    const mensagem = encodeURIComponent(
      `Olá ${produto.produtor}! Vi seu anúncio de "${produto.titulo}" (${produto.preco}${produto.unidade}) no AGROEX Sertão e gostaria de pedir ${quantidadePedido} ${unidadeLimpa}.`
    );
    const url = `https://wa.me/${numero}?text=${mensagem}`;

    Linking.openURL(url).catch(() => {
      const textoFallback = `Contato de ${produto.produtor}: ${numero}\nProduto: ${produto.titulo}`;
      exibirAlerta('Negociar no WhatsApp', textoFallback);
    });
  };

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="light-content" />

      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        {/* Cabeçalho com Imagem / Banner do Produto */}
        <View
          style={[
            styles.imageHeader,
            { backgroundColor: produto.corFundoImagem },
          ]}
        >
          {produto.imagemUrl ? (
            <Image
              source={{ uri: produto.imagemUrl }}
              style={styles.heroImage}
              resizeMode="cover"
            />
          ) : (
            <Text style={styles.heroEmoji}>{produto.icone}</Text>
          )}

          <TouchableOpacity
            style={styles.backButton}
            activeOpacity={0.8}
            onPress={onVoltar}
          >
            <Text style={styles.backArrow}>←</Text>
          </TouchableOpacity>

          <View style={styles.availableBadge}>
            <Text style={styles.availableText}>
              {estoqueDisponivel > 0 ? 'Disponível' : 'Esgotado'}
            </Text>
          </View>
        </View>

        {/* Corpo de Informações */}
        <View style={styles.body}>
          <View style={styles.titleRow}>
            <Text style={styles.productTitle}>{produto.titulo}</Text>
            <View style={styles.priceRow}>
              <Text style={styles.productPrice}>{produto.preco}</Text>
              <Text style={styles.productUnit}>{produto.unidade}</Text>
            </View>
          </View>

          <Text style={styles.productSubtitle}>{produto.subtitulo}</Text>

          {/* Cartão do Produtor Verificado */}
          <View style={styles.producerCard}>
            <View style={styles.avatarCircle}>
              <Text style={styles.avatarText}>{produto.iniciais}</Text>
            </View>

            <View style={styles.producerInfo}>
              <Text style={styles.producerName}>{produto.produtor}</Text>
              <Text style={styles.producerLocation}>{produto.local}</Text>
            </View>

            <View style={styles.verifiedBadge}>
              <Text style={styles.verifiedText}>Verificado</Text>
            </View>
          </View>

          {/* Cartões Lado a Lado: Quantidade e Retirada */}
          <View style={styles.metricsRow}>
            <View style={styles.metricCard}>
              <Text style={styles.metricLabel}>Quantidade Total</Text>
              <Text style={styles.metricValue}>
                {typeof produto.quantidade === 'number'
                  ? `${produto.quantidade} ${unidadeLimpa}`
                  : produto.quantidade}
              </Text>
            </View>

            <View style={styles.metricCard}>
              <Text style={styles.metricLabel}>Forma de Retirada</Text>
              <Text style={styles.metricValue}>{produto.retirada}</Text>
            </View>
          </View>

          {/* Cartão de Descrição do Lote */}
          <View style={styles.descriptionCard}>
            <Text style={styles.descriptionTitle}>Descrição do Lote:</Text>
            <Text style={styles.descriptionBody}>{produto.descricao}</Text>
          </View>

          {/* Seção para Montar o Pedido */}
          <View style={styles.orderCard}>
            <Text style={styles.orderTitle}>Fazer Pedido Direto</Text>

            <View style={styles.quantityRow}>
              <Text style={styles.quantityLabel}>
                Quantidade ({unidadeLimpa}):
              </Text>

              <View style={styles.stepperContainer}>
                <TouchableOpacity
                  style={styles.stepperButton}
                  onPress={() =>
                    setQuantidadePedido((prev) => Math.max(1, prev - 1))
                  }
                >
                  <Text style={styles.stepperButtonText}>−</Text>
                </TouchableOpacity>

                <Text style={styles.stepperValue}>{quantidadePedido}</Text>

                <TouchableOpacity
                  style={styles.stepperButton}
                  onPress={() =>
                    setQuantidadePedido((prev) =>
                      estoqueDisponivel > 0
                        ? Math.min(estoqueDisponivel, prev + 1)
                        : prev + 1
                    )
                  }
                >
                  <Text style={styles.stepperButtonText}>+</Text>
                </TouchableOpacity>
              </View>
            </View>

            <TextInput
              style={styles.obsInput}
              placeholder={`Local de retirada/entrega (Padrão: ${produto.local})`}
              placeholderTextColor="#9E9284"
              value={localRetirada}
              onChangeText={setLocalRetirada}
            />

            <View style={styles.totalRow}>
              <Text style={styles.totalLabel}>Total Estimado:</Text>
              <Text style={styles.totalValue}>
                R$ {valorTotal.toFixed(2).replace('.', ',')}
              </Text>
            </View>
          </View>
        </View>
      </ScrollView>

      {/* Rodapé Fixo com Botão Finalizar Pedido + WhatsApp */}
      <View style={styles.footer}>
        <TouchableOpacity
          style={[
            styles.orderButton,
            (finalizandoPedido || estoqueDisponivel <= 0) && { opacity: 0.6 },
          ]}
          activeOpacity={0.85}
          onPress={finalizarPedidoNoSupabase}
          disabled={finalizandoPedido || estoqueDisponivel <= 0}
        >
          {finalizandoPedido ? (
            <ActivityIndicator color="#FFFFFF" />
          ) : (
            <Text style={styles.orderButtonText}>
              {estoqueDisponivel <= 0
                ? 'Produto Esgotado'
                : `✓ Finalizar Pedido • R$ ${valorTotal.toFixed(2).replace('.', ',')}`}
            </Text>
          )}
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.whatsappButton}
          activeOpacity={0.85}
          onPress={abrirWhatsApp}
        >
          <Text style={styles.whatsappIcon}>💬</Text>
          <Text style={styles.whatsappButtonText}>
            Negociar no WhatsApp
          </Text>
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#FAF6EE',
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    paddingBottom: 24,
  },
  imageHeader: {
    height: 220,
    justifyContent: 'center',
    alignItems: 'center',
    position: 'relative',
    overflow: 'hidden',
  },
  heroImage: {
    width: '100%',
    height: '100%',
  },
  backButton: {
    position: 'absolute',
    top: 16,
    left: 16,
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: 'rgba(28, 18, 12, 0.65)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  backArrow: {
    fontSize: 20,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  heroEmoji: {
    fontSize: 84,
  },
  availableBadge: {
    position: 'absolute',
    bottom: 14,
    right: 16,
    backgroundColor: 'rgba(54, 34, 21, 0.88)',
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 5,
  },
  availableText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  body: {
    paddingHorizontal: 20,
    paddingTop: 20,
  },
  titleRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 6,
  },
  productTitle: {
    fontSize: 19,
    fontWeight: '800',
    color: '#3D2B1F',
    flex: 1,
    paddingRight: 10,
  },
  priceRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
  },
  productPrice: {
    fontSize: 19,
    fontWeight: '800',
    color: '#26673D',
  },
  productUnit: {
    fontSize: 12,
    fontWeight: '600',
    color: '#26673D',
  },
  productSubtitle: {
    fontSize: 12,
    color: '#7A6F64',
    marginBottom: 18,
  },
  producerCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F3ECE0',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#E5DAC8',
    padding: 14,
    marginBottom: 14,
  },
  avatarCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#5C3A21',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  avatarText: {
    fontSize: 14,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  producerInfo: {
    flex: 1,
    paddingRight: 8,
  },
  producerName: {
    fontSize: 14,
    fontWeight: '800',
    color: '#3D2B1F',
    marginBottom: 2,
  },
  producerLocation: {
    fontSize: 11,
    color: '#7A6F64',
  },
  verifiedBadge: {
    backgroundColor: '#D6F5E3',
    borderRadius: 12,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  verifiedText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#1E7E48',
  },
  metricsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 12,
    marginBottom: 14,
  },
  metricCard: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#EAE1D3',
    padding: 14,
  },
  metricLabel: {
    fontSize: 11,
    color: '#8C7F70',
    marginBottom: 6,
  },
  metricValue: {
    fontSize: 13,
    fontWeight: '800',
    color: '#3D2B1F',
    lineHeight: 18,
  },
  descriptionCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#EAE1D3',
    padding: 16,
    marginBottom: 14,
  },
  descriptionTitle: {
    fontSize: 13,
    fontWeight: '800',
    color: '#4A2E1B',
    marginBottom: 8,
  },
  descriptionBody: {
    fontSize: 13,
    color: '#5C5248',
    lineHeight: 20,
  },
  orderCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#D6E6DA',
    padding: 16,
  },
  orderTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: '#26673D',
    marginBottom: 12,
  },
  quantityRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  quantityLabel: {
    fontSize: 13,
    fontWeight: '700',
    color: '#3D2B1F',
  },
  stepperContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F3ECE0',
    borderRadius: 10,
    padding: 4,
  },
  stepperButton: {
    width: 32,
    height: 32,
    borderRadius: 8,
    backgroundColor: '#FFFFFF',
    justifyContent: 'center',
    alignItems: 'center',
  },
  stepperButtonText: {
    fontSize: 18,
    fontWeight: '800',
    color: '#3D2B1F',
  },
  stepperValue: {
    fontSize: 15,
    fontWeight: '800',
    color: '#3D2B1F',
    paddingHorizontal: 14,
  },
  obsInput: {
    backgroundColor: '#FAF6EE',
    borderWidth: 1,
    borderColor: '#E5DAC8',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 13,
    color: '#3D2B1F',
    marginBottom: 12,
  },
  totalRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderTopWidth: 1,
    borderTopColor: '#EAE1D3',
    paddingTop: 10,
  },
  totalLabel: {
    fontSize: 13,
    fontWeight: '700',
    color: '#5C5248',
  },
  totalValue: {
    fontSize: 17,
    fontWeight: '800',
    color: '#26673D',
  },
  footer: {
    backgroundColor: '#FFFFFF',
    borderTopWidth: 1,
    borderTopColor: '#EAE1D3',
    paddingHorizontal: 20,
    paddingVertical: 12,
    gap: 8,
  },
  orderButton: {
    width: '100%',
    height: 50,
    backgroundColor: '#26673D',
    borderRadius: 14,
    justifyContent: 'center',
    alignItems: 'center',
    elevation: 2,
  },
  orderButtonText: {
    fontSize: 15,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  whatsappButton: {
    flexDirection: 'row',
    width: '100%',
    height: 44,
    backgroundColor: '#E8F8EE',
    borderWidth: 1,
    borderColor: '#25D366',
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
  },
  whatsappIcon: {
    fontSize: 16,
    marginRight: 8,
  },
  whatsappButtonText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#1E7E48',
  },
});