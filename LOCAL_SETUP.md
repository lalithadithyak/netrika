# Run Netrika locally on Windows

## Requirements

Install Node.js 20 or newer. This project already includes a Windows-compatible dev command and uses pnpm 10.18.0.

## Setup

1. Extract the ZIP into a folder such as `Documents\Netrika`.
2. Copy `.env.example` to `.env`.
3. Open `.env` and replace `your_gemini_api_key_here` with your Google Gemini API key. Never commit or share `.env`.
4. Open PowerShell in the project folder.
5. Install dependencies:

```powershell
pnpm.cmd install
```

6. Start the development server:

```powershell
pnpm.cmd dev
```

7. Open `http://localhost:3000`.

## Testing video directions

Open **See**, choose a profile, and upload a short MP4 or WebM walkthrough under 50 MB. Netrika shows a local video preview, samples three frames in the browser, and sends the visual sequence to Gemini for ordered directions. The original video is not persisted by this demo. Use a short, steady, well-lit clip and verify every direction before moving.

The Understand and Report modes use images. Communicate mode uses text and Gemini to create a translated, readable card.
