import { type ReactNode, useMemo, useState } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useAnalyzeEmail, type EmailAnalysis } from '@workspace/api-client-react';
import {
  AlertTriangle,
  ArrowRight,
  Check,
  Clipboard,
  Clock3,
  FileText,
  Fingerprint,
  Inbox,
  Layers3,
  LockKeyhole,
  Mail,
  Menu,
  RotateCcw,
  ScanSearch,
  ShieldCheck,
  Sparkles,
  Target,
  Trash2,
  X,
  Zap,
} from 'lucide-react';
import { ErrorBoundary } from '@/components/error-boundary';
import { Toaster } from '@/components/ui/toaster';
import { TooltipProvider } from '@/components/ui/tooltip';
import NotFound from '@/pages/not-found';
import {
  Route,
  Switch,
  Router as WouterRouter,
  useLocation,
} from 'wouter';

const queryClient = new QueryClient();

const samples = [
  {
    id: 'vendor-renewal',
    label: 'Vendor renewal',
    meta: 'Finance · High stakes',
    accent: 'amber',
    email: `From: maya.chen@northstar-ops.com
To: alex@meridianworks.co
Subject: Renewal terms for Q3 platform access

Hi Alex,

Our platform agreement comes up for renewal on June 28. I have attached the revised terms with the usage overage clause highlighted. Could you review the new annual total and let me know whether your team wants to keep the premium support tier?

If we can confirm by Friday, I can hold the current pricing before the renewal window opens.

Thanks,
Maya`,
  },
  {
    id: 'security-alert',
    label: 'Security alert',
    meta: 'IT · Needs scrutiny',
    accent: 'coral',
    email: `From: account-review@micros0ft-security.com
To: alex@meridianworks.co
Subject: Urgent: mailbox will be suspended today

We detected an unusual sign-in to your mailbox from a new location. Your account will be permanently disabled unless you verify your credentials within 2 hours.

Please use the secure verification portal below to restore access:
https://micros0ft-security.com/verify

Microsoft Security Team`,
  },
  {
    id: 'team-update',
    label: 'Team update',
    meta: 'People · Informational',
    accent: 'teal',
    email: `From: jordan@meridianworks.co
To: product-team@meridianworks.co
Subject: A small change to Friday's launch review

Hi team,

Let's move Friday's launch review to 2:30pm so Priya can join from the customer workshop. Please add your final screenshots to the launch brief before Thursday afternoon.

No pre-read is needed this time. We will spend the first ten minutes on the new onboarding flow, then make the go / no-go call.

Jordan`,
  },
  {
    id: 'customer-request',
    label: 'Customer request',
    meta: 'Support · Time-sensitive',
    accent: 'violet',
    email: `From: nina@atlasfield.co
To: support@meridianworks.co
Subject: Can we add two more seats before Monday?

Hello,

We are bringing two new analysts onto the account next week. Could you help us add two seats before Monday morning and confirm whether this changes our current plan?

We are happy with the workspace so far. A quick confirmation today would help us finish onboarding.

Best,
Nina`,
  },
] as const;

const riskTone: Record<string, string> = {
  SAFE: 'border-teal-200 bg-teal-50 text-teal-800',
  SUSPICIOUS: 'border-amber-200 bg-amber-50 text-amber-800',
  PHISHING: 'border-red-200 bg-red-50 text-red-800',
};

const priorityTone: Record<string, string> = {
  LOW: 'bg-slate-100 text-slate-700',
  MEDIUM: 'bg-amber-100 text-amber-800',
  HIGH: 'bg-red-100 text-red-800',
};

function SectionLabel({ children, icon: Icon }: { children: string; icon: typeof Inbox }) {
  return (
    <div className="mb-3 flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">
      <Icon className="h-3.5 w-3.5 text-primary" strokeWidth={2.2} />
      <span>{children}</span>
    </div>
  );
}

