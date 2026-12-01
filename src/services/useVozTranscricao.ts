import {
  AudioModule,
  RecordingPresets,
  setAudioModeAsync,
  useAudioRecorder,
  useAudioRecorderState,
} from 'expo-audio';
import * as FileSystem from 'expo-file-system/legacy';
import { useEffect, useState } from 'react';
import { Platform } from 'react-native';

const GROQ_API_KEY = process.env.EXPO_PUBLIC_GROQ_API_KEY;

const ALUCINACOES_WHISPER = [
  'opusdei.pt',
  'acesse o nosso site',
  'obrigado por assistir',
  'legendas pela comunidade',
  'amara.org',
  'subtitles by',
  'inscreva-se no canal',
];

function limparTranscricaoGroq(texto: string): string {
  const limpo = texto.trim();
  const lower = limpo.toLowerCase();

  const ehAlucinacao = ALUCINACOES_WHISPER.some((frase) =>
    lower.includes(frase)
  );

  if (ehAlucinacao || limpo.length < 2) {
    return '';
  }

  return limpo;
}

export function useVozTranscricao(
  onTranscricaoSucesso: (texto: string) => void,
  onErro?: (titulo: string, mensagem: string) => void
) {
  const [transcrevendo, setTranscrevendo] = useState(false);

  const audioRecorder = useAudioRecorder(RecordingPresets.HIGH_QUALITY);
  const recorderState = useAudioRecorderState(audioRecorder);
  const gravando = recorderState.isRecording;

  useEffect(() => {
    (async () => {
      try {
        const status = await AudioModule.requestRecordingPermissionsAsync();
        if (status.granted) {
          await setAudioModeAsync({
            playsInSilentMode: true,
            allowsRecording: true,
          });
        }
      } catch (e) {
        console.warn('Aviso ao iniciar áudio:', e);
      }
    })();
  }, []);

  const iniciarGravacao = async () => {
    try {
      if (!GROQ_API_KEY) {
        onErro?.(
          'Chave API ausente',
          'Configure EXPO_PUBLIC_GROQ_API_KEY no seu arquivo .env.'
        );
        return;
      }

      const permissao = await AudioModule.requestRecordingPermissionsAsync();
      if (!permissao.granted) {
        onErro?.(
          'Permissão negada',
          'Autorize o uso do microfone nas configurações do dispositivo.'
        );
        return;
      }

      await setAudioModeAsync({
        playsInSilentMode: true,
        allowsRecording: true,
      });

      await audioRecorder.prepareToRecordAsync();
      audioRecorder.record();
    } catch (erro: any) {
      console.error('Erro ao iniciar gravação:', erro);
      onErro?.(
        'Erro no microfone',
        erro?.message || 'Não foi possível iniciar a gravação.'
      );
    }
  };

  const pararETranscrever = async () => {
    setTranscrevendo(true);

    try {
      const duracaoMs = recorderState.durationMillis;
      await audioRecorder.stop();
      const uri = audioRecorder.uri;

      if (!uri || (duracaoMs && duracaoMs < 800)) {
        onErro?.(
          'Áudio muito curto',
          'Fale por pelo menos 1 segundo antes de tocar para parar.'
        );
        return;
      }

      const textoTranscrito = await Promise.race([
        enviarParaGroq(uri),
        new Promise<string>((_, reject) =>
          setTimeout(
            () =>
              reject(
                new Error(
                  'Tempo esgotado ao conectar ao servidor de voz. Verifique a internet.'
                )
              ),
            15000
          )
        ),
      ]);

      const textoLimpo = limparTranscricaoGroq(textoTranscrito);

      if (!textoLimpo) {
        onErro?.(
          'Não foi possível ouvir',
          'Fale mais perto do microfone em um ambiente silencioso.'
        );
        return;
      }

      onTranscricaoSucesso(textoLimpo);
    } catch (erro: any) {
      console.error('Erro ao transcrever com Groq:', erro);
      onErro?.(
        'Falha na transcrição',
        erro?.message || 'Erro ao processar o áudio.'
      );
    } finally {
      setTranscrevendo(false);
    }
  };

  const alternarGravacao = async () => {
    if (transcrevendo) return;
    if (gravando) {
      await pararETranscrever();
    } else {
      await iniciarGravacao();
    }
  };

  return {
    gravando,
    transcrevendo,
    alternarGravacao,
  };
}

async function enviarParaGroq(uri: string): Promise<string> {
  if (Platform.OS === 'web') {
    const formData = new FormData();
    const respostaBlob = await fetch(uri);
    const blob = await respostaBlob.blob();
    formData.append('file', blob, 'audio.webm');
    formData.append('model', 'whisper-large-v3-turbo');
    formData.append('language', 'pt');
    formData.append('response_format', 'json');
    formData.append(
      'prompt',
      'Transcrição de áudio do aplicativo AGROEX Sertão. Números de telefone WhatsApp com DDD (82), milho, feijão, leite, queijo, frutas, sacas, quilos, litros, reais.'
    );

    const response = await fetch(
      'https://api.groq.com/openai/v1/audio/transcriptions',
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${GROQ_API_KEY}`,
        },
        body: formData,
      }
    );

    const dados = await response.json();

    if (!response.ok) {
      throw new Error(
        `[HTTP ${response.status}] ${dados?.error?.message || 'Erro na API Groq'}`
      );
    }

    return dados.text || '';
  }

  const fileUri = uri.startsWith('file://') ? uri : `file://${uri}`;

  const uploadResult = await FileSystem.uploadAsync(
    'https://api.groq.com/openai/v1/audio/transcriptions',
    fileUri,
    {
      httpMethod: 'POST',
      uploadType: FileSystem.FileSystemUploadType.MULTIPART,
      fieldName: 'file',
      mimeType: 'audio/mp4',
      headers: {
        Authorization: `Bearer ${GROQ_API_KEY}`,
      },
      parameters: {
        model: 'whisper-large-v3-turbo',
        language: 'pt',
        response_format: 'json',
        prompt:
          'Transcrição de áudio do aplicativo AGROEX Sertão. Números de telefone WhatsApp com DDD (82), milho, feijão, leite, queijo, frutas, sacas, quilos, litros, reais.',
      },
    }
  );

  let dados: any = {};
  try {
    dados = JSON.parse(uploadResult.body || '{}');
  } catch {
    dados = { error: { message: uploadResult.body } };
  }

  if (uploadResult.status < 200 || uploadResult.status >= 300) {
    throw new Error(
      `[HTTP ${uploadResult.status}] ${dados?.error?.message || 'Erro desconhecido na Groq'}`
    );
  }

  return dados.text || '';
}