(() => {
  'use strict';

  document.querySelectorAll('[data-cc-tabs]').forEach((panel) => {
    const buttons = [...panel.querySelectorAll('[data-cc-tab]')];
    const views = [...panel.querySelectorAll('[data-cc-view]')];
    if (!buttons.length || !views.length) return;
    const activate = (key) => {
      buttons.forEach((button) => {
        const active = button.dataset.ccTab === key;
        button.classList.toggle('active', active);
        button.setAttribute('aria-pressed', String(active));
      });
      views.forEach((view) => { view.hidden = view.dataset.ccView !== key; });
    };
    buttons.forEach((button) => button.addEventListener('click', () => activate(button.dataset.ccTab)));
    activate(buttons[0].dataset.ccTab);
  });

  document.querySelectorAll('[data-cc-range]').forEach((input) => {
    const output = document.getElementById(input.getAttribute('aria-controls') || '');
    const target = document.querySelector(input.dataset.ccTarget || '');
    const render = () => {
      const value = Number(input.value);
      if (output) output.textContent = value.toFixed(Number(input.dataset.ccDigits || 1));
      if (target) target.style.setProperty(input.dataset.ccProperty || '--cc-value', String(value));
    };
    input.addEventListener('input', render);
    render();
  });
})();
