# Daylight Weather

A responsive weather dashboard with a five-day outlook and practical weather tips. Gemini uses Google Search grounding to retrieve current weather and forecast information; there is no OpenWeather dependency. Search results can vary by city and source availability.

## Set up

Add these environment variables in Vercel project settings (and in `.env.local` for local development):

- `GEMINI_API_KEY` — a Google AI Studio API key. It is used server-side for weather lookup, forecasts, and tips.
- `GEMINI_MODEL` — optional Gemini model override. Defaults to `gemini-3.8-flash`.

Run locally with the Vercel CLI after creating `.env.local`:

```sh
npx vercel dev
```

Deploy by importing this folder into Vercel, adding `GEMINI_API_KEY`, and deploying. Vercel serves `index.html` and deploys the function in `api/` automatically. For a simple static preview, open `weather.html`; live weather requires the Vercel function and configured Gemini key. Gemini's Google Search grounding is billed/limited according to the Google AI Studio plan and the available model.
