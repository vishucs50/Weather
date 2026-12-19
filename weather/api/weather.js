export default async function handler(request, response) {
  if (request.method !== 'GET') return response.status(405).json({ error: 'Use GET for weather.' });
  const city = typeof request.query.city === 'string' ? request.query.city.trim().slice(0, 100) : '';
  const key = process.env.OPENWEATHER_API_KEY;
  if (!city) return response.status(400).json({ error: 'Enter a city name.' });
  if (!key) return response.status(503).json({ error: 'Weather service is not configured yet. Add OPENWEATHER_API_KEY in Vercel project settings.' });
  try {
    const upstream = await fetch(`https://api.openweathermap.org/data/2.5/weather?q=${encodeURIComponent(city)}&appid=${encodeURIComponent(key)}&units=metric`);
    const data = await upstream.json();
    if (!upstream.ok) return response.status(upstream.status === 404 ? 404 : 502).json({ error: upstream.status === 404 ? 'We could not find that city. Check the spelling and try again.' : 'The weather service could not complete your request.' });
    return response.status(200).json(data);
  } catch {
    return response.status(502).json({ error: 'Could not reach the weather service. Please try again.' });
  }
}
