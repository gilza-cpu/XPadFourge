mod config;
mod devices;
mod input;
mod led;

use config::{Calibration, Profile};
use devices::DeviceInfo;
use input::InputError;
use serde::Serialize;
use std::collections::HashMap;
use std::fs;
use std::path::{Path, PathBuf};
use std::process::Command;
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::{Arc, Mutex};
use std::time::{Duration, SystemTime, UNIX_EPOCH};
use tauri::{AppHandle, Emitter, Manager, State};

pub struct AppState {
    monitors: Mutex<HashMap<String, Arc<AtomicBool>>>,
}

impl Default for AppState {
    fn default() -> Self {
        Self {
            monitors: Mutex::new(HashMap::new()),
        }
    }
}

#[derive(Debug, Clone, Serialize)]
pub struct CalibrationResult {
    pub calibration: Calibration,
    pub left_deadzone: u8,
    pub right_deadzone: u8,
    pub trigger_deadzone: u8,
    pub samples: usize,
}

#[derive(Debug, Clone, Serialize)]
pub struct FirmwareInfo {
    pub current: String,
    pub tool_available: bool,
    pub usb: bool,
    pub message: String,
}

#[derive(Debug, Clone, Serialize)]
pub struct DriverStatus {
    pub loaded: bool,
    pub modules: Vec<String>,
    pub installer: Option<String>,
}

#[derive(Debug, Clone, Serialize)]
pub struct ApplyResult {
    pub applied: bool,
    pub message: String,
}

#[derive(Debug, Clone, Serialize)]
pub struct DriverInstallResult {
    pub ok: bool,
    pub message: String,
}

fn find_device(device_id: &str) -> Result<DeviceInfo, String> {
    devices::list()
        .into_iter()
        .find(|d| d.id == device_id)
        .ok_or_else(|| format!("устройство {device_id} не найдено"))
}

fn now_secs() -> u64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_secs())
        .unwrap_or(0)
}

fn calibration_axis(values: &[i32], trigger: bool) -> config::AxisCalibration {
    if values.is_empty() {
        return config::AxisCalibration::default();
    }
    let mut sorted = values.to_vec();
    sorted.sort_unstable();
    let min = *sorted.first().unwrap();
    let max = *sorted.last().unwrap();
    let median = sorted[sorted.len() / 2];
    let center = if trigger { min.min(median) } else { median };
    let jitter = values.iter().map(|v| (*v - center).abs()).max().unwrap_or(0);
    config::AxisCalibration {
        min,
        max,
        center,
        jitter,
    }
}

fn deadzone_percent(jitter: i32, span: f32) -> u8 {
    ((1.5 * jitter as f32 / span) * 100.0).round().clamp(1.0, 40.0) as u8
}

#[tauri::command]
fn list_devices() -> Vec<DeviceInfo> {
    devices::list()
}

#[tauri::command]
fn set_led(device_id: String, mode: u8, brightness: u8) -> Result<DeviceInfo, String> {
    let info = find_device(&device_id)?;
    led::set(&info, mode, brightness)?;
    let mut profile = config::get(&device_id);
    if profile.device_id.is_empty() {
        profile.device_id = device_id.clone();
        profile.name = info.name.clone();
        profile.model = info.model.clone();
    }
    profile.led_mode = Some(mode);
    profile.led_brightness = Some(brightness);
    let _ = config::put(profile);
    find_device(&device_id)
}

#[tauri::command]
fn get_profile(device_id: String) -> Profile {
    config::get(&device_id)
}

#[tauri::command]
fn save_profile(mut profile: Profile) -> Profile {
    if profile.device_id.is_empty() {
        if let Ok(info) = find_device(&profile.device_id) {
            profile.name = info.name;
            profile.model = info.model;
        }
    }
    config::put(profile.clone()).unwrap_or(profile)
}

#[tauri::command]
fn reset_profile(device_id: String) -> Profile {
    config::remove(&device_id)
}

