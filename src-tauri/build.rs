fn main() {
    let manifest = tauri_build::AppManifest::new().commands(&[
        "snapshot",
        "statement",
        "import_statement",
        "receive_samples",
        "stop_receiver",
        "synchronize",
        "clear_catalog",
        "helper",
    ]);
    tauri_build::try_build(tauri_build::Attributes::new().app_manifest(manifest)).unwrap();
}
