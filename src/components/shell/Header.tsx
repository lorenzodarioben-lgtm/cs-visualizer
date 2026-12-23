import { GithubLogo, Lightbulb, LightbulbFilament, SpeakerHigh, SpeakerSlash } from '../icons';
import { useEffect, useRef } from 'react';
import { VISUALIZERS } from '../../features/visualizers';
import type { Route } from '../../lib/useRoute';
import { useSettings } from './settings';

export function Header({ route, go }: { route: Route; go: (route: Route) => void }) {
  const { theme, toggleTheme, sound, setSound } = useSettings();
  const dark = theme === 'dark';
  const nav = useRef<HTMLElement>(null);

  // On small screens the nav scrolls sideways, so keep the open visualizer in view.
  useEffect(() => {
    if (!window.matchMedia?.('(max-width: 74rem)').matches) return;
    const strip = nav.current;
    const item = strip?.querySelector<HTMLElement>('[aria-current]');
    if (strip && item)
      strip.scrollLeft = item.offsetLeft - (strip.clientWidth - item.offsetWidth) / 2;
  }, [route]);

  return (
    <header className="header">
      <a
        className="brand focus-ring"
        href="#/"
        aria-label="CS Visualizer, home"
        onClick={(event) => {
          event.preventDefault();
          go('home');
          if (route === 'home') window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
      >
        <span className="brand-mark" aria-hidden="true">
          <i />
          <i />
          <i />
        </span>
        <span className="brand-name">CS Visualizer</span>
      </a>
      <nav ref={nav} className="nav" aria-label="Visualizers">
        {VISUALIZERS.map((item) => (
          <button
            key={item.key}
            type="button"
            className="nav-item focus-ring"
            aria-current={route === item.key ? 'page' : undefined}
            onClick={() => go(item.key)}
          >
            {item.icon}
            <span>{item.label}</span>
          </button>
        ))}
      </nav>
      <div className="header-actions">
        <button
          type="button"
          className="icon-button focus-ring"
          aria-pressed={sound}
          aria-label="Sound"
          title={sound ? 'Turn sound off' : 'Turn sound on'}
          onClick={() => setSound(!sound)}
        >
          {sound ? (
            <SpeakerHigh size={19} weight="fill" aria-hidden="true" />
          ) : (
            <SpeakerSlash size={19} weight="bold" aria-hidden="true" />
          )}
        </button>
        <a
          className="icon-button focus-ring"
          href="https://github.com/lorenzodarioben-lgtm/cs-visualizer"
          target="_blank"
          rel="noreferrer noopener"
          aria-label="Source on GitHub"
          title="Source on GitHub"
        >
          <GithubLogo size={20} weight="fill" aria-hidden="true" />
        </a>
        <button
          type="button"
          className="lights focus-ring"
          aria-label={dark ? 'Switch to light theme' : 'Switch to dark theme'}
          onClick={toggleTheme}
        >
          {dark ? (
            <LightbulbFilament size={19} weight="fill" aria-hidden="true" />
          ) : (
            <Lightbulb size={19} weight="fill" aria-hidden="true" />
          )}
          <span>{dark ? 'Lights on' : 'Lights off'}</span>
        </button>
      </div>
    </header>
  );
}
