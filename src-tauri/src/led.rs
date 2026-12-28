#![allow(dead_code)]

use crate::devices::DeviceInfo;
use std::fs;
use std::io;
use std::process::Command;

/// Режимы GIP (см. xone/bus/protocol.h).
pub const MODE_OFF: u8 = 0x00;
pub const MODE_ON: u8 = 0x01;
pub const MODE_BLINK_FAST: u8 = 0x02;
pub const MODE_BLINK_NORMAL: u8 = 0x03;
pub const MODE_BLINK_SLOW: u8 = 0x04;
pub const MODE_FADE_SLOW: u8 = 0x08;
pub const MODE_FADE_FAST: u8 = 0x09;

fn write_led(led: &crate::devices::LedInfo, mode: u8, brightness_percent: u8) -> io::Result<()> {
    let max = led.max_brightness.unwrap_or(50).max(1);
    let pct = brightness_percent.min(100) as u32;
    let brightness = if mode == MODE_OFF {
        0
    } else {
        ((pct * max + 50) / 100).min(max)
    };
    fs::write(format!("{}/brightness", led.path), brightness.to_string())?;
    fs::write(format!("{}/mode", led.path), mode.to_string())?;
    Ok(())
}

fn install_led_permissions() -> Result<(), String> {
    let script = r#"#!/bin/sh
cat > /etc/udev/rules.d/60-xpadfourge-led.rules <<'RULE'
ACTION=="add", SUBSYSTEM=="leds", KERNEL=="gip*", RUN+="/bin/sh -c 'chmod 0666 /sys/class/leds/%k/mode /sys/class/leds/%k/brightness'"
RULE
chmod 0666 /sys/class/leds/gip*/mode /sys/class/leds/gip*/brightness 2>/dev/null || true
udevadm control --reload-rules 2>/dev/null || true
udevadm trigger --subsystem-match=leds 2>/dev/null || true
"#;
    let path = std::env::temp_dir().join(format!("xpadfourge-led-setup-{}.sh", std::process::id()));
    fs::write(&path, script).map_err(|e| format!("не удалось создать временный скрипт: {e}"))?;
    let status = Command::new("pkexec")
        .args(["sh", path.to_string_lossy().as_ref()])
        .status();
    let _ = fs::remove_file(&path);
    match status {
        Ok(s) if s.success() => Ok(()),
        Ok(_) => Err("не удалось получить права на запись LED (pkexec отменён)".into()),
        Err(e) => Err(format!("не удалось запустить pkexec: {e}")),
    }
}

pub fn set(info: &DeviceInfo, mode: u8, brightness_percent: u8) -> Result<(), String> {
    let led = info
        .led
        .as_ref()
        .ok_or_else(|| "устройство не предоставляет LED через sysfs (нужен драйвер xone/xpadneo)".to_string())?;
    match write_led(led, mode, brightness_percent) {
        Ok(()) => Ok(()),
        Err(e) if e.kind() == io::ErrorKind::PermissionDenied => {
            // Файлы /sys/class/leds/gip*:mode и brightness принадлежат root.
            // При первом изменении просим polkit установить udev-правило и
            // выдать права на текущие файлы, затем повторяем запись.
            install_led_permissions()?;
            write_led(led, mode, brightness_percent)
                .map_err(|e| format!("не удалось записать LED после выдачи прав: {e}"))
        }
        Err(e) => Err(format!("не удалось записать LED: {e}")),
    }
}

pub fn read(info: &DeviceInfo) -> Option<(u8, u32)> {
    let led = info.led.as_ref()?;
    let mode = fs::read_to_string(format!("{}/mode", led.path))
        .ok()
        .and_then(|s| s.trim().parse::<u8>().ok())?;
    let brightness = fs::read_to_string(format!("{}/brightness", led.path))
        .ok()
        .and_then(|s| s.trim().parse::<u32>().ok())
        .unwrap_or(0);
    Some((mode, brightness))
}
