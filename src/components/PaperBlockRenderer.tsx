import { Fragment, useState } from 'react';
import { ExternalLink, ImageOff } from 'lucide-react';
import type { PaperContentBlock, PaperInlineRun } from '../types/guide';

const LATEX_SYMBOLS: [RegExp, string][] = [
  [/\\leq\b|\\le\b/g, '≤'],
  [/\\geq\b|\\ge\b/g, '≥'],
  [/\\neq\b|\\ne\b/g, '≠'],
  [/\\approx\b/g, '≈'],
  [/\\lt\b/g, '<'],
  [/\\gt\b/g, '>'],
  [/\\times\b/g, '×'],
  [/\\cdot\b/g, '·'],
  [/\\pm\b/g, '±'],
  [/\\in\b/g, '∈'],
  [/\\notin\b/g, '∉'],
  [/\\to\b|\\rightarrow\b/g, '→'],
  [/\\leftarrow\b/g, '←'],
  [/\\sum\b/g, '∑'],
  [/\\prod\b/g, '∏'],
  [/\\infty\b/g, '∞'],
  [/\\alpha\b/g, 'α'],
  [/\\beta\b/g, 'β'],
  [/\\gamma\b/g, 'γ'],
  [/\\delta\b/g, 'δ'],
  [/\\Delta\b/g, 'Δ'],
  [/\\epsilon\b|\\varepsilon\b/g, 'ε'],
  [/\\theta\b/g, 'θ'],
  [/\\kappa\b/g, 'κ'],
  [/\\lambda\b/g, 'λ'],
  [/\\mu\b/g, 'μ'],
  [/\\rho\b/g, 'ρ'],
  [/\\sigma\b/g, 'σ'],
  [/\\tau\b/g, 'τ'],
  [/\\phi\b|\\varphi\b/g, 'φ'],
  [/\\psi\b/g, 'ψ'],
  [/\\omega\b/g, 'ω'],
  [/\\\{/g, '{'],
  [/\\\}/g, '}'],
];

const SUBSCRIPT_DIGITS: Record<string, string> = {
  '0': '₀',
  '1': '₁',
  '2': '₂',
  '3': '₃',
  '4': '₄',
  '5': '₅',
  '6': '₆',
  '7': '₇',
  '8': '₈',
  '9': '₉',
};

function formatLatexLite(raw: string): string {
  let out = raw;
  out = out.replace(/\\frac\{([^{}]+)\}\{([^{}]+)\}/g, '($1)/($2)');
  out = out.replace(/\\binom\{([^{}]+)\}\{([^{}]+)\}/g, 'C($1,$2)');
  out = out.replace(/\\(?:mathrm|mathbf|text|operatorname)\{([^{}]+)\}/g, '$1');
  out = out.replace(/\\bar\{([^{}]+)\}/g, '$1̄');
  out = out.replace(/\\hat\{([^{}]+)\}/g, '$1̂');
  out = out.replace(/\\max\b/g, 'max').replace(/\\min\b/g, 'min');
  for (const [re, sym] of LATEX_SYMBOLS) {
    out = out.replace(re, sym);
  }
  out = out.replace(/_([0-9])/g, (_, d: string) => SUBSCRIPT_DIGITS[d] ?? `_${d}`);
  out = out.replace(/_\{([^{}]+)\}/g, '_$1');
  out = out.replace(/\s+/g, ' ').trim();
  return out;
}

function renderInlineRuns(runs: PaperInlineRun[]) {
  return runs.map((run, idx) => {
    switch (run.type) {
      case 'bold':
        return <strong key={idx}>{run.text}</strong>;
      case 'italic':
        return <em key={idx}>{run.text}</em>;
      case 'code':
        return (
          <code className="inline-code" key={idx}>
            {run.text}
          </code>
        );
      case 'math':
        return (
          <code className="paper-math" key={idx} title={run.text}>
            {formatLatexLite(run.text)}
          </code>
        );
      case 'link':
        return (
          <a key={idx} href={run.href} target="_blank" rel="noopener noreferrer">
            {run.text}
          </a>
        );
      default:
        return <Fragment key={idx}>{run.text}</Fragment>;
    }
  });
}

function PaperFigure({ src, alt, caption }: { src: string; alt: string; caption?: string }) {
  const [failed, setFailed] = useState(false);

  return (
    <figure className="paper-figure">
      {failed ? (
        <div className="paper-figure-fallback">
          <ImageOff size={18} />
          <span>外链插图加载失败</span>
          <a href={src} target="_blank" rel="noopener noreferrer">
            直接打开原图 <ExternalLink size={12} style={{ verticalAlign: 'middle' }} />
          </a>
        </div>
      ) : (
        <img src={src} alt={alt || caption || '论文插图'} loading="lazy" onError={() => setFailed(true)} />
      )}
      {caption && <figcaption>{caption}</figcaption>}
    </figure>
  );
}

interface PaperBlockRendererProps {
  blocks: PaperContentBlock[];
}

export function PaperBlockRenderer({ blocks }: PaperBlockRendererProps) {
  return (
    <div className="paper-prose-stack">
      {blocks.map((block, idx) => {
        switch (block.kind) {
          case 'heading':
            if (block.level === 2) {
              return (
                <h2 className="section-heading paper-h2" id={block.id} key={idx}>
                  {block.text}
                </h2>
              );
            }
            return (
              <h3 className="sub-heading paper-h3" id={block.id} key={idx}>
                {block.text}
              </h3>
            );

          case 'paragraph':
            return (
              <p className="prose paper-para" key={idx}>
                {renderInlineRuns(block.runs)}
              </p>
            );

          case 'blockquote':
            return (
              <blockquote className="paper-blockquote" key={idx}>
                {renderInlineRuns(block.runs)}
              </blockquote>
            );

          case 'table':
            return (
              <div className="table-wrap" key={idx}>
                <table>
                  <thead>
                    <tr>
                      {block.headers.map((h, hIdx) => (
                        <th key={hIdx}>{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {block.rows.map((row, rIdx) => (
                      <tr key={rIdx}>
                        {row.map((cell, cIdx) => (
                          <td key={cIdx}>{cell}</td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            );

          case 'list':
            if (block.ordered) {
              return (
                <ol className="ordered-list paper-list" key={idx}>
                  {block.items.map((item, iIdx) => (
                    <li key={iIdx}>{renderInlineRuns(item)}</li>
                  ))}
                </ol>
              );
            }
            return (
              <ul className="paper-ul" key={idx}>
                {block.items.map((item, iIdx) => (
                  <li key={iIdx}>{renderInlineRuns(item)}</li>
                ))}
              </ul>
            );

          case 'code':
            return (
              <pre className="code-block" key={idx}>
                <code>{block.code}</code>
              </pre>
            );

          case 'image':
            return <PaperFigure key={idx} src={block.src} alt={block.alt} caption={block.caption} />;

          case 'hr':
            return <hr className="paper-hr" key={idx} />;
        }
      })}
    </div>
  );
}
