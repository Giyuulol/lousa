/**
 * Vocabulário de Computação que o dicionário de português não conhece, para o corretor não marcar
 * termos corretos de quem estuda Ciência da Computação. Palavras que o usuário adiciona ficam à parte.
 */

/** Termos em inglês usados no dia a dia da área (ganham também o plural com -s). */
const TERMS = `
array backend backup bit bitmap blockchain booleano booleana branch buffer bug build byte cache callback checkpoint
chip cluster commit compiler container cookie core cursor dashboard datacenter dataset deadline deadlock debug debugger
deploy design desktop dev download driver email endpoint fork framework frontend gateway getter hacker hardware hash
hashing hashmap heap hotfix host hub input interface item kernel keyword layout link linker lock log login logout loop
mainframe malware merge middleware mock modem mouse multithread mutex notebook offset online offline output overflow
overhead parser patch payload pipeline pixel plugin pointer pool post prompt proxy pull push query queue
release request reset router runtime sandbox scheduler script scroll semaphore server setter setup shell site slot
smartphone snapshot socket software spinlock sprint stack startup streaming string struct switch tablet tag template
thread timeout timestamp token toolkit tooltip tracker trigger tuple tutorial underflow upload username wrapper
web webcam website widget wireless workflow workspace
semidecidível semidecidíveis decidibilidade indecidibilidade computabilidade reentrante pseudocódigo pseudocódigos
autômato autômatos minimização determinização bitwise endianness lookahead backtracking hashing memoização memoizar
app checklist flowchart emoji pomodoro flip flop kalimba neato subpágina recolhível recolhíveis
`;

/** Nomes próprios: pessoas, linguagens, ferramentas e sistemas citados nas disciplinas. */
const NAMES = `
Turing Church Chomsky Kleene Dijkstra Kruskal Prim Bellman Ford Fulkerson Floyd Warshall Huffman Knuth Boole Mealy
Moore Hamming Shannon Neumann Hoare Karp Cook Levin Rabin Scott Myhill Nerode Greibach Backus Naur Lovelace Babbage
Gödel Hilbert Euler Hamilton Tarjan Kosaraju Edmonds Dinic Johnson Lamport Liskov Codd Chen Ullman Aho Sethi Tanenbaum
Cormen Leiserson Rivest Stein Sipser Hopcroft Kernighan Ritchie Thompson Stroustrup Torvalds Gosling Rossum Hejlsberg
Linux Unix Windows macOS Android iOS Ubuntu Debian Fedora Arch Minix Python Java JavaScript TypeScript Kotlin Scala
Haskell Prolog Lisp Scheme Racket Clojure Erlang Elixir Rust Ruby Perl Lua Pascal Fortran Cobol Assembly Verilog
Simula Smalltalk Swift Dart Julia Matlab Octave Portugol VisuAlg Arduino Raspberry Git GitHub GitLab Docker Kubernetes
React Angular Vue Node Django Flask Spring Laravel Excalidraw Mermaid Graphviz Markdown LaTeX KaTeX MathLive Jupyter
Postgres PostgreSQL MySQL SQLite MongoDB Redis Oracle Excel Notion Obsidian Lousa Tauri TipTap Vim Emacs Intel AMD
ARM RISC CISC Ethernet Wi-Fi Bluetooth TCP UDP HTTP Internet Wikipedia Google Microsoft Apple Finder Unicode Gantt
`;

const words = (s: string) => s.split(/\s+/).filter(Boolean);

export const TECH_WORDS: string[] = [...new Set([...words(TERMS).flatMap((w) => [w, w + "s"]), ...words(NAMES)])];