#[tauri::command]
fn set_color(device_id: String, color: String) -> Result<Profile, String> {
    let info = find_device(&device_id)?;
    let mut profile = config::get(&device_id);
    if profile.device_id.is_empty() {
        profile.device_id = device_id.clone();
        profile.name = info.name.clone();
        profile.model = info.model.clone();
    }
    profile.color = Some(color);
    config::put(profile)
}

#[tauri::command]
fn start_input(app: AppHandle, state: State<AppState>, device_id: String) -> Result<(), String> {
    stop_monitor(&state, &device_id);
    let info = find_device(&device_id)?;
    let node = info.node.clone();
    let stop = Arc::new(AtomicBool::new(false));
    {
        let mut monitors = state.monitors.lock().unwrap();
        monitors.insert(device_id.clone(), stop.clone());
    }
    let app_emit = app.clone();
    std::thread::spawn(move || {
        let emit = app_emit.clone();
        let id = device_id.clone();
        let result = input::monitor_loop(&node, device_id.clone(), stop, move |payload| {
            let _ = emit.emit("pad-input", payload);
        });
        if let Err(message) = result {
            let _ = app_emit.emit(
                "pad-input-error",
                InputError {
                    device_id: id,
                    message,
                },
            );
        }
    });
    Ok(())
}

fn stop_monitor(state: &State<AppState>, device_id: &str) {
    let mut monitors = state.monitors.lock().unwrap();
    if let Some(flag) = monitors.remove(device_id) {
        flag.store(true, Ordering::Relaxed);
    }
}

#[tauri::command]
fn stop_input(state: State<AppState>, device_id: String) -> Result<(), String> {
    stop_monitor(&state, &device_id);
    Ok(())
}

#[tauri::command]
fn stop_all_input(state: State<AppState>) -> Result<(), String> {
    let mut monitors = state.monitors.lock().unwrap();
    for (_, flag) in monitors.drain() {
        flag.store(true, Ordering::Relaxed);
    }
    Ok(())
}

#[tauri::command]
fn calibrate(device_id: String, duration_ms: Option<u64>) -> Result<CalibrationResult, String> {
    let info = find_device(&device_id)?;
    let duration = Duration::from_millis(duration_ms.unwrap_or(2500).clamp(500, 10000));
    let collected = input::collect_axes(&info.node, duration)?;
    let sample_count: usize = collected.samples.iter().map(|(_, v)| v.len()).sum();
    let map: HashMap<String, Vec<i32>> = collected.samples.into_iter().collect();
    let trigger_span = collected
        .spans
        .get("ABS_Z")
        .copied()
        .unwrap_or(1023) as f32;
    let get = |name: &str| map.get(name).map(|v| v.as_slice()).unwrap_or(&[]);

    let left_x = calibration_axis(get("ABS_X"), false);
    let left_y = calibration_axis(get("ABS_Y"), false);
    let right_x = calibration_axis(get("ABS_RX"), false);
    let right_y = calibration_axis(get("ABS_RY"), false);
    let left_trigger = calibration_axis(get("ABS_Z"), true);
    let right_trigger = calibration_axis(get("ABS_RZ"), true);

    let left_jitter = left_x.jitter.max(left_y.jitter);
    let right_jitter = right_x.jitter.max(right_y.jitter);
    let trigger_jitter = left_trigger.jitter.max(right_trigger.jitter);

    let left_deadzone = deadzone_percent(left_jitter, 32768.0).max(2);
    let right_deadzone = deadzone_percent(right_jitter, 32768.0).max(2);
    let trigger_deadzone = deadzone_percent(trigger_jitter, trigger_span).max(1);

    let calibration = Calibration {
        left_x,
        left_y,
        right_x,
        right_y,
        left_trigger,
        right_trigger,
        calibrated_at: Some(now_secs()),
    };

    let mut profile = config::get(&device_id);
    if profile.device_id.is_empty() {
        profile.device_id = device_id.clone();
        profile.name = info.name.clone();
        profile.model = info.model.clone();
    }
    profile.calibration = calibration.clone();
    profile.deadzone.left = left_deadzone;
    profile.deadzone.right = right_deadzone;
    profile.deadzone.triggers = trigger_deadzone;
    let _ = config::put(profile);

    Ok(CalibrationResult {
        calibration,
        left_deadzone,
        right_deadzone,
        trigger_deadzone,
        samples: sample_count,
    })
}

