import cIcon from "./assets/languages/c.svg?no-inline";
import cppIcon from "./assets/languages/cpp.svg?no-inline";
import csharpIcon from "./assets/languages/csharp.svg?no-inline";
import dIcon from "./assets/languages/d.svg?no-inline";
import goIcon from "./assets/languages/go.svg?no-inline";
import haskellIcon from "./assets/languages/haskell.svg?no-inline";
import javaIcon from "./assets/languages/java.svg?no-inline";
import javascriptIcon from "./assets/languages/javascript.svg?no-inline";
import kotlinIcon from "./assets/languages/kotlin.svg?no-inline";
import ocamlIcon from "./assets/languages/ocaml.svg?no-inline";
import pascalIcon from "./assets/languages/pascal.svg?no-inline";
import perlIcon from "./assets/languages/perl.svg?no-inline";
import phpIcon from "./assets/languages/php.svg?no-inline";
import pythonIcon from "./assets/languages/python.svg?no-inline";
import rubyIcon from "./assets/languages/ruby.svg?no-inline";
import rustIcon from "./assets/languages/rust.svg?no-inline";
import scalaIcon from "./assets/languages/scala.svg?no-inline";
import type { Language } from "./integrations";

export type KotlinTarget = "1.8" | "17" | "21";

export type CodeLanguageId =
  | "python"
  | "cpp"
  | "c"
  | "kotlin"
  | "java"
  | "csharp"
  | "rust"
  | "go"
  | "javascript"
  | "ruby"
  | "php"
  | "haskell"
  | "ocaml"
  | "pascal"
  | "scala"
  | "d"
  | "perl";

export type RuntimeProfileId =
  | "python3"
  | "pypy3"
  | "python2"
  | "pypy2"
  | "gnu-cpp23"
  | "gnu-cpp20"
  | "gnu-cpp17"
  | "gnu-cpp14"
  | "clang-cpp20"
  | "msvc-cpp"
  | "gnu-c11"
  | "gnu-c17"
  | "clang-c"
  | "kotlin-jvm-21"
  | "kotlin-jvm-17"
  | "kotlin-jvm-1.8"
  | "java-21"
  | "java-17"
  | "java-11"
  | "java-8"
  | "dotnet-9"
  | "dotnet-6"
  | "mono-csharp"
  | "rust-2024"
  | "rust-2021"
  | "rust-2018"
  | "go-gc"
  | "nodejs"
  | "v8-js"
  | "ruby-3"
  | "php-8"
  | "ghc"
  | "ocaml-native"
  | "fpc"
  | "pascalabc"
  | "delphi"
  | "scala-3"
  | "scala-2"
  | "dmd"
  | "perl-5";

export interface LanguageMeta {
  id: CodeLanguageId;
  name: string;
  extension: string;
  icon: string;
  runtimesHeading: string;
  /** Set only for languages supported by the bundled editor, runner and WakaTime. */
  localLanguage?: Language;
}

export interface RuntimeProfile {
  id: RuntimeProfileId;
  languageId: CodeLanguageId;
  label: string;
  shortLabel: string;
  kind: "Interpreter" | "JIT" | "Compiler" | "Legacy";
  cfLabel: string;
  /** True only when runner.py supports executing this profile locally. */
  localRunnable: boolean;
  /** Value sent to runner.py for Python drafts. */
  runtime?: "python3" | "pypy3";
  /** Value sent to runner.py for Kotlin drafts. */
  jvmTarget?: KotlinTarget;
  /** Key in runner.py discover() response required for local execution. */
  toolKey?: "python" | "pypy" | "compiler";
  detailKey: string;
}

