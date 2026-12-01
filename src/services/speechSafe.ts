
/**
 * Compatibilidade de reconhecimento de voz.
 *
 * O AGROEX utiliza expo-audio + Groq Whisper
 * para gravar e transcrever a voz no Android e iOS.
 *
 * Este arquivo mantém compatibilidade com telas
 * antigas que ainda importam o módulo.
 */

export const ExpoSpeechRecognitionModule = {
  // Reconhecimento nativo desativado.
  // O aplicativo utilizará expo-audio + Groq.
  isUnavailable: true,

  requestPermissionsAsync: async () => ({
    granted: false,
    canAskAgain: false,
    expires: 'never' as const,
  }),

  start: (_options?: {
    lang?: string;
    interimResults?: boolean;
    continuous?: boolean;
    maxAlternatives?: number;
  }) => {
    // Não executa reconhecimento nativo.
  },

  stop: () => {
    // Não há reconhecimento nativo para interromper.
  },

  abort: () => {
    // Não há reconhecimento nativo para cancelar.
  },

  addListener: (
    _eventName?: string,
    _listener?: (event: any) => void
  ) => ({
    remove: () => {},
  }),
};

// Mantém compatibilidade com componentes antigos.
export function useSpeechRecognitionEvent(
  _eventName: string,
  _listener: (event: any) => void
) {
  // Não registra eventos porque o reconhecimento
  // nativo está desativado.
}
