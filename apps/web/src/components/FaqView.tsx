import { useMemo, useState } from 'react';
import faqMarkdown from '../../../../public/guides/faq.md?raw';

interface FaqItem {
  question: string;
  answer: string;
}

interface FaqSection {
  title: string;
  items: FaqItem[];
}

function parseFaqMarkdown(raw: string): FaqSection[] {
  const sections: FaqSection[] = [];
  let currentSection: FaqSection | null = null;
  let currentQuestion: string | null = null;
  let currentAnswerLines: string[] = [];

  const flushQuestion = () => {
    if (currentSection && currentQuestion) {
      currentSection.items.push({
        question: currentQuestion,
        answer: currentAnswerLines.join(' ').replace(/\s+/g, ' ').trim(),
      });
    }
    currentQuestion = null;
    currentAnswerLines = [];
  };

  for (const rawLine of raw.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (line.startsWith('## ')) {
      flushQuestion();
      currentSection = { title: line.slice(3).trim(), items: [] };
      sections.push(currentSection);
    } else if (line.startsWith('### ')) {
      flushQuestion();
      currentQuestion = line.slice(4).trim();
    } else if (line.length > 0 && currentQuestion) {
      currentAnswerLines.push(line);
    }
  }
  flushQuestion();

  return sections.filter((section) => section.items.length > 0);
}

function renderFormattedInline(text: string): Array<string | JSX.Element> {
  // Simple, safe inline formatter for **bold**, `code`, and \* escaped asterisks
  const unescaped = text.replace(/\\\*/g, '*');
  const tokens = unescaped.split(/(\*\*[^*]+\*\*|`[^`]+`)/g);
  return tokens.map((token, idx) => {
    if (token.startsWith('**') && token.endsWith('**')) {
      return <strong key={idx}>{token.slice(2, -2)}</strong>;
    }
    if (token.startsWith('`') && token.endsWith('`')) {
      return <code key={idx}>{token.slice(1, -1)}</code>;
    }
    return token;
  });
}

export default function FaqView() {
  const [query, setQuery] = useState('');
  const allSections = useMemo(() => parseFaqMarkdown(faqMarkdown), []);

  const filteredSections = useMemo(() => {
    const trimmed = query.trim().toLowerCase();
    if (!trimmed) return allSections;

    return allSections
      .map((section) => ({
        title: section.title,
        items: section.items.filter(
          (item) =>
            item.question.toLowerCase().includes(trimmed) ||
            item.answer.toLowerCase().includes(trimmed) ||
            section.title.toLowerCase().includes(trimmed)
        ),
      }))
      .filter((section) => section.items.length > 0);
  }, [allSections, query]);

  const totalMatches = filteredSections.reduce((acc, s) => acc + s.items.length, 0);

  return (
    <div className="faq-container">
      <section className="card">
        <div className="gate0-header">
          <div>
            <h2>Public FAQs &amp; Product Decisions</h2>
            <p className="muted" style={{ margin: 0 }}>
              Plain-English record of public decisions around privacy, scope, tasks, and documents — kept updated as
              each phase ships.
            </p>
          </div>
          <a className="btn no-print" href="./guides/faq.md" target="_blank" rel="noopener noreferrer">
            Open raw faq.md
          </a>
        </div>

        <div className="faq-search no-print">
          <input
            type="search"
            className="text-input"
            style={{ width: '100%' }}
            placeholder="Filter FAQs (e.g. HRA, revised, Form 67, local storage, Schedule FA, Tax P&L)..."
            aria-label="Filter FAQs"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          <span className="muted" style={{ fontSize: '0.82rem' }}>
            Showing {totalMatches} question(s)
          </span>
        </div>
      </section>

      {filteredSections.length === 0 && (
        <section className="card">
          <p className="muted" style={{ margin: 0 }}>
            No FAQs matched &ldquo;{query}&rdquo;. Try a broader keyword like <code>HRA</code>, <code>USD</code>, or{' '}
            <code>privacy</code>.
          </p>
        </section>
      )}

      {filteredSections.map((section) => (
        <section key={section.title} className="card">
          <h3 style={{ marginTop: 0 }}>{section.title}</h3>
          <div className="faq-list">
            {section.items.map((item) => (
              <details key={item.question} className="faq-item" open={Boolean(query.trim())}>
                <summary>{item.question}</summary>
                <p>{renderFormattedInline(item.answer)}</p>
              </details>
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}
