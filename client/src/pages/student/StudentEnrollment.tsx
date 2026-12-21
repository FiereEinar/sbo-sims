import { useQuery } from '@tanstack/react-query';
import { getStudentPortalEnrollment } from '@/api/enrollment';
import { QUERY_KEYS } from '@/constants';
import { useUserStore } from '@/store/user';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import {
  CalendarCheck,
  CheckCircle2,
  FileText,
  GraduationCap,
  Info,
  Receipt,
  XCircle,
} from 'lucide-react';

function formatTerm(semester?: string, schoolYear?: string) {
  if (!semester || !schoolYear) return '';
  const semLabel = semester === '1' ? '1st Sem' : '2nd Sem';
  const yr = /^\d{4}$/.test(schoolYear)
    ? `${schoolYear}-${Number(schoolYear) + 1}`
    : schoolYear;
  return `${semLabel}, SY ${yr}`;
}

export default function StudentEnrollment() {
  const user = useUserStore((s) => s.user);
  const termKey = `${user?.activeSemDB || '1'}-${user?.activeSchoolYearDB || ''}`;

  const { data, isLoading, isError } = useQuery({
    queryKey: [QUERY_KEYS.STUDENT_ENROLLMENT, termKey],
    queryFn: getStudentPortalEnrollment,
  });

  return (
    <section className="h-[calc(100dvh-64px)] overflow-y-auto p-4 md:p-6 space-y-6">
      <div>
        <h1 className="text-2xl font-bold flex items-center gap-2">
          <GraduationCap className="h-6 w-6" />
          Enrollment Eligibility
        </h1>
        <p className="text-sm text-muted-foreground">
          Check your enrollment requirements, fee balances, attendance status,
          and documents to bring in person.
        </p>
      </div>

      {isLoading ? (
        <div className="space-y-4">
          <Skeleton className="h-44 w-full" />
          <Skeleton className="h-44 w-full" />
        </div>
      ) : isError ? (
        <Card>
          <CardContent className="py-10 text-center text-destructive">
            Unable to load enrollment requirements. Please try again later.
          </CardContent>
        </Card>
      ) : !data?.organizations.length ? (
        <Card>
          <CardContent className="py-10 text-center text-muted-foreground">
            You are not currently enrolled in any organization records.
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-5">
          {data.organizations.map((orgEntry) => {
            const elig = orgEntry.eligibility;
            return (
              <Card key={orgEntry.organization._id}>
                <CardHeader className="flex flex-wrap flex-row items-start justify-between gap-3">
                  <div>
                    <CardTitle className="text-lg">
                      {orgEntry.organization.name}
                    </CardTitle>
                    {orgEntry.configured && orgEntry.requirementTerm && (
                      <p className="text-xs text-muted-foreground mt-1">
                        {orgEntry.title ? `${orgEntry.title} • ` : ''}
                        For{' '}
                        {formatTerm(
                          orgEntry.requirementTerm.semester,
                          orgEntry.requirementTerm.schoolYear,
                        )}
                      </p>
                    )}
                  </div>

                  {!orgEntry.configured ? (
                    <Badge variant="secondary">Not Yet Published</Badge>
                  ) : elig?.eligible ? (
                    <Badge className="bg-emerald-600 hover:bg-emerald-600 text-white gap-1">
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Eligible for Enrollment
                    </Badge>
                  ) : (
                    <Badge variant="destructive" className="gap-1">
                      <XCircle className="h-3.5 w-3.5" />
                      Not Eligible ({elig?.missingCount || 0} missing)
                    </Badge>
                  )}
                </CardHeader>

                <CardContent className="space-y-5">
                  {!orgEntry.configured || !elig ? (
                    <p className="text-sm text-muted-foreground flex items-center gap-2">
                      <Info className="h-4 w-4" />
                      Your organization has not published enrollment requirements
                      yet.
                    </p>
                  ) : (
                    <>
                      {/* Payments */}
                      <div className="space-y-2">
                        <h3 className="text-sm font-semibold flex items-center gap-2">
                          <Receipt className="h-4 w-4" />
                          Required Payments
                        </h3>
                        {elig.payments.length === 0 ? (
                          <p className="text-sm text-muted-foreground">
                            No payment requirements apply to your course/year.
                          </p>
                        ) : (
                          <div className="space-y-2">
                            {elig.payments.map((p, idx) => (
                              <div
                                key={`${p.categoryId}-${idx}`}
                                className="rounded-md border p-3 flex flex-wrap items-center justify-between gap-2"
                              >
                                <div>
                                  <p className="text-sm font-medium">
                                    {p.categoryName}{' '}
                                    <span className="text-xs font-normal text-muted-foreground">
                                      ({formatTerm(p.semester, p.schoolYear)})
                                    </span>
                                  </p>
                                  <p className="text-xs text-muted-foreground">
                                    Paid ₱{p.amountPaid.toLocaleString()} / ₱
                                    {p.requiredFee.toLocaleString()}
                                    {p.remainingBalance > 0 &&
                                      ` • Balance: ₱${p.remainingBalance.toLocaleString()}`}
                                  </p>
                                </div>
                                <Badge
                                  className={
                                    p.status === 'paid'
                                      ? 'bg-emerald-600 text-white'
                                      : ''
                                  }
                                  variant={
                                    p.status === 'paid'
                                      ? 'default'
                                      : 'destructive'
                                  }
                                >
                                  {p.status === 'paid' ? 'Paid' : 'Unpaid'}
                                </Badge>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>

                      {/* Attendance */}
                      <div className="space-y-2">
                        <h3 className="text-sm font-semibold flex items-center gap-2">
                          <CalendarCheck className="h-4 w-4" />
                          Required Event Attendance
                        </h3>
                        {elig.attendance.length === 0 ? (
                          <p className="text-sm text-muted-foreground">
                            No attendance requirements apply to your
                            course/year.
                          </p>
                        ) : (
                          <div className="space-y-2">
                            {elig.attendance.map((a, idx) => (
                              <div
                                key={`${a.eventId}-${idx}`}
                                className="rounded-md border p-3 flex flex-wrap items-start justify-between gap-2"
                              >
                                <div className="space-y-1">
                                  <p className="text-sm font-medium">
                                    {a.eventTitle}{' '}
                                    <span className="text-xs font-normal text-muted-foreground">
                                      ({formatTerm(a.semester, a.schoolYear)})
                                    </span>
                                  </p>
                                  {a.status === 'missing' &&
                                    a.missingSessions.length > 0 && (
                                      <p className="text-xs text-destructive">
                                        Missing session(s):{' '}
                                        {a.missingSessions
                                          .map((s) => s.name)
                                          .join(', ')}
                                      </p>
                                    )}
                                  {a.status === 'waived' && a.waiver && (
                                    <p className="text-xs text-amber-600 dark:text-amber-400">
                                      Cleared via workaround:{' '}
                                      {a.waiver.workaroundType}
                                    </p>
                                  )}
                                  {a.status === 'missing' &&
                                    a.allowWorkaround &&
                                    a.workaroundOptions.length > 0 && (
                                      <p className="text-xs text-muted-foreground">
                                        Allowed alternatives:{' '}
                                        {a.workaroundOptions.join(' • ')}
                                      </p>
                                    )}
                                </div>

                                {a.status === 'met' ? (
                                  <Badge className="bg-emerald-600 text-white">
                                    Attended
                                  </Badge>
                                ) : a.status === 'waived' ? (
                                  <Badge variant="secondary">Waived</Badge>
                                ) : (
                                  <Badge variant="destructive">Missing</Badge>
                                )}
                              </div>
                            ))}
                          </div>
                        )}
                      </div>

                      {/* Documents to bring */}
                      {elig.documents.length > 0 && (
                        <div className="space-y-2 rounded-lg border bg-muted/30 p-3">
                          <h3 className="text-sm font-semibold flex items-center gap-2">
                            <FileText className="h-4 w-4" />
                            Documents to Bring Upon Enrolling
                          </h3>
                          <p className="text-xs text-muted-foreground">
                            Reminder: submit these physical documents in person.
                            No upload is needed here.
                          </p>
                          <ul className="list-disc pl-5 text-sm space-y-1">
                            {elig.documents.map((doc, idx) => (
                              <li key={idx}>
                                <span className="font-medium">{doc.name}</span>
                                {doc.notes ? ` — ${doc.notes}` : ''}
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}
                    </>
                  )}
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </section>
  );
}
