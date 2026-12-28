import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  Activity,
  AlertCircle,
  AlertTriangle,
  ArrowRight,
  BarChart3,
  CheckCircle2,
  CircleHelp,
  Clock3,
  Code2,
  FileCode2,
  GitBranch,
  GitPullRequest,
  LayoutDashboard,
  Menu,
  Search,
  Settings2,
  Shield,
  ShieldAlert,
  Sparkles,
} from 'lucide-react'
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import {
  BrowserRouter,
  Link,
  NavLink,
  Outlet,
  Route,
  Routes,
  useLocation,
  useNavigate,
  useParams,
} from 'react-router-dom'
import {
  API_BASE_URL,
  getDashboard,
  getErrorMessage,
  getGitHubPulls,
  getPullDetails,
  getPullFiles,
  getRecentPulls,
  reviewPull,
  scanPullSecurity,
} from './api'
import type {
  DashboardData,
  GitHubPullRequest,
  PullRequestDetailsResponse,
  RecentPullsResponse,
  SecurityFinding,
  SecurityScanResponse,
} from './api'
import {
  EmptyState,
  ErrorState,
  FindingCard,
  LoadingState,
  MetricCard,
  PageHeading,
  Panel,
  PullRequestTable,
  StatusBadge,
} from './components'
import { formatDate, formatRelativeDate } from './dateUtils'
import './App.css'

const navigation = [
  { label: 'Dashboard', path: '/', icon: LayoutDashboard },
  { label: 'Pull Requests', path: '/pulls', icon: GitPullRequest },
  { label: 'AI Review', path: '/ai-review', icon: Sparkles },
  { label: 'Security', path: '/security', icon: Shield },
]

