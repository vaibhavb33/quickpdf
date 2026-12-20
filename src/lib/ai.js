// Optional AI mode: calls Claude directly from the browser with the user's own API key.
import { h } from './util.js';
import { FriendlyError } from './pdf.js';

const KEY = 'pdfshots.anthropicKey';
const MODEL = 'claude-opus-5-5';
export const MAX_CHARS = 600_000;

let sessionKey = '';
export function getKey() {
  if (sessionKey) return sessionKey;
  try { return localStorage.getItem(KEY) || ''; } catch { return ''; }
}
function setKey(k, remember) {
  sessionKey = k;
  try { if (remember && k) localStorage.setItem(KEY, k); else localStorage.removeItem(KEY); } catch { /* ignore */ }
}

/** Collapsible settings box. onChange(enabled) fires when the key is set or cleared. */
export function aiSettings(onChange) {
  const input = h('input', { type: 'password', class: 'inp', placeholder: 'sk-ant-…', autocomplete: 'off', value: getKey(), 'aria-label': 'Anthropic API key' });
  let remembered = false;
  try { remembered = !!localStorage.getItem(KEY); } catch { /* ignore */ }
  const remember = h('input', { type: 'checkbox', checked: remembered });
  const status = h('span', { class: 'mode-pill' + (getKey() ? ' ai' : '') }, getKey() ? 'AI mode on' : 'Browser mode');
  const save = h('button', { type: 'button', class: 'btn ghost small' }, 'Save key');
  const clear = h('button', { type: 'button', class: 'btn ghost small' }, 'Remove');
  const refresh = () => {
    const on = !!getKey();
    status.textContent = on ? 'AI mode on' : 'Browser mode';
    status.classList.toggle('ai', on);
    onChange && onChange(on);
  };
  save.addEventListener('click', () => {
    const v = input.value.trim();
    if (v && !/^sk-ant-/.test(v)) { input.setCustomValidity('Anthropic API keys start with sk-ant-'); input.reportValidity(); setTimeout(() => input.setCustomValidity(''), 2500); return; }
    setKey(v, remember.checked); refresh();
  });
  clear.addEventListener('click', () => { input.value = ''; setKey('', false); refresh(); });
  const box = h('details', { class: 'ai-box' },
    h('summary', {}, 'AI mode (optional) ', status),
    h('p', { class: 'small muted', style: { margin: 0 } }, 'Add your own Anthropic API key to let Claude write the answer. Only the extracted text — never the PDF — is sent, directly from your browser to Anthropic. Without a key, everything stays on this device.'),
    input,
    h('label', { class: 'check small' }, remember, h('span', {}, 'Remember on this device')),
    h('div', { style: { display: 'flex', gap: '6px' } }, save, clear));
  return { el: box, enabled: () => !!getKey() };
}

function friendly(e, Anthropic) {
  if (Anthropic && e instanceof Anthropic.AuthenticationError) return new FriendlyError('Your Anthropic API key was rejected. Check it in AI mode settings.');
  if (Anthropic && e instanceof Anthropic.PermissionDeniedError) return new FriendlyError('This API key is not allowed to use this model.');
  if (Anthropic && e instanceof Anthropic.RateLimitError) return new FriendlyError('The Anthropic API is rate-limiting this key. Wait a moment and try again.');
  if (Anthropic && e instanceof Anthropic.BadRequestError) return new FriendlyError('The request was rejected: ' + (e.message || 'bad request'));
  if (Anthropic && e instanceof Anthropic.APIConnectionError) return new FriendlyError('Could not reach the Anthropic API. Check your internet connection.');
  if (Anthropic && e instanceof Anthropic.APIError) return new FriendlyError(`Anthropic API error ${e.status || ''}: ${e.message}`);
  return e;
}

/**
 * Stream a Claude response. messages: Anthropic message params. Returns the final text.
 * onText receives each text delta as it arrives.
 */
export async function claude({ system, messages, onText, maxTokens = 16000, effort = 'low' }) {
  const key = getKey();
  if (!key) throw new FriendlyError('Add your Anthropic API key in AI mode settings first.');
  const mod = await import('@anthropic-ai/sdk');
  const Anthropic = mod.default;
  const client = new Anthropic({ apiKey: key, dangerouslyAllowBrowser: true });
  try {
    const stream = client.beta.messages.stream({
      model: MODEL,
      max_tokens: maxTokens,
      betas: ['server-side-fallback-2026-07-01'],
      fallbacks: 'default',
      output_config: { effort },
      system: [{ type: 'text', text: system, cache_control: { type: 'ephemeral' } }],
      messages,
    });
    if (onText) stream.on('text', (t) => onText(t));
    const msg = await stream.finalMessage();
    if (msg.stop_reason === 'refusal') throw new FriendlyError('Claude declined to process this document.');
    const out = msg.content.filter((b) => b.type === 'text').map((b) => b.text).join('');
    if (msg.stop_reason === 'max_tokens') return out + '\n\n[Response was cut off at the length limit.]';
    return out;
  } catch (e) {
    throw friendly(e, Anthropic);
  }
}

export function docForPrompt(pages) {
  let text = pages.map((p) => `[Page ${p.page}]\n${p.text}`).join('\n\n');
  let truncated = false;
  if (text.length > MAX_CHARS) { text = text.slice(0, MAX_CHARS); truncated = true; }
  return { text, truncated };
}
