# Пре-рендеры геймпадов

Сгенерированы скриптом `scripts/render_pads.py` (Blender 4.2 LTS, Cycles CPU,
40 сэмплов + денойз). Фон прозрачный, PNG RGBA.

```
series-x/
  carbon-black/pad@2x.png, pad@3x.png
  robot-white/...
  shock-blue/...
  pulse-red/...
  velocity-green/...
elite-2/
  carbon-black/pad@2x.png, pad@3x.png
```

- `@2x` — 1120×700, `@3x` — 1680×1050.
- Свечение Guide не запечено: в UI добавляется CSS-оверлеем
  (`radial-gradient`), поэтому отдельные `led_on/led_off` не нужны.
- Пересборка: `python3 scripts/render_pads.py`.
- Производные работы от моделей из `models/`, лицензия CC BY 4.0;
  атрибуция — в корневом `ATTRIBUTION.md`.
