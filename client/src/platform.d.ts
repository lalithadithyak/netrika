export {};
declare global {
  interface NetrikaSpeechRecognitionEvent extends Event {
    resultIndex: number;
    results: SpeechRecognitionResultList;
  }

  interface NetrikaSpeechRecognitionErrorEvent extends Event {
    error: string;
  }

  interface NetrikaSpeechRecognition {
    lang: string;
    continuous: boolean;
    interimResults: boolean;
    onstart: (() => void) | null;
    onresult: ((event: NetrikaSpeechRecognitionEvent) => void) | null;
    onerror: ((event: NetrikaSpeechRecognitionErrorEvent) => void) | null;
    onend: (() => void) | null;
    start: () => void;
    stop: () => void;
    abort: () => void;
  }

  interface NetrikaSpeechRecognitionConstructor {
    new (): NetrikaSpeechRecognition;
  }

  interface Window {
    __MANUS_CONFIG__?: {
      projectId: string; oauthPortalUrl: string; apiUrl: string; apiBrowserKey: string;
    };
    SpeechRecognition?: NetrikaSpeechRecognitionConstructor;
    webkitSpeechRecognition?: NetrikaSpeechRecognitionConstructor;
  }
}
