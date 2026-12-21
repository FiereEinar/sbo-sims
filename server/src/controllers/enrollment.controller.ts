import asyncHandler from 'express-async-handler';
import mongoose from 'mongoose';
import appAssert from '../errors/appAssert';
import { BAD_REQUEST, NOT_FOUND, OK } from '../constants/http';
import CustomResponse from '../types/response';
import EnrollmentRequirementModel from '../models/enrollment-requirement.model';
import EnrollmentWaiverModel from '../models/enrollment-waiver.model';
import EventModel from '../models/event.model';
import EventSessionModel from '../models/event-session.model';
import CategoryModel from '../models/category.model';
import StudentModel from '../models/student.model';
import OrganizationModel from '../models/organization.model';
import {
  evaluateEligibilityForStudents,
  getPreviousTerm,
  resolveSourceTerm,
} from '../services/enrollment.service';

function getActiveTerm(req: any) {
  const semester = (req.tenantContext?.semester ||
    req.currentUser?.activeSemDB ||
    '1') as string;
  const schoolYear = (req.tenantContext?.schoolYear ||
    req.currentUser?.activeSchoolYearDB ||
    new Date().getFullYear().toString()) as string;
  return { semester, schoolYear };
}

/**
 * GET /enrollment/options
 * Returns cross-term events (with sessions), categories, distinct courses/years,
 * and available student terms for configuring enrollment requirements.
 */
export const get_enrollment_options = asyncHandler(async (req, res) => {
  const orgId = req.tenantContext!.organizationId;
  const { semester, schoolYear } = getActiveTerm(req);

  const [events, sessions, categories, courses, years, termAgg, prevTerm] =
    await Promise.all([
      EventModel.find({ organization: orgId, archived: { $ne: true } })
        .sort({ schoolYear: -1, semester: -1, start: -1 })
        .lean(),
      EventSessionModel.find({ organization: orgId })
        .sort({ createdAt: 1 })
        .lean(),
      CategoryModel.find({ organization: orgId })
        .sort({ schoolYear: -1, semester: -1, name: 1 })
        .lean(),
      StudentModel.distinct('course', { organization: orgId }),
      StudentModel.distinct('year', { organization: orgId }),
      StudentModel.aggregate([
        { $match: { organization: new mongoose.Types.ObjectId(orgId) } },
        {
          $group: {
            _id: { semester: '$semester', schoolYear: '$schoolYear' },
            count: { $sum: 1 },
          },
        },
        {
          $project: {
            _id: 0,
            semester: '$_id.semester',
            schoolYear: '$_id.schoolYear',
            count: 1,
          },
        },
        { $sort: { schoolYear: -1, semester: -1 } },
      ]),
      Promise.resolve(getPreviousTerm(semester, schoolYear)),
    ]);

  const sessionsByEvent = new Map<string, any[]>();
  for (const s of sessions) {
    const key = String(s.event);
    const list = sessionsByEvent.get(key) || [];
    list.push({ _id: String(s._id), name: s.name, status: s.status });
    sessionsByEvent.set(key, list);
  }

  const eventsWithSessions = events.map((e) => ({
    _id: String(e._id),
    title: e.title,
    venue: e.venue,
    semester: e.semester,
    schoolYear: e.schoolYear,
    sessions: sessionsByEvent.get(String(e._id)) || [],
  }));

  res.status(OK).json(
    new CustomResponse(
      true,
      {
        events: eventsWithSessions,
        categories: categories.map((c) => ({
          _id: String(c._id),
          name: c.name,
          fee: c.fee,
          semester: c.semester,
          schoolYear: c.schoolYear,
        })),
        courses: courses.filter(Boolean).sort(),
        years: years
          .map(Number)
          .filter((y) => !Number.isNaN(y))
          .sort((a, b) => a - b),
        studentTerms: termAgg,
        defaultSourceTerm: prevTerm,
        activeTerm: { semester, schoolYear },
      },
      'Enrollment options loaded',
    ),
  );
});

/**
 * GET /enrollment/requirement
 * Returns the enrollment requirement for the active term (or null if not yet configured).
 */
