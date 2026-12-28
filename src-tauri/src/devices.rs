use evdev::{Device, KeyCode};
use serde::{Deserialize, Serialize};
use std::collections::HashMap;
use once_cell::sync::Lazy;
use std::fs;
use std::path::{Path, PathBuf};
use std::process::Command;
use std::time::{Duration, Instant};

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
pub struct BatteryInfo {
    pub capacity: Option<u8>,
    pub level: Option<String>,
    pub status: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
pub struct LedInfo {
    pub path: String,
    pub mode: Option<u8>,
    pub brightness: Option<u32>,
    pub max_brightness: Option<u32>,
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
pub struct DeviceInfo {
    pub id: String,
    pub node: String,
    pub name: String,
    pub model: String,
    pub color: String,
    pub connection: String,
    pub driver: String,
    pub vendor_id: u16,
    pub product_id: u16,
    pub version: u16,
    pub battery: Option<BatteryInfo>,
    pub led: Option<LedInfo>,
    pub accessible: bool,
    pub keys: Vec<String>,
    pub axes: Vec<String>,
    pub axis_max: HashMap<String, i32>,
}

fn read_trim(path: impl AsRef<Path>) -> Option<String> {
    fs::read_to_string(path).ok().map(|s| s.trim().to_string())
}

fn read_u32(path: impl AsRef<Path>) -> Option<u32> {
    read_trim(path)?.parse().ok()
}

fn canonical(path: impl AsRef<Path>) -> String {
    fs::canonicalize(&path)
        .unwrap_or_else(|_| PathBuf::from(path.as_ref()))
        .to_string_lossy()
        .to_string()
}

fn is_gamepad_keys(dev: &Device) -> bool {
    dev.supported_keys()
        .map(|keys| {
            keys.contains(KeyCode::BTN_SOUTH)
                || keys.contains(KeyCode::BTN_SOUTH)
                || keys.contains(KeyCode::BTN_MODE)
                || keys.contains(KeyCode::BTN_THUMBL)
        })
        .unwrap_or(false)
}

fn name_looks_like_controller(name: &str) -> bool {
    let n = name.to_lowercase();
    [
        "xbox",
        "gamepad",
        "controller",
        "joystick",
        "8bitdo",
        "dualsense",
        "dualshock",
        "switch pro",
        "steam",
        "elite",
        "xpad",
    ]
    .iter()
    .any(|w| n.contains(w))
}

fn detect_model(name: &str, vendor_id: u16, product_id: u16) -> String {
    let n = name.to_lowercase();
    if n.contains("elite") {
        "elite-2".to_string()
    } else if n.contains("adaptive") {
        "adaptive".to_string()
    } else if n.contains("xbox 360") {
        "xbox-360".to_string()
    } else if vendor_id == 0x045e {
        "series-x".to_string()
    } else if product_id != 0 {
        "xbox-one".to_string()
    } else {
        "unknown".to_string()
    }
}

fn detect_color(name: &str, product_id: u16) -> String {
    let n = name.to_lowercase();
    if n.contains("robot white") || n.contains("(white)") || n.contains(" white") {
        return "robot-white".into();
    }
    if n.contains("shock blue") || n.contains(" blue") {
        return "shock-blue".into();
    }
    if n.contains("pulse red") || n.contains(" red") {
        return "pulse-red".into();
    }
    if n.contains("velocity green") || n.contains(" green") {
        return "velocity-green".into();
    }
    // PID у Xbox Series/One не кодирует цвет корпуса (0x0b12/0x0b13 — USB/BLE,
    // а не Carbon Black/Robot White). Цвет выбирается вручную и сохраняется
    // в профиле устройства; по умолчанию — нейтральный тёмный корпус.
    let _ = product_id;
    "carbon-black".to_string()
}

fn gip_id_from_path(path: &str) -> Option<String> {
    path.split('/')
        .find(|part| {
            part.starts_with("gip") && part.contains('.') && part[3..].chars().next().is_some_and(|c| c.is_ascii_digit())
        })
        .map(|s| s.to_string())
}

fn usb_product_id_from_path(path: &str) -> Option<String> {
    let mut p = PathBuf::from(path);
    loop {
        if let Some(id) = read_trim(p.join("idProduct")) {
            return Some(id);
        }
        if !p.pop() {
            return None;
        }
    }
}

fn detect_connection(path: &str, phys: &str, name: &str) -> String {
    let lower_path = path.to_lowercase();
    let lower_phys = phys.to_lowercase();
    if lower_phys.contains("hci") || lower_path.contains("bluetooth") {
        return "bluetooth".into();
    }
    if path.contains("/usb") {
        if let Some(pid) = usb_product_id_from_path(path) {
            if pid == "02fe" || pid == "02e6" {
                return "dongle".into();
            }
        }
        return "usb".into();
    }
    if lower_path.contains("uhid") || name.to_lowercase().contains("wireless") {
        return "bluetooth".into();
    }
    "usb".into()
}

fn detect_driver(path: &str) -> String {
    let mut p = PathBuf::from(path);
    loop {
        if let Some(target) = fs::read_link(p.join("driver")).ok() {
            let name = target
                .file_name()
                .map(|s| s.to_string_lossy().to_string())
                .unwrap_or_default();
            if !name.is_empty() {
                return name;
            }
        }
        if !p.pop() {
            break;
        }
    }
    "unknown".into()
}

#[derive(Debug, Clone)]
struct PowerSupply {
    name: String,
    model: String,
    capacity: Option<u8>,
    level: Option<String>,
    status: Option<String>,
    canon: String,
}

fn power_supplies() -> Vec<PowerSupply> {
    let mut out = Vec::new();
    let Ok(entries) = fs::read_dir("/sys/class/power_supply") else {
        return out;
    };
    for entry in entries.flatten() {
        let path = entry.path();
        let name = entry.file_name().to_string_lossy().to_string();
        let model = read_trim(path.join("model_name")).unwrap_or_default();
        let capacity = read_u32(path.join("capacity")).map(|v| v.min(100) as u8);
        let level = read_trim(path.join("capacity_level"));
        let status = read_trim(path.join("status"));
        let uevent = read_trim(path.join("uevent")).unwrap_or_default();
        let scope = uevent
            .lines()
            .find_map(|l| l.strip_prefix("POWER_SUPPLY_SCOPE="))
            .unwrap_or("")
            .to_string();
        if !scope.is_empty() && scope != "Device" {
            continue;
        }
        let canon = canonical(path.join("device"));
        out.push(PowerSupply {
            name,
            model,
            capacity,
            level,
            status,
            canon,
        });
    }
    out
}

fn battery_for(gip_id: Option<&str>, device_path: &str, supplies: &[PowerSupply]) -> Option<BatteryInfo> {
    let found = supplies.iter().find(|ps| {
        if let Some(gid) = gip_id {
            if ps.name == gid || ps.name.starts_with(gid) {
                return true;
            }
        }
        let model = ps.model.to_lowercase();
        let name = ps.name.to_lowercase();
        let is_xbox = model.contains("xbox") || name.contains("xbox") || ps.canon.contains("xone") || ps.canon.contains("gip");
        let path_match = !ps.canon.is_empty()
            && (device_path.contains(&ps.canon) || ps.canon.contains(device_path));
        is_xbox && (path_match || gip_id.is_some())
    });
    found.map(|ps| BatteryInfo {
        capacity: ps.capacity,
        level: ps.level.clone(),
        status: ps.status.clone(),
    })
}

fn led_for(gip_id: Option<&str>, device_canon: &str) -> Option<LedInfo> {
    let entries = fs::read_dir("/sys/class/leds").ok()?;
    let mut fallback: Option<LedInfo> = None;
    for entry in entries.flatten() {
        let name = entry.file_name().to_string_lossy().to_string();
        if !name.starts_with("gip") {
            continue;
        }
        let path = entry.path();
        let canon = canonical(path.join("device"));
        let matches = gip_id
            .map(|gid| name.starts_with(&format!("{gid}:")))
            .unwrap_or(false)
            || (!device_canon.is_empty() && !canon.is_empty() && (device_canon.contains(&canon) || canon.contains(device_canon)));
        let info = LedInfo {
            path: path.to_string_lossy().to_string(),
            mode: read_u32(path.join("mode")).map(|v| v as u8),
            brightness: read_u32(path.join("brightness")),
            max_brightness: read_u32(path.join("max_brightness")),
        };
        if matches {
            return Some(info);
        }
        if fallback.is_none() {
            fallback = Some(info);
        }
    }
    fallback
}

fn keys_and_axes(dev: &Device) -> (Vec<String>, Vec<String>, HashMap<String, i32>) {
    let mut keys = Vec::new();
    if let Some(set) = dev.supported_keys() {
        for code in set.iter() {
            keys.push(format!("{code:?}"));
        }
    }
    let mut axes = Vec::new();
    let mut axis_max = HashMap::new();
    if let Some(set) = dev.supported_absolute_axes() {
        for code in set.iter() {
            let name = format!("{code:?}");
            axes.push(name.clone());
            if let Ok(infos) = dev.get_absinfo() {
                if let Some((_, info)) = infos.into_iter().find(|(c, _)| format!("{c:?}") == name) {
                    axis_max.insert(name.clone(), info.maximum());
                }
            }
        }
    }
    (keys, axes, axis_max)
}

#[derive(Clone, Debug)]
struct UpowerBattery {
    model: String,
    native_path: String,
    capacity: Option<u8>,
    state: Option<String>,
}

static UPOWER_CACHE: Lazy<std::sync::Mutex<(Option<Instant>, Vec<UpowerBattery>)>> =
    Lazy::new(|| std::sync::Mutex::new((None, Vec::new())));

fn upower_batteries() -> Vec<UpowerBattery> {
    {
        let guard = UPOWER_CACHE.lock().unwrap();
        if let Some(at) = guard.0 {
            if at.elapsed() < Duration::from_secs(8) {
                return guard.1.clone();
            }
        }
    }
    let mut out = Vec::new();
    if let Ok(list) = Command::new("upower").arg("-e").output() {
        if list.status.success() {
            for line in String::from_utf8_lossy(&list.stdout).lines() {
                let path = line.trim();
                if !path.contains("/devices/") {
                    continue;
                }
                let Ok(info) = Command::new("upower").args(["-i", path]).output() else {
                    continue;
                };
                if !info.status.success() {
                    continue;
                }
                let text = String::from_utf8_lossy(&info.stdout);
                let mut model = String::new();
                let mut native_path = String::new();
                let mut capacity = None;
                let mut state = None;
                for l in text.lines() {
                    let t = l.trim();
                    if let Some(v) = t.strip_prefix("model:") {
                        model = v.trim().to_string();
                    } else if let Some(v) = t.strip_prefix("native-path:") {
                        native_path = v.trim().to_string();
                    } else if let Some(v) = t.strip_prefix("percentage:") {
                        capacity = v
                            .trim()
                            .trim_end_matches('%')
                            .parse::<u8>()
                            .ok()
                            .map(|c| c.min(100));
                    } else if let Some(v) = t.strip_prefix("state:") {
                        state = Some(v.trim().to_string());
                    }
                }
                if !model.is_empty() || !native_path.is_empty() {
                    out.push(UpowerBattery {
                        model,
                        native_path,
                        capacity,
                        state,
                    });
                }
            }
        }
    }
    let mut guard = UPOWER_CACHE.lock().unwrap();
    *guard = (Some(Instant::now()), out.clone());
    out
}

fn upower_battery_for(name: &str, upower: &[UpowerBattery]) -> Option<BatteryInfo> {
    let lname = name.to_lowercase();
    upower
        .iter()
        .find(|b| {
            let lm = b.model.to_lowercase();
            let np = b.native_path.to_lowercase();
            (!lm.is_empty() && (lm.contains(&lname) || lname.contains(&lm)))
                || (lname.contains("xbox") && (lm.contains("xbox") || np.contains("xbox")))
                || (lname.contains("xbox") && np.contains("xpadneo"))
        })
        .map(|b| BatteryInfo {
            capacity: b.capacity,
            level: None,
            status: b.state.clone(),
        })
}

pub fn list() -> Vec<DeviceInfo> {
    let supplies = power_supplies();
    let upower = upower_batteries();
    let mut out = Vec::new();

    let mut accessible: HashMap<String, Device> = HashMap::new();
    for (path, dev) in evdev::enumerate() {
        if let Some(fname) = path.file_name().and_then(|s| s.to_str()) {
            accessible.insert(fname.to_string(), dev);
        }
    }

    let Ok(entries) = fs::read_dir("/sys/class/input") else {
        return out;
    };
    let mut names: Vec<String> = entries
        .flatten()
        .filter_map(|e| {
            let n = e.file_name().to_string_lossy().to_string();
            n.starts_with("event").then_some(n)
        })
        .collect();
    names.sort();

    for node in names {
        let class_path = format!("/sys/class/input/{node}");
        let dev_path = format!("{class_path}/device");
        let name = read_trim(format!("{dev_path}/name")).unwrap_or_else(|| "Unknown".into());
        let vendor_id = read_trim(format!("{dev_path}/id/vendor"))
            .and_then(|s| u16::from_str_radix(&s, 16).ok())
            .unwrap_or(0);
        let product_id = read_trim(format!("{dev_path}/id/product"))
            .and_then(|s| u16::from_str_radix(&s, 16).ok())
            .unwrap_or(0);
        let version = read_trim(format!("{dev_path}/id/version"))
            .and_then(|s| u16::from_str_radix(&s, 16).ok())
            .unwrap_or(0);
        let phys = read_trim(format!("{dev_path}/phys")).unwrap_or_default();

        let dev = accessible.get(&node);
        let accessible_flag = dev.is_some();
        let gamepad = match dev {
            Some(d) => is_gamepad_keys(d),
            None => name_looks_like_controller(&name),
        };
        if !gamepad {
            continue;
        }

        let (keys, axes, axis_max) = match dev {
            Some(d) => keys_and_axes(d),
            None => (Vec::new(), Vec::new(), HashMap::new()),
        };
        let canon = canonical(&dev_path);
        let gip_id = gip_id_from_path(&canon);
        let uniq = read_trim(format!("{dev_path}/uniq")).unwrap_or_default();
        let identity = if !uniq.is_empty() {
            uniq
        } else if !phys.is_empty() {
            phys.clone()
        } else {
            canon.clone()
        };
        let id = format!("{vendor_id:04x}:{product_id:04x}:{identity}");
        let model = detect_model(&name, vendor_id, product_id);
        let mut color = detect_color(&name, product_id);
        if let Some(over) = crate::config::color_override(&id) {
            color = over;
        }
        let connection = detect_connection(&canon, &phys, &name);
        let driver = detect_driver(&canon).replace("xone_gip_", "xone-");
        let battery = battery_for(gip_id.as_deref(), &canon, &supplies)
            .or_else(|| upower_battery_for(&name, &upower));
        let led = led_for(gip_id.as_deref(), &canon);

        out.push(DeviceInfo {
            id,
            node: format!("/dev/input/{node}"),
            name,
            model,
            color,
            connection,
            driver,
            vendor_id,
            product_id,
            version,
            battery,
            led,
            accessible: accessible_flag,
            keys,
            axes,
            axis_max,
        });
    }
    out
}
