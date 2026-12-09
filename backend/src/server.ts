import http from "node:http";
import { Server } from "socket.io";
import { app } from "./app";
import { connectDatabase } from "./config/database";
import { env } from "./config/env";
import { Token } from "./models/Token";

async function start(): Promise<void> {
  await connectDatabase();

  const server = http.createServer(app);
  const io = new Server(server, {
    cors: {
      origin(origin, callback) {
        callback(null, !origin || env.corsOrigins.includes(origin));
      },
      credentials: true,
    },
  });
  app.set("io", io);

  io.on("connection", (socket) => {
    socket.on("token:join", (reference: unknown) => {
      if (typeof reference !== "string" || !/^BK-[A-F0-9]{20}$/i.test(reference)) return;
      void Token.exists({ bookingReference: reference.toUpperCase() })
        .then((exists) => {
          if (exists) return socket.join(`token:${reference.toUpperCase()}`);
          return undefined;
        })
        .catch((error: unknown) => console.error("Could not join token tracking room:", error));
    });
    socket.on("disconnect", () => undefined);
  });

  server.listen(env.port, () => {
    console.log(`OPD Care API listening on http://localhost:${env.port}`);
  });
}

start().catch((error) => {
  console.error("Failed to start OPD Care API:", error);
  process.exit(1);
});
