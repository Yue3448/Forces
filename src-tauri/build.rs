fn main() {
    let manifest = tauri_build::AppManifest::new().commands(&[
        "snapshot",
        "read_statement_clipboard",
        "inspect_statement_clipboard",
        "open_problem_page",
        "list_clipboard_statements",
        "save_clipboard_statement",
        "delete_clipboard_statement",
        "statement",
        "import_statement",
        "receive_samples",
        "stop_receiver",
        "synchronize",
        "clear_catalog",
        "helper",
        "run_suite",
    ]);
    tauri_build::try_build(tauri_build::Attributes::new().app_manifest(manifest)).unwrap();
}
