import React from 'react';
import { marked, type Token, type Tokens } from 'marked';

function isSafeHref(href: string | undefined): string {
  if (!href) return '#';
  const trimmed = href.trim();
  if (
    trimmed.startsWith('http://') ||
    trimmed.startsWith('https://') ||
    trimmed.startsWith('/') ||
    trimmed.startsWith('#')
  ) {
    return trimmed;
  }
  return '#';
}

function renderInlineTokens(tokens: Token[] | undefined, keyPrefix: string): React.ReactNode {
  if (!tokens || tokens.length === 0) return null;

  return tokens.map((token, idx) => {
    const key = `${keyPrefix}-${idx}`;
    switch (token.type) {
      case 'text': {
        const t = token as Tokens.Text;
        if (t.tokens && t.tokens.length > 0) {
          return <React.Fragment key={key}>{renderInlineTokens(t.tokens, key)}</React.Fragment>;
        }
        return <React.Fragment key={key}>{t.text}</React.Fragment>;
      }
      case 'strong': {
        const t = token as Tokens.Strong;
        return <strong key={key}>{renderInlineTokens(t.tokens, key)}</strong>;
      }
      case 'em': {
        const t = token as Tokens.Em;
        return <em key={key}>{renderInlineTokens(t.tokens, key)}</em>;
      }
      case 'del': {
        const t = token as Tokens.Del;
        return <del key={key}>{renderInlineTokens(t.tokens, key)}</del>;
      }
      case 'codespan': {
        const t = token as Tokens.Codespan;
        return <code key={key}>{t.text}</code>;
      }
      case 'link': {
        const t = token as Tokens.Link;
        return (
          <a key={key} href={isSafeHref(t.href)} target="_blank" rel="noopener noreferrer">
            {renderInlineTokens(t.tokens, key)}
          </a>
        );
      }
      case 'br':
        return <br key={key} />;
      case 'escape': {
        const t = token as Tokens.Escape;
        return <React.Fragment key={key}>{t.text}</React.Fragment>;
      }
      default:
        return <React.Fragment key={key}>{token.raw}</React.Fragment>;
    }
  });
}

function renderBlockTokens(tokens: Token[], keyPrefix: string): React.ReactNode {
  return tokens.map((token, idx) => {
    const key = `${keyPrefix}-${idx}`;
    switch (token.type) {
      case 'space':
        return null;
      case 'heading': {
        const t = token as Tokens.Heading;
        const children = renderInlineTokens(t.tokens, key);
        if (t.depth === 1) return <h1 key={key}>{children}</h1>;
        if (t.depth === 2) return <h2 key={key}>{children}</h2>;
        if (t.depth === 3) return <h3 key={key}>{children}</h3>;
        return <h4 key={key}>{children}</h4>;
      }
      case 'paragraph': {
        const t = token as Tokens.Paragraph;
        return <p key={key}>{renderInlineTokens(t.tokens, key)}</p>;
      }
      case 'blockquote': {
        const t = token as Tokens.Blockquote;
        return <blockquote key={key}>{renderBlockTokens(t.tokens, key)}</blockquote>;
      }
      case 'code': {
        const t = token as Tokens.Code;
        return (
          <pre key={key}>
            <code>{t.text}</code>
          </pre>
        );
      }
      case 'hr':
        return <hr key={key} />;
      case 'list': {
        const t = token as Tokens.List;
        const Tag = t.ordered ? 'ol' : 'ul';
        return (
          <Tag key={key}>
            {t.items.map((item, itemIdx) => (
              <li key={`${key}-li-${itemIdx}`}>
                {renderBlockTokens(item.tokens, `${key}-li-${itemIdx}`)}
              </li>
            ))}
          </Tag>
        );
      }
      case 'text': {
        const t = token as Tokens.Text;
        if (t.tokens) {
          return <React.Fragment key={key}>{renderInlineTokens(t.tokens, key)}</React.Fragment>;
        }
        return <p key={key}>{t.text}</p>;
      }
      default:
        return <p key={key}>{token.raw}</p>;
    }
  });
}

interface MarkdownPreviewProps {
  markdown: string;
}

export default function MarkdownPreview({ markdown }: MarkdownPreviewProps) {
  if (!markdown.trim()) {
    return (
      <p className="text-sm text-[#5E6472] dark:text-[#8E95A4] italic">
        在左侧输入 Markdown 正文，这里将实时呈现排版效果…
      </p>
    );
  }

  const tokens = marked.lexer(markdown);
  return <div className="hearth-prose">{renderBlockTokens(tokens, 'md')}</div>;
}
