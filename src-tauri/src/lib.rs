//! Lousa — núcleo em Rust: cofre de páginas, busca e exportação.

pub mod export;
pub mod search;
pub mod vault;

use serde::{Deserialize, Serialize};
use serde_json::Value;
use std::path::PathBuf;
use std::sync::Mutex;
#[cfg(target_os = "macos")]
use tauri::menu::{Menu, MenuItem, PredefinedMenuItem, Submenu};
use tauri::{AppHandle, Emitter, Manager, RunEvent, State, WebviewWindow};

use search::SearchHit;
use vault::{PageData, PageMeta, Vault};

struct AppState {
    vault: Mutex<Vault>,
}

#[derive(Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase")]
struct Config {
    vault_path: Option<String>,
}

fn config_path(app: &AppHandle) -> Result<PathBuf, String> {
    Ok(app.path().app_config_dir().map_err(|e| e.to_string())?.join("config.json"))
}

fn read_config(app: &AppHandle) -> Config {
    config_path(app)
        .ok()
        .and_then(|p| std::fs::read_to_string(p).ok())
        .and_then(|s| serde_json::from_str(&s).ok())
        .unwrap_or_default()
}

fn default_vault_path(app: &AppHandle) -> PathBuf {
    app.path()
        .document_dir()
        .or_else(|_| app.path().home_dir())
        .unwrap_or_else(|_| PathBuf::from("."))
        .join("Lousa")
}

type CmdResult<T> = Result<T, String>;

fn with_vault<T>(state: &State<AppState>, f: impl FnOnce(&mut Vault) -> CmdResult<T>) -> CmdResult<T> {
    let mut v = state.vault.lock().map_err(|_| "cofre indisponível".to_string())?;
    f(&mut v)
}

#[tauri::command]
fn list_pages(state: State<AppState>) -> CmdResult<Vec<PageMeta>> {
    with_vault(&state, |v| Ok(v.list()))
}

#[tauri::command]
fn create_page(state: State<AppState>, parent_id: Option<String>, title: String) -> CmdResult<PageMeta> {
    with_vault(&state, |v| v.create(parent_id, title))
}

#[tauri::command]
fn load_page(state: State<AppState>, id: String) -> CmdResult<PageData> {
    with_vault(&state, |v| v.load(&id))
}

#[tauri::command]
fn save_page(
    state: State<AppState>,
    id: String,
    title: String,
    icon: Option<String>,
    content: Value,
    text: String,
) -> CmdResult<PageMeta> {
    with_vault(&state, |v| v.save(&id, title, icon, content, text))
}

#[tauri::command]
fn update_page_meta(state: State<AppState>, id: String, title: Option<String>, icon: Option<String>) -> CmdResult<PageMeta> {
    with_vault(&state, |v| v.update_meta(&id, title, icon))
}

#[tauri::command]
fn move_page(state: State<AppState>, id: String, parent_id: Option<String>, index: usize) -> CmdResult<Vec<PageMeta>> {
    with_vault(&state, |v| v.move_page(&id, parent_id, index))
}

#[tauri::command]
fn trash_page(state: State<AppState>, id: String) -> CmdResult<Vec<PageMeta>> {
    with_vault(&state, |v| v.trash(&id))
}

#[tauri::command]
fn search_pages(state: State<AppState>, query: String) -> CmdResult<Vec<SearchHit>> {
    with_vault(&state, |v| Ok(v.search(&query)))
}

#[tauri::command]
fn vault_path(state: State<AppState>) -> CmdResult<String> {
    with_vault(&state, |v| Ok(v.root().to_string_lossy().into_owned()))
}

#[tauri::command]
fn set_vault_path(app: AppHandle, state: State<AppState>, path: String) -> CmdResult<Vec<PageMeta>> {
    let new_vault = Vault::open(PathBuf::from(&path))?;
    let pages = new_vault.list();
    with_vault(&state, |v| {
        *v = new_vault;
        Ok(())
    })?;
    let cfg = Config { vault_path: Some(path) };
    let bytes = serde_json::to_vec_pretty(&cfg).map_err(|e| e.to_string())?;
    vault::write_atomic(&config_path(&app)?, &bytes)?;
    Ok(pages)
}

#[tauri::command]
fn write_text_file(path: String, contents: String) -> CmdResult<()> {
    export::write_text_file(&PathBuf::from(path), &contents)
}

#[tauri::command]
fn write_markdown_bundle(path: String, markdown: String, assets: Vec<export::Asset>) -> CmdResult<()> {
    export::write_markdown_bundle(&PathBuf::from(path), &markdown, &assets)
}

