import React, { useEffect, useState } from 'react';
import {
  Image,
  Platform,
  StatusBar,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { sincronizarBancos } from '../database/sync';
import EsqueciSenha from './alteracaoSenha';
import Cadastro from './cadastro';
import Home from './home';
import Login from './login';

export default function Index() {
  const [telaAtual, setTelaAtual] = useState<
    'inicio' | 'login' | 'cadastro' | 'home' | 'alteracaoSenha'
  >('inicio');
  const [perfilSelecionado, setPerfilSelecionado] = useState<'produtor' | 'comprador'>('produtor');

  useEffect(() => {
    sincronizarBancos()
      .then(() => console.log('Bancos sincronizados com sucesso!'))
      .catch((erro) => console.error('Erro ao sincronizar:', erro));
  }, []);

  const abrirLogin = (perfil: 'produtor' | 'comprador') => {
    setPerfilSelecionado(perfil);
    setTelaAtual('login');
  };

  const renderizarTelaAtual = () => {
    if (telaAtual === 'cadastro') {
      return (
        <Cadastro
          onVoltar={() => setTelaAtual('inicio')}
          onConcluirCadastro={(perfilCadastrado: 'produtor' | 'comprador') => {
            setPerfilSelecionado(perfilCadastrado);
            setTelaAtual('login');
          }}
        />
      );
    }

    if (telaAtual === 'alteracaoSenha') {
      return (
        <EsqueciSenha
          perfilInicial={perfilSelecionado}
          onVoltar={() => setTelaAtual('login')}
          onSenhaAlterada={() => setTelaAtual('login')}
        />
      );
    }

    if (telaAtual === 'login') {
      return (
        <Login
          perfilInicial={perfilSelecionado}
          onVoltar={() => setTelaAtual('inicio')}
          onEsqueciSenha={() => setTelaAtual('alteracaoSenha')}
          onEntrar={(dadosUsuario) => {
            if (dadosUsuario?.perfil) {
              setPerfilSelecionado(dadosUsuario.perfil);
            }
            setTelaAtual('home');
          }}
        />
      );
    }

    if (telaAtual === 'home') {
      return (
        <Home
          perfil={perfilSelecionado}
          onSair={() => setTelaAtual('login')}
        />
      );
    }

    return (
      <SafeAreaView style={styles.container}>
        <StatusBar barStyle="dark-content" />

        <View style={styles.content}>
          <View style={styles.logoBox}>
            <Image
              source={require('../assets/logoAgroEx.png')}
              style={styles.logoImage}
              resizeMode="contain"
            />
          </View>

          <Text style={styles.title}>AGROEX</Text>
          <Text style={styles.subtitle}>SERTÃO</Text>

          <Text style={styles.description}>
            Plataforma de comércio direto e fortalecimento da agricultura familiar do Alto Sertão.
          </Text>
        </View>

        <View style={styles.footer}>
          <TouchableOpacity
            style={styles.primaryButton}
            activeOpacity={0.8}
            onPress={() => abrirLogin('produtor')}
          >
            <Text style={styles.primaryButtonText}>Acessar a Plataforma →</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.secondaryButton}
            activeOpacity={0.8}
            onPress={() => setTelaAtual('cadastro')}
          >
            <Text style={styles.secondaryButtonText}>Criar conta</Text>
          </TouchableOpacity>

          <Text style={styles.versionText}>Versão 2.4 • Alto Sertão Alagoano</Text>
        </View>
      </SafeAreaView>
    );
  };

  return (
    <View style={styles.webOuterWrapper}>
      <View style={styles.mobileViewport}>{renderizarTelaAtual()}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  webOuterWrapper: {
    flex: 1,
    width: '100%',
    backgroundColor: Platform.OS === 'web' ? '#2A1A10' : '#52331D',
    ...(Platform.OS === 'web'
      ? {
          alignItems: 'center',
          justifyContent: 'center',
        }
      : {}),
  },
  mobileViewport: {
    flex: 1,
    width: '100%',
    backgroundColor: '#FAF6EE',
    overflow: 'hidden',
    ...(Platform.OS === 'web'
      ? {
          maxWidth: 430,
          boxShadow: '0px 10px 30px rgba(0, 0, 0, 0.45)',
        }
      : {}),
  },
  container: {
    flex: 1,
    width: '100%',
    backgroundColor: '#FAF6EE',
  },
  content: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 32,
  },
  logoBox: {
    width: 104,
    height: 104,
    borderRadius: 24,
    overflow: 'hidden',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 16,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2D5C3',
  },
  logoImage: {
    width: '122%',
    height: '122%',
    transform: [{ translateY: 14 }],
  },
  title: {
    fontSize: 26,
    fontWeight: '800',
    color: '#5C3A21',
    letterSpacing: 1.5,
  },
  subtitle: {
    fontSize: 14,
    fontWeight: '600',
    color: '#C48C46',
    letterSpacing: 2,
    marginTop: -2,
    marginBottom: 20,
  },
  description: {
    fontSize: 14,
    color: '#4A4A4A',
    textAlign: 'center',
    lineHeight: 20,
    maxWidth: 280,
  },
  footer: {
    paddingHorizontal: 24,
    paddingBottom: 24,
    alignItems: 'center',
  },
  primaryButton: {
    width: '100%',
    height: 52,
    backgroundColor: '#26673D',
    borderRadius: 14,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 12,
  },
  primaryButtonText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
  },
  secondaryButton: {
    width: '100%',
    height: 52,
    backgroundColor: 'transparent',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#E2D5C3',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 20,
  },
  secondaryButtonText: {
    color: '#5C3A21',
    fontSize: 14,
    fontWeight: '600',
  },
  versionText: {
    fontSize: 11,
    color: '#A09586',
  },
});