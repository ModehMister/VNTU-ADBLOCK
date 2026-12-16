document.addEventListener("DOMContentLoaded", () => {
  initMobileNav();
  initRuleExplorer();
  initAdblockSimulator();
  initQuiz();
});

/* --------------------------------------------------------------------------
   1. Мобільне меню навігації
   -------------------------------------------------------------------------- */
function initMobileNav() {
  const toggleBtn = document.getElementById("nav-toggle");
  const navMenu = document.getElementById("site-nav");

  if (!toggleBtn || !navMenu) return;

  toggleBtn.addEventListener("click", () => {
    const isOpen = navMenu.classList.toggle("open");
    toggleBtn.setAttribute("aria-expanded", String(isOpen));
  });
}

/* --------------------------------------------------------------------------
   2. Інтерактивний інспектор синтаксису правил EasyList (architecture.html)
   -------------------------------------------------------------------------- */
function initRuleExplorer() {
  const container = document.getElementById("rule-explorer");
  if (!container) return;

  const rulesData = {
    network: {
      badge: "Мережеве правило",
      code: "||doubleclick.net^$third-party",
      summary:
        "Блокує будь-які запити до рекламного домену doubleclick.net та всіх його піддоменів, якщо вони ініційовані стороннім сайтом.",
      tokens: [
        ["||", "Прив'язка до початку доменного імені (охоплює HTTP, HTTPS та піддомени)."],
        ["doubleclick.net", "Цільовий домен рекламної мережі."],
        ["^", "Символ-роздільник кінця домену (/, :, ?)."],
        ["$third-party", "Модифікатор: блокувати лише сторонні запити."]
      ]
    },
    cosmetic: {
      badge: "Косметичне правило (DOM)",
      code: "news-site.ua##.promo-banner, #ad-sidebar",
      summary:
        "Застосовує CSS-правило display: none !important до вказаних селекторів на конкретному домені, приховуючи порожні рамки.",
      tokens: [
        ["news-site.ua", "Домен, на якому діє косметичний фільтр."],
        ["##", "Маркер косметичного приховування елементів DOM."],
        [".promo-banner, #ad-sidebar", "Звичайні CSS-селектори рекламних контейнерів."]
      ]
    },
    exception: {
      badge: "Правило-виняток (Whitelist)",
      code: "@@||news-site.ua/js/player.js$script",
      summary:
        "Скасовує дію інших фільтрів для конкретного скрипту відеоплеєра, щоб не зламати функціональність сайту.",
      tokens: [
        ["@@", "Префікс винятку — дозволяє завантаження ресурсу."],
        ["||news-site.ua/js/player.js", "Точний шлях до легітимного файлу сайту."],
        ["$script", "Обмежує дію правила лише типом ресурсу JavaScript."]
      ]
    },
    scriptlet: {
      badge: "Ін'єкція скриптлета",
      code: "news-site.ua##+js(set, canRunAds, true)",
      summary:
        "Впроваджує мініскрипт у середовище сторінки, який фіксує змінну window.canRunAds = true для обходу анти-адблок детектора.",
      tokens: [
        ["##+js(...)", "Синтаксис виклику вбудованого скриптлета рушія фільтрації."],
        ["set", "Назва скриптлета для підміни глобальної властивості."],
        ["canRunAds, true", "Ім'я змінної та значення, яке очікує скрипт перевірки сайту."]
      ]
    }
  };

  const buttons = container.querySelectorAll(".rule-btn");
  const badgeEl = document.getElementById("detail-badge");
  const codeEl = document.getElementById("detail-code");
  const summaryEl = document.getElementById("detail-summary");
  const tokensEl = document.getElementById("detail-tokens");

  buttons.forEach((btn) => {
    btn.addEventListener("click", () => {
      buttons.forEach((item) => item.classList.remove("active"));
      btn.classList.add("active");

      const key = btn.getAttribute("data-rule");
      const info = rulesData[key];
      if (!info) return;

      badgeEl.textContent = info.badge;
      codeEl.textContent = info.code;
      summaryEl.textContent = info.summary;

      tokensEl.innerHTML = info.tokens
        .map(
          ([token, desc]) =>
            `<div class="token-row"><code>${escapeHtml(token)}</code><span>${escapeHtml(desc)}</span></div>`
        )
        .join("");
    });
  });
}

/* --------------------------------------------------------------------------
   3. Інтерактивний симулятор роботи AdBlock (simulator.html)
   -------------------------------------------------------------------------- */
