// The live-data socket. The server accepts it only with the token the REST API uses.
//
// Join rooms in a 'connect' handler, not right after connecting: the server
// forgets them whenever the connection drops.

import { io, type ManagerOptions, type SocketOptions } from 'socket.io-client';
import { API_BASE_URL } from '@/config';

/**
 * The server refuses a missing or expired token, and closes the socket when the
 * token runs out. `signOut` then runs, so that a screen never stays up looking
 * live while nothing is arriving.
 */
export function connectSocket(
  token: string | null,
  signOut: () => void,
  options?: Partial<ManagerOptions & SocketOptions>,
) {
  const socket = io(API_BASE_URL, { ...options, auth: { token } });

  socket.on('connect_error', (error) => {
    if (error.message !== 'Unauthorized') return; // network trouble: socket.io retries by itself
    // If another tab has signed in since, pick up that session instead of clearing it.
    const stored = localStorage.getItem('token');
    if (stored && stored !== token) window.location.reload();
    else signOut();
  });

  // socket.io does not retry after the server closes a connection. Trying again
  // reconnects, or is refused above if the token has expired.
  socket.on('disconnect', (reason) => {
    if (reason === 'io server disconnect') socket.connect();
  });

  return socket;
}
