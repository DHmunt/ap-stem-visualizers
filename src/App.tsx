import { lazy, Suspense, useEffect, useState } from 'react';
import { getModuleByRoute } from './modules/registry';
import { builtModules } from './modules';
import { HighlightProvider } from './components/highlight';
import { Home } from './pages/Home';
import { TopBar } from './components/TopBar';
import { useSettings } from './settings';

/** Plain hash names ("#i1-riemann-sums") so links work inside the artifact viewer. */
function readRoute(): string {
  return decodeURIComponent(window.location.hash.replace(/^#/, ''));
}

function useHashRoute(): string {
  const [route, setRoute] = useState(readRoute);
  useEffect(() => {
    const onChange = () => setRoute(readRoute());
    window.addEventListener('hashchange', onChange);
    return () => window.removeEventListener('hashchange', onChange);
  }, []);
  return route;
}

// The 3D volumes module pulls in three.js, so it loads only when opened.
const Volumes = lazy(() => import('./modules/i7/Volumes').then((m) => ({ default: m.Volumes })));

export function App() {
  const route = useHashRoute();
  const entry = getModuleByRoute(route);
  // Graphs, diagrams and the 3D scene read the palette as they draw, so a theme change redraws the page.
  const { mode } = useSettings();

  useEffect(() => {
    window.scrollTo(0, 0);
    document.title = entry ? `${entry.title} · AP Calc BC visualizer` : 'AP Calc BC visualizer';
  }, [entry]);

  if (!entry) {
    return (
      <>
        <TopBar onHome />
        <Home key={mode} />
      </>
    );
  }
  const Built = entry.id === 'I8' ? Volumes : builtModules[entry.id];
  return (
    <>
      <TopBar onHome={false} />
      <HighlightProvider key={`${entry.id}-${mode}`}>
        <Suspense fallback={<p style={{ padding: 24 }}>Loading the 3D model…</p>}>
          <Built />
        </Suspense>
      </HighlightProvider>
    </>
  );
}
