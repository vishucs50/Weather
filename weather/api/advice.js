export default async function handler(request, response) {
  if (request.method !== 'POST') return response.status(405).json({ error: 'Use POST for weather advice.' });
  const key = process.env.OPENAI_API_KEY;
  if (!key) return response.status(503).json({ error: 'AI advice is not configured.' });
  const { city, temp, feelsLike, description, humidity, windSpeed } = request.body || {};
  if (typeof city !== 'string' || typeof description !== 'string' || !Number.isFinite(Number(temp)) || !Number.isFinite(Number(feelsLike))) return response.status(400).json({ error: 'Weather details are incomplete.' });
  const facts = { city: city.slice(0, 80), temp: Number(temp), feelsLike: Number(feelsLike), description: description.slice(0, 100), humidity: Number(humidity), windSpeed: Number(windSpeed) };
  try {
    const upstream = await fetch('https://api.openai.com/v1/responses', {
      method: 'POST', headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ model: process.env.OPENAI_MODEL || 'gpt-4.1-mini', max_output_tokens: 110, instructions: 'You are a concise, friendly weather companion. Based only on the supplied conditions, write 1 or 2 practical sentences with a clothing suggestion and one useful plan or comfort tip. Do not repeat every measurement, invent forecast details, or use markdown.', input: JSON.stringify(facts) })
    });
    const data = await upstream.json();
    if (!upstream.ok) return response.status(502).json({ error: 'AI advice is temporarily unavailable.' });
    const advice = (data.output || []).flatMap((item) => item.content || []).filter((part) => part.type === 'output_text').map((part) => part.text).join(' ').trim();
    if (!advice) return response.status(502).json({ error: 'AI advice is temporarily unavailable.' });
    return response.status(200).json({ advice: advice.slice(0, 500) });
  } catch { return response.status(502).json({ error: 'Could not reach the AI service.' }); }
}
