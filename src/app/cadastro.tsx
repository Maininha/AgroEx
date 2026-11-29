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
import { supabase } from '../services/supabase';
import { useVozTranscricao } from '../services/useVozTranscricao';

interface CadastroProps {
  onVoltar?: () => void;
  onConcluirCadastro?: (perfil: 'produtor' | 'comprador') => void;
}

function interpretarCadastroFalado(frase: string) {
  const texto = frase.trim();
  const lower = texto.toLowerCase();

  const perfilDetectado: 'produtor' | 'comprador' | null = /(comprador|comprar)/.test(lower)
    ? 'comprador'
    : /(produtor|vendedor|vender|agricultor)/.test(lower)
    ? 'produtor'
    : null;

  let telefone = '';
  const matchTel = texto.match(/(?:\(?0?\d{2}\)?[\s.-]?)?\d{4,5}[\s.-]?\d{4}/);
  if (matchTel) {
    const d = matchTel[0].replace(/\D/g, '');
    if (d.length === 11) telefone = `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`;
    else if (d.length === 10) telefone = `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`;
  }

  const nome =
    texto
      .match(
        /(?:meu nome é|me chamo|sou o|sou a|nome)\s+([a-zA-ZÀ-ÿ\s]{3,45}?)(?:\s*(?:,|\.|telefone|whatsapp|número|numero|moro|cidade|município|municipio|endereço|endereco|sítio|sitio|em\s+[A-ZÀ-Ÿ])|$)/i
      )?.[1]
      ?.trim()
      .replace(/\b\w/g, (l) => l.toUpperCase()) || '';

  const cidade =
    texto
      .match(
        /(?:moro em|cidade de|município de|municipio de|em)\s+([A-ZÀ-Ÿ][a-zA-ZÀ-ÿ\s-]{2,35}?)(?:\s*(?:,|\.|no\s+sítio|na\s+rua|no\s+povoado|endereço|endereco|telefone|$))/i
      )?.[1]
      ?.trim() || '';

  const enderecoBruto =
    texto
      .match(
        /((?:sítio|sitio|povoado|fazenda|rua|avenida|zona rural|assentamento|comunidade)\s+[a-zA-ZÀ-ÿ0-9\s,.-]{2,45}?)(?:\s*(?:\.|telefone|whatsapp|cidade|município|municipio|$))/i
      )?.[1]
      ?.trim() || '';
  const endereco = enderecoBruto
    ? enderecoBruto.charAt(0).toUpperCase() + enderecoBruto.slice(1)
    : '';

  return { perfilDetectado, nome, telefone, cidade, endereco };
}

function Campo({
  label,
  icone,
  ...props
}: { label: string; icone: string } & React.ComponentProps<typeof TextInput>) {
  return (
    <View style={styles.inputGroup}>
      <Text style={styles.label}>{label}</Text>
      <View style={styles.inputWrapper}>
        <Text style={styles.inputIcon}>{icone}</Text>
        <TextInput style={styles.input} placeholderTextColor="#9E9284" {...props} />
      </View>
    </View>
  );
}

