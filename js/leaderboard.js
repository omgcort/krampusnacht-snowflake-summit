/* Krampusnacht public arcade leaderboard. Uses Supabase REST + the table's RLS policies. */
(() => {
  'use strict';
  const config = window.KRAMPUS_SUPABASE_CONFIG || {};
  const validConfig = /^https:\/\/[a-z0-9-]+\.supabase\.co$/i.test(config.url || '') &&
    typeof config.publishableKey === 'string' &&
    config.publishableKey.length > 20 &&
    !config.publishableKey.includes('PASTE_');
  const table = encodeURIComponent(config.table || 'leaderboard');
  const endpoint = validConfig ? `${config.url}/rest/v1/${table}` : '';
  const headers = validConfig ? {
    apikey: config.publishableKey,
    Authorization: `Bearer ${config.publishableKey}`,
    'Content-Type': 'application/json'
  } : {};
  let currentRun = null;
  let submitted = false;
  let panel;

  function el(tag, attrs = {}, content = '') {
    const node = document.createElement(tag);
    Object.entries(attrs).forEach(([key, value]) => {
      if (key === 'className') node.className = value;
      else if (key === 'text') node.textContent = value;
      else node.setAttribute(key, value);
    });
    if (content) node.textContent = content;
    return node;
  }
  function status(message, error = false) {
    const node = panel?.querySelector('[data-status]');
    if (node) { node.textContent = message; node.dataset.error = error ? 'true' : 'false'; }
  }
  function renderRows(rows) {
    const list = panel.querySelector('[data-rows]');
    list.replaceChildren();
    if (!rows.length) {
      list.append(el('li', { className: 'klb-empty', text: 'No scores yet. Be the first on the board.' }));
      return;
    }
    rows.forEach((row, index) => {
      const item = el('li', { className: 'klb-row' });
      item.append(
        el('span', { className: 'klb-rank', text: String(index + 1).padStart(2, '0') }),
        el('strong', { className: 'klb-initials', text: String(row.initials || '???') }),
        el('span', { className: 'klb-character', text: String(row.character || '') }),
        el('b', { className: 'klb-score', text: Number(row.score || 0).toLocaleString('en-US') })
      );
      list.append(item);
    });
  }
  async function loadScores() {
    if (!validConfig) {
      status('Add your Supabase publishable key in js/supabase-config.js to activate online scores.', true);
      return;
    }
    status('Loading global scores…');
    try {
      const response = await fetch(`${endpoint}?select=initials,score,character&order=score.desc&limit=10`, {
        headers: { apikey: config.publishableKey, Authorization: `Bearer ${config.publishableKey}` }
      });
      if (!response.ok) throw new Error(`Leaderboard read failed (${response.status}).`);
      renderRows(await response.json());
      status('GLOBAL TOP 10 · SHARED ONLINE');
    } catch (error) {
      status(`${error.message} Check the table name and SELECT policy.`, true);
    }
  }
  async function submitScore(event) {
    event.preventDefault();
    if (!validConfig) { status('Add the Supabase publishable key in js/supabase-config.js first.', true); return; }
    if (!currentRun || submitted) return;
    const input = panel.querySelector('[name="initials"]');
    const initials = input.value.trim();
    if (!/^[A-Za-z][A-Za-z .'-]{1,23}$/.test(initials)) { status('Enter a name or nickname (2–24 characters).', true); input.focus(); return; }
    const button = panel.querySelector('[type="submit"]');
    button.disabled = true;
    status('Submitting your score…');
    try {
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: { ...headers, 'Content-Type': 'application/json', Prefer: 'return=minimal' },
        body: JSON.stringify({ initials, score: currentRun.score, character: currentRun.character })
      });
      if (!response.ok) {
        const detail = await response.text();
        throw new Error(`Score submission failed (${response.status}). ${detail.slice(0, 180)}`);
      }
      submitted = true;
      input.disabled = true;
      button.textContent = 'SCORE SUBMITTED';
      status('Your score is on the global leaderboard.');
      await loadScores();
      status('Your score was submitted · GLOBAL TOP 10');
    } catch (error) {
      button.disabled = false;
      status(error.message, true);
    }
  }
  function build() {
    const host = document.getElementById('frame');
    if (!host) return;
    panel = el('section', { id: 'krampusLeaderboard', className: 'klb-panel', 'aria-label': 'Global leaderboard' });
    const heading = el('div', { className: 'klb-heading' });
    heading.append(el('div', { className: 'klb-kicker', text: 'SNOWFLAKE SUMMIT ARCADE' }), el('h2', { text: 'GLOBAL LEADERBOARD' }));
    const close = el('button', { type: 'button', className: 'klb-close', 'aria-label': 'Close leaderboard', text: '×' });
    close.addEventListener('click', () => panel.classList.remove('is-visible'));
    heading.append(close);
    const score = el('p', { className: 'klb-run-score' });
    const form = el('form', { className: 'klb-form' });
    const label = el('label', { for: 'klbInitials', text: 'ENTER YOUR NAME OR NICKNAME' });
    const input = el('input', { id: 'klbInitials', name: 'initials', maxlength: '24', minlength: '2', pattern: '[A-Za-z][A-Za-z .\'-]{1,23}', autocomplete: 'nickname', placeholder: 'Your name', required: 'required' });
    input.addEventListener('input', () => { input.value = input.value.replace(/[^a-z .'-]/gi, '').slice(0, 24); });
    const submit = el('button', { type: 'submit', className: 'klb-submit', text: 'SUBMIT SCORE' });
    form.append(label, input, submit);
    form.addEventListener('submit', submitScore);
    const statusLine = el('p', { className: 'klb-status', 'data-status': '', 'aria-live': 'polite' });
    const list = el('ol', { className: 'klb-list', 'data-rows': '' });
    panel.append(heading, score, form, statusLine, list);
    host.append(panel);
  }
  function show(run) {
    if (!panel) build();
    if (!panel) return;
    currentRun = { score: Math.max(0, Math.floor(Number(run.score) || 0)), character: String(run.character || 'CORT').toUpperCase() };
    submitted = false;
    panel.querySelector('.klb-run-score').textContent = `FINAL SCORE  ${currentRun.score.toLocaleString('en-US')}  ·  ${currentRun.character}`;
    const input = panel.querySelector('[name="initials"]');
    const button = panel.querySelector('[type="submit"]');
    input.disabled = false; input.value = ''; button.disabled = false; button.textContent = 'SUBMIT SCORE';
    panel.classList.add('is-visible');
    loadScores();
    input.focus({ preventScroll: true });
  }
  window.KrampusLeaderboard = Object.freeze({ show, refresh: loadScores });
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', build, { once: true });
  else build();
})();
