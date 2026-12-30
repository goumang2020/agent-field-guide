import { Fragment } from 'react';
import { ArrowRight } from 'lucide-react';
import type { ContentBlock } from '../types/guide';

interface StructuredBlockProps {
  blocks: ContentBlock[];
}

export function StructuredBlock({ blocks }: StructuredBlockProps) {
  return (
    <div className="block-stack">
      {blocks.map((block, idx) => {
        switch (block.kind) {
          case 'paragraph':
            return (
              <p className="prose" key={idx}>
                {block.runs.map((run, rIdx) => {
                  if (run.code) {
                    return (
                      <code className="inline-code" key={rIdx}>
                        {run.text}
                      </code>
                    );
                  }
                  if (run.bold) {
                    return <strong key={rIdx}>{run.text}</strong>;
                  }
                  return <Fragment key={rIdx}>{run.text}</Fragment>;
                })}
              </p>
            );

          case 'table':
            return (
              <div className="table-wrap" key={idx}>
                <table>
                  <thead>
                    <tr>
                      {block.headers.map((header, hIdx) => (
                        <th key={hIdx}>{header}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {block.rows.map((row, rowIdx) => (
                      <tr key={rowIdx}>
                        {row.map((cell, cellIdx) => (
                          <td key={cellIdx}>{cell}</td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            );

          case 'flow':
            return (
              <div className="flow-strip" key={idx} role="list" aria-label="流程步骤">
                {block.steps.map((step, sIdx) => (
                  <Fragment key={sIdx}>
                    <span className="flow-node" role="listitem">
                      {step}
                    </span>
                    {sIdx < block.steps.length - 1 && (
                      <span className="flow-arrow" aria-hidden="true">
                        <ArrowRight size={14} />
                      </span>
                    )}
                  </Fragment>
                ))}
              </div>
            );

          case 'orderedList':
            return (
              <ol className="ordered-list" key={idx}>
                {block.items.map((item, iIdx) => (
                  <li key={iIdx}>
                    <strong>{item.lead}</strong>
                    {item.text}
                  </li>
                ))}
              </ol>
            );

          case 'code':
            return (
              <pre className="code-block" key={idx}>
                <code>{block.code}</code>
              </pre>
            );

          case 'callout':
            return (
              <div className="callout-box" key={idx}>
                <span className="callout-label">{block.label}</span>
                <p className="prose">{block.text}</p>
              </div>
            );
        }
      })}
    </div>
  );
}
