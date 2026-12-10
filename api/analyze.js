module.exports = async function analyzeReference(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') return res.status(405).json({ error: 'Use POST.' });
  if (!process.env.OPENAI_API_KEY) {
    return res.status(503).json({ error: 'Scene descriptions are not configured. Set OPENAI_API_KEY on the server.' });
  }

  const frames = Array.isArray(req.body && req.body.frames) ? req.body.frames : [];
  const segments = Array.isArray(req.body && req.body.segments) ? req.body.segments : [];
  if (!frames.length || frames.length > 12 || frames.length !== segments.length) {
    return res.status(400).json({ error: 'Provide 1–12 matching scene frames and time ranges.' });
  }
  for (const frame of frames) {
    if (typeof frame.image !== 'string' || frame.image.length > 350000 || !/^[A-Za-z0-9+/]+={0,2}$/.test(frame.image)) {
      return res.status(400).json({ error: 'A scene frame is missing or too large.' });
    }
  }
  for (const segment of segments) {
    if (!Number.isFinite(segment.start) || !Number.isFinite(segment.end) || segment.start < 0 || segment.end <= segment.start) {
      return res.status(400).json({ error: 'Scene time ranges are invalid.' });
    }
  }

  const frameOrder = frames.map((frame, index) => 'Still ' + (index + 1) + ': ' + Number(frame.time).toFixed(2) + ' seconds').join('\n');
  const content = [{
    type: 'input_text',
    text: 'Describe each provided video still in order for a short-form video editor. Return one scene per still, in the same order. Give a short factual title, one sentence about visible content and mood, and 2 to 5 concise stock-footage search keywords. Do not guess places, people, or events that are not visible. The editor will use the supplied time ranges; do not change timings.\n\nFrame order and timestamps:\n' + frameOrder
  }, ...frames.map((frame, index) => ({
    type: 'input_image',
    image_url: 'data:image/jpeg;base64,' + frame.image,
    detail: 'low'
  }))];

  const schema = {
    type: 'object', additionalProperties: false, required: ['scenes'],
    properties: {
      scenes: {
        type: 'array', items: {
          type: 'object', additionalProperties: false,
          required: ['title', 'description', 'keywords'],
          properties: {
            title: { type: 'string' },
            description: { type: 'string' },
            keywords: { type: 'array', items: { type: 'string' } }
          }
        }
      }
    }
  };

  try {
    const upstream = await fetch('https://api.openai.com/v1/responses', {
      method: 'POST',
      headers: { Authorization: 'Bearer ' + process.env.OPENAI_API_KEY, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: process.env.OPENAI_MODEL || 'gpt-4.1-mini',
        input: [{ role: 'user', content }],
        text: { format: { type: 'json_schema', name: 'reelsediti_scene_descriptions', strict: true, schema } },
        max_output_tokens: 1200
      })
    });
    const payload = await upstream.json();
    if (!upstream.ok) {
      const status = upstream.status === 429 ? 429 : 502;
      return res.status(status).json({ error: status === 429 ? 'AI rate limit reached. Try again shortly.' : 'The scene description service could not complete this request.' });
    }
    const outputText = payload.output_text || (payload.output || []).flatMap(item => item.content || []).find(item => item.type === 'output_text')?.text;
    if (!outputText) return res.status(502).json({ error: 'The AI returned no scene descriptions.' });
    const parsed = JSON.parse(outputText);
    const scenes = segments.map((segment, index) => {
      const result = parsed.scenes && parsed.scenes[index];
      return {
        start: segment.start,
        end: segment.end,
        title: result && String(result.title || '').slice(0, 80) || 'Scene ' + (index + 1),
        description: result && String(result.description || '').slice(0, 240) || 'Visual description unavailable.',
        keywords: result && Array.isArray(result.keywords) ? result.keywords.slice(0, 5).map(word => String(word).slice(0, 48)) : []
      };
    });
    return res.status(200).json({ scenes });
  } catch (error) {
    return res.status(502).json({ error: 'Scene analysis failed. Check the server AI setup and try again.' });
  }
};