export const get_enrollment_requirement = asyncHandler(async (req, res) => {
  const orgId = req.tenantContext!.organizationId;
  const { semester, schoolYear } = getActiveTerm(req);

  const requirement = await EnrollmentRequirementModel.findOne({
    organization: orgId,
    semester,
    schoolYear,
  })
    .populate('attendanceRequirements.event', 'title semester schoolYear venue')
    .populate('attendanceRequirements.sessions', 'name status')
    .populate('paymentRequirements.category', 'name fee semester schoolYear')
    .lean();

  const resolvedSourceTerm = await resolveSourceTerm(
    orgId,
    semester,
    schoolYear,
    requirement?.sourceSemester && requirement?.sourceSchoolYear
      ? {
          semester: requirement.sourceSemester,
          schoolYear: requirement.sourceSchoolYear,
        }
      : undefined,
  );

  res.status(OK).json(
    new CustomResponse(
      true,
      {
        requirement,
        activeTerm: { semester, schoolYear },
        resolvedSourceTerm,
      },
      'Enrollment requirement loaded',
    ),
  );
});

/**
 * PUT /enrollment/requirement
 * Create or update the enrollment requirement for the active term.
 */
export const upsert_enrollment_requirement = asyncHandler(async (req, res) => {
  const orgId = req.tenantContext!.organizationId;
  const { semester, schoolYear } = getActiveTerm(req);

  const {
    title = '',
    published = false,
    sourceSemester,
    sourceSchoolYear,
    attendanceRequirements = [],
    paymentRequirements = [],
    documentRequirements = [],
  } = req.body || {};

  const normalizeAppliesTo = (raw: any) => ({
    courses: Array.isArray(raw?.courses)
      ? raw.courses.map((c: string) => String(c).trim()).filter(Boolean)
      : [],
    years: Array.isArray(raw?.years)
      ? raw.years.map(Number).filter((y: number) => !Number.isNaN(y))
      : [],
    exclude: Array.isArray(raw?.exclude)
      ? raw.exclude
          .map((rule: any) => ({
            ...(rule?.course ? { course: String(rule.course).trim() } : {}),
            ...(rule?.year !== undefined && rule?.year !== null && rule?.year !== ''
              ? { year: Number(rule.year) }
              : {}),
          }))
          .filter((r: any) => r.course || r.year !== undefined)
      : [],
  });

  const cleanAttendance = Array.isArray(attendanceRequirements)
    ? attendanceRequirements
        .filter((r: any) => r?.event)
        .map((r: any) => ({
          event: new mongoose.Types.ObjectId(r.event),
          sessions: Array.isArray(r.sessions)
            ? r.sessions
                .filter(Boolean)
                .map((s: string) => new mongoose.Types.ObjectId(s))
            : [],
          allowWorkaround: Boolean(r.allowWorkaround),
          workaroundOptions: Array.isArray(r.workaroundOptions)
            ? r.workaroundOptions
                .map((o: string) => String(o).trim())
                .filter(Boolean)
            : [],
          appliesTo: normalizeAppliesTo(r.appliesTo),
        }))
    : [];

  const cleanPayments = Array.isArray(paymentRequirements)
    ? paymentRequirements
        .filter((r: any) => r?.category)
        .map((r: any) => ({
          category: new mongoose.Types.ObjectId(r.category),
          appliesTo: normalizeAppliesTo(r.appliesTo),
        }))
    : [];

  const cleanDocuments = Array.isArray(documentRequirements)
    ? documentRequirements
        .filter((d: any) => d?.name && String(d.name).trim())
        .map((d: any) => ({
          name: String(d.name).trim(),
          notes: d?.notes ? String(d.notes).trim() : '',
          appliesTo: normalizeAppliesTo(d.appliesTo),
        }))
    : [];

  const updateData: any = {
    title: String(title || '').trim(),
    published: Boolean(published),
    attendanceRequirements: cleanAttendance,
    paymentRequirements: cleanPayments,
    documentRequirements: cleanDocuments,
  };

  if (sourceSemester && sourceSchoolYear) {
    updateData.sourceSemester = sourceSemester;
    updateData.sourceSchoolYear = sourceSchoolYear;
  } else {
    updateData.sourceSemester = undefined;
    updateData.sourceSchoolYear = undefined;
  }

  const requirement = await EnrollmentRequirementModel.findOneAndUpdate(
    { organization: orgId, semester, schoolYear },
    { $set: updateData },
    { new: true, upsert: true, runValidators: true },
  )
    .populate('attendanceRequirements.event', 'title semester schoolYear venue')
    .populate('attendanceRequirements.sessions', 'name status')
    .populate('paymentRequirements.category', 'name fee semester schoolYear')
    .lean();

  const resolvedSourceTerm = await resolveSourceTerm(
    orgId,
    semester,
    schoolYear,
    requirement.sourceSemester && requirement.sourceSchoolYear
      ? {
          semester: requirement.sourceSemester,
          schoolYear: requirement.sourceSchoolYear,
        }
      : undefined,
  );

  res.status(OK).json(
    new CustomResponse(
      true,
      { requirement, resolvedSourceTerm },
      'Enrollment requirements saved successfully',
    ),
  );
});