#[tauri::command]
fn firmware_info(device_id: String) -> Result<FirmwareInfo, String> {
    let info = find_device(&device_id)?;
    let usb = info.connection == "usb";
    let tool_available = which("xboxctl");
    let current = format!("0x{:04x}", info.version);
    let mut message = if !usb {
        "Обновление прошивки возможно только по USB".to_string()
    } else if !tool_available {
        "xboxctl не установлен (https://github.com/bb441db/xboxctl)".to_string()
    } else {
        "Готово к проверке обновлений через xboxctl".to_string()
    };
    if tool_available && usb {
        if let Ok(out) = Command::new("xboxctl").arg("info").output() {
            let text = String::from_utf8_lossy(&out.stdout);
            if let Some(ver) = parse_firmware_version(&text) {
                message = ver;
            } else {
                message = String::new();
            }
        }
    }
    Ok(FirmwareInfo {
        current,
        tool_available,
        usb,
        message,
    })
}

fn parse_firmware_version(text: &str) -> Option<String> {
    for line in text.lines() {
        let lower = line.to_lowercase();
        if lower.contains("firmware") || lower.contains("version") {
            let parts: Vec<&str> = line.split(':').collect();
            if parts.len() >= 2 {
                let value = parts[1].trim();
                if !value.is_empty() {
                    return Some(value.to_string());
                }
            }
        }
    }
    None
}

#[tauri::command]
fn update_firmware(device_id: String) -> Result<String, String> {
    let info = find_device(&device_id)?;
    if info.connection != "usb" {
        return Err("обновление прошивки возможно только по USB".into());
    }
    if !which("xboxctl") {
        return Err("xboxctl не установлен".into());
    }
    let output = Command::new("xboxctl")
        .args(["update", "--latest", "--yes"])
        .output()
        .map_err(|e| format!("не удалось запустить xboxctl: {e}"))?;
    let text = format!(
        "{}{}",
        String::from_utf8_lossy(&output.stdout),
        String::from_utf8_lossy(&output.stderr)
    );
    if output.status.success() {
        Ok(text)
    } else {
        Err(text)
    }
}

fn which(bin: &str) -> bool {
    std::env::var_os("PATH")
        .map(|paths| {
            std::env::split_paths(&paths).any(|p| p.join(bin).is_file())
        })
        .unwrap_or(false)
}

#[tauri::command]
fn driver_status(app: AppHandle) -> DriverStatus {
    let candidates = [
        "xone_gip",
        "xone_gip_gamepad",
        "xone_wired",
        "xone_dongle",
    ];
    let mut modules = Vec::new();
    for name in candidates {
        if std::path::Path::new(&format!("/sys/module/{name}")).exists() {
            modules.push(name.to_string());
        }
    }
    let installer = find_install_script(&app).map(|p| p.to_string_lossy().to_string());
    DriverStatus {
        loaded: !modules.is_empty(),
        modules,
        installer,
    }
}

