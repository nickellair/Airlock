/**
 * The server no longer recognises this phone's session.
 *
 * Raised by apiRequest, the one place that knows a request carried a token
 * and was refused for it. Not raised for a 401 on a request without one: a
 * wrong sign-in code is also a 401 `unauthenticated`, and treating that as a
 * lost session would throw the client off the code screen they are typing on.
 *
 * A plain listener list rather than React Query's caches, because not every
 * request goes through a query: the Acme Assistant and phone registration call
 * apiRequest directly, and a session that ends during either is just as gone.
 * SessionEndedWatcher, inside the providers, is the listener.
 */
type Listener = () => void;

const listeners = new Set<Listener>();

export function onSessionEnded(listener: Listener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function announceSessionEnded(): void {
  for (const listener of listeners) listener();
}
