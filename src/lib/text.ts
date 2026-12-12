/** Minúsculas e sem acentos — usado em todas as buscas do app. */
export function normalize(s: string): string {
  return s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
}

/** Nome de arquivo seguro para o macOS a partir de um título. */
export function safeFileName(title: string, fallback = "Nota"): string {
  const cleaned = title
    .replace(/[/\\:*?"<>|\u0000-\u001f]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/^\.+/, "")
    .slice(0, 120)
    // O Windows não aceita nomes terminados em ponto ou espaço…
    .replace(/[. ]+$/, "");
  if (!cleaned) return fallback;
  // …nem nomes reservados de dispositivo, como CON ou COM1.
  return /^(con|prn|aux|nul|com\d|lpt\d)$/i.test(cleaned) ? cleaned + "_" : cleaned;
}

export function debounce<A extends unknown[]>(fn: (...args: A) => void, ms: number) {
  let timer: ReturnType<typeof setTimeout> | undefined;
  let lastArgs: A | undefined;
  const debounced = (...args: A) => {
    lastArgs = args;
    clearTimeout(timer);
    timer = setTimeout(() => {
      timer = undefined;
      fn(...args);
    }, ms);
  };
  /** Executa já a chamada pendente (se houver). */
  debounced.flush = () => {
    if (timer !== undefined && lastArgs) {
      clearTimeout(timer);
      timer = undefined;
      fn(...lastArgs);
    }
  };
  debounced.cancel = () => {
    clearTimeout(timer);
    timer = undefined;
  };
  return debounced;
}
