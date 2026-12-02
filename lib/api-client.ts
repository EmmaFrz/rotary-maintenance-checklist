/** Sends the user to the login page, coming back to the current page afterwards. */
export function redirectToLogin() {
  const next = window.location.pathname + window.location.search;
  // A full page load is intended: the expired session must not keep any client state.
  // eslint-disable-next-line @next/next/no-location-assign-relative-destination
  window.location.assign(`/login?next=${encodeURIComponent(next)}`);
}

/** fetch() for our API: on 401 (expired session) it redirects to the login page. */
export async function apiFetch(input: string, init?: RequestInit): Promise<Response> {
  const response = await fetch(input, init);
  if (response.status === 401) {
    redirectToLogin();
    return new Promise<Response>(() => {}); // the page is navigating away
  }
  return response;
}