export const codeLanguages: readonly LanguageMeta[] = [
  {
    id: "python",
    name: "Python",
    extension: ".py",
    icon: pythonIcon,
    runtimesHeading: "Python interpreters",
    localLanguage: "Python",
  },
  {
    id: "cpp",
    name: "C++",
    extension: ".cpp",
    icon: cppIcon,
    runtimesHeading: "C++ compilers",
  },
  {
    id: "c",
    name: "C",
    extension: ".c",
    icon: cIcon,
    runtimesHeading: "C compilers",
  },
  {
    id: "kotlin",
    name: "Kotlin",
    extension: ".kt",
    icon: kotlinIcon,
    runtimesHeading: "Kotlin compilers",
    localLanguage: "Kotlin",
  },
  {
    id: "java",
    name: "Java",
    extension: ".java",
    icon: javaIcon,
    runtimesHeading: "Java compilers",
  },
  {
    id: "csharp",
    name: "C#",
    extension: ".cs",
    icon: csharpIcon,
    runtimesHeading: "C# compilers",
  },
  {
    id: "rust",
    name: "Rust",
    extension: ".rs",
    icon: rustIcon,
    runtimesHeading: "Rust compilers",
  },
  {
    id: "go",
    name: "Go",
    extension: ".go",
    icon: goIcon,
    runtimesHeading: "Go compilers",
  },
  {
    id: "javascript",
    name: "JavaScript",
    extension: ".js",
    icon: javascriptIcon,
    runtimesHeading: "JavaScript runtimes",
  },
  {
    id: "ruby",
    name: "Ruby",
    extension: ".rb",
    icon: rubyIcon,
    runtimesHeading: "Ruby interpreters",
  },
  {
    id: "php",
    name: "PHP",
    extension: ".php",
    icon: phpIcon,
    runtimesHeading: "PHP interpreters",
  },
  {
    id: "haskell",
    name: "Haskell",
    extension: ".hs",
    icon: haskellIcon,
    runtimesHeading: "Haskell compilers",
  },
  {
    id: "ocaml",
    name: "OCaml",
    extension: ".ml",
    icon: ocamlIcon,
    runtimesHeading: "OCaml compilers",
  },
  {
    id: "pascal",
    name: "Pascal",
    extension: ".pas",
    icon: pascalIcon,
    runtimesHeading: "Pascal compilers",
  },
  {
    id: "scala",
    name: "Scala",
    extension: ".scala",
    icon: scalaIcon,
    runtimesHeading: "Scala compilers",
  },
  {
    id: "d",
    name: "D",
    extension: ".d",
    icon: dIcon,
    runtimesHeading: "D compilers",
  },
  {
    id: "perl",
    name: "Perl",
    extension: ".pl",
    icon: perlIcon,
    runtimesHeading: "Perl interpreters",
  },
];

export const localCodeLanguages: readonly LanguageMeta[] = codeLanguages.filter(
  (lang) => lang.localLanguage !== undefined,
);

