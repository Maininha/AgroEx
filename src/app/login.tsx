import { AudioModule, RecordingPresets, useAudioRecorder } from 'expo-audio';
import * as Speech from 'expo-speech';
import React, { useEffect, useRef, useState } from 'react';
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
import {
  ExpoSpeechRecognitionModule,
  useSpeechRecognitionEvent,
} from '../services/speechSafe';
import { supabase } from '../services/supabase';

// Lê a chave do arquivo .env (mesma chave usada no Anunciar e Cadastro)
const TRANSCRIPTION_API_KEY = process.env.EXPO_PUBLIC_GROQ_API_KEY || '';
const TRANSCRIPTION_ENDPOINT =
  'https://api.groq.com/openai/v1/audio/transcriptions';
const TRANSCRIPTION_MODEL = 'whisper-large-v3';

interface LoginProps {
  perfilInicial?: 'produtor' | 'comprador';
  onVoltar?: () => void;
  onEsqueciSenha?: () => void;
  onEntrar?: (dadosUsuario?: {
    id: string;
    perfil: 'produtor' | 'comprador';
    nome_completo: string;
    telefone: string;
    municipio: string;
    endereco: string;
  }) => void;
}

// Remove acentos e cedilha (ex: "feijão" -> "feijao")
function removerAcentos(texto: string): string {
  return texto.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
}

// Converte números falados por extenso em dígitos
function extrairNumerosDaFala(texto: string): string {
  const mapaNumeros: Record<string, string> = {
    zero: '0',
    um: '1',
    uma: '1',
    dois: '2',
    duas: '2',
    três: '3',
    tres: '3',
    quatro: '4',
    cinco: '5',
    seis: '6',
    meia: '6',
    sete: '7',
    oito: '8',
    nove: '9',
  };

  const palavras = texto
    .toLowerCase()
    .replace(/[.,!?-]/g, ' ')
    .split(/\s+/);

  const convertido = palavras
    .map((p) => (mapaNumeros[p] !== undefined ? mapaNumeros[p] : p))
    .join('');

  return convertido.replace(/\D/g, '');
}

