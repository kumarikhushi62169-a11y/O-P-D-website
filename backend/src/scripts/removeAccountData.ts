import "dotenv/config";
import mongoose from "mongoose";
import { env } from "../config/env";

async function removeAccountData(): Promise<void> {
  await mongoose.connect(env.mongoUri, { dbName: env.mongoDbName, serverSelectionTimeoutMS: 10000 });
  const db = mongoose.connection.db;
  if (!db) throw new Error("Could not open the configured MongoDB database.");

  const collectionNames = new Set((await db.listCollections({}, { nameOnly: true }).toArray()).map(({ name }) => name));
  const usersRemoved = collectionNames.has("users") ? await db.collection("users").countDocuments({}) : 0;
  if (collectionNames.has("users")) await db.collection("users").drop();

  const doctorLinksRemoved = collectionNames.has("doctors")
    ? (await db.collection("doctors").updateMany({}, { $unset: { userId: "" } })).modifiedCount
    : 0;
  if (collectionNames.has("doctors")) {
    const indexes = await db.collection("doctors").listIndexes().toArray();
    if (indexes.some((index) => index.name === "userId_1")) await db.collection("doctors").dropIndex("userId_1");
  }

  const appointmentLinksRemoved = collectionNames.has("appointments")
    ? (await db.collection("appointments").updateMany({}, { $unset: { patientUserId: "" } })).modifiedCount
    : 0;

  console.log(JSON.stringify({
    database: mongoose.connection.name,
    usersRemoved,
    doctorLinksRemoved,
    appointmentLinksRemoved,
    usersCollectionExists: (await db.listCollections({ name: "users" }, { nameOnly: true }).toArray()).length > 0,
  }));
}

removeAccountData()
  .catch((error: unknown) => {
    console.error("Could not remove account data:", error instanceof Error ? error.message : "Unknown error.");
    process.exitCode = 1;
  })
  .finally(async () => {
    await mongoose.disconnect();
  });