/**
 * DELETE /enrollment/requirement
 * Delete the enrollment requirement for the active term and all associated waivers.
 */
export const delete_enrollment_requirement = asyncHandler(async (req, res) => {
  const orgId = req.tenantContext!.organizationId;
  const { semester, schoolYear } = getActiveTerm(req);

  const requirement = await EnrollmentRequirementModel.findOneAndDelete({
    organization: orgId,
    semester,
    schoolYear,
  });

  appAssert(
    requirement,
    NOT_FOUND,
    'No enrollment requirements found for this term',
  );

  await EnrollmentWaiverModel.deleteMany({
    organization: orgId,
    enrollmentRequirement: requirement._id,
  });

  res
    .status(OK)
    .json(
      new CustomResponse(
        true,
        null,
        'Enrollment requirements and waivers deleted successfully',
      ),
    );
});

/**
 * GET /enrollment/eligibility
 * Paginated, searchable eligibility check across students from the resolved source term.
 */
export const get_enrollment_eligibility = asyncHandler(async (req, res) => {
  const orgId = req.tenantContext!.organizationId;
  const { semester, schoolYear } = getActiveTerm(req);

  const page = Math.max(1, parseInt(String(req.query.page || '1'), 10) || 1);
  const limit = Math.min(
    100,
    Math.max(1, parseInt(String(req.query.limit || '20'), 10) || 20),
  );
  const search = String(req.query.search || '').trim();
  const course = String(req.query.course || '').trim();
  const year = req.query.year ? Number(req.query.year) : undefined;
  const status = String(req.query.status || 'all').toLowerCase();

  const requirement = await EnrollmentRequirementModel.findOne({
    organization: orgId,
    semester,
    schoolYear,
  });

  if (!requirement) {
    res.status(OK).json(
      new CustomResponse(
        true,
        {
          configured: false,
          activeTerm: { semester, schoolYear },
          sourceTerm: await resolveSourceTerm(orgId, semester, schoolYear),
          summary: { total: 0, eligible: 0, ineligible: 0 },
          items: [],
          pagination: { page, limit, total: 0, totalPages: 0 },
        },
        'Enrollment requirements not configured',
      ),
    );
    return;
  }

  const sourceTerm = await resolveSourceTerm(
    orgId,
    semester,
    schoolYear,
    requirement.sourceSemester && requirement.sourceSchoolYear
      ? {
          semester: requirement.sourceSemester,
          schoolYear: requirement.sourceSchoolYear,
        }
      : undefined,
  );

  const studentFilter: any = {
    organization: orgId,
    semester: sourceTerm.semester,
    schoolYear: sourceTerm.schoolYear,
  };

  if (course && course !== 'all') {
    studentFilter.course = course;
  }
  if (year !== undefined && !Number.isNaN(year)) {
    studentFilter.year = year;
  }
  if (search) {
    const regex = new RegExp(search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    studentFilter.$or = [
      { studentID: regex },
      { firstname: regex },
      { lastname: regex },
    ];
  }

  const students = await StudentModel.find(studentFilter)
    .select('_id studentID firstname lastname middlename course year section')
    .sort({ lastname: 1, firstname: 1 })
    .lean();

  const evaluated = await evaluateEligibilityForStudents(
    orgId,
    requirement,
    students as any,
  );

  const eligibleCount = evaluated.filter((e) => e.eligible).length;
  const summary = {
    total: evaluated.length,
    eligible: eligibleCount,
    ineligible: evaluated.length - eligibleCount,
  };

  let filtered = evaluated;
  if (status === 'eligible') {
    filtered = evaluated.filter((e) => e.eligible);
  } else if (status === 'ineligible') {
    filtered = evaluated.filter((e) => !e.eligible);
  }

  const totalFiltered = filtered.length;
  const start = (page - 1) * limit;
  const pagedItems = filtered.slice(start, start + limit);

  res.status(OK).json(
    new CustomResponse(
      true,
      {
        configured: true,
        requirementId: String(requirement._id),
        published: requirement.published,
        title: requirement.title,
        activeTerm: { semester, schoolYear },
        sourceTerm,
        summary,
        items: pagedItems,
        pagination: {
          page,
          limit,
          total: totalFiltered,
          totalPages: Math.ceil(totalFiltered / limit) || 1,
        },
      },
      'Enrollment eligibility loaded',
    ),
  );
});

/**
 * GET /enrollment/eligibility/:studentID
 */
export const get_student_enrollment_eligibility = asyncHandler(
  async (req, res) => {
    const orgId = req.tenantContext!.organizationId;
    const { studentID } = req.params;
    const { semester, schoolYear } = getActiveTerm(req);

    const requirement = await EnrollmentRequirementModel.findOne({
      organization: orgId,
      semester,
      schoolYear,
    });
    appAssert(
      requirement,
      NOT_FOUND,
      'Enrollment requirements are not configured for this term',
    );

    const sourceTerm = await resolveSourceTerm(
      orgId,
      semester,
      schoolYear,
      requirement.sourceSemester && requirement.sourceSchoolYear
        ? {
            semester: requirement.sourceSemester,
            schoolYear: requirement.sourceSchoolYear,
          }
        : undefined,
    );

    const student =
      (await StudentModel.findOne({
        organization: orgId,
        studentID,
        semester: sourceTerm.semester,
        schoolYear: sourceTerm.schoolYear,
      }).lean()) ||
      (await StudentModel.findOne({
        organization: orgId,
        studentID,
      })
        .sort({ schoolYear: -1, semester: -1 })
        .lean());

    appAssert(student, NOT_FOUND, 'Student not found in this organization');

    const [result] = await evaluateEligibilityForStudents(orgId, requirement, [
      student as any,
    ]);

    res
      .status(OK)
      .json(new CustomResponse(true, result, 'Student eligibility loaded'));
  },
);

/**
 * POST /enrollment/waiver
 * Record a workaround fulfillment (donation / community service) for a student's missed event attendance.
 */
export const record_enrollment_waiver = asyncHandler(async (req, res) => {
  const orgId = req.tenantContext!.organizationId;
  const { enrollmentRequirementId, studentID, eventId, workaroundType, notes } =
    req.body || {};

  appAssert(
    enrollmentRequirementId && studentID && eventId && workaroundType,
    BAD_REQUEST,
    'enrollmentRequirementId, studentID, eventId, and workaroundType are required',
  );

  const requirement = await EnrollmentRequirementModel.findOne({
    _id: enrollmentRequirementId,
    organization: orgId,
  });
  appAssert(requirement, NOT_FOUND, 'Enrollment requirement not found');

  const attReq = requirement.attendanceRequirements.find(
    (r) => String(r.event) === String(eventId),
  );
  appAssert(
    attReq,
    NOT_FOUND,
    'Event is not part of this enrollment requirement',
  );
  appAssert(
    attReq.allowWorkaround,
    BAD_REQUEST,
    'Workarounds are not enabled for this event requirement',
  );

  const waiver = await EnrollmentWaiverModel.findOneAndUpdate(
    {
      organization: orgId,
      enrollmentRequirement: requirement._id,
      studentID: String(studentID).trim(),
      event: new mongoose.Types.ObjectId(eventId),
    },
    {
      $set: {
        workaroundType: String(workaroundType).trim(),
        notes: notes ? String(notes).trim() : '',
        recordedBy: req.currentUser?._id,
        recordedAt: new Date(),
      },
    },
    { new: true, upsert: true, runValidators: true },
  );

  res
    .status(OK)
    .json(new CustomResponse(true, waiver, 'Workaround recorded successfully'));
});

/**
 * DELETE /enrollment/waiver/:waiverId
 */
export const delete_enrollment_waiver = asyncHandler(async (req, res) => {
  const orgId = req.tenantContext!.organizationId;
  const { waiverId } = req.params;

  const deleted = await EnrollmentWaiverModel.findOneAndDelete({
    _id: waiverId,
    organization: orgId,
  });
  appAssert(deleted, NOT_FOUND, 'Waiver record not found');

  res
    .status(OK)
    .json(new CustomResponse(true, null, 'Workaround removed successfully'));
});

/**
 * GET /student-portal/enrollment
 * Student-facing endpoint (no x-organization-slug required).
 * Returns eligibility across all organizations where the student is enrolled.
 */
export const get_student_portal_enrollment = asyncHandler(async (req, res) => {
  const studentID = req.currentUser!.studentID;
  const activeSemester = req.currentUser!.activeSemDB || '1';
  const activeSchoolYear =
    req.currentUser!.activeSchoolYearDB || new Date().getFullYear().toString();

  appAssert(studentID, BAD_REQUEST, 'Student ID not found on user account');

  const allEnrollments = await StudentModel.find({ studentID })
    .sort({ schoolYear: -1, semester: -1 })
    .lean();

  if (allEnrollments.length === 0) {
    res.status(OK).json(
      new CustomResponse(
        true,
        {
          activeTerm: { semester: activeSemester, schoolYear: activeSchoolYear },
          organizations: [],
        },
        'Student enrollment status loaded',
      ),
    );
    return;
  }

  // Group enrollments by org
  const enrollmentsByOrg = new Map<string, typeof allEnrollments>();
  for (const s of allEnrollments) {
    const key = String(s.organization);
    const list = enrollmentsByOrg.get(key) || [];
    list.push(s);
    enrollmentsByOrg.set(key, list);
  }

  const orgIds = Array.from(enrollmentsByOrg.keys());
  const orgDocs = await OrganizationModel.find({ _id: { $in: orgIds } })
    .select('_id name slug')
    .lean();
  const orgMap = new Map(orgDocs.map((o) => [String(o._id), o]));

  const results = await Promise.all(
    orgIds.map(async (orgId) => {
      const org = orgMap.get(orgId);
      if (!org) return null;

      // Prefer published requirement for the student's active term;
      // otherwise show the latest published requirement for this org.
      let requirement = await EnrollmentRequirementModel.findOne({
        organization: orgId,
        semester: activeSemester,
        schoolYear: activeSchoolYear,
        published: true,
      });

      if (!requirement) {
        requirement = await EnrollmentRequirementModel.findOne({
          organization: orgId,
          published: true,
        }).sort({ schoolYear: -1, semester: -1 });
      }

      const orgEnrollments = enrollmentsByOrg.get(orgId) || [];

      if (!requirement) {
        return {
          organization: {
            _id: String(org._id),
            name: org.name,
            slug: org.slug,
          },
          configured: false,
          requirementTerm: null,
          title: '',
          eligibility: null,
        };
      }

      const sourceTerm = await resolveSourceTerm(
        orgId,
        requirement.semester,
        requirement.schoolYear,
        requirement.sourceSemester && requirement.sourceSchoolYear
          ? {
              semester: requirement.sourceSemester,
              schoolYear: requirement.sourceSchoolYear,
            }
          : undefined,
      );

      const studentProfile =
        orgEnrollments.find(
          (e) =>
            e.semester === sourceTerm.semester &&
            e.schoolYear === sourceTerm.schoolYear,
        ) || orgEnrollments[0];

      const [eligibility] = await evaluateEligibilityForStudents(
        orgId,
        requirement,
        [studentProfile as any],
      );

      return {
        organization: {
          _id: String(org._id),
          name: org.name,
          slug: org.slug,
        },
        configured: true,
        requirementTerm: {
          semester: requirement.semester,
          schoolYear: requirement.schoolYear,
        },
        sourceTerm,
        title: requirement.title || '',
        eligibility,
      };
    }),
  );

  res.status(OK).json(
    new CustomResponse(
      true,
      {
        activeTerm: { semester: activeSemester, schoolYear: activeSchoolYear },
        organizations: results.filter(Boolean),
      },
      'Student enrollment status loaded',
    ),
  );
});
