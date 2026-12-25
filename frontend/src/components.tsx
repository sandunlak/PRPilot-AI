import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import {
  ArrowUpRight,
  FileCode2,
  GitPullRequest,
  LoaderCircle,
  RefreshCw,
} from 'lucide-react'
import type {
  GitHubPullRequest,
  PullRequest,
  ReviewFinding,
  SecurityFinding,
} from './api'
import { formatDate } from './dateUtils'

export function PageHeading({
  eyebrow,
  title,
  description,
  action,
}: {
  eyebrow?: string
  title: string
  description?: string
  action?: ReactNode
}) {
  return (
    <div className="page-heading">
      <div>
        {eyebrow && <div className="eyebrow">{eyebrow}</div>}
        <h1>{title}</h1>
        {description && <p>{description}</p>}
      </div>
      {action && <div className="heading-action">{action}</div>}
    </div>
  )
}

export function Panel({
  title,
  description,
  action,
  children,
  className = '',
}: {
  title?: string
  description?: string
  action?: ReactNode
  children: ReactNode
  className?: string
}) {
  return (
    <section className={`panel ${className}`}>
      {(title || description || action) && (
        <div className="panel-heading">
          <div>
            {title && <h2>{title}</h2>}
            {description && <p>{description}</p>}
          </div>
          {action}
        </div>
      )}
      {children}
    </section>
  )
}

export function MetricCard({
  label,
  value,
  detail,
  icon,
  tone = 'blue',
}: {
  label: string
  value: number | string
  detail: string
  icon: ReactNode
  tone?: 'blue' | 'violet' | 'amber' | 'green'
}) {
  return (
    <div className={`metric-card metric-${tone}`}>
      <div className="metric-top">
        <span>{label}</span>
        <span className="metric-icon">{icon}</span>
      </div>
      <strong>{value}</strong>
      <small>{detail}</small>
    </div>
  )
}

export function SeverityBadge({ severity }: { severity?: string | null }) {
  const normalized = severity?.toLowerCase() || 'unknown'
  const label = normalized === 'unknown'
    ? 'Unknown'
    : normalized.charAt(0).toUpperCase() + normalized.slice(1)
  return <span className={`severity-badge severity-${normalized}`}>{label}</span>
}

export function StatusBadge({ status }: { status?: string | null }) {
  const normalized = status?.toLowerCase() || 'unknown'
  const label = normalized === 'unknown'
    ? 'Unknown'
    : normalized.charAt(0).toUpperCase() + normalized.slice(1)
  return <span className={`status-badge status-${normalized}`}>{label}</span>
}

export function LoadingState({ label = 'Loading data…' }: { label?: string }) {
  return (
    <div className="state-box" role="status">
      <LoaderCircle className="spin" size={20} />
      <span>{label}</span>
    </div>
  )
}

export function ErrorState({
  message,
  onRetry,
}: {
  message: string
  onRetry?: () => void
}) {
  return (
    <div className="state-box state-error" role="alert">
      <span>{message}</span>
      {onRetry && (
        <button className="button button-subtle button-small" onClick={onRetry}>
          <RefreshCw size={14} /> Retry
        </button>
      )}
    </div>
  )
}

export function EmptyState({
  title,
  message,
  icon = <GitPullRequest size={22} />,
}: {
  title: string
  message: string
  icon?: ReactNode
}) {
  return (
    <div className="empty-state">
      <span className="empty-icon">{icon}</span>
      <strong>{title}</strong>
      <p>{message}</p>
    </div>
  )
}

export function PullRequestTable({
  pulls,
  reviewBusy,
  onReview,
  showAuthor = true,
}: {
  pulls: GitHubPullRequest[]
  reviewBusy?: number | null
  onReview?: (pull: GitHubPullRequest) => void
  showAuthor?: boolean
}) {
  if (!pulls.length) {
    return (
      <EmptyState
        title="No pull requests found"
        message="There are no pull requests to display right now."
      />
    )
  }

  return (
    <div className="table-scroll">
      <table className="data-table">
        <thead>
          <tr>
            <th>Pull request</th>
            <th>Status</th>
            <th>Branches</th>
            {showAuthor && <th>Author</th>}
            <th>Created</th>
            <th aria-label="Actions" />
          </tr>
        </thead>
        <tbody>
          {pulls.map((pull) => (
            <tr key={pull.id}>
              <td>
                <Link className="pr-title-link" to={`/pulls/${pull.number}`}>
                  <span className="pr-number">#{pull.number}</span>
                  <strong>{pull.title}</strong>
                  {pull.draft && <span className="draft-label">Draft</span>}
                </Link>
              </td>
              <td><StatusBadge status={pull.state} /></td>
              <td>
                <div className="branch-pair">
                  <code>{pull.head.ref}</code><span>→</span><code>{pull.base.ref}</code>
                </div>
              </td>
              {showAuthor && (
                <td>
                  <span className="author-cell">
                    {pull.user?.avatar_url && <img src={pull.user.avatar_url} alt="" />}
                    {pull.user?.login ?? 'Unknown'}
                  </span>
                </td>
              )}
              <td className="muted-cell">{formatDate(pull.created_at)}</td>
              <td className="table-action">
                {onReview ? (
                  <button
                    className="button button-subtle button-small"
                    disabled={reviewBusy === pull.number}
                    onClick={() => onReview(pull)}
                  >
                    {reviewBusy === pull.number ? <LoaderCircle size={14} className="spin" /> : <FileCode2 size={14} />}
                    Review
                  </button>
                ) : (
                  <Link className="icon-link" to={`/pulls/${pull.number}`} aria-label={`Open pull request ${pull.number}`}>
                    <ArrowUpRight size={16} />
                  </Link>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

export function FindingCard({
  finding,
}: {
  finding: ReviewFinding | SecurityFinding
}) {
  const aiFinding = 'explanation' in finding
  const severity = finding.severity
  const filename = finding.filename ?? 'Unknown file'
  const message = aiFinding
    ? finding.explanation
    : finding.issue_text ?? finding.test_name ?? 'Security issue reported by the scanner.'
  const evidence = finding.evidence ?? ('code' in finding ? finding.code : undefined)

  return (
    <article className="finding-card">
      <div className="finding-topline">
        <SeverityBadge severity={severity} />
        <code className="file-path">{filename}{'line_number' in finding && finding.line_number ? `:${finding.line_number}` : ''}</code>
        {!aiFinding && finding.confidence && (
          <span className="confidence-label">{finding.confidence} confidence</span>
        )}
      </div>
      <p className="finding-message">{message}</p>
      {evidence && <pre className="code-evidence"><code>{evidence}</code></pre>}
      {aiFinding && finding.suggested_fix && (
        <div className="suggested-fix">
          <span>Suggested fix</span>
          <p>{finding.suggested_fix}</p>
        </div>
      )}
      {!aiFinding && finding.test_id && <span className="finding-test">{finding.test_id}</span>}
    </article>
  )
}

export function PullMeta({ pull }: { pull: PullRequest }) {
  return (
    <div className="pull-meta">
      <span>{pull.repository}</span>
      <span>#{pull.pr_number}</span>
      <StatusBadge status={pull.status} />
    </div>
  )
}
