# Daylight Weather

A responsive weather dashboard with live conditions, a five-day outlook, and a practical clothing or planning tip. Open-Meteo provides weather and location data without an API key for non-commercial use. Gemini can optionally write the tip; the app uses a built-in fallback if Gemini is unconfigured or out of quota. Weather data attribution is shown in the app.

## Environment variables

The weather forecast works without environment variables. For Gemini-generated tips, add these in Vercel project settings (or `.env.local` for local development):

- `GEMINI_API_KEY` — optional Google AI Studio API key.
- `GEMINI_MODEL` — optional model override. Defaults to `gemini-3.8-flash`.

Gemini is called without Google Search grounding, so this app does not need Search grounding quota. If Gemini tip requests are unavailable, the weather display still works and uses a simple local tip.

## Local development

Run with the Vercel CLI:

```sh
npx vercel dev
```

## Deploy

Import this folder into Vercel and deploy. Vercel serves `index.html` and deploys the function in `api/` automatically. Open-Meteo's free API is for non-commercial use, subject to fair-use limits; commercial projects should use an appropriate Open-Meteo commercial plan.
