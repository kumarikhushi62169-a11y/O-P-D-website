import { model, models, Schema, Types } from "mongoose";

export interface TokenSequenceRecord {
  doctorId: Types.ObjectId;
  appointmentDate: string;
  nextValue: number;
}

const tokenSequenceSchema = new Schema<TokenSequenceRecord>({
  doctorId: { type: Schema.Types.ObjectId, ref: "Doctor", required: true },
  appointmentDate: { type: String, required: true, match: /^\d{4}-\d{2}-\d{2}$/ },
  nextValue: { type: Number, required: true, default: 0 },
});

tokenSequenceSchema.index({ doctorId: 1, appointmentDate: 1 }, { unique: true });

export const TokenSequence = models.TokenSequence ?? model<TokenSequenceRecord>("TokenSequence", tokenSequenceSchema);
