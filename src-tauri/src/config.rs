use serde::{Deserialize, Serialize};
use std::collections::HashMap;
use std::fs;
use std::path::PathBuf;
use std::sync::Mutex;

use once_cell::sync::Lazy;

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(default)]
pub struct Deadzone {
    pub kind: String,
    pub left: u8,
    pub right: u8,
    pub triggers: u8,
    pub curve: String,
    pub left_curve: f32,
    pub right_curve: f32,
}

impl Default for Deadzone {
    fn default() -> Self {
        Self {
            kind: "circular".into(),
            left: 12,
            right: 15,
            triggers: 8,
            curve: "linear".into(),
            left_curve: 0.0,
            right_curve: 0.0,
        }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
#[serde(default)]
pub struct AxisCalibration {
    pub min: i32,
    pub max: i32,
    pub center: i32,
    pub jitter: i32,
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
#[serde(default)]
pub struct Calibration {
    pub left_x: AxisCalibration,
    pub left_y: AxisCalibration,
    pub right_x: AxisCalibration,
    pub right_y: AxisCalibration,
    pub left_trigger: AxisCalibration,
    pub right_trigger: AxisCalibration,
    pub calibrated_at: Option<u64>,
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
#[serde(default)]
pub struct ButtonMapping {
    pub profile: String,
    pub bindings: HashMap<String, String>,
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
#[serde(default)]
pub struct Profile {
    pub device_id: String,
    pub name: String,
    pub model: String,
    pub color: Option<String>,
    pub deadzone: Deadzone,
    pub calibration: Calibration,
    pub led_mode: Option<u8>,
    pub led_brightness: Option<u8>,
    pub led_color: Option<String>,
    pub buttons: Option<ButtonMapping>,
    pub response_curve: Option<String>,
}

fn config_dir() -> PathBuf {
    dirs::config_dir()
        .unwrap_or_else(|| PathBuf::from("."))
        .join("padforge")
}

fn profiles_path() -> PathBuf {
    config_dir().join("profiles.json")
}

static PROFILES: Lazy<Mutex<HashMap<String, Profile>>> =
    Lazy::new(|| Mutex::new(load_all()));

fn load_all() -> HashMap<String, Profile> {
    let path = profiles_path();
    match fs::read_to_string(&path) {
        Ok(text) => serde_json::from_str(&text).unwrap_or_default(),
        Err(_) => HashMap::new(),
    }
}

fn persist(map: &HashMap<String, Profile>) -> Result<(), String> {
    let dir = config_dir();
    fs::create_dir_all(&dir).map_err(|e| format!("не удалось создать {}: {e}", dir.display()))?;
    let text = serde_json::to_string_pretty(map).map_err(|e| e.to_string())?;
    fs::write(profiles_path(), text).map_err(|e| format!("не удалось сохранить профили: {e}"))
}

pub fn get(device_id: &str) -> Profile {
    let map = PROFILES.lock().unwrap();
    map.get(device_id).cloned().unwrap_or_default()
}

pub fn put(profile: Profile) -> Result<Profile, String> {
    let mut map = PROFILES.lock().unwrap();
    map.insert(profile.device_id.clone(), profile.clone());
    persist(&map)?;
    Ok(profile)
}

pub fn remove(device_id: &str) -> Profile {
    let mut map = PROFILES.lock().unwrap();
    map.remove(device_id);
    let _ = persist(&map);
    Profile::default()
}

pub fn color_override(device_id: &str) -> Option<String> {
    get(device_id).color
}
