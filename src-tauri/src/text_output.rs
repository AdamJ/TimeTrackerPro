use tauri::AppHandle;
use tauri_plugin_clipboard_manager::ClipboardExt;

// The web view can't be relied on to take text out of the app: WKWebView
// cancels `<a download>` unless the window has a download handler, and may
// refuse `navigator.clipboard`. These commands do both natively.

#[tauri::command]
pub fn copy_text(app: AppHandle, text: String) -> Result<(), String> {
    app.clipboard().write_text(text).map_err(|e| e.to_string())
}

/// Asks where to save, then writes the file. Returns the name it was saved
/// under, or `None` when the dialog was closed. The path only ever comes from
/// the dialog, never from the frontend.
#[cfg(desktop)]
#[tauri::command]
pub async fn save_text_file(
    window: tauri::WebviewWindow,
    name: String,
    content: String,
) -> Result<Option<String>, String> {
    use tauri_plugin_dialog::DialogExt;

    let (tx, rx) = tokio::sync::oneshot::channel();
    window
        .dialog()
        .file()
        .set_parent(&window)
        .set_file_name(name)
        .save_file(move |path| {
            let _ = tx.send(path);
        });
    let Some(path) = rx.await.map_err(|e| e.to_string())? else {
        return Ok(None);
    };
    let path = path.into_path().map_err(|e| e.to_string())?;
    write_text_file(&path, &content).await.map(Some).map_err(|e| e.to_string())
}

#[cfg(desktop)]
async fn write_text_file(path: &std::path::Path, content: &str) -> std::io::Result<String> {
    tokio::fs::write(path, content).await?;
    Ok(path.file_name().unwrap_or_default().to_string_lossy().into_owned())
}

#[cfg(all(test, desktop))]
mod tests {
    use super::*;

    #[tokio::test]
    async fn writes_the_text_and_returns_the_chosen_name() {
        let dir = tempfile::tempdir().unwrap();
        let path = dir.path().join("renamed.md");
        let name = write_text_file(&path, "# Café\n").await.unwrap();
        assert_eq!(name, "renamed.md");
        assert_eq!(std::fs::read_to_string(&path).unwrap(), "# Café\n");
    }

    #[tokio::test]
    async fn reports_a_file_that_cannot_be_written() {
        let dir = tempfile::tempdir().unwrap();
        assert!(write_text_file(&dir.path().join("missing/report.md"), "x").await.is_err());
    }
}
