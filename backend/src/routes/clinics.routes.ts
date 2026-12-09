import { Router } from "express";
import { Clinic } from "../models/Clinic";
import { Doctor } from "../models/Doctor";

export const clinicRoutes = Router();

clinicRoutes.get("/cities", async (_request, response) => {
  const cities = await Clinic.distinct("city", { registrationStatus: "approved" });
  response.json({
    success: true,
    data: cities.filter((city): city is string => typeof city === "string").sort(),
  });
});

clinicRoutes.get("/", async (_request, response) => {
  const clinics = await Clinic.find({ registrationStatus: "approved" }).sort({ city: 1, clinicName: 1 }).lean();
  const counts = await Doctor.aggregate<{ _id: string; doctorCount: number }>([
    { $match: { listingStatus: "published", clinicId: { $ne: null } } },
    { $group: { _id: { $toString: "$clinicId" }, doctorCount: { $sum: 1 } } },
  ]);
  const countsByClinic = new Map(counts.map((item) => [item._id, item.doctorCount]));

  response.json({
    success: true,
    data: clinics.map((clinic) => ({
      id: String(clinic._id),
      name: clinic.clinicName,
      address: clinic.address ?? "",
      city: clinic.city,
      state: clinic.state ?? "",
      pincode: clinic.pincode ?? "",
      contactPhone: clinic.contactPhone ?? "",
      doctorCount: countsByClinic.get(String(clinic._id)) ?? 0,
    })),
  });
});
