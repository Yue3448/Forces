fn main() {
    let manifest = tauri_build::AppManifest::new().commands(&[
        "snapshot",
        "statement",
        "synchronize",
        "clear_catalog",
        "helper",
    ]);
    tauri_build::try_build(tauri_build::Attributes::new().app_manifest(manifest)).unwrap();
}
