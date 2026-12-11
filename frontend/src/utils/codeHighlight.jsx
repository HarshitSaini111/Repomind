import React from 'react'

const KEYWORDS = new Set([
  'import', 'from', 'export', 'default', 'as', 'def', 'async', 'await', 'return',
  'class', 'extends', 'implements', 'interface', 'type', 'const', 'let', 'var',
  'function', 'if', 'else', 'elif', 'for', 'while', 'try', 'except', 'catch',
  'finally', 'raise', 'throw', 'new', 'in', 'not', 'and', 'or', 'is', 'None',
  'null', 'undefined', 'True', 'False', 'true', 'false', 'self', 'this',
  'func', 'package', 'struct', 'pub', 'fn', 'use', 'mod', 'public', 'private',
  'protected', 'static', 'void', 'with', 'yield', 'pass', 'break', 'continue',
  'SELECT', 'FROM', 'WHERE', 'INSERT', 'INTO', 'VALUES', 'CREATE', 'TABLE',
])

const TOKEN_RE = /(\/\/.*$|#.*$|"""[\s\S]*?"""|'''[\s\S]*?'''|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|`(?:\\.|[^`\\])*`|@[A-Za-z_][A-Za-z0-9_.]*|\b\d+(?:\.\d+)?\b|\b[A-Za-z_][A-Za-z0-9_]*\b)/gm

export function highlightLine(line, language) {
  if (!line) return ' '
  const lang = (language || '').toLowerCase()
  const isCommentLine =
    (lang === 'python' || lang === 'yaml' || lang === 'toml' || lang === 'ruby')
      ? line.trimStart().startsWith('#')
      : line.trimStart().startsWith('//')

  if (isCommentLine) {
    return <span className="text-white/40 italic">{line}</span>
  }

  const parts = []
  let lastIndex = 0
  TOKEN_RE.lastIndex = 0
  let match

  while ((match = TOKEN_RE.exec(line)) !== null) {
    if (match.index > lastIndex) {
      parts.push(line.slice(lastIndex, match.index))
    }
    const token = match[0]
    const key = `${match.index}-${token.length}`

    if (token.startsWith('//') || (token.startsWith('#') && lang !== 'markdown')) {
      parts.push(<span key={key} className="text-white/40 italic">{token}</span>)
    } else if (token.startsWith('"') || token.startsWith("'") || token.startsWith('`')) {
      parts.push(<span key={key} className="text-emerald-300/90">{token}</span>)
    } else if (token.startsWith('@')) {
      parts.push(<span key={key} className="text-amber-300/90">{token}</span>)
    } else if (/^\d/.test(token)) {
      parts.push(<span key={key} className="text-sky-300/90">{token}</span>)
    } else if (KEYWORDS.has(token)) {
      parts.push(<span key={key} className="text-rose-400 font-medium">{token}</span>)
    } else if (/^[A-Z][A-Za-z0-9_]*$/.test(token)) {
      parts.push(<span key={key} className="text-pink-200">{token}</span>)
    } else {
      parts.push(token)
    }
    lastIndex = TOKEN_RE.lastIndex
  }

  if (lastIndex < line.length) {
    parts.push(line.slice(lastIndex))
  }

  return parts.length > 0 ? parts : line
}
