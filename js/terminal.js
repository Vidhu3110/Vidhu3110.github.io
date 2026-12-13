// The hero terminal: a real <input> under a mirrored block caret, typed-out output,
// tab completion, history, clickable commands, and a separate polite live region so screen
// readers hear each result once instead of character by character.

import { addTick, removeTick } from './ticker.js';
import { h, isReduced } from './env.js';
import { createCommands, resolveCommand } from './commands.js';
import { setTheme, currentTheme, THEME_NAMES } from './theme.js';

const smallScreen = matchMedia('(max-width: 640px)');

export function initTerminal(root, { hero, heroFx }) {
  const log = root.querySelector('.term__log');
  const form = root.querySelector('.term__line');
  const input = root.querySelector('.term__input');
  const mirror = root.querySelector('.term__mirror');
  const live = document.getElementById('term-live');

  const history = [];
  let historyIndex = 0;
  let draft = '';
  let chain = Promise.resolve();
  let typeToken = 0;

  // ---- typed output -------------------------------------------------------
  const queue = [];
  let current = null;

  function print(node) {
    return new Promise((resolve) => {
      queue.push({ node, resolve });
      pump();
    });
  }

  function pump() {
    if (current || !queue.length) return;
    const item = queue.shift();
    const el = h('div', { class: 'term__block' }, item.node);
    log.append(el);
    announce(el.textContent);
    if (isReduced()) {
      item.resolve();
      pump();
      return;
    }
    const nodes = [];
    let total = 0;
    const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    while (walker.nextNode()) {
      const n = walker.currentNode;
      if (n.parentElement?.closest('.sr-only')) continue;
      nodes.push({ n, full: n.data });
      total += n.data.length;
      n.data = '';
    }
    current = { nodes, idx: 0, pos: 0, acc: 0, rate: Math.max(700, total / 0.8), resolve: item.resolve };
    addTick(typeTick);
  }

  function typeTick(dt) {
    const c = current;
    if (!c) return false;
    c.acc += c.rate * dt;
    let budget = Math.floor(c.acc);
    c.acc -= budget;
    while (budget > 0 && c.idx < c.nodes.length) {
      const item = c.nodes[c.idx];
      const take = Math.min(budget, item.full.length - c.pos);
      c.pos += take;
      budget -= take;
      item.n.data = item.full.slice(0, c.pos);
      if (c.pos >= item.full.length) {
        c.idx++;
        c.pos = 0;
      }
    }
    if (c.idx >= c.nodes.length) {
      finishCurrent();
      return false;
    }
    return true;
  }

  function finishCurrent() {
    const c = current;
    if (!c) return;
    for (const { n, full } of c.nodes) n.data = full;
    current = null;
    removeTick(typeTick);
    c.resolve();
    pump();
  }

  /** Finish all pending output immediately. */
  function flush() {
    let guard = 0;
    while (current && guard++ < 50) finishCurrent();
  }

  let announceTimer = 0;
  function announce(text) {
    clearTimeout(announceTimer);
    live.textContent = '';
    announceTimer = setTimeout(() => {
      live.textContent = text.replace(/\s+/g, ' ').trim();
    }, 60);
  }

  function echo(line, suffix = '') {
    log.append(h('p', { class: 'term__echo' }, h('span', { class: 'p' }, 'vidhu@crt:~$ '), line, suffix));
  }

  function clear() {
    queue.length = 0;
    if (current) {
      removeTick(typeTick);
      const c = current;
      current = null;
      c.resolve();
    }
    log.replaceChildren();
  }

  // ---- prompt mirror (block caret) -------------------------------------------
  function renderMirror() {
    const value = input.value;
    const focused = document.activeElement === input;
    const pos = focused && input.selectionStart != null ? input.selectionStart : value.length;
    mirror.replaceChildren(
      value.slice(0, pos),
      h('span', { class: 'term__caret' }, value.slice(pos, pos + 1) || ' '),
      value.slice(pos + 1),
    );
  }

  function setInput(value) {
    input.value = value;
    if (document.activeElement === input) input.setSelectionRange(value.length, value.length);
    renderMirror();
  }

  /** Animate a command into the prompt, as if typed. Resolves false if superseded. */
  function typeCommand(cmd) {
    const token = ++typeToken;
    if (isReduced() || smallScreen.matches) {
      setInput('');
      return Promise.resolve(true);
    }
    return new Promise((resolve) => {
      let t = 0;
      let shown = -1;
      setInput('');
      addTick(function typing(dt) {
        if (token !== typeToken) {
          resolve(false);
          return false;
        }
        t += dt;
        const n = Math.min(cmd.length, Math.floor(t / 0.042));
        if (n !== shown) {
          shown = n;
          setInput(cmd.slice(0, n));
        }
        if (n >= cmd.length) {
          setTimeout(() => resolve(token === typeToken), 120);
          return false;
        }
        return true;
      });
    });
  }

  // ---- running commands -----------------------------------------------------
  const io = {
    print,
    clear,
    sleep: (ms) => new Promise((r) => setTimeout(r, isReduced() ? 0 : ms)),
    run: (cmd) => runFromUi(cmd),
    history: () => history.slice(),
    themes: THEME_NAMES,
    themeName: currentTheme,
    setTheme,
    glitch: (amount, hold) => hero?.glitch(amount, hold),
    melt: () => heroFx?.melt(),
    goReadme() {
      const readme = document.getElementById('readme');
      readme.scrollIntoView({ behavior: isReduced() ? 'auto' : 'smooth' });
      readme.focus({ preventScroll: true });
    },
  };
  const commands = createCommands(io);

  async function execute(line) {
    flush();
    echo(line);
    if (!line) return;
    history.push(line);
    if (history.length > 50) history.shift();
    historyIndex = history.length;
    const [name, ...args] = line.split(/\s+/);
    const key = resolveCommand(commands, name.toLowerCase());
    if (!key) {
      await print(h('div', null, h('span', { class: 'err' }, `${name}: command not found.`), ' Type ', h('button', { type: 'button', class: 't-cmd', onclick: () => runFromUi('help') }, 'help'), ' for the list.'));
      return;
    }
    try {
      const result = await commands[key].run(args);
      if (result) await print(result);
    } catch (err) {
      console.error(err);
      await print(h('div', null, h('span', { class: 'err' }, `${name}: something broke. Try another command.`)));
    }
  }

  function run(raw) {
    const line = raw.trim().replace(/\s+/g, ' ');
    chain = chain.then(() => execute(line));
    return chain;
  }

  async function runFromUi(cmd) {
    const ok = await typeCommand(cmd);
    if (!ok) return;
    setInput('');
    run(cmd);
  }

  // ---- input handling ---------------------------------------------------------
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    typeToken++; // cancel any demo typing
    const value = input.value;
    setInput('');
    run(value);
  });

  function complete() {
    const value = input.value;
    const parts = value.replace(/^\s+/, '').split(' ');
    let candidates;
    let prefix;
    if (parts.length === 1) {
      prefix = parts[0].toLowerCase();
      candidates = Object.keys(commands).filter((k) => k.startsWith(prefix));
    } else {
      const key = resolveCommand(commands, parts[0].toLowerCase());
      prefix = parts[parts.length - 1].toLowerCase();
      candidates = (key && commands[key].complete ? commands[key].complete : []).filter((c) => c.startsWith(prefix));
    }
    if (!candidates.length) return false;
    const head = parts.slice(0, -1).join(' ');
    const join = (word) => (head ? `${head} ${word}` : word);
    if (candidates.length === 1) {
      setInput(`${join(candidates[0])} `);
      return true;
    }
    // extend to the longest common prefix, otherwise list the options
    let common = candidates[0];
    for (const c of candidates) while (!c.startsWith(common)) common = common.slice(0, -1);
    if (common.length > prefix.length) {
      setInput(join(common));
    } else {
      flush();
      echo(value);
      print(h('div', null, candidates.join('  ')));
    }
    return true;
  }

  input.addEventListener('keydown', (e) => {
    typeToken++; // a real keypress cancels any demo typing
    if (current && e.key.length === 1) flush();
    if (e.key === 'Tab' && !e.shiftKey && input.value.trim()) {
      if (complete()) e.preventDefault();
    } else if (e.key === 'ArrowUp') {
      if (!history.length) return;
      e.preventDefault();
      if (historyIndex === history.length) draft = input.value;
      historyIndex = Math.max(0, historyIndex - 1);
      setInput(history[historyIndex]);
    } else if (e.key === 'ArrowDown') {
      if (historyIndex >= history.length) return;
      e.preventDefault();
      historyIndex = Math.min(history.length, historyIndex + 1);
      setInput(historyIndex === history.length ? draft : history[historyIndex]);
    } else if (e.key === 'Escape') {
      if (current) flush();
      else setInput('');
    } else if (e.ctrlKey && (e.key === 'l' || e.key === 'L')) {
      e.preventDefault();
      clear();
    } else if (e.ctrlKey && (e.key === 'c' || e.key === 'C') && input.selectionStart === input.selectionEnd) {
      e.preventDefault();
      flush();
      echo(input.value, '^C');
      setInput('');
    }
  });
  input.addEventListener('input', renderMirror);
  input.addEventListener('focus', renderMirror);
  input.addEventListener('blur', renderMirror);
  document.addEventListener('selectionchange', () => {
    if (document.activeElement === input) renderMirror();
  });

  // clicking empty terminal space focuses the prompt (but never steals a text selection)
  root.addEventListener('click', (e) => {
    if (smallScreen.matches) return;
    if (e.target.closest('a, button, input, .term__chips')) return;
    if (String(window.getSelection?.() || '')) return;
    input.focus({ preventScroll: true });
  });

  root.querySelectorAll('.chip').forEach((chip) => {
    chip.addEventListener('click', () => runFromUi(chip.dataset.cmd));
  });

  renderMirror();

  /** Print the welcome text, then demo a command so visitors see how it works. */
  async function start({ animate }) {
    const hint = smallScreen.matches ? 'Tap a command below.' : ['Type ', h('button', { type: 'button', class: 't-cmd', onclick: () => runFromUi('help') }, 'help'), ' or pick a command below.'];
    await print(h('div', null, 'Welcome to ', h('span', { class: 'hot' }, 'vidhu@crt'), '. ', hint));
    if (animate && !isReduced()) {
      await new Promise((r) => setTimeout(r, 450));
      runFromUi('whoami');
    } else {
      run('whoami');
    }
  }

  return { start, run };
}
