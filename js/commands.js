// Every command the terminal knows. Each run() returns DOM to print (typed out by terminal.js),
// or drives the terminal itself through `io` for multi-step output.
// Content here mirrors the readme sections of index.html; keep the two in sync.

import { h } from './env.js';

const EMAIL = 'wnick6405@gmail.com';
const GH = 'https://github.com/Vidhu3110';

const ext = (href, text) => h('a', { href, target: '_blank', rel: 'noopener' }, text, h('span', { class: 'sr-only' }, ' (opens in a new tab)'));
const dim = (text) => h('span', { class: 'dim' }, text);
const hot = (text) => h('span', { class: 'hot' }, text);
const kv = (rows) => h('dl', { class: 't-kv t-dl' }, rows.map(([k, v]) => [h('dt', null, k), h('dd', null, v)]));
const block = (...children) => h('div', null, ...children);

export function createCommands(io) {
  const cmdButton = (cmd, label = cmd) =>
    h('button', { type: 'button', class: 't-cmd', 'data-cmd': cmd, onclick: () => io.run(cmd) }, label);

  const commands = {
    help: {
      desc: 'list every command',
      run() {
        const visible = Object.entries(commands).filter(([, c]) => c.desc && !c.hidden);
        return block(
          'Click a command or type it.\n\n',
          kv(visible.map(([name, c]) => [cmdButton(name), c.desc])),
          dim('\nTab completes, up and down recall history, Ctrl+L clears.\nA couple of commands are not on this list.'),
        );
      },
    },

    whoami: {
      desc: "who's behind this terminal",
      run() {
        return block(
          hot('Vidhu Sinha'), '\n',
          'Lead AI Engineer @ Altiusoft\n\n',
          'Built Clarion, Eklavya and Talent AI from scratch (try ', cmdButton('altiusoft'), ').\n',
          'Day to day: LLM agents, document AI with OCR and RAG, LLM observability.\n',
          'On the side: Casii, on-device Hinglish speech AI for iPhone.\n',
          'Currently learning Rust.\n\n',
          dim('habits: automate anything I do twice, keep personal data on-device,\n        pair-program with Claude Code'),
        );
      },
    },

    altiusoft: {
      desc: 'the day job: Lead AI Engineer',
      run() {
        return block(
          hot('Lead AI Engineer @ Altiusoft'), '\n',
          dim('three products, built from scratch:'), '\n\n',
          kv([
            [hot('clarion'), 'meeting intelligence: transcripts into summaries, insights and action items'],
            [hot('eklavya'), 'AI product, designed and built from the ground up'],
            [hot('talent-ai'), 'AI product, designed and built from the ground up'],
          ]),
          '\nstack: Python, FastAPI, Azure, Langfuse, Loki. See also ', cmdButton('work'), '.',
        );
      },
    },

    projects: {
      desc: "things I've built",
      run() {
        return block(
          kv([
            [cmdButton('casii'), 'iPhone app: all-day Hinglish transcription, entirely on-device'],
            [cmdButton('greenroom'), 'local-first interview-prep workspace with an AI coach'],
            [cmdButton('neetcode'), 'NeetCode solutions in C++, synced automatically'],
          ]),
        );
      },
    },

    casii: {
      desc: 'the all-day recorder, in detail',
      run() {
        return block(
          hot('Casii'), dim('  (the app is called All-Day Recorder)'), '\n',
          'An iPhone app that listens all day and transcribes Hindi-English\n(Hinglish) speech entirely on-device.\n',
          kv([
            ['transcribe', 'fine-tuned Whisper models via WhisperKit; Apple SpeechTranscriber as fallback'],
            ['speakers', 'pyannote speaker models on Core ML label who spoke'],
            ['promises', ['"kal tak bhej dunga" ', dim("(I'll send it by tomorrow)"), ' becomes a suggested reminder, via on-device FoundationModels']],
            ['summaries', 'written daily, on-device'],
            ['privacy', 'each finished day is sealed: a per-day key wrapped to a Secure Enclave key behind Face ID and to a one-time recovery key'],
            ['storage', 'raw SQLite; a crash-resumable pipeline running as an actor'],
            ['stack', 'Swift, SwiftUI, WhisperKit, Core ML, FoundationModels, SQLite, Secure Enclave'],
            ['source', ext(`${GH}/Casii`, 'github.com/Vidhu3110/Casii')],
          ]),
        );
      },
    },

    greenroom: {
      desc: 'my interview-prep workspace',
      aliases: ['basecamp'],
      run() {
        return block(
          hot('Green Room'), dim('  (codename Basecamp)'), '\n',
          'A local-first interview-prep workspace.\n',
          kv([
            ['practice', 'LeetCode tracker with a daily gate, coding patterns, flashcards'],
            ['design', 'system-design notes'],
            ['tools', 'code runner, job tracker, résumé scoring with TF-IDF'],
            ['coach', 'an AI coach that answers from my own notes with RAG, on Ollama locally or any OpenAI-compatible model'],
            ['stack', 'React, Vite, Tailwind, FastAPI, SQLite'],
            ['source', ext(`${GH}/basecamp`, 'github.com/Vidhu3110/basecamp')],
          ]),
        );
      },
    },

    work: {
      desc: 'what I work on',
      run() {
        return block(
          kv([
            [hot('altiusoft'), 'Lead AI Engineer: built Clarion, Eklavya and Talent AI from scratch'],
            [hot('agents'), 'LLM agents that turn messy forms and documents into structured data'],
            [hot('documents'), 'OCR pipelines on Azure Document Intelligence, with RAG on top'],
            [hot('observability'), 'tracing with Langfuse; platform health checks on Loki logs'],
            [hot('learning'), 'Rust'],
          ]),
        );
      },
    },

    skills: {
      desc: 'languages and tools',
      aliases: ['toolbox', 'stack'],
      run() {
        const groups = [
          ['languages/', 'Python  Swift  C++  JavaScript  Rust (learning)'],
          ['backend/', 'FastAPI  SQLite'],
          ['frontend/', 'React  Tailwind  Vite'],
          ['apple/', 'SwiftUI  Core ML'],
          ['cloud/', 'Azure'],
          ['workflow/', 'Git  GitHub Actions'],
        ];
        return block(
          hot('toolbox/'), '\n',
          groups.map(([dir, tools], i) => [dim(i === groups.length - 1 ? '└── ' : '├── '), dir.padEnd(12), tools, '\n']),
        );
      },
    },

    neetcode: {
      desc: 'DSA practice, synced live',
      aliases: ['dsa', 'leetcode'],
      run() {
        return block(
          'I solve NeetCode problems in C++.\n',
          'Every solution syncs automatically to ', ext(`${GH}/DSA`, 'github.com/Vidhu3110/DSA'), '\n',
          dim('Open it for the live count; it changes faster than this page does.'),
        );
      },
    },

    contact: {
      desc: 'how to reach me',
      run() {
        return block(
          kv([
            ['email', h('a', { href: `mailto:${EMAIL}` }, EMAIL)],
            ['github', ext(GH, 'github.com/Vidhu3110')],
          ]),
          dim('Email is the quickest way to reach me.'),
        );
      },
    },

    theme: {
      desc: 'switch phosphor: green, amber or ice',
      complete: ['green', 'amber', 'ice'],
      run(args) {
        const name = (args[0] || '').toLowerCase();
        if (!name) {
          return block(
            `current theme: ${io.themeName()}\n`,
            'usage: theme ', io.themes.map((t, i) => [i ? ' | ' : '', cmdButton(`theme ${t}`, t)]),
          );
        }
        if (!io.setTheme(name)) {
          return block(h('span', { class: 'err' }, `theme: unknown theme "${name}".`), ' Try green, amber or ice.');
        }
        return block(`phosphor set to ${name}.`);
      },
    },

    clear: {
      desc: 'clear the screen',
      run() {
        io.clear();
        return null;
      },
    },

    // ---- not listed in help ------------------------------------------------
    ls: {
      hidden: true,
      run() {
        return block(
          [['about.txt', 'whoami'], ['altiusoft/', 'altiusoft'], ['casii/', 'casii'], ['greenroom/', 'greenroom'], ['dsa/', 'neetcode'], ['contact.txt', 'contact']]
            .map(([file, cmd], i) => [i ? '  ' : '', cmdButton(cmd, file)]),
        );
      },
    },
    cat: {
      hidden: true,
      complete: ['about.txt', 'contact.txt'],
      run(args) {
        const file = args[0] || '';
        if (file === 'about.txt') return commands.whoami.run([]);
        if (file === 'contact.txt') return commands.contact.run([]);
        if (['altiusoft', 'altiusoft/', 'casii', 'casii/', 'greenroom', 'greenroom/', 'dsa', 'dsa/'].includes(file)) return block(`cat: ${file}: Is a directory. Try `, cmdButton(file.replace('/', '').replace('dsa', 'neetcode')), '.');
        return block(`cat: ${file || 'missing file operand'}${file ? ': No such file' : ''}. Try `, cmdButton('ls'), '.');
      },
    },
    pwd: { hidden: true, run: () => block('/home/vidhu') },
    echo: { hidden: true, run: (args) => block(args.join(' ')) },
    date: { hidden: true, run: () => block(new Date().toString()) },
    history: {
      hidden: true,
      run() {
        const list = io.history();
        if (!list.length) return block(dim('no history yet'));
        return block(list.map((c, i) => `${String(i + 1).padStart(4)}  ${c}\n`));
      },
    },
    exit: {
      hidden: true,
      aliases: ['logout', 'quit'],
      run() {
        setTimeout(() => io.goReadme(), 500);
        return block('logout\n', dim('Switching to the plain version...'));
      },
    },
    namaste: {
      hidden: true,
      aliases: ['hello', 'hi'],
      run: () => block('नमस्ते. Hinglish chalega here.\nType ', cmdButton('help'), ' to look around.'),
    },
    sudo: {
      hidden: true,
      complete: ['hire-me'],
      async run(args) {
        if (args[0] !== 'hire-me') {
          return block(h('span', { class: 'err' }, 'guest is not in the sudoers file.'), ' This incident will be reported.');
        }
        await io.print(block(dim('[sudo] password for guest: '), '********'));
        await io.sleep(420);
        io.glitch(0.5, 0.15);
        await io.print(block(hot('Access granted.')));
        await io.sleep(260);
        return block(
          'Next step: write to me at ', h('a', { href: `mailto:${EMAIL}?subject=${encodeURIComponent('Hello from your portfolio')}` }, EMAIL), '.',
        );
      },
    },
    rm: {
      hidden: true,
      async run(args) {
        const forceful = args.some((a) => /^-[a-z]*r[a-z]*f|^-[a-z]*f[a-z]*r/i.test(a));
        if (!forceful) return block(`rm: cannot remove '${args.join(' ') || ''}': Read-only file system`);
        io.glitch(1, 1.3);
        io.melt();
        for (const path of ['/home/vidhu/casii', '/home/vidhu/greenroom', '/usr/share/devanagari']) {
          await io.print(block(dim('removing '), path, dim(' ...')));
          await io.sleep(180);
        }
        await io.print(block(h('span', { class: 'warn' }, '[ PANIC ] attempted to delete the portfolio')));
        await io.sleep(650);
        return block('Just kidding. This is a static site: there is nothing here to delete.');
      },
    },
  };

  return commands;
}

/** Resolve a typed name or alias to its command key. */
export function resolveCommand(commands, name) {
  if (commands[name]) return name;
  return Object.keys(commands).find((key) => commands[key].aliases?.includes(name)) || null;
}
