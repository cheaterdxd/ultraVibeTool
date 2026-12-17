use portable_pty::{native_pty_system, Child as PtyChild, CommandBuilder, MasterPty, PtySize};
use serde::Serialize;
use std::collections::HashMap;
use std::io::{Read, Write};
use std::process::Command;
use std::sync::Mutex;
use std::time::{Duration, Instant};
use sysinfo::{Disks, System};
use tauri::{
    AppHandle, Emitter, LogicalPosition, LogicalSize, Manager, Position, RunEvent, Size, State,
    WebviewUrl, WebviewWindow, WebviewWindowBuilder,
};

#[cfg(target_os = "windows")]
use std::os::windows::process::CommandExt;

#[cfg(target_os = "windows")]
const CREATE_NO_WINDOW: u32 = 0x08000000;

struct PtySessionHandle {
    master: Box<dyn MasterPty + Send>,
    writer: Box<dyn Write + Send>,
    child: Box<dyn PtyChild + Send + Sync>,
    pid: u32,
}

struct WorkspaceState {
    system: Mutex<System>,
    disks_cache: Mutex<(Disks, Instant)>,
    pty_sessions: Mutex<HashMap<String, PtySessionHandle>>,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct SystemResourcesPayload {
    cpu_percent: f32,
    memory_used_gb: f64,
    memory_total_gb: f64,
    memory_percent: u32,
    disk_used_percent: u32,
    cpu_cores: usize,
    uptime_seconds: u64,
}

#[derive(Clone, Serialize)]
#[serde(rename_all = "camelCase")]
struct PtyOutputEvent {
    session_id: String,
    data: String,
}

#[derive(Clone, Serialize)]
#[serde(rename_all = "camelCase")]
struct PtyExitEvent {
    session_id: String,
}

fn parse_cli_args(raw: &str) -> Vec<String> {
    let mut args = Vec::new();
    let mut current = String::new();
    let mut quote: Option<char> = None;

    for ch in raw.chars() {
        match quote {
            Some(q) if ch == q => quote = None,
            Some(_) => current.push(ch),
            None if ch == '"' || ch == '\'' => quote = Some(ch),
            None if ch.is_whitespace() => {
                if !current.is_empty() {
                    args.push(std::mem::take(&mut current));
                }
            }
            None => current.push(ch),
        }
    }
    if !current.is_empty() {
        args.push(current);
    }
    args
}

fn terminate_pty_handle(mut handle: PtySessionHandle) {
    #[cfg(target_os = "windows")]
    if handle.pid > 0 {
        let pid_str = handle.pid.to_string();
        let _ = Command::new("taskkill")
            .args(["/F", "/T", "/PID", &pid_str])
            .creation_flags(CREATE_NO_WINDOW)
            .spawn();
    }
    let _ = handle.child.kill();
}

/// Switches the native window between full Extend dashboard and floating macOS-style Dock bar.
#[tauri::command]
fn set_dock_mode(window: WebviewWindow, collapsed: bool, item_count: u32) -> Result<(), String> {
    if collapsed {
        let monitor = window
            .current_monitor()
            .map_err(|e| e.to_string())?
            .ok_or_else(|| "Không xác định được màn hình hiện tại".to_string())?;

        let scale = monitor.scale_factor();
        let screen_w = monitor.size().width as f64 / scale;
        let screen_h = monitor.size().height as f64 / scale;

        let clamped_items = item_count.clamp(1, 12) as f64;
        let dock_w = (clamped_items * 60.0 + 210.0).clamp(360.0, (screen_w - 48.0).max(360.0));
        let dock_h = 132.0;

        let pos_x = ((screen_w - dock_w) / 2.0).max(16.0);
        let pos_y = (screen_h - dock_h - 18.0).max(16.0);

        window.set_decorations(false).map_err(|e| e.to_string())?;
        window.set_shadow(false).map_err(|e| e.to_string())?;
        window.set_always_on_top(true).map_err(|e| e.to_string())?;
        window.set_resizable(false).map_err(|e| e.to_string())?;
        window
            .set_size(Size::Logical(LogicalSize {
                width: dock_w,
                height: dock_h,
            }))
            .map_err(|e| e.to_string())?;
        window
            .set_position(Position::Logical(LogicalPosition { x: pos_x, y: pos_y }))
            .map_err(|e| e.to_string())?;
    } else {
        window.set_always_on_top(false).map_err(|e| e.to_string())?;
        window.set_decorations(true).map_err(|e| e.to_string())?;
        window.set_shadow(true).map_err(|e| e.to_string())?;
        window.set_resizable(true).map_err(|e| e.to_string())?;
        window
            .set_size(Size::Logical(LogicalSize {
                width: 1240.0,
                height: 820.0,
            }))
            .map_err(|e| e.to_string())?;
        window.center().map_err(|e| e.to_string())?;
    }
    Ok(())
}

/// Opens a web app URL directly inside a lightweight native WebView2 / WKWebView window (no Chrome).
#[tauri::command]
fn open_in_app_window(
    app: AppHandle,
    project_id: String,
    title: String,
    url: String,
) -> Result<(), String> {
    let trimmed = url.trim();
    if !(trimmed.starts_with("http://") || trimmed.starts_with("https://")) {
        return Err("Chỉ hỗ trợ mở liên kết http:// hoặc https://.".into());
    }

    let safe_label: String = format!(
        "app-{}",
        project_id
            .chars()
            .filter(|c| c.is_ascii_alphanumeric() || *c == '-' || *c == '_')
            .collect::<String>()
    );

    if let Some(existing) = app.get_webview_window(&safe_label) {
        let _ = existing.unminimize();
        let _ = existing.set_focus();
        return Ok(());
    }

    let parsed = trimmed
        .parse::<tauri::Url>()
        .map_err(|e| format!("URL không hợp lệ: {}", e))?;

    WebviewWindowBuilder::new(&app, safe_label, WebviewUrl::External(parsed))
        .title(if title.trim().is_empty() {
            "VibeDock App"
        } else {
            title.trim()
        })
        .inner_size(1120.0, 760.0)
        .center()
        .build()
        .map_err(|e| format!("Không thể tạo cửa sổ WebView: {}", e))?;

    Ok(())
}

/// Spawns a local executable directly without shell interpolation.
#[tauri::command]
fn launch_exe(path: String, args: String) -> Result<u32, String> {
    let trimmed = path.trim();
    if trimmed.is_empty() {
        return Err("Đường dẫn tệp thực thi không được để trống.".into());
    }
    let parsed_args = parse_cli_args(&args);
    let child = Command::new(trimmed)
        .args(parsed_args)
        .spawn()
        .map_err(|e| format!("Không thể khởi chạy tệp EXE: {}", e))?;
    Ok(child.id())
}

/// Spawns a real interactive OS Pseudo-Terminal (Windows ConPTY / Unix PTY)
/// supporting full TUI AI coding agents (codex, claude, agy, ssh) with live ANSI streaming.
#[tauri::command]
fn spawn_pty_session(
    app: AppHandle,
    state: State<WorkspaceState>,
    session_id: String,
    command: String,
    working_dir: String,
    shell: String,
    cols: u16,
    rows: u16,
) -> Result<u32, String> {
    // Terminate any existing PTY session with the same id first
    if let Ok(mut sessions) = state.pty_sessions.lock() {
        if let Some(old_handle) = sessions.remove(&session_id) {
            terminate_pty_handle(old_handle);
        }
    }

    let pty_system = native_pty_system();
    let pair = pty_system
        .openpty(PtySize {
            rows: rows.clamp(8, 200),
            cols: cols.clamp(20, 400),
            pixel_width: 0,
            pixel_height: 0,
        })
        .map_err(|e| format!("Không thể khởi tạo ConPTY: {}", e))?;

    let mut cmd = {
        #[cfg(target_os = "windows")]
        {
            match shell.as_str() {
                "powershell" => {
                    let mut c = CommandBuilder::new("powershell.exe");
                    c.args(["-NoLogo", "-NoProfile"]);
                    c
                }
                "wsl" | "bash" => CommandBuilder::new("wsl.exe"),
                _ => {
                    // Default to lightest native Windows shell: cmd.exe (~3 MB)
                    CommandBuilder::new("cmd.exe")
                }
            }
        }

        #[cfg(not(target_os = "windows"))]
        {
            let _ = shell;
            let user_shell = std::env::var("SHELL").unwrap_or_else(|_| "/bin/bash".to_string());
            CommandBuilder::new(user_shell)
        }
    };

    if !working_dir.trim().is_empty() {
        cmd.cwd(working_dir.trim());
    }
    cmd.env("TERM", "xterm-256color");
    cmd.env("COLORTERM", "truecolor");

    let child = pair
        .slave
        .spawn_command(cmd)
        .map_err(|e| format!("Không thể khởi chạy shell trong PTY: {}", e))?;

    let pid = child.process_id().unwrap_or(0);

    let mut reader = pair
        .master
        .try_clone_reader()
        .map_err(|e| format!("Không thể mở luồng đọc PTY: {}", e))?;
    let mut writer = pair
        .master
        .take_writer()
        .map_err(|e| format!("Không thể mở luồng ghi PTY: {}", e))?;

    // Send startup command (e.g., `codex`, `claude`, `agy`, `ssh user@host`) if specified
    let trimmed_cmd = command.trim();
    if !trimmed_cmd.is_empty() {
        let startup_line = format!("{}\r\n", trimmed_cmd);
        let _ = writer.write_all(startup_line.as_bytes());
        let _ = writer.flush();
    }

    // Stream raw UTF-8 / ANSI bytes directly to xterm.js without line-buffering lag
    let app_clone = app.clone();
    let id_clone = session_id.clone();
    std::thread::spawn(move || {
        let mut buf = [0u8; 4096];
        loop {
            match reader.read(&mut buf) {
                Ok(0) => break,
                Ok(n) => {
                    let chunk = String::from_utf8_lossy(&buf[..n]).to_string();
                    let _ = app_clone.emit(
                        "pty-output",
                        PtyOutputEvent {
                            session_id: id_clone.clone(),
                            data: chunk,
                        },
                    );
                }
                Err(_) => break,
            }
        }
        let _ = app_clone.emit("pty-exit", PtyExitEvent { session_id: id_clone });
    });

    if let Ok(mut sessions) = state.pty_sessions.lock() {
        sessions.insert(
            session_id,
            PtySessionHandle {
                master: pair.master,
                writer,
                child,
                pid,
            },
        );
    }

    Ok(pid)
}

/// Writes raw keystrokes (arrows, Ctrl+C, Tab, UTF-8 text) directly into the active ConPTY.
#[tauri::command]
fn write_pty_input(
    state: State<WorkspaceState>,
    session_id: String,
    data: String,
) -> Result<(), String> {
    let mut sessions = state.pty_sessions.lock().map_err(|e| e.to_string())?;
    let handle = sessions
        .get_mut(&session_id)
        .ok_or_else(|| "Phiên PTY chưa được khởi chạy.".to_string())?;
    handle
        .writer
        .write_all(data.as_bytes())
        .map_err(|e| e.to_string())?;
    handle.writer.flush().map_err(|e| e.to_string())?;
    Ok(())
}

/// Resizes the native ConPTY buffer whenever the xterm.js viewport or split layout changes.
#[tauri::command]
fn resize_pty_session(
    state: State<WorkspaceState>,
    session_id: String,
    cols: u16,
    rows: u16,
) -> Result<(), String> {
    let sessions = state.pty_sessions.lock().map_err(|e| e.to_string())?;
    if let Some(handle) = sessions.get(&session_id) {
        handle
            .master
            .resize(PtySize {
                rows: rows.clamp(8, 200),
                cols: cols.clamp(20, 400),
                pixel_width: 0,
                pixel_height: 0,
            })
            .map_err(|e| e.to_string())?;
    }
    Ok(())
}

/// Cleanly stops a ConPTY session and kills its child process tree on Windows.
#[tauri::command]
fn close_pty_session(state: State<WorkspaceState>, session_id: String) -> Result<(), String> {
    if let Ok(mut sessions) = state.pty_sessions.lock() {
        if let Some(handle) = sessions.remove(&session_id) {
            terminate_pty_handle(handle);
        }
    }
    Ok(())
}

/// Returns real-time OS CPU, RAM, cached Disk (15s TTL), and Uptime metrics via sysinfo.
#[tauri::command]
fn get_system_resources(state: State<WorkspaceState>) -> Result<SystemResourcesPayload, String> {
    let mut sys = state.system.lock().map_err(|e| e.to_string())?;
    sys.refresh_cpu_usage();
    sys.refresh_memory();

    let cpu_percent = (sys.global_cpu_usage() * 10.0).round() / 10.0;
    let total_bytes = sys.total_memory() as f64;
    let used_bytes = sys.used_memory() as f64;
    let memory_total_gb = ((total_bytes / 1_073_741_824.0) * 10.0).round() / 10.0;
    let memory_used_gb = ((used_bytes / 1_073_741_824.0) * 10.0).round() / 10.0;
    let memory_percent = if total_bytes > 0.0 {
        ((used_bytes / total_bytes) * 100.0).round() as u32
    } else {
        0
    };

    let mut disks_guard = state.disks_cache.lock().map_err(|e| e.to_string())?;
    if disks_guard.1.elapsed() >= Duration::from_secs(15) {
        disks_guard.0.refresh(true);
        disks_guard.1 = Instant::now();
    }
    let (disk_total, disk_avail) = disks_guard.0.list().iter().fold((0u64, 0u64), |acc, d| {
        (acc.0 + d.total_space(), acc.1 + d.available_space())
    });
    let disk_used_percent = if disk_total > 0 {
        (((disk_total - disk_avail) as f64 / disk_total as f64) * 100.0).round() as u32
    } else {
        0
    };

    Ok(SystemResourcesPayload {
        cpu_percent,
        memory_used_gb,
        memory_total_gb,
        memory_percent,
        disk_used_percent,
        cpu_cores: sys.cpus().len(),
        uptime_seconds: System::uptime(),
    })
}

/// Opens a validated http/https URL in the user's default system browser.
#[tauri::command]
fn open_external_url(url: String) -> Result<(), String> {
    let trimmed = url.trim();
    if !(trimmed.starts_with("http://") || trimmed.starts_with("https://")) {
        return Err("Chỉ cho phép mở liên kết http:// hoặc https://.".into());
    }

    #[cfg(target_os = "windows")]
    Command::new("cmd")
        .args(["/C", "start", "", trimmed])
        .creation_flags(CREATE_NO_WINDOW)
        .spawn()
        .map_err(|e| e.to_string())?;

    #[cfg(target_os = "macos")]
    Command::new("open")
        .arg(trimmed)
        .spawn()
        .map_err(|e| e.to_string())?;

    #[cfg(all(unix, not(target_os = "macos")))]
    Command::new("xdg-open")
        .arg(trimmed)
        .spawn()
        .map_err(|e| e.to_string())?;

    Ok(())
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let mut sys = System::new();
    sys.refresh_cpu_usage();
    sys.refresh_memory();

    let app = tauri::Builder::default()
        .manage(WorkspaceState {
            system: Mutex::new(sys),
            disks_cache: Mutex::new((Disks::new_with_refreshed_list(), Instant::now())),
            pty_sessions: Mutex::new(HashMap::new()),
        })
        .invoke_handler(tauri::generate_handler![
            set_dock_mode,
            open_in_app_window,
            launch_exe,
            spawn_pty_session,
            write_pty_input,
            resize_pty_session,
            close_pty_session,
            get_system_resources,
            open_external_url
        ])
        .build(tauri::generate_context!())
        .expect("error while building VibeDock Tauri application");

    app.run(|app_handle, event| {
        if let RunEvent::Exit = event {
            if let Some(state) = app_handle.try_state::<WorkspaceState>() {
                if let Ok(mut sessions) = state.pty_sessions.lock() {
                    for (_, handle) in sessions.drain() {
                        terminate_pty_handle(handle);
                    }
                }
            }
        }
    });
}
