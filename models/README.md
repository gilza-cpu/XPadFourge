# 3D-модели геймпадов

Модели загружены для офлайн-рендера превью (Blender) и хранятся здесь
в исходном формате glTF. Все они распространяются под **CC BY 4.0**;
атрибуция — в корневом `ATTRIBUTION.md`.

| Каталог | Модель | Автор | Лицензия |
|---|---|---|---|
| `xbox-series-x-white/` | Xbox Inalambric Controller (White) | Chistodrako._. (DogexorRexUwU) | CC BY 4.0 |
| `xbox-elite/` | Xbox Elite Controller | Rusfort | CC BY 4.0 |

## Происхождение файлов

Обе модели — оригиналы со Sketchfab (скачивание там требует входа в
аккаунт), поэтому взяты из публичных зеркал с сохранением метаданных
`asset.extras` и license.txt:

- White: https://github.com/KevzPeter/Online-Controller-Tester (`public/xbox-controller.gltf`,
  `xbox-controller.bin`, `textures/material_diffuse.png`,
  `textures/material_specularGlossiness.png`).
- Elite: https://github.com/KevzPeter/Online-Controller-Tester
  (`public/xbox_elite_controller/**`, включая `license.txt`).

Обе страницы XboxDB 3D Database подтверждают лицензию CC BY 4.0:
- https://3d.xboxdev.com/model/435 (White)
- https://3d.xboxdev.com/model/96 (Elite)

## Пересборка

```
python3 scripts/render_pads.py --blender ~/.local/opt/blender-4.2.23-linux-x64/blender
```
