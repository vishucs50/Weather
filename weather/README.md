# Daylight Weather

A responsive weather dashboard with a five-day outlook and AI generated outfit and planning tips. It is a static frontend with Vercel serverless functions; API credentials stay on the server.

## Set up

Add these environment variables in Vercel project settings (and in `.env.local` for local development):

- `OPENWEATHER_API_KEY` — an OpenWeather API key with access to Current Weather and 5 Day / 3 Hour Forecast.
- `GEMINI_API_KEY` — a Google AI Studio API key for the AI tips.
- `GEMINI_MODEL` — optional Gemini model override. Defaults to `gemini-2.5-flash`.

Run locally with the Vercel CLI after creating `.env.local`:

```sh
npx vercel dev
```

Deploy by importing this folder into Vercel, adding the environment variables, and deploying. Vercel serves `index.html` and deploys the functions in `api/` automatically. For a simple static preview, open `weather.html`; live data and AI tips require the Vercel functions and configured keys.
