# Contributing

Спасибо за интерес к XPadFourge!

## Разработка

```bash
pnpm install
pnpm tauri dev          # запуск в режиме разработки
pnpm tauri build        # релизная сборка
```

Проверка перед PR:

```bash
node --check ui/app.js
cd src-tauri && cargo check
```

## Стиль кода

- Rust: `cargo fmt`, `cargo clippy`.
- Frontend: обычный JavaScript без сборщика и внешних зависимостей.
- Изменения UI старайтесь проверять и мышью, и с геймпада.
- Не добавляйте в репозиторий AppImage, `target/`, `node_modules/`, личные
  видео и скриншоты рабочего стола.

## Лицензии

Добавляя код, вы соглашаетесь, что он распространяется под MIT.
Новые 3D-модели и ассеты должны иметь совместимую лицензию (CC BY 4.0,
CC0, MIT), а атрибуция — быть добавлена в `ATTRIBUTION.md`.
