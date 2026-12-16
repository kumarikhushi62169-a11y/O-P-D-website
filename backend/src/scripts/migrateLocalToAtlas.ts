import "dotenv/config";
import mongoose from "mongoose";
import { EJSON } from "bson";

const localUri = "mongodb://127.0.0.1:27017";
const localDatabaseName = process.env.LOCAL_DB_NAME?.trim() || "opd_care_db";
const atlasDatabaseName = process.env.ATLAS_DB_NAME?.trim() || "test";
const atlasUri = process.env.ATLAS_MONGODB_URI?.trim();

function equalDocuments(left: unknown, right: unknown): boolean {
  return EJSON.stringify(left, { relaxed: false }) === EJSON.stringify(right, { relaxed: false });
}

async function migrate(): Promise<void> {
  if (!atlasUri) throw new Error("Set ATLAS_MONGODB_URI for this one-time migration. Never put it in frontend variables.");
  if (!/^mongodb(?:\+srv)?:\/\//i.test(atlasUri) || /@(localhost|127\.0\.0\.1)(:|\/|$)/i.test(atlasUri)) {
    throw new Error("ATLAS_MONGODB_URI must point to MongoDB Atlas, not a local MongoDB server.");
  }

  const local = await mongoose.createConnection(localUri, { dbName: localDatabaseName }).asPromise();
  let atlas: mongoose.Connection | undefined;

  try {
    atlas = await mongoose.createConnection(atlasUri, { dbName: atlasDatabaseName, serverSelectionTimeoutMS: 10000 }).asPromise();
    const sourceDb = local.db;
    const targetDb = atlas.db;
    if (!sourceDb || !targetDb) throw new Error("Could not open the source and destination databases.");

    const allSourceCollections = await sourceDb.listCollections({}, { nameOnly: true }).toArray();
    const removedAccountCount = await sourceDb.collection("users").countDocuments({}).catch(() => 0);
    const sourceCollections = allSourceCollections.filter(({ name }) => name !== "users");
    const targetNames = new Set((await targetDb.listCollections({}, { nameOnly: true }).toArray()).map(({ name }) => name));
    const plans: Array<{ name: string; sourceDocuments: Record<string, unknown>[]; existingIds: Set<string>; indexes: Array<Record<string, unknown>> }> = [];

    for (const { name } of sourceCollections) {
      const source = sourceDb.collection(name);
      const sourceDocuments = await source.find({}).toArray() as Record<string, unknown>[];
      if (name === "doctors") for (const document of sourceDocuments) delete document.userId;
      if (name === "appointments") for (const document of sourceDocuments) delete document.patientUserId;
      const targetExists = targetNames.has(name);
      const existingDocuments = targetExists ? await targetDb.collection(name).find({}).toArray() as Record<string, unknown>[] : [];
      if (name === "doctors") for (const document of existingDocuments) delete document.userId;
      if (name === "appointments") for (const document of existingDocuments) delete document.patientUserId;
      const sourceById = new Map(sourceDocuments.map((document) => [EJSON.stringify(document._id, { relaxed: false }), document]));
      for (const existing of existingDocuments) {
        const sourceVersion = sourceById.get(EJSON.stringify(existing._id, { relaxed: false }));
        if (!sourceVersion || !equalDocuments(sourceVersion, existing)) {
          throw new Error(`Atlas collection "${name}" contains a record that differs from the local source. No migration writes were made.`);
        }
      }
      const indexes = (await source.listIndexes().toArray())
        .filter((index) => index.name !== "_id_" && index.name !== "userId_1")
        .map(({ v: _version, ns: _namespace, ...index }) => index) as unknown as Array<Record<string, unknown>>;
      plans.push({
        name,
        sourceDocuments,
        existingIds: new Set(existingDocuments.map((document) => EJSON.stringify(document._id, { relaxed: false }))),
        indexes,
      });
    }

    const unrecognizedTargetCollections = [...targetNames].filter((name) => name !== "users" && !sourceCollections.some((collection) => collection.name === name));
    for (const name of unrecognizedTargetCollections) {
      const count = await targetDb.collection(name).countDocuments({});
      if (count > 0) throw new Error(`Atlas collection "${name}" is not in the local source and contains ${count} document(s). No migration writes were made.`);
    }

    for (const plan of plans) {
      const target = targetDb.collection(plan.name);
      if (!targetNames.has(plan.name)) {
        await targetDb.createCollection(plan.name);
        targetNames.add(plan.name);
      }
      const targetIndexes = new Set((await target.listIndexes().toArray()).map((index) => index.name));
      for (const index of plan.indexes) {
        if (typeof index.name !== "string" || targetIndexes.has(index.name)) continue;
        const { key, name, ...options } = index;
        await target.createIndex(key as never, { ...options, name } as never);
      }
      const missing = plan.sourceDocuments.filter((document) => !plan.existingIds.has(EJSON.stringify(document._id, { relaxed: false })));
      if (missing.length) await target.insertMany(missing as never[], { ordered: true });
    }

    const targetAccountCount = targetNames.has("users")
      ? await targetDb.collection("users").countDocuments({})
      : 0;
    if (targetNames.has("users")) await targetDb.collection("users").drop();
    if (targetNames.has("doctors")) await targetDb.collection("doctors").updateMany({}, { $unset: { userId: "" } });
    if (targetNames.has("appointments")) await targetDb.collection("appointments").updateMany({}, { $unset: { patientUserId: "" } });
    if (targetNames.has("doctors")) {
      const doctorIndexes = await targetDb.collection("doctors").listIndexes().toArray();
      if (doctorIndexes.some((index) => index.name === "userId_1")) await targetDb.collection("doctors").dropIndex("userId_1");
    }

    const verification = [];
    for (const plan of plans) {
      const destinationDocuments = await targetDb.collection(plan.name).find({}).toArray() as Record<string, unknown>[];
      const sourceById = new Map(plan.sourceDocuments.map((document) => [EJSON.stringify(document._id, { relaxed: false }), document]));
      const exact = destinationDocuments.length === plan.sourceDocuments.length
        && destinationDocuments.every((document) => {
          const source = sourceById.get(EJSON.stringify(document._id, { relaxed: false }));
          return source !== undefined && equalDocuments(source, document);
        });
      verification.push({ collection: plan.name, local: plan.sourceDocuments.length, atlas: destinationDocuments.length, identical: exact });
    }

    console.log(JSON.stringify({
      sourceDatabase: localDatabaseName,
      targetDatabase: atlasDatabaseName,
      removedAccountCount,
      removedTargetAccountCount: targetAccountCount,
      collections: verification,
    }, null, 2));
    if (verification.some((result) => !result.identical)) throw new Error("Atlas verification failed: one or more collections differ from the local source.");
  } finally {
    await Promise.all([local.close(), atlas?.close()]);
  }
}

migrate().catch((error: unknown) => {
  console.error("Atlas migration stopped:", error instanceof Error ? error.message : "Unknown migration error.");
  process.exitCode = 1;
});
