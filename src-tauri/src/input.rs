use evdev::{AbsoluteAxisCode, Device, EventType, InputEvent, KeyCode};
use serde::Serialize;
use std::os::fd::AsRawFd;
use std::path::Path;
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::Arc;
use std::time::{Duration, Instant};

#[derive(Debug, Clone, Serialize)]
pub struct InputPayload {
    pub device_id: String,
    pub kind: String,
    pub code: String,
    pub value: i32,
}

#[derive(Debug, Clone, Serialize)]
pub struct InputError {
    pub device_id: String,
    pub message: String,
}

pub fn code_name(ev: &InputEvent) -> String {
    match ev.event_type() {
        EventType::KEY => format!("{:?}", KeyCode::new(ev.code())),
        EventType::ABSOLUTE => format!("{:?}", AbsoluteAxisCode(ev.code())),
        other => format!("{other:?}:{}", ev.code()),
    }
}

/// Блокирующее чтение событий с опросом флага остановки.
pub fn monitor_loop<F>(
    node: &str,
    device_id: String,
    stop: Arc<AtomicBool>,
    mut on_event: F,
) -> Result<(), String>
where
    F: FnMut(InputPayload),
{
    let mut dev = Device::open(Path::new(node))
        .map_err(|e| format!("не удалось открыть {node}: {e} (нужны права на /dev/input)"))?;
    let fd = dev.as_raw_fd();

    while !stop.load(Ordering::Relaxed) {
        let mut pfd = libc::pollfd {
            fd,
            events: libc::POLLIN,
            revents: 0,
        };
        let rc = unsafe { libc::poll(&mut pfd, 1, 150) };
        if rc < 0 {
            let err = std::io::Error::last_os_error();
            if err.kind() == std::io::ErrorKind::Interrupted {
                continue;
            }
            return Err(format!("poll: {err}"));
        }
        if rc == 0 {
            continue;
        }
        if let Ok(events) = dev.fetch_events() {
            for ev in events {
                let kind = match ev.event_type() {
                    EventType::KEY => "key",
                    EventType::ABSOLUTE => "abs",
                    _ => continue,
                };
                on_event(InputPayload {
                    device_id: device_id.clone(),
                    kind: kind.to_string(),
                    code: code_name(&ev),
                    value: ev.value(),
                });
            }
        }
    }
    Ok(())
}

#[derive(Debug, Clone, Default)]
pub struct CollectedAxes {
    pub samples: Vec<(String, Vec<i32>)>,
    pub spans: std::collections::HashMap<String, i32>,
}

/// Собирает сырые значения осей за interval для автокалибровки.
pub fn collect_axes(node: &str, duration: Duration) -> Result<CollectedAxes, String> {
    let mut dev = Device::open(Path::new(node))
        .map_err(|e| format!("не удалось открыть {node}: {e} (нужны права на /dev/input)"))?;
    let fd = dev.as_raw_fd();
    let start = Instant::now();
    let mut samples: std::collections::HashMap<String, Vec<i32>> = std::collections::HashMap::new();
    let mut spans: std::collections::HashMap<String, i32> = std::collections::HashMap::new();
    if let Ok(infos) = dev.get_absinfo() {
        for (code, info) in infos {
            let span = (info.maximum() - info.minimum()).max(1);
            spans.insert(format!("{code:?}"), span);
        }
    }

    // Начальный снимок осей: гарантирует данные даже без новых событий.
    if let Ok(state) = dev.get_abs_state() {
        for (code, idx) in [
            (AbsoluteAxisCode::ABS_X, AbsoluteAxisCode::ABS_X.0 as usize),
            (AbsoluteAxisCode::ABS_Y, AbsoluteAxisCode::ABS_Y.0 as usize),
            (AbsoluteAxisCode::ABS_RX, AbsoluteAxisCode::ABS_RX.0 as usize),
            (AbsoluteAxisCode::ABS_RY, AbsoluteAxisCode::ABS_RY.0 as usize),
            (AbsoluteAxisCode::ABS_Z, AbsoluteAxisCode::ABS_Z.0 as usize),
            (AbsoluteAxisCode::ABS_RZ, AbsoluteAxisCode::ABS_RZ.0 as usize),
        ] {
            let _ = code;
            if idx < state.len() {
                let name = format!("{:?}", AbsoluteAxisCode(idx as u16));
                if matches!(
                    name.as_str(),
                    "ABS_X" | "ABS_Y" | "ABS_RX" | "ABS_RY" | "ABS_Z" | "ABS_RZ"
                ) {
                    samples.entry(name).or_default().push(state[idx].value);
                }
            }
        }
    }

    while start.elapsed() < duration {
        let mut pfd = libc::pollfd {
            fd,
            events: libc::POLLIN,
            revents: 0,
        };
        let rc = unsafe { libc::poll(&mut pfd, 1, 50) };
        if rc <= 0 {
            continue;
        }
        if let Ok(events) = dev.fetch_events() {
            for ev in events {
                if ev.event_type() == EventType::ABSOLUTE {
                    let name = code_name(&ev);
                    if matches!(
                        name.as_str(),
                        "ABS_X"
                            | "ABS_Y"
                            | "ABS_RX"
                            | "ABS_RY"
                            | "ABS_Z"
                            | "ABS_RZ"
                            | "ABS_HAT0X"
                            | "ABS_HAT0Y"
                    ) {
                        samples.entry(name).or_default().push(ev.value());
                    }
                }
            }
        }
    }
    Ok(CollectedAxes {
        samples: samples.into_iter().collect(),
        spans,
    })
}
