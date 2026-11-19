import { CaretDown, Pulse } from '@phosphor-icons/react';
import type { ReactNode } from 'react';

export type ExplanationContent = {
  title: string;
  currentStep: string;
  concept: string;
  timeComplexity: string;
  spaceComplexity: string;
  useCases: string[];
  edgeCases: string[];
};

type ExplanationPanelProps = {
  content: ExplanationContent;
  children?: ReactNode;
};

export function ExplanationPanel({ content, children }: ExplanationPanelProps) {
  return (
    <aside className="inspector" aria-label={`${content.title} explanation`}>
      <div className="stage-header inspector-header">
        <h3>
          <Pulse size={17} aria-hidden="true" /> Execution
        </h3>
      </div>

      <div className="current-step">
        <h4 className="control-label">Current step</h4>
        <p aria-live="polite">{content.currentStep}</p>
      </div>

      {children}

      <div className="inspector-concept">
        <h4 className="control-label">How it works</h4>
        <p>{content.concept}</p>
        <dl className="complexity-grid">
          <div>
            <dt>Time</dt>
            <dd>{content.timeComplexity}</dd>
          </div>
          <div>
            <dt>Space</dt>
            <dd>{content.spaceComplexity}</dd>
          </div>
        </dl>
        <details className="inspector-notes">
          <summary className="focus-ring">
            Use cases and edge cases <CaretDown size={12} aria-hidden="true" />
          </summary>
          <div className="inspector-lists">
            <InfoList title="Use cases" items={content.useCases} />
            <InfoList title="Edge cases" items={content.edgeCases} />
          </div>
        </details>
      </div>
    </aside>
  );
}

function InfoList({ title, items }: { title: string; items: string[] }) {
  return (
    <div>
      <h4 className="control-label">{title}</h4>
      <ul>
        {items.map((item) => (
          <li key={item}>{item}</li>
        ))}
      </ul>
    </div>
  );
}