fn find_xone_dir_under(base: &Path, depth: u8) -> Option<PathBuf> {
    if depth > 8 {
        return None;
    }
    let entries = fs::read_dir(base).ok()?;
    for entry in entries.flatten() {
        let path = entry.path();
        if path.is_dir() {
            if let Some(found) = find_xone_dir_under(&path, depth + 1) {
                return Some(found);
            }
        } else if path.file_name().and_then(|n| n.to_str()) == Some("install.sh") {
            let is_xone = path
                .parent()
                .and_then(|p| p.file_name())
                .and_then(|n| n.to_str())
                .map(|n| n == "xone")
                .unwrap_or(false);
            if is_xone {
                if let Some(parent) = path.parent() {
                    return Some(parent.to_path_buf());
                }
            }
        }
    }
    None
}

fn find_install_script(app: &AppHandle) -> Option<PathBuf> {
    let mut candidates = Vec::new();
    let mut push_dir = |base: PathBuf| {
        candidates.push(base.join("driver/xone/install.sh"));
        candidates.push(base.join("xone-battery/install.sh"));
    };
    if let Ok(cwd) = std::env::current_dir() {
        push_dir(cwd.clone());
        push_dir(cwd.join(".."));
    }
    if let Ok(exe) = std::env::current_exe() {
        let mut dir = exe.parent().map(PathBuf::from);
        for _ in 0..5 {
            if let Some(d) = dir {
                push_dir(d.clone());
                push_dir(d.join(".."));
                dir = d.parent().map(PathBuf::from);
            }
        }
    }
    if let Some(p) = candidates.into_iter().find(|p| p.is_file()) {
        return Some(p);
    }
    // В AppImage/установленной сборке исходники драйвера лежат в resources.
    if let Ok(resource_dir) = app.path().resource_dir() {
        if let Some(dir) = find_xone_dir_under(&resource_dir, 0) {
            let script = dir.join("install.sh");
            if script.is_file() {
                return Some(script);
            }
        }
    }
    None
}

fn copy_dir_all(src: &Path, dst: &Path) -> std::io::Result<()> {
    fs::create_dir_all(dst)?;
    for entry in fs::read_dir(src)? {
        let entry = entry?;
        let ty = entry.file_type()?;
        let from = entry.path();
        let to = dst.join(entry.file_name());
        if ty.is_dir() {
            copy_dir_all(&from, &to)?;
        } else if ty.is_file() {
            fs::copy(&from, &to)?;
        }
    }
    Ok(())
}

