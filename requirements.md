# Netrika requirements

Netrika is a multimodal accessibility copilot powered by the Google Gemini API. It helps people understand unfamiliar places, signs, barriers, and communication moments through personalized guidance.

## MVP modes

- **See:** User selects an accessibility profile and uploads a photo or short walkthrough video. For video, the client samples several frames into a visual sequence before sending that visual sequence to Gemini. Gemini returns a personalized scene description, observations, directional next steps, cautions, confidence, and an optional issue report.
- **Communicate:** User selects English, Tamil, Hindi, or Telugu, speaks into the microphone or types a message, and sees the audio converted into editable text. Gemini then returns a respectful translated communication card with pronunciation help and read-aloud support.

## Shared behavior

Supported output and browser voice-input languages are English, Tamil, Hindi, and Telugu. The server sends images, sampled video frames, and structured prompts to Google Gemini using a server-side `GEMINI_API_KEY`. Gemini returns structured JSON for the UI. A clearly labeled demo fallback remains available when no Gemini key is configured. Safety copy reminds users to verify guidance and not treat AI output as guaranteed safe navigation or emergency advice.

## Boundaries

Video mode is designed for short, well-lit walkthrough clips and samples frames rather than continuously streaming video. Voice input uses the browser's SpeechRecognition API and requires microphone permission; the app does not persist audio. No facial recognition, medical diagnosis, autonomous emergency contact, live GPS navigation, or guaranteed safety claims. Images and videos are not persisted by the demo.