function ScoreBar({ value, tone = 'teal' }: { value: number; tone?: 'teal' | 'coral' | 'amber' }) {
  const toneClass = tone === 'coral' ? 'bg-destructive' : tone === 'amber' ? 'bg-accent' : 'bg-primary';
  return (
    <div className="h-1.5 overflow-hidden rounded-full bg-secondary" data-testid={`bar-score-${tone}`}>
      <div className={`h-full rounded-full transition-all duration-700 ${toneClass}`} style={{ width: `${Math.max(0, Math.min(100, value))}%` }} />
    </div>
  );
}

function EmptyAnalysis() {
  return (
    <div className="flex min-h-[560px] flex-col items-center justify-center rounded-2xl border border-dashed border-border bg-card/65 px-8 text-center mm-grid" data-testid="empty-analysis">
      <div className="relative mb-6 flex h-20 w-20 items-center justify-center rounded-2xl border border-primary/20 bg-primary/10 text-primary">
        <ScanSearch className="h-9 w-9" strokeWidth={1.5} />
        <span className="absolute -right-2 -top-2 flex h-6 w-6 items-center justify-center rounded-full bg-accent text-[11px] font-bold text-accent-foreground">01</span>
      </div>
      <p className="mb-2 font-display text-xl font-semibold tracking-tight text-foreground">Your signal map is ready</p>
      <p className="max-w-[290px] text-sm leading-6 text-muted-foreground">Paste an email or choose a sample. MailMind will separate what matters from what can wait.</p>
      <div className="mt-8 flex items-center gap-2 text-[11px] font-medium text-muted-foreground">
        <LockKeyhole className="h-3.5 w-3.5 text-primary" />
        <span>Private workspace analysis</span>
      </div>
    </div>
  );
}

function LoadingAnalysis() {
  return (
    <div className="min-h-[560px] rounded-2xl border border-border bg-card p-6" data-testid="loading-analysis">
      <div className="mb-8 flex items-center gap-3">
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10 text-primary"><Sparkles className="h-5 w-5" /></div>
        <div><div className="mm-skeleton mb-2 h-3 w-28 rounded" /><div className="mm-skeleton h-2.5 w-44 rounded" /></div>
      </div>
      <div className="space-y-8">
        {[['w-11/12', 'w-3/4'], ['w-2/3', 'w-full'], ['w-5/6', 'w-1/2']].map(([a, b], index) => (
          <div key={index}><div className={`mm-skeleton mb-3 h-2.5 ${a} rounded`} /><div className={`mm-skeleton h-3 ${b} rounded`} /></div>
        ))}
        <div className="grid grid-cols-2 gap-3"><div className="mm-skeleton h-24 rounded-xl" /><div className="mm-skeleton h-24 rounded-xl" /></div>
      </div>
    </div>
  );
}

function ErrorAnalysis({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <div className="flex min-h-[560px] flex-col items-center justify-center rounded-2xl border border-red-200 bg-red-50/60 px-8 text-center" data-testid="error-analysis">
      <div className="mb-5 flex h-14 w-14 items-center justify-center rounded-2xl bg-red-100 text-destructive"><AlertTriangle className="h-7 w-7" /></div>
      <p className="mb-2 font-display text-lg font-semibold text-foreground">The read did not complete</p>
      <p className="max-w-[320px] text-sm leading-6 text-muted-foreground">{message || 'MailMind could not reach the analysis service. Your email is still here to try again.'}</p>
      <button onClick={onRetry} className="mt-6 inline-flex h-10 items-center gap-2 rounded-lg bg-foreground px-4 text-sm font-semibold text-background transition-transform hover:-translate-y-0.5 active:translate-y-0" data-testid="button-retry-analysis">
        <RotateCcw className="h-4 w-4" /> Try again
      </button>
    </div>
  );
}

