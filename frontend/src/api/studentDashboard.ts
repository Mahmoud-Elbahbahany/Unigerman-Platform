import { useQuery } from '@tanstack/react-query';
import { apiClient, ApiError } from './client';

export interface SectionEnvelope<T> {
  data: T | null;
  error: string | null;
}

export interface StudentOrderSummary {
  id: string;
  reference: string;
  status: 'Draft' | 'Pending_Payment' | 'Paid' | 'Failed' | 'Expired' | 'Cancelled' | 'Refunded';
  total_egp: string;
  created_at: string;
  invoice_url: string | null;
  can_retry_payment: boolean;
}

export interface StudentVaultItem {
  document_type:
    | 'passport'
    | 'high_school_transcript'
    | 'language_certificate'
    | 'university_admission'
    | 'other';
  label_key: string;
  status: 'uploaded' | 'missing';
  uploaded_at: string | null;
  preview_url: string | null;
}

export interface StudentDocumentVaultSummary {
  completed_count: number;
  total_required: number;
  completeness_percent: number;
  items: StudentVaultItem[];
}

export interface StudentMilestoneItem {
  key: 'account_verified' | 'paid_order' | 'vault_complete' | 'advisor_review';
  status: 'completed' | 'current' | 'pending';
  advisory_key: string;
}

export interface StudentDashboardSummary {
  orders: SectionEnvelope<StudentOrderSummary[]>;
  document_vault: SectionEnvelope<StudentDocumentVaultSummary>;
  milestones: SectionEnvelope<StudentMilestoneItem[]>;
}

export class DashboardUnauthorizedError extends Error {
  constructor() {
    super('Session expired');
    this.name = 'DashboardUnauthorizedError';
  }
}

export async function fetchStudentDashboard(): Promise<StudentDashboardSummary> {
  try {
    return await apiClient<StudentDashboardSummary>('/student/dashboard/', {
      method: 'GET',
    });
  } catch (err) {
    if (err instanceof ApiError && err.status === 401) {
      throw new DashboardUnauthorizedError();
    }
    throw err;
  }
}

export function useStudentDashboard() {
  return useQuery<StudentDashboardSummary>({
    queryKey: ['student-dashboard'],
    queryFn: fetchStudentDashboard,
    staleTime: 30_000,
  });
}
