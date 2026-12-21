import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  deleteEnrollmentRequirement,
  deleteEnrollmentWaiver,
  getEnrollmentEligibility,
  getEnrollmentOptions,
  getEnrollmentRequirement,
  recordEnrollmentWaiver,
  saveEnrollmentRequirement,
} from '@/api/enrollment';
import { MODULES, QUERY_KEYS } from '@/constants';
import { useUserStore } from '@/store/user';
import { useToast } from '@/hooks/use-toast';
import {
  AttendanceRequirementInput,
  DocumentRequirementInput,
  EnrollmentAppliesTo,
  EvaluatedAttendanceItem,
  EvaluatedStudentEligibility,
  PaymentRequirementInput,
} from '@/types/enrollment';
import AppliesToEditor from '@/components/enrollment/AppliesToEditor';
import SemInput from '@/components/SemInput';
import SchoolYearInput from '@/components/SchoolYearInput';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  CalendarCheck,
  CheckCircle2,
  FileText,
  GraduationCap,
  Plus,
  Receipt,
  Save,
  Search,
  Trash2,
  Users,
  X,
  XCircle,
} from 'lucide-react';
import Header from '@/components/ui/header';

const EMPTY_APPLIES_TO: EnrollmentAppliesTo = {
  courses: [],
  years: [],
  exclude: [],
};

function formatTerm(semester?: string, schoolYear?: string) {
  if (!semester || !schoolYear) return '—';
  const semLabel = semester === '1' ? '1st Sem' : '2nd Sem';
  const yr = /^\d{4}$/.test(schoolYear)
    ? `${schoolYear}-${Number(schoolYear) + 1}`
    : schoolYear;
  return `${semLabel}, SY ${yr}`;
}

function refId(val: any): string {
  if (!val) return '';
  return typeof val === 'string' ? val : String(val._id || '');
}

