# Netrika architecture and design

## Architecture

Netrika is a React/Vite client with an Express/tRPC server. The `scene.analyze` mutation accepts a compressed image data URL, accessibility profile, output language, mode (`see`), and media kind. For short videos, the browser samples three moments into a labeled contact sheet and sends that visual sequence to Gemini; the original video is only used for local preview and is not uploaded or persisted. The browser's SpeechRecognition API provides microphone input in English (`en-IN`), Tamil (`ta-IN`), Hindi (`hi-IN`), and Telugu (`te-IN`), placing the transcript into the editable Communicate message field. The `scene.communicate` mutation accepts that message and language and returns a translated, respectful communication card. When the key is absent, both flows return clearly labeled deterministic demo data. The browser never receives the API key and does not persist audio.

## Design direction: Signal Garden

A calm, high-contrast accessibility tool inspired by wayfinding systems and morning light. The interface uses editorial wayfinding with soft organic warmth, prioritizing legibility, calm confidence, visible provenance, and one clear next action. Deep ink signals trust, warm paper keeps the experience approachable, and coral marks important actions and cautions.

The layout uses an asymmetric workspace with a generous result canvas. Signature elements are a coral vertical signal line, pill-shaped profile selectors, a four-mode switcher, and a soft map-grid feel. Interactions pair every AI insight with plain-language explanation and confidence context. Animation stays restrained: fades and small slide-ins only.

Typography is a highly legible system sans with generous line-height. Brand essence: an AI lens that turns unfamiliar spaces into more understandable, actionable places. Personality: clear, humane, dependable. Brand voice examples are “See the next step.” and “Guidance is useful when it is understandable.” The wordmark uses an eye/compass dot mark. Signature color: coral `#F26B5E`.
