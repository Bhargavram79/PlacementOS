module.exports = async (req, res) => {
  const { GROQ_API_KEY: key, APP_PASSCODE: pass } = process.env;
  if (!key || !pass) return res.status(503).json({ error: 'AI is not set up. Add GROQ_API_KEY and APP_PASSCODE in Vercel, then redeploy.' });
  if (req.headers['x-passcode'] !== pass) return res.status(401).json({ error: 'Wrong passcode. Set it in AI Settings.' });
  if (req.method !== 'POST') return res.status(405).json({ error: 'POST only' });
  const { messages, image } = req.body || {};
  if (!Array.isArray(messages) || !messages.length) return res.status(400).json({ error: 'No message' });
  const list = messages.slice(-6).map(m => ({ role: m.role === 'assistant' ? 'assistant' : 'user', content: String(m.content).slice(0, 12000) }));
  if (image) { const last = list[list.length - 1]; last.content = [{ type: 'text', text: last.content }, { type: 'image_url', image_url: { url: image } }]; }
  list.unshift({ role: 'system', content: 'You teach a beginner B.Tech student preparing for Java backend roles. Use simple English. Give hints before full solutions. Never invent links, skills, projects or achievements.' });
  try {
    const r = await fetch('https://api.groq.com/openai/v1/chat/completions', { method: 'POST', headers: { Authorization: 'Bearer ' + key, 'Content-Type': 'application/json' }, body: JSON.stringify({ model: image ? 'qwen/qwen3.8-27b' : 'openai/gpt-oss-120b', messages: list, max_completion_tokens: 2000 }) });
    const d = await r.json();
    if (r.status === 429) return res.status(429).json({ error: 'Free limit reached. Try again later. Your chat is saved.' });
    if (!r.ok) return res.status(502).json({ error: d.error?.message || 'AI is temporarily unavailable.' });
    res.json({ text: d.choices[0].message.content, left: r.headers.get('x-ratelimit-remaining-requests') });
  } catch (e) { res.status(502).json({ error: 'AI is temporarily unavailable.' }); }
};
