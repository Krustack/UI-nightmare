import { createServer } from "node:http";
import next from "next";
import { Server } from "socket.io";
import { getEnv } from "@/server/env";
import { getDb } from "@/server/db";
import { registerSocketHandlers } from "@/server/socket-handlers";

const env = getEnv();
const dev = process.env.NODE_ENV !== "production";
const app = next({ dev, dir: process.cwd() });
const handle = app.getRequestHandler();

void app.prepare().then(() => {
  // Initialize DB eagerly so schema issues fail fast during startup.
  getDb();

  const server = createServer((req, res) => {
    void handle(req, res);
  });

  const io = new Server(server, {
    cors: {
      origin: true,
      credentials: true,
    },
  });

  registerSocketHandlers(io);

  server.listen(env.PORT, () => {
    console.log(`LAN game listening on :${env.PORT}`);
  });
});