export default function Login({
  perfilInicial = 'produtor',
  onVoltar,
  onEsqueciSenha,
  onEntrar,
}: LoginProps) {
  const [perfil, setPerfil] = useState<'produtor' | 'comprador'>(perfilInicial);
  const [telefone, setTelefone] = useState('');
  const [senha, setSenha] = useState('');
  const [mostrarSenha, setMostrarSenha] = useState(false);
  const [lembrarDados, setLembrarDados] = useState(true);
  const [carregando, setCarregando] = useState(false);

  // Estados de voz
  const [ouvindoVoz, setOuvindoVoz] = useState(false);
  const [transcrevendoVoz, setTranscrevendoVoz] = useState(false);
  const [etapaVoz, setEtapaVoz] = useState<'telefone' | 'senha' | null>(null);
  const [statusVoz, setStatusVoz] = useState('');

  // Refs para controle de tempo, pausa e buffer contínuo
  const etapaRef = useRef<'telefone' | 'senha' | null>(null);
  const telefoneRef = useRef('');
  const recognitionWebRef = useRef<any>(null);
  const textoAcumuladoRef = useRef('');
  const timerSilencioRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const encerrandoEtapaRef = useRef(false);

  const audioRecorder = useAudioRecorder(RecordingPresets.HIGH_QUALITY);

  const falarInstrucao = (texto: string, aoTerminar?: () => void) => {
    let chamado = false;
    const concluir = () => {
      if (chamado) return;
      chamado = true;
      if (aoTerminar) {
        setTimeout(aoTerminar, 350);
      }
    };

    if (Platform.OS === 'web') {
      if ('speechSynthesis' in window) {
        window.speechSynthesis.cancel();
        const fala = new SpeechSynthesisUtterance(texto);
        fala.lang = 'pt-BR';
        fala.rate = 0.95;
        fala.onend = concluir;
        fala.onerror = concluir;
        setTimeout(concluir, Math.max(2500, texto.length * 85));
        window.speechSynthesis.speak(fala);
      } else {
        concluir();
      }
      return;
    }

    // No celular (Expo Go / Android / iOS) usa expo-speech nativo
    Speech.stop();
    Speech.speak(texto, {
      language: 'pt-BR',
      rate: 0.95,
      onDone: concluir,
      onStopped: concluir,
      onError: concluir,
    });
  };

  useEffect(() => {
    falarInstrucao(
      'Tela de identificação. Digite seu telefone e senha, ou toque em entrar por voz.'
    );
    return () => {
      if (Platform.OS !== 'web') {
        Speech.stop();
      }
    };
  }, []);

  useEffect(() => {
    setPerfil(perfilInicial);
  }, [perfilInicial]);

  useEffect(() => {
    telefoneRef.current = telefone;
  }, [telefone]);

  const limparTimerSilencio = () => {
    if (timerSilencioRef.current) {
      clearTimeout(timerSilencioRef.current);
      timerSilencioRef.current = null;
    }
  };

  const exibirAlerta = (titulo: string, mensagem: string) => {
    if (Platform.OS === 'web') {
      window.alert(`${titulo}\n\n${mensagem}`);
    } else {
      Alert.alert(titulo, mensagem);
    }
  };

  // Processa o texto transcrito da etapa atual (Telefone ou Senha)
  const processarResultadoEtapa = (
    etapaAtual: 'telefone' | 'senha' | null,
    transcricaoCompleta: string
  ) => {
    if (etapaAtual === 'telefone') {
      const apenasNumeros = extrairNumerosDaFala(transcricaoCompleta);

      if (!apenasNumeros || apenasNumeros.length < 8) {
        setEtapaVoz(null);
        etapaRef.current = null;
        setStatusVoz(
          `Telefone incompleto ("${transcricaoCompleta || 'nada ouvido'}"). Toque para tentar de novo.`
        );
        falarInstrucao(
          'Não consegui ouvir o número completo com DDD. Toque no botão e tente novamente.'
        );
        return;
      }

      setTelefone(apenasNumeros);
      telefoneRef.current = apenasNumeros;
      setEtapaVoz(null);
      etapaRef.current = null;
      setStatusVoz('Telefone preenchido! Preparando para ouvir a senha...');

      falarInstrucao(
        'Telefone preenchido. Agora diga a sua senha com calma.',
        () => {
          setStatusVoz('Fale agora a sua senha de acesso...');
          iniciarEscuta('senha');
        }
      );
    } else if (etapaAtual === 'senha') {
      const apenasDigitos = extrairNumerosDaFala(transcricaoCompleta);
      const textoSemAcento = removerAcentos(transcricaoCompleta)
        .replace(/[.,!?-]/g, '')
        .replace(/\s+/g, '')
        .toLowerCase();

      const senhaFinal =
        apenasDigitos.length >= 6 &&
        apenasDigitos.length === textoSemAcento.length
          ? apenasDigitos
          : textoSemAcento;

      setEtapaVoz(null);
      etapaRef.current = null;

      if (!senhaFinal) {
        setStatusVoz('Não ouvi a senha. Toque no botão para tentar novamente.');
        falarInstrucao('Não consegui ouvir a sua senha. Tente novamente.');
        return;
      }

      setSenha(senhaFinal);
      setStatusVoz('Senha preenchida! Verificando acesso...');
      falarInstrucao('Verificando seu cadastro.');

      autenticarNoSupabase(telefoneRef.current, senhaFinal);
    }
  };

  // Envia o áudio gravado no Expo Go para a Groq Whisper
  const transcreverAudioExpoGo = async (
    uri: string,
    etapaAtual: 'telefone' | 'senha' | null
  ) => {
    if (!TRANSCRIPTION_API_KEY) {
      setEtapaVoz(null);
      etapaRef.current = null;
      setStatusVoz('');
      exibirAlerta(
        'Chave de API necessária',
        'Configure EXPO_PUBLIC_GROQ_API_KEY no arquivo .env na raiz do projeto.'
      );
      return;
    }

    setTranscrevendoVoz(true);
    setStatusVoz(
      etapaAtual === 'telefone'
        ? 'Processando número falado...'
        : 'Processando senha falada...'
    );

    try {
      const fileUri = uri.startsWith('file://') ? uri : `file://${uri}`;

      const formData = new FormData();
      formData.append('file', {
        uri: fileUri,
        name: 'login.m4a',
        type: 'audio/m4a',
      } as any);
      formData.append('model', TRANSCRIPTION_MODEL);
      formData.append('language', 'pt');

      const data: any = await new Promise((resolve, reject) => {
        const xhr = new XMLHttpRequest();
        xhr.open('POST', TRANSCRIPTION_ENDPOINT);
        xhr.setRequestHeader('Authorization', `Bearer ${TRANSCRIPTION_API_KEY}`);

        xhr.onload = () => {
          try {
            const json = JSON.parse(xhr.responseText);
            if (xhr.status >= 200 && xhr.status < 300) {
              resolve(json);
            } else {
              reject(
                new Error(json?.error?.message || 'Falha ao transcrever o áudio.')
              );
            }
          } catch {
            reject(new Error('Resposta inválida do servidor de transcrição.'));
          }
        };

        xhr.onerror = () => {
          reject(new Error('Falha de rede ao enviar o áudio.'));
        };

        xhr.send(formData);
      });

      const textoTranscrito = (data?.text || '').trim();
      processarResultadoEtapa(etapaAtual, textoTranscrito);
    } catch (err: any) {
      setEtapaVoz(null);
      etapaRef.current = null;
      setStatusVoz('');
      exibirAlerta(
        'Erro na transcrição',
        err?.message || 'Verifique sua conexão e tente novamente.'
      );
    } finally {
      setTranscrevendoVoz(false);
    }
  };

  // Finaliza a gravação no Expo Go e envia para transcrição
  const finalizarGravacaoExpoGo = async () => {
    if (encerrandoEtapaRef.current) return;
    encerrandoEtapaRef.current = true;
    limparTimerSilencio();

    const etapaAtual = etapaRef.current;
    setOuvindoVoz(false);

    try {
      await audioRecorder.stop();
      const uri = audioRecorder.uri;
      if (uri) {
        await transcreverAudioExpoGo(uri, etapaAtual);
      } else {
        setEtapaVoz(null);
        etapaRef.current = null;
        setStatusVoz('Não foi possível capturar o áudio. Tente novamente.');
      }
    } catch {
      setEtapaVoz(null);
      etapaRef.current = null;
      setStatusVoz('Erro ao finalizar gravação.');
    }
  };

  const finalizarEtapaAtual = () => {
    if (encerrandoEtapaRef.current) return;
    encerrandoEtapaRef.current = true;
    limparTimerSilencio();

    const etapaAtual = etapaRef.current;
    const transcricaoCompleta = textoAcumuladoRef.current.trim();

    if (Platform.OS === 'web' && recognitionWebRef.current) {
      try {
        recognitionWebRef.current.onend = null;
        recognitionWebRef.current.stop();
      } catch {}
    } else if (Platform.OS !== 'web') {
      try {
        ExpoSpeechRecognitionModule.stop();
      } catch {}
    }

    setOuvindoVoz(false);
    processarResultadoEtapa(etapaAtual, transcricaoCompleta);
  };

  const registrarTrechoFalado = (textoParcialOuFinal: string) => {
    const etapaAtual = etapaRef.current;
    if (!etapaAtual || encerrandoEtapaRef.current) return;

    textoAcumuladoRef.current = textoParcialOuFinal;

    if (etapaAtual === 'telefone') {
      const parcial = extrairNumerosDaFala(textoParcialOuFinal);
      if (parcial) {
        setTelefone(parcial);
        setStatusVoz(`Ouvindo telefone: ${parcial} (aguardando você terminar...)`);
      }
    } else if (etapaAtual === 'senha') {
      setStatusVoz('Ouvindo senha... (fique em silêncio 2s ao terminar)');
    }

    limparTimerSilencio();
    timerSilencioRef.current = setTimeout(() => {
      finalizarEtapaAtual();
    }, 2500);
  };

  useSpeechRecognitionEvent('result', (event: any) => {
    if (Platform.OS === 'web') return;
    const transcricao = event.results[0]?.transcript || '';
    if (transcricao) {
      registrarTrechoFalado(transcricao);
    }
  });

  useSpeechRecognitionEvent('error', () => {
    if (Platform.OS === 'web') return;
    limparTimerSilencio();
    setOuvindoVoz(false);
    setEtapaVoz(null);
    etapaRef.current = null;
  });

  const pararEscutaManual = async () => {
    limparTimerSilencio();
    encerrandoEtapaRef.current = true;

    if (Platform.OS === 'web' && recognitionWebRef.current) {
      try {
        recognitionWebRef.current.onend = null;
        recognitionWebRef.current.abort();
      } catch {}
    } else if (ExpoSpeechRecognitionModule.isUnavailable && Platform.OS !== 'web') {
      try {
        await audioRecorder.stop();
      } catch {}
    } else if (Platform.OS !== 'web') {
      try {
        ExpoSpeechRecognitionModule.stop();
      } catch {}
    }

    setOuvindoVoz(false);
    setEtapaVoz(null);
    etapaRef.current = null;
    setStatusVoz('');
  };

  const iniciarEscuta = async (etapa: 'telefone' | 'senha') => {
    limparTimerSilencio();
    textoAcumuladoRef.current = '';
    encerrandoEtapaRef.current = false;
    etapaRef.current = etapa;
    setEtapaVoz(etapa);
    setOuvindoVoz(true);

    // 1. NAVEGADOR WEB
    if (Platform.OS === 'web') {
      const SpeechRecognition =
        (window as any).SpeechRecognition ||
        (window as any).webkitSpeechRecognition;

      if (!SpeechRecognition) {
        setOuvindoVoz(false);
        exibirAlerta(
          'Navegador não suportado',
          'Use Google Chrome ou Microsoft Edge para usar o microfone.'
        );
        return;
      }

      try {
        if (recognitionWebRef.current) {
          recognitionWebRef.current.onend = null;
          recognitionWebRef.current.abort();
        }
      } catch {}

      const recognition = new SpeechRecognition();
      recognition.lang = 'pt-BR';
      recognition.continuous = true;
      recognition.interimResults = true;
      recognition.maxAlternatives = 1;
      recognitionWebRef.current = recognition;

      recognition.onresult = (event: any) => {
        let fraseCompleta = '';
        for (let i = 0; i < event.results.length; i++) {
          fraseCompleta += event.results[i][0].transcript + ' ';
        }
        if (fraseCompleta.trim()) {
          registrarTrechoFalado(fraseCompleta.trim());
        }
      };

      recognition.onerror = (event: any) => {
        if (event.error === 'aborted' || event.error === 'no-speech') return;
        limparTimerSilencio();
        setOuvindoVoz(false);
        setEtapaVoz(null);
        etapaRef.current = null;
        setStatusVoz('Erro no microfone. Verifique a permissão e tente novamente.');
      };

      recognition.onend = () => {
        if (!encerrandoEtapaRef.current && textoAcumuladoRef.current.trim()) {
          finalizarEtapaAtual();
        } else if (!encerrandoEtapaRef.current) {
          setOuvindoVoz(false);
          setEtapaVoz(null);
          etapaRef.current = null;
        }
      };

      recognition.start();
      return;
    }

    // 2. EXPO GO (usa expo-audio + Groq Whisper)
    if (ExpoSpeechRecognitionModule.isUnavailable) {
      try {
        const perm = await AudioModule.requestRecordingPermissionsAsync();
        if (!perm.granted) {
          setOuvindoVoz(false);
          setEtapaVoz(null);
          etapaRef.current = null;
          exibirAlerta('Permissão negada', 'Libere o acesso ao microfone.');
          return;
        }

        await audioRecorder.prepareToRecordAsync();
        audioRecorder.record();

        setStatusVoz(
          etapa === 'telefone'
            ? 'Fale seu telefone com DDD (ou toque no botão ao terminar)...'
            : 'Fale sua senha agora (ou toque no botão ao terminar)...'
        );

        // Encerra automaticamente após 6s caso o usuário não toque no botão
        timerSilencioRef.current = setTimeout(() => {
          finalizarGravacaoExpoGo();
        }, 6000);
      } catch (err: any) {
        setOuvindoVoz(false);
        setEtapaVoz(null);
        etapaRef.current = null;
        exibirAlerta(
          'Erro ao gravar áudio',
          err?.message || 'Falha ao iniciar o microfone.'
        );
      }
      return;
    }

    // 3. APK / DEVELOPMENT BUILD
    try {
      const permissao =
        await ExpoSpeechRecognitionModule.requestPermissionsAsync();
      if (!permissao.granted) {
        setOuvindoVoz(false);
        exibirAlerta('Permissão negada', 'Libere o acesso ao microfone.');
        return;
      }

      ExpoSpeechRecognitionModule.start({
        lang: 'pt-BR',
        interimResults: true,
        continuous: true,
        maxAlternatives: 1,
      });
    } catch (err: any) {
      setOuvindoVoz(false);
      exibirAlerta('Erro de voz', err?.message || 'Falha ao iniciar microfone.');
    }
  };

  const handleAcessoVoz = () => {
    if (transcrevendoVoz) return;

    // Se estiver gravando no Expo Go, tocar no botão finaliza e envia imediatamente
    if (
      ouvindoVoz &&
      ExpoSpeechRecognitionModule.isUnavailable &&
      Platform.OS !== 'web'
    ) {
      finalizarGravacaoExpoGo();
      return;
    }

    if (ouvindoVoz) {
      pararEscutaManual();
      return;
    }

    setTelefone('');
    setSenha('');
    setStatusVoz('Aguarde a instrução para falar o telefone...');

    falarInstrucao('Diga o número do seu telefone com DDD.', () => {
      setStatusVoz('Fale agora o seu telefone com DDD...');
      iniciarEscuta('telefone');
    });
  };

  const autenticarNoSupabase = async (
    telefoneInformado: string,
    senhaInformada: string
  ) => {
    if (!telefoneInformado.trim() || !senhaInformada.trim()) {
      falarInstrucao('Por favor, informe seu telefone e senha para entrar.');
      exibirAlerta(
        'Campos obrigatórios',
        'Informe seu telefone e senha cadastrados para entrar.'
      );
      return;
    }

    setCarregando(true);

    try {
      const telefoneLimpo = telefoneInformado.replace(/\D/g, '');
      const emailVirtual = `${telefoneLimpo}@agroex.app`;
      const senhaSemAcento = removerAcentos(senhaInformada.trim());

      const { data: authData, error: authError } =
        await supabase.auth.signInWithPassword({
          email: emailVirtual,
          password: senhaSemAcento,
        });

      if (authError || !authData.user) {
        falarInstrucao(
          'Acesso negado. Telefone não cadastrado ou senha incorreta.'
        );
        exibirAlerta(
          'Acesso negado',
          'Telefone não cadastrado ou senha incorreta.'
        );
        return;
      }

      const { data: usuarioDb, error: dbError } = await supabase
        .from('usuarios')
        .select('*')
        .eq('id', authData.user.id)
        .single();

      if (dbError || !usuarioDb) {
        await supabase.auth.signOut();
        falarInstrucao('Cadastro incompleto. Faça seu cadastro primeiro.');
        exibirAlerta(
          'Cadastro incompleto',
          'Usuário não encontrado na base de dados. Faça seu cadastro primeiro.'
        );
        return;
      }

      if (usuarioDb.perfil !== perfil) {
        await supabase.auth.signOut();
        const perfilCorreto =
          usuarioDb.perfil === 'produtor' ? 'Produtor' : 'Comprador';
        falarInstrucao(`Este telefone está cadastrado como ${perfilCorreto}.`);
        exibirAlerta(
          'Perfil incorreto',
          `Este telefone está cadastrado como ${perfilCorreto}. Selecione a aba "${perfilCorreto}" acima para entrar.`
        );
        return;
      }

      falarInstrucao(`Bem-vindo, ${usuarioDb.nome_completo}.`);
      if (onEntrar) {
        onEntrar(usuarioDb);
      }
    } catch (err: any) {
      falarInstrucao('Falha de conexão. Verifique sua internet.');
      exibirAlerta(
        'Falha de conexão',
        err?.message || 'Não foi possível conectar ao servidor.'
      );
    } finally {
      setCarregando(false);
    }
  };

  const handleEntrar = () => {
    autenticarNoSupabase(telefone, senha);
  };

  const usandoExpoGo =
    ExpoSpeechRecognitionModule.isUnavailable && Platform.OS !== 'web';

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="dark-content" />

      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {/* Cabeçalho */}
          <View style={styles.header}>
            <TouchableOpacity
              style={styles.backButton}
              activeOpacity={0.7}
              onPress={onVoltar}
            >
              <Text style={styles.backArrow}>‹</Text>
            </TouchableOpacity>
            <Text style={styles.headerTitle}>Acesso Seguro</Text>
            <View style={{ width: 38 }} />
          </View>

          {/* Títulos */}
          <View style={styles.titleSection}>
            <Text style={styles.loginTitle}>Identificação</Text>
            <Text style={styles.loginSubtitle}>
              Selecione o seu perfil para continuar
            </Text>
          </View>

          {/* Seletor de Perfil */}
          <View style={styles.segmentContainer}>
            <TouchableOpacity
              style={[
                styles.segmentButton,
                perfil === 'produtor' && styles.segmentButtonActive,
              ]}
              onPress={() => {
                setPerfil('produtor');
                falarInstrucao('Perfil Produtor selecionado.');
              }}
              activeOpacity={0.85}
            >
              <Text
                style={[
                  styles.segmentText,
                  perfil === 'produtor' && styles.segmentTextActive,
                ]}
              >
                🚜 Produtor
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[
                styles.segmentButton,
                perfil === 'comprador' && styles.segmentButtonActive,
              ]}
              onPress={() => {
                setPerfil('comprador');
                falarInstrucao('Perfil Comprador selecionado.');
              }}
              activeOpacity={0.85}
            >
              <Text
                style={[
                  styles.segmentText,
                  perfil === 'comprador' && styles.segmentTextActive,
                ]}
              >
                🧺 Comprador
              </Text>
            </TouchableOpacity>
          </View>

          {/* Telefone */}
          <View style={styles.inputGroup}>
            <Text style={styles.label}>Telefone (WhatsApp)</Text>
            <View style={styles.inputWrapper}>
              <Text style={styles.inputIcon}>📞</Text>
              <TextInput
                style={styles.input}
                placeholder="(82) 99312-4588"
                placeholderTextColor="#9E9284"
                keyboardType="phone-pad"
                value={telefone}
                onChangeText={setTelefone}
                onFocus={() =>
                  falarInstrucao('Digite o seu número de telefone com DDD.')
                }
              />
            </View>
          </View>

          {/* Senha com botão de mostrar/ocultar e remoção de acentos */}
          <View style={styles.inputGroup}>
            <Text style={styles.label}>Senha de Acesso</Text>
            <View style={styles.inputWrapper}>
              <Text style={styles.inputIcon}>🔒</Text>
              <TextInput
                style={styles.input}
                placeholder="••••••••"
                placeholderTextColor="#9E9284"
                secureTextEntry={!mostrarSenha}
                value={senha}
                onChangeText={(texto) => setSenha(removerAcentos(texto))}
                onFocus={() => falarInstrucao('Digite a sua senha de acesso.')}
              />
              <TouchableOpacity
                style={styles.eyeButton}
                onPress={() => setMostrarSenha((prev) => !prev)}
                activeOpacity={0.7}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              >
                <Text style={styles.eyeIcon}>{mostrarSenha ? '🙈' : '👁️'}</Text>
              </TouchableOpacity>
            </View>
          </View>

          {/* Lembrar dados & Esqueceu? */}
          <View style={styles.optionsRow}>
            <TouchableOpacity
              style={styles.checkboxRow}
              onPress={() => setLembrarDados(!lembrarDados)}
              activeOpacity={0.7}
            >
              <View
                style={[
                  styles.checkbox,
                  lembrarDados && styles.checkboxChecked,
                ]}
              >
                {lembrarDados && <Text style={styles.checkmark}>✓</Text>}
              </View>
              <Text style={styles.rememberText}>Lembrar dados</Text>
            </TouchableOpacity>

            <TouchableOpacity
              activeOpacity={0.7}
              onPress={() => {
                if (onEsqueciSenha) {
                  onEsqueciSenha();
                } else {
                  exibirAlerta(
                    'Recuperar Senha',
                    'Entre em contato com o suporte AGROEX para redefinir sua senha de acesso.'
                  );
                }
              }}
            >
              <Text style={styles.forgotText}>Esqueceu?</Text>
            </TouchableOpacity>
          </View>

          {/* Botão Principal */}
          <TouchableOpacity
            style={[styles.loginPrimaryButton, carregando && { opacity: 0.7 }]}
            activeOpacity={0.85}
            onPress={handleEntrar}
            disabled={carregando}
          >
            {carregando ? (
              <ActivityIndicator color="#FFFFFF" />
            ) : (
              <Text style={styles.primaryButtonText}>Entrar no Sistema</Text>
            )}
          </TouchableOpacity>

          <View style={styles.divider} />

          {/* Acesso por Voz */}
          <View style={styles.voiceSection}>
            <Text style={styles.voiceHelperText}>
              {statusVoz || 'Tem dificuldade para digitar?'}
            </Text>

            <TouchableOpacity
              style={[
                styles.voiceButton,
                ouvindoVoz && styles.voiceButtonActive,
              ]}
              activeOpacity={0.8}
              onPress={handleAcessoVoz}
              disabled={carregando || transcrevendoVoz}
            >
              {transcrevendoVoz ? (
                <ActivityIndicator color="#5C3A21" size="small" />
              ) : (
                <Text
                  style={[
                    styles.voiceButtonText,
                    ouvindoVoz && { color: '#FFFFFF' },
                  ]}
                >
                  {ouvindoVoz
                    ? etapaVoz === 'telefone'
                      ? usandoExpoGo
                        ? '⏹️ Fale o Telefone (Toque ao terminar)'
                        : '🔴 Ouvindo Telefone... (Toque para cancelar)'
                      : usandoExpoGo
                      ? '⏹️ Fale a Senha (Toque ao terminar)'
                      : '🔴 Ouvindo Senha... (Toque para cancelar)'
                    : '🎙️ Entrar por Voz'}
                </Text>
              )}
            </TouchableOpacity>
          </View>

          <View style={styles.loginFooter}>
            <Text style={styles.versionText}>
              AGROEX Sertão • Acesso Simplificado
            </Text>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#FAF6EE',
  },
  scrollContent: {
    flexGrow: 1,
    paddingHorizontal: 24,
    paddingTop: 12,
    paddingBottom: 24,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 24,
  },
  backButton: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#EFE8DC',
    justifyContent: 'center',
    alignItems: 'center',
  },
  backArrow: {
    fontSize: 24,
    color: '#5C3A21',
    lineHeight: 26,
    fontWeight: '600',
  },
  headerTitle: {
    fontSize: 13,
    fontWeight: '600',
    color: '#8C735B',
  },
  titleSection: {
    marginBottom: 20,
  },
  loginTitle: {
    fontSize: 24,
    fontWeight: '800',
    color: '#4A2E1B',
    marginBottom: 4,
  },
  loginSubtitle: {
    fontSize: 13,
    color: '#7A6F64',
  },
  segmentContainer: {
    flexDirection: 'row',
    backgroundColor: '#EFE8DC',
    borderRadius: 14,
    padding: 4,
    marginBottom: 22,
  },
  segmentButton: {
    flex: 1,
    height: 42,
    borderRadius: 11,
    justifyContent: 'center',
    alignItems: 'center',
  },
  segmentButtonActive: {
    backgroundColor: '#5C3A21',
  },
  segmentText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#5C3A21',
  },
  segmentTextActive: {
    color: '#FFFFFF',
    fontWeight: '700',
  },
  inputGroup: {
    marginBottom: 16,
  },
  label: {
    fontSize: 12,
    fontWeight: '700',
    color: '#5C3A21',
    marginBottom: 6,
  },
  inputWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#EFE8DC',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E2D5C3',
    height: 48,
    paddingHorizontal: 14,
  },
  inputIcon: {
    fontSize: 15,
    marginRight: 10,
  },
  input: {
    flex: 1,
    fontSize: 14,
    color: '#3D2B1F',
  },
  eyeButton: {
    paddingLeft: 10,
    justifyContent: 'center',
    alignItems: 'center',
  },
  eyeIcon: {
    fontSize: 18,
  },
  optionsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 2,
    marginBottom: 22,
  },
  checkboxRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  checkbox: {
    width: 18,
    height: 18,
    borderRadius: 4,
    borderWidth: 1.5,
    borderColor: '#1E73E8',
    backgroundColor: '#FFFFFF',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 8,
  },
  checkboxChecked: {
    backgroundColor: '#1E73E8',
  },
  checkmark: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '800',
  },
  rememberText: {
    fontSize: 12,
    color: '#6E6459',
  },
  forgotText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#B5742E',
  },
  loginPrimaryButton: {
    width: '100%',
    height: 50,
    backgroundColor: '#26673D',
    borderRadius: 14,
    justifyContent: 'center',
    alignItems: 'center',
    elevation: 3,
  },
  primaryButtonText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
  },
  divider: {
    height: 1,
    backgroundColor: '#E6DCCD',
    marginVertical: 24,
  },
  voiceSection: {
    alignItems: 'center',
  },
  voiceHelperText: {
    fontSize: 12,
    color: '#7A6F64',
    marginBottom: 12,
    textAlign: 'center',
  },
  voiceButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#EFE4D6',
    borderWidth: 1,
    borderColor: '#DFCBB4',
    borderRadius: 22,
    paddingVertical: 11,
    paddingHorizontal: 22,
  },
  voiceButtonActive: {
    backgroundColor: '#C93B2B',
    borderColor: '#A1291B',
  },
  voiceButtonText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#5C3A21',
  },
  loginFooter: {
    flex: 1,
    justifyContent: 'flex-end',
    alignItems: 'center',
    marginTop: 28,
  },
  versionText: {
    fontSize: 11,
    color: '#A09586',
  },
});