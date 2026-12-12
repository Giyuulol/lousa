//! Busca de texto insensível a maiúsculas e acentos.

use serde::Serialize;
use unicode_normalization::UnicodeNormalization;
use unicode_normalization::char::is_combining_mark;

#[derive(Debug, Clone, Serialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct SearchHit {
    pub id: String,
    pub title: String,
    pub snippet: String,
}

/// Documento indexável: (id, título, texto plano).
pub struct SearchDoc<'a> {
    pub id: &'a str,
    pub title: &'a str,
    pub text: &'a str,
}

/// Normaliza um caractere: decompõe (NFD), remove marcas combinantes e passa para minúsculas.
fn normalize_char(c: char, out: &mut String) {
    for d in std::iter::once(c).nfd() {
        if !is_combining_mark(d) {
            out.extend(d.to_lowercase());
        }
    }
}

/// Normaliza um texto (minúsculas, sem acentos).
pub fn normalize(s: &str) -> String {
    let mut out = String::with_capacity(s.len());
    for c in s.chars() {
        normalize_char(c, &mut out);
    }
    out
}

/// Texto normalizado com mapa de cada caractere normalizado para o índice (em chars) do original.
fn normalize_with_map(s: &str) -> (Vec<char>, Vec<usize>) {
    let mut chars = Vec::with_capacity(s.len());
    let mut map = Vec::with_capacity(s.len());
    let mut buf = String::new();
    for (i, c) in s.chars().enumerate() {
        buf.clear();
        normalize_char(c, &mut buf);
        for n in buf.chars() {
            chars.push(n);
            map.push(i);
        }
    }
    (chars, map)
}

fn find_chars(hay: &[char], needle: &[char]) -> Option<usize> {
    if needle.is_empty() || needle.len() > hay.len() {
        return None;
    }
    hay.windows(needle.len()).position(|w| w == needle)
}

const SNIPPET_BEFORE: usize = 50;
const SNIPPET_AFTER: usize = 110;

fn make_snippet(text: &str, terms: &[Vec<char>]) -> String {
    let (norm, map) = normalize_with_map(text);
    let original: Vec<char> = text.chars().collect();
    let hit = terms.iter().find_map(|t| find_chars(&norm, t));
    let center = hit.map(|i| map[i]).unwrap_or(0);
    let start = center.saturating_sub(SNIPPET_BEFORE);
    let end = (center + SNIPPET_AFTER).min(original.len());
    let mut s: String = original[start..end].iter().collect();
    s = s.split_whitespace().collect::<Vec<_>>().join(" ");
    if start > 0 {
        s = format!("…{s}");
    }
    if end < original.len() {
        s.push('…');
    }
    s
}

/// Busca `query` nos documentos; todos os termos precisam aparecer (título ou texto).
pub fn search(query: &str, docs: &[SearchDoc<'_>], limit: usize) -> Vec<SearchHit> {
    let terms: Vec<Vec<char>> = normalize(query)
        .split_whitespace()
        .map(|t| t.chars().collect())
        .collect();
    if terms.is_empty() {
        return Vec::new();
    }
    let mut scored: Vec<(usize, SearchHit)> = Vec::new();
    for doc in docs {
        let title: Vec<char> = normalize(doc.title).chars().collect();
        let text: Vec<char> = normalize(doc.text).chars().collect();
        let mut score = 0;
        let mut all = true;
        for t in &terms {
            let in_title = find_chars(&title, t).is_some();
            let in_text = find_chars(&text, t).is_some();
            if !in_title && !in_text {
                all = false;
                break;
            }
            score += if in_title { 10 } else { 1 };
        }
        if all {
            scored.push((
                score,
                SearchHit {
                    id: doc.id.to_string(),
                    title: doc.title.to_string(),
                    snippet: make_snippet(doc.text, &terms),
                },
            ));
        }
    }
    scored.sort_by(|a, b| b.0.cmp(&a.0));
    scored.into_iter().take(limit).map(|(_, h)| h).collect()
}

#[cfg(test)]
mod tests {
    use super::*;

    fn docs() -> Vec<(String, String, String)> {
        vec![
            ("a".into(), "Autômato finito".into(), "Um AFD é uma 5-upla (Q, Σ, δ, q0, F) que reconhece linguagens regulares.".into()),
            ("b".into(), "Banco de dados".into(), "Álgebra relacional: seleção σ, projeção π e junção ⋈.".into()),
            ("c".into(), "Cálculo".into(), "Limites e derivadas. A derivada de x² é 2x.".into()),
        ]
    }

    fn run(q: &str) -> Vec<SearchHit> {
        let d = docs();
        let refs: Vec<SearchDoc> = d.iter().map(|(i, t, x)| SearchDoc { id: i, title: t, text: x }).collect();
        search(q, &refs, 20)
    }

    #[test]
    fn normalize_strips_accents_and_case() {
        assert_eq!(normalize("Autômato ÁLGEBRA Junção"), "automato algebra juncao");
    }

    #[test]
    fn search_ignores_accents_and_case() {
        let hits = run("AUTOMATO");
        assert_eq!(hits.len(), 1);
        assert_eq!(hits[0].id, "a");
        let hits = run("algebra relacional");
        assert_eq!(hits[0].id, "b");
    }

    #[test]
    fn all_terms_must_match() {
        assert!(run("derivada junção").is_empty());
        assert_eq!(run("derivada limites")[0].id, "c");
    }

    #[test]
    fn title_matches_rank_first() {
        let d = vec![
            ("x".to_string(), "Outra".to_string(), "fala de cálculo no texto".to_string()),
            ("y".to_string(), "Cálculo II".to_string(), "integrais".to_string()),
        ];
        let refs: Vec<SearchDoc> = d.iter().map(|(i, t, x)| SearchDoc { id: i, title: t, text: x }).collect();
        let hits = search("calculo", &refs, 20);
        assert_eq!(hits[0].id, "y");
        assert_eq!(hits.len(), 2);
    }

    #[test]
    fn snippet_contains_match_with_original_accents() {
        let hits = run("juncao");
        assert!(hits[0].snippet.contains("junção"), "snippet: {}", hits[0].snippet);
    }

    #[test]
    fn empty_query_returns_nothing() {
        assert!(run("   ").is_empty());
    }
}