function AppLayout() {
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const location = useLocation()
  const title = navigation.find(({ path }) => path === location.pathname)?.label
    ?? (location.pathname.startsWith('/pulls/') ? 'Pull request details' : 'Settings')

  return (
    <div className="app-shell">
      {sidebarOpen && <button className="sidebar-backdrop" aria-label="Close navigation" onClick={() => setSidebarOpen(false)} />}
      <aside className={`sidebar ${sidebarOpen ? 'sidebar-open' : ''}`}>
        <Link to="/" className="brand" onClick={() => setSidebarOpen(false)}>
          <span className="brand-mark"><Code2 size={19} /></span>
          <span>PR<span className="brand-accent">Pilot</span><small>AI CODE INTELLIGENCE</small></span>
        </Link>
        <div className="sidebar-workspace">
          <div className="workspace-avatar">P</div>
          <span><strong>PRPilot-AI</strong><small>Repository workspace</small></span>
        </div>
        <div className="nav-caption">WORKSPACE</div>
        <nav className="main-nav" aria-label="Main navigation">
          {navigation.map(({ label, path, icon: Icon }) => (
            <NavLink key={path} to={path} end={path === '/'} onClick={() => setSidebarOpen(false)} className={({ isActive }) => `nav-link ${isActive ? 'nav-active' : ''}`}>
              <Icon size={17} strokeWidth={1.8} /><span>{label}</span>
            </NavLink>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <div className="sidebar-tip">
            <div className="tip-icon"><CircleHelp size={17} /></div>
            <strong>Need a hand?</strong>
            <p>Review your code with confidence.</p>
            <a href="https://github.com/sandunlak/PRPilot-AI" target="_blank" rel="noreferrer">View project <ArrowRight size={13} /></a>
          </div>
          <NavLink to="/settings" onClick={() => setSidebarOpen(false)} className={({ isActive }) => `nav-link settings-link ${isActive ? 'nav-active' : ''}`}>
            <Settings2 size={17} /><span>Settings</span>
          </NavLink>
          <div className="profile-row">
            <div className="profile-avatar">P</div>
            <span><strong>Developer</strong><small>Workspace member</small></span>
          </div>
        </div>
      </aside>

      <div className="main-area">
        <header className="topbar">
          <button className="mobile-menu icon-button" aria-label="Open navigation" onClick={() => setSidebarOpen(true)}><Menu size={19} /></button>
          <div className="breadcrumbs"><span>Workspace</span><span className="crumb-slash">/</span><strong>{title}</strong></div>
          <div className="topbar-right">
            <span className="repo-indicator">GitHub</span>
            <span className="topbar-divider" />
            <Link to="/settings" className="topbar-settings" aria-label="Settings"><Settings2 size={18} /></Link>
          </div>
        </header>
        <main className="page-content"><Outlet /></main>
        <footer className="app-footer"><span>PRPilot AI</span><span>AI-powered code review workspace</span></footer>
      </div>
    </div>
  )
}

function DashboardPage() {
  const [dashboard, setDashboard] = useState<DashboardData | null>(null)
  const [recent, setRecent] = useState<RecentPullsResponse | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const requestId = useRef(0)

  const fetchDashboardData = useCallback(
    () => Promise.all([getDashboard(), getRecentPulls()]),
    [],
  )

  const load = useCallback(async () => {
    const currentRequest = ++requestId.current
    try {
      const [overview, pulls] = await fetchDashboardData()
      if (currentRequest !== requestId.current) return
      setDashboard(overview)
      setRecent(pulls)
    } catch (requestError) {
      if (currentRequest !== requestId.current) return
      setError(getErrorMessage(requestError))
    } finally {
      if (currentRequest === requestId.current) setLoading(false)
    }
  }, [fetchDashboardData])

  const refresh = useCallback(() => {
    setLoading(true)
    setError('')
    void load()
  }, [load])

  useEffect(() => {
    let active = true
    const currentRequest = ++requestId.current

    const initialize = async () => {
      try {
        const [overview, pulls] = await fetchDashboardData()
        if (!active || currentRequest !== requestId.current) return
        setDashboard(overview)
        setRecent(pulls)
      } catch (requestError) {
        if (!active || currentRequest !== requestId.current) return
        setError(getErrorMessage(requestError))
      } finally {
        if (active && currentRequest === requestId.current) setLoading(false)
      }
    }

    void initialize()
    return () => {
      active = false
      requestId.current += 1
    }
  }, [fetchDashboardData])

  const activityData = useMemo(() => {
    const counts = new Map<string, number>()
    for (const pull of recent?.pull_requests ?? []) {
      if (!pull.created_at) continue
      const date = new Date(pull.created_at)
      if (Number.isNaN(date.getTime())) continue
      const key = date.toISOString().slice(0, 10)
      counts.set(key, (counts.get(key) ?? 0) + 1)
    }
    return Array.from(counts)
      .sort(([first], [second]) => first.localeCompare(second))
      .map(([day, pullRequests]) => ({
        date: new Date(`${day}T00:00:00`).toLocaleDateString(undefined, { month: 'short', day: 'numeric' }),
        pullRequests,
      }))
  }, [recent])

  const severityData = dashboard
    ? [
        { severity: 'High', findings: dashboard.severity_statistics.high, color: '#fb7185' },
        { severity: 'Medium', findings: dashboard.severity_statistics.medium, color: '#fbbf24' },
        { severity: 'Low', findings: dashboard.severity_statistics.low, color: '#60a5fa' },
      ]
    : []

  return (
    <>
      <PageHeading
        eyebrow="OVERVIEW"
        title="Dashboard"
        description="A clear view of your repository’s code health and review activity."
        action={<button className="button button-subtle" onClick={refresh} disabled={loading}><Activity size={15} /> Refresh</button>}
      />
      {error && <ErrorState message={error} onRetry={refresh} />}
      {loading && !dashboard ? <LoadingState label="Loading repository insights…" /> : dashboard && (
        <>
          <div className="metric-grid">
            <MetricCard label="Total pull requests" value={dashboard.total_pull_requests} detail={`${dashboard.analyzed_pull_requests} reviewed by PRPilot`} icon={<GitPullRequest size={17} />} tone="blue" />
            <MetricCard label="AI findings" value={dashboard.ai_findings} detail="Across completed AI reviews" icon={<Sparkles size={17} />} tone="violet" />
            <MetricCard label="Security findings" value={dashboard.security_findings} detail="Reported by Bandit scans" icon={<ShieldAlert size={17} />} tone="amber" />
            <MetricCard label="Total findings" value={dashboard.total_findings} detail={`${dashboard.status === 'operational' ? 'Analysis service operational' : dashboard.status}`} icon={<AlertTriangle size={17} />} tone="green" />
          </div>
          <div className="dashboard-chart-grid">
            <Panel title="Pull request activity" description="Record dates for the latest pull requests returned by the backend" action={<span className="panel-period"><Activity size={13} /> Latest activity</span>}>
              {activityData.length ? (
                <div className="chart-area">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={activityData} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
                      <CartesianGrid stroke="#202a3b" strokeDasharray="3 5" vertical={false} />
                      <XAxis dataKey="date" tickLine={false} axisLine={false} tick={{ fill: '#8290a5', fontSize: 11 }} />
                      <YAxis allowDecimals={false} tickLine={false} axisLine={false} tick={{ fill: '#8290a5', fontSize: 11 }} />
                      <Tooltip cursor={{ fill: '#182336' }} contentStyle={{ background: '#111a2a', border: '1px solid #283449', borderRadius: 9, color: '#e5eaf2' }} />
                      <Bar dataKey="pullRequests" name="Pull requests" fill="#6d8dff" radius={[4, 4, 0, 0]} maxBarSize={40} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              ) : <EmptyState title="No activity to chart" message="The backend has not returned dated pull request records yet." icon={<BarChart3 size={22} />} />}
            </Panel>
            <Panel title="Findings by severity" description="Combined AI review and Bandit totals">
              <div className="severity-chart">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={severityData} layout="vertical" margin={{ top: 8, right: 22, left: 0, bottom: 0 }}>
                    <CartesianGrid stroke="#202a3b" strokeDasharray="3 5" horizontal={false} />
                    <XAxis type="number" allowDecimals={false} tickLine={false} axisLine={false} tick={{ fill: '#8290a5', fontSize: 11 }} />
                    <YAxis type="category" dataKey="severity" tickLine={false} axisLine={false} tick={{ fill: '#b5c0d0', fontSize: 12 }} width={68} />
                    <Tooltip cursor={{ fill: '#182336' }} contentStyle={{ background: '#111a2a', border: '1px solid #283449', borderRadius: 9, color: '#e5eaf2' }} />
                    <Bar dataKey="findings" name="Findings" radius={[0, 4, 4, 0]} maxBarSize={22}>
                      {severityData.map((item) => <Cell key={item.severity} fill={item.color} />)}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
              <div className="severity-legend">
                <span><i className="legend-dot dot-high" />High</span>
                <span><i className="legend-dot dot-medium" />Medium</span>
                <span><i className="legend-dot dot-low" />Low</span>
              </div>
                <p className="chart-footnote">The dashboard API does not include Critical severity counts.</p>
            </Panel>
          </div>
          <Panel title="Recent pull requests" description="Latest PRs saved in the analysis database" action={<Link className="text-link" to="/pulls">All pull requests <ArrowRight size={14} /></Link>}>
            {recent?.pull_requests.length ? (
              <div className="recent-list">
                {recent.pull_requests.map((pull) => (
                  <Link to={`/pulls/${pull.pr_number}`} className="recent-row" key={pull.id}>
                    <span className="recent-icon"><GitPullRequest size={16} /></span>
                            <span className="recent-main"><strong>{pull.title || `Pull request #${pull.pr_number}`}</strong><small>{pull.repository} <span>·</span> {pull.source_branch ?? 'unknown'} → {pull.target_branch ?? 'unknown'}</small></span>
                    <StatusBadge status={pull.status} />
                    <span className="recent-date">{formatRelativeDate(pull.created_at)}</span>
                    <ArrowRight size={15} className="recent-arrow" />
                  </Link>
                ))}
              </div>
            ) : <EmptyState title="No analyzed pull requests yet" message="Run a review on a pull request to see it appear here." />}
          </Panel>
        </>
      )}
    </>
  )
}

function PullRequestsPage() {
  const [pulls, setPulls] = useState<GitHubPullRequest[]>([])
  const [repository, setRepository] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [filter, setFilter] = useState('')
  const [busy, setBusy] = useState<number | null>(null)
  const [actionError, setActionError] = useState('')
  const requestId = useRef(0)
  const navigate = useNavigate()

  const fetchPullRequests = useCallback(() => getGitHubPulls(), [])

  const load = useCallback(async () => {
    const currentRequest = ++requestId.current
    try {
      const response = await fetchPullRequests()
      if (currentRequest !== requestId.current) return
      setPulls(response.pull_requests)
      setRepository(response.repository)
    } catch (requestError) {
      if (currentRequest !== requestId.current) return
      setError(getErrorMessage(requestError))
    } finally {
      if (currentRequest === requestId.current) setLoading(false)
    }
  }, [fetchPullRequests])

  const refresh = useCallback(() => {
    setLoading(true)
    setError('')
    void load()
  }, [load])

  useEffect(() => {
    let active = true
    const currentRequest = ++requestId.current

    const initialize = async () => {
      try {
        const response = await fetchPullRequests()
        if (!active || currentRequest !== requestId.current) return
        setPulls(response.pull_requests)
        setRepository(response.repository)
      } catch (requestError) {
        if (!active || currentRequest !== requestId.current) return
        setError(getErrorMessage(requestError))
      } finally {
        if (active && currentRequest === requestId.current) setLoading(false)
      }
    }

    void initialize()
    return () => {
      active = false
      requestId.current += 1
    }
  }, [fetchPullRequests])

  const filteredPulls = useMemo(() => {
    const query = filter.trim().toLowerCase()
    return pulls.filter((pull) => !query || `${pull.number} ${pull.title} ${pull.user?.login ?? ''} ${pull.head.ref} ${pull.base.ref}`.toLowerCase().includes(query))
  }, [filter, pulls])

  const runReview = async (pull: GitHubPullRequest) => {
    setBusy(pull.number)
    setActionError('')
    try {
      await reviewPull(pull.number)
      navigate(`/pulls/${pull.number}`)
    } catch (requestError) {
      setActionError(getErrorMessage(requestError))
    } finally {
      setBusy(null)
    }
  }

  return (
    <>
      <PageHeading eyebrow="REPOSITORY" title="Pull requests" description={repository ? `Browse open work in ${repository}.` : 'Browse pull requests from your connected repository.'} action={<button className="button button-subtle" onClick={refresh} disabled={loading}><Activity size={15} /> Refresh</button>} />
      <Panel className="pulls-panel" title="Open pull requests" description={`${pulls.length} returned by GitHub`}>
        <div className="list-toolbar">
          <label className="search-field"><Search size={16} /><input value={filter} onChange={(event) => setFilter(event.target.value)} placeholder="Search title, author or branch…" /></label>
          <span className="toolbar-note"><GitBranch size={14} /> GitHub repository</span>
        </div>
        {error ? <ErrorState message={error} onRetry={refresh} /> : loading ? <LoadingState label="Loading pull requests…" /> : (
          <>
            {actionError && <ErrorState message={actionError} />}
            <PullRequestTable pulls={filteredPulls} reviewBusy={busy} onReview={(pull) => void runReview(pull)} />
          </>
        )}
      </Panel>
    </>
  )
}

function PullDetailsPage() {
  const { number } = useParams()
  const pullNumber = Number(number)
  const [details, setDetails] = useState<PullRequestDetailsResponse | null>(null)
  const [files, setFiles] = useState<Awaited<ReturnType<typeof getPullFiles>> | null>(null)
  const [loading, setLoading] = useState(true)
  const [detailsError, setDetailsError] = useState('')
  const [filesError, setFilesError] = useState('')
  const [busy, setBusy] = useState<'review' | 'scan' | null>(null)
  const [actionError, setActionError] = useState('')
  const [scanResult, setScanResult] = useState<SecurityScanResponse | null>(null)
  const requestId = useRef(0)
  const invalidPullNumber = !Number.isInteger(pullNumber) || pullNumber < 1
  const displayedDetailsError = invalidPullNumber
    ? 'The pull request number is invalid.'
    : detailsError

  const fetchPullDetails = useCallback(
    () => Promise.allSettled([
      getPullDetails(pullNumber),
      getPullFiles(pullNumber),
    ]),
    [pullNumber],
  )

  const load = useCallback(async () => {
    if (!Number.isInteger(pullNumber) || pullNumber < 1) {
      return
    }
    const currentRequest = ++requestId.current
    const [detailResult, fileResult] = await fetchPullDetails()
    if (currentRequest !== requestId.current) return
    if (detailResult.status === 'fulfilled') setDetails(detailResult.value)
    else {
      setDetails(null)
      setDetailsError(getErrorMessage(detailResult.reason))
    }
    if (fileResult.status === 'fulfilled') setFiles(fileResult.value)
    else {
      setFiles(null)
      setFilesError(getErrorMessage(fileResult.reason))
    }
    setLoading(false)
  }, [fetchPullDetails, pullNumber])

  const reload = useCallback(async () => {
    setLoading(true)
    setDetailsError('')
    setFilesError('')
    await load()
  }, [load])

  useEffect(() => {
    if (invalidPullNumber) return

    let active = true
    const currentRequest = ++requestId.current

    const initialize = async () => {
      const [detailResult, fileResult] = await fetchPullDetails()
      if (!active || currentRequest !== requestId.current) return
      if (detailResult.status === 'fulfilled') setDetails(detailResult.value)
      else {
        setDetails(null)
        setDetailsError(getErrorMessage(detailResult.reason))
      }
      if (fileResult.status === 'fulfilled') setFiles(fileResult.value)
      else {
        setFiles(null)
        setFilesError(getErrorMessage(fileResult.reason))
      }
      setLoading(false)
    }

    void initialize()
    return () => {
      active = false
      requestId.current += 1
    }
  }, [fetchPullDetails, invalidPullNumber])

  const performReview = async () => {
    setBusy('review')
    setActionError('')
    try {
      await reviewPull(pullNumber)
      setScanResult(null)
      await reload()
    } catch (requestError) {
      setActionError(getErrorMessage(requestError))
    } finally {
      setBusy(null)
    }
  }
  const performScan = async () => {
    setBusy('scan')
    setActionError('')
    try {
      setScanResult(await scanPullSecurity(pullNumber))
    } catch (requestError) {
      setActionError(getErrorMessage(requestError))
    } finally {
      setBusy(null)
    }
  }

  const shownSecurityFindings = scanResult?.findings ?? details?.security_findings ?? []
  if (loading && !details && !displayedDetailsError) return <LoadingState label="Loading pull request…" />

  return (
    <>
      <PageHeading eyebrow="PULL REQUEST" title={details?.pull_request.title ?? `Pull request #${pullNumber}`} description={details?.pull_request.repository ?? 'Repository details and review analysis'} action={
        <div className="heading-buttons">
          <button className="button button-subtle" onClick={() => void performScan()} disabled={busy !== null || !Number.isInteger(pullNumber) || pullNumber < 1}><Shield size={15} />{busy === 'scan' ? 'Scanning…' : 'Security scan'}</button>
          <button className="button button-primary" onClick={() => void performReview()} disabled={busy !== null || !Number.isInteger(pullNumber) || pullNumber < 1}><Sparkles size={15} />{busy === 'review' ? 'Reviewing…' : 'Run AI review'}</button>
        </div>
      } />
      {actionError && <ErrorState message={actionError} />}
      {displayedDetailsError && (
        <div className="not-analyzed-banner">
          <div className="banner-symbol"><AlertCircle size={19} /></div>
          <div><strong>Review data unavailable</strong><p>{displayedDetailsError} Run an AI review to save analysis data for this pull request.</p></div>
          <button className="button button-primary button-small" onClick={() => void performReview()} disabled={busy !== null || !Number.isInteger(pullNumber) || pullNumber < 1}><Sparkles size={14} />{busy === 'review' ? 'Reviewing…' : 'Run review'}</button>
        </div>
      )}
      {details && (
        <>
          <div className="detail-summary-row">
            <div className="detail-title-card">
              <div className="detail-number">#{details.pull_request.pr_number} <StatusBadge status={details.pull_request.status} /></div>
              <div className="detail-branches"><code>{details.pull_request.source_branch ?? 'unknown'}</code><ArrowRight size={14} /><code>{details.pull_request.target_branch ?? 'unknown'}</code></div>
              <small>Added to PRPilot {formatDate(details.pull_request.created_at)} <span>·</span> {details.pull_request.head_sha?.slice(0, 8) ?? 'No commit SHA'}</small>
            </div>
            <div className="detail-stat"><span><Sparkles size={15} /> AI findings</span><strong>{details.statistics.total_ai_findings}</strong></div>
            <div className="detail-stat"><span><Shield size={15} /> Security findings</span><strong>{details.statistics.total_security_findings}</strong></div>
            <div className="detail-stat"><span><Clock3 size={15} /> Reviews</span><strong>{details.statistics.total_reviews}</strong></div>
          </div>
          <div className="details-grid">
            <div className="details-main-column">
              <Panel title="AI review" description={details.latest_review ? `Latest review · ${details.latest_review.model ?? 'AI model'} · ${formatDate(details.latest_review.created_at)}` : 'No saved AI review'}>
                {details.latest_review ? (
                  <>
                    <div className="review-summary"><Sparkles size={17} /><p>{details.latest_review.summary || details.latest_review.overall_assessment || 'No summary was provided.'}</p></div>
                    {details.latest_review.findings.length ? <div className="finding-list">{details.latest_review.findings.map((finding, index) => <FindingCard key={finding.id ?? `${finding.filename}-${index}`} finding={finding} />)}</div> : <EmptyState title="No AI findings" message="The latest review did not report individual findings." icon={<CheckCircle2 size={22} />} />}
                  </>
                ) : <EmptyState title="No AI review yet" message="Run a review to generate an AI summary and findings." icon={<Sparkles size={22} />} />}
              </Panel>
              <Panel title="Security findings" description={scanResult ? `Latest scan · ${scanResult.scanned_python_files} Python files · ${scanResult.commit_sha.slice(0, 8)}` : 'Bandit findings saved for this pull request'} action={scanResult ? <span className="scan-count">{scanResult.total_findings} results</span> : undefined}>
                {shownSecurityFindings.length ? <div className="finding-list">{shownSecurityFindings.map((finding, index) => <FindingCard key={finding.id ?? `${finding.test_id}-${index}`} finding={finding} />)}</div> : <EmptyState title="No security findings" message={scanResult ? 'Bandit did not report issues in the scanned Python files.' : 'No persisted Bandit findings were returned for this pull request.'} icon={<Shield size={22} />} />}
                {filesError && <div className="inline-error">{filesError}</div>}
              </Panel>
            </div>
            <div className="details-side-column">
              <Panel title="Changed files" description={files ? `${files.total_files} files changed` : 'Files returned by GitHub'}>
                {filesError ? <ErrorState message={filesError} /> : files?.files.length ? (
                  <div className="changed-files">
                    {files.files.map((file) => (
                      <details className="changed-file" key={file.filename}>
                        <summary>
                          <FileCode2 size={15} />
                          <span className="changed-file-name">{file.filename}</span>
                          <span className="diff-count"><i>+{file.additions}</i><b>−{file.deletions}</b></span>
                        </summary>
                        <div className="file-status">{file.status}</div>
                        {file.patch ? <pre className="diff-patch"><code>{file.patch}</code></pre> : <p className="patch-unavailable">Patch content is not available for this file.</p>}
                      </details>
                    ))}
                  </div>
                ) : <EmptyState title="No changed files" message="The backend has not returned changed files for this pull request." icon={<FileCode2 size={22} />} />}
              </Panel>
              <Panel title="Review history" description="Previous AI analysis runs">
                {details.review_history.length ? (
                  <div className="history-list">
                    {details.review_history.map((review) => (
                      <div className="history-item" key={review.review_id}>
                        <span className="history-icon"><Sparkles size={14} /></span>
                        <div><strong>{review.overall_assessment || 'AI review completed'}</strong><small>{formatDate(review.created_at)} · {review.findings.length} findings</small></div>
                      </div>
                    ))}
                  </div>
                ) : <EmptyState title="No review history" message="Completed reviews will be listed here." icon={<Clock3 size={22} />} />}
              </Panel>
            </div>
          </div>
        </>
      )}
      {!details && !displayedDetailsError && <LoadingState />}
    </>
  )
}

interface AnalyzedPull {
  details: PullRequestDetailsResponse
}

function useAnalyzedPulls() {
  const [items, setItems] = useState<AnalyzedPull[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const requestId = useRef(0)

  const fetchAnalyzedPulls = useCallback(async () => {
    const recent = await getRecentPulls()
    const results = await Promise.allSettled(
      recent.pull_requests.map(({ pr_number }) => getPullDetails(pr_number)),
    )
    const items = results.flatMap((result) => (
      result.status === 'fulfilled' ? [{ details: result.value }] : []
    ))
    const rejected = results.find((result) => result.status === 'rejected')

    return {
      items,
      failure: !items.length && rejected?.status === 'rejected'
        ? { reason: rejected.reason }
        : undefined,
    }
  }, [])

  const load = useCallback(async () => {
    const currentRequest = ++requestId.current
    try {
      const { items: successful, failure } = await fetchAnalyzedPulls()
      if (currentRequest !== requestId.current) return
      setItems(successful)
      if (failure) throw failure.reason
    } catch (requestError) {
      if (currentRequest !== requestId.current) return
      setError(getErrorMessage(requestError))
    } finally {
      if (currentRequest === requestId.current) setLoading(false)
    }
  }, [fetchAnalyzedPulls])

  const reload = useCallback(() => {
    setLoading(true)
    setError('')
    void load()
  }, [load])

  useEffect(() => {
    let active = true
    const currentRequest = ++requestId.current

    const initialize = async () => {
      try {
        const { items: successful, failure } = await fetchAnalyzedPulls()
        if (!active || currentRequest !== requestId.current) return
        setItems(successful)
        if (failure) setError(getErrorMessage(failure.reason))
      } catch (requestError) {
        if (!active || currentRequest !== requestId.current) return
        setError(getErrorMessage(requestError))
      } finally {
        if (active && currentRequest === requestId.current) setLoading(false)
      }
    }

    void initialize()
    return () => {
      active = false
      requestId.current += 1
    }
  }, [fetchAnalyzedPulls])
  return { items, loading, error, reload }
}

function AIReviewPage() {
  const { items, loading, error, reload } = useAnalyzedPulls()
  const reviews = items.flatMap(({ details }) => details.review_history.map((review) => ({ pull: details.pull_request, review })))

  return (
    <>
      <PageHeading eyebrow="AI CODE INTELLIGENCE" title="AI review" description="Review summaries, findings, and suggested fixes from recent analyses." action={<button className="button button-subtle" onClick={() => void reload()} disabled={loading}><Activity size={15} /> Refresh</button>} />
      {error && <ErrorState message={error} onRetry={() => void reload()} />}
      {loading ? <LoadingState label="Loading recent AI reviews…" /> : reviews.length ? (
        <div className="analysis-list">
          {reviews.map(({ pull, review }) => (
            <Panel key={review.review_id} className="analysis-panel">
              <div className="analysis-heading">
                <div><div className="analysis-pr-label"><Link to={`/pulls/${pull.pr_number}`}>#{pull.pr_number} · {pull.title || 'Pull request'}</Link><span>{formatDate(review.created_at)}</span></div><p className="analysis-model"><Sparkles size={14} /> {review.model ?? 'AI review'}</p></div>
                <Link to={`/pulls/${pull.pr_number}`} className="icon-link" aria-label={`Open pull request ${pull.pr_number}`}><ArrowRight size={16} /></Link>
              </div>
              {review.summary && <p className="analysis-summary">{review.summary}</p>}
              <div className="assessment-line"><span>Assessment</span><strong>{review.overall_assessment || 'Not provided'}</strong></div>
              {review.findings.length ? <div className="finding-list">{review.findings.map((finding, index) => <FindingCard key={finding.id ?? `${finding.filename}-${index}`} finding={finding} />)}</div> : <EmptyState title="No findings in this review" message="The review completed without individual findings." icon={<CheckCircle2 size={22} />} />}
            </Panel>
          ))}
        </div>
      ) : <Panel><EmptyState title="No AI reviews yet" message="Run an AI review from a pull request to see its summary and findings here." icon={<Sparkles size={22} />} /></Panel>}
    </>
  )
}

function SecurityPage() {
  const { items, loading, error, reload } = useAnalyzedPulls()
  const [scanResults, setScanResults] = useState<Record<number, SecurityScanResponse>>({})
  const [busy, setBusy] = useState<number | null>(null)
  const [scanError, setScanError] = useState('')
  const findings = items.flatMap(({ details }) => {
    const pullNumber = details.pull_request.pr_number
    const result = scanResults[pullNumber]
    return (result?.findings ?? details.security_findings).map((finding, index) => ({ pull: details.pull_request, finding, key: finding.id ?? `${pullNumber}-${index}` }))
  })
  const runScan = async (pullNumber: number) => {
    setBusy(pullNumber)
    setScanError('')
    try {
      const result = await scanPullSecurity(pullNumber)
      setScanResults((current) => ({ ...current, [pullNumber]: result }))
    } catch (requestError) {
      setScanError(getErrorMessage(requestError))
    } finally {
      setBusy(null)
    }
  }

  return (
    <>
      <PageHeading eyebrow="SECURITY CENTER" title="Security" description="Bandit scan results and security findings for recently analyzed pull requests." action={<button className="button button-subtle" onClick={() => void reload()} disabled={loading}><Activity size={15} /> Refresh</button>} />
      {error && <ErrorState message={error} onRetry={() => void reload()} />}
      {scanError && <ErrorState message={scanError} />}
      {loading ? <LoadingState label="Loading security results…" /> : (
        <>
          <div className="security-overview">
            <div className="security-overview-icon"><Shield size={20} /></div>
            <div><strong>Bandit security analysis</strong><p>Scans Python files changed in a pull request. Run a fresh scan to check the latest head commit.</p></div>
            <div className="security-total"><span>Findings shown</span><strong>{findings.length}</strong></div>
          </div>
          {!items.length ? <Panel><EmptyState title="No analyzed pull requests" message="Run a review on a pull request before inspecting security findings." icon={<Shield size={22} />} /></Panel> : items.map(({ details }) => {
            const pull = details.pull_request
            const result = scanResults[pull.pr_number]
            const currentFindings = result?.findings ?? details.security_findings
            return (
              <Panel key={pull.id} className="security-pr-panel">
                <div className="security-pr-heading">
                  <div><Link to={`/pulls/${pull.pr_number}`} className="security-pr-title">#{pull.pr_number} · {pull.title || 'Pull request'}</Link><p>{result ? `${result.scanned_python_files} Python files scanned · ${result.commit_sha.slice(0, 8)}` : 'Saved Bandit results'}</p></div>
                  <div className="security-pr-actions"><span className="finding-count">{currentFindings.length} findings</span><button className="button button-subtle button-small" onClick={() => void runScan(pull.pr_number)} disabled={busy === pull.pr_number}><Shield size={14} />{busy === pull.pr_number ? 'Scanning…' : 'Run scan'}</button></div>
                </div>
                {currentFindings.length ? <div className="finding-list">{currentFindings.map((finding: SecurityFinding, index) => <FindingCard key={finding.id ?? `${finding.test_id}-${index}`} finding={finding} />)}</div> : <EmptyState title={result ? 'No issues reported' : 'No saved findings'} message={result ? 'Bandit found no issues in the scanned Python files.' : 'Run a fresh scan to check this pull request for security issues.'} icon={<CheckCircle2 size={22} />} />}
              </Panel>
            )
          })}
        </>
      )}
    </>
  )
}

function SettingsPage() {
  const [repository, setRepository] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const requestId = useRef(0)
  const fetchRepository = useCallback(() => getGitHubPulls(), [])

  const load = useCallback(async () => {
    const currentRequest = ++requestId.current
    try {
      const response = await fetchRepository()
      if (currentRequest !== requestId.current) return
      setRepository(response.repository)
    } catch (requestError) {
      if (currentRequest !== requestId.current) return
      setError(getErrorMessage(requestError))
    } finally {
      if (currentRequest === requestId.current) setLoading(false)
    }
  }, [fetchRepository])

  const reload = useCallback(() => {
    setLoading(true)
    setError('')
    void load()
  }, [load])

  useEffect(() => {
    let active = true
    const currentRequest = ++requestId.current

    const initialize = async () => {
      try {
        const response = await fetchRepository()
        if (!active || currentRequest !== requestId.current) return
        setRepository(response.repository)
      } catch (requestError) {
        if (!active || currentRequest !== requestId.current) return
        setError(getErrorMessage(requestError))
      } finally {
        if (active && currentRequest === requestId.current) setLoading(false)
      }
    }

    void initialize()
    return () => {
      active = false
      requestId.current += 1
    }
  }, [fetchRepository])

  return (
    <>
      <PageHeading eyebrow="PREFERENCES" title="Settings" description="Application connection and repository configuration." />
      {error && <ErrorState message={error} onRetry={reload} />}
      {loading ? <LoadingState label="Loading configuration…" /> : (
        <div className="settings-grid">
          <Panel title="Backend connection" description="The API service used by this workspace">
            <div className="setting-item"><div className="setting-icon"><Activity size={16} /></div><div className="setting-copy"><strong>API base URL</strong><small>Configured with VITE_API_BASE_URL at build time</small></div><code className="setting-value">{API_BASE_URL || 'Vite proxy → localhost:8000'}</code></div>
            <div className="setting-note"><CircleHelp size={15} /><span>To change the API URL, set <code>VITE_API_BASE_URL</code> in the frontend environment and rebuild. In local development, leaving it blank uses the Vite proxy to <code>http://localhost:8000</code>.</span></div>
          </Panel>
          <Panel title="Connected repository" description="Repository currently configured by the backend">
            <div className="setting-item"><div className="setting-icon"><GitBranch size={16} /></div><div className="setting-copy"><strong>GitHub repository</strong><small>Used for pull request listing, reviews, and scans</small></div><code className="setting-value">{repository || 'Unavailable'}</code></div>
            <div className="setting-note"><AlertCircle size={15} /><span>Repository selection is fixed in the backend configuration. This dashboard does not save repository changes.</span></div>
          </Panel>
          <Panel title="Available integrations" description="Operations currently supported by this backend">
            <div className="endpoint-list">
              <div><span className="method method-get">GET</span><code>/api/v1/dashboard</code><span>Dashboard metrics</span></div>
              <div><span className="method method-get">GET</span><code>/api/v1/github/pulls</code><span>Pull requests</span></div>
              <div><span className="method method-post">POST</span><code>/api/v1/github/pulls/{'{pull_number}'}/review</code><span>AI review and scan</span></div>
              <div><span className="method method-get">GET</span><code>/api/v1/github/pulls/{'{pull_number}'}/security-scan</code><span>Bandit security scan</span></div>
            </div>
            <div className="setting-note"><CircleHelp size={15} /><span>Application preferences and repository settings are read-only because the API does not expose configuration update endpoints.</span></div>
          </Panel>
        </div>
      )}
    </>
  )
}

function NotFoundPage() {
  return <Panel><EmptyState title="Page not found" message="This route is not part of the PRPilot workspace." icon={<CircleHelp size={22} />} /><div className="center-action"><Link to="/" className="button button-primary">Back to dashboard</Link></div></Panel>
}

function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route element={<AppLayout />}>
          <Route index element={<DashboardPage />} />
          <Route path="pulls" element={<PullRequestsPage />} />
          <Route path="pulls/:number" element={<PullDetailsPage />} />
          <Route path="ai-review" element={<AIReviewPage />} />
          <Route path="security" element={<SecurityPage />} />
          <Route path="settings" element={<SettingsPage />} />
          <Route path="*" element={<NotFoundPage />} />
        </Route>
      </Routes>
    </BrowserRouter>
  )
}

export default App
