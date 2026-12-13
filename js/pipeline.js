// The Casii pipeline diagram. When it scrolls into view, a sample utterance travels through
// the six stages and changes shape at each one. Every stage is also a button, so visitors can
// step through at their own pace; once they do, autoplay stops and the detail panel becomes
// a polite live region.

const STAGES = [
  {
    packet: '▁▂▅▇▆▃▁▂▅▇▇▅▃▂▁',
    text: 'The iPhone listens all day.',
  },
  {
    packet: '░░░░ ▅▇▆▃▅▇▅▃ ░░░░',
    text: 'Voice activity detection keeps the stretches where someone is actually speaking.',
  },
  {
    packet: '"kal tak bhej dunga"',
    text: "Fine-tuned Whisper models transcribe the Hinglish on-device through WhisperKit, with Apple's SpeechTranscriber as a fallback.",
  },
  {
    packet: 'spk_1: "kal tak bhej dunga"',
    text: 'pyannote speaker models running on Core ML label who spoke.',
  },
  {
    packet: 'reminder suggested: send it by tomorrow',
    text: "Apple's on-device FoundationModels turn promises made out loud into suggested reminders, and write a summary of the day.",
  },
  {
    packet: 'day sealed: per-day key, wrapped twice',
    text: 'Each finished day is sealed with envelope encryption: a per-day key, wrapped to a Secure Enclave key behind Face ID and to a one-time recovery key.',
  },
];

export function initPipeline({ reduced }) {
  const root = document.querySelector('.pipeline');
  if (!root) return;
  const stages = [...root.querySelectorAll('.stage')];
  const buttons = stages.map((s) => s.querySelector('button'));
  const packet = root.querySelector('.pipeline__packet');
  const text = root.querySelector('.pipeline__text');
  let timer = 0;
  let played = false;

  function select(i, { lightUpTo = i } = {}) {
    stages.forEach((s, k) => s.classList.toggle('is-lit', k <= lightUpTo));
    buttons.forEach((b, k) => b.setAttribute('aria-pressed', String(k === i)));
    root.style.setProperty('--p', String(lightUpTo / (STAGES.length - 1)));
    packet.textContent = STAGES[i].packet;
    text.textContent = STAGES[i].text;
  }

  buttons.forEach((button, i) => {
    button.addEventListener('click', () => {
      clearTimeout(timer);
      played = true;
      text.setAttribute('aria-live', 'polite');
      select(i, { lightUpTo: Math.max(i, currentLit()) });
    });
  });

  function currentLit() {
    return stages.reduce((max, s, k) => (s.classList.contains('is-lit') ? k : max), 0);
  }

  if (reduced || !('IntersectionObserver' in window)) {
    select(0, { lightUpTo: STAGES.length - 1 });
    return;
  }

  select(0, { lightUpTo: -1 });
  root.style.setProperty('--p', '0');

  function play(i) {
    select(i);
    if (i < STAGES.length - 1) timer = setTimeout(() => play(i + 1), 1500);
  }

  const io = new IntersectionObserver(([entry]) => {
    if (!entry.isIntersecting || played) return;
    played = true;
    io.disconnect();
    timer = setTimeout(() => play(0), 450);
  }, { threshold: 0.45 });
  io.observe(root);
}
