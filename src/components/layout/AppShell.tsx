import { ArrowUpRight, GithubLogo } from '@phosphor-icons/react';
import type { ReactNode } from 'react';
import type { Theme } from '../../lib/theme/useTheme';
import { VISUALIZERS, type VisualizerKey } from '../../features/visualizers';
import { ThemeToggle } from './ThemeToggle';

type AppShellProps = {
  active: VisualizerKey;
  onChange: (key: VisualizerKey) => void;
  theme: Theme;
  onToggleTheme: () => void;
  children: ReactNode;
};

export function AppShell({ active, onChange, theme, onToggleTheme, children }: AppShellProps) {
  return (
    <div className="app-shell">
      <a className="skip-link focus-ring" href="#workspace">
        Skip to visualizer
      </a>
      <header className="app-header">
        <div className="shell-width app-header-inner">
          <div className="app-brand">
            <span className="brand-mark" aria-hidden="true">
              <i />
              <i />
              <i />
              <i />
            </span>
            <h1>CS Visualizer</h1>
          </div>

          <nav className="app-nav" aria-label="Visualizers">
            {VISUALIZERS.map((item) => (
              <button
                className="app-tab focus-ring"
                type="button"
                data-module={item.key}
                key={item.key}
                aria-current={active === item.key ? 'page' : undefined}
                onClick={() => onChange(item.key)}
              >
                <span aria-hidden="true">{item.icon}</span>
                {item.label}
              </button>
            ))}
          </nav>

          <div className="app-actions">
            <a
              href="https://github.com/lorenzodarioben-lgtm/cs-visualizer"
              target="_blank"
              rel="noreferrer noopener"
              className="app-source focus-ring"
              aria-label="Source on GitHub"
            >
              <GithubLogo size={18} aria-hidden="true" />
              <span>Source</span>
              <ArrowUpRight size={11} aria-hidden="true" />
            </a>
            <ThemeToggle theme={theme} onToggle={onToggleTheme} />
          </div>
        </div>
      </header>

      <main
        id="workspace"
        className="shell-width workspace"
        data-module={active}
        tabIndex={-1}
        key={active}
      >
        {children}
      </main>
    </div>
  );
}
