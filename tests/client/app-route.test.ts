import { describe, expect, it } from 'vitest';
import { pathFromRoute, routeFromPath } from '../../src/lib/appRoute.ts';

describe('screen and project addresses', () => {
  it.each([
    ['/', { screen: 'command-centre', projectId: null }],
    ['/brain-library', { screen: 'brain-library', projectId: null }],
    ['/people-access/', { screen: 'people-access', projectId: null }],
    ['/projects/proj-movie-01', { screen: 'project-workspace', projectId: 'proj-movie-01' }],
  ])('opens %s', (path, route) => {
    expect(routeFromPath(path)).toEqual(route);
  });

  it.each(['/nope', '/project-workspace', '/projects', '/projects/a/b', '/projects/%3Cscript%3E', '/brain-library/extra', '/%E0%A4%A', '/projects/%'])(
    'does not recognise %s',
    (path) => {
      expect(routeFromPath(path)).toBeNull();
    }
  );

  it('round-trips every route it produces', () => {
    for (const route of [
      { screen: 'command-centre', projectId: null },
      { screen: 'cost-usage', projectId: null },
      { screen: 'project-workspace', projectId: 'proj-f577c0ad' },
    ] as const) {
      expect(routeFromPath(pathFromRoute(route))).toEqual(route);
    }
  });

  it('sends a project screen without a project to the Command Centre', () => {
    expect(pathFromRoute({ screen: 'project-workspace', projectId: null })).toBe('/');
  });
});
