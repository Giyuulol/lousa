//! Gravação de arquivos exportados (HTML, Markdown + anexos).

use base64::Engine;
use serde::Deserialize;
use std::path::{Path, PathBuf};

use crate::vault::write_atomic;

/// Marcador que o front-end usa nos links do Markdown para a pasta de anexos.
pub const ASSETS_TOKEN: &str = "__ASSETS__";

#[derive(Debug, Deserialize)]
pub struct Asset {
    pub name: String,
    pub content: String,
    #[serde(default)]
    pub base64: bool,
}

/// Pasta de anexos ao lado do .md: `<nome>_arquivos`.
pub fn assets_dir_for(md_path: &Path) -> PathBuf {
    let stem = md_path
        .file_stem()
        .map(|s| s.to_string_lossy().into_owned())
        .unwrap_or_else(|| "nota".into());
    md_path
        .parent()
        .unwrap_or_else(|| Path::new("."))
        .join(format!("{stem}_arquivos"))
}

/// Remove separadores e componentes perigosos de um nome de anexo.
pub fn safe_asset_name(name: &str) -> String {
    let last = name.rsplit(['/', '\\']).next().unwrap_or("");
    let cleaned: String = last.chars().filter(|c| !c.is_control()).collect();
    if cleaned.is_empty() || cleaned == "." || cleaned == ".." {
        "anexo".into()
    } else {
        cleaned
    }
}

pub fn write_text_file(path: &Path, contents: &str) -> Result<(), String> {
    write_atomic(path, contents.as_bytes())
}

/// Grava o Markdown (trocando o marcador pela pasta real) e os anexos.
pub fn write_markdown_bundle(path: &Path, markdown: &str, assets: &[Asset]) -> Result<(), String> {
    let dir = assets_dir_for(path);
    let dir_name = dir
        .file_name()
        .map(|s| s.to_string_lossy().replace(' ', "%20"))
        .unwrap_or_default();
    let md = markdown.replace(ASSETS_TOKEN, &dir_name);
    write_text_file(path, &md)?;
    if assets.is_empty() {
        return Ok(());
    }
    std::fs::create_dir_all(&dir).map_err(|e| e.to_string())?;
    for a in assets {
        let bytes = if a.base64 {
            base64::engine::general_purpose::STANDARD
                .decode(a.content.trim())
                .map_err(|e| format!("anexo {} inválido: {e}", a.name))?
        } else {
            a.content.clone().into_bytes()
        };
        write_atomic(&dir.join(safe_asset_name(&a.name)), &bytes)?;
    }
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn assets_dir_is_next_to_markdown() {
        let p = Path::new("/tmp/x/Minha Nota.md");
        assert_eq!(assets_dir_for(p), PathBuf::from("/tmp/x/Minha Nota_arquivos"));
    }

    #[test]
    fn asset_names_cannot_escape() {
        assert_eq!(safe_asset_name("../../evil.svg"), "evil.svg");
        assert_eq!(safe_asset_name("a/b\\c.png"), "c.png");
        assert_eq!(safe_asset_name(".."), "anexo");
    }

    #[test]
    fn bundle_writes_markdown_and_assets() {
        let dir = tempfile::tempdir().unwrap();
        let md = dir.path().join("Minha Nota.md");
        let png = base64::engine::general_purpose::STANDARD.encode([137u8, 80, 78, 71]);
        let assets = vec![
            Asset { name: "desenho-1.svg".into(), content: "<svg/>".into(), base64: false },
            Asset { name: "imagem-1.png".into(), content: png, base64: true },
        ];
        write_markdown_bundle(&md, "![d](__ASSETS__/desenho-1.svg)", &assets).unwrap();
        let text = std::fs::read_to_string(&md).unwrap();
        assert_eq!(text, "![d](Minha%20Nota_arquivos/desenho-1.svg)");
        let ad = dir.path().join("Minha Nota_arquivos");
        assert_eq!(std::fs::read_to_string(ad.join("desenho-1.svg")).unwrap(), "<svg/>");
        assert_eq!(std::fs::read(ad.join("imagem-1.png")).unwrap(), vec![137u8, 80, 78, 71]);
    }

    #[test]
    fn bundle_without_assets_creates_no_folder() {
        let dir = tempfile::tempdir().unwrap();
        let md = dir.path().join("n.md");
        write_markdown_bundle(&md, "# Oi", &[]).unwrap();
        assert!(!dir.path().join("n_arquivos").exists());
    }
}