#[tauri::command]
fn install_driver(app: AppHandle) -> Result<String, String> {
    let script = find_install_script(&app)
        .ok_or_else(|| "install.sh драйвера xone не найден".to_string())?;
    let dir = script
        .parent()
        .ok_or_else(|| "не удалось определить каталог install.sh".to_string())?
        .to_path_buf();

    // Ресурсы AppImage доступны только для чтения; install.sh и firmware.sh
    // создают файлы в текущем каталоге, поэтому копируем исходники во временный.
    let tmp = std::env::temp_dir().join(format!("xpadfourge-driver-{}", std::process::id()));
    let _ = fs::remove_dir_all(&tmp);
    copy_dir_all(&dir, &tmp).map_err(|e| format!("не удалось подготовить драйвер: {e}"))?;

    let q = tmp.display().to_string().replace('\'', "'\\''");
    let cmd = format!(
        r#"if ! command -v dkms >/dev/null 2>&1 || [ ! -d "/lib/modules/$(uname -r)/build" ] || ! command -v curl >/dev/null 2>&1 || ! command -v bsdtar >/dev/null 2>&1; then
  if command -v pacman >/dev/null 2>&1; then
    pacman -S --needed --noconfirm dkms libarchive curl >/dev/null 2>&1 || true
    if [ ! -d "/lib/modules/$(uname -r)/build" ]; then
      case "$(uname -r)" in
        *cachyos*) pacman -S --needed --noconfirm linux-cachyos-headers >/dev/null 2>&1 || true ;;
      esac
      pacman -S --needed --noconfirm linux-headers >/dev/null 2>&1 || true
    fi
  elif command -v apt-get >/dev/null 2>&1; then
    apt-get update >/dev/null 2>&1 || true
    apt-get install -y dkms libarchive-tools curl >/dev/null 2>&1 || true
    if [ ! -d "/lib/modules/$(uname -r)/build" ]; then
      apt-get install -y "linux-headers-$(uname -r)" >/dev/null 2>&1 || true
    fi
  elif command -v dnf >/dev/null 2>&1; then
    dnf install -y dkms kernel-devel bsdtar curl >/dev/null 2>&1 || true
  fi
fi
cd '{q}' || exit 10
if ! XONE_VERSION=0.6.1-battery bash ./install.sh; then
  echo XPADFOURGE_DRIVER_FAILED
  cd /; rm -rf '{q}'
  exit 11
fi
if [ -f install/firmware.sh ]; then
  if bash ./install/firmware.sh --skip-disclaimer; then
    echo XPADFOURGE_FIRMWARE_OK
  else
    echo XPADFOURGE_FIRMWARE_FAILED
  fi
else
  echo XPADFOURGE_FIRMWARE_MISSING
fi
echo XPADFOURGE_DONE
cd /; rm -rf '{q}'
"#
    );

    let output = Command::new("pkexec")
        .args(["bash", "-lc", &cmd])
        .output()
        .map_err(|e| format!("не удалось запустить pkexec: {e}"))?;

    let stdout = String::from_utf8_lossy(&output.stdout);
    let stderr = String::from_utf8_lossy(&output.stderr);
    let _ = fs::remove_dir_all(&tmp);

    if !output.status.success() || !stdout.contains("XPADFOURGE_DONE") {
        let detail = [stdout.trim(), stderr.trim()]
            .into_iter()
            .filter(|s| !s.is_empty())
            .collect::<Vec<_>>()
            .join("\n");
        return Err(format!(
            "Установка драйвера не завершена (код {:?}). {}",
            output.status.code(),
            detail
        ));
    }

    if stdout.contains("XPADFOURGE_FIRMWARE_OK") {
        Ok("Драйвер xone установлен, прошивка донгла установлена. Рекомендуется перезагрузка.".into())
    } else if stdout.contains("XPADFOURGE_FIRMWARE_FAILED") {
        Ok("Драйвер xone установлен, но прошивку донгла установить не удалось (нужны bsdtar/curl и доступ к сети). Рекомендуется перезагрузка.".into())
    } else {
        Ok("Драйвер xone установлен. Рекомендуется перезагрузка.".into())
    }
}

fn xmorpheo_curve(kind: &str, deadzone: f32, expo: f32) -> String {
    let dz = deadzone.clamp(0.0, 0.9);
    match kind {
        "unipolar" => format!("normalize(x, {dz:.3})"),
        _ if expo > 0.01 => format!(
            "pow(clamp((abs(x) - {dz:.3}) / (1 - {dz:.3}), 0, 1), {:.3}) * sign(x)",
            1.0 + expo
        ),
        _ => format!("clamp((abs(x) - {dz:.3}) / (1 - {dz:.3}), 0, 1) * sign(x)"),
    }
}

fn xmorpheo_config(info: &DeviceInfo, profile: &Profile) -> String {
    let dz = profile.deadzone.clone();
    let left = xmorpheo_curve("centered", dz.left as f32 / 100.0, dz.left_curve);
    let right = xmorpheo_curve("centered", dz.right as f32 / 100.0, dz.right_curve);
    let trigger = xmorpheo_curve("unipolar", dz.triggers as f32 / 100.0, 0.0);
    format!(
        "# Generated by XPadFourge\n[[device]]\nvendor = 0x{:04x}\nproduct = 0x{:04x}\n\n[[device.axis]]\nusage = \"X\"\ncurve = \"{left}\"\n\n[[device.axis]]\nusage = \"Y\"\ncurve = \"{left}\"\n\n[[device.axis]]\nusage = \"Rx\"\ncurve = \"{right}\"\n\n[[device.axis]]\nusage = \"Ry\"\ncurve = \"{right}\"\n\n[[device.axis]]\nusage = \"Z\"\nkind = \"unipolar\"\ncurve = \"{trigger}\"\n\n[[device.axis]]\nusage = \"Rz\"\nkind = \"unipolar\"\ncurve = \"{trigger}\"\n",
        info.vendor_id, info.product_id
    )
}

