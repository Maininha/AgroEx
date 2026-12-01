import * as ImageManipulator from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';
import React, { useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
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
import { useVozTranscricao } from '../services/useVozTranscricao';
import Editar from './editar';

interface AnunciarProps {
  onFechar?: () => void;
  onConfirmar?: (dadosAnuncio?: any) => void;
}

function normalizarNomeProduto(nome: string): string {
  return nome
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, ' ');
}

function extrairNumeroQuantidade(valor: unknown): number {
  if (typeof valor === 'number') return isNaN(valor) ? 1 : valor;
  const limpo = String(valor ?? '')
    .replace(',', '.')
    .replace(/[^\d.]/g, '');
  const numero = parseFloat(limpo);
  return isNaN(numero) || numero <= 0 ? 1 : numero;
}

function interpretarAnuncioFalado(frase: string) {
  const texto = frase.trim();
  const lower = texto.toLowerCase();

  let quantidade = '';
  let unidade = 'Unidade';

  const matchQtd = lower.match(
    /(\d+(?:[.,]\d+)?)\s*(sacas?|litros?|kg|quilos?|caixas?|dúzias?|duzias?|unidades?|arrobas?|bandejas?)/
  );

  if (matchQtd) {
    quantidade = matchQtd[1].replace(',', '.');
    const u = matchQtd[2];

    if (u.startsWith('litro')) unidade = 'Por Litro';
    else if (u.startsWith('saca')) unidade = 'Por Saca';
    else if (u.startsWith('kg') || u.startsWith('quilo')) unidade = 'Por Kg';
    else if (u.startsWith('caixa')) unidade = 'Por Caixa';
    else if (u.startsWith('dúzia') || u.startsWith('duzia')) unidade = 'Por Dúzia';
  }

  let preco = '';

  const matchPreco = lower.match(
    /(?:r\$\s*|por\s+)(\d+(?:[.,]\d{1,2})?)|(\d+(?:[.,]\d{1,2})?)\s*(?:reais|real)/
  );

  if (matchPreco) {
    const valor = matchPreco[1] || matchPreco[2];
    if (valor) preco = valor.replace(',', '.');
  }

  let titulo = '';

  const matchProduto = texto.match(
    /(?:de|vender|tenho)\s+([a-zA-ZÀ-ÿ\s]{3,35}?)(?:\s+(?:para|por|em|no|na|a\s+r\$|,|\d)|$)/i
  );

  if (matchProduto?.[1]) {
    const limpo = matchProduto[1].trim();
    titulo = limpo.charAt(0).toUpperCase() + limpo.slice(1);
  } else {
    // Caso fale direto o produto (ex: "Leite de gado 20 litros por 10 reais")
    const antesNumeros = texto
      .split(/\s+(?:\d|por\s+r\$|por\s+\d|em\s+|no\s+|na\s+)/i)[0]
      .replace(/[^\wÀ-ÿ\s]/g, '')
      .trim();
    if (antesNumeros.length >= 2) {
      titulo = antesNumeros.charAt(0).toUpperCase() + antesNumeros.slice(1);
    }
  }

  let local = '';

  const matchLocal = texto.match(
    /(?:em|no|na)\s+([A-ZÀ-Ÿ][a-zA-ZÀ-ÿ\s]{2,30})/
  );

  if (matchLocal?.[1]) {
    local = matchLocal[1].trim();
  }

  return {
    titulo: titulo || texto.slice(0, 40),
    preco,
    unidade,
    quantidade,
    local,
  };
}

