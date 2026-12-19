const weatherDescriptions = {
  0: 'Clear sky', 1: 'Mainly clear', 2: 'Partly cloudy', 3: 'Overcast',
  45: 'Fog', 48: 'Depositing rime fog', 51: 'Light drizzle', 53: 'Drizzle', 55: 'Dense drizzle',
  56: 'Freezing drizzle', 57: 'Dense freezing drizzle', 61: 'Light rain', 63: 'Rain', 65: 'Heavy rain',
  66: 'Freezing rain', 67: 'Heavy freezing rain', 71: 'Light snow', 73: 'Snow', 75: 'Heavy snow',
  77: 'Snow grains', 80: 'Light rain showers', 81: 'Rain showers', 82: 'Heavy rain showers',
  85: 'Light snow showers', 86: 'Heavy snow showers', 95: 'Thunderstorm',
  96: 'Thunderstorm with light hail', 99: 'Thunderstorm with heavy hail'
};

function fallbackAdvice(current) {
  const code = current.weather_code;
  if ([51, 53, 55, 56, 57, 61, 63, 65, 66, 67, 80, 81, 82, 95, 96, 99].includes(code)) return 'Bring an umbrella and choose shoes that can handle wet streets.';
  if ([71, 73, 75, 77, 85, 86].includes(code)) return 'Bundle up in warm layers and take care on snowy or slippery paths.';
  if (current.temperature_2m >= 30) return 'Choose light clothing, drink water, and look for shade during the warmest part of the day.';
  if (current.temperature_2m <= 10) return 'Wear a warm layer before heading out; it may feel chilly outside.';
  if (current.wind_speed_10m >= 30) return 'A wind-resistant layer may make time outside more comfortable.';
  return 'Conditions look fairly comfortable; a light extra layer can help if you will be out late.';
}

async function getGeminiTip(key, model, city, current) {
  if (!key) return null;
  const prompt = `Give one short, practical clothing or planning tip for ${city}. Use only these weather facts and do not invent a forecast: ${JSON.stringify(current)}`;
  try {
    const result = await fetch('https://generativelanguage.googleapis.com/v1beta/interactions', {
      method: 'POST', signal: AbortSignal.timeout(7000),
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
      body: JSON.stringify({ model, input: prompt })
    });
    if (!result.ok) {
      const details = await result.text();
      console.error('Gemini advice unavailable:', result.status, details.slice(0, 500));
      return null;
    }
    const data = await result.json();
    const text = (data.steps || []).filter((step) => step.type === 'model_output')
      .flatMap((step) => step.content || []).filter((part) => part.type === 'text')
      .map((part) => part.text || '').join(' ').trim();
    return text ? text.slice(0, 500) : null;
  } catch (error) {
    console.error('Gemini advice unavailable:', error.message);
    return null;
  }
}

export default async function handler(request, response) {
  if (request.method !== 'GET') return response.status(405).json({ error: 'Use GET for weather.' });
  const city = typeof request.query.city === 'string' ? request.query.city.trim().slice(0, 100) : '';
  if (!city) return response.status(400).json({ error: 'Enter a city name.' });

  try {
    const geoUrl = new URL('https://geocoding-api.open-meteo.com/v1/search');
    geoUrl.search = new URLSearchParams({ name: city, count: '1', language: 'en', format: 'json' });
    const geoResponse = await fetch(geoUrl, { signal: AbortSignal.timeout(7000) });
    if (!geoResponse.ok) throw new Error('Location search is temporarily unavailable.');
    const geoData = await geoResponse.json();
    const place = geoData.results?.[0];
    if (!place) return response.status(404).json({ error: 'We could not find that city. Check the spelling and try again.' });

    const forecastUrl = new URL('https://api.open-meteo.com/v1/forecast');
    forecastUrl.search = new URLSearchParams({
      latitude: String(place.latitude), longitude: String(place.longitude),
      current: 'temperature_2m,relative_humidity_2m,apparent_temperature,weather_code,wind_speed_10m,surface_pressure',
      daily: 'weather_code,temperature_2m_max,temperature_2m_min',
      forecast_days: '6', timezone: 'auto', wind_speed_unit: 'kmh'
    });
    const weatherResponse = await fetch(forecastUrl, { signal: AbortSignal.timeout(9000) });
    if (!weatherResponse.ok) throw new Error('The weather service is temporarily unavailable.');
    const weather = await weatherResponse.json();
    if (!weather.current || !weather.daily) throw new Error('The weather service returned incomplete data.');

    const current = weather.current;
    const adviceFacts = {
      temperatureC: current.temperature_2m,
      feelsLikeC: current.apparent_temperature,
      condition: weatherDescriptions[current.weather_code] || 'Variable conditions',
      humidityPercent: current.relative_humidity_2m,
      windKph: current.wind_speed_10m
    };
    const advice = await getGeminiTip(process.env.GEMINI_API_KEY, process.env.GEMINI_MODEL || 'gemini-3.8-flash', place.name, adviceFacts);
    const forecast = weather.daily.time.map((date, index) => ({
      date,
      condition: weatherDescriptions[weather.daily.weather_code[index]] || 'Variable conditions',
      highC: weather.daily.temperature_2m_max[index],
      lowC: weather.daily.temperature_2m_min[index]
    }));

    return response.status(200).json({
      city: place.name,
      country: place.country || '',
      localDate: current.time?.slice(0, 10) || '',
      current: {
        tempC: current.temperature_2m,
        feelsLikeC: current.apparent_temperature,
        condition: adviceFacts.condition,
        humidityPercent: current.relative_humidity_2m,
        windKph: current.wind_speed_10m,
        pressureHpa: current.surface_pressure
      },
      forecast,
      advice: advice || fallbackAdvice(current),
      sources: [{ title: 'Weather data by Open-Meteo', url: 'https://open-meteo.com/' }]
    });
  } catch (error) {
    console.error('Weather lookup failed:', error.message);
    return response.status(502).json({ error: error.message || 'Could not retrieve weather. Please try again.' });
  }
}
