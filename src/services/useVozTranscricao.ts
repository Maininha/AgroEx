import { AudioModule, RecordingPresets, useAudioRecorder } from 'expo-audio';
import { useRef, useState } from 'react';
import { Platform } from 'react-native';
import {
  ExpoSpeechRecognitionModule,
  useSpeechRecognitionEvent,
} from './speechSafe';

const API_KEY = process.env.EXPO_PUBLIC_GROQ_API_KEY || '';
const ENDPOINT = 'https://api.groq.com/openai/v1/audio/transcriptions';

export function useVozTranscricao(
  onTexto: (texto: string) => void,
  onErro: (titulo: string, msg: string) => void
) {
  const [gravando, setGravando] = useState(false);
  const [transcrevendo, setTranscrevendo] = useState(false);
  const recognitionWebRef = useRef<any>(null);
  const audioRecorder = useAudioRecorder(RecordingPresets.HIGH_QUALITY);

  useSpeechRecognitionEvent('result', (event: any) => {
    if (Platform.OS !== 'web' && event.results[0]?.transcript) {
      onTexto(event.results[0].transcript);
    }
  });
  useSpeechRecognitionEvent('end', () => {
    if (Platform.OS !== 'web') setGravando(false);
  });
  useSpeechRecognitionEvent('error', () => {
    if (Platform.OS !== 'web') setGravando(false);
  });

  const transcreverArquivo = async (uri: string) => {
    if (!API_KEY) {
      onErro('Chave necessária', 'Configure EXPO_PUBLIC_GROQ_API_KEY no .env.');
      return;
    }
    setTranscrevendo(true);
    try {
      const formData = new FormData();
      formData.append('file', {
        uri: uri.startsWith('file://') ? uri : `file://${uri}`,
        name: 'audio.m4a',
        type: 'audio/m4a',
      } as any);
      formData.append('model', 'whisper-large-v3');
      formData.append('language', 'pt');

      const data: any = await new Promise((resolve, reject) => {
        const xhr = new XMLHttpRequest();
        xhr.open('POST', ENDPOINT);
        xhr.setRequestHeader('Authorization', `Bearer ${API_KEY}`);
        xhr.onload = () => {
          try {
            const json = JSON.parse(xhr.responseText);
            xhr.status >= 200 && xhr.status < 300
              ? resolve(json)
              : reject(new Error(json?.error?.message || 'Falha na transcrição.'));
          } catch {
            reject(new Error('Resposta inválida do servidor.'));
          }
        };
        xhr.onerror = () => reject(new Error('Falha de rede ao enviar áudio.'));
        xhr.send(formData);
      });

      if (data?.text) onTexto(data.text.trim());
      else onErro('Áudio vazio', 'Fale mais perto do microfone.');
    } catch (err: any) {
      onErro('Erro na transcrição', err?.message || 'Tente novamente.');
    } finally {
      setTranscrevendo(false);
    }
  };

  const alternarGravacao = async () => {
    if (transcrevendo) return;

    if (gravando) {
      if (Platform.OS === 'web') {
        try { recognitionWebRef.current?.stop(); } catch {}
        setGravando(false);
      } else if (ExpoSpeechRecognitionModule.isUnavailable) {
        setGravando(false);
        try {
          await audioRecorder.stop();
          if (audioRecorder.uri) await transcreverArquivo(audioRecorder.uri);
        } catch {
          onErro('Erro', 'Não foi possível finalizar a gravação.');
        }
      } else {
        try { ExpoSpeechRecognitionModule.stop(); } catch {}
        setGravando(false);
      }
      return;
    }

    if (Platform.OS === 'web') {
      const SR =
        (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
      if (!SR) {
        onErro('Navegador não suportado', 'Use Google Chrome ou Microsoft Edge.');
        return;
      }
      const rec = new SR();
      rec.lang = 'pt-BR';
      rec.continuous = true;
      rec.interimResults = true;
      recognitionWebRef.current = rec;
      rec.onresult = (e: any) => {
        const frase = Array.from(e.results)
          .map((r: any) => r[0].transcript)
          .join(' ')
          .trim();
        if (frase) onTexto(frase);
      };
      rec.onerror = () => setGravando(false);
      rec.onend = () => setGravando(false);
      setGravando(true);
      rec.start();
      return;
    }

    if (ExpoSpeechRecognitionModule.isUnavailable) {
      const perm = await AudioModule.requestRecordingPermissionsAsync();
      if (!perm.granted) {
        onErro('Permissão necessária', 'Libere o acesso ao microfone.');
        return;
      }
      await audioRecorder.prepareToRecordAsync();
      audioRecorder.record();
      setGravando(true);
      return;
    }

    const perm = await ExpoSpeechRecognitionModule.requestPermissionsAsync();
    if (!perm.granted) {
      onErro('Permissão necessária', 'Libere o microfone.');
      return;
    }
    setGravando(true);
    ExpoSpeechRecognitionModule.start({
      lang: 'pt-BR',
      interimResults: true,
      continuous: true,
    });
  };

  return { gravando, transcrevendo, alternarGravacao };
}