export default async function handler(request, response) {
  if (request.method !== 'GET') return response.status(405).json({ error: 'Use GET for weather.' });
  const city = typeof request.query.city === 'string' ? request.query.city.trim().slice(0, 100) : '';
  const key = process.env.GEMINI_API_KEY;
  if (!city) return response.status(400).json({ error: 'Enter a city name.' });
  if (!key) return response.status(503).json({ error: 'Weather is not configured yet. Add GEMINI_API_KEY in Vercel project settings.' });

  const model = process.env.GEMINI_MODEL || 'gemini-3.8-flash';
  const prompt = `Use Google Search to find current weather and the next five days forecast for ${JSON.stringify(city)}. Use sources that report weather for the specific city, and use metric units. Return ONLY a valid JSON object with this exact shape: {"city":"resolved city name","country":"country name or empty string","localDate":"YYYY-MM-DD or empty string","current":{"tempC":number or null,"feelsLikeC":number or null,"condition":"brief condition","humidityPercent":number or null,"windKph":number or null,"pressureHpa":number or null},"forecast":[{"date":"YYYY-MM-DD","condition":"brief condition","highC":number or null,"lowC":number or null}],"advice":"one concise practical clothing or planning tip"}. Include up to five upcoming forecast days. Use null for details that trustworthy sources do not provide. Do not guess or invent weather values. Keep advice based only on reported conditions.`;
  try {
    const upstream = await fetch('https://generativelanguage.googleapis.com/v1beta/interactions', {
      method: 'POST', headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
      body: JSON.stringify({ model, input: prompt, tools: [{ type: 'google_search' }] })
    });
    const data = await upstream.json();
    if (!upstream.ok) {
      console.error('Gemini Interactions API error:', upstream.status, data.error?.message || 'No provider message');
      const messages = {
        400: 'Gemini rejected the request. Check the selected Gemini model and its API support.',
        401: 'Gemini rejected the API key. Check the GEMINI_API_KEY value in Vercel.',
        403: 'Gemini denied access. Check the API key restrictions, project access, and Google Search grounding availability.',
        404: 'The configured Gemini model was not found. Check GEMINI_MODEL in Vercel.',
        429: 'Gemini API quota or rate limit reached. Check the Google AI Studio project quota and billing.'
      };
      return response.status(502).json({ error: messages[upstream.status] || 'Gemini is temporarily unavailable. Check the Vercel function logs for the provider error.' });
    }
    const modelOutput = (data.steps || []).filter((step) => step.type === 'model_output');
    const textParts = modelOutput.flatMap((step) => step.content || []).filter((part) => part.type === 'text' && part.text);
    const rawText = textParts.map((part) => part.text).join('\n').trim();
    const start = rawText.indexOf('{'); const end = rawText.lastIndexOf('}');
    if (start < 0 || end < start) throw new Error('Weather response was not JSON.');
    const jsonText = rawText.slice(start, end + 1);
    const weather = JSON.parse(jsonText);
    if (!weather.current || !Array.isArray(weather.forecast)) throw new Error('Weather response was incomplete.');
    const sources = textParts.flatMap((part) => part.annotations || [])
      .filter((annotation) => annotation.type === 'url_citation')
      .map((annotation) => ({ title: annotation.title || annotation.url, url: annotation.url }))
      .filter((source) => source && /^https:\/\//.test(source.url))
      .filter((source, index, list) => list.findIndex((item) => item.url === source.url) === index)
      .slice(0, 5);
    return response.status(200).json({ ...weather, sources });
  } catch {
    return response.status(502).json({ error: 'Could not read a reliable weather result. Please try another city or try again shortly.' });
  }
}
