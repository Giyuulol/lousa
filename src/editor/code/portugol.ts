import type { HLJSApi, Language } from "highlight.js";

/** Gramática highlight.js para Portugol / VisuAlg (usado em Algoritmos I em muitos cursos). */
export default function portugol(hljs: HLJSApi): Language {
  return {
    name: "Portugol",
    aliases: ["visualg", "portugol-studio"],
    case_insensitive: true,
    keywords: {
      keyword:
        "algoritmo fimalgoritmo programa var inicio fim se entao senao fimse escolha caso outrocaso fimescolha " +
        "para de ate passo faca fimpara enquanto fimenquanto repita ate interrompa funcao fimfuncao " +
        "procedimento fimprocedimento retorne retorna const tipo registro fimregistro vetor matriz inclua biblioteca",
      type: "inteiro real caractere caracter literal logico cadeia vazio",
      literal: "verdadeiro falso VERDADEIRO FALSO",
      built_in:
        "escreva escreval leia limpatela aleatorio arquivo timer pausa raizq exp abs int log quad " +
        "compr copia maiusc minusc pos asc carac numpcarac caracpnum escreva_linha",
      operator: "e ou nao xou mod div",
    },
    contains: [
      hljs.C_LINE_COMMENT_MODE,
      hljs.C_BLOCK_COMMENT_MODE,
      hljs.QUOTE_STRING_MODE,
      { className: "string", begin: "'", end: "'" },
      hljs.C_NUMBER_MODE,
      { className: "operator", begin: /<-|:=|<>|<=|>=/ },
      { className: "title.function", begin: /\b[a-zA-Z_]\w*(?=\s*\()/, relevance: 0 },
    ],
  };
}
