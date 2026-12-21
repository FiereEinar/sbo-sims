import axiosInstance from './axiosInstance';
import studentAxiosInstance from './studentAxiosInstance';
import {
  EnrollmentEligibilityResponse,
  EnrollmentOptionsResponse,
  EnrollmentRequirementDoc,
  EnrollmentRequirementPayload,
  EnrollmentTermRef,
  StudentPortalEnrollmentResponse,
} from '@/types/enrollment';

export async function getEnrollmentOptions(): Promise<EnrollmentOptionsResponse> {
  const { data } = await axiosInstance.get('/enrollment/options');
  return data.data;
}

export async function getEnrollmentRequirement(): Promise<{
  requirement: EnrollmentRequirementDoc | null;
  activeTerm: EnrollmentTermRef;
  resolvedSourceTerm: EnrollmentTermRef;
}> {
  const { data } = await axiosInstance.get('/enrollment/requirement');
  return data.data;
}

export async function saveEnrollmentRequirement(
  payload: EnrollmentRequirementPayload,
): Promise<{
  requirement: EnrollmentRequirementDoc;
  resolvedSourceTerm: EnrollmentTermRef;
}> {
  const { data } = await axiosInstance.put('/enrollment/requirement', payload);
  return data.data;
}

export async function deleteEnrollmentRequirement() {
  const { data } = await axiosInstance.delete('/enrollment/requirement');
  return data;
}

export async function getEnrollmentEligibility(params: {
  page?: number;
  limit?: number;
  search?: string;
  course?: string;
  year?: string;
  status?: string;
}): Promise<EnrollmentEligibilityResponse> {
  const { data } = await axiosInstance.get('/enrollment/eligibility', {
    params,
  });
  return data.data;
}

export async function recordEnrollmentWaiver(payload: {
  enrollmentRequirementId: string;
  studentID: string;
  eventId: string;
  workaroundType: string;
  notes?: string;
}) {
  const { data } = await axiosInstance.post('/enrollment/waiver', payload);
  return data.data;
}

export async function deleteEnrollmentWaiver(waiverId: string) {
  const { data } = await axiosInstance.delete(`/enrollment/waiver/${waiverId}`);
  return data;
}

export async function getStudentPortalEnrollment(): Promise<StudentPortalEnrollmentResponse> {
  const { data } = await studentAxiosInstance.get('/student-portal/enrollment');
  return data.data;
}
