import type { Page, Request } from '@playwright/test';

const PORTION_PATH = /^\/api\/(exercises|worlds|workshops|atlas|guide)$/;

function track(page: Page, matches: (pathname: string) => boolean): Request[] {
  const requests: Request[] = [];
  page.on('request', (request) => {
    if (matches(new URL(request.url()).pathname)) requests.push(request);
  });
  return requests;
}

export function trackContentRequests(page: Page): Request[] {
  return track(page, (pathname) => PORTION_PATH.test(pathname));
}

export function trackSessionRequests(page: Page): Request[] {
  return track(page, (pathname) => pathname === '/api/session');
}
