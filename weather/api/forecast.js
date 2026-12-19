export default async function handler(request, response) {
  if (request.method !== 'GET') return response.status(405).json({ error: 'Use GET for the forecast.' });
  const lat = Number(request.query.lat); const lon = Number(request.query.lon);
  const key = process.env.OPENWEATHER_API_KEY;
  if (!Number.isFinite(lat) || !Number.isFinite(lon) || Math.abs(lat) > 90 || Math.abs(lon) > 180) return response.status(400).json({ error: 'Invalid location.' });
  if (!key) return response.status(503).json({ error: 'Weather service is not configured.' });
  try {
    const upstream = await fetch(`https://api.openweathermap.org/data/2.5/forecast?lat=${lat}&lon=${lon}&appid=${encodeURIComponent(key)}&units=metric`);
    const data = await upstream.json();
    if (!upstream.ok) return response.status(502).json({ error: 'The forecast service could not complete your request.' });
    return response.status(200).json(data);
  } catch { return response.status(502).json({ error: 'Could not reach the forecast service.' }); }
}
