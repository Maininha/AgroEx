import React, { useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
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
import {
  CATEGORIAS_LISTA,
  CategoriaAgro,
  classificarCategoriaProduto,
} from '../services/agroUtils';
import { supabase } from '../services/supabase';

interface EditarProps {
  produtoId?: string;
  tituloInicial?: string;
  categoriaInicial?: string;
  precoInicial?: number | string;
  unidadeInicial?: string;
  quantidadeInicial?: number | string;
  localizacaoInicial?: string;
  descricaoInicial?: string;
  onVoltar?: () => void;
  onSalvar?: (dadosAtualizados?: any) => void;
  onRemover?: () => void;
}

function extrairNumeroQuantidade(valor: unknown): number {
  if (typeof valor === 'number') return isNaN(valor) ? 0 : valor;
  const limpo = String(valor ?? '')
    .replace(',', '.')
    .replace(/[^\d.]/g, '');
  const numero = parseFloat(limpo);
  return isNaN(numero) || numero < 0 ? 0 : numero;
}

export default function Editar({
  produtoId,
  tituloInicial = '',
  categoriaInicial,
  precoInicial = '',
  unidadeInicial = 'Por Kg',
  quantidadeInicial = '',
  localizacaoInicial = '',
  descricaoInicial = '',
  onVoltar,
  onSalvar,
  onRemover,
}: EditarProps) {
  const [titulo, setTitulo] = useState(tituloInicial);
  const [categoria, setCategoria] = useState<CategoriaAgro>(() =>
    classificarCategoriaProduto({
      id: produtoId || '',
      titulo: tituloInicial,
      categoria: categoriaInicial,
      descricao: descricaoInicial,
    })
  );
  const [preco, setPreco] = useState(
    precoInicial !== undefined && precoInicial !== null
      ? String(precoInicial)
      : ''
  );
  const [unidade, setUnidade] = useState(unidadeInicial);
  const [quantidade, setQuantidade] = useState(
    quantidadeInicial !== undefined && quantidadeInicial !== null
      ? String(extrairNumeroQuantidade(quantidadeInicial) || quantidadeInicial)
      : ''
  );
  const [localizacao, setLocalizacao] = useState(localizacaoInicial);
  const [descricao, setDescricao] = useState(descricaoInicial);
  const [salvando, setSalvando] = useState(false);
  const [excluindo, setExcluindo] = useState(false);

  const exibirAlerta = (tituloMsg: string, mensagem: string) => {
    if (Platform.OS === 'web') {
      window.alert(`${tituloMsg}\n\n${mensagem}`);
    } else {
      Alert.alert(tituloMsg, mensagem);
    }
  };

  const handleSalvarAlteracoes = async () => {
    if (!titulo.trim()) {
      exibirAlerta('Campo obrigatório', 'Informe o nome do produto.');
      return;
    }

    const precoNumerico = parseFloat(String(preco).replace(',', '.')) || 0;
    const quantidadeNumerica = extrairNumeroQuantidade(quantidade);

    // Se ainda não existe ID no banco (ex: revisão antes de publicar), apenas repassa
    if (!produtoId || produtoId.startsWith('exemplo-')) {
      if (onSalvar) {
        onSalvar({
          titulo: titulo.trim(),
          categoria,
          preco: precoNumerico,
          unidade: unidade.trim() || 'Unidade',
          quantidade: quantidadeNumerica,
          localizacao,
          descricao,
        });
      }
      return;
    }

    setSalvando(true);

    try {
      const dadosAtualizados = {
        titulo: titulo.trim(),
        nome: titulo.trim(),
        categoria,
        preco: precoNumerico,
        unidade: unidade.trim() || 'Unidade',
        quantidade: quantidadeNumerica,
        localizacao: localizacao.trim() || 'Alto Sertão Alagoano',
        municipio: localizacao.trim() || 'Alto Sertão Alagoano',
        descricao: descricao.trim() || titulo.trim(),
      };

      const { error } = await supabase
        .from('produtos')
        .update(dadosAtualizados)
        .eq('id', produtoId);

      if (error) throw error;

      await sincronizarBancos().catch((e) =>
        console.warn('Aviso ao sincronizar após edição:', e)
      );

      exibirAlerta('Sucesso', 'As alterações do produto foram salvas!');
      if (onSalvar) onSalvar(dadosAtualizados);
    } catch (err: any) {
      exibirAlerta(
        'Erro ao salvar',
        err?.message || 'Não foi possível atualizar o produto.'
      );
    } finally {
      setSalvando(false);
    }
  };

  const executarExclusao = async () => {
    if (!produtoId || produtoId.startsWith('exemplo-')) {
      if (onRemover) onRemover();
      return;
    }

    setExcluindo(true);

    try {
      const { error } = await supabase
        .from('produtos')
        .delete()
        .eq('id', produtoId);

      if (error) throw error;

      await sincronizarBancos().catch((e) =>
        console.warn('Aviso ao sincronizar após exclusão:', e)
      );

      exibirAlerta('Produto Excluído', 'O anúncio foi removido com sucesso.');
      if (onRemover) onRemover();
    } catch (err: any) {
      exibirAlerta(
        'Erro ao excluir',
        err?.message || 'Não foi possível excluir o produto.'
      );
    } finally {
      setExcluindo(false);
    }
  };

  const confirmarExclusao = () => {
    if (Platform.OS === 'web') {
      const confirmou = window.confirm(
        `Tem certeza que deseja excluir "${titulo}" permanentemente?`
      );
      if (confirmou) executarExclusao();
    } else {
      Alert.alert(
        'Excluir Produto',
        `Tem certeza que deseja excluir "${titulo}" permanentemente?`,
        [
          { text: 'Cancelar', style: 'cancel' },
          { text: 'Excluir', style: 'destructive', onPress: executarExclusao },
        ]
      );
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="dark-content" />

      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        {/* Cabeçalho */}
        <View style={styles.header}>
          <TouchableOpacity
            style={styles.backButton}
            activeOpacity={0.7}
            onPress={onVoltar}
          >
            <Text style={styles.backIcon}>‹</Text>
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Editar Anúncio</Text>
          <View style={{ width: 38 }} />
        </View>

        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <Text style={styles.title}>Atualizar Produto</Text>
          <Text style={styles.subtitle}>
            Altere categoria, preço, quantidade ou informações do seu anúncio
          </Text>

          <View style={styles.inputGroup}>
            <Text style={styles.label}>Nome do Produto *</Text>
            <TextInput
              style={styles.input}
              value={titulo}
              onChangeText={setTitulo}
              placeholder="Ex: Queijo Coalho Artesanal"
              placeholderTextColor="#9E9284"
            />
          </View>

          <View style={styles.inputGroup}>
            <Text style={styles.label}>Categoria do Produto *</Text>
            <View style={styles.catGrid}>
              {CATEGORIAS_LISTA.map((cat) => {
                const ativa = categoria === cat.nome;
                return (
                  <TouchableOpacity
                    key={cat.nome}
                    style={[styles.catOption, ativa && styles.catOptionActive]}
                    onPress={() => setCategoria(cat.nome)}
                    activeOpacity={0.8}
                  >
                    <Text style={styles.catOptionIcon}>{cat.icone}</Text>
                    <Text
                      style={[
                        styles.catOptionText,
                        ativa && styles.catOptionTextActive,
                      ]}
                      numberOfLines={2}
                    >
                      {cat.nome}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>

          <View style={styles.rowInputs}>
            <View style={[styles.inputGroup, { flex: 1, marginRight: 10 }]}>
              <Text style={styles.label}>Preço (R$)</Text>
              <TextInput
                style={styles.input}
                value={preco}
                onChangeText={setPreco}
                keyboardType="decimal-pad"
                placeholder="Ex: 28.00"
                placeholderTextColor="#9E9284"
              />
            </View>

            <View style={[styles.inputGroup, { flex: 1 }]}>
              <Text style={styles.label}>Unidade</Text>
              <TextInput
                style={styles.input}
                value={unidade}
                onChangeText={setUnidade}
                placeholder="Ex: Por Kg"
                placeholderTextColor="#9E9284"
              />
            </View>
          </View>

          <View style={styles.inputGroup}>
            <Text style={styles.label}>Quantidade Disponível (apenas número)</Text>
            <TextInput
              style={styles.input}
              value={quantidade}
              onChangeText={setQuantidade}
              keyboardType="decimal-pad"
              placeholder="Ex: 30"
              placeholderTextColor="#9E9284"
            />
          </View>

          <View style={styles.inputGroup}>
            <Text style={styles.label}>Local de Retirada / Município</Text>
            <TextInput
              style={styles.input}
              value={localizacao}
              onChangeText={setLocalizacao}
              placeholder="Ex: Sítio São José - Água Branca"
              placeholderTextColor="#9E9284"
            />
          </View>

          <View style={styles.inputGroup}>
            <Text style={styles.label}>Descrição</Text>
            <TextInput
              style={[styles.input, styles.textArea]}
              value={descricao}
              onChangeText={setDescricao}
              multiline
              numberOfLines={3}
              placeholder="Detalhes do produto..."
              placeholderTextColor="#9E9284"
            />
          </View>
        </ScrollView>

        {/* Rodapé com Salvar e Excluir */}
        <View style={styles.footer}>
          <TouchableOpacity
            style={[styles.saveButton, salvando && { opacity: 0.7 }]}
            activeOpacity={0.85}
            onPress={handleSalvarAlteracoes}
            disabled={salvando || excluindo}
          >
            {salvando ? (
              <ActivityIndicator color="#FFFFFF" />
            ) : (
              <Text style={styles.saveButtonText}>✓ Salvar Alterações</Text>
            )}
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.deleteButton, excluindo && { opacity: 0.7 }]}
            activeOpacity={0.85}
            onPress={confirmarExclusao}
            disabled={salvando || excluindo}
          >
            {excluindo ? (
              <ActivityIndicator color="#FFFFFF" />
            ) : (
              <Text style={styles.deleteButtonText}>🗑️ Excluir Produto</Text>
            )}
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#FAF6EE',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 12,
  },
  backButton: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#EFE8DC',
    justifyContent: 'center',
    alignItems: 'center',
  },
  backIcon: {
    fontSize: 24,
    fontWeight: '700',
    color: '#5C3A21',
    lineHeight: 26,
  },
  headerTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: '#5C3A21',
  },
  scrollContent: {
    paddingHorizontal: 22,
    paddingTop: 8,
    paddingBottom: 20,
  },
  title: {
    fontSize: 22,
    fontWeight: '800',
    color: '#4A2E1B',
    marginBottom: 4,
  },
  subtitle: {
    fontSize: 12,
    color: '#7A6F64',
    marginBottom: 20,
  },
  inputGroup: {
    marginBottom: 14,
  },
  catGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    gap: 8,
  },
  catOption: {
    width: '48%',
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#EFE8DC',
    borderWidth: 1,
    borderColor: '#E2D5C3',
    borderRadius: 12,
    paddingHorizontal: 10,
    paddingVertical: 10,
  },
  catOptionActive: {
    borderColor: '#26673D',
    backgroundColor: '#E6F2E8',
  },
  catOptionIcon: {
    fontSize: 18,
    marginRight: 8,
  },
  catOptionText: {
    flex: 1,
    fontSize: 12,
    fontWeight: '600',
    color: '#5C3A21',
  },
  catOptionTextActive: {
    color: '#26673D',
    fontWeight: '700',
  },
  rowInputs: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  label: {
    fontSize: 12,
    fontWeight: '700',
    color: '#5C3A21',
    marginBottom: 6,
  },
  input: {
    backgroundColor: '#EFE8DC',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E2D5C3',
    height: 46,
    paddingHorizontal: 14,
    fontSize: 14,
    color: '#3D2B1F',
  },
  textArea: {
    height: 84,
    paddingTop: 12,
    textAlignVertical: 'top',
  },
  footer: {
    paddingHorizontal: 22,
    paddingBottom: 22,
    paddingTop: 8,
    backgroundColor: '#FAF6EE',
  },
  saveButton: {
    width: '100%',
    height: 50,
    backgroundColor: '#26673D',
    borderRadius: 14,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 10,
  },
  saveButtonText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
  },
  deleteButton: {
    width: '100%',
    height: 46,
    backgroundColor: '#C93B2B',
    borderRadius: 14,
    justifyContent: 'center',
    alignItems: 'center',
  },
  deleteButtonText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
  },
});