export default function Anunciar({
  onFechar,
  onConfirmar,
}: AnunciarProps) {
  const [modo, setModo] = useState<'voz' | 'escrita'>('voz');

  const [revisando, setRevisando] = useState(false);
  const [publicando, setPublicando] = useState(false);

  const [transcricao, setTranscricao] = useState('');
  const [titulo, setTitulo] = useState('');
  const [categoria, setCategoria] = useState<CategoriaAgro>('Derivados Vegetais');
  const [categoriaManual, setCategoriaManual] = useState(false);
  const [preco, setPreco] = useState('');
  const [unidade, setUnidade] = useState('Por Kg');
  const [quantidade, setQuantidade] = useState('');
  const [localRetirada, setLocalRetirada] = useState('');
  const [descricao, setDescricao] = useState('');

  const [imagemUri, setImagemUri] = useState<string | null>(null);
  const [enviandoFoto, setEnviandoFoto] = useState(false);

  const exibirAlerta = (
    tituloMsg: string,
    mensagem: string
  ) => {
    if (Platform.OS === 'web') {
      window.alert(`${tituloMsg}\n\n${mensagem}`);
    } else {
      Alert.alert(tituloMsg, mensagem);
    }
  };

  const aoMudarTitulo = (texto: string) => {
    setTitulo(texto);
    if (!categoriaManual && texto.trim().length >= 3) {
      setCategoria(classificarCategoriaProduto({ id: '', titulo: texto }));
    }
  };

  const selecionarCategoriaManual = (cat: CategoriaAgro) => {
    setCategoria(cat);
    setCategoriaManual(true);
  };

  const aplicarTranscricao = (textoFalado: string) => {
    const limpo = textoFalado.trim();
    if (!limpo) return;

    setTranscricao(limpo);

    const extraido = interpretarAnuncioFalado(limpo);

    if (extraido.titulo) setTitulo(extraido.titulo);
    if (extraido.preco) setPreco(extraido.preco);
    if (extraido.unidade) setUnidade(extraido.unidade);
    if (extraido.quantidade) setQuantidade(extraido.quantidade);
    if (extraido.local) setLocalRetirada(extraido.local);

    if (!categoriaManual) {
      setCategoria(
        classificarCategoriaProduto({
          id: '',
          titulo: extraido.titulo || limpo,
          descricao: limpo,
        })
      );
    }

    setDescricao(limpo);
  };

  const { gravando, transcrevendo, alternarGravacao } = useVozTranscricao(
    (textoFalado) => {
      aplicarTranscricao(textoFalado);
    },
    exibirAlerta
  );

  const bloqueado = publicando || enviandoFoto || transcrevendo;

  const selecionarFoto = async (
    origem: 'camera' | 'galeria'
  ) => {
    if (bloqueado) return;

    try {
      let resultado: ImagePicker.ImagePickerResult;

      if (origem === 'camera') {
        if (Platform.OS !== 'web') {
          const permissao =
            await ImagePicker.requestCameraPermissionsAsync();

          if (!permissao.granted) {
            exibirAlerta(
              'Permissão necessária',
              'Autorize o acesso à câmara nas definições do dispositivo.'
            );
            return;
          }
        }

        resultado = await ImagePicker.launchCameraAsync({
          mediaTypes: ['images'],
          allowsEditing: true,
          aspect: [4, 3],
          quality: 0.85,
        });
      } else {
        if (Platform.OS !== 'web') {
          const permissao =
            await ImagePicker.requestMediaLibraryPermissionsAsync();

          if (!permissao.granted) {
            exibirAlerta(
              'Permissão necessária',
              'Autorize o acesso às fotos do dispositivo.'
            );
            return;
          }
        }

        resultado = await ImagePicker.launchImageLibraryAsync({
          mediaTypes: ['images'],
          allowsEditing: true,
          aspect: [4, 3],
          quality: 0.85,
        });
      }

      if (resultado.canceled || !resultado.assets?.length) {
        return;
      }

      const fotoSelecionada = resultado.assets[0];

      if (!fotoSelecionada.uri) {
        throw new Error('Não foi possível carregar a imagem.');
      }

      setImagemUri(fotoSelecionada.uri);
    } catch (erro: any) {
      console.error('Erro ao selecionar foto:', erro);

      exibirAlerta(
        'Erro ao selecionar imagem',
        erro?.message ||
          'Não foi possível abrir a câmara ou a galeria.'
      );
    }
  };

  const prepararUrlImagemParaBanco = async (
    uri: string,
    usuarioId: string
  ): Promise<string> => {
    if (!uri) {
      throw new Error('Nenhuma imagem foi selecionada.');
    }

    if (
      uri.startsWith('http://') ||
      uri.startsWith('https://')
    ) {
      return uri;
    }

    try {
      const imagemProcessada =
        await ImageManipulator.manipulateAsync(
          uri,
          [{ resize: { width: 1280 } }],
          {
            compress: 0.8,
            format: ImageManipulator.SaveFormat.JPEG,
          }
        );

      const resposta = await fetch(imagemProcessada.uri);

      if (!resposta.ok) {
        throw new Error(
          'Não foi possível ler a imagem selecionada.'
        );
      }

      const arquivo = await resposta.arrayBuffer();

      if (arquivo.byteLength === 0) {
        throw new Error('A imagem está vazia.');
      }

      const nomeArquivo =
        `${usuarioId}/${Date.now()}_${Math.random()
          .toString(36)
          .substring(2, 9)}.jpg`;

      const { data, error } = await supabase.storage
        .from('produtos')
        .upload(nomeArquivo, arquivo, {
          contentType: 'image/jpeg',
          cacheControl: '3600',
          upsert: false,
        });

      if (error) {
        throw error;
      }

      if (!data?.path) {
        throw new Error(
          'O servidor não retornou o caminho da imagem.'
        );
      }

      const { data: urlData } = supabase.storage
        .from('produtos')
        .getPublicUrl(data.path);

      if (!urlData?.publicUrl) {
        throw new Error(
          'Não foi possível obter o URL da imagem.'
        );
      }

      return urlData.publicUrl;
    } catch (erro: any) {
      console.error('Erro no upload da imagem:', erro);

      throw new Error(
        erro?.message ||
          'Não foi possível enviar a foto para o servidor.'
      );
    }
  };

  const publicarProdutoNoSupabase = async (
    dadosRevisados?: any
  ) => {
    const tituloFinal =
      (dadosRevisados?.titulo ?? titulo).trim() ||
      transcricao.trim();

    if (!tituloFinal) {
      exibirAlerta(
        'Produto não informado',
        'Informe o nome do produto antes de publicar.'
      );
      return;
    }

    if (bloqueado) return;

    if (gravando) {
      await alternarGravacao();
    }

    setPublicando(true);

    try {
      const {
        data: { user },
        error: erroUsuario,
      } = await supabase.auth.getUser();

      if (erroUsuario) throw erroUsuario;

      if (!user?.id) {
        exibirAlerta(
          'Autenticação necessária',
          'É necessário ter sessão iniciada para publicar um anúncio.'
        );
        return;
      }

      const nomeNormalizadoNovo = normalizarNomeProduto(tituloFinal);

      const { data: produtosDoProdutor, error: erroDuplicado } =
        await supabase
          .from('produtos')
          .select('id, titulo, nome')
          .eq('produtor_id', user.id);

      if (erroDuplicado) throw erroDuplicado;

      const jaExisteDoMesmoProdutor = (produtosDoProdutor || []).some(
        (prod) => {
          const nomeExistente = normalizarNomeProduto(
            prod.titulo || prod.nome || ''
          );
          return nomeExistente === nomeNormalizadoNovo;
        }
      );

      if (jaExisteDoMesmoProdutor) {
        exibirAlerta(
          'Produto já registado',
          `Já tens um anúncio de "${tituloFinal}". Edita o anúncio existente ou escolhe outro produto.`
        );
        return;
      }

      let nomeProdutor = 'Produtor AGROEX';
      let municipioProdutor =
        localRetirada.trim() || 'Sertão Alagoano';

      let telefoneProdutor = '';

      const { data: usuarioDb, error: erroPerfil } =
        await supabase
          .from('usuarios')
          .select('nome_completo, municipio, telefone')
          .eq('id', user.id)
          .single();

      if (erroPerfil) {
        console.warn(
          'Não foi possível recuperar o perfil:',
          erroPerfil.message
        );
      }

      if (usuarioDb) {
        nomeProdutor =
          usuarioDb.nome_completo || nomeProdutor;

        if (
          !localRetirada.trim() &&
          usuarioDb.municipio
        ) {
          municipioProdutor = usuarioDb.municipio;
        }

        telefoneProdutor = usuarioDb.telefone || '';
      }

      let imagemFinalUrl: string | null = null;

      if (imagemUri) {
        setEnviandoFoto(true);

        try {
          imagemFinalUrl =
            await prepararUrlImagemParaBanco(
              imagemUri,
              user.id
            );
        } finally {
          setEnviandoFoto(false);
        }
      }

      const precoStr = String(
        dadosRevisados?.preco ?? preco
      );

      const quantidadeNumerica = extrairNumeroQuantidade(
        dadosRevisados?.quantidade ?? quantidade
      );

      const novoProduto = {
        titulo: tituloFinal,
        nome: tituloFinal,
        categoria: dadosRevisados?.categoria ?? categoria,
        preco:
          parseFloat(precoStr.replace(',', '.')) || 0,
        unidade:
          dadosRevisados?.unidade ??
          (unidade || 'Unidade'),
        quantidade: quantidadeNumerica,
        localizacao: municipioProdutor,
        municipio: municipioProdutor,
        descricao:
          descricao.trim() ||
          transcricao.trim() ||
          tituloFinal,
        imagem_url: imagemFinalUrl,
        produtor_id: user.id,
        produtor_nome: nomeProdutor,
        produtor_telefone: telefoneProdutor,
      };

      const { data, error } = await supabase
        .from('produtos')
        .insert([novoProduto])
        .select()
        .single();

      if (error) throw error;

      await sincronizarBancos().catch((e) =>
        console.warn('Aviso ao sincronizar após anúncio:', e)
      );

      exibirAlerta(
        'Anúncio Publicado!',
        `"${tituloFinal}" já está na vitrine.`
      );

      if (onConfirmar) {
        onConfirmar(data || novoProduto);
      } else if (onFechar) {
        onFechar();
      }
    } catch (err: any) {
      console.error('Erro ao publicar produto:', err);

      exibirAlerta(
        'Erro ao publicar',
        err?.message || 'Não foi possível guardar o anúncio.'
      );
    } finally {
      setEnviandoFoto(false);
      setPublicando(false);
    }
  };

  const renderSeletorCategoria = () => (
    <View style={styles.inputGroup}>
      <Text style={styles.label}>Categoria do Produto *</Text>
      <View style={styles.catGrid}>
        {CATEGORIAS_LISTA.map((cat) => {
          const ativa = categoria === cat.nome;
          return (
            <TouchableOpacity
              key={cat.nome}
              style={[styles.catOption, ativa && styles.catOptionActive]}
              onPress={() => selecionarCategoriaManual(cat.nome)}
              disabled={bloqueado}
              activeOpacity={0.8}
            >
              <Text style={styles.catOptionIcon}>{cat.icone}</Text>
              <Text
                style={[styles.catOptionText, ativa && styles.catOptionTextActive]}
                numberOfLines={2}
              >
                {cat.nome}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>
    </View>
  );

  if (revisando) {
    return (
      <Editar
        tituloInicial={titulo || 'Produto Rural'}
        categoriaInicial={categoria}
        precoInicial={preco || '0.00'}
        unidadeInicial={unidade || 'Por Kg'}
        quantidadeInicial={quantidade || '1'}
        localizacaoInicial={localRetirada}
        descricaoInicial={descricao}
        onVoltar={() => setRevisando(false)}
        onSalvar={(dadosEditados?: any) => {
          if (dadosEditados) {
            if (dadosEditados.titulo) {
              setTitulo(dadosEditados.titulo);
            }
            if (dadosEditados.categoria) {
              setCategoria(dadosEditados.categoria);
              setCategoriaManual(true);
            }
            if (dadosEditados.preco) {
              setPreco(dadosEditados.preco);
            }
            if (dadosEditados.unidade) {
              setUnidade(dadosEditados.unidade);
            }
            if (dadosEditados.quantidade) {
              setQuantidade(String(dadosEditados.quantidade));
            }
          }

          setRevisando(false);
          publicarProdutoNoSupabase(dadosEditados);
        }}
        onRemover={() => {
          exibirAlerta(
            'Anúncio Encerrado',
            'O anúncio foi removido da vitrine.'
          );

          if (onFechar) onFechar();
        }}
      />
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="dark-content" />

      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={
          Platform.OS === 'ios' ? 'padding' : undefined
        }
      >
        <View style={styles.header}>
          <TouchableOpacity
            style={styles.closeButton}
            onPress={onFechar}
            disabled={bloqueado}
          >
            <Text style={styles.closeIcon}>✕</Text>
          </TouchableOpacity>

          <Text style={styles.headerTitle}>
            Publicar Anúncio
          </Text>

          <View style={{ width: 38 }} />
        </View>

        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.modeSwitchContainer}>
            <TouchableOpacity
              style={[
                styles.modeButton,
                modo === 'voz' && styles.modeButtonActive,
              ]}
              onPress={() => setModo('voz')}
              disabled={bloqueado}
            >
              <Text
                style={[
                  styles.modeButtonText,
                  modo === 'voz' &&
                    styles.modeButtonTextActive,
                ]}
              >
                🎙️ Por Voz
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[
                styles.modeButton,
                modo === 'escrita' &&
                  styles.modeButtonActive,
              ]}
              onPress={() => {
                if (gravando) alternarGravacao();
                setModo('escrita');
              }}
              disabled={bloqueado}
            >
              <Text
                style={[
                  styles.modeButtonText,
                  modo === 'escrita' &&
                    styles.modeButtonTextActive,
                ]}
              >
                ✍️ Por Escrita
              </Text>
            </TouchableOpacity>
          </View>

          {modo === 'voz' ? (
            <>
              <Text style={styles.title}>
                Fale o seu Anúncio
              </Text>

              <Text style={styles.exampleText}>
                Exemplo: "Tenho 50 sacas de milho para vender
                em Piranhas por 60 reais"
              </Text>

              <View style={styles.recordCard}>
                <TouchableOpacity
                  style={[
                    styles.micOuterCircle,
                    !gravando &&
                      styles.micOuterCirclePaused,
                  ]}
                  onPress={alternarGravacao}
                  disabled={bloqueado}
                >
                  <View
                    style={[
                      styles.micInnerCircle,
                      gravando && {
                        backgroundColor: '#C93B2B',
                      },
                    ]}
                  >
                    {transcrevendo ? (
                      <ActivityIndicator
                        color="#FFFFFF"
                        size="large"
                      />
                    ) : (
                      <Text style={styles.micIcon}>
                        {gravando ? '⏹️' : '🎙️'}
                      </Text>
                    )}
                  </View>
                </TouchableOpacity>

                <Text
                  style={[
                    styles.recordingStatus,
                    gravando && { color: '#C93B2B' },
                  ]}
                >
                  {transcrevendo
                    ? 'A transcrever áudio...'
                    : gravando
                    ? 'A ouvir... Toque para finalizar'
                    : 'Toque no microfone para falar'}
                </Text>
              </View>

              <View style={styles.transcriptionCard}>
                <Text style={styles.transcriptionLabel}>
                  TRANSCRIÇÃO AUTOMÁTICA:
                </Text>

                <Text style={styles.transcriptionText}>
                  {transcricao
                    ? `“${transcricao}”`
                    : 'A sua fala aparecerá aqui automaticamente...'}
                </Text>
              </View>

              {renderSeletorCategoria()}
            </>
          ) : (
            <>
              <Text style={styles.title}>
                Detalhes do Produto
              </Text>

              <View style={styles.inputGroup}>
                <Text style={styles.label}>
                  Nome do Produto *
                </Text>

                <TextInput
                  style={styles.input}
                  placeholder="Ex: Leite In Natura, Milho Verde"
                  placeholderTextColor="#9E9284"
                  value={titulo}
                  onChangeText={aoMudarTitulo}
                  editable={!bloqueado}
                />
              </View>

              {renderSeletorCategoria()}

              <View style={styles.rowInputs}>
                <View
                  style={[
                    styles.inputGroup,
                    { flex: 1, marginRight: 10 },
                  ]}
                >
                  <Text style={styles.label}>
                    Preço (R$)
                  </Text>

                  <TextInput
                    style={styles.input}
                    placeholder="Ex: 2.50"
                    placeholderTextColor="#9E9284"
                    keyboardType="decimal-pad"
                    value={preco}
                    onChangeText={setPreco}
                    editable={!bloqueado}
                  />
                </View>

                <View
                  style={[styles.inputGroup, { flex: 1 }]}
                >
                  <Text style={styles.label}>
                    Unidade
                  </Text>

                  <TextInput
                    style={styles.input}
                    placeholder="Ex: Por Litro, Por Kg"
                    placeholderTextColor="#9E9284"
                    value={unidade}
                    onChangeText={setUnidade}
                    editable={!bloqueado}
                  />
                </View>
              </View>

              <View style={styles.inputGroup}>
                <Text style={styles.label}>
                  Quantidade Disponível (apenas número)
                </Text>

                <TextInput
                  style={styles.input}
                  placeholder="Ex: 40"
                  placeholderTextColor="#9E9284"
                  keyboardType="decimal-pad"
                  value={quantidade}
                  onChangeText={setQuantidade}
                  editable={!bloqueado}
                />
              </View>

              <View style={styles.inputGroup}>
                <Text style={styles.label}>
                  Local de Retirada / Município
                </Text>

                <TextInput
                  style={styles.input}
                  placeholder="Ex: Sítio São José - Delmiro Gouveia"
                  placeholderTextColor="#9E9284"
                  value={localRetirada}
                  onChangeText={setLocalRetirada}
                  editable={!bloqueado}
                />
              </View>

              <View style={styles.inputGroup}>
                <Text style={styles.label}>
                  Descrição (Opcional)
                </Text>

                <TextInput
                  style={[
                    styles.input,
                    styles.textArea,
                  ]}
                  placeholder="Informe qualidade, horário de retirada..."
                  placeholderTextColor="#9E9284"
                  multiline
                  numberOfLines={3}
                  value={descricao}
                  onChangeText={setDescricao}
                  editable={!bloqueado}
                />
              </View>
            </>
          )}

          <View style={styles.photoSection}>
            <Text style={styles.photoSectionTitle}>
              📸 Foto do Produto
            </Text>

            {imagemUri ? (
              <View style={styles.imagePreviewWrapper}>
                <Image
                  source={{ uri: imagemUri }}
                  style={styles.imagePreview}
                  resizeMode="cover"
                />

                <TouchableOpacity
                  style={styles.removeImageButton}
                  onPress={() => setImagemUri(null)}
                  disabled={bloqueado}
                >
                  <Text style={styles.removeImageText}>
                    ✕ Remover Foto
                  </Text>
                </TouchableOpacity>

                <Text style={styles.photoHint}>
                  Foto selecionada. Será enviada ao publicar o
                  anúncio.
                </Text>

                <View style={styles.photoButtonsRow}>
                  <TouchableOpacity
                    style={styles.photoActionButton}
                    onPress={() => selecionarFoto('camera')}
                    disabled={bloqueado}
                  >
                    <Text style={styles.photoActionIcon}>
                      📷
                    </Text>

                    <Text style={styles.photoActionText}>
                      Nova Foto
                    </Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={styles.photoActionButton}
                    onPress={() => selecionarFoto('galeria')}
                    disabled={bloqueado}
                  >
                    <Text style={styles.photoActionIcon}>
                      🖼️
                    </Text>

                    <Text style={styles.photoActionText}>
                      Escolher Outra
                    </Text>
                  </TouchableOpacity>
                </View>
              </View>
            ) : (
              <>
                <Text style={styles.photoHint}>
                  Adicione uma foto para mostrar o produto aos
                  compradores.
                </Text>

                <View style={styles.photoButtonsRow}>
                  <TouchableOpacity
                    style={styles.photoActionButton}
                    onPress={() => selecionarFoto('camera')}
                    disabled={bloqueado}
                  >
                    <Text style={styles.photoActionIcon}>
                      📷
                    </Text>

                    <Text style={styles.photoActionText}>
                      Tirar Foto
                    </Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={styles.photoActionButton}
                    onPress={() => selecionarFoto('galeria')}
                    disabled={bloqueado}
                  >
                    <Text style={styles.photoActionIcon}>
                      🖼️
                    </Text>

                    <Text style={styles.photoActionText}>
                      Galeria
                    </Text>
                  </TouchableOpacity>
                </View>
              </>
            )}
          </View>
        </ScrollView>

        <View style={styles.footer}>
          <TouchableOpacity
            style={[
              styles.confirmButton,
              bloqueado && {
                opacity: 0.7,
              },
            ]}
            onPress={() => publicarProdutoNoSupabase()}
            disabled={bloqueado}
          >
            {publicando || enviandoFoto ? (
              <View style={styles.loadingRow}>
                <ActivityIndicator color="#FFFFFF" />

                <Text style={styles.confirmButtonText}>
                  {enviandoFoto
                    ? 'A enviar foto...'
                    : 'A publicar anúncio...'}
                </Text>
              </View>
            ) : (
              <Text style={styles.confirmButtonText}>
                ✓ Publicar Anúncio
              </Text>
            )}
          </TouchableOpacity>

          {modo === 'voz' &&
            transcricao.trim().length > 0 && (
              <TouchableOpacity
                style={styles.reviewButton}
                onPress={() => setRevisando(true)}
                disabled={bloqueado}
              >
                <Text style={styles.reviewButtonText}>
                  ✏️ Rever Dados Antes de Publicar
                </Text>
              </TouchableOpacity>
            )}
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
    paddingHorizontal: 18,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#EAE1D3',
  },
  closeButton: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#EFE8DA',
    alignItems: 'center',
    justifyContent: 'center',
  },
  closeIcon: {
    fontSize: 18,
    color: '#4E3B2B',
    fontWeight: '700',
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#2F241B',
  },
  scrollContent: {
    padding: 20,
    paddingBottom: 32,
  },
  modeSwitchContainer: {
    flexDirection: 'row',
    backgroundColor: '#EFE8DA',
    borderRadius: 14,
    padding: 4,
    marginBottom: 22,
  },
  modeButton: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 11,
    alignItems: 'center',
  },
  modeButtonActive: {
    backgroundColor: '#2E6F40',
  },
  modeButtonText: {
    fontSize: 15,
    fontWeight: '600',
    color: '#5E4D3E',
  },
  modeButtonTextActive: {
    color: '#FFFFFF',
  },
  title: {
    fontSize: 22,
    fontWeight: '800',
    color: '#2F241B',
    marginBottom: 8,
  },
  exampleText: {
    fontSize: 14,
    color: '#6E5D4F',
    lineHeight: 20,
    marginBottom: 24,
  },
  recordCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    paddingVertical: 28,
    paddingHorizontal: 20,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#EAE1D3',
    marginBottom: 18,
  },
  micOuterCircle: {
    width: 110,
    height: 110,
    borderRadius: 55,
    backgroundColor: '#FDECEC',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
  },
  micOuterCirclePaused: {
    backgroundColor: '#E6F2EA',
  },
  micInnerCircle: {
    width: 82,
    height: 82,
    borderRadius: 41,
    backgroundColor: '#2E6F40',
    alignItems: 'center',
    justifyContent: 'center',
  },
  micIcon: {
    fontSize: 34,
  },
  recordingStatus: {
    fontSize: 15,
    fontWeight: '700',
    color: '#2E6F40',
  },
  transcriptionCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: '#EAE1D3',
    marginBottom: 22,
  },
  transcriptionLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: '#8C7A6B',
    marginBottom: 6,
    letterSpacing: 0.5,
  },
  transcriptionText: {
    fontSize: 15,
    color: '#2F241B',
    lineHeight: 22,
  },
  inputGroup: {
    marginBottom: 16,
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
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#DFD4C3',
    borderRadius: 12,
    paddingHorizontal: 10,
    paddingVertical: 10,
  },
  catOptionActive: {
    borderColor: '#2E6F40',
    backgroundColor: '#F0F7F2',
  },
  catOptionIcon: {
    fontSize: 18,
    marginRight: 8,
  },
  catOptionText: {
    flex: 1,
    fontSize: 12,
    fontWeight: '600',
    color: '#4E3B2B',
  },
  catOptionTextActive: {
    color: '#2E6F40',
    fontWeight: '700',
  },
  rowInputs: {
    flexDirection: 'row',
  },
  label: {
    fontSize: 14,
    fontWeight: '700',
    color: '#4E3B2B',
    marginBottom: 6,
  },
  input: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#DFD4C3',
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 15,
    color: '#2F241B',
  },
  textArea: {
    minHeight: 84,
    textAlignVertical: 'top',
  },
  photoSection: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: '#EAE1D3',
    marginTop: 6,
  },
  photoSectionTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#2F241B',
    marginBottom: 8,
  },
  photoHint: {
    fontSize: 13,
    color: '#6E5D4F',
    marginBottom: 14,
    lineHeight: 18,
  },
  photoButtonsRow: {
    flexDirection: 'row',
    gap: 10,
  },
  photoActionButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#F3ECE0',
    paddingVertical: 12,
    borderRadius: 12,
    gap: 8,
  },
  photoActionIcon: {
    fontSize: 18,
  },
  photoActionText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#3E2F23',
  },
  imagePreviewWrapper: {
    alignItems: 'center',
  },
  imagePreview: {
    width: '100%',
    height: 190,
    borderRadius: 12,
    marginBottom: 10,
  },
  removeImageButton: {
    backgroundColor: '#FDECEC',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 8,
    marginBottom: 10,
  },
  removeImageText: {
    color: '#C93B2B',
    fontWeight: '700',
    fontSize: 13,
  },
  footer: {
    padding: 18,
    backgroundColor: '#FAF6EE',
    borderTopWidth: 1,
    borderTopColor: '#EAE1D3',
    gap: 10,
  },
  confirmButton: {
    backgroundColor: '#2E6F40',
    paddingVertical: 16,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  loadingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  confirmButtonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '800',
  },
  reviewButton: {
    backgroundColor: '#EFE8DA',
    paddingVertical: 14,
    borderRadius: 14,
    alignItems: 'center',
  },
  reviewButtonText: {
    color: '#4E3B2B',
    fontSize: 15,
    fontWeight: '700',
  },
});