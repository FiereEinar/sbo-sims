import mongoose from 'mongoose';

const Schema = mongoose.Schema;

export interface IExclusionRule {
  course?: string;
  year?: number;
}

export interface IAppliesTo {
  courses: string[];
  years: number[];
  exclude: IExclusionRule[];
}

export interface IAttendanceRequirement {
  event: mongoose.Types.ObjectId;
  /** Specific session IDs required for this event (empty = any 1 session counts) */
  sessions: mongoose.Types.ObjectId[];
  allowWorkaround: boolean;
  workaroundOptions: string[];
  appliesTo: IAppliesTo;
}

export interface IPaymentRequirement {
  category: mongoose.Types.ObjectId;
  appliesTo: IAppliesTo;
}

export interface IDocumentRequirement {
  name: string;
  notes?: string;
  appliesTo: IAppliesTo;
}

export interface IEnrollmentRequirement extends mongoose.Document {
  _id: mongoose.Types.ObjectId;
  organization: mongoose.Types.ObjectId;
  semester: string;
  schoolYear: string;
  /** Optional override for which term's student masterlist is evaluated */
  sourceSemester?: string;
  sourceSchoolYear?: string;
  title?: string;
  published: boolean;
  attendanceRequirements: IAttendanceRequirement[];
  paymentRequirements: IPaymentRequirement[];
  documentRequirements: IDocumentRequirement[];
  createdAt: Date;
  updatedAt: Date;
}

const ExclusionRuleSchema = new Schema<IExclusionRule>(
  {
    course: { type: String, trim: true },
    year: { type: Number },
  },
  { _id: false },
);

const AppliesToSchema = new Schema<IAppliesTo>(
  {
    courses: { type: [String], default: [] },
    years: { type: [Number], default: [] },
    exclude: { type: [ExclusionRuleSchema], default: [] },
  },
  { _id: false },
);

const AttendanceRequirementSchema = new Schema<IAttendanceRequirement>(
  {
    event: {
      type: Schema.Types.ObjectId,
      ref: 'Event',
      required: true,
    },
    sessions: {
      type: [{ type: Schema.Types.ObjectId, ref: 'EventSession' }],
      default: [],
    },
    allowWorkaround: { type: Boolean, default: false },
    workaroundOptions: { type: [String], default: [] },
    appliesTo: { type: AppliesToSchema, default: () => ({}) },
  },
  { _id: false },
);

const PaymentRequirementSchema = new Schema<IPaymentRequirement>(
  {
    category: {
      type: Schema.Types.ObjectId,
      ref: 'Category',
      required: true,
    },
    appliesTo: { type: AppliesToSchema, default: () => ({}) },
  },
  { _id: false },
);

const DocumentRequirementSchema = new Schema<IDocumentRequirement>(
  {
    name: { type: String, required: true, trim: true },
    notes: { type: String, trim: true, default: '' },
    appliesTo: { type: AppliesToSchema, default: () => ({}) },
  },
  { _id: false },
);

export const EnrollmentRequirementSchema = new Schema<IEnrollmentRequirement>(
  {
    organization: {
      type: Schema.Types.ObjectId,
      ref: 'Organization',
      required: true,
    },
    semester: { type: String, enum: ['1', '2'], required: true },
    schoolYear: { type: String, required: true },
    sourceSemester: { type: String, enum: ['1', '2'], required: false },
    sourceSchoolYear: { type: String, required: false },
    title: { type: String, trim: true, default: '' },
    published: { type: Boolean, default: false },
    attendanceRequirements: { type: [AttendanceRequirementSchema], default: [] },
    paymentRequirements: { type: [PaymentRequirementSchema], default: [] },
    documentRequirements: { type: [DocumentRequirementSchema], default: [] },
  },
  { timestamps: true },
);

EnrollmentRequirementSchema.index(
  { organization: 1, schoolYear: 1, semester: 1 },
  { unique: true },
);

const EnrollmentRequirementModel = mongoose.model<IEnrollmentRequirement>(
  'EnrollmentRequirement',
  EnrollmentRequirementSchema,
);

export default EnrollmentRequirementModel;