export const runtimeProfiles: readonly RuntimeProfile[] = [
  // Python
  {
    id: "python3",
    languageId: "python",
    label: "Python 3",
    shortLabel: "Python 3",
    kind: "Interpreter",
    cfLabel: "Python 3",
    localRunnable: true,
    runtime: "python3",
    toolKey: "python",
    detailKey: "Standard CPython interpreter",
  },
  {
    id: "pypy3",
    languageId: "python",
    label: "PyPy 3",
    shortLabel: "PyPy 3",
    kind: "JIT",
    cfLabel: "PyPy 3",
    localRunnable: true,
    runtime: "pypy3",
    toolKey: "pypy",
    detailKey: "PyPy 3 JIT interpreter",
  },
  {
    id: "python2",
    languageId: "python",
    label: "Python 2.7",
    shortLabel: "Python 2.7",
    kind: "Legacy",
    cfLabel: "Python 2",
    localRunnable: false,
    detailKey: "CPython 2.7 · legacy",
  },
  {
    id: "pypy2",
    languageId: "python",
    label: "PyPy 2.7",
    shortLabel: "PyPy 2.7",
    kind: "Legacy",
    cfLabel: "PyPy 2",
    localRunnable: false,
    detailKey: "PyPy 2.7 JIT · legacy",
  },
  // C++
  {
    id: "gnu-cpp23",
    languageId: "cpp",
    label: "GNU G++23",
    shortLabel: "GNU G++23",
    kind: "Compiler",
    cfLabel: "GNU G++23",
    localRunnable: false,
    detailKey: "GCC 14 · 64-bit",
  },
  {
    id: "gnu-cpp20",
    languageId: "cpp",
    label: "GNU G++20",
    shortLabel: "GNU G++20",
    kind: "Compiler",
    cfLabel: "GNU G++20",
    localRunnable: false,
    detailKey: "GCC 13 · 64-bit",
  },
  {
    id: "gnu-cpp17",
    languageId: "cpp",
    label: "GNU G++17",
    shortLabel: "GNU G++17",
    kind: "Compiler",
    cfLabel: "GNU G++17",
    localRunnable: false,
    detailKey: "GCC · C++17",
  },
  {
    id: "gnu-cpp14",
    languageId: "cpp",
    label: "GNU G++14",
    shortLabel: "GNU G++14",
    kind: "Legacy",
    cfLabel: "GNU G++14",
    localRunnable: false,
    detailKey: "GCC · C++14",
  },
  {
    id: "clang-cpp20",
    languageId: "cpp",
    label: "Clang++20",
    shortLabel: "Clang++20",
    kind: "Compiler",
    cfLabel: "Clang++20",
    localRunnable: false,
    detailKey: "LLVM Clang · 64-bit",
  },
  {
    id: "msvc-cpp",
    languageId: "cpp",
    label: "MS C++ 2017",
    shortLabel: "MS C++",
    kind: "Legacy",
    cfLabel: "MS C++ 2017",
    localRunnable: false,
    detailKey: "Microsoft Visual C++",
  },
  // C
  {
    id: "gnu-c11",
    languageId: "c",
    label: "GNU GCC C11",
    shortLabel: "GCC C11",
    kind: "Compiler",
    cfLabel: "GNU GCC C11",
    localRunnable: false,
    detailKey: "GCC · C11",
  },
  {
    id: "gnu-c17",
    languageId: "c",
    label: "GNU GCC C17",
    shortLabel: "GCC C17",
    kind: "Compiler",
    cfLabel: "GNU GCC C17",
    localRunnable: false,
    detailKey: "GCC · C17",
  },
  {
    id: "clang-c",
    languageId: "c",
    label: "Clang C",
    shortLabel: "Clang C",
    kind: "Compiler",
    cfLabel: "Clang C",
    localRunnable: false,
    detailKey: "LLVM Clang · C",
  },
  // Kotlin
  {
    id: "kotlin-jvm-21",
    languageId: "kotlin",
    label: "Kotlin · JVM 21",
    shortLabel: "JVM 21",
    kind: "Compiler",
    cfLabel: "Kotlin (JVM 21)",
    localRunnable: true,
    jvmTarget: "21",
    toolKey: "compiler",
    detailKey: "K2JVMCompiler · -jvm-target 21",
  },
  {
    id: "kotlin-jvm-17",
    languageId: "kotlin",
    label: "Kotlin · JVM 17",
    shortLabel: "JVM 17",
    kind: "Compiler",
    cfLabel: "Kotlin (JVM 17)",
    localRunnable: true,
    jvmTarget: "17",
    toolKey: "compiler",
    detailKey: "K2JVMCompiler · -jvm-target 17",
  },
  {
    id: "kotlin-jvm-1.8",
    languageId: "kotlin",
    label: "Kotlin · JVM 1.8",
    shortLabel: "JVM 1.8",
    kind: "Compiler",
    cfLabel: "Kotlin (JVM 1.8)",
    localRunnable: true,
    jvmTarget: "1.8",
    toolKey: "compiler",
    detailKey: "K2JVMCompiler · -jvm-target 1.8",
  },
  // Java
  {
    id: "java-21",
    languageId: "java",
    label: "Java 21",
    shortLabel: "Java 21",
    kind: "Compiler",
    cfLabel: "Java 21",
    localRunnable: false,
    detailKey: "OpenJDK 21 · 64-bit",
  },
  {
    id: "java-17",
    languageId: "java",
    label: "Java 17",
    shortLabel: "Java 17",
    kind: "Compiler",
    cfLabel: "Java 17",
    localRunnable: false,
    detailKey: "OpenJDK 17 · 64-bit",
  },
  {
    id: "java-11",
    languageId: "java",
    label: "Java 11",
    shortLabel: "Java 11",
    kind: "Compiler",
    cfLabel: "Java 11",
    localRunnable: false,
    detailKey: "OpenJDK 11 · 64-bit",
  },
  {
    id: "java-8",
    languageId: "java",
    label: "Java 8",
    shortLabel: "Java 8",
    kind: "Legacy",
    cfLabel: "Java 8",
    localRunnable: false,
    detailKey: "JDK 8 · 32-bit",
  },
  // C#
  {
    id: "dotnet-9",
    languageId: "csharp",
    label: ".NET SDK 9 (C# 13)",
    shortLabel: ".NET 9",
    kind: "Compiler",
    cfLabel: "C# (.NET 9)",
    localRunnable: false,
    detailKey: "64-bit · C# 13",
  },
  {
    id: "dotnet-6",
    languageId: "csharp",
    label: ".NET SDK 6 (C# 10)",
    shortLabel: ".NET 6",
    kind: "Compiler",
    cfLabel: "C# (.NET 6)",
    localRunnable: false,
    detailKey: "64-bit · C# 10",
  },
  {
    id: "mono-csharp",
    languageId: "csharp",
    label: "Mono C#",
    shortLabel: "Mono C#",
    kind: "Legacy",
    cfLabel: "Mono C#",
    localRunnable: false,
    detailKey: "Mono runtime · legacy",
  },
  // Rust
  {
    id: "rust-2024",
    languageId: "rust",
    label: "Rust 2024",
    shortLabel: "Rust 2024",
    kind: "Compiler",
    cfLabel: "Rust (2024)",
    localRunnable: false,
    detailKey: "rustc · edition 2024",
  },
  {
    id: "rust-2021",
    languageId: "rust",
    label: "Rust 2021",
    shortLabel: "Rust 2021",
    kind: "Compiler",
    cfLabel: "Rust (2021)",
    localRunnable: false,
    detailKey: "rustc · edition 2021",
  },
  {
    id: "rust-2018",
    languageId: "rust",
    label: "Rust 2018",
    shortLabel: "Rust 2018",
    kind: "Legacy",
    cfLabel: "Rust (2018)",
    localRunnable: false,
    detailKey: "rustc · edition 2018",
  },
  // Go
  {
    id: "go-gc",
    languageId: "go",
    label: "Go",
    shortLabel: "Go",
    kind: "Compiler",
    cfLabel: "Go",
    localRunnable: false,
    detailKey: "gc · 64-bit",
  },
  // JavaScript
  {
    id: "nodejs",
    languageId: "javascript",
    label: "Node.js",
    shortLabel: "Node.js",
    kind: "Interpreter",
    cfLabel: "Node.js",
    localRunnable: false,
    detailKey: "V8 JavaScript runtime",
  },
  {
    id: "v8-js",
    languageId: "javascript",
    label: "JavaScript V8",
    shortLabel: "V8 JS",
    kind: "Interpreter",
    cfLabel: "JavaScript V8",
    localRunnable: false,
    detailKey: "Standalone V8 engine",
  },
  // Ruby
  {
    id: "ruby-3",
    languageId: "ruby",
    label: "Ruby 3",
    shortLabel: "Ruby 3",
    kind: "Interpreter",
    cfLabel: "Ruby 3",
    localRunnable: false,
    detailKey: "CRuby / MRI",
  },
  // PHP
  {
    id: "php-8",
    languageId: "php",
    label: "PHP 8",
    shortLabel: "PHP 8",
    kind: "Interpreter",
    cfLabel: "PHP 8",
    localRunnable: false,
    detailKey: "Zend Engine",
  },
  // Haskell
  {
    id: "ghc",
    languageId: "haskell",
    label: "Haskell GHC",
    shortLabel: "GHC",
    kind: "Compiler",
    cfLabel: "Haskell GHC",
    localRunnable: false,
    detailKey: "Glasgow Haskell Compiler",
  },
  // OCaml
  {
    id: "ocaml-native",
    languageId: "ocaml",
    label: "OCaml",
    shortLabel: "OCaml",
    kind: "Compiler",
    cfLabel: "OCaml",
    localRunnable: false,
    detailKey: "ocamlopt · native",
  },
  // Pascal
  {
    id: "fpc",
    languageId: "pascal",
    label: "Free Pascal",
    shortLabel: "FPC",
    kind: "Compiler",
    cfLabel: "FPC",
    localRunnable: false,
    detailKey: "Free Pascal Compiler",
  },
  {
    id: "pascalabc",
    languageId: "pascal",
    label: "PascalABC.NET",
    shortLabel: "PascalABC",
    kind: "Compiler",
    cfLabel: "PascalABC.NET",
    localRunnable: false,
    detailKey: ".NET runtime",
  },
  {
    id: "delphi",
    languageId: "pascal",
    label: "Delphi",
    shortLabel: "Delphi",
    kind: "Legacy",
    cfLabel: "Delphi",
    localRunnable: false,
    detailKey: "Embarcadero Delphi",
  },
  // Scala
  {
    id: "scala-3",
    languageId: "scala",
    label: "Scala 3",
    shortLabel: "Scala 3",
    kind: "Compiler",
    cfLabel: "Scala 3",
    localRunnable: false,
    detailKey: "JVM · Scala 3",
  },
  {
    id: "scala-2",
    languageId: "scala",
    label: "Scala 2.13",
    shortLabel: "Scala 2.13",
    kind: "Compiler",
    cfLabel: "Scala 2.13",
    localRunnable: false,
    detailKey: "JVM · Scala 2.13",
  },
  // D
  {
    id: "dmd",
    languageId: "d",
    label: "DMD",
    shortLabel: "DMD",
    kind: "Compiler",
    cfLabel: "DMD",
    localRunnable: false,
    detailKey: "Digital Mars D",
  },
  // Perl
  {
    id: "perl-5",
    languageId: "perl",
    label: "Perl 5",
    shortLabel: "Perl 5",
    kind: "Interpreter",
    cfLabel: "Perl 5",
    localRunnable: false,
    detailKey: "perl interpreter",
  },
];

