import { useCallback, useEffect, useState } from 'react';
import type { ScreenId } from '../types/aipos';

/**
 * Screens and projects have their own addresses, so they can be bookmarked, shared with
 * someone who has access, and reached with the browser's back and forward buttons.
 *
 *   /                      Command Centre
 *   /<screen-id>           any other screen, e.g. /brain-library
 *   /projects/<project-id> a project workspace
 *
 * Access is still decided by the server; an address only says what to open.
 */

export interface AppRoute {
  screen: ScreenId;
  projectId: string | null;
}

const SCREEN_IDS = [
  'command-centre',
  'production-home',
  'production-script-engine',
  'production-movies',
  'production-documentaries',
  'production-cartoons',
  'production-real-estate',
  'production-faceless',
  'production-trailer',
  'production-campaign',
  'clipping-home',
  'clipping-analysis',
  'clipping-discovery',
  'clipping-hooks',
  'clipping-reactions',
  'clipping-queue',
  'brain-home',
  'brain-feeding',
  'brain-discovery',
  'brain-teach',
  'brain-library',
  'brain-lab',
  'brain-distribution',
  'provider-registry',
  'library',
  'character-universe',
  'music-entertainment',
  'studio-divisions',
  'asset-marketplace',
  'monetisation',
  'marketing',
  'ad-network',
  'affiliate',
  'customers',
  'audience-psychology',
  'community',
  'ai-academy',
  'data-reliability',
  'system-monitoring',
  'future-studios',
  'ideation',
  'storyboard',
  'video-generation',
  'guide',
  'sound-library',
  'subtitle-studio',
  'ad-insertion',
  'design-edit',
  'team-tasks',
  'quality-rights',
  'cost-usage',
  'settings',
  'people-access',
  'project-workspace',
] as const satisfies readonly ScreenId[];

// Fails to compile if a screen is added to ScreenId but not listed above.
type MissingScreen = Exclude<ScreenId, (typeof SCREEN_IDS)[number]>;
const allScreensListed: MissingScreen extends never ? true : MissingScreen = true;
void allScreensListed;

const HOME: AppRoute = { screen: 'command-centre', projectId: null };
const PROJECT_ID = /^[A-Za-z0-9_-]{1,100}$/;

function isScreenId(value: string): value is ScreenId {
  return (SCREEN_IDS as readonly string[]).includes(value);
}

export function routeFromPath(pathname: string): AppRoute | null {
  let parts: string[];
  try {
    parts = pathname.split('/').filter(Boolean).map((p) => decodeURIComponent(p));
  } catch {
    // A malformed address (e.g. a broken % escape) is treated as unknown, not as a crash.
    return null;
  }
  if (parts.length === 0) return HOME;
  if (parts.length === 2 && parts[0] === 'projects' && PROJECT_ID.test(parts[1])) {
    return { screen: 'project-workspace', projectId: parts[1] };
  }
  if (parts.length === 1 && isScreenId(parts[0]) && parts[0] !== 'project-workspace') {
    return { screen: parts[0], projectId: null };
  }
  return null;
}

export function pathFromRoute(route: AppRoute): string {
  if (route.screen === 'project-workspace' && route.projectId) {
    return `/projects/${encodeURIComponent(route.projectId)}`;
  }
  if (route.screen === 'command-centre' || route.screen === 'project-workspace') return '/';
  return `/${route.screen}`;
}

function currentRoute(): AppRoute {
  return routeFromPath(window.location.pathname) ?? HOME;
}

/** The route in the address bar, and a function that moves to another one. */
export function useAppRoute(): [AppRoute, (next: AppRoute) => void] {
  const [route, setRoute] = useState<AppRoute>(currentRoute);

  useEffect(() => {
    // An unknown address shows the Command Centre and says so in the address bar.
    if (!routeFromPath(window.location.pathname)) {
      window.history.replaceState(null, '', pathFromRoute(HOME));
    }
    const onPop = () => setRoute(currentRoute());
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  const navigate = useCallback((next: AppRoute) => {
    const path = pathFromRoute(next);
    if (path !== window.location.pathname) {
      window.history.pushState(null, '', path);
      window.scrollTo({ top: 0 });
    }
    setRoute(routeFromPath(path) ?? HOME);
  }, []);

  return [route, navigate];
}
