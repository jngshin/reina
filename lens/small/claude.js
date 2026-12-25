// The two calls the app makes to Claude, without Anthropic's 97 KB toolkit: messages.create and messages.stream, with the
// same arguments, answers and errors. tools/glasses/build.mjs puts this in place of anthropic-sdk.js on the glasses.
const nap = (ms) => new Promise((r) => setTimeout(r, ms));
export default class Anthropic {
  constructor({ apiKey, maxRetries = 2 }) {
    const ask = async (body, { timeout = 600000, maxRetries: tries = maxRetries } = {}, cut = new AbortController()) => {
      for (let i = 0; ; i++) {
        let late = false, r = null, why = null; const clock = setTimeout(() => { late = true; cut.abort(); }, timeout), own = cut;
        try { r = await fetch('https://api.anthropic.com/v1/messages', { method: 'POST', signal: cut.signal, headers: { 'content-type': 'application/json', 'x-api-key': apiKey, 'anthropic-version': '2023-06-01', 'anthropic-dangerous-direct-browser-access': 'true' }, body: JSON.stringify(body) }); if (r.ok) return { r, done: () => clearTimeout(clock) }; } catch (e) { why = e; }
        clearTimeout(clock); if (late) throw new Error('Request timed out.'); if (own.signal.aborted) throw new Error('Request was aborted.');
        const again = !r || r.status === 408 || r.status === 409 || r.status === 429 || r.status >= 500;
        if (again && i < tries) { const wait = +r?.headers.get('retry-after'); await nap(wait > 0 && wait < 60 ? wait * 1000 : Math.min(8000, 500 * 2 ** i) * (1 - Math.random() * 0.25)); if (own.signal.aborted) throw new Error('Request was aborted.'); continue; }
        if (!r) throw Object.assign(new Error('Connection error.'), { cause: why });
        const text = await r.text().catch(() => ''); let error; try { error = JSON.parse(text); } catch (_) {} throw Object.assign(new Error(`${r.status} ${text}`), { status: r.status, error });
      }
    };
    this.messages = {
      async create(body, o) { const { r, done } = await ask(body, o); try { return await r.json(); } finally { done(); } },
      stream(body, o) {
        const cut = new AbortController(), heard = []; let message = null;
        const take = (e) => {
          const c = message?.content, b = c?.[e.index], d = e.delta;
          if (e.type === 'message_start') message = e.message; else if (e.type === 'content_block_start') c.push(e.content_block);
          else if (e.type === 'content_block_delta') { if (d.type === 'text_delta') { b.text += d.text; for (const f of heard) f(d.text, b.text); } else if (d.type === 'input_json_delta') b.json = (b.json || '') + d.partial_json; }
          else if (e.type === 'content_block_stop') { if (b?.json) { b.input = JSON.parse(b.json); delete b.json; } }
          else if (e.type === 'message_delta') { Object.assign(message, d); Object.assign(message.usage, e.usage); }
          else if (e.type === 'error') throw Object.assign(new Error(JSON.stringify(e)), { error: e });
        };
        const all = (async () => {
          const { r, done } = await ask({ ...body, stream: true }, o, cut); let ended = false;
          try { const read = r.body.getReader(), text = new TextDecoder(); let rest = '';
            while (!ended) { const { value, done: over } = await read.read(); if (over) break; rest += text.decode(value, { stream: true }); const lines = rest.split(/\r?\n/); rest = lines.pop(); for (const l of lines) if (l.startsWith('data:')) { const e = JSON.parse(l.slice(5)); take(e); if (e.type === 'message_stop') ended = true; } }
          } catch (e) { throw cut.signal.aborted ? new Error('Request was aborted.') : e; } finally { done(); }
          if (!ended) throw new Error('stream ended without producing a complete message'); return message;
        })(); all.catch(() => {});
        return { on(_, f) { heard.push(f); return this; }, abort: () => cut.abort(), finalMessage: () => all };
      },
    };
  }
}
