import mongoose from "mongoose";
import { connectDatabase } from "../config/database";
import { Clinic } from "../models/Clinic";
import { Doctor } from "../models/Doctor";

type ExistingDoctor = {
  id?: string;
  name: string;
  specialty: string;
  clinicName: string;
  timings: string;
  fee: number;
  open: boolean;
  verified: boolean;
  profileImageUrl?: string;
};

const existingDoctors: ExistingDoctor[] = [
  { name: "Sunil Agarwal", specialty: "Pediatrician", clinicName: "Dr. Sunil Agarwal", timings: "11:00 - 16:50", fee: 700, open: false, verified: true, profileImageUrl: "https://api.mkite.co.in/api/admin/public/doctor-image/693bfc9302aabee594e3d9de" },
  { name: "Amit Saxena", specialty: "Pediatrician", clinicName: "Dr. Saxena Multispeciality Clinic", timings: "11:00 - 14:00", fee: 600, open: false, verified: true, profileImageUrl: "https://api.mkite.co.in/api/admin/public/doctor-image/693c066d02aabee594e3db69" },
  { name: "Amit Gupta", specialty: "Pulmonologist", clinicName: "CHEST CLINIC", timings: "12:00 - 18:00", fee: 700, open: false, verified: true, profileImageUrl: "https://api.mkite.co.in/api/admin/public/doctor-image/693c1a5902aabee594e3def2" },
  { name: "Gargi Gupta Krishak", specialty: "Gynecologist", clinicName: "Gargi Nursing Home", timings: "10:15 - 16:15", fee: 500, open: true, verified: true, profileImageUrl: "https://api.mkite.co.in/api/admin/public/doctor-image/693c1ca002aabee594e3dfa0" },
  { name: "Amit Tondon", specialty: "Gynecologist", clinicName: "DR KAMLESH TANDON HOSPITAL & TEST TUBE BABY CENTER", timings: "15:00 - 20:00", fee: 1000, open: false, verified: true, profileImageUrl: "https://api.mkite.co.in/api/admin/public/doctor-image/693c186c02aabee594e3de45" },
  { name: "Sunita Malhotra", specialty: "Gynecologist", clinicName: "Blossome Hospital", timings: "10:30 - 17:00", fee: 500, open: true, verified: true, profileImageUrl: "https://api.mkite.co.in/api/admin/public/doctor-image/694bae565175d3813cc11a47" },
  { name: "Vijay Khurana", specialty: "Physician", clinicName: "Ram-Tej Hospital", timings: "12:00 - 20:00", fee: 600, open: false, verified: true, profileImageUrl: "https://api.mkite.co.in/api/admin/public/doctor-image/698238c8e86a7e9a4db04c08" },
  { name: "A. K. GUPTA", specialty: "General Physician", clinicName: "Dr. R.S.S. Gupta Consultation Chamber", timings: "11:00 - 15:00", fee: 800, open: false, verified: true, profileImageUrl: "https://api.mkite.co.in/api/admin/public/doctor-image/69c8eecf866e6d6b11cda4f6" },
  { name: "Vandana jain", specialty: "Gynecologist", clinicName: "Swastik Hospital", timings: "11:00 - 17:00", fee: 200, open: false, verified: true, profileImageUrl: "https://api.mkite.co.in/api/admin/public/doctor-image/6a09c6c0dcbc3b41edcd7be2" },
  { name: "Arun Jain", specialty: "Pediatrician", clinicName: "Dr. Arun Child Hospital", timings: "11:00 - 14:30", fee: 400, open: false, verified: true, profileImageUrl: "https://api.mkite.co.in/api/admin/public/doctor-image/693c20f402aabee594e3e0d7" },
  { name: "Ashutosh Saxena", specialty: "Physician", clinicName: "A.S. Hospital", timings: "11:30 - 16:30", fee: 600, open: false, verified: true, profileImageUrl: "https://api.mkite.co.in/api/admin/public/doctor-image/693c2b3e02aabee594e3e28c" },
  { name: "Arti G. Sharma", specialty: "Gynecologist", clinicName: "Dr. Arti Manoj Hospital", timings: "11:00 - 15:00", fee: 800, open: false, verified: true, profileImageUrl: "https://api.mkite.co.in/api/admin/public/doctor-image/69afff524f73a533f35098f6" },
  { name: "Shanu Agarwal", specialty: "Gynecologist", clinicName: "B.M. Mother & Child Care Centre", timings: "10:45 - 14:00", fee: 400, open: false, verified: true, profileImageUrl: "https://api.mkite.co.in/api/admin/public/doctor-image/6a1d45a4a98b9abed9cf3f7d" },
  { name: "Kamini Khurana", specialty: "Gynecologist", clinicName: "Ram-Tej Hospital", timings: "11:00 - 19:00", fee: 600, open: false, verified: true, profileImageUrl: "https://api.mkite.co.in/api/admin/public/doctor-image/693d425b02aabee594e3f7d8" },
  { name: "Manvendra Singh Chauhan", specialty: "Pediatrician", clinicName: "Manvendra Singh Chauhan", timings: "11:00 - 14:00", fee: 400, open: false, verified: true, profileImageUrl: "https://api.mkite.co.in/api/admin/public/doctor-image/693d514b02aabee594e3fa59" },
  { name: "A Gupta", specialty: "Neuro Psychiatrist", clinicName: "Dr. R.S.S. Gupta Consultation Chamber", timings: "15:00 - 21:00", fee: 800, open: false, verified: true },
  { id: "65f000000000000000000001", name: "Sachin Goyal", specialty: "Physician", clinicName: "Ramved Hospital", timings: "11:30 - 17:00", fee: 600, open: true, verified: true, profileImageUrl: "https://api.mkite.co.in/api/admin/public/doctor-image/693d62ed02aabee594e3fd07" },
  { id: "65f000000000000000000002", name: "Dr. J. P. RAO", specialty: "Sonologist", clinicName: "Raj Ultrasound & Diagnostic Center", timings: "10:30 - 17:30", fee: 1100, open: true, verified: true, profileImageUrl: "https://api.mkite.co.in/api/admin/public/doctor-image/6a2c42b550d80e1e35c126b9" },
  { id: "65f000000000000000000003", name: "Anil C Sarin", specialty: "Pediatrician", clinicName: "Geetika Child Care", timings: "10:00 - 18:00", fee: 700, open: true, verified: true, profileImageUrl: "https://api.mkite.co.in/api/admin/public/doctor-image/6a200921a98b9abed90b6131" },
  { id: "65f000000000000000000004", name: "Rupali Khurana", specialty: "Infertility Specialist & Gynecologist", clinicName: "Ram-Tej Hospital", timings: "10:00 - 16:00", fee: 600, open: true, verified: true, profileImageUrl: "https://api.mkite.co.in/api/admin/public/doctor-image/6a318cb5561f94725e3db003" },
  { id: "65f000000000000000000005", name: "AJAY SINGH", specialty: "Neurosurgery", clinicName: "Dr. Ajay Singh", timings: "11:30 - 16:00", fee: 600, open: true, verified: true, profileImageUrl: "https://api.mkite.co.in/api/admin/public/doctor-image/6a474759ef718a796fad1002" },
  { id: "65f000000000000000000006", name: "Reetesh Bansal", specialty: "General Physician", clinicName: "Sankalp Hospital", timings: "10:00 - 14:30", fee: 400, open: false, verified: true, profileImageUrl: "https://api.mkite.co.in/api/admin/public/doctor-image/6a589675dc5deff5cb8223b7" },
  { id: "693be80c02aabee594e3d615", name: "Kailash Vishwani", specialty: "Physician", clinicName: "Vishwani Hospital", timings: "11:00 - 16:00", fee: 800, open: true, verified: true, profileImageUrl: "https://api.mkite.co.in/api/admin/public/doctor-image/693d3a6002aabee594e3f670" },
  { id: "6a06ea3e33beb4503d4728e5", name: "Neeraj Pathak", specialty: "Gynecologist", clinicName: "Mishra Hospital", timings: "11:00 - 15:00", fee: 300, open: true, verified: true, profileImageUrl: "https://api.mkite.co.in/api/admin/public/doctor-image/6a06ec5c33beb4503d476f6e" },
  { id: "6a7e99b0bc095c543abf4078", name: "V.K.GUPTA", specialty: "Orthopaedic", clinicName: "V K GUPTA HOSPITAL", timings: "10:00 - 15:30", fee: 500, open: true, verified: true, profileImageUrl: "https://api.mkite.co.in/api/admin/public/doctor-image/6a7e9caabc095c543abfaac7" },
  { id: "693bf02102aabee594e3d7cc", name: "Mudit Khurana", specialty: "Nephrologist", clinicName: "Ram-Tej Hospital", timings: "14:00 - 20:00", fee: 600, open: true, verified: true, profileImageUrl: "https://api.mkite.co.in/api/admin/public/doctor-image/6a9d23faea8d2c99f580f3c8" },
  { id: "6aca2a1328a8fe893f0cf19d", name: "Anjali Vohra", specialty: "Gynecologist", clinicName: "Vohra Hospital", timings: "12:00 - 14:00", fee: 400, open: true, verified: true, profileImageUrl: "https://api.mkite.co.in/api/admin/public/doctor-image/6aca2eb228a8fe893f0d6816" },
  { id: "6ace2577d7b87fb0635a3404", name: "Dr. Sanjay Dhawan", specialty: "Orthopaedic", clinicName: "Dhawan Orthocare", timings: "12:30 - 17:00", fee: 800, open: false, verified: true, profileImageUrl: "https://api.mkite.co.in/api/admin/public/doctor-image/6ace26fdd7b87fb0635a858c" },
  { id: "6ae4b9bd5009a47ebf492be0", name: "Prakhar Mohniya", specialty: "Pediatrician", clinicName: "Mohniya Maternity Hospital", timings: "10:00 - 15:00", fee: 350, open: true, verified: true, profileImageUrl: "https://api.mkite.co.in/api/admin/public/doctor-image/6ae4bbfd5009a47ebf495688" },
  { id: "6b06966fdbc57bc4931ec991", name: "Arun Gupta", specialty: "Orthopaedic", clinicName: "OJAS HOSPITAL", timings: "11:00 - 14:30", fee: 700, open: false, verified: true, profileImageUrl: "https://api.mkite.co.in/api/admin/public/doctor-image/6b069d0cdbc57bc493202c79" },
  { id: "6b081292dbc57bc4933c5c0d", name: "G. K. KUSHWAH", specialty: "Pediatrician", clinicName: "Kushwah Child Care Clinic", timings: "11:00 - 15:00", fee: 200, open: false, verified: true, profileImageUrl: "https://api.mkite.co.in/api/admin/public/doctor-image/6b081464dbc57bc4933c8174" },
];

