import { io } from "socket.io-client";

type Ack<T> =
  | { ok: true; data: T }
  | { ok: false; code: string; message: string; retryAfterMs?: number };

type Args = {
  pin: string;
  players: number;
};

function parseArgs(): Args {
  const argv = process.argv.slice(2);
  const result: Args = { pin: "", players: 10 };

  for (let i = 0; i < argv.length; i += 1) {
    if (argv[i] === "--pin") {
      result.pin = argv[i + 1] ?? "";
      i += 1;
    }
    if (argv[i] === "--players") {
      result.players = Number(argv[i + 1] ?? "10");
      i += 1;
    }
  }

  if (!/^\d{6}$/.test(result.pin)) {
    throw new Error("Provide --pin with 6 digits");
  }

  return result;
}

const { pin, players } = parseArgs();
const url = process.env.PUBLIC_URL ?? "http://localhost:3000";

let joined = 0;
let failed = 0;

for (let i = 0; i < players; i += 1) {
  const socket = io(url, { transports: ["websocket"] });
  const name = `bot-${i + 1}`;

  socket.on("connect", () => {
    socket.emit("player:join", { pin, name }, (ack: Ack<{ playerId: string; playerToken: string }>) => {
      if (ack?.ok) {
        joined += 1;
      } else {
        failed += 1;
      }
      socket.disconnect();
      if (joined + failed === players) {
        console.log(`Joined: ${joined}, Failed: ${failed}`);
      }
    });
  });
}