/// Abre o diálogo nativo de impressão (onde se escolhe "Salvar como PDF" / "Microsoft Print to PDF").
#[tauri::command]
fn print_page(window: WebviewWindow) -> CmdResult<()> {
    window.print().map_err(|e| e.to_string())
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let builder = tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_opener::init());
    // Menu em português só no macOS; no Windows a janela fica sem barra de menu.
    #[cfg(target_os = "macos")]
    let builder = builder.menu(build_menu).on_menu_event(|app, event| {
        if event.id().as_ref() == "quit" {
            request_quit(app);
        }
    });
    builder
        .setup(|app| {
            let handle = app.handle();
            let path = read_config(handle)
                .vault_path
                .map(PathBuf::from)
                .unwrap_or_else(|| default_vault_path(handle));
            let vault = Vault::open(&path).or_else(|e| {
                eprintln!("Falha ao abrir cofre {}: {e}. Usando pasta padrão.", path.display());
                Vault::open(default_vault_path(handle))
            })?;
            app.manage(AppState { vault: Mutex::new(vault) });
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            list_pages,
            create_page,
            load_page,
            save_page,
            update_page_meta,
            move_page,
            trash_page,
            search_pages,
            vault_path,
            set_vault_path,
            write_text_file,
            write_markdown_bundle,
            print_page,
            finish_quit,
        ])
        .build(tauri::generate_context!())
        .expect("erro ao iniciar a Lousa")
        .run(|app, event| {
            // ⌘Q (macOS): antes de sair, pede à janela que grave a edição pendente (o salvamento automático
            // espera alguns centésimos de segundo). A janela responde com `finish_quit`.
            if let RunEvent::ExitRequested { code: None, api, .. } = event {
                if !app.webview_windows().is_empty() {
                    api.prevent_exit();
                    request_quit(app);
                }
            }
        });
}

/// Pede à janela que grave a edição pendente e então encerre (com limite de 3 s).
fn request_quit(app: &AppHandle) {
    if app.webview_windows().is_empty() {
        app.exit(0);
        return;
    }
    let _ = app.emit("lousa://flush-and-quit", ());
    let handle = app.clone();
    std::thread::spawn(move || {
        std::thread::sleep(std::time::Duration::from_secs(3));
        handle.exit(0);
    });
}

/// Menu do macOS em português. "Encerrar" é próprio para salvar antes de sair.
#[cfg(target_os = "macos")]
fn build_menu(app: &AppHandle) -> tauri::Result<Menu<tauri::Wry>> {
    let quit = MenuItem::with_id(app, "quit", "Encerrar Lousa", true, Some("CmdOrCtrl+Q"))?;
    let app_menu = Submenu::with_items(
        app,
        "Lousa",
        true,
        &[
            &PredefinedMenuItem::about(app, Some("Sobre a Lousa"), None)?,
            &PredefinedMenuItem::separator(app)?,
            &PredefinedMenuItem::services(app, Some("Serviços"))?,
            &PredefinedMenuItem::separator(app)?,
            &PredefinedMenuItem::hide(app, Some("Ocultar Lousa"))?,
            &PredefinedMenuItem::hide_others(app, Some("Ocultar Outros"))?,
            &PredefinedMenuItem::show_all(app, Some("Mostrar Tudo"))?,
            &PredefinedMenuItem::separator(app)?,
            &quit,
        ],
    )?;
    let edit = Submenu::with_items(
        app,
        "Editar",
        true,
        &[
            &PredefinedMenuItem::undo(app, Some("Desfazer"))?,
            &PredefinedMenuItem::redo(app, Some("Refazer"))?,
            &PredefinedMenuItem::separator(app)?,
            &PredefinedMenuItem::cut(app, Some("Recortar"))?,
            &PredefinedMenuItem::copy(app, Some("Copiar"))?,
            &PredefinedMenuItem::paste(app, Some("Colar"))?,
            &PredefinedMenuItem::select_all(app, Some("Selecionar Tudo"))?,
        ],
    )?;
    let view = Submenu::with_items(app, "Visualizar", true, &[&PredefinedMenuItem::fullscreen(app, Some("Tela Cheia"))?])?;
    let window = Submenu::with_items(
        app,
        "Janela",
        true,
        &[
            &PredefinedMenuItem::minimize(app, Some("Minimizar"))?,
            &PredefinedMenuItem::maximize(app, Some("Zoom"))?,
            &PredefinedMenuItem::separator(app)?,
            &PredefinedMenuItem::close_window(app, Some("Fechar Janela"))?,
        ],
    )?;
    Menu::with_items(app, &[&app_menu, &edit, &view, &window])
}

/// Chamado pela janela depois de salvar tudo, para concluir o ⌘Q.
#[tauri::command]
fn finish_quit(app: AppHandle) {
    app.exit(0);
}
