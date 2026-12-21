import "dotenv/config";
import mongoose from "mongoose";
import { Patient } from "../models/Patient";
import { Appointment } from "../models/Appointment";
import { buildIdentityKey } from "../utils/patientIdentity";

const normalizeName = (value: string) => value.trim().replace(/\s+/g, " ").toLowerCase();

async function ensureIndexes(): Promise<void> {
  // The old unique sparse index on activeBookingKey wrongly blocked legitimate
  // repeat appointments by the same patient/doctor/date. Replace it with a
  // non-unique index (data is not modified).
  try {
    await Appointment.collection.dropIndex("activeBookingKey_1");
    console.log("Dropped unique activeBookingKey_1 index");
  } catch {
    console.log("activeBookingKey_1 not present (or already dropped)");
  }
  await Appointment.collection.createIndex({ activeBookingKey: 1 }, { name: "activeBookingKey_1" });
  await Patient.collection.createIndex({ identityKey: 1 }, { unique: true });
  console.log("Indexes ensured");
}

async function backfillAppointments(): Promise<{ processed: number; createdPatients: number; linked: number }> {
  const missing = await Appointment.find({ patientId: { $in: [null, undefined] } }).lean();
  let createdPatients = 0;
  let linked = 0;

  for (const appt of missing) {
    const identityKey = buildIdentityKey(appt.patientName, appt.patientMobile);
    let patient = await Patient.findOne({ identityKey }).lean();
    if (!patient) {
      try {
        const created = await Patient.create({ name: appt.patientName, mobile: appt.patientMobile, identityKey });
        createdPatients += 1;
        patient = created.toObject() as unknown as typeof patient;
      } catch (error) {
        if ((error as { code?: number }).code === 11000) patient = await Patient.findOne({ identityKey }).lean();
        else throw error;
      }
    }
    if (!patient) throw new Error(`Could not resolve patient for appointment ${String(appt._id)}`);
    await Appointment.updateOne({ _id: appt._id }, {
      $set: {
        patientId: patient._id,
        identityStatus: (patient.needsReview ? "needs_review" : "linked"),
      },
    });
    linked += 1;
  }
  return { processed: missing.length, createdPatients, linked };
}

async function flagAmbiguous(): Promise<number> {
  const patients = await Patient.find({}).lean();
  const byName = new Map<string, typeof patients>();
  for (const patient of patients) {
    const key = normalizeName(patient.name);
    const bucket = byName.get(key) ?? [];
    bucket.push(patient);
    byName.set(key, bucket);
  }
  let flagged = 0;
  const flaggedIds: mongoose.Types.ObjectId[] = [];
  for (const bucket of byName.values()) {
    const mobiles = new Set(bucket.map((p) => p.mobile));
    if (mobiles.size > 1) {
      for (const patient of bucket) {
        flaggedIds.push(patient._id);
        flagged += 1;
        await Patient.updateOne({ _id: patient._id }, {
          $set: {
            needsReview: true,
            reviewReason: "Same name with multiple mobile numbers; verify whether these are one person with multiple phones or different people.",
          },
        });
      }
    }
  }
  if (flaggedIds.length > 0) {
    await Appointment.updateMany({ patientId: { $in: flaggedIds } }, { $set: { identityStatus: "needs_review" } });
  }
  return flagged;
}

async function main(): Promise<void> {
  const uri = process.env.MONGODB_URI;
  if (!uri) throw new Error("MONGODB_URI is not set");
  await mongoose.connect(uri, { dbName: process.env.MONGODB_DB_NAME || "test", serverSelectionTimeoutMS: 10000 });
  console.log("Connected. Backfilling patient identity (additive; backup already taken).");

  await ensureIndexes();
  const before = await Appointment.countDocuments();
  const { processed, createdPatients, linked } = await backfillAppointments();
  const flagged = await flagAmbiguous();
  const after = await Appointment.countDocuments();
  const patients = await Patient.countDocuments();
  const withPatient = await Appointment.countDocuments({ patientId: { $ne: null } });

  console.log(`Appointments before=${before} after=${after} (unchanged expected)`);
  console.log(`Backfilled appointments with patientId: ${linked} (of ${processed} missing)`);
  console.log(`Patients created: ${createdPatients}; total patients: ${patients}`);
  console.log(`Appointments now linked to a patient: ${withPatient}/${after}`);
  console.log(`Ambiguous patients flagged for review: ${flagged}`);
  await mongoose.disconnect();
}

main().catch((error) => {
  console.error("Backfill failed:", error);
  process.exit(1);
});