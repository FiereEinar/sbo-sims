import mongoose from 'mongoose';
import AttendanceRecordModel from '../models/attendance-record.model';
import CategoryModel from '../models/category.model';
import EnrollmentWaiverModel from '../models/enrollment-waiver.model';
import EventSessionModel from '../models/event-session.model';
import EventModel from '../models/event.model';
import StudentModel from '../models/student.model';
import TransactionModel from '../models/transaction.model';
import {
  IAppliesTo,
  IEnrollmentRequirement,
} from '../models/enrollment-requirement.model';

export interface TermRef {
  semester: string;
  schoolYear: string;
}

/**
 * Computes the preceding academic term.
 * Handles both single-year format ("2026" -> SY 2026-2027) and range format ("2026-2027").
 */
export function getPreviousTerm(semester: string, schoolYear: string): TermRef {
  if (semester === '2') {
    return { semester: '1', schoolYear };
  }
  const rangeMatch = /^(\d{4})-(\d{4})$/.exec(schoolYear.trim());
  if (rangeMatch) {
    const start = Number(rangeMatch[1]) - 1;
    const end = Number(rangeMatch[2]) - 1;
    return { semester: '2', schoolYear: `${start}-${end}` };
  }
  const yearNum = Number(schoolYear.trim());
  if (!Number.isNaN(yearNum)) {
    return { semester: '2', schoolYear: String(yearNum - 1) };
  }
  return { semester: '2', schoolYear };
}

function compareTermsDesc(a: TermRef, b: TermRef): number {
  const yearA = parseInt(a.schoolYear, 10) || 0;
  const yearB = parseInt(b.schoolYear, 10) || 0;
  if (yearA !== yearB) return yearB - yearA;
  return Number(b.semester) - Number(a.semester);
}

/**
 * Determines which term's student masterlist should be checked for eligibility.
 * Priority:
 * 1. Explicit override saved on the requirement (if set)
 * 2. Exact previous term (if it has students)
 * 3. Most recent term in the org that has students prior to target term
 * 4. Target term itself (if it has students)
 * 5. Calculated previous term (fallback even if empty)
 */
export async function resolveSourceTerm(
  organizationId: mongoose.Types.ObjectId | string,
  targetSemester: string,
  targetSchoolYear: string,
  explicitSource?: Partial<TermRef>,
): Promise<TermRef> {
  const orgId = new mongoose.Types.ObjectId(organizationId);
  if (explicitSource?.semester && explicitSource?.schoolYear) {
    return {
      semester: explicitSource.semester,
      schoolYear: explicitSource.schoolYear,
    };
  }

  const prev = getPreviousTerm(targetSemester, targetSchoolYear);
  const prevCount = await StudentModel.countDocuments({
    organization: orgId,
    semester: prev.semester,
    schoolYear: prev.schoolYear,
  });
  if (prevCount > 0) return prev;

  const availableTerms: TermRef[] = await StudentModel.aggregate([
    { $match: { organization: orgId } },
    {
      $group: {
        _id: { semester: '$semester', schoolYear: '$schoolYear' },
      },
    },
    {
      $project: {
        _id: 0,
        semester: '$_id.semester',
        schoolYear: '$_id.schoolYear',
      },
    },
  ]);

  if (availableTerms.length === 0) return prev;

  const targetVal =
    (parseInt(targetSchoolYear, 10) || 0) * 10 + Number(targetSemester);
  const priorTerms = availableTerms
    .filter(
      (t) =>
        (parseInt(t.schoolYear, 10) || 0) * 10 + Number(t.semester) < targetVal,
    )
    .sort(compareTermsDesc);

  if (priorTerms.length > 0) return priorTerms[0];

  const sortedAll = availableTerms.sort(compareTermsDesc);
  return sortedAll[0];
}

