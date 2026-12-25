import axios from 'axios'

export const API_BASE_URL = (
  import.meta.env.VITE_API_BASE_URL ?? ''
).replace(/\/$/, '')

const api = axios.create({
  baseURL: API_BASE_URL,
  headers: { Accept: 'application/json' },
  timeout: 30_000,
})

export interface SeverityCounts {
  high: number
  medium: number
  low: number
}

export interface DashboardData {
  total_pull_requests: number
  analyzed_pull_requests: number
  ai_findings: number
  security_findings: number
  total_findings: number
  severity_statistics: SeverityCounts
  ai_severity_statistics: SeverityCounts
  security_severity_statistics: SeverityCounts
  failed_builds: number
  status: string
}

export interface PullRequest {
  id: number
  repository: string
  pr_number: number
  title: string | null
  source_branch: string | null
  target_branch: string | null
  status: string | null
  head_sha: string | null
  created_at: string | null
}

export interface RecentPullsResponse {
  total: number
  pull_requests: PullRequest[]
}

export interface GitHubPullRequest {
  id: number
  number: number
  title: string
  state: string
  draft?: boolean
  html_url: string
  created_at: string
  user?: { login: string; avatar_url?: string }
  head: { ref: string; sha: string }
  base: { ref: string }
}

export interface GitHubPullsResponse {
  repository: string
  total_pull_requests: number
  pull_requests: GitHubPullRequest[]
}

export interface ReviewFinding {
  id?: number
  severity: string
  filename: string
  evidence: string
  explanation: string
  suggested_fix: string
}

export interface ReviewRecord {
  review_id: number
  summary: string | null
  overall_assessment: string | null
  model: string | null
  created_at: string | null
  findings: ReviewFinding[]
}

export interface SecurityFinding {
  id?: number
  test_id?: string | null
  test_name?: string
  severity?: string | null
  confidence?: string | null
  filename?: string | null
  line_number?: number | null
  issue_text?: string | null
  evidence?: string | null
  code?: string
}

export interface PullRequestDetailsResponse {
  status: string
  pull_request: PullRequest
  latest_review: ReviewRecord | null
  review_history: ReviewRecord[]
  security_findings: SecurityFinding[]
  statistics: {
    total_reviews: number
    total_ai_findings: number
    total_security_findings: number
  }
}

export interface ChangedFile {
  filename: string
  status: string
  additions: number
  deletions: number
  patch?: string | null
}

export interface PullFilesResponse {
  pull_request_number: number
  total_files: number
  files: ChangedFile[]
}

export interface SecurityScanResponse {
  pull_request_number: number
  commit_sha: string
  scanned_python_files: number
  total_findings: number
  findings: SecurityFinding[]
}

export interface ReviewResponse {
  repository: string
  pull_request_number: number
  database_pull_request_id: number
  total_files: number
  ai_review: {
    summary: string
    findings: ReviewFinding[]
    overall_assessment: string
  }
  security_scan: SecurityScanResponse
  database: {
    review_id: number
    saved_ai_findings: number
    saved_security_findings: number
    status: string
  }
  model: string
}

export const getDashboard = async () =>
  (await api.get<DashboardData>('/api/v1/dashboard')).data

export const getRecentPulls = async () =>
  (await api.get<RecentPullsResponse>('/api/v1/dashboard/recent-pulls')).data

export const getGitHubPulls = async () =>
  (await api.get<GitHubPullsResponse>('/api/v1/github/pulls')).data

export const getPullDetails = async (pullNumber: number) =>
  (await api.get<PullRequestDetailsResponse>(
    `/api/v1/dashboard/pulls/${pullNumber}`,
  )).data

export const getPullFiles = async (pullNumber: number) =>
  (await api.get<PullFilesResponse>(
    `/api/v1/github/pulls/${pullNumber}/files`,
  )).data

export const reviewPull = async (pullNumber: number) =>
  (await api.post<ReviewResponse>(
    `/api/v1/github/pulls/${pullNumber}/review`,
  )).data

export const scanPullSecurity = async (pullNumber: number) =>
  (await api.get<SecurityScanResponse>(
    `/api/v1/github/pulls/${pullNumber}/security-scan`,
  )).data

export function getErrorMessage(error: unknown): string {
  if (axios.isAxiosError(error)) {
    const detail = error.response?.data?.detail
    if (typeof detail === 'string') return detail
    if (error.code === 'ECONNABORTED') return 'The request timed out. Please try again.'
    if (!error.response) {
      return API_BASE_URL
        ? `Cannot reach the backend at ${API_BASE_URL}.`
        : 'Cannot reach the backend through the local development proxy.'
    }
    return `Backend request failed (${error.response.status}).`
  }
  return error instanceof Error ? error.message : 'An unexpected error occurred.'
}
