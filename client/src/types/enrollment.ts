export interface EnrollmentTermRef {
  semester: string;
  schoolYear: string;
}

export interface EnrollmentExclusionRule {
  course?: string;
  year?: number;
}

export interface EnrollmentAppliesTo {
  courses: string[];
  years: number[];
  exclude: EnrollmentExclusionRule[];
}

export interface EnrollmentEventSessionOption {
  _id: string;
  name: string;
  status: string;
}

export interface EnrollmentEventOption {
  _id: string;
  title: string;
  venue: string;
  semester: string;
  schoolYear: string;
  sessions: EnrollmentEventSessionOption[];
}

export interface EnrollmentCategoryOption {
  _id: string;
  name: string;
  fee: number;
  semester: string;
  schoolYear: string;
}

export interface EnrollmentOptionsResponse {
  events: EnrollmentEventOption[];
  categories: EnrollmentCategoryOption[];
  courses: string[];
  years: number[];
  studentTerms: { semester: string; schoolYear: string; count: number }[];
  defaultSourceTerm: EnrollmentTermRef;
  activeTerm: EnrollmentTermRef;
}

export interface AttendanceRequirementInput {
  event: string;
  sessions: string[];
  allowWorkaround: boolean;
  workaroundOptions: string[];
  appliesTo: EnrollmentAppliesTo;
}

export interface PaymentRequirementInput {
  category: string;
  appliesTo: EnrollmentAppliesTo;
}

export interface DocumentRequirementInput {
  name: string;
  notes?: string;
  appliesTo: EnrollmentAppliesTo;
}

export interface EnrollmentRequirementPayload {
  title: string;
  published: boolean;
  sourceSemester?: string;
  sourceSchoolYear?: string;
  attendanceRequirements: AttendanceRequirementInput[];
  paymentRequirements: PaymentRequirementInput[];
  documentRequirements: DocumentRequirementInput[];
}

export interface EnrollmentRequirementDoc {
  _id: string;
  semester: string;
  schoolYear: string;
  sourceSemester?: string;
  sourceSchoolYear?: string;
  title: string;
  published: boolean;
  attendanceRequirements: {
    event: { _id: string; title: string; semester: string; schoolYear: string; venue?: string } | string;
    sessions: ({ _id: string; name: string; status?: string } | string)[];
    allowWorkaround: boolean;
    workaroundOptions: string[];
    appliesTo: EnrollmentAppliesTo;
  }[];
  paymentRequirements: {
    category: { _id: string; name: string; fee: number; semester: string; schoolYear: string } | string;
    appliesTo: EnrollmentAppliesTo;
  }[];
  documentRequirements: DocumentRequirementInput[];
}

export interface EvaluatedAttendanceItem {
  eventId: string;
  eventTitle: string;
  semester: string;
  schoolYear: string;
  requiredSessions: { _id: string; name: string }[];
  attendedSessionIds: string[];
  missingSessions: { _id: string; name: string }[];
  allowWorkaround: boolean;
  workaroundOptions: string[];
  waiver: {
    _id: string;
    workaroundType: string;
    notes?: string;
    recordedAt: string;
  } | null;
  status: 'met' | 'waived' | 'missing';
}

export interface EvaluatedPaymentItem {
  categoryId: string;
  categoryName: string;
  semester: string;
  schoolYear: string;
  requiredFee: number;
  amountPaid: number;
  remainingBalance: number;
  status: 'paid' | 'unpaid';
}

export interface EvaluatedDocumentItem {
  name: string;
  notes?: string;
}

export interface EvaluatedStudentEligibility {
  student: {
    _id: string;
    studentID: string;
    firstname: string;
    lastname: string;
    middlename?: string;
    course: string;
    year: number;
    section?: string;
  };
  eligible: boolean;
  missingCount: number;
  attendance: EvaluatedAttendanceItem[];
  payments: EvaluatedPaymentItem[];
  documents: EvaluatedDocumentItem[];
}

export interface EnrollmentEligibilityResponse {
  configured: boolean;
  requirementId?: string;
  published?: boolean;
  title?: string;
  activeTerm: EnrollmentTermRef;
  sourceTerm: EnrollmentTermRef;
  summary: { total: number; eligible: number; ineligible: number };
  items: EvaluatedStudentEligibility[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

export interface StudentPortalOrgEnrollment {
  organization: { _id: string; name: string; slug: string };
  configured: boolean;
  requirementTerm: EnrollmentTermRef | null;
  sourceTerm?: EnrollmentTermRef;
  title: string;
  eligibility: EvaluatedStudentEligibility | null;
}

export interface StudentPortalEnrollmentResponse {
  activeTerm: EnrollmentTermRef;
  organizations: StudentPortalOrgEnrollment[];
}