function initAdblockSimulator() {
  const simApp = document.getElementById("sim-app");
  if (!simApp) return;

  const toggleMaster = document.getElementById("toggle-master");
  const toggleNetwork = document.getElementById("toggle-network");
  const toggleCosmetic = document.getElementById("toggle-cosmetic");
  const toggleScriptlets = document.getElementById("toggle-scriptlets");
  const subControls = document.getElementById("sub-controls");

  const statusDot = document.getElementById("sim-status-dot");
  const statusText = document.getElementById("sim-status-text");
  const browserBadge = document.getElementById("browser-shield-badge");

  const countBlocked = document.getElementById("count-blocked");
  const countHidden = document.getElementById("count-hidden");
  const countSaved = document.getElementById("count-saved");

  const adSlots = [
    document.getElementById("ad-top"),
    document.getElementById("ad-inline"),
    document.getElementById("ad-sidebar")
  ];
  const adPopup = document.getElementById("ad-popup");
  const antiAdblockWall = document.getElementById("anti-adblock-wall");
  const logsContainer = document.getElementById("devtools-logs");
  const consoleModeLabel = document.getElementById("console-mode-label");
  const presetButtons = simApp.querySelectorAll(".btn-chip");
  const reloadBtn = document.getElementById("btn-reload-sim");

  function renderSimulation() {
    const masterOn = toggleMaster.checked;
    const netOn = masterOn && toggleNetwork.checked;
    const cosOn = masterOn && toggleCosmetic.checked;
    const scrOn = masterOn && toggleScriptlets.checked;

    // Оновлення стану панелі керування
    subControls.classList.toggle("disabled", !masterOn);
    statusDot.classList.toggle("off", !masterOn);
    statusText.textContent = masterOn ? "AdBlock Увімкнено" : "AdBlock Вимкнено";
    browserBadge.textContent = masterOn ? "Захищено" : "Без захисту";
    browserBadge.classList.toggle("unprotected", !masterOn);

    // Скидання класів рекламних блоків
    adSlots.forEach((slot) => {
      slot.classList.remove("network-blocked", "cosmetic-hidden");
    });

    let blockedRequests = 0;
    let hiddenElements = 0;
    let savedKb = 0;
    const logs = [];

    logs.push({
      type: "ok",
      tag: "[200 OK]",
      text: "GET https://tech-portal.ua/articles/web-architecture (HTML контент)"
    });

    // 1. Обробка мережевого фільтра
    if (netOn) {
      blockedRequests = 4;
      savedKb = 410;
      adSlots.forEach((slot) => slot.classList.add("network-blocked"));
      adPopup.classList.add("hidden");

      logs.push({
        type: "block",
        tag: "[BLOCKED]",
        text: "GET https://ads.doubleclick.net/banner-728x90.js → Правило: ||doubleclick.net^"
      });
      logs.push({
        type: "block",
        tag: "[BLOCKED]",
        text: "GET https://ad-network.ua/sidebar-300x250.png → Правило: ||ad-network.ua^"
      });
      logs.push({
        type: "block",
        tag: "[BLOCKED]",
        text: "GET https://tracker.metrics.io/popup-modal.js → Правило: ||tracker.metrics.io^"
      });
    } else {
      adPopup.classList.remove("hidden");
      logs.push({
        type: "ok",
        tag: "[200 OK]",
        text: "GET https://ads.doubleclick.net/banner-728x90.js (180 КБ завантажено)"
      });
      logs.push({
        type: "ok",
        tag: "[200 OK]",
        text: "GET https://ad-network.ua/sidebar-300x250.png (145 КБ завантажено)"
      });
      logs.push({
        type: "ok",
        tag: "[200 OK]",
        text: "GET https://tracker.metrics.io/popup-modal.js (85 КБ — відкрито pop-up)"
      });
    }

    // 2. Обробка косметичного фільтра
    if (cosOn) {
      hiddenElements = 3;
      adSlots.forEach((slot) => slot.classList.add("cosmetic-hidden"));
      logs.push({
        type: "info",
        tag: "[CSS DOM]",
        text: "Застосовано правило ##.ad-top, #in-article-promo, .sidebar-ad { display: none !important }"
      });
    } else if (netOn) {
      logs.push({
        type: "info",
        tag: "[DOM WARN]",
        text: "Косметичний фільтр вимкнено: у верстці залишилися 3 порожні контейнери."
      });
    }

    // 3. Обробка скриптлетів та Anti-AdBlock детектора
    if (netOn && !scrOn) {
      antiAdblockWall.classList.remove("hidden");
      logs.push({
        type: "block",
        tag: "[ANTI-AD]",
        text: "Скрипт сайту виявив відсутність window.canRunAds і заблокував статтю заглушкою!"
      });
    } else {
      antiAdblockWall.classList.add("hidden");
      if (scrOn) {
        logs.push({
          type: "info",
          tag: "[SCRIPTLET]",
          text: "Ін'єкція ##+js(set, canRunAds, true) успішно нейтралізувала перевірку сайту."
        });
      }
    }

    // Оновлення лічильників
    countBlocked.textContent = String(blockedRequests);
    countHidden.textContent = String(hiddenElements);
    countSaved.textContent = `${savedKb} КБ`;

    // Визначення назви поточного режиму
    if (!masterOn) {
      consoleModeLabel.textContent = "Режим: Захист вимкнено";
    } else if (netOn && cosOn && scrOn) {
      consoleModeLabel.textContent = "Режим: Повний захист (Мережа + DOM + Scriptlets)";
    } else if (netOn && !cosOn && !scrOn) {
      consoleModeLabel.textContent = "Режим: Лише мережева фільтрація";
    } else {
      consoleModeLabel.textContent = "Режим: Комбінований (ручне налаштування)";
    }

    // Вивід логів у консоль
    logsContainer.innerHTML = logs
      .map((entry) => {
        const cls =
          entry.type === "block"
            ? "log-status-block"
            : entry.type === "info"
            ? "log-status-info"
            : "log-status-ok";
        return `<div class="log-line"><span class="${cls}">${entry.tag}</span><span>${escapeHtml(entry.text)}</span></div>`;
      })
      .join("");
  }

  // Слухачі подій для перемикачів
  [toggleMaster, toggleNetwork, toggleCosmetic, toggleScriptlets].forEach((input) => {
    input.addEventListener("change", () => {
      presetButtons.forEach((b) => b.classList.remove("active"));
      renderSimulation();
    });
  });

  // Швидкі сценарії (Presets)
  presetButtons.forEach((btn) => {
    btn.addEventListener("click", () => {
      presetButtons.forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");

      const preset = btn.getAttribute("data-preset");
      if (preset === "off") {
        toggleMaster.checked = false;
      } else if (preset === "network-only") {
        toggleMaster.checked = true;
        toggleNetwork.checked = true;
        toggleCosmetic.checked = false;
        toggleScriptlets.checked = false;
      } else if (preset === "no-scriptlets") {
        toggleMaster.checked = true;
        toggleNetwork.checked = true;
        toggleCosmetic.checked = true;
        toggleScriptlets.checked = false;
      } else {
        toggleMaster.checked = true;
        toggleNetwork.checked = true;
        toggleCosmetic.checked = true;
        toggleScriptlets.checked = true;
      }

      renderSimulation();
    });
  });

  // Кнопка імітації перезавантаження сторінки
  reloadBtn.addEventListener("click", () => {
    logsContainer.innerHTML =
      '<div class="log-line"><span class="log-status-info">[RELOAD]</span><span>Перезапуск запитів сторінки...</span></div>';
    setTimeout(renderSimulation, 180);
  });

  renderSimulation();
}

