(() => {
  const isValidPhone = (value) => {
    const trimmed = value.trim();
    const digits = trimmed.replace(/\D/g, '');
    return /^\+?[\d ()-]+$/.test(trimmed) && digits.length >= 10 && digits.length <= 15;
  };

  const bindLeadForm = ({ form, onSuccess, readExtras = () => ({}), pendingControls = [] }) => {
    const status = form.querySelector('.lead-status');
    const submit = form.querySelector('[type="submit"]');
    const submitLabel = submit.textContent;
    const name = form.elements.namedItem('name');
    const phone = form.elements.namedItem('phone');

    name.addEventListener('input', () => name.setCustomValidity(''));
    phone.addEventListener('input', () => phone.setCustomValidity(''));

    const reset = () => {
      form.reset();
      name.setCustomValidity('');
      phone.setCustomValidity('');
      status.textContent = '';
      form.hidden = false;
    };

    form.addEventListener('submit', async (event) => {
      event.preventDefault();
      if (submit.disabled || form.hidden) return;

      name.setCustomValidity(name.value.trim() ? '' : 'Введите имя.');
      phone.setCustomValidity(isValidPhone(phone.value) ? '' : 'Введите номер телефона, от 10 до 15 цифр.');
      if (!form.reportValidity()) return;

      if (location.protocol === 'file:') {
        status.textContent = 'Отправка доступна при открытии страницы через сервер.';
        return;
      }

      status.textContent = '';
      submit.textContent = 'Отправляем…';
      const controls = [submit, ...pendingControls];
      controls.forEach((control) => { control.disabled = true; });
      try {
        const response = await fetch(form.action, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ name: name.value.trim(), phone: phone.value.trim(), ...readExtras() }),
        });
        if (response.status === 503) {
          status.textContent = 'Отправка пока не подключена.';
          return;
        }
        if (!response.ok || (await response.json()).ok !== true) throw new Error('Lead not confirmed');
        reset();
        form.hidden = true;
        onSuccess();
      } catch {
        status.textContent = 'Не удалось отправить заявку. Попробуйте ещё раз.';
      } finally {
        controls.forEach((control) => { control.disabled = false; });
        submit.textContent = submitLabel;
      }
    });
    return reset;
  };

  const quiz = document.querySelector('#quiz');
  if (quiz) {
    const steps = [...quiz.querySelectorAll('.quiz-step')];
    const progressBar = quiz.querySelector('.quiz__progress-bar');
    const progressText = quiz.querySelector('.quiz__progress-text');
    const controlsRow = quiz.querySelector('.quiz-controls');
    const back = quiz.querySelector('.quiz__back');
    const next = quiz.querySelector('.quiz__next');
    const result = quiz.querySelector('.quiz__result');
    const form = quiz.querySelector('.quiz__form');
    const success = quiz.querySelector('.quiz__success');
    const restart = quiz.querySelector('.quiz__restart');
    const channelInputs = [...quiz.querySelectorAll('input[name="quiz-channel"]')];
    const contactInput = form.elements.namedItem('phone');
    const totalStages = steps.length + 1;
    const answers = new Map();
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let current = 0;
    let advanceTimer = null;

    const clearTimer = () => {
      if (advanceTimer) {
        clearTimeout(advanceTimer);
        advanceTimer = null;
      }
    };

    const getChannel = () => channelInputs.find((input) => input.checked)?.value ?? 'WhatsApp';

    const syncChannelPlaceholder = () => {
      if (!contactInput) return;
      const ch = getChannel();
      contactInput.placeholder = `Ваш номер ${ch}`;
      contactInput.setAttribute('aria-label', `Ваш номер ${ch}`);
    };

    channelInputs.forEach((input) => {
      input.addEventListener('change', syncChannelPlaceholder);
    });
    syncChannelPlaceholder();

    const updateProgress = (stageIndex) => {
      const percent = Math.min(100, Math.round(((stageIndex + 1) / totalStages) * 100));
      if (progressBar) progressBar.style.width = `${percent}%`;
      if (progressText) progressText.textContent = `Расчёт пройден на ${percent}%`;
    };

    const updateNextState = () => {
      if (!next) return;
      const step = steps[current];
      next.disabled = !(step && answers.has(step.dataset.key));
    };

    const focusCurrent = () => {
      const target = steps[current]?.querySelector('.quiz-step__q') ?? (success.hidden ? result.querySelector('h3') : success);
      target?.focus({ preventScroll: true });
    };

    // На телефоне после выбора ответа начало нового вопроса могло остаться под липкой шапкой
    const keepInView = () => {
      const box = quiz.querySelector('.quiz-box');
      const header = document.querySelector('.header');
      if (!box || !header) return;
      const headerBottom = Math.max(0, header.getBoundingClientRect().bottom);
      if (box.getBoundingClientRect().top < headerBottom) box.scrollIntoView({ block: 'start' });
    };

    const show = (index, moveFocus = true) => {
      clearTimer();
      current = index;
      const done = index === steps.length;
      steps.forEach((step, i) => {
        const active = i === index;
        step.hidden = !active;
        step.classList.toggle('is-current', active);
      });
      result.hidden = !done;
      if (controlsRow) controlsRow.hidden = done || !success.hidden;
      if (back) back.classList.toggle('is-hidden', index === 0 || done || !success.hidden);
      updateNextState();
      updateProgress(index);
      if (moveFocus) {
        focusCurrent();
        keepInView();
      }
    };

    const goNext = () => {
      if (current >= steps.length) return;
      const step = steps[current];
      if (!answers.has(step.dataset.key)) return;
      show(current + 1);
    };

    steps.forEach((step, index) => {
      step.addEventListener('click', (event) => {
        const option = event.target.closest('.quiz-option');
        if (!option || index !== current) return;
        const value = option.dataset.answer ?? option.textContent.trim();
        answers.set(step.dataset.key, value);
        step.querySelectorAll('.quiz-option').forEach((btn) => {
          const active = btn === option;
          btn.classList.toggle('is-selected', active);
          btn.setAttribute('aria-pressed', active ? 'true' : 'false');
        });
        updateNextState();
        clearTimer();
        advanceTimer = setTimeout(() => {
          advanceTimer = null;
          goNext();
        }, reducedMotion ? 0 : 220);
      });
    });

    back?.addEventListener('click', () => {
      if (current > 0) show(current - 1);
    });

    next?.addEventListener('click', () => {
      goNext();
    });

    const resetQuizForm = bindLeadForm({
      form,
      pendingControls: [back, next, restart].filter(Boolean),
      readExtras: () => ({
        channel: getChannel(),
        answers: Object.fromEntries(answers),
      }),
      onSuccess: () => {
        success.hidden = false;
        if (controlsRow) controlsRow.hidden = true;
        if (progressText) progressText.textContent = 'Расчёт отправлен — 100%';
        focusCurrent();
        keepInView();
      },
    });

    restart?.addEventListener('click', () => {
      clearTimer();
      answers.clear();
      steps.forEach((step) => {
        step.querySelectorAll('.quiz-option').forEach((btn) => {
          btn.classList.remove('is-selected');
          btn.setAttribute('aria-pressed', 'false');
        });
      });
      resetQuizForm();
      syncChannelPlaceholder();
      success.hidden = true;
      show(0);
    });

    show(0, false);
  }

  const dialog = document.querySelector('#callback-dialog');
  const callbackTrigger = document.querySelector('.callback-trigger');
  if (dialog && callbackTrigger) {
    const callbackSuccess = dialog.querySelector('.callback-success');
    const resetCallbackForm = bindLeadForm({
      form: dialog.querySelector('form'),
      onSuccess: () => {
        callbackSuccess.hidden = false;
        if (dialog.open) callbackSuccess.focus();
      },
    });
    callbackTrigger.addEventListener('click', () => dialog.showModal());
    dialog.querySelector('.callback-close').addEventListener('click', () => dialog.close());
    dialog.addEventListener('close', () => {
      callbackTrigger.focus({ preventScroll: true });
      if (callbackSuccess.hidden) return;
      callbackSuccess.hidden = true;
      resetCallbackForm();
    });
  }

  // --- Форма скачивания каталога ---
  const catalogForm = document.querySelector('.catalog-form');
  if (catalogForm) {
    const badgeDate = document.querySelector('.catalog-badge__date');
    if (badgeDate) {
      const now = new Date();
      const dd = String(now.getDate()).padStart(2, '0');
      const mm = String(now.getMonth() + 1).padStart(2, '0');
      badgeDate.textContent = `${dd}.${mm}.${now.getFullYear()}`;
    }

    const channel = catalogForm.elements.namedItem('channel');
    const phone = catalogForm.elements.namedItem('phone');
    const submit = catalogForm.querySelector('.catalog-submit');
    const submitText = catalogForm.querySelector('.catalog-submit__label');
    const status = catalogForm.querySelector('.catalog-status');
    const defaultLabel = submitText ? submitText.innerHTML : submit.innerHTML;

    phone.addEventListener('input', () => phone.setCustomValidity(''));

    catalogForm.addEventListener('submit', async (event) => {
      event.preventDefault();
      if (submit.disabled) return;

      const rawPhone = phone.value.trim();
      phone.setCustomValidity(isValidPhone(rawPhone) ? '' : 'Введите номер телефона, от 10 до 15 цифр.');
      if (!catalogForm.reportValidity()) return;

      if (location.protocol === 'file:') {
        status.textContent = 'Отправка доступна при открытии страницы через сервер.';
        return;
      }

      status.textContent = '';
      submit.disabled = true;
      if (submitText) submitText.textContent = 'Отправляем…';
      try {
        const selectedChannel = channel.value;
        const response = await fetch(catalogForm.action, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ channel: selectedChannel, phone: rawPhone }),
        });
        if (response.status === 503) {
          status.textContent = 'Отправка пока не подключена.';
          return;
        }
        if (!response.ok || (await response.json()).ok !== true) throw new Error('Catalog lead not confirmed');
        catalogForm.reset();
        status.textContent = `Заявка принята! Отправим каталог в ${selectedChannel}.`;
      } catch {
        status.textContent = 'Не удалось отправить заявку. Попробуйте ещё раз.';
      } finally {
        submit.disabled = false;
        if (submitText) submitText.innerHTML = defaultLabel;
      }
    });
  }

  // --- Форма ипотечной консультации ---
  const mortgageForm = document.querySelector('.mortgage-form');
  if (mortgageForm) {
    const phone = mortgageForm.elements.namedItem('phone');
    const submit = mortgageForm.querySelector('.mortgage-submit');
    const submitText = mortgageForm.querySelector('.mortgage-submit__label');
    const status = mortgageForm.querySelector('.mortgage-form__status');
    const defaultLabel = submitText ? submitText.textContent : submit.textContent;

    phone.addEventListener('input', () => phone.setCustomValidity(''));

    mortgageForm.addEventListener('submit', async (event) => {
      event.preventDefault();
      if (submit.disabled) return;

      const rawPhone = phone.value.trim();
      phone.setCustomValidity(isValidPhone(rawPhone) ? '' : 'Введите номер телефона, от 10 до 15 цифр.');
      if (!mortgageForm.reportValidity()) return;

      if (location.protocol === 'file:') {
        status.textContent = 'Отправка доступна при открытии страницы через сервер.';
        return;
      }

      status.textContent = '';
      submit.disabled = true;
      if (submitText) submitText.textContent = 'Отправляем…';
      try {
        const response = await fetch(mortgageForm.action, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ phone: rawPhone }),
        });
        if (response.status === 503) {
          status.textContent = 'Отправка пока не подключена.';
          return;
        }
        if (!response.ok || (await response.json()).ok !== true) throw new Error('Mortgage lead not confirmed');
        mortgageForm.reset();
        status.textContent = 'Заявка принята! Перезвоним и поможем подобрать ипотеку.';
      } catch {
        status.textContent = 'Не удалось отправить заявку. Попробуйте ещё раз.';
      } finally {
        submit.disabled = false;
        if (submitText) submitText.textContent = defaultLabel;
      }
    });
  }

  // --- Диалог политики обработки персональных данных ---
  const privacyDialog = document.querySelector('#privacy-dialog');
  if (privacyDialog) {
    let lastTrigger = null;
    document.querySelectorAll('.catalog-policy-link').forEach((btn) => {
      btn.addEventListener('click', () => {
        lastTrigger = btn;
        privacyDialog.showModal();
      });
    });
    privacyDialog.querySelector('.callback-close')?.addEventListener('click', () => privacyDialog.close());
    privacyDialog.addEventListener('close', () => lastTrigger?.focus({ preventScroll: true }));
  }
})();
