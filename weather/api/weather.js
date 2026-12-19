export default async function handler(request, response) {
  if (request.method !== 'GET') return response.status(405).json({ error: 'Use GET for weather.' });
  const city = typeof request.query.city === 'string' ? request.query.city.trim().slice(0, 100) : '';
  const key = process.env.GEMINI_API_KEY;
  if (!city) return response.status(400).json({ error: 'Enter a city name.' });
  if (!key) return response.status(503).json({ error: 'Weather is not configured yet. Add GEMINI_API_KEY in Vercel project settings.' });

  const model = process.env.GEMINI_MODEL || 'gemini-3.8-flash';
  const prompt = `Use Google Search to find current weather and the next five days forecast for ${JSON.stringify(city)}. Use sources that report weather for the specific city, and use metric units. Return ONLY a valid JSON object with this exact shape: {"city":"resolved city name","country":"country name or empty string","localDate":"YYYY-MM-DD or empty string","current":{"tempC":number or null,"feelsLikeC":number or null,"condition":"brief condition","humidityPercent":number or null,"windKph":number or null,"pressureHpa":number or null},"forecast":[{"date":"YYYY-MM-DD","condition":"brief condition","highC":number or null,"lowC":number or null}],"advice":"one concise practical clothing or planning tip"}. Include up to five upcoming forecast days. Use null for details that trustworthy sources do not provide. Do not guess or invent weather values. Keep advice based only on reported conditions.`;
  try {
    const upstream = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`, {
      method: 'POST', headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
      body: JSON.stringify({ contents: [{ role: 'user', parts: [{ text: prompt }] }], tools: [{ google_search: {} }], generationConfig: { temperature: 0.2, maxOutputTokens: 1200 } })
    });
    const data = await upstream.json();
    if (!upstream.ok) return response.status(502).json({ error: 'Gemini could not retrieve weather right now. Check that your API key and model are enabled.' });
    const rawText = (data.candidates?.[0]?.content?.parts || []).filter((part) => !part.thought && part.text).map((part) => part.text).join('\n').trim();
    const start = rawText.indexOf('{'); const end = rawText.lastIndexOf('}');
    if (start < 0 || end < start) throw new Error('Weather response was not JSON.');
    const jsonText = rawText.slice(start, end + 1);
    const weather = JSON.parse(jsonText);
    if (!weather.current || !Array.isArray(weather.forecast)) throw new Error('Weather response was incomplete.');
    const sources = (data.candidates?.[0]?.groundingMetadata?.groundingChunks || [])
      .map((chunk) => chunk.web && ({ title: chunk.web.title || chunk.web.uri, url: chunk.web.uri }))
      .filter((source) => source && /^https:\/\//.test(source.url))
      .filter((source, index, list) => list.findIndex((item) => item.url === source.url) === index)
      .slice(0, 5);
    return response.status(200).json({ ...weather, sources });
  } catch {
    return response.status(502).json({ error: 'Could not read a reliable weather result. Please try another city or try again shortly.' });
  }
}
