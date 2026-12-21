import mongoose from 'mongoose';

const Schema = mongoose.Schema;

export interface IEnrollmentWaiver extends mongoose.Document {
  _id: mongoose.Types.ObjectId;
  organization: mongoose.Types.ObjectId;
  enrollmentRequirement: mongoose.Types.ObjectId;
  studentID: string;
  event: mongoose.Types.ObjectId;
  workaroundType: string;
  notes?: string;
  recordedBy?: mongoose.Types.ObjectId;
  recordedAt: Date;
  createdAt: Date;
  updatedAt: Date;
}

export const EnrollmentWaiverSchema = new Schema<IEnrollmentWaiver>(
  {
    organization: {
      type: Schema.Types.ObjectId,
      ref: 'Organization',
      required: true,
    },
    enrollmentRequirement: {
      type: Schema.Types.ObjectId,
      ref: 'EnrollmentRequirement',
      required: true,
    },
    studentID: { type: String, required: true, trim: true },
    event: {
      type: Schema.Types.ObjectId,
      ref: 'Event',
      required: true,
    },
    workaroundType: { type: String, required: true, trim: true },
    notes: { type: String, trim: true, default: '' },
    recordedBy: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: false,
    },
    recordedAt: { type: Date, default: Date.now },
  },
  { timestamps: true },
);

EnrollmentWaiverSchema.index(
  { enrollmentRequirement: 1, studentID: 1, event: 1 },
  { unique: true },
);

EnrollmentWaiverSchema.index({ organization: 1, enrollmentRequirement: 1 });

const EnrollmentWaiverModel = mongoose.model<IEnrollmentWaiver>(
  'EnrollmentWaiver',
  EnrollmentWaiverSchema,
);

export default EnrollmentWaiverModel;
