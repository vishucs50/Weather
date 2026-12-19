export default async function handler(request, response) {
  if (request.method !== 'POST') return response.status(405).json({ error: 'Use POST for weather advice.' });
  const key = process.env.GEMINI_API_KEY;
  if (!key) return response.status(503).json({ error: 'AI advice is not configured. Add GEMINI_API_KEY in Vercel project settings.' });
  const { city, temp, feelsLike, description, humidity, windSpeed } = request.body || {};
  if (typeof city !== 'string' || typeof description !== 'string' || !Number.isFinite(Number(temp)) || !Number.isFinite(Number(feelsLike))) return response.status(400).json({ error: 'Weather details are incomplete.' });
  const facts = { city: city.slice(0, 80), temp: Number(temp), feelsLike: Number(feelsLike), description: description.slice(0, 100), humidity: Number(humidity), windSpeed: Number(windSpeed) };
  try {
    const model = process.env.GEMINI_MODEL || 'gemini-2.5-flash';
    const upstream = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(key)}`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: 'You are a concise, friendly weather companion. Based only on the supplied conditions, write 1 or 2 practical sentences with a clothing suggestion and one useful plan or comfort tip. Do not repeat every measurement, invent forecast details, or use markdown.' }] },
        contents: [{ role: 'user', parts: [{ text: JSON.stringify(facts) }] }],
        generationConfig: { maxOutputTokens: 110, temperature: 0.7 }
      })
    });
    const data = await upstream.json();
    if (!upstream.ok) return response.status(502).json({ error: 'AI advice is temporarily unavailable.' });
    const advice = (data.candidates?.[0]?.content?.parts || []).map((part) => part.text || '').join(' ').trim();
    if (!advice) return response.status(502).json({ error: 'AI advice is temporarily unavailable.' });
    return response.status(200).json({ advice: advice.slice(0, 500) });
  } catch { return response.status(502).json({ error: 'Could not reach the AI service.' }); }
}
