import React from 'react';

export interface TocHeading {
  id: string;
  level: 2 | 3;
  text: string;
}

function stripInlineSyntax(text: string): string {
  return text
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .trim();
}

export function extractToc(content: string): TocHeading[] {
  const lines = content.replace(/\r\n/g, '\n').split('\n');
  const headings: TocHeading[] = [];
  let inCode = false;
  let idx = 0;

  for (const line of lines) {
    if (line.trim().startsWith('```')) {
      inCode = !inCode;
      continue;
    }
    if (inCode) continue;
    if (line.startsWith('### ')) {
      headings.push({ id: `sec-${++idx}`, level: 3, text: stripInlineSyntax(line.slice(4)) });
    } else if (line.startsWith('## ')) {
      headings.push({ id: `sec-${++idx}`, level: 2, text: stripInlineSyntax(line.slice(3)) });
    } else if (line.startsWith('# ')) {
      headings.push({ id: `sec-${++idx}`, level: 2, text: stripInlineSyntax(line.slice(2)) });
    }
  }
  return headings;
}

function highlightTextSegment(text: string, highlights: string[], baseKey: string): React.ReactNode {
  if (!highlights.length || !text) return text;
  const active = highlights.filter((h) => h.length >= 4 && text.includes(h));
  if (!active.length) return text;

  // 按最先出现的匹配分段高亮，简单稳定
  let remaining = text;
  const nodes: React.ReactNode[] = [];
  let partIdx = 0;

  while (remaining.length > 0) {
    let bestPos = -1;
    let bestTerm = '';
    for (const term of active) {
      const pos = remaining.indexOf(term);
      if (pos !== -1 && (bestPos === -1 || pos < bestPos || (pos === bestPos && term.length > bestTerm.length))) {
        bestPos = pos;
        bestTerm = term;
      }
    }
    if (bestPos === -1) {
      nodes.push(remaining);
      break;
    }
    if (bestPos > 0) {
      nodes.push(remaining.slice(0, bestPos));
    }
    nodes.push(
      <mark key={`${baseKey}-hl-${partIdx++}`} className="dl-hl" title="已划线笔记">
        {bestTerm}
      </mark>
    );
    remaining = remaining.slice(bestPos + bestTerm.length);
  }
  return nodes;
}

function renderInline(text: string, highlights: string[] = []): React.ReactNode[] {
  const parts: React.ReactNode[] = [];
  const regex = /(\*\*[^*]+\*\*|`[^`]+`|\[[^\]]+\]\([^)]+\))/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let key = 0;

  while ((match = regex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      const seg = text.slice(lastIndex, match.index);
      parts.push(<React.Fragment key={`t-${key++}`}>{highlightTextSegment(seg, highlights, `t-${key}`)}</React.Fragment>);
    }
    const token = match[0];
    if (token.startsWith('**') && token.endsWith('**')) {
      parts.push(
        <strong key={key++}>{highlightTextSegment(token.slice(2, -2), highlights, `b-${key}`)}</strong>
      );
    } else if (token.startsWith('`') && token.endsWith('`')) {
      parts.push(<code key={key++}>{token.slice(1, -1)}</code>);
    } else if (token.startsWith('[')) {
      const m = token.match(/^\[([^\]]+)\]\(([^)]+)\)$/);
      if (m) {
        parts.push(
          <a key={key++} href={m[2]} target="_blank" rel="noreferrer" style={{ color: 'var(--rose)', textDecoration: 'underline' }}>
            {m[1]}
          </a>
        );
      } else {
        parts.push(token);
      }
    }
    lastIndex = regex.lastIndex;
  }
  if (lastIndex < text.length) {
    const tail = text.slice(lastIndex);
    parts.push(<React.Fragment key={`e-${key++}`}>{highlightTextSegment(tail, highlights, `e-${key}`)}</React.Fragment>);
  }
  return parts;
}

export function MarkdownRenderer({ content, highlights = [] }: { content: string; highlights?: string[] }) {
  const lines = content.replace(/\r\n/g, '\n').split('\n');
  const blocks: React.ReactNode[] = [];
  let i = 0;
  let key = 0;
  let headingIdx = 0;

  while (i < lines.length) {
    const line = lines[i];

    if (!line.trim()) {
      i++;
      continue;
    }

    // Fenced code block
    if (line.trim().startsWith('```')) {
      const codeLines: string[] = [];
      i++;
      while (i < lines.length && !lines[i].trim().startsWith('```')) {
        codeLines.push(lines[i]);
        i++;
      }
      i++;
      blocks.push(
        <pre key={key++}>
          <code>{codeLines.join('\n')}</code>
        </pre>
      );
      continue;
    }

    // Headings with stable IDs for TOC & scroll spy
    if (line.startsWith('### ')) {
      const id = `sec-${++headingIdx}`;
      blocks.push(
        <h3 key={key++} id={id} style={{ scrollMarginTop: 84 }}>
          {renderInline(line.slice(4), highlights)}
        </h3>
      );
      i++;
      continue;
    }
    if (line.startsWith('## ')) {
      const id = `sec-${++headingIdx}`;
      blocks.push(
        <h2 key={key++} id={id} style={{ scrollMarginTop: 84 }}>
          {renderInline(line.slice(3), highlights)}
        </h2>
      );
      i++;
      continue;
    }
    if (line.startsWith('# ')) {
      const id = `sec-${++headingIdx}`;
      blocks.push(
        <h2 key={key++} id={id} style={{ scrollMarginTop: 84 }}>
          {renderInline(line.slice(2), highlights)}
        </h2>
      );
      i++;
      continue;
    }

    // Blockquote
    if (line.startsWith('> ')) {
      const quoteLines: string[] = [];
      while (i < lines.length && lines[i].startsWith('> ')) {
        quoteLines.push(lines[i].slice(2));
        i++;
      }
      blocks.push(<blockquote key={key++}>{renderInline(quoteLines.join(' '), highlights)}</blockquote>);
      continue;
    }

    // Unordered list
    if (/^[-*]\s+/.test(line)) {
      const items: React.ReactNode[] = [];
      while (i < lines.length && /^[-*]\s+/.test(lines[i])) {
        items.push(<li key={key++}>{renderInline(lines[i].replace(/^[-*]\s+/, ''), highlights)}</li>);
        i++;
      }
      blocks.push(<ul key={key++}>{items}</ul>);
      continue;
    }

    // Ordered list
    if (/^\d+\.\s+/.test(line)) {
      const items: React.ReactNode[] = [];
      while (i < lines.length && /^\d+\.\s+/.test(lines[i])) {
        items.push(<li key={key++}>{renderInline(lines[i].replace(/^\d+\.\s+/, ''), highlights)}</li>);
        i++;
      }
      blocks.push(<ol key={key++}>{items}</ol>);
      continue;
    }

    // Paragraph
    const paraLines: string[] = [line];
    i++;
    while (
      i < lines.length &&
      lines[i].trim() &&
      !lines[i].startsWith('#') &&
      !lines[i].startsWith('>') &&
      !lines[i].startsWith('```') &&
      !/^[-*]\s+/.test(lines[i]) &&
      !/^\d+\.\s+/.test(lines[i])
    ) {
      paraLines.push(lines[i]);
      i++;
    }
    blocks.push(<p key={key++}>{renderInline(paraLines.join(' '), highlights)}</p>);
  }

  return <>{blocks}</>;
}
