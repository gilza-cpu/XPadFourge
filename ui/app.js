/* XPadFourge UI logic: Tauri backend + demo fallback for browser preview. */
(() => {
  "use strict";

  const TAURI = window.__TAURI__;
  const hasTauri = !!(TAURI && TAURI.core && TAURI.core.invoke);

  async function call(cmd, args) {
    if (!hasTauri) throw new Error("Tauri API недоступен (браузерный предпросмотр)");
    return TAURI.core.invoke(cmd, args || {});
  }

  async function listen(event, handler) {
    if (!hasTauri) return null;
    return TAURI.event.listen(event, handler);
  }

  const $ = (id) => document.getElementById(id);
  const errText = (e) => (typeof e === "string" ? e : (e && e.message) || String(e));
  const escapeHtml = (s) =>
    String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  /* ==================== ЦВЕТОВЫЕ СХЕМЫ (CSS-переменные) ==================== */
  const CONTROLLERS = {
    black: {
      colorLabel: "Carbon Black",
      conn: "📶 Bluetooth",
      drv: "xpadneo",
      battery: 78,
      batteryExtra: "78% · BT",
      led: "Guide: 70 % · статичная",
      vars: {
        "--pad-hi": "#3b3e42", "--pad-mid": "#24262a", "--pad-low": "#121315",
        "--pad-edge": "#0a0b0c", "--grip-hi": "#2e3135", "--grip-low": "#16181a",
        "--well": "#080909", "--stick-rim": "#26292d", "--stick-cap-hi": "#474b50",
        "--stick-cap-mid": "#202226", "--stick-cap-low": "#0c0d0f",
        "--dpad-hi": "#2b2e32", "--dpad-low": "#0f1012",
        "--bumper-hi": "#3d4045", "--bumper-low": "#191b1e",
        "--btn-face": "#121315", "--btn-stroke": "#383b40",
      },
    },
    white: {
      colorLabel: "Robot White",
      conn: "🔌 USB",
      drv: "xone",
      battery: 100,
      batteryExtra: "100% · USB",
      led: "Guide: 100 % · статичная",
      vars: {
        "--pad-hi": "#ffffff", "--pad-mid": "#e6e8eb", "--pad-low": "#bfc3c8",
        "--pad-edge": "#7a7e84", "--grip-hi": "#d4d7dc", "--grip-low": "#aeb2b8",
        "--well": "#9ea2a8", "--stick-rim": "#d7dae0", "--stick-cap-hi": "#ffffff",
        "--stick-cap-mid": "#e2e5e9", "--stick-cap-low": "#b2b6bc",
        "--dpad-hi": "#f4f5f7", "--dpad-low": "#b8bcc2",
        "--bumper-hi": "#ffffff", "--bumper-low": "#cfd3d8",
        "--btn-face": "#15171a", "--btn-stroke": "#454a50",
      },
    },
    green: {
      colorLabel: "Velocity Green",
      conn: "🎮 Донгл Xbox Wireless",
      drv: "xone",
      battery: 92,
      batteryExtra: "92% · Донгл",
      led: "Guide: 85 % · пульсация",
      vars: {
        "--pad-hi": "#3fa63f", "--pad-mid": "#247a24", "--pad-low": "#124d12",
        "--pad-edge": "#0a2e0a", "--grip-hi": "#2b8a2b", "--grip-low": "#145214",
        "--well": "#0c320c", "--stick-rim": "#1f5c1f", "--stick-cap-hi": "#3d9e3d",
        "--stick-cap-mid": "#1e6b1e", "--stick-cap-low": "#0e3d0e",
        "--dpad-hi": "#359135", "--dpad-low": "#145014",
        "--bumper-hi": "#47b347", "--bumper-low": "#1a611a",
        "--btn-face": "#0e1a0e", "--btn-stroke": "#2e5c2e",
      },
    },
    blue: {
      colorLabel: "Shock Blue",
      conn: "📶 Bluetooth", drv: "xpadneo", battery: 64,
      batteryExtra: "64% · BT", led: "Guide: 60 % · статичная",
      vars: {
        "--pad-hi": "#3b8beb", "--pad-mid": "#1c5fb8", "--pad-low": "#0e3a78",
        "--pad-edge": "#08264e", "--grip-hi": "#174f9a", "--grip-low": "#0a2a57",
        "--well": "#061d3d", "--stick-rim": "#103a73", "--stick-cap-hi": "#2f7ad6",
        "--stick-cap-mid": "#17529e", "--stick-cap-low": "#092d5c",
        "--dpad-hi": "#2466be", "--dpad-low": "#0d396f",
        "--bumper-hi": "#2f7ad6", "--bumper-low": "#104380",
        "--btn-face": "#0b1624", "--btn-stroke": "#2c4f7c",
      },
    },
    red: {
      colorLabel: "Pulse Red",
      conn: "📶 Bluetooth", drv: "xpadneo", battery: 55,
      batteryExtra: "55% · BT", led: "Guide: 75 % · статичная",
      vars: {
        "--pad-hi": "#e05a5e", "--pad-mid": "#a82b30", "--pad-low": "#64161a",
        "--pad-edge": "#3d0d10", "--grip-hi": "#8f2328", "--grip-low": "#4a1013",
        "--well": "#360b0d", "--stick-rim": "#6e1a1e", "--stick-cap-hi": "#c94a4f",
        "--stick-cap-mid": "#8e262b", "--stick-cap-low": "#4d1215",
        "--dpad-hi": "#9c2a2f", "--dpad-low": "#571418",
        "--bumper-hi": "#d14c51", "--bumper-low": "#70191d",
        "--btn-face": "#1e0c0d", "--btn-stroke": "#63292c",
      },
    },
    elite: {
      colorLabel: "Elite Black",
      conn: "🔌 USB", drv: "xone", battery: 88,
      batteryExtra: "88% · USB", led: "Guide: 90 % · RGB",
      vars: {
        "--pad-hi": "#2a2c30", "--pad-mid": "#17181b", "--pad-low": "#090a0b",
        "--pad-edge": "#050506", "--grip-hi": "#1f2124", "--grip-low": "#0d0e10",
        "--well": "#050606", "--stick-rim": "#1b1d20", "--stick-cap-hi": "#3a3d42",
        "--stick-cap-mid": "#181a1d", "--stick-cap-low": "#08090a",
        "--dpad-hi": "#26282b", "--dpad-low": "#0b0c0e",
        "--bumper-hi": "#2d3034", "--bumper-low": "#111214",
        "--btn-face": "#0d0e10", "--btn-stroke": "#35383d",
      },
    },
  };

  const PAD_IMAGES = {
    black: "assets/pads/series-x/carbon-black/pad@2x.png",
    white: "assets/pads/series-x/robot-white/pad@2x.png",
    green: "assets/pads/series-x/velocity-green/pad@2x.png",
    blue: "assets/pads/series-x/shock-blue/pad@2x.png",
    red: "assets/pads/series-x/pulse-red/pad@2x.png",
    elite: "assets/pads/elite-2/carbon-black/pad@2x.png",
  };

  const DEVICE_COLORS = {
    "carbon-black": { label: "Carbon Black", theme: "black", dot: "#1b1c1f" },
    "robot-white": { label: "Robot White", theme: "white", dot: "#e8eaed" },
    "shock-blue": { label: "Shock Blue", theme: "blue", dot: "#2f7ce0" },
    "pulse-red": { label: "Pulse Red", theme: "red", dot: "#c92b2b" },
    "velocity-green": { label: "Velocity Green", theme: "green", dot: "#2fbf3f" },
  };
  const THEME_TO_COLOR = {
    black: "carbon-black",
    white: "robot-white",
    blue: "shock-blue",
    red: "pulse-red",
    green: "velocity-green",
    elite: "carbon-black",
  };

  /* ==================== i18n ==================== */
  const EN = {
    "Тема": "Theme",
    "Переключить тему": "Toggle theme",
    "Настройки": "Settings",
    "Беспроводной геймпад Xbox": "Xbox Wireless Controller",
    "Настроить": "Configure",
    "⚙ Установить xone": "⚙ Install xone",
    "Подсветка Guide": "Guide lighting",
    "Калибровка": "Calibration",
    "Стики и триггеры": "Sticks and triggers",
    "Мёртвые зоны": "Dead zones",
    "Круг / крест / квадрат": "Circle / cross / square",
    "Прошивка": "Firmware",
    "Обновление по USB": "Update over USB",
    "Кнопки": "Buttons",
    "Переназначение": "Remapping",
    "Подсветка": "Lighting",
    "Guide · яркость · режим": "Guide · brightness · mode",
    "Тест": "Test",
    "Живой ввод": "Live input",
    "Назад": "Back",
    "Оформление": "Appearance",
    "Тема интерфейса и акцентный цвет": "Interface theme and accent color",
    "Светлая / тёмная / системная": "Light / dark / system",
    "Тёмная": "Dark",
    "Светлая": "Light",
    "Авто": "Auto",
    "Акцентный цвет": "Accent color",
    "Пресеты и своя палитра": "Presets and custom color",
    "Свой цвет": "Custom color",
    "Язык": "Language",
    "Русский / English": "Russian / English",
    "Русский": "Russian",
    "Драйвер xone": "xone driver",
    "Авторская сборка с информацией о заряде геймпада. Устанавливается одной кнопкой через polkit.":
      "Fork with controller battery info. Installed with one click via polkit.",
    "Статус": "Status",
    "Не проверялся": "Not checked",
    "Установить": "Install",
    "Заряд от драйвера": "Battery from driver",
    "Уровни (Low/Normal/High/Full) или проценты — как отдаёт ваш xone":
      "Levels (Low/Normal/High/Full) or percentages, as reported by xone",
    "Геймпад и цвет корпуса": "Controller and shell color",
    "Если цвет не определился автоматически — выберите вручную (сохраняется для устройства)":
      "If the color was not detected automatically, choose it manually (saved per device)",
    "О программе": "About",
    "XPadFourge · MIT (код) · CC BY 4.0 (модели и рендеры) · OFL 1.1 (шрифты)":
      "XPadFourge · MIT (code) · CC BY 4.0 (models and renders) · OFL 1.1 (fonts)",
    "Атрибуции и лицензии": "Attributions and licenses",
    "Проверить ввод": "Test input",
    "Здесь читаются сырые значения evdev. Не двигайте стики во время автокалибровки. Если геймпад не подключён, ползунки работают в демо-режиме.":
      "Raw evdev values are read here. Do not move the sticks during auto-calibration. If no controller is connected, the sliders work in demo mode.",
    "Левый стик": "Left stick",
    "Левый стик X": "Left stick X",
    "Левый стик Y": "Left stick Y",
    "Правый стик": "Right stick",
    "Правый стик X": "Right stick X",
    "Правый стик Y": "Right stick Y",
    "Автокалибровка мёртвой зоны": "Auto-calibrate dead zone",
    "Сброс к заводским": "Reset to defaults",
    "Мёртвая зона: ещё не рассчитана": "Dead zone: not calculated yet",
    "Форма зоны": "Zone shape",
    "Круг / крест / квадрат / гибрид": "Circle / cross / square / hybrid",
    "Круг": "Circle",
    "Крест": "Cross",
    "Квадрат": "Square",
    "Гибрид": "Hybrid",
    "Триггеры LT/RT": "LT/RT triggers",
    "Применить": "Apply",
    "Сбросить": "Reset",
    "Цвет корпуса:": "Shell color:",
    "Кривая отклика": "Response curve",
    "Линейная / экспоненциальная / плавная": "Linear / exponential / smooth",
    "Линейная": "Linear",
    "Экспоненциальная": "Exponential",
    "Плавная": "Smooth",
    "Подсветка кнопки Xbox": "Xbox button lighting",
    "/sys/class/leds/gip*/ или xpadN/": "/sys/class/leds/gip*/ or xpadN/",
    "Вкл": "On",
    "Выкл": "Off",
    "Яркость": "Brightness",
    "Режим": "Mode",
    "Статичная / пульсация / мигание / вращение": "Steady / pulse / blink / rotate",
    "Статичная": "Steady",
    "Пульсация": "Pulse",
    "Мигание": "Blink",
    "Вращение": "Rotate",
    "Цвет RGB": "RGB color",
    "Только для Elite Series 2 (в железо)": "Elite Series 2 only (stored in hardware)",
    "Изменения сразу отражаются на кнопке Guide на главном экране.":
      "Changes are reflected on the Guide button on the home screen immediately.",
    "Текущая версия": "Current version",
    "Обновление только по USB-кабелю через xboxctl. Через Bluetooth и донгл прошивка недоступна.":
      "Update over USB cable only, via xboxctl. Firmware update is unavailable over Bluetooth and dongle.",
    "Проверить и обновить": "Check and update",
    "Ожидание": "Idle",
    "Переназначение кнопок": "Button remapping",
    "MVP: для Elite Series 2 — до 3 профилей и запись в железо. Для обычных геймпадов — переназначение через evdev/uinput.":
      "MVP: for Elite Series 2 — up to 3 profiles and writing to hardware. For regular controllers — remapping via evdev/uinput.",
    "Стандарт": "Default",
    "Лепестки P1–P4": "P1–P4 paddles",
    "Профиль": "Profile",
    "1 из 3": "1 of 3",
    "Тест ввода": "Input test",
    "Нажимайте кнопки на геймпаде — события приходят из evdev. Без подключённого геймпада кнопки можно нажать мышью (демо).":
      "Press buttons on the controller — events come from evdev. Without a controller you can click the buttons (demo).",
    "Нажимайте кнопки и двигайте стики на геймпаде — нажатия подсвечиваются прямо на изображении.":
      "Press buttons and move sticks on the controller — presses are highlighted directly on the image.",
    "Нажимайте кнопки и двигайте стики на геймпаде — нажатия подсвечиваются прямо на изображении. На экране теста навигация работает с другого подключённого геймпада; для выхода с одного геймпада удерживайте B, для настроек — Start.":
      "Press buttons and move sticks on the controller — presses are highlighted directly on the image. On the test screen navigation works from another connected controller; with a single controller hold B to exit, hold Start for settings.",
    "Последнее событие: —": "Last event: —",
    "Xbox controller configuration for Linux. Не аффилирован с Microsoft Corporation. «Xbox» — товарный знак Microsoft, используется только для описания совместимых устройств.":
      "Xbox controller configuration for Linux. Not affiliated with Microsoft Corporation. “Xbox” is a trademark of Microsoft, used only to describe compatible devices.",
    "Лицензии": "Licenses",
    "Код приложения": "Application code",
    "3D-модели и пре-рендеры": "3D models and pre-renders",
    "Шрифт Inter": "Inter font",
    "Иконки (Lucide)": "Icons (Lucide)",
    "Атрибуции (из ATTRIBUTION.md)": "Attributions (from ATTRIBUTION.md)",
    "В приложении список генерируется из встроенного ATTRIBUTION.md; ссылки открываются в браузере.":
      "In the app the list is generated from bundled ATTRIBUTION.md; links open in the browser.",
    "Основная навигация": "Main navigation",
    "Главная": "Home",
    "Настройка": "Configure",
    "Установка драйвера xone": "Install xone driver",
    "Будет установлена авторская сборка xone с отображением заряда, отключён конфликтующий xpad, загружен модуль. Запрос прав через polkit.":
      "The custom xone build with battery reporting will be installed, conflicting xpad disabled, module loaded. Permissions are requested via polkit.",
    "Ожидание нажатия": "Waiting for action",
    "Закрыть": "Close",
    "Установить сейчас": "Install now",
    "• Xbox Inalambric Controller (White) — автор: Chistodrako._. (DogexorRexUwU), источник:":
      "• Xbox Inalambric Controller (White) — author: Chistodrako._. (DogexorRexUwU), source:",
    ", лицензия CC BY 4.0": ", license CC BY 4.0",
    "• Xbox Elite Controller — автор: Rusfort, источник:": "• Xbox Elite Controller — author: Rusfort, source:",
    "• Пре-рендеры assets/pads/**/*.png — производные работы, CC BY 4.0":
      "• Pre-renders assets/pads/**/*.png — derivative works, CC BY 4.0",
    "• Полные атрибуции и тексты лицензий — ATTRIBUTION.md, LICENSES/":
      "• Full attributions and license texts — ATTRIBUTION.md, LICENSES/",
    "статичная": "steady",
    "пульсация": "pulse",
    "мигание": "blink",
    "вращение": "rotate",
    "выкл": "off",
    "Демо-режим: геймпад не обнаружен. Подключите контроллер или установите драйвер xone.":
      "Demo mode: no controller detected. Connect a controller or install the xone driver.",
    "Нет подключённого геймпада": "No controller connected",
    "Подключите контроллер по USB, Bluetooth или через Xbox Wireless Dongle.":
      "Connect a controller via USB, Bluetooth, or the Xbox Wireless Dongle.",
    "Браузерный предпросмотр (Tauri API недоступен)": "Browser preview (Tauri API unavailable)",
    "Калибровка… не двигайте стики": "Calibrating… do not move the sticks",
    "Обновление прошивки возможно только по USB": "Firmware update is only available over USB",
    "xboxctl не установлен": "xboxctl is not installed",
    "Готово к проверке обновлений": "Ready to check for updates",
    "Версия прошивки": "Firmware version",
    "Ревизия": "Revision",
    "Установлен": "Installed",
    "Не установлен": "Not installed",
    "Запрос прав через polkit…": "Requesting permissions via polkit…",
    "Установка xone…": "Installing xone…",
    "Готово": "Done",
    "Драйвер": "Driver",
    "Заряд": "Battery",
    "нет данных": "no data",
  };

  const originalTextNodes = new Map();
  const originalAttrNodes = new Map();

  function collectI18n() {
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    while (walker.nextNode()) {
      const node = walker.currentNode;
      if (node.parentElement && ["SCRIPT", "STYLE"].includes(node.parentElement.tagName)) continue;
      const raw = node.nodeValue;
      const m = raw.match(/^(\s*)([\s\S]*?)(\s*)$/);
      const core = m[2];
      if (core && Object.prototype.hasOwnProperty.call(EN, core)) {
        originalTextNodes.set(node, raw);
      }
    }
    document.querySelectorAll("[title],[aria-label],[placeholder]").forEach((el) => {
      for (const attr of ["title", "aria-label", "placeholder"]) {
        const value = el.getAttribute(attr);
        if (value && Object.prototype.hasOwnProperty.call(EN, value)) {
          originalAttrNodes.set(`${attr}`, originalAttrNodes.get(`${attr}`) || []);
          originalAttrNodes.get(`${attr}`).push({ el, attr, value });
        }
      }
    });
  }

  function applyLanguage(lang) {
    state.lang = lang;
    document.documentElement.lang = lang;
    document.title = "XPadFourge";
    for (const [node, raw] of originalTextNodes) {
      const m = raw.match(/^(\s*)([\s\S]*?)(\s*)$/);
      const core = m[2];
      node.nodeValue = m[1] + (lang === "en" ? EN[core] : core) + m[3];
    }
    for (const attr of ["title", "aria-label", "placeholder"]) {
      for (const item of originalAttrNodes.get(attr) || []) {
        item.el.setAttribute(item.attr, lang === "en" ? EN[item.value] : item.value);
      }
    }
    // dynamic parts
    renderTabs();
    applyActive();
    refreshDriverStatus();
    if (activeDevice()) refreshFirmware();
  }

  const t = (ru) => (state.lang === "en" ? EN[ru] || ru : ru);

  /* ==================== STATE ==================== */
  const state = {
    devices: [],
    activeId: null,
    profiles: new Map(),
    lang: "ru",
    monitored: new Set(),
    deviceHats: new Map(),
    keyDownTimes: new Map(),
    input: { keys: {}, axes: {} },
    led: { enabled: true, pattern: "static", brightness: 70, color: "#19e619" },
    test: { mode: "buttons", axis: "left" },
    inputPermissionWarned: false,
    driver: null,
  };

  const root = document.documentElement;

  function defaultDeadzone() {
    return {
      kind: "circular",
      left: 12,
      right: 15,
      triggers: 8,
      curve: "linear",
      left_curve: 0,
      right_curve: 0,
    };
  }

  function defaultProfile(device) {
    return {
      device_id: device ? device.id : "",
      name: device ? device.name : "",
      model: device ? device.model : "",
      color: null,
      deadzone: defaultDeadzone(),
      calibration: {},
      led_mode: null,
      led_brightness: null,
      led_color: null,
    };
  }

  function normalizeProfile(profile, device) {
    const base = defaultProfile(device);
    const p = Object.assign({}, base, profile || {});
    p.deadzone = Object.assign({}, base.deadzone, (profile && profile.deadzone) || {});
    p.calibration = (profile && profile.calibration) || {};
    return p;
  }

  function activeDevice() {
    return state.devices.find((d) => d.id === state.activeId) || null;
  }

  function activeProfile() {
    const d = activeDevice();
    if (!d) return null;
    return normalizeProfile(state.profiles.get(d.id), d);
  }

  function themeKeyFor(device, profile) {
    if (!device) return "black";
    if (device.model === "elite-2") return "elite";
    const color = (profile && profile.color) || device.color || "carbon-black";
    return (DEVICE_COLORS[color] || DEVICE_COLORS["carbon-black"]).theme;
  }

  function colorLabelFor(device, profile) {
    if (!device) return "";
    if (device.model === "elite-2") return "Elite Black";
    const color = (profile && profile.color) || device.color || "carbon-black";
    return (DEVICE_COLORS[color] || DEVICE_COLORS["carbon-black"]).label;
  }

  function connLabel(conn) {
    if (conn === "bluetooth") return "📶 Bluetooth";
    if (conn === "dongle") return state.lang === "en" ? "🎮 Xbox Wireless Dongle" : "🎮 Донгл Xbox Wireless";
    return "🔌 USB";
  }

  function connShort(conn) {
    if (conn === "bluetooth") return "BT";
    if (conn === "dongle") return state.lang === "en" ? "Dongle" : "Донгл";
    return "USB";
  }

  function driverLabel(name) {
    return (state.lang === "en" ? "Driver: " : "Драйвер: ") + (name || "—");
  }

  function batteryLabel(device) {
    if (!device) return "🔋 —";
    const b = device.battery;
    if (!b) return "🔋 —";
    if (b.capacity != null) return "🔋 " + b.capacity + "%";
    if (b.level) return "🔋 " + b.level;
    return "🔋 —";
  }

  function batteryTabText(device) {
    const b = device.battery;
    const conn = connShort(device.connection);
    if (b && b.capacity != null) return b.capacity + "% · " + conn;
    if (b && b.level) return b.level + " · " + conn;
    return conn;
  }

  function ledPatternLabel(pattern) {
    const map = { static: "статичная", pulse: "пульсация", blink: "мигание", rotate: "вращение" };
    return t(map[pattern] || "статичная");
  }

  function ledModeNumber() {
    if (!state.led.enabled) return 0;
    switch (state.led.pattern) {
      case "pulse":
        return 8;
      case "blink":
        return 2;
      case "rotate":
        return 9;
      default:
        return 1;
    }
  }

  function patternFromMode(mode) {
    if (mode === 8) return "pulse";
    if ([2, 3, 4].includes(mode)) return "blink";
    if (mode === 9) return "rotate";
    return "static";
  }

  function loadLedFromProfile(profile, device) {
    if (profile && profile.led_mode != null) {
      state.led.enabled = profile.led_mode !== 0;
      state.led.pattern = patternFromMode(profile.led_mode);
    } else if (device && device.led && device.led.mode != null) {
      state.led.enabled = device.led.mode !== 0;
      state.led.pattern = patternFromMode(device.led.mode);
    } else {
      state.led.enabled = true;
      state.led.pattern = "static";
    }
    if (profile && profile.led_brightness != null) {
      state.led.brightness = profile.led_brightness;
    } else if (device && device.led && device.led.brightness != null) {
      const max = (device.led.max_brightness || 50) || 1;
      state.led.brightness = Math.round((device.led.brightness / max) * 100);
    } else {
      state.led.brightness = 70;
    }
    state.led.color = (profile && profile.led_color) || "#19e619";
    syncLedControls();
  }

  function syncLedControls() {
    const bright = $("ledBright");
    if (bright) {
      bright.value = state.led.brightness;
      $("ledBrightVal").textContent = state.led.brightness + "%";
    }
    const pattern = $("ledPattern");
    if (pattern) pattern.value = state.led.pattern;
    const color = $("ledColorInput");
    if (color) color.value = state.led.color;
    document.querySelectorAll("#ledModeSeg button").forEach((b) => {
      b.classList.toggle("active", (b.dataset.led === "on") === state.led.enabled);
    });
    applyLedVisual();
  }

  function applyLedVisual() {
    const opacity = state.led.enabled ? Math.max(0.15, state.led.brightness / 100) : 0;
    root.style.setProperty("--led-opacity", opacity);
    root.style.setProperty("--led-color", state.led.color);
    const badge = $("ledBadge");
    if (badge) badge.classList.toggle("led-on", state.led.enabled);
    const text = $("ledText");
    if (text) {
      text.textContent = state.led.enabled
        ? `Guide: ${state.led.brightness}% · ${ledPatternLabel(state.led.pattern)}`
        : `Guide: ${t("выкл")}`;
    }
  }

  /* ==================== DEVICE POLLING / TABS ==================== */
  async function refreshDevices() {
    let devices = [];
    try {
      devices = await call("list_devices");
    } catch (e) {
      devices = [];
    }
    const prevActive = state.activeId;
    state.devices = devices;
    if (devices.length) {
      if (!devices.some((d) => d.id === state.activeId)) state.activeId = devices[0].id;
      for (const d of devices) {
        if (!state.profiles.has(d.id)) {
          try {
            state.profiles.set(d.id, normalizeProfile(await call("get_profile", { deviceId: d.id }), d));
          } catch (e) {
            state.profiles.set(d.id, defaultProfile(d));
          }
        }
      }
    } else {
      state.activeId = null;
    }
    if (prevActive !== state.activeId) state.input = { keys: {}, axes: {} };
    renderTabs();
    applyActive();
    syncMonitors();

    if (
      !state.devices.length &&
      !["home", "settings", "about"].includes(currentViewName())
    ) {
      openView("home");
    }
  }

  function setHomeEmpty(empty) {
    const home = $("view-home");
    if (home) home.dataset.empty = empty ? "true" : "false";
    const tabs = $("ctrlTabs");
    if (tabs) tabs.hidden = empty;
  }

  function renderTabs() {
    const wrap = $("ctrlTabs");
    if (!wrap) return;
    wrap.hidden = state.devices.length === 0;
    if (state.devices.length) {
      wrap.innerHTML = state.devices
        .map((d) => {
          const themeKey = themeKeyFor(d, normalizeProfile(state.profiles.get(d.id), d));
          const color = d.model === "elite-2" ? "elite" : themeKey;
          const dot = color === "elite" ? "#101113" : (DEVICE_COLORS[(normalizeProfile(state.profiles.get(d.id), d).color) || d.color] || DEVICE_COLORS["carbon-black"]).dot;
          return `<button class="ctrl-tab${d.id === state.activeId ? " active" : ""}" data-ctrl="${escapeHtml(d.id)}">
            <span class="tab-dot" style="--dot:${dot}"></span>
            <span>${escapeHtml(colorLabelFor(d, normalizeProfile(state.profiles.get(d.id), d)))}</span>
            <span class="tab-meta">${escapeHtml(batteryTabText(d))}</span>
          </button>`;
        })
        .join("");
    } else {
      wrap.innerHTML = "";
    }
  }

  function selectController(key) {
    if (!state.devices.some((d) => d.id === key)) return;
    state.activeId = key;
    state.input = { keys: {}, axes: {} };
    applyActive();
    renderTabs();
    syncMonitors();
    loadActiveProfileToUI();
  }

  function applyActive() {
    const device = activeDevice();
    if (!device) {
      setHomeEmpty(true);
      document.querySelectorAll(".ctrl-tab").forEach((tab) => tab.classList.remove("active"));
      document.querySelectorAll("#controllerColorSwatches .swatch, #homeColorSwatches .swatch").forEach((sw) => sw.classList.remove("active"));
      return;
    }
    setHomeEmpty(false);
    const profile = normalizeProfile(state.profiles.get(device.id), device);
    const themeKey = themeKeyFor(device, profile);
    const theme = CONTROLLERS[themeKey] || CONTROLLERS.black;
    Object.entries(theme.vars).forEach(([k, v]) => root.style.setProperty(k, v));

    const padImg = $("padRender");
    if (padImg) {
      padImg.src = PAD_IMAGES[themeKey] || PAD_IMAGES.black;
      padImg.alt = "Pad render: " + colorLabelFor(device, profile);
    }
    const testPadImg = $("testPadImg");
    if (testPadImg) testPadImg.src = PAD_IMAGES[themeKey] || PAD_IMAGES.black;

    $("padTitle").textContent = device.name;
    $("colorBadge").textContent = colorLabelFor(device, profile);
    $("connBadge").textContent = connLabel(device.connection);
    $("drvBadge").textContent = driverLabel(device.driver);
    $("batteryBadge").textContent = batteryLabel(device);

    loadLedFromProfile(profile, device);
    syncLedControls();
    const colorRow = $("ledColorRow");
    if (colorRow) colorRow.style.display = device.model === "elite-2" ? "" : "none";

    document.querySelectorAll(".ctrl-tab").forEach((tab) => {
      tab.classList.toggle("active", tab.dataset.ctrl === device.id);
    });
    document.querySelectorAll("#controllerColorSwatches .swatch, #homeColorSwatches .swatch").forEach((sw) => {
      sw.classList.toggle("active", sw.dataset.ctrlColor === themeKey);
    });

    syncDeadzoneControls(profile);
    updateTestOverlay();
    updateTestAxisPanel();
  }

  function loadActiveProfileToUI() {
    const device = activeDevice();
    if (!device) {
      syncLedControls();
      return;
    }
    const profile = normalizeProfile(state.profiles.get(device.id), device);
    loadLedFromProfile(profile, device);
    syncDeadzoneControls(profile);
    refreshFirmware();
  }

  /* ==================== INPUT MONITOR ==================== */
  function resetInputState() {
    state.input = { keys: {}, axes: {} };
    const axisLog = $("axisLog");
    if (axisLog) axisLog.textContent = "LX: 0% · LY: 0% · RX: 0% · RY: 0% · LT: 0% · RT: 0%";
    updateTestOverlay();
    updateTestAxisPanel();
  }

  async function syncMonitors() {
    if (!hasTauri) {
      state.monitored.clear();
      return;
    }
    const wanted = new Set(state.devices.map((d) => d.id));
    for (const id of [...state.monitored]) {
      if (!wanted.has(id)) {
        state.monitored.delete(id);
        state.deviceHats.delete(id);
        try {
          await call("stop_input", { deviceId: id });
        } catch (e) {}
      }
    }
    for (const id of wanted) {
      if (!state.monitored.has(id)) {
        try {
          await call("start_input", { deviceId: id });
          state.monitored.add(id);
          state.inputPermissionWarned = false;
        } catch (e) {
          // Не пытаемся бесконечно перезапускать недоступное устройство.
          state.monitored.add(id);
          if (!state.inputPermissionWarned) {
            state.inputPermissionWarned = true;
            toast(errText(e), true);
          }
        }
      }
    }
  }

  function currentViewName() {
    const view = document.querySelector(".view.active");
    return view ? view.id.replace(/^view-/, "") : "home";
  }

  function viewFocusables() {
    // Фокус должен доходить не только до содержимого активного экрана, но и
    // до верхней панели, вкладок геймпадов и нижней навигации.
    return Array.from(
      document.querySelectorAll(
        'button:not([disabled]), a[href], input:not([disabled]), select:not([disabled]), [tabindex]'
      )
    ).filter((el) => el.offsetParent !== null && !el.closest("[hidden]"));
  }

  function markGamepadFocus(el) {
    document.querySelectorAll(".gamepad-focus").forEach((node) => node.classList.remove("gamepad-focus"));
    if (el && typeof el.classList !== "undefined") el.classList.add("gamepad-focus");
  }

  function moveFocusSpatial(direction) {
    const items = viewFocusables();
    if (!items.length) return;
    const current = document.activeElement;
    if (!items.includes(current)) {
      items[0].focus();
      markGamepadFocus(items[0]);
      items[0].scrollIntoView({ block: "nearest", inline: "nearest" });
      return;
    }
    const cr = current.getBoundingClientRect();
    const cx = cr.left + cr.width / 2;
    const cy = cr.top + cr.height / 2;
    let best = null;
    let bestScore = Infinity;
    for (const el of items) {
      if (el === current) continue;
      const r = el.getBoundingClientRect();
      if (r.width === 0 || r.height === 0) continue;
      const ex = r.left + r.width / 2;
      const ey = r.top + r.height / 2;
      const dx = ex - cx;
      const dy = ey - cy;
      let primary;
      let secondary;
      if (direction === "down") {
        if (dy <= 8) continue;
        primary = dy;
        secondary = Math.abs(dx);
      } else if (direction === "up") {
        if (dy >= -8) continue;
        primary = -dy;
        secondary = Math.abs(dx);
      } else if (direction === "right") {
        if (dx <= 8) continue;
        primary = dx;
        secondary = Math.abs(dy);
      } else {
        if (dx >= -8) continue;
        primary = -dx;
        secondary = Math.abs(dy);
      }
      // Сильно штрафуем за уход в сторону: вниз/вверх должны вести
      // в элемент под/над текущим, а не по DOM-порядку.
      const score = primary + secondary * 3.0;
      if (score < bestScore) {
        bestScore = score;
        best = el;
      }
    }
    if (best) {
      best.focus();
      markGamepadFocus(best);
      best.scrollIntoView({ block: "nearest", inline: "nearest" });
    }
  }

  function adjustRange(el, direction) {
    const min = parseFloat(el.min || "0");
    const max = parseFloat(el.max || "100");
    const step = Math.max(1, Math.round((max - min) / 50));
    const cur = parseFloat(el.value || "0");
    const next = Math.max(min, Math.min(max, cur + (direction === "right" ? step : -step)));
    if (next !== cur) {
      el.value = String(next);
      el.dispatchEvent(new Event("input", { bubbles: true }));
      el.dispatchEvent(new Event("change", { bubbles: true }));
    }
    return true;
  }

  function adjustSelect(el, direction) {
    if (!el.options || !el.options.length) return true;
    const idx = el.selectedIndex + (direction === "right" ? 1 : -1);
    el.selectedIndex = (idx + el.options.length) % el.options.length;
    el.dispatchEvent(new Event("change", { bubbles: true }));
    return true;
  }

  function adjustColor(el, direction) {
    const m = /^#([0-9a-f]{6})$/i.exec(el.value || "");
    if (!m) return true;
    const n = parseInt(m[1], 16);
    let r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
    const R = r / 255, G = g / 255, B = b / 255;
    const mx = Math.max(R, G, B), mn = Math.min(R, G, B);
    const l = (mx + mn) / 2;
    let h = 0, sat = 0;
    if (mx !== mn) {
      const d = mx - mn;
      sat = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn);
      if (mx === R) h = ((G - B) / d + (G < B ? 6 : 0)) / 6;
      else if (mx === G) h = ((B - R) / d + 2) / 6;
      else h = ((R - G) / d + 4) / 6;
    }
    h = (h + (direction === "right" ? 1 : -1) / 24 + 1) % 1;
    const hue = (p, q, t) => {
      if (t < 0) t += 1;
      if (t > 1) t -= 1;
      if (t < 1 / 6) return p + (q - p) * 6 * t;
      if (t < 1 / 2) return q;
      if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6;
      return p;
    };
    let nr, ng, nb;
    if (sat === 0) {
      nr = ng = nb = l;
    } else {
      const q = l < 0.5 ? l * (1 + sat) : l + sat - l * sat;
      const p = 2 * l - q;
      nr = hue(p, q, h + 1 / 3);
      ng = hue(p, q, h);
      nb = hue(p, q, h - 1 / 3);
    }
    const toHex = (v) => Math.round(v * 255).toString(16).padStart(2, "0");
    el.value = "#" + toHex(nr) + toHex(ng) + toHex(nb);
    el.dispatchEvent(new Event("input", { bubbles: true }));
    el.dispatchEvent(new Event("change", { bubbles: true }));
    return true;
  }

  function handleHatNavigation(code, value, prevValue, isActive) {
    const view = currentViewName();
    // На экране теста активный контроллер проверяется целиком, его D-Pad
    // не должен уводить фокус. Любой другой контроллер навигацией управляет.
    if (isActive && view === "test") return false;
    if (value === prevValue || value === 0) return false;
    const direction =
      code === "ABS_HAT0Y" ? (value > 0 ? "down" : "up") : (value > 0 ? "right" : "left");
    const ae = document.activeElement;
    if ((direction === "left" || direction === "right") && ae) {
      if (ae.tagName === "INPUT" && ae.type === "range") return adjustRange(ae, direction);
      if (ae.tagName === "INPUT" && ae.type === "color") return adjustColor(ae, direction);
      if (ae.tagName === "SELECT") return adjustSelect(ae, direction);
    }
    moveFocusSpatial(direction);
    return true;
  }

  function gamepadNavigate(code, value, down, isActive) {
    if (!down) return false;
    const view = currentViewName();
    if (isActive && view === "test") return false;

    if (code === "BTN_TL" || code === "BTN_TR") {
      if (state.devices.length > 1) {
        const idx = state.devices.findIndex((d) => d.id === state.activeId);
        const dir = code === "BTN_TR" ? 1 : -1;
        const next = state.devices[(idx + dir + state.devices.length) % state.devices.length];
        if (next) selectController(next.id);
        return true;
      }
    }
    if (code === "BTN_EAST") {
      openView("home");
      return true;
    }
    if (code === "BTN_START") {
      openView("settings");
      return true;
    }
    if (code === "BTN_SOUTH") {
      const active = document.activeElement;
      if (active && active !== document.body && typeof active.click === "function") {
        active.click();
        return true;
      }
    }
    return false;
  }

  function onPadInput(payload) {
    if (!payload) return;
    const { device_id: deviceId, kind, code, value } = payload;
    const isActive = deviceId === state.activeId;

    if (kind === "key") {
      const down = value !== 0;
      const keyId = deviceId + ":" + code;
      const view = currentViewName();
      const activeTest = isActive && view === "test";
      if (isActive) state.input.keys[code] = down;

      if (!activeTest) {
        if (gamepadNavigate(code, value, down, isActive)) return;
        if (isActive) {
          updateTestLog(code, down);
          updateTestOverlay();
        }
        return;
      }

      // Активный контроллер на экране теста проверяется целиком. Долгое
      // удержание B / Start позволяет выйти или открыть настройки, не
      // отбирая короткое нажатие у теста кнопок.
      if (down) {
        state.keyDownTimes.set(keyId, performance.now());
      } else {
        const t0 = state.keyDownTimes.get(keyId) || 0;
        state.keyDownTimes.delete(keyId);
        if (t0 && performance.now() - t0 > 900) {
          if (code === "BTN_EAST") {
            openView("home");
            return;
          }
          if (code === "BTN_START") {
            openView("settings");
            return;
          }
        }
      }
      updateTestLog(code, down);
      updateTestOverlay();
      return;
    }

    // Оси / D-Pad
    const view = currentViewName();
    let prev = 0;
    if (code === "ABS_HAT0X" || code === "ABS_HAT0Y") {
      const hats = state.deviceHats.get(deviceId) || { x: 0, y: 0 };
      prev = code === "ABS_HAT0X" ? hats.x : hats.y;
      if (code === "ABS_HAT0X") hats.x = value;
      else hats.y = value;
      state.deviceHats.set(deviceId, hats);
    } else if (isActive) {
      prev = state.input.axes[code] || 0;
    }

    if (isActive) {
      state.input.axes[code] = value;
      updateSticksFromInput();
      updateAxesLog();
      updateTestOverlay();
      updateTestAxisPanel();
    }

    if (code === "ABS_HAT0X" || code === "ABS_HAT0Y") {
      handleHatNavigation(code, value, prev, isActive);
    }
  }

  function onPadInputError(payload) {
    if (!payload) return;
    if (!state.inputPermissionWarned) {
      state.inputPermissionWarned = true;
      toast(payload.message || "Нет доступа к /dev/input", true);
    }
  }

  function axisMax(code) {
    const d = activeDevice();
    const v = d && d.axis_max ? d.axis_max[code] : null;
    if (v) return v;
    if (code === "ABS_Z" || code === "ABS_RZ") return 1023;
    if (code === "ABS_HAT0X" || code === "ABS_HAT0Y") return 1;
    return 32767;
  }

  function stickNorm(code) {
    const raw = state.input.axes[code] || 0;
    const max = axisMax(code) || 32767;
    return Math.max(-1, Math.min(1, raw / max));
  }

  function triggerPercent(code) {
    const raw = state.input.axes[code] || 0;
    const max = axisMax(code) || 1023;
    return Math.max(0, Math.min(100, Math.round((raw / max) * 100)));
  }

  function updateSticksFromInput() {
    // evdev: ABS_X отрицательный влево, ABS_Y положительный вниз.
    // Это проверено на реальном контроллере (xone, донгл).
    const lx = stickNorm("ABS_X") * 100;
    const ly = stickNorm("ABS_Y") * 100;
    const rx = stickNorm("ABS_RX") * 100;
    const ry = stickNorm("ABS_RY") * 100;
    const setSlider = (id, value) => {
      const el = $(id);
      if (el) el.value = Math.round(value);
    };
    setSlider("lsx", lx);
    setSlider("lsy", ly);
    setSlider("rsx", rx);
    setSlider("rsy", ry);
    updateStick("leftStickDot", lx, ly);
    updateStick("rightStickDot", rx, ry);
  }

  function updateAxesLog() {
    const log = $("axisLog");
    if (!log) return;
    const fmt = (v) => Math.round(v * 100) + "%";
    log.textContent =
      "LX: " + fmt(stickNorm("ABS_X")) + " · LY: " + fmt(stickNorm("ABS_Y")) +
      " · RX: " + fmt(stickNorm("ABS_RX")) + " · RY: " + fmt(stickNorm("ABS_RY")) +
      " · LT: " + triggerPercent("ABS_Z") + "% · RT: " + triggerPercent("ABS_RZ") + "%";
  }

  /* ==================== TEST SCREEN ==================== */
  const CODE_LABEL = {
    BTN_SOUTH: "A", BTN_EAST: "B", BTN_WEST: "X", BTN_NORTH: "Y",
    BTN_TL: "LB", BTN_TR: "RB", BTN_SELECT: "View", BTN_START: "Menu",
    KEY_RECORD: "Share", BTN_MODE: "Guide", BTN_THUMBL: "LS", BTN_THUMBR: "RS",
    "hat-up": "D-Pad ↑", "hat-down": "D-Pad ↓", "hat-left": "D-Pad ←", "hat-right": "D-Pad →",
    BTN_TRIGGER_HAPPY5: "P1", BTN_TRIGGER_HAPPY6: "P2",
    BTN_TRIGGER_HAPPY7: "P3", BTN_TRIGGER_HAPPY8: "P4",
    ABS_Z: "LT", ABS_RZ: "RT",
  };

  // Позиции в пикселях исходного рендера 1120×700.
  const PAD_HOTSPOTS = [
    { code: "BTN_SOUTH", left: 755, top: 310, w: 74, h: 74 },
    { code: "BTN_EAST", left: 812, top: 258, w: 74, h: 74 },
    { code: "BTN_WEST", left: 700, top: 258, w: 74, h: 74 },
    { code: "BTN_NORTH", left: 755, top: 210, w: 74, h: 74 },
    { code: "BTN_MODE", left: 560, top: 180, w: 78, h: 78 },
    { code: "BTN_SELECT", left: 500, top: 258, w: 46, h: 46 },
    { code: "BTN_START", left: 618, top: 258, w: 46, h: 46 },
    { code: "KEY_RECORD", left: 560, top: 300, w: 46, h: 34 },
    { code: "BTN_TL", left: 382, top: 122, w: 150, h: 50 },
    { code: "BTN_TR", left: 700, top: 122, w: 150, h: 50 },
    { code: "ABS_Z", left: 310, top: 148, w: 90, h: 42, trigger: true },
    { code: "ABS_RZ", left: 812, top: 148, w: 90, h: 42, trigger: true },
    { code: "hat-up", left: 450, top: 360, w: 42, h: 42 },
    { code: "hat-down", left: 450, top: 410, w: 42, h: 42 },
    { code: "hat-left", left: 426, top: 385, w: 42, h: 42 },
    { code: "hat-right", left: 474, top: 385, w: 42, h: 42 },
    { code: "BTN_THUMBL", left: 355, top: 245, w: 46, h: 46 },
    { code: "BTN_THUMBR", left: 662, top: 385, w: 46, h: 46 },
    { code: "left-stick", left: 355, top: 245, w: 112, h: 112, stick: "left" },
    { code: "right-stick", left: 662, top: 385, w: 112, h: 112, stick: "right" },
  ];

  const STICK_CENTERS = {
    left: { left: 355 / 1120 * 100, top: 245 / 700 * 100 },
    right: { left: 662 / 1120 * 100, top: 385 / 700 * 100 },
  };

  function pctX(px) { return (px / 1120) * 100 + "%"; }
  function pctY(px) { return (px / 700) * 100 + "%"; }

  function buildTestOverlay() {
    const overlay = $("padTestOverlay");
    if (!overlay) return;
    overlay.innerHTML = "";
    PAD_HOTSPOTS.forEach((h) => {
      const el = document.createElement("div");
      el.className = "pad-hotspot" + (h.trigger ? " trigger" : "");
      el.dataset.code = h.code;
      el.style.left = pctX(h.left);
      el.style.top = pctY(h.top);
      el.style.width = pctX(h.w);
      el.style.height = pctY(h.h);
      overlay.appendChild(el);
    });
    ["left", "right"].forEach((side) => {
      const el = document.createElement("div");
      el.className = "pad-cursor";
      el.id = "padCursor" + (side === "left" ? "Left" : "Right");
      el.style.left = STICK_CENTERS[side].left + "%";
      el.style.top = STICK_CENTERS[side].top + "%";
      overlay.appendChild(el);
    });
  }

  function setHotspotActive(code, active) {
    document.querySelectorAll(`#padTestOverlay .pad-hotspot[data-code="${code}"]`).forEach((el) => {
      el.classList.toggle("active", !!active);
    });
  }

  function updateTestOverlay() {
    const overlay = $("padTestOverlay");
    if (!overlay) return;
    // Кнопки
    const keys = state.input.keys;
    ["BTN_SOUTH", "BTN_EAST", "BTN_WEST", "BTN_NORTH", "BTN_TL", "BTN_TR",
     "BTN_SELECT", "BTN_START", "KEY_RECORD", "BTN_MODE", "BTN_THUMBL", "BTN_THUMBR"
    ].forEach((code) => setHotspotActive(code, keys[code]));
    // Триггеры
    setHotspotActive("ABS_Z", triggerPercent("ABS_Z") > 3 || keys.ABS_Z);
    setHotspotActive("ABS_RZ", triggerPercent("ABS_RZ") > 3 || keys.ABS_RZ);
    // D-Pad
    const hx = state.input.axes["ABS_HAT0X"] || 0;
    const hy = state.input.axes["ABS_HAT0Y"] || 0;
    setHotspotActive("hat-left", hx < 0);
    setHotspotActive("hat-right", hx > 0);
    setHotspotActive("hat-up", hy < 0);
    setHotspotActive("hat-down", hy > 0);
    // Стики: подсвечиваем при отклонении
    const lx = stickNorm("ABS_X"), ly = stickNorm("ABS_Y");
    const rx = stickNorm("ABS_RX"), ry = stickNorm("ABS_RY");
    setHotspotActive("left-stick", Math.hypot(lx, ly) > 0.18);
    setHotspotActive("right-stick", Math.hypot(rx, ry) > 0.18);

    const setCursor = (id, base, x, y) => {
      const el = $(id);
      if (!el) return;
      el.style.left = base.left + x * 3.6 + "%";
      el.style.top = base.top + y * 5.6 + "%";
    };
    setCursor("padCursorLeft", STICK_CENTERS.left, lx, ly);
    setCursor("padCursorRight", STICK_CENTERS.right, rx, ry);

    // Выделение выбранной оси в режиме «Стики и триггеры»
    overlay.querySelectorAll(".pad-hotspot.selected").forEach((el) => el.classList.remove("selected"));
    document.querySelectorAll(".pad-cursor.selected").forEach((el) => el.classList.remove("selected"));
    if (state.test.mode === "axes") {
      const axis = state.test.axis;
      if (axis === "left") {
        const el = overlay.querySelector('.pad-hotspot[data-code="left-stick"]');
        if (el) el.classList.add("selected");
        const c = $("padCursorLeft"); if (c) c.classList.add("selected");
      } else if (axis === "right") {
        const el = overlay.querySelector('.pad-hotspot[data-code="right-stick"]');
        if (el) el.classList.add("selected");
        const c = $("padCursorRight"); if (c) c.classList.add("selected");
      } else if (axis === "lt") {
        setHotspotActive("ABS_Z", true);
      } else if (axis === "rt") {
        setHotspotActive("ABS_RZ", true);
      }
    }
  }

  function updateTestAxisPanel() {
    const panel = $("testAxesPanel");
    if (!panel || panel.hidden) return;
    const axis = state.test.axis;
    const stickViz = $("testStickViz");
    const triggerViz = $("testTriggerViz");
    const values = $("axisLog");
    if (axis === "left" || axis === "right") {
      if (stickViz) stickViz.hidden = false;
      if (triggerViz) triggerViz.hidden = true;
      const x = stickNorm(axis === "left" ? "ABS_X" : "ABS_RX");
      const y = stickNorm(axis === "left" ? "ABS_Y" : "ABS_RY");
      updateStick("testStickDot", x * 100, y * 100);
      const rx = state.input.axes[axis === "left" ? "ABS_X" : "ABS_RX"] || 0;
      const ry = state.input.axes[axis === "left" ? "ABS_Y" : "ABS_RY"] || 0;
      if (values) {
        values.textContent =
          (axis === "left" ? (state.lang === "en" ? "Left stick" : "Левый стик") : (state.lang === "en" ? "Right stick" : "Правый стик")) +
          `: X ${Math.round(x * 100)}% · Y ${Math.round(y * 100)}% (raw ${rx}, ${ry})`;
      }
    } else {
      if (stickViz) stickViz.hidden = true;
      if (triggerViz) triggerViz.hidden = false;
      const code = axis === "lt" ? "ABS_Z" : "ABS_RZ";
      const pct = triggerPercent(code);
      const fill = $("testTriggerFill");
      if (fill) fill.style.width = pct + "%";
      const raw = state.input.axes[code] || 0;
      const max = axisMax(code) || 1023;
      if (values) {
        values.textContent =
          (axis === "lt" ? "LT" : "RT") + `: ${pct}% (raw ${raw} / ${max})`;
      }
    }
  }

  function setTestMode(mode) {
    state.test.mode = mode;
    document.querySelectorAll("#testModeSeg button").forEach((b) => {
      b.classList.toggle("active", b.dataset.testMode === mode);
    });
    const panel = $("testAxesPanel");
    if (panel) panel.hidden = mode !== "axes";
    updateTestOverlay();
    updateTestAxisPanel();
  }

  function setTestAxis(axis) {
    state.test.axis = axis;
    document.querySelectorAll("#testAxisSeg button").forEach((b) => {
      b.classList.toggle("active", b.dataset.axis === axis);
    });
    updateTestOverlay();
    updateTestAxisPanel();
  }

  function updateTestLog(code, down) {
    const log = $("testLog");
    if (!log) return;
    const label = CODE_LABEL[code] || code;
    log.textContent =
      (state.lang === "en" ? "Last event: " : "Последнее событие: ") +
      label +
      (down ? (state.lang === "en" ? " (pressed)" : " (нажато)") : (state.lang === "en" ? " (released)" : " (отпущено)"));
  }

  /* ==================== CALIBRATION ==================== */
  function updateStick(dotId, x, y) {
    const dot = $(dotId);
    if (!dot) return;
    dot.style.transform = `translate(calc(-50% + ${x * 0.34}px), calc(-50% + ${y * 0.34}px))`;
  }

  function bindCalibrationSliders() {
    ["lsx", "lsy"].forEach((id) => {
      $(id).addEventListener("input", () => {
        updateStick("leftStickDot", +$("lsx").value, +$("lsy").value);
      });
    });
    ["rsx", "rsy"].forEach((id) => {
      $(id).addEventListener("input", () => {
        updateStick("rightStickDot", +$("rsx").value, +$("rsy").value);
      });
    });
  }

  async function autoCalibrate() {
    const device = activeDevice();
    const btn = $("autoCalibBtn");
    const result = $("calibResult");
    if (!device || !hasTauri) {
      result.textContent = "Рассчитано по джиттеру: L 8% / R 11% (1.5× макс. отклонения) — сохранено (демо)";
      $("dzLeft").value = 8;
      $("dzRight").value = 11;
      updateDzVisual();
      return;
    }
    btn.disabled = true;
    result.textContent = t("Калибровка… не двигайте стики");
    try {
      const res = await call("calibrate", { deviceId: device.id, durationMs: 2500 });
      const profile = normalizeProfile(state.profiles.get(device.id), device);
      profile.calibration = res.calibration;
      profile.deadzone.left = res.left_deadzone;
      profile.deadzone.right = res.right_deadzone;
      profile.deadzone.triggers = res.trigger_deadzone;
      state.profiles.set(device.id, profile);
      result.textContent =
        (state.lang === "en" ? "Calculated from jitter: " : "Рассчитано по джиттеру: ") +
        `L ${res.left_deadzone}% / R ${res.right_deadzone}% / LT-RT ${res.trigger_deadzone}%` +
        (state.lang === "en" ? " — saved" : " — сохранено");
      $("dzLeft").value = res.left_deadzone;
      $("dzRight").value = res.right_deadzone;
      $("dzTrig").value = res.trigger_deadzone;
      updateDzVisual();
    } catch (e) {
      result.textContent = errText(e);
      toast(errText(e), true);
    } finally {
      btn.disabled = false;
    }
  }

  async function resetCalibration() {
    const device = activeDevice();
    if (!device) {
      $("calibResult").textContent = "Мёртвая зона: ещё не рассчитана";
      return;
    }
    const profile = normalizeProfile(state.profiles.get(device.id), device);
    profile.calibration = {};
    profile.deadzone = defaultDeadzone();
    state.profiles.set(device.id, profile);
    try {
      await call("save_profile", { profile });
    } catch (e) {}
    syncDeadzoneControls(profile);
    $("calibResult").textContent = state.lang === "en" ? "Reset to defaults" : "Сброшено к заводским значениям";
  }

  /* ==================== DEAD ZONES ==================== */
  function shapeToKind(shape) {
    return shape === "circle" ? "circular" : shape;
  }
  function kindToShape(kind) {
    return kind === "circular" ? "circle" : kind;
  }

  function updateDzVisual() {
    const l = +$("dzLeft").value;
    const r = +$("dzRight").value;
    const tr = +$("dzTrig").value;
    $("dzLeftVal").textContent = l + "%";
    $("dzRightVal").textContent = r + "%";
    $("dzTrigVal").textContent = tr + "%";
    const ring = $("dzRing");
    if (ring) ring.style.setProperty("--dz", Math.max(l, r) + "%");
  }

  function syncDeadzoneControls(profile) {
    if (!profile) return;
    const dz = profile.deadzone || defaultDeadzone();
    $("dzLeft").value = dz.left;
    $("dzRight").value = dz.right;
    $("dzTrig").value = dz.triggers;
    const curve = $("dzCurve");
    if (curve) curve.value = dz.curve || "linear";
    const shape = kindToShape(dz.kind || "circular");
    document.querySelectorAll("#dzShapeSeg button").forEach((b) => {
      b.classList.toggle("active", b.dataset.shape === shape);
    });
    updateDzVisual();
  }

  function updateDeadzoneFromControls() {
    const device = activeDevice();
    if (!device) {
      updateDzVisual();
      return;
    }
    const profile = normalizeProfile(state.profiles.get(device.id), device);
    const kind = shapeToKind(
      (document.querySelector("#dzShapeSeg button.active") || { dataset: { shape: "circle" } }).dataset.shape
    );
    const curve = ($("dzCurve") && $("dzCurve").value) || "linear";
    profile.deadzone = Object.assign(profile.deadzone, {
      left: +$("dzLeft").value,
      right: +$("dzRight").value,
      triggers: +$("dzTrig").value,
      kind,
      curve,
      left_curve: curve === "exponential" ? 0.6 : curve === "spline" ? 0.35 : 0,
      right_curve: curve === "exponential" ? 0.6 : curve === "spline" ? 0.35 : 0,
    });
    state.profiles.set(device.id, profile);
    updateDzVisual();
    saveProfileDebounced(device.id);
  }

  const profileSaveTimers = new Map();
  function saveProfileDebounced(deviceId) {
    clearTimeout(profileSaveTimers.get(deviceId));
    profileSaveTimers.set(
      deviceId,
      setTimeout(async () => {
        const device = activeDevice();
        if (!device) return;
        const profile = normalizeProfile(state.profiles.get(deviceId), device);
        try {
          const saved = await call("save_profile", { profile });
          state.profiles.set(deviceId, normalizeProfile(saved, device));
        } catch (e) {
          // silent for slider drag
        }
      }, 250)
    );
  }

  async function applyDeadzone() {
    const device = activeDevice();
    const status = $("dzStatus");
    if (!device) {
      status.textContent = state.lang === "en" ? "No controller connected (demo mode)." : "Геймпад не подключён (демо-режим).";
      return;
    }
    const profile = normalizeProfile(state.profiles.get(device.id), device);
    try {
      const saved = await call("save_profile", { profile });
      const res = await call("apply_deadzone", { profile: saved });
      status.textContent = res.message || (res.applied ? "Applied" : "Saved");
    } catch (e) {
      status.textContent = errText(e);
      toast(errText(e), true);
    }
  }

  async function resetDeadzone() {
    const device = activeDevice();
    if (!device) {
      $("dzLeft").value = 12;
      $("dzRight").value = 15;
      $("dzTrig").value = 8;
      updateDzVisual();
      return;
    }
    const profile = normalizeProfile(state.profiles.get(device.id), device);
    profile.deadzone = defaultDeadzone();
    state.profiles.set(device.id, profile);
    syncDeadzoneControls(profile);
    try {
      await call("save_profile", { profile });
    } catch (e) {}
  }

  /* ==================== LED ==================== */
  let ledDebounce = null;
  async function pushLed() {
    applyLedVisual();
    const device = activeDevice();
    if (!device || !hasTauri) return;
    const mode = ledModeNumber();
    const brightness = state.led.brightness;
    try {
      await call("set_led", { deviceId: device.id, mode, brightness });
    } catch (e) {
      toast(errText(e), true);
    }
    const profile = normalizeProfile(state.profiles.get(device.id), device);
    profile.led_mode = mode;
    profile.led_brightness = brightness;
    profile.led_color = state.led.color;
    state.profiles.set(device.id, profile);
  }

  /* ==================== FIRMWARE ==================== */
  async function refreshFirmware() {
    const device = activeDevice();
    const current = $("fwCurrent");
    const status = $("fwStatus");
    if (!device || !hasTauri) {
      if (current) current.textContent = "—";
      if (status) status.textContent = state.lang === "en" ? "Demo mode" : "Демо-режим";
      return;
    }
    try {
      const info = await call("firmware_info", { deviceId: device.id });
      current.textContent = t("Ревизия") + " " + info.current;
      const btn = $("fwUpdateBtn");
      if (btn) btn.disabled = !(info.usb && info.tool_available);
      if (!info.usb) status.textContent = t("Обновление прошивки возможно только по USB");
      else if (!info.tool_available) status.textContent = t("xboxctl не установлен");
      else if (info.message) status.textContent = t("Версия прошивки") + ": " + info.message;
      else status.textContent = t("Готово к проверке обновлений");
    } catch (e) {
      status.textContent = errText(e);
    }
  }

  async function updateFirmware() {
    const device = activeDevice();
    const progress = $("fwProgress");
    const status = $("fwStatus");
    const btn = $("fwUpdateBtn");
    if (!device || !hasTauri) {
      let v = 0;
      status.textContent = state.lang === "en" ? "Checking updates (demo)…" : "Проверка обновлений (демо)…";
      const timer = setInterval(() => {
        v += 10;
        progress.style.width = v + "%";
        if (v >= 100) {
          clearInterval(timer);
          status.textContent = state.lang === "en" ? "Firmware updated (demo)." : "Прошивка обновлена (демо).";
        }
      }, 200);
      return;
    }
    btn.disabled = true;
    progress.style.width = "10%";
    status.textContent = state.lang === "en" ? "Checking for updates…" : "Проверка обновлений…";
    try {
      const out = await call("update_firmware", { deviceId: device.id });
      progress.style.width = "100%";
      status.textContent = out || (state.lang === "en" ? "Firmware updated" : "Прошивка обновлена");
      refreshFirmware();
    } catch (e) {
      progress.style.width = "0%";
      status.textContent = errText(e);
      toast(errText(e), true);
    } finally {
      btn.disabled = false;
    }
  }

  /* ==================== DRIVER ==================== */
  async function refreshDriverStatus() {
    const el = $("driverStatusText");
    if (!el) return;
    if (!hasTauri) {
      el.textContent = state.lang === "en" ? "Browser demo" : "Демо-режим";
      return;
    }
    try {
      const status = await call("driver_status");
      state.driver = status;
      el.textContent = status.loaded
        ? t("Установлен") + " (" + status.modules.join(", ") + ")"
        : t("Не установлен");
      const mode = $("driverBatteryMode");
      if (mode) mode.textContent = status.loaded
        ? state.lang === "en" ? "Levels + % from driver" : "Уровни + % от драйвера"
        : state.lang === "en" ? "xone battery not available" : "Заряд от xone недоступен";
    } catch (e) {
      el.textContent = errText(e);
    }
  }

  async function runDriverInstall() {
    const progress = $("driverProgress");
    const step = $("driverStep");
    const steps = [
      "Запрос прав через polkit…",
      "Установка xone…",
      "Готово",
    ];
    let i = 0;
    const timer = setInterval(() => {
      if (i < steps.length) {
        step.textContent = t(steps[i]);
        progress.style.width = Math.round(((i + 1) / steps.length) * 85) + "%";
        i++;
      }
    }, 900);
    try {
      const result = await call("install_driver");
      clearInterval(timer);
      progress.style.width = "100%";
      step.textContent = result || t("Готово");
      refreshDriverStatus();
    } catch (e) {
      clearInterval(timer);
      step.textContent = errText(e);
      toast(errText(e), true);
    }
  }

  /* ==================== THEME / ACCENT ==================== */
  function setUiTheme(mode) {
    if (mode === "system") {
      const prefersLight = window.matchMedia && window.matchMedia("(prefers-color-scheme: light)").matches;
      document.documentElement.dataset.uiTheme = prefersLight ? "light" : "dark";
    } else {
      document.documentElement.dataset.uiTheme = mode;
    }
    document.querySelectorAll("#themeSeg button").forEach((b) => {
      b.classList.toggle("active", b.dataset.theme === mode);
    });
    try {
      localStorage.setItem("xpf-ui-theme", mode);
    } catch (e) {}
  }

  function hexToRgba(hex, alpha) {
    const h = hex.replace("#", "");
    const n = h.length === 3 ? h.split("").map((c) => c + c).join("") : h;
    const r = parseInt(n.slice(0, 2), 16), g = parseInt(n.slice(2, 4), 16), b = parseInt(n.slice(4, 6), 16);
    return `rgba(${r},${g},${b},${alpha})`;
  }

  function setAccent(name, customHex) {
    const rootEl = document.documentElement;
    if (name === "custom" && customHex) {
      rootEl.dataset.accent = "custom";
      rootEl.style.setProperty("--accent", customHex);
      rootEl.style.setProperty("--accent-strong", customHex);
      rootEl.style.setProperty("--accent-soft", hexToRgba(customHex, 0.15));
      rootEl.style.setProperty("--accent-glow", hexToRgba(customHex, 0.35));
      const label = $("accentHexLabel");
      if (label) label.textContent = customHex.toUpperCase();
      document.querySelectorAll("#accentSwatches .swatch").forEach((s) => s.classList.remove("active"));
    } else {
      rootEl.dataset.accent = name;
      rootEl.style.removeProperty("--accent");
      rootEl.style.removeProperty("--accent-strong");
      rootEl.style.removeProperty("--accent-soft");
      rootEl.style.removeProperty("--accent-glow");
      document.querySelectorAll("#accentSwatches .swatch").forEach((s) => {
        s.classList.toggle("active", s.dataset.accent === name);
      });
      const map = { green: "#19b319", blue: "#39a7ff", red: "#ff5a5f", violet: "#b565ff", amber: "#f59e0b" };
      const label = $("accentHexLabel");
      if (label) label.textContent = (map[name] || "#19b319").toUpperCase();
    }
  }

  /* ==================== TOAST ==================== */
  let toastTimer = null;
  function toast(message, isError) {
    let el = $("pfToast");
    if (!el) {
      el = document.createElement("div");
      el.id = "pfToast";
      el.style.cssText =
        "position:fixed;left:50%;bottom:26px;transform:translateX(-50%);max-width:78vw;padding:10px 16px;border-radius:10px;z-index:9999;font-size:13px;box-shadow:0 10px 30px rgba(0,0,0,.45);transition:opacity .2s;";
      document.body.appendChild(el);
    }
    el.style.background = isError ? "#5a1a1a" : "#1f2a1f";
    el.style.color = "#f3f4f6";
    el.style.border = "1px solid " + (isError ? "#a33" : "var(--accent)");
    el.textContent = message;
    el.style.opacity = "1";
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      el.style.opacity = "0";
      setTimeout(() => el.remove(), 300);
    }, 3500);
  }

  /* ==================== NAVIGATION / EVENTS ==================== */
  function openView(name) {
    document.querySelectorAll(".gamepad-focus").forEach((node) => node.classList.remove("gamepad-focus"));
    if (!["home", "settings", "about"].includes(name) && !activeDevice()) {
      toast(t("Нет подключённого геймпада"));
      name = "home";
    }
    document.querySelectorAll(".view").forEach((v) => v.classList.remove("active"));
    const target = $("view-" + name);
    if (target) target.classList.add("active");
    document.querySelectorAll(".nav-item").forEach((n) => {
      n.classList.toggle(
        "active",
        n.dataset.nav === name || (name !== "home" && name !== "settings" && n.dataset.nav === "deadzones")
      );
    });
    const main = document.querySelector(".main");
    if (main) main.scrollTop = 0;

    if (name === "firmware") refreshFirmware();
    if (name === "settings") refreshDriverStatus();
    if (name === "deadzones" && activeDevice()) syncDeadzoneControls(activeProfile());
    if (name === "led") syncLedControls();
    if (name === "test") resetInputState();
    if (name === "calibration") {
      updateSticksFromInput();
    }
    syncMonitors();
  }
  window.openView = openView;

  function bindEvents() {
    $("ctrlTabs").addEventListener("click", (e) => {
      const tab = e.target.closest(".ctrl-tab");
      if (tab) selectController(tab.dataset.ctrl);
    });

    $("themeQuickBtn").addEventListener("click", () => {
      const cur = document.documentElement.dataset.uiTheme;
      setUiTheme(cur === "dark" ? "light" : "dark");
    });
    $("openSettingsBtn").addEventListener("click", () => openView("settings"));

    $("themeSeg").addEventListener("click", (e) => {
      const b = e.target.closest("button");
      if (b) setUiTheme(b.dataset.theme);
    });
    $("accentSwatches").addEventListener("click", (e) => {
      const b = e.target.closest(".swatch");
      if (b) setAccent(b.dataset.accent);
    });
    $("customAccentInput").addEventListener("input", (e) => setAccent("custom", e.target.value));

    $("langSeg").addEventListener("click", (e) => {
      const b = e.target.closest("button");
      if (!b) return;
      state.lang = b.dataset.lang;
      try {
        localStorage.setItem("padforge-lang", state.lang);
      } catch (err) {}
      document.querySelectorAll("#langSeg button").forEach((x) => x.classList.toggle("active", x === b));
      applyLanguage(state.lang);
    });

    const onColorSwatch = async (e) => {
      const b = e.target.closest(".swatch");
      if (!b) return;
      const theme = b.dataset.ctrlColor;
      const device = activeDevice();
      if (!device) {
        toast(t("Нет подключённого геймпада"));
        return;
      }
      if (!hasTauri) return;
      const color = THEME_TO_COLOR[theme] || "carbon-black";
      try {
        const saved = await call("set_color", { deviceId: device.id, color });
        state.profiles.set(device.id, normalizeProfile(saved, device));
        applyActive();
        renderTabs();
      } catch (err) {
        toast(errText(err), true);
      }
    };
    $("controllerColorSwatches").addEventListener("click", onColorSwatch);
    const homeColors = $("homeColorSwatches");
    if (homeColors) homeColors.addEventListener("click", onColorSwatch);

    $("ledToggleBtn").addEventListener("click", () => {
      state.led.enabled = !state.led.enabled;
      syncLedControls();
      pushLed();
    });

    $("ledModeSeg").addEventListener("click", (e) => {
      const b = e.target.closest("button");
      if (!b) return;
      state.led.enabled = b.dataset.led === "on";
      syncLedControls();
      pushLed();
    });

    $("ledBright").addEventListener("input", (e) => {
      state.led.brightness = +e.target.value;
      $("ledBrightVal").textContent = state.led.brightness + "%";
      applyLedVisual();
      clearTimeout(ledDebounce);
      ledDebounce = setTimeout(pushLed, 180);
    });

    $("ledPattern").addEventListener("change", (e) => {
      state.led.pattern = e.target.value;
      applyLedVisual();
      pushLed();
    });

    $("ledColorInput").addEventListener("input", (e) => {
      state.led.color = e.target.value;
      applyLedVisual();
      const device = activeDevice();
      if (device) {
        const profile = normalizeProfile(state.profiles.get(device.id), device);
        profile.led_color = state.led.color;
        state.profiles.set(device.id, profile);
        saveProfileDebounced(device.id);
      }
    });

    // calibration
    bindCalibrationSliders();
    $("autoCalibBtn").addEventListener("click", autoCalibrate);
    $("calibResetBtn").addEventListener("click", resetCalibration);

    // dead zones
    ["dzLeft", "dzRight", "dzTrig"].forEach((id) => {
      $(id).addEventListener("input", () => {
        updateDzVisual();
        updateDeadzoneFromControls();
      });
    });
    $("dzShapeSeg").addEventListener("click", (e) => {
      const b = e.target.closest("button");
      if (!b) return;
      document.querySelectorAll("#dzShapeSeg button").forEach((x) => x.classList.toggle("active", x === b));
      updateDeadzoneFromControls();
    });
    $("dzCurve").addEventListener("change", updateDeadzoneFromControls);
    $("dzApplyBtn").addEventListener("click", applyDeadzone);
    $("resetDzBtn").addEventListener("click", resetDeadzone);

    // test screen
    $("testModeSeg").addEventListener("click", (e) => {
      const b = e.target.closest("button");
      if (b) setTestMode(b.dataset.testMode);
    });
    $("testAxisSeg").addEventListener("click", (e) => {
      const b = e.target.closest("button");
      if (b) setTestAxis(b.dataset.axis);
    });

    // firmware
    $("fwUpdateBtn").addEventListener("click", updateFirmware);

    // driver sheet
    const driverSheet = $("driverSheet");
    const openDriverSheet = () => {
      driverSheet.classList.add("open");
      $("driverProgress").style.width = "0%";
      $("driverStep").textContent = t("Ожидание нажатия");
      refreshDriverStatus();
    };
    $("installDriverBtn").addEventListener("click", openDriverSheet);
    $("settingsInstallDriverBtn").addEventListener("click", openDriverSheet);
    $("closeDriverSheet").addEventListener("click", () => driverSheet.classList.remove("open"));
    driverSheet.addEventListener("click", (e) => {
      if (e.target === driverSheet) driverSheet.classList.remove("open");
    });
    $("runDriverInstall").addEventListener("click", runDriverInstall);
  }

  /* ==================== INIT ==================== */
  async function init() {
    try {
      const savedTheme = localStorage.getItem("xpf-ui-theme");
      if (savedTheme) setUiTheme(savedTheme);
    } catch (e) {}
    setUiTheme(document.documentElement.dataset.uiTheme || "dark");

    collectI18n();
    buildTestOverlay();
    bindEvents();

    let savedLang = "ru";
    try {
      savedLang = localStorage.getItem("padforge-lang") || "ru";
    } catch (e) {}
    state.lang = savedLang;
    document.querySelectorAll("#langSeg button").forEach((b) => {
      b.classList.toggle("active", b.dataset.lang === savedLang);
    });
    applyLanguage(savedLang);

    updateDzVisual();
    applyActive();
    refreshDevices();
    refreshDriverStatus();

    await listen("pad-input", (event) => onPadInput(event.payload));
    await listen("pad-input-error", (event) => onPadInputError(event.payload));

    setInterval(refreshDevices, 2500);
    window.addEventListener("focus", refreshDevices);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
