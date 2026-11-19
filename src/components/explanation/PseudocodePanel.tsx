import { Code } from '@phosphor-icons/react';

type PseudocodePanelProps = {
  lines: string[];
  activeLine?: number;
};

export function PseudocodePanel({ lines, activeLine }: PseudocodePanelProps) {
  return (
    <div className="pseudocode">
      <h4 className="control-label">
        <Code size={16} aria-hidden="true" /> Pseudocode
      </h4>
      <ol aria-label="Pseudocode lines">
        {lines.map((line, index) => {
          const lineNumber = index + 1;
          return (
            <li aria-current={activeLine === lineNumber ? 'step' : undefined} key={lineNumber}>
              <span aria-hidden="true">{String(lineNumber).padStart(2, '0')}</span>
              <code>{line}</code>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
