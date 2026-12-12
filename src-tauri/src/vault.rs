//! Cofre de páginas: árvore em `workspace.json` e conteúdo em `pages/<id>.json`.

use serde::{Deserialize, Serialize};
use serde_json::Value;
use std::collections::HashMap;
use std::path::{Path, PathBuf};

use crate::search::SearchHit;

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct PageMeta {
    pub id: String,
    pub title: String,
    #[serde(default)]
    pub icon: Option<String>,
    #[serde(default)]
    pub parent_id: Option<String>,
    pub order: i64,
    pub created_at: i64,
    pub updated_at: i64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct PageData {
    pub meta: PageMeta,
    pub content: Value,
}

/// Arquivo de cada página em `pages/<id>.json`.
#[derive(Debug, Serialize, Deserialize)]
struct PageFile {
    id: String,
    content: Value,
    #[serde(default)]
    text: String,
}

#[derive(Debug, Serialize, Deserialize, Default)]
struct Workspace {
    version: u32,
    pages: Vec<PageMeta>,
}

pub struct Vault {
    root: PathBuf,
    pages: Vec<PageMeta>,
    texts: HashMap<String, String>,
}

fn now_ms() -> i64 {
    std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .map(|d| d.as_millis() as i64)
        .unwrap_or(0)
}

fn err(e: impl std::fmt::Display) -> String {
    e.to_string()
}

/// Escrita atômica: grava em arquivo temporário e renomeia.
pub fn write_atomic(path: &Path, bytes: &[u8]) -> Result<(), String> {
    if let Some(dir) = path.parent() {
        std::fs::create_dir_all(dir).map_err(err)?;
    }
    let tmp = path.with_extension("tmp");
    std::fs::write(&tmp, bytes).map_err(err)?;
    std::fs::rename(&tmp, path).map_err(err)
}

fn empty_doc() -> Value {
    serde_json::json!({ "type": "doc", "content": [{ "type": "paragraph" }] })
}

/// IDs são UUIDs; qualquer outra coisa (ex.: `../x`) é rejeitada antes de tocar o disco.
fn valid_id(id: &str) -> bool {
    !id.is_empty() && id.len() <= 64 && id.chars().all(|c| c.is_ascii_alphanumeric() || c == '-')
}

impl Vault {
    pub fn open(root: impl Into<PathBuf>) -> Result<Vault, String> {
        let root = root.into();
        std::fs::create_dir_all(root.join("pages")).map_err(err)?;
        let ws_path = root.join("workspace.json");
        let ws: Workspace = if ws_path.exists() {
            let raw = std::fs::read_to_string(&ws_path).map_err(err)?;
            serde_json::from_str(&raw).map_err(|e| format!("workspace.json inválido: {e}"))?
        } else {
            Workspace { version: 1, pages: Vec::new() }
        };
        let mut texts = HashMap::new();
        for p in &ws.pages {
            let file = root.join("pages").join(format!("{}.json", p.id));
            if let Ok(raw) = std::fs::read_to_string(&file) {
                if let Ok(pf) = serde_json::from_str::<PageFile>(&raw) {
                    texts.insert(p.id.clone(), pf.text);
                }
            }
        }
        let vault = Vault { root, pages: ws.pages, texts };
        if !ws_path.exists() {
            vault.persist_workspace()?;
        }
        Ok(vault)
    }

    pub fn root(&self) -> &Path {
        &self.root
    }

    fn page_path(&self, id: &str) -> PathBuf {
        self.root.join("pages").join(format!("{id}.json"))
    }

    fn persist_workspace(&self) -> Result<(), String> {
        let ws = Workspace { version: 1, pages: self.pages.clone() };
        let bytes = serde_json::to_vec_pretty(&ws).map_err(err)?;
        write_atomic(&self.root.join("workspace.json"), &bytes)
    }

    fn index_of(&self, id: &str) -> Result<usize, String> {
        if !valid_id(id) {
            return Err(format!("id inválido: {id}"));
        }
        self.pages
            .iter()
            .position(|p| p.id == id)
            .ok_or_else(|| format!("página não encontrada: {id}"))
    }

    fn siblings_sorted(&self, parent: Option<&str>, except: Option<&str>) -> Vec<usize> {
        let mut idx: Vec<usize> = (0..self.pages.len())
            .filter(|&i| self.pages[i].parent_id.as_deref() == parent && Some(self.pages[i].id.as_str()) != except)
            .collect();
        idx.sort_by_key(|&i| self.pages[i].order);
        idx
    }

    fn descendants(&self, id: &str) -> Vec<String> {
        let mut out = Vec::new();
        let mut stack = vec![id.to_string()];
        while let Some(cur) = stack.pop() {
            for p in &self.pages {
                if p.parent_id.as_deref() == Some(cur.as_str()) {
                    out.push(p.id.clone());
                    stack.push(p.id.clone());
                }
            }
        }
        out
    }

    pub fn list(&self) -> Vec<PageMeta> {
        self.pages.clone()
    }

    pub fn create(&mut self, parent_id: Option<String>, title: String) -> Result<PageMeta, String> {
        if let Some(pid) = &parent_id {
            self.index_of(pid)?;
        }
        let order = self
            .siblings_sorted(parent_id.as_deref(), None)
            .last()
            .map(|&i| self.pages[i].order + 1)
            .unwrap_or(0);
        let ts = now_ms();
        let meta = PageMeta {
            id: uuid::Uuid::new_v4().to_string(),
            title,
            icon: None,
            parent_id,
            order,
            created_at: ts,
            updated_at: ts,
        };
        let file = PageFile { id: meta.id.clone(), content: empty_doc(), text: String::new() };
        write_atomic(&self.page_path(&meta.id), &serde_json::to_vec(&file).map_err(err)?)?;
        self.pages.push(meta.clone());
        self.texts.insert(meta.id.clone(), String::new());
        self.persist_workspace()?;
        Ok(meta)
    }

    pub fn load(&self, id: &str) -> Result<PageData, String> {
        let i = self.index_of(id)?;
        let path = self.page_path(id);
        let content = match std::fs::read_to_string(&path) {
            Ok(raw) => serde_json::from_str::<PageFile>(&raw).map_err(err)?.content,
            Err(_) => empty_doc(),
        };
        Ok(PageData { meta: self.pages[i].clone(), content })
    }

    pub fn save(&mut self, id: &str, title: String, icon: Option<String>, content: Value, text: String) -> Result<PageMeta, String> {
        let i = self.index_of(id)?;
        let file = PageFile { id: id.to_string(), content, text: text.clone() };
        write_atomic(&self.page_path(id), &serde_json::to_vec(&file).map_err(err)?)?;
        self.texts.insert(id.to_string(), text);
        let p = &mut self.pages[i];
        p.title = title;
        p.icon = icon.filter(|s| !s.is_empty());
        p.updated_at = now_ms();
        let meta = p.clone();
        self.persist_workspace()?;
        Ok(meta)
    }

    pub fn update_meta(&mut self, id: &str, title: Option<String>, icon: Option<String>) -> Result<PageMeta, String> {
        let i = self.index_of(id)?;
        let p = &mut self.pages[i];
        if let Some(t) = title {
            p.title = t;
        }
        if let Some(ic) = icon {
            p.icon = if ic.is_empty() { None } else { Some(ic) };
        }
        p.updated_at = now_ms();
        let meta = p.clone();
        self.persist_workspace()?;
        Ok(meta)
    }

    pub fn move_page(&mut self, id: &str, parent_id: Option<String>, index: usize) -> Result<Vec<PageMeta>, String> {
        let i = self.index_of(id)?;
        if let Some(pid) = &parent_id {
            self.index_of(pid)?;
            if pid == id || self.descendants(id).contains(pid) {
                return Err("não é possível mover uma página para dentro dela mesma".into());
            }
        }
        let mut sibs = self.siblings_sorted(parent_id.as_deref(), Some(id));
        sibs.insert(index.min(sibs.len()), i);
        for (order, &s) in sibs.iter().enumerate() {
            self.pages[s].order = order as i64;
        }
        self.pages[i].parent_id = parent_id;
        self.persist_workspace()?;
        Ok(self.list())
    }

    pub fn trash(&mut self, id: &str) -> Result<Vec<PageMeta>, String> {
        self.index_of(id)?;
        let mut ids = self.descendants(id);
        ids.push(id.to_string());
        let trash_dir = self.root.join(".trash");
        std::fs::create_dir_all(&trash_dir).map_err(err)?;
        let stamp = now_ms();
        let removed: Vec<PageMeta> = self.pages.iter().filter(|p| ids.contains(&p.id)).cloned().collect();
        for p in &removed {
            let src = self.page_path(&p.id);
            if src.exists() {
                std::fs::rename(&src, trash_dir.join(format!("{}-{}.json", stamp, p.id))).map_err(err)?;
            }
            self.texts.remove(&p.id);
        }
        // Guarda os metadados para permitir recuperação manual.
        let meta_bytes = serde_json::to_vec_pretty(&removed).map_err(err)?;
        write_atomic(&trash_dir.join(format!("{stamp}-{id}.meta.json")), &meta_bytes)?;
        self.pages.retain(|p| !ids.contains(&p.id));
        self.persist_workspace()?;
        Ok(self.list())
    }

    pub fn search(&self, query: &str) -> Vec<SearchHit> {
        let empty = String::new();
        let docs: Vec<crate::search::SearchDoc> = self
            .pages
            .iter()
            .map(|p| crate::search::SearchDoc {
                id: &p.id,
                title: &p.title,
                text: self.texts.get(&p.id).unwrap_or(&empty),
            })
            .collect();
        crate::search::search(query, &docs, 30)
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;

    fn vault() -> (tempfile::TempDir, Vault) {
        let dir = tempfile::tempdir().unwrap();
        let v = Vault::open(dir.path().join("cofre")).unwrap();
        (dir, v)
    }

    fn children(v: &Vault, parent: Option<&str>) -> Vec<String> {
        let mut c: Vec<PageMeta> = v.list().into_iter().filter(|p| p.parent_id.as_deref() == parent).collect();
        c.sort_by_key(|p| p.order);
        c.into_iter().map(|p| p.title).collect()
    }

    #[test]
    fn create_save_load_roundtrip() {
        let (dir, mut v) = vault();
        let p = v.create(None, "Autômatos".into()).unwrap();
        let doc = json!({"type": "doc", "content": [{"type": "paragraph"}]});
        v.save(&p.id, "AFD e AFN".into(), Some("🤖".into()), doc.clone(), "estados e transições".into()).unwrap();

        // Reabre do disco: tudo persiste.
        let v2 = Vault::open(dir.path().join("cofre")).unwrap();
        let data = v2.load(&p.id).unwrap();
        assert_eq!(data.meta.title, "AFD e AFN");
        assert_eq!(data.meta.icon.as_deref(), Some("🤖"));
        assert_eq!(data.content, doc);
        assert_eq!(v2.search("transicoes")[0].id, p.id);
    }

    #[test]
    fn new_page_has_empty_doc() {
        let (_d, mut v) = vault();
        let p = v.create(None, "Nova".into()).unwrap();
        let data = v.load(&p.id).unwrap();
        assert_eq!(data.content["type"], "doc");
    }

    #[test]
    fn create_appends_to_end_of_siblings() {
        let (_d, mut v) = vault();
        v.create(None, "A".into()).unwrap();
        v.create(None, "B".into()).unwrap();
        assert_eq!(children(&v, None), vec!["A", "B"]);
    }

    #[test]
    fn move_reorders_siblings() {
        let (_d, mut v) = vault();
        let a = v.create(None, "A".into()).unwrap();
        let b = v.create(None, "B".into()).unwrap();
        let c = v.create(None, "C".into()).unwrap();
        v.move_page(&c.id, None, 0).unwrap();
        assert_eq!(children(&v, None), vec!["C", "A", "B"]);
        v.move_page(&a.id, Some(b.id.clone()), 0).unwrap();
        assert_eq!(children(&v, None), vec!["C", "B"]);
        assert_eq!(children(&v, Some(&b.id)), vec!["A"]);
    }

    #[test]
    fn move_into_own_descendant_is_rejected() {
        let (_d, mut v) = vault();
        let a = v.create(None, "A".into()).unwrap();
        let b = v.create(Some(a.id.clone()), "B".into()).unwrap();
        assert!(v.move_page(&a.id, Some(b.id.clone()), 0).is_err());
        assert!(v.move_page(&a.id, Some(a.id.clone()), 0).is_err());
    }

    #[test]
    fn trash_removes_descendants() {
        let (dir, mut v) = vault();
        let a = v.create(None, "A".into()).unwrap();
        let b = v.create(Some(a.id.clone()), "B".into()).unwrap();
        v.create(Some(b.id.clone()), "C".into()).unwrap();
        let keep = v.create(None, "D".into()).unwrap();
        let left = v.trash(&a.id).unwrap();
        assert_eq!(left.len(), 1);
        assert_eq!(left[0].id, keep.id);
        assert!(v.load(&b.id).is_err());
        // Os arquivos vão para a lixeira, não são apagados.
        let trash = dir.path().join("cofre").join(".trash");
        assert!(trash.read_dir().unwrap().count() >= 3);
    }

    #[test]
    fn update_meta_renames_and_clears_icon() {
        let (_d, mut v) = vault();
        let a = v.create(None, "A".into()).unwrap();
        v.update_meta(&a.id, Some("Grafos".into()), Some("📈".into())).unwrap();
        let m = v.update_meta(&a.id, None, Some(String::new())).unwrap();
        assert_eq!(m.title, "Grafos");
        assert_eq!(m.icon, None);
    }

    #[test]
    fn unknown_id_is_error() {
        let (_d, mut v) = vault();
        assert!(v.load("nao-existe").is_err());
        assert!(v.trash("nao-existe").is_err());
        assert!(v.load("../workspace").is_err());
    }
}
