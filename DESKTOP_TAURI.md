# Đóng gói VibeDock thành Desktop App siêu nhẹ (Tauri v2)

VibeDock đã được cấu hình sẵn thư mục `src-tauri/` để đóng gói thành ứng dụng desktop gọn nhẹ (~5–10 MB, sử dụng WebView2 trên Windows / WKWebView trên macOS) kèm hỗ trợ:
- **Chế độ Extend / Collapse thành thanh Dock lơ lửng kiểu macOS** (cửa sổ trong suốt, không viền, luôn nổi trên cùng `alwaysOnTop`, tự căn giữa cạnh dưới màn hình).
- **Mở liên kết bằng cửa sổ WebView2 gốc siêu nhẹ** ngay trong VibeDock (không mở Chrome nặng nề).
- **Terminal Windows ConPTY thật (`portable-pty` + `xterm.js`)**: chạy song song các AI coding agent tương tác đầy đủ như **Codex CLI, Claude CLI, Agy CLI, SSH → Claude** trong một cửa sổ chia đôi (mặc định dùng `CMD` siêu nhẹ ~3 MB, hỗ trợ `PowerShell` và `WSL`), tự động resize và dọn sạch tiến trình khi thoát app.
- **Giám sát tài nguyên hệ thống thật (CPU, RAM, Ổ đĩa cache 15s, Uptime)** qua thư viện Rust `sysinfo` và **khởi chạy `.exe` trực tiếp**.

## Yêu cầu trên máy cá nhân
1. Cài [Node.js](https://nodejs.org/) (>= 18) và [Rust](https://rustup.rs/).
2. Trên Windows: đảm bảo đã có Microsoft Edge WebView2 Runtime (có sẵn trên Windows 10/11).
3. Cài đặt Tauri CLI (chỉ cần 1 lần):
   ```bash
   cargo install tauri-cli --version "^2"
   ```

## Chạy thử & Build file cài đặt
```bash
npm install
# Chạy chế độ phát triển trên desktop thật
cargo tauri dev

# Đóng gói file cài đặt (.msi / .exe trên Windows, .dmg trên macOS)
cargo tauri build
```
