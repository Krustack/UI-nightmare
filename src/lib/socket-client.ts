"use client";

import { io, Socket } from "socket.io-client";

let socket: Socket | null = null;

export function getSocket(): Socket {
  if (socket) {
    return socket;
  }

  socket = io({
    autoConnect: false,
    reconnection: true,
    withCredentials: true,
  });

  return socket;
}
