// Form controls used in tool option panels. Each returns { el, get(), set(v) }.
import { h } from './lib/util.js';

let uid = 0;
const nid = () => 'f' + ++uid;

export function field(label, control, hint) {
  return h('div', { class: 'field' }, label ? h('label', { for: control.id }, label) : null, control, hint ? h('small', { class: 'hint' }, hint) : null);
}

export function select(label, options, value, onChange, hint) {
  const id = nid();
  const s = h('select', { id }, options.map(([v, l]) => h('option', { value: v, selected: v === value }, l)));
  if (onChange) s.addEventListener('change', () => onChange(s.value));
  return { el: field(label, s, hint), get: () => s.value, set: (v) => { s.value = v; }, input: s };
}

export function text(label, value = '', opts = {}) {
  const id = nid();
  const i = h(opts.multiline ? 'textarea' : 'input', { id, type: opts.type || 'text', value: opts.multiline ? null : value, placeholder: opts.placeholder || '', autocomplete: opts.autocomplete || 'off', rows: opts.rows || null, spellcheck: opts.spellcheck ?? null });
  if (opts.multiline) i.value = value;
  if (opts.onInput) i.addEventListener('input', () => opts.onInput(i.value));
  return { el: field(label, i, opts.hint), get: () => i.value, set: (v) => { i.value = v; }, input: i };
}

export function number(label, value, { min, max, step = 1, hint, onInput, suffix } = {}) {
  const id = nid();
  const i = h('input', { id, type: 'number', value, min, max, step, inputmode: 'decimal' });
  if (onInput) i.addEventListener('input', () => onInput(+i.value));
  const ctl = suffix ? h('div', { class: 'with-suffix' }, i, h('span', {}, suffix)) : i;
  ctl.id = ctl.id || id;
  return {
    el: field(label, ctl, hint),
    get: () => {
      let v = parseFloat(i.value);
      if (!Number.isFinite(v)) v = value;
      if (min != null) v = Math.max(min, v);
      if (max != null) v = Math.min(max, v);
      return v;
    },
    set: (v) => { i.value = v; },
    input: i,
  };
}

export function range(label, value, { min = 0, max = 100, step = 1, fmt = (v) => v, onInput } = {}) {
  const id = nid();
  const out = h('output', { for: id }, fmt(value));
  const i = h('input', { id, type: 'range', value, min, max, step });
  i.addEventListener('input', () => { out.textContent = fmt(+i.value); onInput && onInput(+i.value); });
  return { el: h('div', { class: 'field' }, h('label', { for: id, class: 'range-label' }, label, out), i), get: () => +i.value, set: (v) => { i.value = v; out.textContent = fmt(v); }, input: i };
}

export function checkbox(label, checked = false, onChange) {
  const id = nid();
  const i = h('input', { id, type: 'checkbox', checked });
  if (onChange) i.addEventListener('change', () => onChange(i.checked));
  return { el: h('label', { class: 'check', for: id }, i, h('span', {}, label)), get: () => i.checked, set: (v) => { i.checked = v; }, input: i };
}

export function color(label, value = '#000000', onInput) {
  const id = nid();
  const i = h('input', { id, type: 'color', value });
  if (onInput) i.addEventListener('input', () => onInput(i.value));
  return { el: field(label, i), get: () => i.value, set: (v) => { i.value = v; }, input: i };
}

/** Segmented control (radio group). options: [[value, label, description?]] */
export function segmented(label, options, value, onChange) {
  const name = nid();
  let cur = value;
  const wrap = h('div', { class: 'seg', role: 'radiogroup', 'aria-label': label });
  const btns = options.map(([v, l, d]) => {
    const b = h('button', { type: 'button', role: 'radio', 'aria-checked': String(v === cur), class: v === cur ? 'on' : '', name, title: d || null },
      h('span', {}, l), d ? h('small', {}, d) : null);
    b.addEventListener('click', () => {
      cur = v;
      btns.forEach((x, i) => { const on = options[i][0] === v; x.classList.toggle('on', on); x.setAttribute('aria-checked', String(on)); });
      onChange && onChange(v);
    });
    return b;
  });
  wrap.append(...btns);
  if (options.some((o) => o[2])) wrap.classList.add('tall');
  return { el: h('div', { class: 'field' }, label ? h('span', { class: 'lbl' }, label) : null, wrap), get: () => cur, set: (v) => { const i = options.findIndex((o) => o[0] === v); if (i >= 0) btns[i].click(); } };
}

export function note(textOrNode, kind = 'info') {
  return h('div', { class: 'note ' + kind }, textOrNode);
}

export function fileButton(label, accept, onFile, multiple = false) {
  const inp = h('input', { type: 'file', accept, hidden: true, multiple });
  const b = h('button', { type: 'button', class: 'btn ghost small' }, label);
  b.addEventListener('click', () => inp.click());
  inp.addEventListener('change', () => { if (inp.files.length) onFile(multiple ? [...inp.files] : inp.files[0]); inp.value = ''; });
  return h('span', {}, b, inp);
}
