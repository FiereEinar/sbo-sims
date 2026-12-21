import { useState } from 'react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { EnrollmentAppliesTo } from '@/types/enrollment';
import { Plus, X } from 'lucide-react';

interface AppliesToEditorProps {
  value: EnrollmentAppliesTo;
  onChange: (next: EnrollmentAppliesTo) => void;
  courses: string[];
  years: number[];
}

export function formatAppliesToSummary(appliesTo: EnrollmentAppliesTo): string {
  const parts: string[] = [];
  if (appliesTo.courses.length === 0 && appliesTo.years.length === 0) {
    parts.push('All students');
  } else {
    if (appliesTo.years.length > 0) {
      parts.push(
        `Year ${[...appliesTo.years].sort((a, b) => a - b).join(', ')}`,
      );
    }
    if (appliesTo.courses.length > 0) {
      parts.push(appliesTo.courses.join(', '));
    }
  }
  if (appliesTo.exclude.length > 0) {
    const excl = appliesTo.exclude
      .map((r) => {
        if (r.course && r.year !== undefined) return `Yr ${r.year} ${r.course}`;
        if (r.course) return r.course;
        if (r.year !== undefined) return `Yr ${r.year}`;
        return '';
      })
      .filter(Boolean)
      .join(', ');
    if (excl) parts.push(`except ${excl}`);
  }
  return parts.join(' • ');
}

export default function AppliesToEditor({
  value,
  onChange,
  courses,
  years,
}: AppliesToEditorProps) {
  const [excludeCourse, setExcludeCourse] = useState<string>('__any__');
  const [excludeYear, setExcludeYear] = useState<string>('__any__');

  const availableYears = years.length > 0 ? years : [1, 2, 3, 4];

  const toggleCourse = (course: string) => {
    const exists = value.courses.includes(course);
    onChange({
      ...value,
      courses: exists
        ? value.courses.filter((c) => c !== course)
        : [...value.courses, course],
    });
  };

  const toggleYear = (year: number) => {
    const exists = value.years.includes(year);
    onChange({
      ...value,
      years: exists
        ? value.years.filter((y) => y !== year)
        : [...value.years, year],
    });
  };

  const addExclusion = () => {
    const course = excludeCourse === '__any__' ? undefined : excludeCourse;
    const year = excludeYear === '__any__' ? undefined : Number(excludeYear);
    if (!course && year === undefined) return;

    const duplicate = value.exclude.some(
      (r) => r.course === course && r.year === year,
    );
    if (duplicate) return;

    onChange({
      ...value,
      exclude: [...value.exclude, { ...(course ? { course } : {}), ...(year !== undefined ? { year } : {}) }],
    });
    setExcludeCourse('__any__');
    setExcludeYear('__any__');
  };

  const removeExclusion = (index: number) => {
    onChange({
      ...value,
      exclude: value.exclude.filter((_, i) => i !== index),
    });
  };

  return (
    <div className="rounded-lg border bg-muted/20 p-3 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Label className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
          Applies To
        </Label>
        <span className="text-xs text-muted-foreground">
          {formatAppliesToSummary(value)}
        </span>
      </div>

      {/* Years */}
      <div className="space-y-1.5">
        <p className="text-xs text-muted-foreground">
          Year Levels (leave unselected for all)
        </p>
        <div className="flex flex-wrap gap-1.5">
          {availableYears.map((y) => {
            const active = value.years.includes(y);
            return (
              <Button
                key={y}
                type="button"
                size="sm"
                variant={active ? 'default' : 'outline'}
                className="h-7 px-2.5 text-xs"
                onClick={() => toggleYear(y)}
              >
                Year {y}
              </Button>
            );
          })}
        </div>
      </div>

      {/* Courses */}
      <div className="space-y-1.5">
        <p className="text-xs text-muted-foreground">
          Courses (leave unselected for all)
        </p>
        {courses.length === 0 ? (
          <p className="text-xs italic text-muted-foreground">
            No courses found yet in student records.
          </p>
        ) : (
          <div className="flex flex-wrap gap-1.5">
            {courses.map((c) => {
              const active = value.courses.includes(c);
              return (
                <Button
                  key={c}
                  type="button"
                  size="sm"
                  variant={active ? 'default' : 'outline'}
                  className="h-7 px-2.5 text-xs"
                  onClick={() => toggleCourse(c)}
                >
                  {c}
                </Button>
              );
            })}
          </div>
        )}
      </div>

      {/* Exclusions */}
      <div className="space-y-1.5 pt-1 border-t border-border/50">
        <p className="text-xs text-muted-foreground">
          Exceptions (e.g. exclude 4th Year BSET)
        </p>
        <div className="flex flex-wrap items-center gap-2">
          <Select value={excludeYear} onValueChange={setExcludeYear}>
            <SelectTrigger className="h-8 w-[125px] text-xs">
              <SelectValue placeholder="Any year" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="__any__">Any year</SelectItem>
              {availableYears.map((y) => (
                <SelectItem key={y} value={String(y)}>
                  Year {y}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Select value={excludeCourse} onValueChange={setExcludeCourse}>
            <SelectTrigger className="h-8 w-[140px] text-xs">
              <SelectValue placeholder="Any course" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="__any__">Any course</SelectItem>
              {courses.map((c) => (
                <SelectItem key={c} value={c}>
                  {c}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Button
            type="button"
            size="sm"
            variant="secondary"
            className="h-8 text-xs"
            onClick={addExclusion}
            disabled={excludeCourse === '__any__' && excludeYear === '__any__'}
          >
            <Plus className="h-3.5 w-3.5 mr-1" />
            Exclude
          </Button>
        </div>

        {value.exclude.length > 0 && (
          <div className="flex flex-wrap gap-1.5 pt-1">
            {value.exclude.map((rule, idx) => {
              const label =
                rule.course && rule.year !== undefined
                  ? `Except Yr ${rule.year} ${rule.course}`
                  : rule.course
                    ? `Except ${rule.course}`
                    : `Except Yr ${rule.year}`;
              return (
                <Badge
                  key={`${rule.course || 'any'}-${rule.year ?? 'any'}-${idx}`}
                  variant="destructive"
                  className="text-xs font-normal gap-1 pr-1"
                >
                  {label}
                  <button
                    type="button"
                    onClick={() => removeExclusion(idx)}
                    className="rounded-full hover:bg-black/20 p-0.5"
                    aria-label={`Remove ${label}`}
                  >
                    <X className="h-3 w-3" />
                  </button>
                </Badge>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