export function studentMatchesAppliesTo(
  student: { course: string; year: number },
  appliesTo?: IAppliesTo,
): boolean {
  if (!appliesTo) return true;
  const studentCourse = (student.course || '').trim().toLowerCase();
  const studentYear = Number(student.year);

  const courses = (appliesTo.courses || [])
    .map((c) => c.trim().toLowerCase())
    .filter(Boolean);
  if (courses.length > 0 && !courses.includes(studentCourse)) {
    return false;
  }

  const years = (appliesTo.years || []).map(Number).filter((y) => !Number.isNaN(y));
  if (years.length > 0 && !years.includes(studentYear)) {
    return false;
  }

  const excludes = appliesTo.exclude || [];
  for (const rule of excludes) {
    const ruleCourse = rule.course ? rule.course.trim().toLowerCase() : '';
    const hasYear = rule.year !== undefined && rule.year !== null;
    const ruleYear = hasYear ? Number(rule.year) : undefined;

    if (ruleCourse && hasYear) {
      if (studentCourse === ruleCourse && studentYear === ruleYear) return false;
    } else if (ruleCourse) {
      if (studentCourse === ruleCourse) return false;
    } else if (hasYear) {
      if (studentYear === ruleYear) return false;
    }
  }

  return true;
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
    recordedAt: Date;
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

export interface EvaluationStudentInput {
  _id: mongoose.Types.ObjectId;
  studentID: string;
  firstname: string;
  lastname: string;
  middlename?: string;
  course: string;
  year: number;
  section?: string;
}

/**
 * Evaluates enrollment eligibility for a list of students in a single org
 * using batched queries (no N+1 per student).
 */
export async function evaluateEligibilityForStudents(
  organizationId: mongoose.Types.ObjectId | string,
  requirement: IEnrollmentRequirement,
  students: EvaluationStudentInput[],
): Promise<EvaluatedStudentEligibility[]> {
  if (students.length === 0) return [];

  const orgId = new mongoose.Types.ObjectId(organizationId);
  const studentIDs = students.map((s) => s.studentID);

  const eventIds = requirement.attendanceRequirements.map(
    (r) => new mongoose.Types.ObjectId(String(r.event)),
  );
  const categoryIds = requirement.paymentRequirements.map(
    (r) => new mongoose.Types.ObjectId(String(r.category)),
  );

  // Batch fetch reference metadata + records
  const [events, sessions, categories, allOrgStudentsForIds, waivers] =
    await Promise.all([
      eventIds.length
        ? EventModel.find({ _id: { $in: eventIds }, organization: orgId }).lean()
        : [],
      eventIds.length
        ? EventSessionModel.find({
            event: { $in: eventIds },
            organization: orgId,
          }).lean()
        : [],
      categoryIds.length
        ? CategoryModel.find({
            _id: { $in: categoryIds },
            organization: orgId,
          }).lean()
        : [],
      // Cross-term mapping: find all Student _ids belonging to these studentIDs in this org
      StudentModel.find({
        organization: orgId,
        studentID: { $in: studentIDs },
      })
        .select('_id studentID')
        .lean(),
      eventIds.length
        ? EnrollmentWaiverModel.find({
            organization: orgId,
            enrollmentRequirement: requirement._id,
            studentID: { $in: studentIDs },
            event: { $in: eventIds },
          }).lean()
        : [],
    ]);

  const studentDocIdToSchoolId = new Map<string, string>();
  const allStudentDocIds: mongoose.Types.ObjectId[] = [];
  for (const s of allOrgStudentsForIds) {
    studentDocIdToSchoolId.set(String(s._id), s.studentID);
    allStudentDocIds.push(s._id as mongoose.Types.ObjectId);
  }

  // Batch fetch attendance records and payment totals
  const [attendanceRecords, paymentTotals] = await Promise.all([
    eventIds.length
      ? AttendanceRecordModel.find({
          organization: orgId,
          event: { $in: eventIds },
          $or: [
            { studentIdInput: { $in: studentIDs } },
            ...(allStudentDocIds.length
              ? [{ student: { $in: allStudentDocIds } }]
              : []),
          ],
        })
          .select('event session student studentIdInput')
          .lean()
      : [],
    categoryIds.length && allStudentDocIds.length
      ? TransactionModel.aggregate([
          {
            $match: {
              organization: orgId,
              category: { $in: categoryIds },
              owner: { $in: allStudentDocIds },
            },
          },
          {
            $group: {
              _id: { owner: '$owner', category: '$category' },
              total: { $sum: '$amount' },
            },
          },
        ])
      : [],
  ]);

  const eventMap = new Map(events.map((e) => [String(e._id), e]));
  const sessionMap = new Map(sessions.map((s) => [String(s._id), s]));
  const sessionsByEvent = new Map<string, typeof sessions>();
  for (const s of sessions) {
    const key = String(s.event);
    const list = sessionsByEvent.get(key) || [];
    list.push(s);
    sessionsByEvent.set(key, list);
  }
  const categoryMap = new Map(categories.map((c) => [String(c._id), c]));

  // Map: `${studentID}:${eventId}` -> Set of attended sessionIds
  const attendanceMap = new Map<string, Set<string>>();
  for (const rec of attendanceRecords) {
    const schoolId =
      (rec.student && studentDocIdToSchoolId.get(String(rec.student))) ||
      rec.studentIdInput;
    if (!schoolId) continue;
    const key = `${schoolId}:${String(rec.event)}`;
    const set = attendanceMap.get(key) || new Set<string>();
    set.add(String(rec.session));
    attendanceMap.set(key, set);
  }

  // Map: `${studentID}:${categoryId}` -> total paid across all terms
  const paymentMap = new Map<string, number>();
  for (const row of paymentTotals) {
    const schoolId = studentDocIdToSchoolId.get(String(row._id.owner));
    if (!schoolId) continue;
    const key = `${schoolId}:${String(row._id.category)}`;
    paymentMap.set(key, (paymentMap.get(key) || 0) + (row.total || 0));
  }

  // Map: `${studentID}:${eventId}` -> waiver doc
  const waiverMap = new Map<string, (typeof waivers)[number]>();
  for (const w of waivers) {
    waiverMap.set(`${w.studentID}:${String(w.event)}`, w);
  }

  return students.map((student) => {
    const attendance: EvaluatedAttendanceItem[] = [];
    const payments: EvaluatedPaymentItem[] = [];
    const documents: EvaluatedDocumentItem[] = [];
    let missingCount = 0;

    for (const req of requirement.attendanceRequirements) {
      if (!studentMatchesAppliesTo(student, req.appliesTo)) continue;
      const eventId = String(req.event);
      const eventDoc = eventMap.get(eventId);
      if (!eventDoc) continue;

      const selectedSessionIds = (req.sessions || []).map((id) => String(id));
      const allEventSessions = sessionsByEvent.get(eventId) || [];
      const attendedSet =
        attendanceMap.get(`${student.studentID}:${eventId}`) || new Set();

      const waiverDoc =
        waiverMap.get(`${student.studentID}:${eventId}`) || null;

      let requiredSessions: { _id: string; name: string }[] = [];
      let missingSessions: { _id: string; name: string }[] = [];
      let status: 'met' | 'waived' | 'missing' = 'missing';

      if (selectedSessionIds.length > 0) {
        requiredSessions = selectedSessionIds
          .map((sid) => {
            const s = sessionMap.get(sid);
            return s ? { _id: sid, name: s.name } : null;
          })
          .filter((x): x is { _id: string; name: string } => Boolean(x));

        missingSessions = requiredSessions.filter(
          (s) => !attendedSet.has(s._id),
        );
        if (missingSessions.length === 0) {
          status = 'met';
        }
      } else {
        // No specific sessions selected -> attending any session of the event counts
        requiredSessions = allEventSessions.map((s) => ({
          _id: String(s._id),
          name: s.name,
        }));
        if (attendedSet.size > 0) {
          status = 'met';
          missingSessions = [];
        } else {
          missingSessions = requiredSessions;
        }
      }

      if (status !== 'met' && waiverDoc && req.allowWorkaround) {
        status = 'waived';
      }

      if (status === 'missing') missingCount += 1;

      attendance.push({
        eventId,
        eventTitle: eventDoc.title,
        semester: eventDoc.semester,
        schoolYear: eventDoc.schoolYear,
        requiredSessions,
        attendedSessionIds: Array.from(attendedSet),
        missingSessions,
        allowWorkaround: req.allowWorkaround,
        workaroundOptions: req.workaroundOptions || [],
        waiver: waiverDoc
          ? {
              _id: String(waiverDoc._id),
              workaroundType: waiverDoc.workaroundType,
              notes: waiverDoc.notes,
              recordedAt: waiverDoc.recordedAt,
            }
          : null,
        status,
      });
    }

    for (const req of requirement.paymentRequirements) {
      if (!studentMatchesAppliesTo(student, req.appliesTo)) continue;
      const categoryId = String(req.category);
      const cat = categoryMap.get(categoryId);
      if (!cat) continue;

      const requiredFee = Number(cat.fee || 0);
      const amountPaid = paymentMap.get(`${student.studentID}:${categoryId}`) || 0;
      const remainingBalance = Math.max(0, requiredFee - amountPaid);
      const status = amountPaid >= requiredFee ? 'paid' : 'unpaid';

      if (status === 'unpaid') missingCount += 1;

      payments.push({
        categoryId,
        categoryName: cat.name,
        semester: cat.semester,
        schoolYear: cat.schoolYear,
        requiredFee,
        amountPaid,
        remainingBalance,
        status,
      });
    }

    for (const doc of requirement.documentRequirements) {
      if (!studentMatchesAppliesTo(student, doc.appliesTo)) continue;
      documents.push({ name: doc.name, notes: doc.notes });
    }

    return {
      student: {
        _id: String(student._id),
        studentID: student.studentID,
        firstname: student.firstname,
        lastname: student.lastname,
        middlename: student.middlename,
        course: student.course,
        year: student.year,
        section: student.section,
      },
      eligible: missingCount === 0,
      missingCount,
      attendance,
      payments,
      documents,
    };
  });
}
