import http from "node:http";
import { Server } from "socket.io";
import { app } from "./app";
import { connectDatabase } from "./config/database";
import { env } from "./config/env";
import { Doctor } from "./models/Doctor";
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
    socket.on("doctor:join", (payload: unknown) => {
      if (typeof payload !== "object" || payload === null || !("doctorId" in payload) || !("clinicId" in payload)) return;
      const { doctorId, clinicId } = payload;
      if (typeof doctorId !== "string" || !/^[a-f\d]{24}$/i.test(doctorId)
        || typeof clinicId !== "string" || !/^[a-f\d]{24}$/i.test(clinicId)) return;
      void Doctor.exists({ _id: doctorId, clinicId, listingStatus: "published" })
        .then((exists) => {
          if (exists) return socket.join(`doctor:${doctorId}:clinic:${clinicId}`);
          return undefined;
        })
        .catch((error: unknown) => console.error("Could not join doctor queue room:", error));
    });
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

  server.listen(env.port, "0.0.0.0", () => {
    console.log(`OPD Care API listening on port ${env.port}`);
  });
}

start().catch((error) => {
  console.error("Failed to start OPD Care API:", error);
  process.exit(1);
});