/* --------------------------------------------------------------------------
   4. Інтерактивний міні-тест для самоперевірки (challenges.html)
   -------------------------------------------------------------------------- */
function initQuiz() {
  const form = document.getElementById("quiz-form");
  if (!form) return;

  const resultBox = document.getElementById("quiz-result");
  const resetBtn = document.getElementById("quiz-reset");

  form.addEventListener("submit", (event) => {
    event.preventDefault();

    const items = form.querySelectorAll(".quiz-item");
    let score = 0;

    items.forEach((item, index) => {
      item.classList.remove("correct", "wrong");
      const correctVal = item.getAttribute("data-correct");
      const selected = form.querySelector(`input[name="q${index + 1}"]:checked`);

      if (selected && selected.value === correctVal) {
        score += 1;
        item.classList.add("correct");
      } else {
        item.classList.add("wrong");
      }
    });

    resultBox.classList.remove("hidden");
    resultBox.textContent = `Ваш результат: ${score} з ${items.length} правильних відповідей.`;
  });

  resetBtn.addEventListener("click", () => {
    form.reset();
    form.querySelectorAll(".quiz-item").forEach((item) => {
      item.classList.remove("correct", "wrong");
    });
    resultBox.classList.add("hidden");
    resultBox.textContent = "";
  });
}

function escapeHtml(str) {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}
