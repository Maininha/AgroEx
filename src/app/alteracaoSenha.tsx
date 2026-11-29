import React, { useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Platform,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
// Importe aqui a conexão com o seu banco de dados (ex: db ou sincronizarBancos)
// import { db, sincronizarBancos } from '../database/sync';

interface EsqueciSenhaProps {
  perfilInicial?: 'produtor' | 'comprador';
  onVoltar: () => void;
  onSenhaAlterada: () => void;
}

export default function EsqueciSenha({
  perfilInicial = 'produtor',
  onVoltar,
  onSenhaAlterada,
}: EsqueciSenhaProps) {
  const [perfil, setPerfil] = useState<'produtor' | 'comprador'>(perfilInicial);
  const [telefone, setTelefone] = useState('');
  const [novaSenha, setNovaSenha] = useState('');
  const [confirmarSenha, setConfirmarSenha] = useState('');
  const [mostrarSenha, setMostrarSenha] = useState(false);
  const [carregando, setCarregando] = useState(false);

  // Máscara simples para telefone (82) 99999-9999
  const formatarTelefone = (texto: string) => {
    const numeros = texto.replace(/\D/g, '');
    if (numeros.length <= 2) return numeros;
    if (numeros.length <= 7) return `(${numeros.slice(0, 2)}) ${numeros.slice(2)}`;
    return `(${numeros.slice(0, 2)}) ${numeros.slice(2, 7)}-${numeros.slice(7, 11)}`;
  };

  // Função que altera a senha no seu banco de dados
  const atualizarSenhaNoBanco = async (
    tel: string,
    tipoPerfil: 'produtor' | 'comprador',
    senhaNova: string
  ) => {
    /* 
     * ⚠️ ADAPTE ESTE BLOCO AO SEU BANCO (SQLite / Supabase / Firebase / API):
     * 
     * Exemplo com Expo SQLite:
     * const usuario = await db.getFirstAsync(
     *   'SELECT * FROM usuarios WHERE telefone = ? AND perfil = ?',
     *   [tel, tipoPerfil]
     * );
     * if (!usuario) throw new Error('Telefone não encontrado para este perfil.');
     * 
     * await db.runAsync(
     *   'UPDATE usuarios SET senha = ? WHERE telefone = ? AND perfil = ?',
     *   [senhaNova, tel, tipoPerfil]
     * );
     * await sincronizarBancos();
     */

    // Simulação de atraso de rede/banco (remova quando conectar o banco real)
    await new Promise((resolve) => setTimeout(resolve, 800));
    console.log(`Senha atualizada no banco -> Perfil: ${tipoPerfil} | Tel: ${tel}`);
    return true;
  };

  const handleRedefinirSenha = async () => {
    const telefoneLimpo = telefone.replace(/\D/g, '');

    if (telefoneLimpo.length < 10) {
      Alert.alert('Atenção', 'Digite um número de telefone válido com DDD.');
      return;
    }

    if (novaSenha.length < 4) {
      Alert.alert('Atenção', 'A nova senha deve ter pelo menos 4 caracteres.');
      return;
    }

    if (novaSenha !== confirmarSenha) {
      Alert.alert('Atenção', 'As senhas digitadas não coincidem.');
      return;
    }

    try {
      setCarregando(true);
      await atualizarSenhaNoBanco(telefone, perfil, novaSenha);

      if (Platform.OS === 'web') {
        alert('Senha alterada com sucesso! Faça login com sua nova senha.');
        onSenhaAlterada();
      } else {
        Alert.alert(
          'Sucesso!',
          'Sua senha foi atualizada. Agora você já pode entrar no sistema.',
          [{ text: 'Ir para o Login', onPress: onSenhaAlterada }]
        );
      }
    } catch (erro: any) {
      Alert.alert('Erro', erro?.message || 'Não foi possível redefinir a senha.');
    } finally {
      setCarregando(false);
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="dark-content" />

      {/* Cabeçalho */}
      <View style={styles.header}>
        <TouchableOpacity style={styles.backButton} onPress={onVoltar}>
          <Text style={styles.backButtonText}>‹</Text>
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Recuperar Acesso</Text>
        <View style={{ width: 38 }} />
      </View>

      <View style={styles.content}>
        <Text style={styles.title}>Redefinir Senha</Text>
        <Text style={styles.subtitle}>
          Selecione seu perfil, informe o WhatsApp cadastrado e crie uma nova senha.
        </Text>

        {/* Seletor de Perfil */}
        <View style={styles.profileSelector}>
          <TouchableOpacity
            style={[
              styles.profileTab,
              perfil === 'produtor' && styles.profileTabActive,
            ]}
            onPress={() => setPerfil('produtor')}
          >
            <Text
              style={[
                styles.profileTabText,
                perfil === 'produtor' && styles.profileTabTextActive,
              ]}
            >
              🚜 Produtor
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[
              styles.profileTab,
              perfil === 'comprador' && styles.profileTabActive,
            ]}
            onPress={() => setPerfil('comprador')}
          >
            <Text
              style={[
                styles.profileTabText,
                perfil === 'comprador' && styles.profileTabTextActive,
              ]}
            >
              🧺 Comprador
            </Text>
          </TouchableOpacity>
        </View>

        {/* Campo Telefone */}
        <Text style={styles.label}>Telefone (WhatsApp) cadastrado</Text>
        <View style={styles.inputBox}>
          <Text style={styles.inputIcon}>📞</Text>
          <TextInput
            style={styles.input}
            placeholder="(82) 99999-9999"
            placeholderTextColor="#A09586"
            keyboardType="phone-pad"
            maxLength={15}
            value={telefone}
            onChangeText={(texto) => setTelefone(formatarTelefone(texto))}
          />
        </View>

        {/* Campo Nova Senha */}
        <Text style={styles.label}>Nova Senha</Text>
        <View style={styles.inputBox}>
          <Text style={styles.inputIcon}>🔒</Text>
          <TextInput
            style={styles.input}
            placeholder="Digite a nova senha"
            placeholderTextColor="#A09586"
            secureTextEntry={!mostrarSenha}
            value={novaSenha}
            onChangeText={setNovaSenha}
          />
          <TouchableOpacity onPress={() => setMostrarSenha(!mostrarSenha)}>
            <Text style={styles.eyeIcon}>{mostrarSenha ? '🙈' : '👁️'}</Text>
          </TouchableOpacity>
        </View>

        {/* Campo Confirmar Nova Senha */}
        <Text style={styles.label}>Confirmar Nova Senha</Text>
        <View style={styles.inputBox}>
          <Text style={styles.inputIcon}>🔐</Text>
          <TextInput
            style={styles.input}
            placeholder="Repita a nova senha"
            placeholderTextColor="#A09586"
            secureTextEntry={!mostrarSenha}
            value={confirmarSenha}
            onChangeText={setConfirmarSenha}
          />
        </View>

        {/* Botão Salvar */}
        <TouchableOpacity
          style={[styles.primaryButton, carregando && { opacity: 0.7 }]}
          activeOpacity={0.8}
          onPress={handleRedefinirSenha}
          disabled={carregando}
        >
          {carregando ? (
            <ActivityIndicator color="#FFFFFF" />
          ) : (
            <Text style={styles.primaryButtonText}>Salvar Nova Senha</Text>
          )}
        </TouchableOpacity>
      </View>

      <View style={styles.footer}>
        <Text style={styles.footerText}>AGROEX Sertão • Acesso Simplificado</Text>
      </View>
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
    paddingBottom: 8,
  },
  backButton: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#EAE2D3',
    justifyContent: 'center',
    alignItems: 'center',
  },
  backButtonText: {
    fontSize: 24,
    color: '#5C3A21',
    fontWeight: '600',
    marginTop: -2,
  },
  headerTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: '#7A634E',
  },
  content: {
    flex: 1,
    paddingHorizontal: 24,
    paddingTop: 16,
  },
  title: {
    fontSize: 26,
    fontWeight: '800',
    color: '#4A2C16',
    marginBottom: 6,
  },
  subtitle: {
    fontSize: 14,
    color: '#6E655C',
    lineHeight: 20,
    marginBottom: 20,
  },
  profileSelector: {
    flexDirection: 'row',
    backgroundColor: '#EFE8DC',
    borderRadius: 14,
    padding: 4,
    marginBottom: 22,
  },
  profileTab: {
    flex: 1,
    paddingVertical: 11,
    borderRadius: 11,
    alignItems: 'center',
  },
  profileTabActive: {
    backgroundColor: '#56341C',
  },
  profileTabText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#5C3A21',
  },
  profileTabTextActive: {
    color: '#FFFFFF',
  },
  label: {
    fontSize: 13,
    fontWeight: '700',
    color: '#5C3A21',
    marginBottom: 6,
  },
  inputBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F2ECE1',
    borderWidth: 1,
    borderColor: '#E2D5C3',
    borderRadius: 12,
    paddingHorizontal: 14,
    height: 50,
    marginBottom: 16,
  },
  inputIcon: {
    fontSize: 16,
    marginRight: 10,
  },
  input: {
    flex: 1,
    fontSize: 15,
    color: '#3A2618',
  },
  eyeIcon: {
    fontSize: 16,
    paddingLeft: 8,
  },
  primaryButton: {
    width: '100%',
    height: 52,
    backgroundColor: '#26673D',
    borderRadius: 14,
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 10,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.15,
    shadowRadius: 4,
    elevation: 3,
  },
  primaryButtonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '700',
  },
  footer: {
    paddingBottom: 20,
    alignItems: 'center',
  },
  footerText: {
    fontSize: 11,
    color: '#A09586',
  },
});