export default function Enrollment() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const user = useUserStore((s) => s.user);
  const perms = user?.rbacRole?.permissions ?? [];
  const canEdit =
    user?.role === 'central-admin' ||
    perms.includes(MODULES.ENROLLMENT_UPDATE) ||
    perms.includes(MODULES.ENROLLMENT_CREATE);
  const canDelete =
    user?.role === 'central-admin' || perms.includes(MODULES.ENROLLMENT_DELETE);

  const [tab, setTab] = useState<'eligibility' | 'setup'>('eligibility');

  // Checker filters
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [courseFilter, setCourseFilter] = useState('all');
  const [yearFilter, setYearFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');

  // Selected student detail modal
  const [selectedStudent, setSelectedStudent] =
    useState<EvaluatedStudentEligibility | null>(null);
  const [waiverTarget, setWaiverTarget] = useState<{
    studentID: string;
    studentName: string;
    item: EvaluatedAttendanceItem;
  } | null>(null);
  const [waiverType, setWaiverType] = useState('');
  const [waiverNotes, setWaiverNotes] = useState('');

  // Form state for Requirements Setup
  const [title, setTitle] = useState('');
  const [published, setPublished] = useState(false);
  const [sourceTermKey, setSourceTermKey] = useState('__auto__');
  const [attendanceReqs, setAttendanceReqs] = useState<
    AttendanceRequirementInput[]
  >([]);
  const [paymentReqs, setPaymentReqs] = useState<PaymentRequirementInput[]>([]);
  const [documentReqs, setDocumentReqs] = useState<DocumentRequirementInput[]>(
    [],
  );
  const [newWorkaroundDraft, setNewWorkaroundDraft] = useState<
    Record<number, string>
  >({});

  const termKey = `${user?.activeSemDB || '1'}-${user?.activeSchoolYearDB || ''}`;

  const { data: options } = useQuery({
    queryKey: [QUERY_KEYS.ENROLLMENT_OPTIONS, termKey],
    queryFn: getEnrollmentOptions,
  });

  const { data: reqData, isLoading: isReqLoading } = useQuery({
    queryKey: [QUERY_KEYS.ENROLLMENT_REQUIREMENT, termKey],
    queryFn: getEnrollmentRequirement,
  });

  const { data: eligibilityData, isLoading: isEligibilityLoading } = useQuery({
    queryKey: [
      QUERY_KEYS.ENROLLMENT_ELIGIBILITY,
      termKey,
      page,
      search,
      courseFilter,
      yearFilter,
      statusFilter,
    ],
    queryFn: () =>
      getEnrollmentEligibility({
        page,
        limit: 20,
        search: search || undefined,
        course: courseFilter !== 'all' ? courseFilter : undefined,
        year: yearFilter !== 'all' ? yearFilter : undefined,
        status: statusFilter !== 'all' ? statusFilter : undefined,
      }),
  });

  useEffect(() => {
    if (!reqData) return;
    const r = reqData.requirement;
    if (!r) {
      setTitle('');
      setPublished(false);
      setSourceTermKey('__auto__');
      setAttendanceReqs([]);
      setPaymentReqs([]);
      setDocumentReqs([]);
      return;
    }
    setTitle(r.title || '');
    setPublished(Boolean(r.published));
    setSourceTermKey(
      r.sourceSemester && r.sourceSchoolYear
        ? `${r.sourceSemester}|${r.sourceSchoolYear}`
        : '__auto__',
    );
    setAttendanceReqs(
      (r.attendanceRequirements || []).map((a) => ({
        event: refId(a.event),
        sessions: (a.sessions || []).map(refId).filter(Boolean),
        allowWorkaround: Boolean(a.allowWorkaround),
        workaroundOptions: a.workaroundOptions || [],
        appliesTo: {
          courses: a.appliesTo?.courses || [],
          years: a.appliesTo?.years || [],
          exclude: a.appliesTo?.exclude || [],
        },
      })),
    );
    setPaymentReqs(
      (r.paymentRequirements || []).map((p) => ({
        category: refId(p.category),
        appliesTo: {
          courses: p.appliesTo?.courses || [],
          years: p.appliesTo?.years || [],
          exclude: p.appliesTo?.exclude || [],
        },
      })),
    );
    setDocumentReqs(
      (r.documentRequirements || []).map((d) => ({
        name: d.name,
        notes: d.notes || '',
        appliesTo: {
          courses: d.appliesTo?.courses || [],
          years: d.appliesTo?.years || [],
          exclude: d.appliesTo?.exclude || [],
        },
      })),
    );
  }, [reqData]);

  // Keep selected student modal synced when eligibility refetches
  useEffect(() => {
    if (!selectedStudent || !eligibilityData?.items) return;
    const updated = eligibilityData.items.find(
      (i) => i.student.studentID === selectedStudent.student.studentID,
    );
    if (updated) setSelectedStudent(updated);
  }, [eligibilityData?.items, selectedStudent]);

  const saveMutation = useMutation({
    mutationFn: saveEnrollmentRequirement,
    onSuccess: () => {
      toast({
        title: 'Enrollment requirements saved',
        description: 'Eligibility status has been updated for all students.',
      });
      queryClient.invalidateQueries({
        queryKey: [QUERY_KEYS.ENROLLMENT_REQUIREMENT],
      });
      queryClient.invalidateQueries({
        queryKey: [QUERY_KEYS.ENROLLMENT_ELIGIBILITY],
      });
    },
    onError: (err: any) => {
      toast({
        variant: 'destructive',
        title: 'Failed to save requirements',
        description: err?.message || 'Please try again.',
      });
    },
  });

  const recordWaiverMutation = useMutation({
    mutationFn: recordEnrollmentWaiver,
    onSuccess: () => {
      toast({ title: 'Workaround recorded' });
      setWaiverTarget(null);
      setWaiverType('');
      setWaiverNotes('');
      queryClient.invalidateQueries({
        queryKey: [QUERY_KEYS.ENROLLMENT_ELIGIBILITY],
      });
    },
    onError: (err: any) => {
      toast({
        variant: 'destructive',
        title: 'Failed to record workaround',
        description: err?.message || 'Please try again.',
      });
    },
  });

  const removeWaiverMutation = useMutation({
    mutationFn: deleteEnrollmentWaiver,
    onSuccess: () => {
      toast({ title: 'Workaround removed' });
      queryClient.invalidateQueries({
        queryKey: [QUERY_KEYS.ENROLLMENT_ELIGIBILITY],
      });
    },
    onError: (err: any) => {
      toast({
        variant: 'destructive',
        title: 'Failed to remove workaround',
        description: err?.message || 'Please try again.',
      });
    },
  });

  const deleteRequirementMutation = useMutation({
    mutationFn: deleteEnrollmentRequirement,
    onSuccess: () => {
      toast({
        title: 'Enrollment requirements deleted',
        description: 'This term setup and its waivers have been cleared.',
      });
      setTitle('');
      setPublished(false);
      setSourceTermKey('__auto__');
      setAttendanceReqs([]);
      setPaymentReqs([]);
      setDocumentReqs([]);
      setSelectedStudent(null);
      queryClient.invalidateQueries({
        queryKey: [QUERY_KEYS.ENROLLMENT_REQUIREMENT],
      });
      queryClient.invalidateQueries({
        queryKey: [QUERY_KEYS.ENROLLMENT_ELIGIBILITY],
      });
      queryClient.invalidateQueries({
        queryKey: [QUERY_KEYS.STUDENT_ENROLLMENT],
      });
    },
    onError: (err: any) => {
      toast({
        variant: 'destructive',
        title: 'Failed to delete requirements',
        description: err?.message || 'Please try again.',
      });
    },
  });

  const handleSave = () => {
    const [sourceSemester, sourceSchoolYear] =
      sourceTermKey === '__auto__'
        ? [undefined, undefined]
        : sourceTermKey.split('|');

    saveMutation.mutate({
      title,
      published,
      sourceSemester,
      sourceSchoolYear,
      attendanceRequirements: attendanceReqs.filter((a) => a.event),
      paymentRequirements: paymentReqs.filter((p) => p.category),
      documentRequirements: documentReqs.filter((d) => d.name.trim()),
    });
  };

  const addAttendanceReq = () => {
    setAttendanceReqs((prev) => [
      ...prev,
      {
        event: '',
        sessions: [],
        allowWorkaround: false,
        workaroundOptions: [],
        appliesTo: { ...EMPTY_APPLIES_TO, courses: [], years: [], exclude: [] },
      },
    ]);
  };

  const updateAttendanceReq = (
    idx: number,
    patch: Partial<AttendanceRequirementInput>,
  ) => {
    setAttendanceReqs((prev) =>
      prev.map((item, i) => (i === idx ? { ...item, ...patch } : item)),
    );
  };

  const addWorkaroundOption = (idx: number) => {
    const text = (newWorkaroundDraft[idx] || '').trim();
    if (!text) return;
    const item = attendanceReqs[idx];
    if (!item.workaroundOptions.includes(text)) {
      updateAttendanceReq(idx, {
        workaroundOptions: [...item.workaroundOptions, text],
      });
    }
    setNewWorkaroundDraft((prev) => ({ ...prev, [idx]: '' }));
  };

  const addPaymentReq = () => {
    setPaymentReqs((prev) => [
      ...prev,
      {
        category: '',
        appliesTo: { courses: [], years: [], exclude: [] },
      },
    ]);
  };

  const addDocumentReq = () => {
    setDocumentReqs((prev) => [
      ...prev,
      {
        name: '',
        notes: '',
        appliesTo: { courses: [], years: [], exclude: [] },
      },
    ]);
  };

  const courses = options?.courses || [];
  const years = options?.years || [1, 2, 3, 4];
  const events = options?.events || [];
  const categories = options?.categories || [];

  const summary = eligibilityData?.summary || {
    total: 0,
    eligible: 0,
    ineligible: 0,
  };

  return (
    <section className="h-[calc(100dvh-64px)] overflow-y-auto p-4 md:p-6 space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <Header>Enrollment</Header>
          <p className="text-sm text-muted-foreground">
            Target Term:{' '}
            <span className="font-medium text-foreground">
              {formatTerm(
                reqData?.activeTerm.semester || user?.activeSemDB,
                reqData?.activeTerm.schoolYear || user?.activeSchoolYearDB,
              )}
            </span>
            {reqData?.resolvedSourceTerm && (
              <>
                {' '}
                • Checking students from{' '}
                <span className="font-medium text-foreground">
                  {formatTerm(
                    reqData.resolvedSourceTerm.semester,
                    reqData.resolvedSourceTerm.schoolYear,
                  )}
                </span>
              </>
            )}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="w-full sm:w-[150px]">
            <SemInput hideLabel />
          </div>
          <div className="w-full sm:w-[150px]">
            <SchoolYearInput hideLabel />
          </div>
          {eligibilityData?.configured && (
            <Badge
              variant={eligibilityData.published ? 'default' : 'secondary'}
            >
              {eligibilityData.published
                ? 'Visible to Students'
                : 'Draft (Hidden from Students)'}
            </Badge>
          )}
        </div>
      </div>

      <Tabs
        value={tab}
        onValueChange={(v) => setTab(v as 'eligibility' | 'setup')}
        className="space-y-4"
      >
        <TabsList>
          <TabsTrigger value="eligibility">Eligibility Checker</TabsTrigger>
          <TabsTrigger value="setup">Requirements Setup</TabsTrigger>
        </TabsList>

        {/* ── Tab 1: Eligibility Checker ───────────────────────────────────── */}
        <TabsContent value="eligibility" className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium text-muted-foreground flex items-center gap-2">
                  <Users className="h-4 w-4" />
                  Total Students
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-2xl font-bold">{summary.total}</p>
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium text-emerald-600 dark:text-emerald-400 flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4" />
                  Eligible
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-2xl font-bold text-emerald-600 dark:text-emerald-400">
                  {summary.eligible}
                </p>
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium text-destructive flex items-center gap-2">
                  <XCircle className="h-4 w-4" />
                  Not Eligible
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-2xl font-bold text-destructive">
                  {summary.ineligible}
                </p>
              </CardContent>
            </Card>
          </div>

          {!isEligibilityLoading && !eligibilityData?.configured ? (
            <Card>
              <CardContent className="py-12 text-center space-y-3">
                <GraduationCap className="h-10 w-10 mx-auto text-muted-foreground" />
                <p className="font-semibold">
                  No enrollment requirements set for this term yet.
                </p>
                <p className="text-sm text-muted-foreground">
                  Configure required attendances, full payments, and physical
                  documents in the Requirements Setup tab.
                </p>
                <Button onClick={() => setTab('setup')}>
                  Configure Requirements
                </Button>
              </CardContent>
            </Card>
          ) : (
            <Card>
              <CardHeader className="space-y-3">
                <div className="flex flex-wrap gap-2">
                  <div className="relative flex-1 min-w-[200px]">
                    <Search className="h-4 w-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
                    <Input
                      placeholder="Search student ID or name..."
                      className="pl-9"
                      value={search}
                      onChange={(e) => {
                        setSearch(e.target.value);
                        setPage(1);
                      }}
                    />
                  </div>

                  <Select
                    value={courseFilter}
                    onValueChange={(v) => {
                      setCourseFilter(v);
                      setPage(1);
                    }}
                  >
                    <SelectTrigger className="w-[140px]">
                      <SelectValue placeholder="Course" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All Courses</SelectItem>
                      {courses.map((c) => (
                        <SelectItem key={c} value={c}>
                          {c}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>

                  <Select
                    value={yearFilter}
                    onValueChange={(v) => {
                      setYearFilter(v);
                      setPage(1);
                    }}
                  >
                    <SelectTrigger className="w-[125px]">
                      <SelectValue placeholder="Year" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All Years</SelectItem>
                      {years.map((y) => (
                        <SelectItem key={y} value={String(y)}>
                          Year {y}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>

                  <Select
                    value={statusFilter}
                    onValueChange={(v) => {
                      setStatusFilter(v);
                      setPage(1);
                    }}
                  >
                    <SelectTrigger className="w-[145px]">
                      <SelectValue placeholder="Status" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All Status</SelectItem>
                      <SelectItem value="eligible">Eligible</SelectItem>
                      <SelectItem value="ineligible">Not Eligible</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </CardHeader>

              <CardContent className="p-0">
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Student ID</TableHead>
                        <TableHead>Name</TableHead>
                        <TableHead>Course & Year</TableHead>
                        <TableHead>Attendance</TableHead>
                        <TableHead>Payments</TableHead>
                        <TableHead>Status</TableHead>
                        <TableHead className="text-right">Action</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {isEligibilityLoading ? (
                        <TableRow>
                          <TableCell
                            colSpan={7}
                            className="text-center py-8 text-muted-foreground"
                          >
                            Checking student eligibility...
                          </TableCell>
                        </TableRow>
                      ) : !eligibilityData?.items.length ? (
                        <TableRow>
                          <TableCell
                            colSpan={7}
                            className="text-center py-8 text-muted-foreground"
                          >
                            No students matched your filters.
                          </TableCell>
                        </TableRow>
                      ) : (
                        eligibilityData.items.map((row) => {
                          const attMet = row.attendance.filter(
                            (a) => a.status !== 'missing',
                          ).length;
                          const payMet = row.payments.filter(
                            (p) => p.status === 'paid',
                          ).length;
                          return (
                            <TableRow key={row.student.studentID}>
                              <TableCell className="font-mono text-xs">
                                {row.student.studentID}
                              </TableCell>
                              <TableCell className="font-medium">
                                {row.student.lastname}, {row.student.firstname}
                              </TableCell>
                              <TableCell>
                                {row.student.course} - {row.student.year}
                                {row.student.section || ''}
                              </TableCell>
                              <TableCell>
                                {row.attendance.length === 0
                                  ? 'N/A'
                                  : `${attMet}/${row.attendance.length}`}
                              </TableCell>
                              <TableCell>
                                {row.payments.length === 0
                                  ? 'N/A'
                                  : `${payMet}/${row.payments.length}`}
                              </TableCell>
                              <TableCell>
                                {row.eligible ? (
                                  <Badge className="bg-emerald-600 hover:bg-emerald-600 text-white">
                                    Eligible
                                  </Badge>
                                ) : (
                                  <Badge variant="destructive">
                                    Missing {row.missingCount}
                                  </Badge>
                                )}
                              </TableCell>
                              <TableCell className="text-right">
                                <Button
                                  size="sm"
                                  variant="outline"
                                  onClick={() => setSelectedStudent(row)}
                                >
                                  View Details
                                </Button>
                              </TableCell>
                            </TableRow>
                          );
                        })
                      )}
                    </TableBody>
                  </Table>
                </div>

                {eligibilityData &&
                  eligibilityData.pagination.totalPages > 1 && (
                    <div className="flex items-center justify-between p-4 border-t text-sm">
                      <span className="text-muted-foreground">
                        Page {eligibilityData.pagination.page} of{' '}
                        {eligibilityData.pagination.totalPages} (
                        {eligibilityData.pagination.total} students)
                      </span>
                      <div className="flex gap-2">
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={page <= 1}
                          onClick={() => setPage((p) => Math.max(1, p - 1))}
                        >
                          Previous
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={
                            page >= eligibilityData.pagination.totalPages
                          }
                          onClick={() => setPage((p) => p + 1)}
                        >
                          Next
                        </Button>
                      </div>
                    </div>
                  )}
              </CardContent>
            </Card>
          )}
        </TabsContent>

        {/* ── Tab 2: Requirements Setup ────────────────────────────────────── */}
        <TabsContent value="setup" className="space-y-4">
          {isReqLoading ? (
            <Card>
              <CardContent className="py-10 text-center text-muted-foreground">
                Loading requirements...
              </CardContent>
            </Card>
          ) : (
            <>
              <Card>
                <CardHeader>
                  <CardTitle className="text-base">General Settings</CardTitle>
                </CardHeader>
                <CardContent className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <Label htmlFor="enr-title">Label / Title (optional)</Label>
                    <Input
                      id="enr-title"
                      placeholder="e.g. 2nd Sem Enrollment Requirements"
                      value={title}
                      onChange={(e) => setTitle(e.target.value)}
                      disabled={!canEdit}
                    />
                  </div>

                  <div className="space-y-1.5">
                    <Label>Student Masterlist Term to Evaluate</Label>
                    <Select
                      value={sourceTermKey}
                      onValueChange={setSourceTermKey}
                      disabled={!canEdit}
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="Auto (previous term)" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="__auto__">
                          Auto —{' '}
                          {formatTerm(
                            reqData?.resolvedSourceTerm.semester ||
                              options?.defaultSourceTerm.semester,
                            reqData?.resolvedSourceTerm.schoolYear ||
                              options?.defaultSourceTerm.schoolYear,
                          )}
                        </SelectItem>
                        {(options?.studentTerms || []).map((t) => (
                          <SelectItem
                            key={`${t.semester}|${t.schoolYear}`}
                            value={`${t.semester}|${t.schoolYear}`}
                          >
                            {formatTerm(t.semester, t.schoolYear)} ({t.count}{' '}
                            students)
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="md:col-span-2 flex items-center gap-2 pt-1">
                    <Checkbox
                      id="enr-published"
                      checked={published}
                      onCheckedChange={(checked) =>
                        setPublished(Boolean(checked))
                      }
                      disabled={!canEdit}
                    />
                    <Label htmlFor="enr-published" className="cursor-pointer">
                      Publish to Student Portal (students can view their
                      eligibility &amp; required documents)
                    </Label>
                  </div>
                </CardContent>
              </Card>

              {/* Attendance Requirements */}
              <Card>
                <CardHeader className="flex flex-row items-center justify-between">
                  <CardTitle className="text-base flex items-center gap-2">
                    <CalendarCheck className="h-4 w-4" />
                    Required Event Attendance
                  </CardTitle>
                  {canEdit && (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={addAttendanceReq}
                    >
                      <Plus className="h-4 w-4 mr-1" />
                      Add Event
                    </Button>
                  )}
                </CardHeader>
                <CardContent className="space-y-4">
                  {attendanceReqs.length === 0 ? (
                    <p className="text-sm text-muted-foreground">
                      No attendance requirements added.
                    </p>
                  ) : (
                    attendanceReqs.map((item, idx) => {
                      const selectedEvent = events.find(
                        (e) => e._id === item.event,
                      );
                      const allSessionIds =
                        selectedEvent?.sessions.map((s) => s._id) || [];
                      const allSelected =
                        allSessionIds.length > 0 &&
                        allSessionIds.every((id) => item.sessions.includes(id));

                      return (
                        <div
                          key={idx}
                          className="rounded-lg border p-4 space-y-4"
                        >
                          <div className="flex items-start gap-2">
                            <div className="flex-1 space-y-1.5">
                              <Label>Event (any term)</Label>
                              <Select
                                value={item.event}
                                onValueChange={(eventId) =>
                                  updateAttendanceReq(idx, {
                                    event: eventId,
                                    sessions: [],
                                  })
                                }
                                disabled={!canEdit}
                              >
                                <SelectTrigger>
                                  <SelectValue placeholder="Select an event..." />
                                </SelectTrigger>
                                <SelectContent>
                                  {events.map((ev) => (
                                    <SelectItem key={ev._id} value={ev._id}>
                                      {ev.title} —{' '}
                                      {formatTerm(ev.semester, ev.schoolYear)}
                                    </SelectItem>
                                  ))}
                                </SelectContent>
                              </Select>
                            </div>
                            {canEdit && (
                              <Button
                                type="button"
                                size="icon"
                                variant="ghost"
                                className="mt-6 text-destructive"
                                onClick={() =>
                                  setAttendanceReqs((prev) =>
                                    prev.filter((_, i) => i !== idx),
                                  )
                                }
                              >
                                <Trash2 className="h-4 w-4" />
                              </Button>
                            )}
                          </div>

                          {/* Session Picker with Select All / Unselect All */}
                          {selectedEvent && (
                            <div className="space-y-2 rounded-md border bg-muted/20 p-3">
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <Label className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                                  Required Sessions (leave all unchecked = any 1
                                  session counts)
                                </Label>
                                {selectedEvent.sessions.length > 0 &&
                                  canEdit && (
                                    <div className="flex gap-1.5">
                                      <Button
                                        type="button"
                                        size="sm"
                                        variant="outline"
                                        className="h-7 text-xs"
                                        disabled={allSelected}
                                        onClick={() =>
                                          updateAttendanceReq(idx, {
                                            sessions: allSessionIds,
                                          })
                                        }
                                      >
                                        Select All
                                      </Button>
                                      <Button
                                        type="button"
                                        size="sm"
                                        variant="outline"
                                        className="h-7 text-xs"
                                        disabled={item.sessions.length === 0}
                                        onClick={() =>
                                          updateAttendanceReq(idx, {
                                            sessions: [],
                                          })
                                        }
                                      >
                                        Unselect All
                                      </Button>
                                    </div>
                                  )}
                              </div>
                              {selectedEvent.sessions.length === 0 ? (
                                <p className="text-xs text-muted-foreground italic">
                                  This event has no sessions yet.
                                </p>
                              ) : (
                                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2">
                                  {selectedEvent.sessions.map((s) => {
                                    const checked = item.sessions.includes(
                                      s._id,
                                    );
                                    return (
                                      <label
                                        key={s._id}
                                        className="flex items-center gap-2 text-sm cursor-pointer"
                                      >
                                        <Checkbox
                                          checked={checked}
                                          disabled={!canEdit}
                                          onCheckedChange={(val) => {
                                            const next = val
                                              ? [...item.sessions, s._id]
                                              : item.sessions.filter(
                                                  (id) => id !== s._id,
                                                );
                                            updateAttendanceReq(idx, {
                                              sessions: next,
                                            });
                                          }}
                                        />
                                        <span className="truncate">
                                          {s.name}
                                        </span>
                                      </label>
                                    );
                                  })}
                                </div>
                              )}
                            </div>
                          )}

                          {/* Workaround Options */}
                          <div className="space-y-2">
                            <label className="flex items-center gap-2 text-sm cursor-pointer">
                              <Checkbox
                                checked={item.allowWorkaround}
                                disabled={!canEdit}
                                onCheckedChange={(val) =>
                                  updateAttendanceReq(idx, {
                                    allowWorkaround: Boolean(val),
                                  })
                                }
                              />
                              <span>
                                Allow workaround if absent (e.g. donation or
                                community service)
                              </span>
                            </label>

                            {item.allowWorkaround && (
                              <div className="pl-6 space-y-2">
                                <div className="flex gap-2">
                                  <Input
                                    placeholder="e.g. Donation: 2 Ballpens or Community Service"
                                    value={newWorkaroundDraft[idx] || ''}
                                    disabled={!canEdit}
                                    onChange={(e) =>
                                      setNewWorkaroundDraft((prev) => ({
                                        ...prev,
                                        [idx]: e.target.value,
                                      }))
                                    }
                                    onKeyDown={(e) => {
                                      if (e.key === 'Enter') {
                                        e.preventDefault();
                                        addWorkaroundOption(idx);
                                      }
                                    }}
                                  />
                                  {canEdit && (
                                    <Button
                                      type="button"
                                      variant="secondary"
                                      onClick={() => addWorkaroundOption(idx)}
                                    >
                                      Add
                                    </Button>
                                  )}
                                </div>
                                {item.workaroundOptions.length > 0 && (
                                  <div className="flex flex-wrap gap-1.5">
                                    {item.workaroundOptions.map(
                                      (opt, optIdx) => (
                                        <Badge
                                          key={`${opt}-${optIdx}`}
                                          variant="secondary"
                                          className="gap-1 pr-1"
                                        >
                                          {opt}
                                          {canEdit && (
                                            <button
                                              type="button"
                                              onClick={() =>
                                                updateAttendanceReq(idx, {
                                                  workaroundOptions:
                                                    item.workaroundOptions.filter(
                                                      (o) => o !== opt,
                                                    ),
                                                })
                                              }
                                              className="rounded-full hover:bg-black/15 p-0.5"
                                            >
                                              <X className="h-3 w-3" />
                                            </button>
                                          )}
                                        </Badge>
                                      ),
                                    )}
                                  </div>
                                )}
                              </div>
                            )}
                          </div>

                          <AppliesToEditor
                            value={item.appliesTo}
                            onChange={(appliesTo) =>
                              updateAttendanceReq(idx, { appliesTo })
                            }
                            courses={courses}
                            years={years}
                          />
                        </div>
                      );
                    })
                  )}
                </CardContent>
              </Card>

              {/* Payment Requirements */}
              <Card>
                <CardHeader className="flex flex-row items-center justify-between">
                  <div>
                    <CardTitle className="text-base flex items-center gap-2">
                      <Receipt className="h-4 w-4" />
                      Required Payments (Full Payment Required)
                    </CardTitle>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      No workarounds allowed — student must have paid the full
                      category fee.
                    </p>
                  </div>
                  {canEdit && (
                    <Button size="sm" variant="outline" onClick={addPaymentReq}>
                      <Plus className="h-4 w-4 mr-1" />
                      Add Fee
                    </Button>
                  )}
                </CardHeader>
                <CardContent className="space-y-4">
                  {paymentReqs.length === 0 ? (
                    <p className="text-sm text-muted-foreground">
                      No payment requirements added.
                    </p>
                  ) : (
                    paymentReqs.map((item, idx) => (
                      <div
                        key={idx}
                        className="rounded-lg border p-4 space-y-3"
                      >
                        <div className="flex items-start gap-2">
                          <div className="flex-1 space-y-1.5">
                            <Label>Category / Collection (any term)</Label>
                            <Select
                              value={item.category}
                              onValueChange={(category) =>
                                setPaymentReqs((prev) =>
                                  prev.map((p, i) =>
                                    i === idx ? { ...p, category } : p,
                                  ),
                                )
                              }
                              disabled={!canEdit}
                            >
                              <SelectTrigger>
                                <SelectValue placeholder="Select a category..." />
                              </SelectTrigger>
                              <SelectContent>
                                {categories.map((cat) => (
                                  <SelectItem key={cat._id} value={cat._id}>
                                    {cat.name} (₱{cat.fee.toLocaleString()}) —{' '}
                                    {formatTerm(cat.semester, cat.schoolYear)}
                                  </SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                          </div>
                          {canEdit && (
                            <Button
                              type="button"
                              size="icon"
                              variant="ghost"
                              className="mt-6 text-destructive"
                              onClick={() =>
                                setPaymentReqs((prev) =>
                                  prev.filter((_, i) => i !== idx),
                                )
                              }
                            >
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          )}
                        </div>
                        <AppliesToEditor
                          value={item.appliesTo}
                          onChange={(appliesTo) =>
                            setPaymentReqs((prev) =>
                              prev.map((p, i) =>
                                i === idx ? { ...p, appliesTo } : p,
                              ),
                            )
                          }
                          courses={courses}
                          years={years}
                        />
                      </div>
                    ))
                  )}
                </CardContent>
              </Card>

              {/* Document Requirements */}
              <Card>
                <CardHeader className="flex flex-row items-center justify-between">
                  <div>
                    <CardTitle className="text-base flex items-center gap-2">
                      <FileText className="h-4 w-4" />
                      Physical Documents to Bring (In Person)
                    </CardTitle>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      Shown as reminders on the Student Portal. No file upload
                      needed.
                    </p>
                  </div>
                  {canEdit && (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={addDocumentReq}
                    >
                      <Plus className="h-4 w-4 mr-1" />
                      Add Document
                    </Button>
                  )}
                </CardHeader>
                <CardContent className="space-y-4">
                  {documentReqs.length === 0 ? (
                    <p className="text-sm text-muted-foreground">
                      No physical document reminders added.
                    </p>
                  ) : (
                    documentReqs.map((doc, idx) => (
                      <div
                        key={idx}
                        className="rounded-lg border p-4 space-y-3"
                      >
                        <div className="flex items-start gap-2">
                          <div className="flex-1 grid grid-cols-1 md:grid-cols-2 gap-3">
                            <div className="space-y-1.5">
                              <Label>Document Name</Label>
                              <Input
                                placeholder="e.g. Medical Certificate"
                                value={doc.name}
                                disabled={!canEdit}
                                onChange={(e) =>
                                  setDocumentReqs((prev) =>
                                    prev.map((d, i) =>
                                      i === idx
                                        ? { ...d, name: e.target.value }
                                        : d,
                                    ),
                                  )
                                }
                              />
                            </div>
                            <div className="space-y-1.5">
                              <Label>Notes / Instructions (optional)</Label>
                              <Input
                                placeholder="e.g. Bring original & 1 photocopy"
                                value={doc.notes || ''}
                                disabled={!canEdit}
                                onChange={(e) =>
                                  setDocumentReqs((prev) =>
                                    prev.map((d, i) =>
                                      i === idx
                                        ? { ...d, notes: e.target.value }
                                        : d,
                                    ),
                                  )
                                }
                              />
                            </div>
                          </div>
                          {canEdit && (
                            <Button
                              type="button"
                              size="icon"
                              variant="ghost"
                              className="mt-6 text-destructive"
                              onClick={() =>
                                setDocumentReqs((prev) =>
                                  prev.filter((_, i) => i !== idx),
                                )
                              }
                            >
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          )}
                        </div>
                        <AppliesToEditor
                          value={doc.appliesTo}
                          onChange={(appliesTo) =>
                            setDocumentReqs((prev) =>
                              prev.map((d, i) =>
                                i === idx ? { ...d, appliesTo } : d,
                              ),
                            )
                          }
                          courses={courses}
                          years={years}
                        />
                      </div>
                    ))
                  )}
                </CardContent>
              </Card>

              {(canEdit || (canDelete && reqData?.requirement)) && (
                <div className="flex flex-wrap items-center justify-between gap-3 pb-4">
                  <div>
                    {canDelete && reqData?.requirement && (
                      <AlertDialog>
                        <AlertDialogTrigger asChild>
                          <Button
                            type="button"
                            variant="destructive"
                            disabled={deleteRequirementMutation.isPending}
                          >
                            <Trash2 className="h-4 w-4 mr-2" />
                            Delete Requirements
                          </Button>
                        </AlertDialogTrigger>
                        <AlertDialogContent>
                          <AlertDialogHeader>
                            <AlertDialogTitle>
                              Delete enrollment requirements?
                            </AlertDialogTitle>
                            <AlertDialogDescription>
                              This will permanently delete the enrollment
                              requirements for{' '}
                              {formatTerm(
                                reqData.activeTerm.semester,
                                reqData.activeTerm.schoolYear,
                              )}{' '}
                              and all recorded attendance waivers for this term.
                            </AlertDialogDescription>
                          </AlertDialogHeader>
                          <AlertDialogFooter>
                            <AlertDialogCancel>Cancel</AlertDialogCancel>
                            <AlertDialogAction
                              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                              onClick={() => deleteRequirementMutation.mutate()}
                            >
                              {deleteRequirementMutation.isPending
                                ? 'Deleting...'
                                : 'Delete'}
                            </AlertDialogAction>
                          </AlertDialogFooter>
                        </AlertDialogContent>
                      </AlertDialog>
                    )}
                  </div>
                  {canEdit && (
                    <Button
                      onClick={handleSave}
                      disabled={saveMutation.isPending}
                      size="lg"
                    >
                      <Save className="h-4 w-4 mr-2" />
                      {saveMutation.isPending
                        ? 'Saving...'
                        : 'Save Enrollment Requirements'}
                    </Button>
                  )}
                </div>
              )}
            </>
          )}
        </TabsContent>
      </Tabs>

      {/* ── Student Detail Modal ───────────────────────────────────────────── */}
      <Dialog
        open={Boolean(selectedStudent)}
        onOpenChange={(open) => !open && setSelectedStudent(null)}
      >
        <DialogContent className="max-w-2xl max-h-[85vh] overflow-y-auto">
          {selectedStudent && (
            <>
              <DialogHeader>
                <DialogTitle className="flex items-center justify-between gap-2 pr-6">
                  <span>
                    {selectedStudent.student.lastname},{' '}
                    {selectedStudent.student.firstname}
                  </span>
                  {selectedStudent.eligible ? (
                    <Badge className="bg-emerald-600 text-white">
                      Eligible
                    </Badge>
                  ) : (
                    <Badge variant="destructive">Not Eligible</Badge>
                  )}
                </DialogTitle>
                <DialogDescription>
                  {selectedStudent.student.studentID} •{' '}
                  {selectedStudent.student.course} - Year{' '}
                  {selectedStudent.student.year}
                  {selectedStudent.student.section || ''}
                </DialogDescription>
              </DialogHeader>

              <div className="space-y-5">
                {/* Attendance */}
                <div className="space-y-2">
                  <h3 className="text-sm font-semibold flex items-center gap-2">
                    <CalendarCheck className="h-4 w-4" />
                    Attendance Requirements
                  </h3>
                  {selectedStudent.attendance.length === 0 ? (
                    <p className="text-sm text-muted-foreground">
                      None apply to this student.
                    </p>
                  ) : (
                    selectedStudent.attendance.map((item, idx) => (
                      <div
                        key={`${item.eventId}-${idx}`}
                        className="rounded-md border p-3 flex flex-wrap items-start justify-between gap-3"
                      >
                        <div className="space-y-1 min-w-0 flex-1">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-medium text-sm">
                              {item.eventTitle}
                            </span>
                            <span className="text-xs text-muted-foreground">
                              ({formatTerm(item.semester, item.schoolYear)})
                            </span>
                          </div>
                          {item.missingSessions.length > 0 &&
                            item.status === 'missing' && (
                              <p className="text-xs text-destructive">
                                Missing:{' '}
                                {item.missingSessions
                                  .map((s) => s.name)
                                  .join(', ')}
                              </p>
                            )}
                          {item.waiver && (
                            <p className="text-xs text-amber-600 dark:text-amber-400">
                              Workaround: {item.waiver.workaroundType}
                              {item.waiver.notes
                                ? ` (${item.waiver.notes})`
                                : ''}
                            </p>
                          )}
                        </div>

                        <div className="flex items-center gap-2">
                          {item.status === 'met' && (
                            <Badge className="bg-emerald-600 text-white">
                              Attended
                            </Badge>
                          )}
                          {item.status === 'waived' && (
                            <>
                              <Badge variant="secondary">Waived</Badge>
                              {canEdit && item.waiver && (
                                <Button
                                  size="sm"
                                  variant="ghost"
                                  className="h-7 text-xs text-destructive"
                                  disabled={removeWaiverMutation.isPending}
                                  onClick={() =>
                                    removeWaiverMutation.mutate(
                                      item.waiver!._id,
                                    )
                                  }
                                >
                                  Remove
                                </Button>
                              )}
                            </>
                          )}
                          {item.status === 'missing' && (
                            <>
                              <Badge variant="destructive">Missing</Badge>
                              {canEdit &&
                                item.allowWorkaround &&
                                eligibilityData?.requirementId && (
                                  <Button
                                    size="sm"
                                    variant="outline"
                                    className="h-7 text-xs"
                                    onClick={() => {
                                      setWaiverTarget({
                                        studentID:
                                          selectedStudent.student.studentID,
                                        studentName: `${selectedStudent.student.lastname}, ${selectedStudent.student.firstname}`,
                                        item,
                                      });
                                      setWaiverType(
                                        item.workaroundOptions[0] || '',
                                      );
                                      setWaiverNotes('');
                                    }}
                                  >
                                    Record Workaround
                                  </Button>
                                )}
                            </>
                          )}
                        </div>
                      </div>
                    ))
                  )}
                </div>

                {/* Payments */}
                <div className="space-y-2">
                  <h3 className="text-sm font-semibold flex items-center gap-2">
                    <Receipt className="h-4 w-4" />
                    Payment Requirements
                  </h3>
                  {selectedStudent.payments.length === 0 ? (
                    <p className="text-sm text-muted-foreground">
                      None apply to this student.
                    </p>
                  ) : (
                    selectedStudent.payments.map((item, idx) => (
                      <div
                        key={`${item.categoryId}-${idx}`}
                        className="rounded-md border p-3 flex flex-wrap items-center justify-between gap-2"
                      >
                        <div>
                          <p className="font-medium text-sm">
                            {item.categoryName}{' '}
                            <span className="text-xs font-normal text-muted-foreground">
                              ({formatTerm(item.semester, item.schoolYear)})
                            </span>
                          </p>
                          <p className="text-xs text-muted-foreground">
                            Paid ₱{item.amountPaid.toLocaleString()} / ₱
                            {item.requiredFee.toLocaleString()}
                            {item.remainingBalance > 0 &&
                              ` • Remaining: ₱${item.remainingBalance.toLocaleString()}`}
                          </p>
                        </div>
                        <Badge
                          className={
                            item.status === 'paid'
                              ? 'bg-emerald-600 text-white'
                              : ''
                          }
                          variant={
                            item.status === 'paid' ? 'default' : 'destructive'
                          }
                        >
                          {item.status === 'paid' ? 'Paid' : 'Unpaid'}
                        </Badge>
                      </div>
                    ))
                  )}
                </div>

                {/* Documents */}
                {selectedStudent.documents.length > 0 && (
                  <div className="space-y-2">
                    <h3 className="text-sm font-semibold flex items-center gap-2">
                      <FileText className="h-4 w-4" />
                      Documents to Bring (In Person)
                    </h3>
                    <ul className="list-disc pl-5 text-sm space-y-1">
                      {selectedStudent.documents.map((d, i) => (
                        <li key={i}>
                          <span className="font-medium">{d.name}</span>
                          {d.notes ? ` — ${d.notes}` : ''}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>

      {/* ── Record Workaround Dialog ───────────────────────────────────────── */}
      <Dialog
        open={Boolean(waiverTarget)}
        onOpenChange={(open) => !open && setWaiverTarget(null)}
      >
        <DialogContent>
          {waiverTarget && (
            <>
              <DialogHeader>
                <DialogTitle>Record Attendance Workaround</DialogTitle>
                <DialogDescription>
                  {waiverTarget.studentName} — {waiverTarget.item.eventTitle}
                </DialogDescription>
              </DialogHeader>

              <div className="space-y-3">
                {waiverTarget.item.workaroundOptions.length > 0 && (
                  <div className="space-y-1.5">
                    <Label>Allowed Options</Label>
                    <div className="flex flex-wrap gap-1.5">
                      {waiverTarget.item.workaroundOptions.map(
                        (opt, optIdx) => (
                          <Button
                            key={`${opt}-${optIdx}`}
                            type="button"
                            size="sm"
                            variant={waiverType === opt ? 'default' : 'outline'}
                            onClick={() => setWaiverType(opt)}
                          >
                            {opt}
                          </Button>
                        ),
                      )}
                    </div>
                  </div>
                )}
                <div className="space-y-1.5">
                  <Label htmlFor="waiver-type">Workaround Completed</Label>
                  <Input
                    id="waiver-type"
                    placeholder="e.g. Donation: 2 Ballpens"
                    value={waiverType}
                    onChange={(e) => setWaiverType(e.target.value)}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="waiver-notes">Notes (optional)</Label>
                  <Input
                    id="waiver-notes"
                    placeholder="e.g. Received by officer"
                    value={waiverNotes}
                    onChange={(e) => setWaiverNotes(e.target.value)}
                  />
                </div>
              </div>

              <DialogFooter>
                <Button variant="outline" onClick={() => setWaiverTarget(null)}>
                  Cancel
                </Button>
                <Button
                  disabled={
                    !waiverType.trim() ||
                    !eligibilityData?.requirementId ||
                    recordWaiverMutation.isPending
                  }
                  onClick={() =>
                    recordWaiverMutation.mutate({
                      enrollmentRequirementId: eligibilityData!.requirementId!,
                      studentID: waiverTarget.studentID,
                      eventId: waiverTarget.item.eventId,
                      workaroundType: waiverType.trim(),
                      notes: waiverNotes.trim() || undefined,
                    })
                  }
                >
                  Save Workaround
                </Button>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>
    </section>
  );
}
