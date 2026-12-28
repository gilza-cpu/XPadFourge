# Attributions / Атрибуции

XPadFourge использует сторонние 3D-модели и ресурсы.
Ниже перечислены все они, с авторами, ссылками, лицензиями и
внесёнными изменениями (требование CC BY 4.0 и других лицензий).

## 3D-модели геймпадов

Все модели проверены на страницах оригиналов и в XboxDB 3D Database:
лицензия **CC BY 4.0**, скачивание разрешено. Скриншоты страниц
лицензий и ответы Sketchfab API сохранены рядом с моделями.

| Модель | Автор | Источник | Лицензия | Дата | Использование | Изменения |
|---|---|---|---|---|---|---|
| Xbox Inalambric Controller (White) / «Xbox Wireless Controller (White)» | Chistodrako._. (в метаданных glTF: DogexorRexUwU) — https://sketchfab.com/oscar.lopez.riviello | [Sketchfab](https://sketchfab.com/3d-models/xbox-inalambric-controller-white-f18a70fc10414ef5a39b55de68f12823), дубль: [XboxDB #435](https://3d.xboxdev.com/model/435) | CC BY 4.0 | 2026-12-28 | `models/xbox-series-x-white/`, `assets/pads/series-x/*` | перекраска материалов по цветовым схемам, рендер ракурса |
| Xbox Elite Controller | Rusfort — https://sketchfab.com/Rusfort | [Sketchfab](https://sketchfab.com/3d-models/xbox-elite-controller-32aad0ff25f7446b8afe649ea3cc9e43), дубль: [XboxDB #96](https://3d.xboxdev.com/model/96) | CC BY 4.0 | 2026-12-28 | `models/xbox-elite/`, `assets/pads/elite-2/*` | настройка материалов, рендер |

Официальные тексты лицензий: `LICENSES/CC-BY-4.0.txt`.

### Происхождение загруженных файлов

Оригиналы на Sketchfab требуют входа в аккаунт для скачивания, поэтому
файлы получены из публичного зеркала с сохранёнными метаданными
(`asset.extras` и `license.txt`):

- <https://github.com/KevzPeter/Online-Controller-Tester> (`public/xbox-controller.gltf`,
  `public/xbox-controller.bin`, `public/textures/material_diffuse.png`,
  `public/textures/material_specularGlossiness.png`,
  `public/xbox_elite_controller/**`).

Метаданные glTF обеих моделей подтверждают автора, лицензию
`CC-BY-4.0` и URL оригинала. Доказательства: `models/*/SKETCHFAB_API.json`,
`models/*/LICENSE_SCREENSHOT.png`, `models/*/license.txt`.

### Чек-лист при добавлении модели
1. Открыть страницу модели, убедиться, что лицензия — CC BY 4.0
   (или CC0 / MIT), допускает модификацию и распространение.
2. Скачать `.glb`/`.gltf`/`.blend`, сохранить в `models/<slug>/`.
3. Сохранить скриншот страницы лицензии в `models/<slug>/LICENSE_SCREENSHOT.png`
   (для аудита).
4. Заполнить строку в таблице выше: автор, точный URL, лицензия, дата.
5. Запустить `scripts/render_pads.py` для всех цветовых схем.
6. Обновить `assets/pads/<model>/<color>/...` и закоммитить.
7. Проверить, что экран «О программе» в приложении показывает новую запись.

## Иконки

| Набор | Автор/проект | Источник | Лицензия | Использование |
|---|---|---|---|---|
| Lucide (если используется) | Lucide Contributors | https://lucide.dev | ISC | `assets/icons/` |

## Шрифты

| Шрифт | Автор/проект | Источник | Лицензия | Использование |
|---|---|---|---|---|
| Inter | Rasmus Andersson | https://rsms.me/inter/ | SIL OFL 1.1 | UI |

## Производные работы
Все файлы в `assets/pads/**/*.png` — производные от указанных
3D-моделей. Они распространяются под лицензией исходной модели
(по умолчанию CC BY 4.0). При распространении приложения или
отдельных рендеров необходимо сохранять эту атрибуцию.

## Тексты лицензий
- `LICENSES/CC-BY-4.0.txt` — Creative Commons Attribution 4.0 International
- `LICENSES/OFL-1.1.txt` — SIL Open Font License 1.1 (Inter)
- `LICENSES/ISC-Lucide.txt` — ISC License (Lucide)

## Дисклеймер
XPadFourge не аффилирован с Microsoft Corporation.
«Xbox» — товарный знак Microsoft Corporation; используется только
для описания совместимых устройств.

## Драйвер xone

Каталог `driver/xone/` — форк драйвера
[`xone`](https://github.com/dlundqvist/xone) (автор Severin von Wnuck-Lipinski,
GPL-2.0). В форк добавлено отображение приблизительного процента заряда
(`POWER_SUPPLY_PROP_CAPACITY`) в `driver/common.c`. Полный текст лицензии —
`driver/xone/LICENSE`. Исходный проект распространяется под GPL-2.0; это
отдельный компонент, не входящий в MIT-лицензию кода приложения.
