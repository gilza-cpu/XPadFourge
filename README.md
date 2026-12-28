# XPadFourge

Нативное приложение для Linux для настройки геймпадов Xbox: калибровка стиков
и триггеров, мёртвые зоны, подсветка кнопки Guide, проверка прошивки через
`xboxctl`, тест кнопок и осей с визуализацией на рендере геймпада.

![XPadFourge — главный экран](docs/screenshot-home.png)

> XPadFourge не аффилирован с Microsoft Corporation. «Xbox» — товарный знак
> Microsoft, используется только для описания совместимых устройств.

## Возможности

- **Автоопределение геймпадов** через `evdev` и `/sys`: модель, VID/PID,
  подключение (USB, Bluetooth, Xbox Wireless Dongle), активный драйвер.
- **Мультиконтроллер**: отдельные вкладки, профили и настройки для каждого
  устройства.
- **Заряд**: sysfs `power_supply` и fallback через `upower`.
- **Калибровка стиков и триггеров**: сырые значения в реальном времени,
  автокалибровка по джиттеру (1.5× максимального отклонения), сохранение
  профиля, сброс к заводским значениям.
- **Мёртвые зоны и кривые отклика**: слайдеры, форма зоны, линейная /
  экспоненциальная / плавная кривая. Применение через
  [`xmorpheo`](https://github.com/xpadneo/xmorpheo) (HID-BPF), если он
  установлен.
- **Подсветка Guide** через `/sys/class/leds/gip*`: включение/выключение,
  яркость, режимы. Для Elite Series 2 — цвет RGB в интерфейсе.
- **Прошивка** через [`xboxctl`](https://github.com/bb441db/xboxctl):
  текущая версия, проверка и обновление. Только по USB-кабелю.
- **Тест ввода**: рендер геймпада с подсветкой нажатых кнопок; отдельные
  режимы «Кнопки» и «Стики и триггеры» с выбором левого/правого стика или
  LT/RT.
- **Управление с геймпада**: D-Pad — пространственная навигация по
  интерфейсу, A — выбор, B — назад, Start — настройки, LB/RB — переключение
  вкладок геймпадов. На ползунках D-Pad влево/вправо меняет значение, в
  списках переключает пункт.
- **Любой геймпад управляет любым**: приложение слушает все подключённые
  контроллеры одновременно. Можно управлять интерфейсом с одного геймпада и
  настраивать другой.
- **Локализация**: русский и английский языки, тёмная/светлая тема,
  акцентные цвета.
- **Офлайн-рендеры** геймпадов: статичные PNG `@2x`/`@3x` с прозрачным
  фоном, без WebGL/OpenGL/Vulkan в рантайме.

## Установка

### Быстрая установка из исходников (одна команда)

```bash
git clone https://github.com/gilza-cpu/XPadFourge.git
cd XPadFourge
./install.sh
```

Скрипт определяет дистрибутив (Arch/pacman, Ubuntu/Debian/apt, Fedora/dnf),
устанавливает системные библиотеки Tauri, Rust, Node.js 20+ и pnpm, ставит
`dkms`, заголовки ядра, `bsdtar`, `xboxctl` и udev-правила (подсветка Guide и
USB-доступ для прошивки), собирает AppImage и устанавливает его в
`~/.local/bin/XPadFourge.AppImage` с ярлыком в меню приложений.

Полезные флаги:

```bash
./install.sh --no-build       # только системные зависимости
./install.sh --skip-deps      # не трогать пакеты, только сборка/установка
./install.sh --no-install     # собрать, но не устанавливать AppImage
./install.sh --no-xboxctl     # не устанавливать xboxctl
./install.sh --with-driver    # дополнительно установить драйвер xone (DKMS)
./install.sh --with-xmorpheo  # дополнительно собрать/установить xmorpheo
```

> Команды `pnpm install && pnpm tauri build` сами по себе **не устанавливают**
> Rust, Node.js, системные библиотеки Tauri, `xboxctl`, драйвер `xone` и
> `xmorpheo` — они предполагают, что окружение уже подготовлено. Для установки
> зависимостей используйте `./install.sh`.

### Готовый AppImage

Скачайте последний релиз со страницы
[Releases](https://github.com/gilza-cpu/XPadFourge/releases/latest) и сделайте
файл исполняемым:

```bash
chmod +x XPadFourge-*.AppImage
./XPadFourge-*.AppImage
```

### Сборка вручную

Нужны:

- Linux (проверено на Arch Linux, Wayland/KDE; должен работать X11);
- Rust (stable) и Cargo;
- Node.js 20+ и pnpm;
- системные библиотеки Tauri 2:
  `webkit2gtk-4.1`, `gtk3`, `libsoup3`, `librsvg`, `openssl`,
  `libayatana-appindicator`, `libxdo` (или их dev-пакеты для сборки);
- для рендера превью (необязательно): Blender 4.2 LTS.

```bash
git clone https://github.com/gilza-cpu/XPadFourge.git
cd XPadFourge
pnpm install
pnpm tauri build
```

Готовый бинарник: `src-tauri/target/release/padforge`.
AppImage: `src-tauri/target/release/bundle/appimage/XPadFourge_*.AppImage`.

Для быстрой отладочной сборки:

```bash
pnpm tauri build --debug --no-bundle
./src-tauri/target/debug/padforge
```

## Управление с геймпада

| Кнопка | Действие |
|---|---|
| D-Pad вверх/вниз/влево/вправо | Перемещение фокуса по элементам интерфейса |
| D-Pad влево/вправо на ползунке | Изменить значение |
| D-Pad влево/вправо в списке | Переключить пункт |
| A | Нажать/выбрать элемент |
| B | Назад / на главный экран |
| Start | Настройки |
| LB / RB | Предыдущая / следующая вкладка геймпада |

На экране «Тест ввода» активный геймпад проверяется целиком, поэтому его
D-Pad не управляет фокусом. Навигация при этом работает с любого другого
подключённого геймпада. Если геймпад один: удерживайте **B** для выхода и
**Start** для перехода в настройки.

## Права и внешние зависимости

### Ввод `/dev/input`

Для чтения событий пользователь должен иметь доступ к `/dev/input/event*`
(группа `input` или udev ACL). Обычно ACL выдаёт `systemd-logind`/`uaccess`
автоматически. Если доступа нет, приложение показывает устройства по sysfs,
но живой ввод, калибровка и тест недоступны.

### Подсветка Guide

Файлы `/sys/class/leds/gip*/mode` и `brightness` принадлежат root.
Приложение при первой записи через `polkit` устанавливает udev-правило
`/etc/udev/rules.d/60-xpadfourge-led.rules`, после чего запись идёт напрямую.
Правило также можно установить вручную:

```bash
sudo tee /etc/udev/rules.d/60-xpadfourge-led.rules >/dev/null <<'EOF'
ACTION=="add", SUBSYSTEM=="leds", KERNEL=="gip*", RUN+="/bin/sh -c 'chmod 0666 /sys/class/leds/%k/mode /sys/class/leds/%k/brightness'"
EOF
sudo chmod 0666 /sys/class/leds/gip*/mode /sys/class/leds/gip*/brightness 2>/dev/null || true
```

### xboxctl (прошивка)

Установите [`xboxctl`](https://github.com/bb441db/xboxctl) и его udev-правило
`/etc/udev/rules.d/70-xboxctl.rules` (см. инструкцию проекта). В этой системе
установлен `xboxctl 0.9.2` в `/usr/local/bin`.

Обновление прошивки возможно **только по USB-кабелю**. Через Bluetooth и
Xbox Wireless Dongle прошивка не обновляется.

### xmorpheo (мёртвые зоны в играх)

Установите [`xmorpheo`](https://github.com/xpadneo/xmorpheo). Если его нет,
настройки мёртвых зон сохраняются в профиле и отображаются в приложении, но
не применяются к играм.

## Драйвер xone

В каталоге [`driver/xone`](driver/xone) лежит форк драйвера
[`xone`](https://github.com/dlundqvist/xone) с отображением приблизительного
процента заряда (`POWER_SUPPLY_PROP_CAPACITY`). Драйвер распространяется под
**GPL-2.0** — см. `driver/xone/LICENSE`.

Установка из приложения (кнопка «Установить xone») использует встроенные в
AppImage исходники драйвера: приложение копирует их во временный каталог,
запускает `install.sh` через `polkit`, затем скачивает и устанавливает
прошивку донгла (`install/firmware.sh`). Нужны `dkms` и заголовки ядра;
`./install.sh` ставит их по умолчанию. Также можно установить драйвер
вручную:

```bash
cd driver/xone
sudo make install
```

При установке `xone_wired` отключается встроенный драйвер `xpad`. Если нужны
Xbox 360 или проводные Xbox One одновременно, см. инструкции в
`driver/xone/README.md`.

## Структура репозитория

```
ui/                 фронтенд (HTML/CSS/JS, без сборщика)
src-tauri/          Rust-бэкенд Tauri 2
assets/pads/        PNG-рендеры геймпадов
models/             3D-модели (CC BY 4.0) и доказательства лицензий
scripts/            render_pads.py, рендер превью в Blender
install.sh          установка зависимостей, сборка и локальная установка
driver/xone/        драйвер xone (GPL-2.0)
docs/               скриншоты
LICENSES/           тексты лицензий
ATTRIBUTION.md      атрибуции 3D-моделей
```

## Пересборка рендеров

```bash
python3 scripts/render_pads.py
```

Скрипт сам находит Blender или принимает `--blender /путь/к/blender`.
Примеры: `--only series-x --colors carbon-black,robot-white`,
`--skip-existing`.

## Решение проблем

**Устройство не видно.** Проверьте `ls /dev/input/event*` и права на чтение;
убедитесь, что загружен драйвер (`xone`, `xpadneo` или `xpad`).

**Не двигается LED Guide.** Проверьте, что существует
`/sys/class/leds/gip*` (нужен `xone`), и что установлено udev-правило из
раздела выше.

**Прошивка не обновляется.** Нужен USB-кабель и установленный `xboxctl`.
Проверьте `xboxctl list` при подключённом по USB контроллере.

**Мёртвые зоны не применяются.** Установите `xmorpheo`; приложение использует
его как HID-BPF-фильтр. Без `xmorpheo` настройки остаются в профиле.

**Нет фокуса при управлении геймпадом.** Фокус показывается зелёной рамкой.
Проверьте, что контроллер определён и доступен `/dev/input`; на экране теста
навигация работает с другого геймпада.

## Ограничения

- Цвет корпуса не определяется по PID: Xbox не передаёт цвет в дескрипторе.
  Цвет выбирается вручную на главном экране или в настройках и сохраняется
  для устройства.
- Форма мёртвой зоны (круг/крест/квадрат/гибрид) сохраняется, но `xmorpheo`
  применяет покоординатные кривые — это приближение.
- Переназначение кнопок пока информационное; запись в железо Elite Series 2
  не реализована.
- Запись RGB Guide в железо Elite Series 2 не реализована.
- Навигация с геймпада использует D-Pad; отдельная навигация левым стиком в
  интерфейсе не реализована.

## Лицензии и атрибуции

- Код приложения — **MIT**, см. [`LICENSE.txt`](LICENSE.txt).
- Драйвер `driver/xone` — **GPL-2.0**, см. `driver/xone/LICENSE`.
- 3D-модели и пре-рендеры — **CC BY 4.0**, полные атрибуции в
  [`ATTRIBUTION.md`](ATTRIBUTION.md), тексты лицензий в
  [`LICENSES/`](LICENSES/).
- Шрифт Inter — **SIL OFL 1.1**.
- Иконки Lucide (если используются) — **ISC**.

Спасибо сообществам [xone](https://github.com/dlundqvist/xone),
[xpadneo](https://github.com/atar-axis/xpadneo),
[xmorpheo](https://github.com/xpadneo/xmorpheo) и
[xboxctl](https://github.com/bb441db/xboxctl).

---

## English summary

XPadFourge is a native Linux application (Rust + Tauri 2) for configuring Xbox
controllers: calibration, dead zones, Guide LED, firmware updates via
`xboxctl`, and a visual input test on a rendered gamepad. It supports multiple
controllers, can be fully controlled from a gamepad, and listens to all
connected controllers at once. Frontend is plain HTML/CSS/JS without WebGL;
gamepad images are pre-rendered PNGs. License: MIT for the app, GPL-2.0 for the
bundled xone driver fork, CC BY 4.0 for 3D models and renders.