#[tauri::command]
fn apply_deadzone(profile: Profile) -> Result<ApplyResult, String> {
    let info = find_device(&profile.device_id)?;
    let d = &profile.deadzone;
    if d.kind != "circular" {
        // xmorpheo currently applies per-axis deadzones; absolute deadzone kinds
        // are still approximated by the circular-ish per-axis curves for now.
    }
    config::put(profile.clone())?;
    if !which("xmorpheo") {
        return Ok(ApplyResult {
            applied: false,
            message: "Профиль сохранён. xmorpheo не установлен — значения применятся в приложении, но не в играх.".into(),
        });
    }
    let cfg = xmorpheo_config(&info, &profile);
    let path = format!(
        "/etc/xmorpheo/conf.d/50-padforge-{:04x}-{:04x}.toml",
        info.vendor_id, info.product_id
    );
    let mut child = Command::new("pkexec")
        .args(["tee", &path])
        .stdin(std::process::Stdio::piped())
        .stdout(std::process::Stdio::null())
        .spawn()
        .map_err(|e| format!("не удалось записать конфигурацию xmorpheo: {e}"))?;
    {
        use std::io::Write;
        if let Some(stdin) = child.stdin.as_mut() {
            stdin.write_all(cfg.as_bytes()).map_err(|e| e.to_string())?;
        }
    }
    let status = child.wait().map_err(|e| e.to_string())?;
    if !status.success() {
        return Err("не удалось записать /etc/xmorpheo/conf.d (pkexec отменён?)".into());
    }
    let status = Command::new("pkexec")
        .args(["xmorpheo", "attach", "--all", "--replace"])
        .status()
        .map_err(|e| format!("не удалось применить xmorpheo: {e}"))?;
    if status.success() {
        Ok(ApplyResult {
            applied: true,
            message: "Мёртвые зоны применены через xmorpheo (HID-BPF)".into(),
        })
    } else {
        Ok(ApplyResult {
            applied: false,
            message: "Конфигурация записана, но xmorpheo attach вернул ошибку".into(),
        })
    }
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .manage(AppState::default())
        .setup(|app| {
            // Отладочный хук (только debug-сборка): PADFORGE_DEBUG_JS="openView('settings')"
            // выполняет произвольный JS после загрузки окна (для UI-тестов).
            #[cfg(debug_assertions)]
            {
                if let Ok(js) = std::env::var("PADFORGE_DEBUG_JS") {
                    let handle = app.handle().clone();
                    std::thread::spawn(move || {
                        std::thread::sleep(Duration::from_millis(1800));
                        if let Some(window) = handle.get_webview_window("main") {
                            let _ = window.eval(&js);
                        }
                    });
                }
            }
            let _ = app;
            Ok(())
        })
        .on_window_event(|window, event| {
            if let tauri::WindowEvent::Destroyed = event {
                if let Some(state) = window.try_state::<AppState>() {
                    let mut monitors = state.monitors.lock().unwrap();
                    for (_, flag) in monitors.drain() {
                        flag.store(true, Ordering::Relaxed);
                    }
                }
            }
        })
        .invoke_handler(tauri::generate_handler![
            list_devices,
            set_led,
            get_profile,
            save_profile,
            reset_profile,
            set_color,
            start_input,
            stop_input,
            stop_all_input,
            calibrate,
            firmware_info,
            update_firmware,
            driver_status,
            install_driver,
            apply_deadzone,
        ])
        .run(tauri::generate_context!())
        .expect("error while running XPadFourge");
}
