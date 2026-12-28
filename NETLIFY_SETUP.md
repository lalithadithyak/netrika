# Publish Netrika on Netlify

This version is Netlify-ready. The React frontend is deployed as a static site, and the Gemini calls run in Netlify Functions so the API key stays server-side.

## 1. Create a GitHub repository

Create an empty repository on GitHub, download this ZIP, extract it, and upload the project files. Do not upload `.env`; keep the Gemini key only in Netlify environment variables.

## 2. Import into Netlify

Open Netlify, choose **Add new site** and **Import an existing project**, then select GitHub and the Netrika repository. Netlify reads `netlify.toml` automatically. The build command is `pnpm install --frozen-lockfile && pnpm build:static`, the publish directory is `dist/public`, and the Functions directory is `netlify/functions`.

## 3. Add the Gemini key

In the Netlify site dashboard, open **Site configuration → Environment variables** and add:

```text
GEMINI_API_KEY = your_google_gemini_api_key
```

Do not put the key in React code or commit it to GitHub.

## 4. Deploy and test

Trigger a deploy, open the Netlify URL, and test See mode with a short MP4/WebM video. Test Communicate mode with a translated message as well. The Netlify Functions are `/.netlify/functions/analyze` and `/.netlify/functions/communicate`.

The free tier is suitable for a hackathon demo but has provider usage limits. Short videos are sampled into three frames in the browser; the original video is not stored.
