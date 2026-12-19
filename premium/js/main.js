// СТРОЙ ГРАНТ (premium) — скрипты лендинга:
// бургер-меню, появление блоков, счётчики, квиз, активный пункт меню

document.documentElement.classList.add('js');

const header = document.querySelector('.header');
const burger = document.querySelector('.burger');
const nav = document.querySelector('.nav');
const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

// --- бургер-меню ---
const closeMenu = () => {
  header.classList.remove('nav-open');
  burger.setAttribute('aria-expanded', 'false');
  burger.setAttribute('aria-label', 'Открыть меню');
};

burger.addEventListener('click', () => {
  const open = header.classList.toggle('nav-open');
  burger.setAttribute('aria-expanded', String(open));
  burger.setAttribute('aria-label', open ? 'Закрыть меню' : 'Открыть меню');
});

nav.addEventListener('click', (e) => {
  if (e.target.closest('a')) closeMenu();
});

document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') closeMenu();
});

// касание мимо меню закрывает его
document.addEventListener('click', (e) => {
  if (header.classList.contains('nav-open') && !e.target.closest('.nav, .burger')) closeMenu();
});

// --- счётчики цифр (5+, 50+, 3) ---
function runCounter(el) {
  const target = Number(el.dataset.target);
  if (reduceMotion || !Number.isFinite(target)) {
    el.textContent = target;
    return;
  }
  const duration = 1400;
  const start = performance.now();
  const tick = (now) => {
    const p = Math.min((now - start) / duration, 1);
    const eased = 1 - Math.pow(1 - p, 3); // easeOutCubic
    el.textContent = Math.round(target * eased);
    if (p < 1) requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}

const counters = document.querySelectorAll('.counter');

if (reduceMotion || !('IntersectionObserver' in window)) {
  counters.forEach(runCounter);
} else {
  const counterObserver = new IntersectionObserver((entries, obs) => {
    entries.forEach((entry) => {
      if (!entry.isIntersecting) return;
      runCounter(entry.target);
      obs.unobserve(entry.target);
    });
  }, { threshold: 0.4 });
  counters.forEach((el) => counterObserver.observe(el));
}

// --- появление блоков при скролле ---
const revealEls = document.querySelectorAll('.reveal');

if (reduceMotion || !('IntersectionObserver' in window)) {
  revealEls.forEach((el) => el.classList.add('is-visible'));
} else {
  const revealObserver = new IntersectionObserver((entries, obs) => {
    entries.forEach((entry) => {
      if (!entry.isIntersecting) return;
      entry.target.classList.add('is-visible');
      obs.unobserve(entry.target);
    });
  }, { threshold: 0.12, rootMargin: '0px 0px -40px' });
  revealEls.forEach((el) => revealObserver.observe(el));
}

// --- квиз «Подбор дома» ---
const quiz = document.querySelector('.quiz');

if (quiz) {
  const steps = [...quiz.querySelectorAll('.quiz-step')];
  const result = quiz.querySelector('.quiz__result');
  const bar = quiz.querySelector('.quiz__progress-bar');
  const counter = quiz.querySelector('.quiz__count');
  const backBtn = quiz.querySelector('.quiz__back');
  const summary = quiz.querySelector('.quiz__summary');
  const copyBtn = quiz.querySelector('.quiz__copy');
  const restartBtn = quiz.querySelector('.quiz__restart');
  const answers = new Map();
  let current = 0;

  const summaryLines = () =>
    steps.map((step) => `${step.dataset.key}: ${answers.get(step.dataset.key) || '—'}`);

  const renderResult = () => {
    summary.innerHTML = '';
    summaryLines().forEach((line) => {
      const chip = document.createElement('span');
      chip.className = 'chip';
      chip.textContent = line;
      summary.append(chip);
    });
  };

  const show = (index) => {
    current = index;
    const done = index >= steps.length;
    steps.forEach((step, i) => step.classList.toggle('is-current', i === index));
    result.hidden = !done;
    backBtn.classList.toggle('is-hidden', index === 0 || done);
    counter.textContent = done ? 'Готово!' : `Вопрос ${index + 1} из ${steps.length}`;
    bar.style.width = `${(Math.min(index, steps.length) / steps.length) * 100}%`;
    if (done) {
      renderResult();
      result.focus(); // скринридер объявляет результат, фокус не теряется на скрытой кнопке
    }
  };

  quiz.addEventListener('click', (e) => {
    const option = e.target.closest('.quiz-option');
    if (!option) return;
    const step = option.closest('.quiz-step');
    answers.set(step.dataset.key, option.textContent.trim());
    show(current + 1);
  });

  backBtn.addEventListener('click', () => show(Math.max(0, current - 1)));

  restartBtn.addEventListener('click', () => {
    answers.clear();
    show(0);
  });

  if (copyBtn) {
    if (!navigator.clipboard || !navigator.clipboard.writeText) {
      copyBtn.hidden = true;
    } else {
      copyBtn.addEventListener('click', async () => {
        const text = `Здравствуйте! Заполнил(а) подбор дома на сайте «Строй Грант». ${summaryLines().join('; ')}.`;
        try {
          await navigator.clipboard.writeText(text);
          copyBtn.textContent = 'Скопировано ✓';
        } catch {
          copyBtn.textContent = 'Не удалось скопировать';
        }
        setTimeout(() => { copyBtn.textContent = 'Скопировать параметры'; }, 2000);
      });
    }
  }

  show(0);
}

// --- подсветка активного пункта меню ---
const navLinks = [...nav.querySelectorAll('a[href^="#"]')];
const sections = navLinks
  .map((link) => document.querySelector(link.hash))
  .filter(Boolean);

if ('IntersectionObserver' in window && sections.length) {
  const setActive = (id) => {
    navLinks.forEach((link) => link.classList.toggle('is-active', link.hash === `#${id}`));
  };
  const sectionObserver = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) setActive(entry.target.id);
    });
  }, { rootMargin: '-40% 0px -55%' });
  sections.forEach((section) => sectionObserver.observe(section));
}