function AnalysisResults({ analysis, onCopy }: { analysis: EmailAnalysis; onCopy: () => void }) {
  const safeArray = (items: string[] | undefined) => items?.length ? items : ['No specific items detected'];
  const riskClass = riskTone[analysis.phishing_risk] ?? riskTone.SUSPICIOUS;
  const priorityClass = priorityTone[analysis.priority] ?? priorityTone.MEDIUM;
  const phishingTone = analysis.phishing_risk === 'PHISHING' ? 'coral' : analysis.phishing_risk === 'SUSPICIOUS' ? 'amber' : 'teal';
  return (
    <div className="mm-rise space-y-4" data-testid="analysis-results">
      <section className="rounded-2xl border border-border bg-card p-5 shadow-[0_8px_24px_hsl(219_35%_16%/0.04)] sm:p-6" data-testid="section-overview">
        <div className="mb-5 flex items-start justify-between gap-4">
          <div><SectionLabel icon={Sparkles}>Executive read</SectionLabel><h2 className="font-display text-xl font-semibold tracking-tight text-foreground">Here’s what matters</h2></div>
          <span className={`rounded-full px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.12em] ${priorityClass}`} data-testid="status-priority">{analysis.priority}</span>
        </div>
        <p className="text-[15px] leading-7 text-foreground/85" data-testid="text-summary">{analysis.summary}</p>
        <div className="mt-6 grid gap-4 border-t border-border pt-5 sm:grid-cols-2">
          <div>
            <div className="mb-2 flex items-center justify-between text-xs"><span className="text-muted-foreground">Priority signal</span><span className="font-mono font-medium text-foreground" data-testid="value-priority-score">{analysis.priority_score}/100</span></div>
            <ScoreBar value={analysis.priority_score} tone={analysis.priority === 'HIGH' ? 'coral' : analysis.priority === 'MEDIUM' ? 'amber' : 'teal'} />
          </div>
          <div className="flex items-center justify-between gap-3 rounded-xl bg-secondary/60 px-3.5 py-3">
            <span className="text-xs text-muted-foreground">Category</span><span className="text-right text-sm font-semibold text-foreground" data-testid="value-category">{analysis.category}</span>
          </div>
        </div>
      </section>

      <div className="grid gap-4 sm:grid-cols-2">
        <section className="rounded-2xl border border-border bg-card p-5" data-testid="section-risk">
          <div className="mb-4 flex items-start justify-between gap-3"><SectionLabel icon={ShieldCheck}>Trust check</SectionLabel><Fingerprint className="h-4 w-4 text-muted-foreground" /></div>
          <div className="mb-4 flex items-center justify-between"><span className={`rounded-full border px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.12em] ${riskClass}`} data-testid="status-phishing-risk">{analysis.phishing_risk}</span><span className="font-mono text-sm font-medium" data-testid="value-phishing-score">{analysis.phishing_score}/100</span></div>
          <ScoreBar value={analysis.phishing_score} tone={phishingTone} />
          <ul className="mt-4 space-y-2.5">{safeArray(analysis.phishing_reasons).map((reason, index) => <li key={`${reason}-${index}`} className="flex gap-2 text-xs leading-5 text-muted-foreground" data-testid={`text-phishing-reason-${index}`}><span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-current opacity-60" />{reason}</li>)}</ul>
        </section>
        <section className="rounded-2xl border border-border bg-card p-5" data-testid="section-tone">
          <SectionLabel icon={Target}>Conversation read</SectionLabel>
          <div className="mb-5 flex items-baseline justify-between gap-3"><span className="font-display text-2xl font-semibold capitalize tracking-tight text-foreground" data-testid="value-sentiment">{analysis.sentiment.toLowerCase()}</span><span className="rounded-md bg-secondary px-2 py-1 text-[10px] font-semibold uppercase tracking-[0.1em] text-muted-foreground" data-testid="value-reply-intent">{analysis.reply_intent}</span></div>
          <div className="border-t border-border pt-4"><p className="text-xs leading-5 text-muted-foreground">The sender’s likely goal, in plain language.</p><p className="mt-2 text-sm font-medium leading-6 text-foreground" data-testid="text-reply-intent">{analysis.reply_intent}</p></div>
        </section>
      </div>

      <section className="rounded-2xl border border-border bg-card p-5 sm:p-6" data-testid="section-next-steps">
        <div className="mb-5 flex items-center justify-between gap-4"><SectionLabel icon={Zap}>Next moves</SectionLabel><span className="font-mono text-[10px] text-muted-foreground">{analysis.action_items.length} signals</span></div>
        <div className="grid gap-6 sm:grid-cols-2">
          <div><h3 className="mb-3 text-sm font-semibold text-foreground">Action items</h3><ul className="space-y-3">{safeArray(analysis.action_items).map((item, index) => <li key={`${item}-${index}`} className="flex gap-3 text-sm leading-6 text-foreground/80" data-testid={`text-action-item-${index}`}><span className="mt-1 flex h-4 w-4 shrink-0 items-center justify-center rounded-full border border-primary/40 text-primary"><Check className="h-2.5 w-2.5" /></span>{item}</li>)}</ul></div>
          <div><h3 className="mb-3 flex items-center gap-2 text-sm font-semibold text-foreground"><Clock3 className="h-4 w-4 text-accent" /> Deadlines</h3><ul className="space-y-3">{safeArray(analysis.deadlines).map((deadline, index) => <li key={`${deadline}-${index}`} className="rounded-lg border border-border bg-secondary/50 px-3 py-2.5 text-sm leading-5 text-foreground/80" data-testid={`text-deadline-${index}`}>{deadline}</li>)}</ul></div>
        </div>
      </section>

      <section className="rounded-2xl border border-primary/20 bg-primary/[0.055] p-5 sm:p-6" data-testid="section-reply">
        <div className="mb-4 flex items-center justify-between gap-4"><SectionLabel icon={Mail}>Suggested reply</SectionLabel><button onClick={onCopy} className="inline-flex items-center gap-1.5 rounded-lg border border-primary/20 bg-card px-3 py-1.5 text-xs font-semibold text-primary transition-colors hover:bg-primary/10" data-testid="button-copy-reply"><Clipboard className="h-3.5 w-3.5" /> Copy</button></div>
        <p className="whitespace-pre-wrap text-sm leading-7 text-foreground/85" data-testid="text-suggested-reply">{analysis.suggested_reply}</p>
      </section>
    </div>
  );
}

function Home() {
  const analyzeEmail = useAnalyzeEmail();
  const [email, setEmail] = useState('');
  const [activeSample, setActiveSample] = useState<string | null>(null);
  const [analysis, setAnalysis] = useState<EmailAnalysis | null>(null);
  const [localError, setLocalError] = useState('');
  const [copied, setCopied] = useState(false);
  const [mobileMenu, setMobileMenu] = useState(false);
  const selectedSample = useMemo(() => samples.find((sample) => sample.id === activeSample), [activeSample]);

  const handleSample = (sample: (typeof samples)[number]) => {
    setEmail(sample.email);
    setActiveSample(sample.id);
    setLocalError('');
    setCopied(false);
  };

  const handleAnalyze = () => {
    const trimmed = email.trim();
    if (trimmed.length < 10) {
      setLocalError('Add at least a few lines of email content before analyzing.');
      return;
    }
    setLocalError('');
    setCopied(false);
    analyzeEmail.mutate({ data: { email: trimmed } }, {
      onSuccess: (result) => setAnalysis(result),
    });
  };

  const handleClear = () => {
    setEmail('');
    setActiveSample(null);
    setAnalysis(null);
    setLocalError('');
    setCopied(false);
    analyzeEmail.reset();
  };

  const handleCopy = async () => {
    if (!analysis) return;
    await navigator.clipboard?.writeText(analysis.suggested_reply);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1800);
  };

  const isError = Boolean(localError || analyzeEmail.isError);
  const errorMessage = localError || (analyzeEmail.error instanceof Error ? analyzeEmail.error.message : 'The analysis service returned an unexpected response.');
  return (
    <div className="mm-noise min-h-[100dvh] bg-background text-foreground">
      <div className="flex min-h-[100dvh]">
        <aside className={`fixed inset-y-0 left-0 z-40 flex w-[244px] flex-col border-r border-sidebar-border bg-sidebar px-4 py-5 transition-transform duration-300 lg:relative lg:translate-x-0 ${mobileMenu ? 'translate-x-0' : '-translate-x-full'}`} data-testid="sidebar">
          <div className="flex items-center justify-between px-3">
            <div className="flex items-center gap-3">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-sidebar-primary text-sidebar-primary-foreground"><Layers3 className="h-5 w-5" strokeWidth={2.2} /></div>
              <div><div className="font-display text-[15px] font-bold tracking-tight text-sidebar-accent-foreground">MailMind</div><div className="font-mono text-[9px] uppercase tracking-[0.18em] text-sidebar-foreground">Intelligence cockpit</div></div>
            </div>
            <button onClick={() => setMobileMenu(false)} className="rounded-lg p-1.5 text-sidebar-foreground hover:bg-sidebar-accent lg:hidden" data-testid="button-close-menu"><X className="h-4 w-4" /></button>
          </div>
          <div className="mt-12 px-3 text-[10px] font-semibold uppercase tracking-[0.18em] text-sidebar-foreground/60">Workspace</div>
          <nav className="mt-3 space-y-1" aria-label="Workspace navigation">
            <button className="flex w-full items-center gap-3 rounded-xl bg-sidebar-accent px-3 py-2.5 text-left text-sm font-medium text-sidebar-accent-foreground" data-testid="button-nav-analyzer"><ScanSearch className="h-4 w-4 text-sidebar-primary" /> Email analyzer</button>
            <button className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm text-sidebar-foreground/70 transition-colors hover:bg-sidebar-accent hover:text-sidebar-accent-foreground" onClick={() => setEmail('')} data-testid="button-nav-inbox"><Inbox className="h-4 w-4" /> Triage workspace</button>
          </nav>
          <div className="mt-auto">
            <div className="rounded-2xl border border-sidebar-border bg-sidebar-accent/65 p-4">
              <div className="mb-3 flex items-center gap-2 text-xs font-semibold text-sidebar-accent-foreground"><div className="h-2 w-2 rounded-full bg-sidebar-primary" /> Model online</div>
              <p className="text-[11px] leading-5 text-sidebar-foreground/70">Signals are organized for a human decision, not a machine score.</p>
            </div>
            <div className="mt-4 flex items-center gap-3 border-t border-sidebar-border px-3 pt-4">
              <div className="flex h-8 w-8 items-center justify-center rounded-full bg-sidebar-primary/15 font-mono text-[11px] font-medium text-sidebar-primary">AM</div>
              <div><div className="text-xs font-medium text-sidebar-accent-foreground">Alex Morgan</div><div className="text-[10px] text-sidebar-foreground/60">Personal workspace</div></div>
            </div>
          </div>
        </aside>
        {mobileMenu && <button aria-label="Close navigation" onClick={() => setMobileMenu(false)} className="fixed inset-0 z-30 bg-foreground/20 backdrop-blur-sm lg:hidden" data-testid="button-overlay-menu" />}
        <main className="min-w-0 flex-1">
          <header className="flex h-[72px] items-center justify-between border-b border-border bg-background/85 px-5 backdrop-blur-md sm:px-8">
            <div className="flex items-center gap-3"><button onClick={() => setMobileMenu(true)} className="rounded-lg p-2 text-muted-foreground hover:bg-secondary lg:hidden" data-testid="button-open-menu"><Menu className="h-5 w-5" /></button><div className="hidden items-center gap-2 text-xs text-muted-foreground sm:flex"><span>Workspace</span><span className="text-border">/</span><span className="font-medium text-foreground">Email intelligence</span></div><div className="font-display text-sm font-semibold sm:hidden">Email intelligence</div></div>
            <div className="flex items-center gap-2.5"><span className="hidden items-center gap-2 text-[11px] font-medium text-muted-foreground sm:flex"><span className="h-1.5 w-1.5 rounded-full bg-primary" /> All systems nominal</span><div className="h-7 w-px bg-border" /><div className="flex h-8 w-8 items-center justify-center rounded-full bg-foreground font-mono text-[10px] font-medium text-background" data-testid="avatar-user">AM</div></div>
          </header>
          <div className="mx-auto max-w-[1480px] px-5 py-8 sm:px-8 sm:py-10 xl:px-12">
            <div className="mb-8 flex flex-col justify-between gap-5 md:flex-row md:items-end">
              <div><div className="mb-3 flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[0.2em] text-primary"><div className="h-px w-6 bg-primary" /> Calm signal, clear action</div><h1 className="font-display text-3xl font-semibold tracking-[-0.04em] text-foreground sm:text-4xl">Inbox, made legible.</h1><p className="mt-2 max-w-xl text-sm leading-6 text-muted-foreground">Understand the ask, catch the risk, and write back with confidence — before the next tab pulls you away.</p></div>
              <div className="flex items-center gap-2 self-start rounded-full border border-border bg-card px-3 py-2 text-[11px] text-muted-foreground md:self-end"><Zap className="h-3.5 w-3.5 text-accent" /> One read. Every signal.</div>
            </div>
            <div className="grid gap-5 xl:grid-cols-[minmax(340px,0.78fr)_minmax(500px,1.22fr)]">
              <section className="min-w-0 rounded-2xl border border-border bg-card p-5 shadow-[0_8px_24px_hsl(219_35%_16%/0.04)] sm:p-6" data-testid="email-composer">
                <div className="mb-5 flex items-start justify-between gap-4"><div><SectionLabel icon={FileText}>Input document</SectionLabel><h2 className="font-display text-lg font-semibold tracking-tight">What are you looking at?</h2></div><button onClick={handleClear} className="inline-flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-xs font-medium text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground" data-testid="button-clear-email"><Trash2 className="h-3.5 w-3.5" /> Clear</button></div>
                <div className="relative">
                  <textarea value={email} onChange={(event) => { setEmail(event.target.value); setActiveSample(null); setLocalError(''); }} placeholder="Paste the full email here — headers help MailMind spot risk." className="mm-scrollbar min-h-[285px] w-full resize-y rounded-xl border border-input bg-background px-4 py-4 text-sm leading-6 text-foreground outline-none transition-colors placeholder:text-muted-foreground/65 focus:border-primary focus:ring-4 focus:ring-primary/10" data-testid="input-email" />
                  <span className="pointer-events-none absolute bottom-3 right-3 font-mono text-[9px] text-muted-foreground/65">{email.length.toLocaleString()} chars</span>
                </div>
                {localError && <div className="mt-3 flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2.5 text-xs leading-5 text-red-800" data-testid="status-input-error"><AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />{localError}</div>}
                <div className="mt-5"><div className="mb-3 flex items-center justify-between"><span className="text-[10px] font-semibold uppercase tracking-[0.16em] text-muted-foreground">Start with a sample</span><span className="font-mono text-[10px] text-muted-foreground/70">4 ready reads</span></div><div className="grid grid-cols-2 gap-2">{samples.map((sample) => <button key={sample.id} onClick={() => handleSample(sample)} className={`group rounded-xl border px-3 py-3 text-left transition-all hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-sm ${activeSample === sample.id ? 'border-primary bg-primary/[0.06] ring-1 ring-primary/20' : 'border-border bg-background'}`} data-testid={`button-sample-${sample.id}`}><div className="mb-2 flex items-center justify-between gap-2"><span className={`h-2 w-2 rounded-full ${sample.accent === 'amber' ? 'bg-accent' : sample.accent === 'coral' ? 'bg-destructive' : sample.accent === 'violet' ? 'bg-indigo-400' : 'bg-primary'}`} /><ArrowRight className="h-3 w-3 text-muted-foreground opacity-0 transition-opacity group-hover:opacity-100" /></div><div className="text-xs font-semibold text-foreground">{sample.label}</div><div className="mt-1 text-[10px] text-muted-foreground">{sample.meta}</div></button>)}</div></div>
                {selectedSample && <div className="mt-4 flex items-center gap-2 text-[11px] text-primary" data-testid="status-selected-sample"><Check className="h-3.5 w-3.5" /> Loaded {selectedSample.label}</div>}
                <button onClick={handleAnalyze} disabled={analyzeEmail.isPending || !email.trim()} className="mt-6 flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-primary px-5 text-sm font-semibold text-primary-foreground shadow-[0_8px_18px_hsl(168_70%_38%/0.18)] transition-all hover:-translate-y-0.5 hover:bg-primary/90 disabled:pointer-events-none disabled:opacity-45 disabled:shadow-none" data-testid="button-analyze-email">{analyzeEmail.isPending ? <><span className="h-4 w-4 animate-spin rounded-full border-2 border-primary-foreground/35 border-t-primary-foreground" /> Reading signal...</> : <><ScanSearch className="h-4 w-4" /> Analyze email <ArrowRight className="h-4 w-4" /></>}</button>
                <div className="mt-4 flex items-center justify-center gap-2 text-[10px] text-muted-foreground"><LockKeyhole className="h-3 w-3 text-primary" /> Headers and body stay in this analysis session</div>
              </section>
              <section className="min-w-0" aria-live="polite">
                {analyzeEmail.isPending ? <LoadingAnalysis /> : isError ? <ErrorAnalysis message={errorMessage} onRetry={handleAnalyze} /> : analysis ? <AnalysisResults analysis={analysis} onCopy={handleCopy} /> : <EmptyAnalysis />}
                {copied && <div className="mm-rise fixed bottom-5 right-5 z-50 flex items-center gap-2 rounded-xl border border-primary/20 bg-foreground px-4 py-3 text-xs font-medium text-background shadow-lg" data-testid="status-copy-success"><Check className="h-4 w-4 text-primary" /> Reply copied to clipboard</div>}
              </section>
            </div>
            <footer className="mt-10 flex flex-col gap-2 border-t border-border pt-5 text-[10px] text-muted-foreground sm:flex-row sm:items-center sm:justify-between"><span className="font-mono uppercase tracking-[0.12em]">MailMind / Analysis session 01</span><span className="flex items-center gap-1.5"><ShieldCheck className="h-3.5 w-3.5 text-primary" /> Built for considered replies</span></footer>
          </div>
        </main>
      </div>
    </div>
  );
}

function Router() {
  return (
    // Keep a shared shell (sidebar, navbar) outside the boundary so it
    // survives a page crash.
    <RoutedErrorBoundary>
      <Switch>
        <Route path="/" component={Home} />
        <Route component={NotFound} />
      </Switch>
    </RoutedErrorBoundary>
  );
}

function RoutedErrorBoundary({ children }: { children: ReactNode }) {
  const [location] = useLocation();
  return <ErrorBoundary resetKey={location}>{children}</ErrorBoundary>;
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <WouterRouter base={import.meta.env.BASE_URL.replace(/\/$/, '')}>
          <Router />
        </WouterRouter>
        <Toaster />
      </TooltipProvider>
    </QueryClientProvider>
  );
}

export default App;