export function codeLanguageIdFromLocal(language: Language): CodeLanguageId {
  return language === "Kotlin" ? "kotlin" : "python";
}

export function resolveCodeLanguage(
  stored: unknown,
  fallbackLocal: Language,
): LanguageMeta {
  const match = codeLanguages.find((l) => l.id === stored);
  if (match) return match;
  return languageMeta(codeLanguageIdFromLocal(fallbackLocal));
}

export function languageMeta(id: CodeLanguageId): LanguageMeta {
  return codeLanguages.find((l) => l.id === id) ?? codeLanguages[0];
}

export function runtimesForLanguage(
  languageId: CodeLanguageId,
): readonly RuntimeProfile[] {
  return runtimeProfiles.filter((r) => r.languageId === languageId);
}

export function defaultRuntimeFor(
  languageId: CodeLanguageId,
  kotlinTarget: string,
): RuntimeProfileId {
  if (languageId === "kotlin") {
    if (kotlinTarget === "21") return "kotlin-jvm-21";
    if (kotlinTarget === "1.8") return "kotlin-jvm-1.8";
    return "kotlin-jvm-17";
  }
  return runtimesForLanguage(languageId)[0]?.id ?? "python3";
}

export function resolveRuntime(
  languageId: CodeLanguageId,
  stored: unknown,
  kotlinTarget: string,
): RuntimeProfile {
  const match = runtimeProfiles.find(
    (r) => r.id === stored && r.languageId === languageId,
  );
  if (match) return match;
  const fallbackId = defaultRuntimeFor(languageId, kotlinTarget);
  return runtimeProfiles.find((r) => r.id === fallbackId)!;
}

export function runtimeAvailability(
  profile: RuntimeProfile,
  found: Record<string, string>,
): { kind: "ready" | "missing" | "target"; path?: string } {
  if (!profile.localRunnable) {
    return { kind: "target" };
  }
  if (profile.languageId === "kotlin") {
    const ready = Boolean(found.compiler && found.java);
    return {
      kind: ready ? "ready" : "missing",
      path: ready ? found.compiler : undefined,
    };
  }
  if (!profile.toolKey) return { kind: "target" };
  const path = found[profile.toolKey];
  return { kind: path ? "ready" : "missing", path };
}