export default function Cadastro({ onVoltar, onConcluirCadastro }: CadastroProps) {
  const [perfil, setPerfil] = useState<'produtor' | 'comprador'>('produtor');
  const [nome, setNome] = useState('');
  const [contato, setContato] = useState('');
  const [cidade, setCidade] = useState('');
  const [endereco, setEndereco] = useState('');
  const [senha, setSenha] = useState('');
  const [carregando, setCarregando] = useState(false);
  const [transcricao, setTranscricao] = useState('');

  const exibirAlerta = (titulo: string, mensagem: string, onOk?: () => void) => {
    if (Platform.OS === 'web') {
      window.alert(`${titulo}\n\n${mensagem}`);
      onOk?.();
    } else {
      Alert.alert(titulo, mensagem, [{ text: 'OK', onPress: onOk }]);
    }
  };

  const { gravando, transcrevendo, alternarGravacao } = useVozTranscricao(
    (textoFalado) => {
      setTranscricao(textoFalado);
      const ext = interpretarCadastroFalado(textoFalado);
      if (ext.perfilDetectado) setPerfil(ext.perfilDetectado);
      if (ext.nome) setNome(ext.nome);
      if (ext.telefone) setContato(ext.telefone);
      if (ext.cidade) setCidade(ext.cidade);
      if (ext.endereco) setEndereco(ext.endereco);
    },
    exibirAlerta
  );

  const handleFinalizarCadastro = async () => {
    if (!nome.trim() || !contato.trim() || !cidade.trim() || !endereco.trim() || !senha.trim()) {
      exibirAlerta('Campos obrigatórios', 'Preencha todos os campos para continuar.');
      return;
    }

    const telefoneLimpo = contato.replace(/\D/g, '');
    if (telefoneLimpo.length < 10) {
      exibirAlerta('Telefone inválido', 'Informe o número com DDD (ex: 82 99999-9999).');
      return;
    }
    if (senha.trim().length < 6) {
      exibirAlerta('Senha muito curta', 'A senha precisa ter pelo menos 6 caracteres.');
      return;
    }

    if (gravando) await alternarGravacao();
    setCarregando(true);

    try {
      const nomeFormatado = nome.trim();
      const cidadeFormatada = cidade.trim();
      const enderecoFormatado = endereco.trim();

      const { data: authData, error: authError } = await supabase.auth.signUp({
        email: `${telefoneLimpo}@agroex.app`,
        password: senha.trim(),
        options: {
          data: {
            perfil,
            nome: nomeFormatado,
            nome_completo: nomeFormatado,
            telefone: telefoneLimpo,
            municipio: cidadeFormatada,
            endereco: enderecoFormatado,
          },
        },
      });

      if (authError || !authData.user) {
        exibirAlerta('Erro ao criar conta', authError?.message || 'Falha ao cadastrar.');
        return;
      }

      const { error: dbError } = await supabase.from('usuarios').upsert(
        {
          id: authData.user.id,
          perfil,
          nome_completo: nomeFormatado,
          telefone: telefoneLimpo,
          municipio: cidadeFormatada,
          endereco: enderecoFormatado,
        },
        { onConflict: 'id' }
      );

      if (dbError) {
        exibirAlerta('Erro ao salvar perfil', dbError.message);
        return;
      }

      exibirAlerta(
        'Cadastro Realizado!',
        'Sua conta foi criada com sucesso. Agora faça seu login.',
        () => onConcluirCadastro?.(perfil)
      );
    } catch (err: any) {
      exibirAlerta('Falha de conexão', err?.message || 'Não foi possível conectar.');
    } finally {
      setCarregando(false);
    }
  };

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
          <View style={styles.header}>
            <TouchableOpacity style={styles.backButton} onPress={onVoltar}>
              <Text style={styles.backArrow}>‹</Text>
            </TouchableOpacity>
            <Text style={styles.headerTitle}>Novo Cadastro</Text>
            <View style={{ width: 38 }} />
          </View>

          <Text style={styles.pageTitle}>Criar Conta</Text>
          <Text style={styles.pageSubtitle}>
            Preencha seus dados ou toque no microfone para falar
          </Text>

          <View style={styles.voiceCard}>
            <TouchableOpacity
              style={[styles.voiceButton, gravando && styles.voiceButtonRecording]}
              onPress={alternarGravacao}
              disabled={transcrevendo}
            >
              {transcrevendo ? (
                <ActivityIndicator color="#FFFFFF" size="small" />
              ) : (
                <Text style={styles.voiceButtonIcon}>{gravando ? '⏹️' : '🎙️'}</Text>
              )}
              <Text style={styles.voiceButtonText}>
                {transcrevendo
                  ? 'Preenchendo campos...'
                  : gravando
                  ? 'Ouvindo... Toque para parar'
                  : 'Preencher Cadastro por Voz'}
              </Text>
            </TouchableOpacity>

            <Text style={styles.voiceHint}>
              Ex: "Sou produtor, meu nome é José Carlos, telefone 82 99999-9999, moro em Delmiro Gouveia no Sítio Boa Vista"
            </Text>

            {transcricao ? (
              <View style={styles.transcriptionBox}>
                <Text style={styles.transcriptionLabel}>Ouvido:</Text>
                <Text style={styles.transcriptionText}>“{transcricao}”</Text>
              </View>
            ) : null}
          </View>

          <Text style={styles.label}>Você é Vendedor (Produtor) ou Comprador?</Text>
          <View style={styles.segmentContainer}>
            {(['produtor', 'comprador'] as const).map((tipo) => (
              <TouchableOpacity
                key={tipo}
                style={[styles.segmentButton, perfil === tipo && styles.segmentButtonActive]}
                onPress={() => setPerfil(tipo)}
              >
                <Text style={[styles.segmentText, perfil === tipo && styles.segmentTextActive]}>
                  {tipo === 'produtor' ? '🚜 Vendedor / Produtor' : '🧺 Comprador'}
                </Text>
              </TouchableOpacity>
            ))}
          </View>

          <Campo
            label="Nome Completo"
            icone="👤"
            placeholder="Ex: José Carlos da Silva"
            value={nome}
            onChangeText={setNome}
          />
          <Campo
            label="Telefone / WhatsApp"
            icone="📞"
            placeholder="(82) 99999-9999"
            keyboardType="phone-pad"
            value={contato}
            onChangeText={setContato}
          />
          <Campo
            label="Município"
            icone="🏙️"
            placeholder="Ex: Delmiro Gouveia - AL"
            value={cidade}
            onChangeText={setCidade}
          />
          <Campo
            label="Endereço (Sítio, Povoado ou Rua)"
            icone="📍"
            placeholder="Ex: Sítio Boa Vista, Zona Rural"
            value={endereco}
            onChangeText={setEndereco}
          />
          <Campo
            label="Criar Senha de Acesso"
            icone="🔒"
            placeholder="Mínimo 6 dígitos"
            secureTextEntry
            value={senha}
            onChangeText={setSenha}
          />

          <TouchableOpacity
            style={[styles.primaryButton, carregando && { opacity: 0.7 }]}
            onPress={handleFinalizarCadastro}
            disabled={carregando}
          >
            {carregando ? (
              <ActivityIndicator color="#FFFFFF" />
            ) : (
              <Text style={styles.primaryButtonText}>Finalizar Cadastro →</Text>
            )}
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.loginRedirect}
            onPress={() => onConcluirCadastro?.(perfil)}
          >
            <Text style={styles.loginRedirectText}>
              Já possui cadastro? <Text style={styles.loginRedirectBold}>Entrar agora</Text>
            </Text>
          </TouchableOpacity>

          <Text style={styles.versionText}>AGROEX Sertão • Cadastro Simplificado</Text>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#FAF6EE' },
  scrollContent: { flexGrow: 1, paddingHorizontal: 24, paddingTop: 12, paddingBottom: 28 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 20 },
  backButton: { width: 38, height: 38, borderRadius: 19, backgroundColor: '#EFE8DC', justifyContent: 'center', alignItems: 'center' },
  backArrow: { fontSize: 24, color: '#5C3A21', lineHeight: 26, fontWeight: '600' },
  headerTitle: { fontSize: 13, fontWeight: '600', color: '#8C735B' },
  pageTitle: { fontSize: 24, fontWeight: '800', color: '#4A2E1B', marginBottom: 4 },
  pageSubtitle: { fontSize: 13, color: '#7A6F64', marginBottom: 14 },
  voiceCard: { backgroundColor: '#FFFFFF', borderRadius: 16, padding: 14, borderWidth: 1, borderColor: '#E2D5C3', marginBottom: 18 },
  voiceButton: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', backgroundColor: '#26673D', borderRadius: 12, paddingVertical: 12, paddingHorizontal: 16, gap: 8 },
  voiceButtonRecording: { backgroundColor: '#C93B2B' },
  voiceButtonIcon: { fontSize: 18 },
  voiceButtonText: { color: '#FFFFFF', fontSize: 14, fontWeight: '700' },
  voiceHint: { fontSize: 11, color: '#7A6F64', marginTop: 8, lineHeight: 16 },
  transcriptionBox: { marginTop: 10, paddingTop: 8, borderTopWidth: 1, borderTopColor: '#EFE8DC' },
  transcriptionLabel: { fontSize: 10, fontWeight: '800', color: '#8C735B', textTransform: 'uppercase', marginBottom: 2 },
  transcriptionText: { fontSize: 12, color: '#3D2B1F', fontStyle: 'italic' },
  label: { fontSize: 12, fontWeight: '700', color: '#5C3A21', marginBottom: 6 },
  segmentContainer: { flexDirection: 'row', backgroundColor: '#EFE8DC', borderRadius: 14, padding: 4, marginBottom: 18 },
  segmentButton: { flex: 1, height: 44, borderRadius: 11, justifyContent: 'center', alignItems: 'center', paddingHorizontal: 4 },
  segmentButtonActive: { backgroundColor: '#5C3A21' },
  segmentText: { fontSize: 12, fontWeight: '600', color: '#5C3A21', textAlign: 'center' },
  segmentTextActive: { color: '#FFFFFF', fontWeight: '700' },
  inputGroup: { marginBottom: 14 },
  inputWrapper: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#EFE8DC', borderRadius: 12, borderWidth: 1, borderColor: '#E2D5C3', height: 48, paddingHorizontal: 14 },
  inputIcon: { fontSize: 15, marginRight: 10 },
  input: { flex: 1, fontSize: 14, color: '#3D2B1F' },
  primaryButton: { width: '100%', height: 52, backgroundColor: '#26673D', borderRadius: 14, justifyContent: 'center', alignItems: 'center', marginTop: 10, elevation: 3 },
  primaryButtonText: { color: '#FFFFFF', fontSize: 15, fontWeight: '700' },
  loginRedirect: { marginTop: 16, alignItems: 'center' },
  loginRedirectText: { fontSize: 13, color: '#7A6F64' },
  loginRedirectBold: { fontWeight: '700', color: '#5C3A21' },
  versionText: { fontSize: 11, color: '#A09586', textAlign: 'center', marginTop: 24 },
});