async function seedExistingDoctors(): Promise<void> {
  await connectDatabase();
  const clinicIds = new Map<string, mongoose.Types.ObjectId>();
  const additionsOnly = process.argv.includes("--additions-only");

  for (const doctor of existingDoctors) {
    if (additionsOnly && !doctor.id) continue;
    const normalizedName = doctor.clinicName.trim().toLowerCase();
    let clinicId: mongoose.Types.ObjectId | undefined = clinicIds.get(normalizedName);
    if (!clinicId) {
      const clinic = await Clinic.findOne({ normalizedName, city: "Agra" }).select("_id").lean();
      if (clinic) {
        clinicId = clinic._id;
      } else {
        const existingDoctor = await Doctor.findOne({
          name: doctor.name,
          userId: { $exists: false },
        }).select("clinicId").lean();
        if (existingDoctor?.clinicId) {
          const updateResult = await Clinic.updateOne(
            { _id: existingDoctor.clinicId },
            { $set: { clinicName: doctor.clinicName, normalizedName, city: "Agra", registrationStatus: "approved" } },
          );
          if (updateResult.matchedCount > 0) clinicId = existingDoctor.clinicId;
        }
        if (!clinicId) {
          const createdClinic = await Clinic.findOneAndUpdate(
            { normalizedName, city: "Agra" },
            {
              $setOnInsert: {
                clinicName: doctor.clinicName,
                normalizedName,
                city: "Agra",
                registrationStatus: "approved",
              },
            },
            { upsert: true, returnDocument: "after", setDefaultsOnInsert: true },
          );
          if (!createdClinic) throw new Error(`Could not create clinic record for ${doctor.clinicName}.`);
          clinicId = createdClinic._id;
        }
      }
      if (!clinicId) throw new Error(`Clinic record is missing for ${doctor.clinicName}.`);
      clinicIds.set(normalizedName, clinicId);
    }
    if (!clinicId) throw new Error(`Clinic record is missing for ${doctor.clinicName}.`);

    const doctorFields = {
          name: doctor.name,
          specialty: doctor.specialty,
          clinicId,
          timings: doctor.timings,
          consultationFee: doctor.fee,
          isOpen: doctor.open,
          verified: doctor.verified,
          listingStatus: "published",
          ...(doctor.profileImageUrl ? { profileImageUrl: doctor.profileImageUrl } : {}),
    };
    const update = {
      $set: doctorFields,
      ...(!doctor.profileImageUrl ? { $unset: { profileImageUrl: 1 } } : {}),
      ...(doctor.id ? { $setOnInsert: { _id: new mongoose.Types.ObjectId(doctor.id) } } : {}),
    };
    await Doctor.updateOne(
      { name: doctor.name, userId: { $exists: false } },
      update,
      { upsert: true },
    );
  }

  const seededDoctorCount = additionsOnly ? existingDoctors.filter((doctor) => doctor.id).length : existingDoctors.length;
  console.log(`Catalog ready: ${seededDoctorCount} doctors and ${clinicIds.size} clinics.`);
  await mongoose.disconnect();
}

seedExistingDoctors().catch(async (error: unknown) => {
  console.error("Could not seed the existing doctor catalog:", error);
  await mongoose.disconnect();
  process.exitCode = 1;
});
