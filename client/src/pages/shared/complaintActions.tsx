import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  Eye,
  UserPlus,
  Ban,
  BadgeCheck,
  RotateCcw,
  Lock,
  ThumbsUp,
  ThumbsDown,
  Play,
  PauseCircle,
  CheckCircle2,
  Upload,
  MessageSquarePlus,
  Flag,
  Star,
  Route,
  Hourglass,
  ShieldAlert,
  Repeat,
} from 'lucide-react';
import { Avatar, Badge, Button, Card, CardHeader, ConfirmDialog, Dialog, Field, Select, Spinner, Stars, Textarea } from '@/components/ui';
import { ImageUploader } from '@/components/complaint';
import { api } from '@/lib/api';
import { useComplaintAction, useSettings } from '@/lib/hooks';
import { PRIORITIES, PRIORITY_META } from '@/lib/constants';
import { cn } from '@/lib/utils';
import type { Complaint, Priority, User } from '@/lib/types';

type Confirm = { action: string; title: string; label: string; variant?: 'primary' | 'danger' | 'success'; remark?: { label: string; placeholder?: string; required?: boolean }; success: string; description?: string };

function useConfirm(id: string) {
  const act = useComplaintAction(id);
  const [cfg, setCfg] = useState<Confirm | null>(null);
  const dialog = (
    <ConfirmDialog
      open={!!cfg}
      onClose={() => setCfg(null)}
      title={cfg?.title ?? ''}
      description={cfg?.description}
      confirmLabel={cfg?.label}
      variant={cfg?.variant}
      remark={cfg?.remark}
      loading={act.isPending}
      onConfirm={(remarks) => cfg && act.mutate({ action: cfg.action, body: { remarks }, success: cfg.success }, { onSuccess: () => setCfg(null) })}
    />
  );
  return { open: setCfg, dialog, act };
}

// ====================== Assignment ======================
export function AssignDialog({ c, open, onClose }: { c: Complaint; open: boolean; onClose: () => void }) {
  const act = useComplaintAction(c.id);
  const [showAll, setShowAll] = useState(false);
  const [selected, setSelected] = useState<string>('');
  const [instructions, setInstructions] = useState('');
  const { data, isLoading } = useQuery({
    queryKey: ['complaint-techs', c.id],
    queryFn: () => api<{ recommendedSpecializations: string[]; technicians: User[] }>(`/complaints/${c.id}/technicians`),
    enabled: open,
  });
  useEffect(() => {
    if (open) {
      setSelected('');
      setInstructions(c.assignmentInstructions || '');
      setShowAll(false);
    }
  }, [open, c.assignmentInstructions]);
  const techs = (data?.technicians ?? []).filter((t) => showAll || t.recommended);
  const reassign = !!c.technicianId;
  return (
    <Dialog
      open={open}
      onClose={onClose}
      size="lg"
      title={reassign ? 'Reassign technician' : 'Assign technician'}
      description={
        data?.recommendedSpecializations.length ? (
          <>
            {c.category} → recommended: <b className="text-ink">{data.recommendedSpecializations.join(', ')}</b>
          </>
        ) : (
          'Choose the technician best suited for this job.'
        )
      }
      footer={
        <>
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button
            icon={UserPlus}
            disabled={!selected}
            loading={act.isPending}
            onClick={() => {
              const t = data?.technicians.find((x) => x.id === selected);
              act.mutate({ action: 'assign', body: { technicianId: selected, instructions }, success: `${t?.name} ${reassign ? 'reassigned' : 'assigned'} · technician notified` }, { onSuccess: onClose });
            }}
          >
            {reassign ? 'Reassign' : 'Assign'} technician
          </Button>
        </>
      }
    >
      <div className="mb-3 flex items-center justify-between">
        <span className="text-[13px] font-medium text-ink">{showAll ? 'All technicians' : 'Recommended technicians'}</span>
        <button onClick={() => setShowAll((s) => !s)} className="text-xs font-medium text-brand-600 hover:underline">
          {showAll ? 'Show recommended only' : 'Show all technicians'}
        </button>
      </div>
      {isLoading ? (
        <div className="flex justify-center py-8">
          <Spinner />
        </div>
      ) : techs.length === 0 ? (
        <div className="rounded-xl border border-dashed border-line px-4 py-8 text-center text-sm text-ink-mute">
          No matching technician in this society.{' '}
          <button className="font-medium text-brand-600" onClick={() => setShowAll(true)}>
            Show all
          </button>
        </div>
      ) : (
        <div className="space-y-2">
          {techs.map((t) => {
            const current = t.id === c.technicianId;
            const disabled = !t.active || current;
            const load = t.workload ?? 0;
            return (
              <label
                key={t.id}
                className={cn(
                  'flex cursor-pointer items-center gap-3 rounded-xl border p-3 transition',
                  selected === t.id ? 'border-brand-500 bg-brand-50/60 ring-4 ring-brand-500/10' : 'border-line hover:border-brand-200',
                  disabled && 'cursor-not-allowed opacity-55',
                )}
              >
                <input type="radio" name="tech" className="h-4 w-4 accent-brand-600" checked={selected === t.id} disabled={disabled} onChange={() => setSelected(t.id)} />
                <Avatar name={t.name} />
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-sm font-semibold text-ink">{t.name}</span>
                    {t.recommended && <Badge className="bg-emerald-50 text-emerald-700 ring-emerald-200">Recommended</Badge>}
                    {current && <Badge className="bg-slate-100 text-slate-600 ring-slate-200">Currently assigned</Badge>}
                    {!t.active && <Badge className="bg-rose-50 text-rose-700 ring-rose-200">Inactive</Badge>}
                  </div>
                  <div className="text-xs text-ink-mute">
                    {t.specialization} · {t.phone}
                  </div>
                </div>
                <div className="text-right">
                  <div className={cn('text-sm font-semibold', load === 0 ? 'text-emerald-600' : load >= 3 ? 'text-orange-600' : 'text-ink')}>{load}</div>
                  <div className="text-[11px] text-ink-mute">active job{load === 1 ? '' : 's'}</div>
                </div>
              </label>
            );
          })}
        </div>
      )}
      <Field label="Assignment instructions" hint="Visible to the technician." className="mt-4">
        <Textarea value={instructions} onChange={(e) => setInstructions(e.target.value)} placeholder="e.g. Resident is available after 10 AM. Carry spare elbow joints." className="min-h-[72px]" />
      </Field>
    </Dialog>
  );
}

function PriorityDialog({ c, open, onClose }: { c: Complaint; open: boolean; onClose: () => void }) {
  const act = useComplaintAction(c.id);
  const [p, setP] = useState<Priority>(c.priority);
  const [remarks, setRemarks] = useState('');
  useEffect(() => {
    if (open) {
      setP(c.priority);
      setRemarks('');
    }
  }, [open, c.priority]);
  return (
    <Dialog
      open={open}
      onClose={onClose}
      size="sm"
      title="Change priority"
      footer={
        <>
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button disabled={p === c.priority} loading={act.isPending} onClick={() => act.mutate({ action: 'priority', method: 'PATCH', body: { priority: p, remarks }, success: `Priority set to ${PRIORITY_META[p].label}` }, { onSuccess: onClose })}>
            Update priority
          </Button>
        </>
      }
    >
      <div className="grid grid-cols-2 gap-2">
        {PRIORITIES.map((x) => (
          <button key={x} onClick={() => setP(x)} className={cn('rounded-lg border px-3 py-2.5 text-sm font-medium transition', p === x ? 'border-brand-500 bg-brand-50 text-brand-800 ring-4 ring-brand-500/10' : 'border-line hover:border-brand-200')}>
            <span className="mr-2 inline-block h-2 w-2 rounded-full" style={{ background: PRIORITY_META[x].color }} />
            {PRIORITY_META[x].label}
          </button>
        ))}
      </div>
      <Field label="Reason (optional)" className="mt-4">
        <Textarea value={remarks} onChange={(e) => setRemarks(e.target.value)} className="min-h-[64px]" />
      </Field>
    </Dialog>
  );
}

export function AdminActions({ c }: { c: Complaint }) {
  const { open, dialog } = useConfirm(c.id);
  const act = useComplaintAction(c.id);
  const [assign, setAssign] = useState(false);
  const [prio, setPrio] = useState(false);
  const [remark, setRemark] = useState('');
  const s = c.status;
  const finalState = s === 'CLOSED' || s === 'REJECTED';
  const canAssign = ['SUBMITTED', 'UNDER_REVIEW', 'ASSIGNED', 'ACCEPTED', 'IN_PROGRESS', 'ON_HOLD'].includes(s);

  return (
    <Card>
      <CardHeader title="Admin actions" subtitle={nextStepText(c)} icon={ShieldAlert} />
      <div className="space-y-2.5 p-5">
        {s === 'SUBMITTED' && (
          <Button variant="outline" className="w-full" icon={Eye} loading={act.isPending} onClick={() => act.mutate({ action: 'review', success: 'Marked as under review · resident notified' })}>
            Start review
          </Button>
        )}
        {canAssign && (
          <Button className="w-full" icon={c.technicianId ? Repeat : UserPlus} onClick={() => setAssign(true)} variant={c.technicianId ? 'outline' : 'primary'}>
            {c.technicianId ? 'Reassign technician' : 'Assign technician'}
          </Button>
        )}
        {s === 'RESOLVED' && (
          <>
            <Button variant="success" className="w-full" icon={BadgeCheck} onClick={() => open({ action: 'verify', title: 'Verify completed work', label: 'Verify work', variant: 'success', remark: { label: 'Verification remarks', placeholder: 'e.g. Checked on site, leak fixed.' }, success: 'Work verified · resident asked for feedback' })}>
              Verify work
            </Button>
            <Button variant="outline" className="w-full" icon={RotateCcw} onClick={() => open({ action: 'rework', title: 'Send back for rework', label: 'Send back', variant: 'danger', remark: { label: 'What needs to be fixed?', required: true }, success: 'Sent back to technician for rework' })}>
              Send back for rework
            </Button>
          </>
        )}
        {s === 'VERIFIED' && (
          <Button variant="dark" className="w-full" icon={Lock} onClick={() => open({ action: 'close', title: 'Close complaint', label: 'Close complaint', remark: { label: 'Closing remarks (optional)' }, success: 'Complaint closed' })}>
            Close complaint
          </Button>
        )}
        {!finalState && (
          <Button variant="ghost" className="w-full" icon={Flag} onClick={() => setPrio(true)}>
            Change priority
          </Button>
        )}
        {['SUBMITTED', 'UNDER_REVIEW', 'ASSIGNED'].includes(s) && (
          <Button variant="ghost" className="w-full text-rose-600 hover:bg-rose-50 hover:text-rose-700" icon={Ban} onClick={() => open({ action: 'reject', title: 'Reject complaint', label: 'Reject complaint', variant: 'danger', description: 'The resident will be notified with your reason.', remark: { label: 'Reason for rejection', required: true }, success: 'Complaint rejected · resident notified' })}>
            Reject complaint
          </Button>
        )}
        {finalState && <p className="text-center text-xs text-ink-mute">This complaint is {s.toLowerCase()}. No further actions required.</p>}
      </div>
      <div className="border-t border-line p-5">
        <Field label="Add admin remark">
          <Textarea value={remark} onChange={(e) => setRemark(e.target.value)} placeholder="Visible to resident and technician" className="min-h-[64px]" />
        </Field>
        <Button
          size="sm"
          variant="secondary"
          icon={MessageSquarePlus}
          className="mt-2"
          disabled={remark.trim().length < 3}
          loading={act.isPending && act.variables?.action === 'remarks'}
          onClick={() => act.mutate({ action: 'remarks', body: { remarks: remark.trim() }, success: 'Remark added' }, { onSuccess: () => setRemark('') })}
        >
          Add remark
        </Button>
      </div>
      {dialog}
      <AssignDialog c={c} open={assign} onClose={() => setAssign(false)} />
      <PriorityDialog c={c} open={prio} onClose={() => setPrio(false)} />
    </Card>
  );
}

function nextStepText(c: Complaint) {
  switch (c.status) {
    case 'SUBMITTED':
      return 'New complaint — review and assign a technician.';
    case 'UNDER_REVIEW':
      return c.assignmentStatus === 'REJECTED' ? 'Technician declined — please reassign.' : 'Assign the right technician.';
    case 'ASSIGNED':
      return 'Waiting for the technician to accept.';
    case 'ACCEPTED':
      return 'Technician accepted — work will start soon.';
    case 'IN_PROGRESS':
      return 'Work in progress.';
    case 'ON_HOLD':
      return 'Work is on hold.';
    case 'RESOLVED':
      return 'Technician marked resolved — verify the work.';
    case 'VERIFIED':
      return 'Verified — awaiting resident feedback or closure.';
    default:
      return 'No action needed.';
  }
}

// ====================== Technician ======================
export function TechActions({ c, anchorRef }: { c: Complaint; anchorRef?: React.Ref<HTMLDivElement> }) {
  const { open, dialog, act } = useConfirm(c.id);
  const [notes, setNotes] = useState('');
  const [kind, setKind] = useState<'before' | 'progress' | 'after'>('before');
  const [files, setFiles] = useState<File[]>([]);
  const [resolveOpen, setResolveOpen] = useState(false);
  const [resRemarks, setResRemarks] = useState('');
  const [resFiles, setResFiles] = useState<File[]>([]);
  const [resErr, setResErr] = useState('');
  const s = c.status;
  const pending = s === 'ASSIGNED' && c.assignmentStatus === 'PENDING';
  const working = ['ACCEPTED', 'IN_PROGRESS', 'ON_HOLD'].includes(s);
  const hasAfter = c.evidence.some((e) => e.kind === 'after');

  const sendProgress = () => {
    const fd = new FormData();
    fd.append('remarks', notes.trim());
    fd.append('kind', kind);
    files.forEach((f) => fd.append('images', f));
    act.mutate({ action: 'progress', body: fd, success: files.length ? `Progress saved with ${files.length} photo(s)` : 'Progress note saved' }, { onSuccess: () => { setNotes(''); setFiles([]); } });
  };

  const resolve = () => {
    if (resRemarks.trim().length < 3) return setResErr('Describe the work done (min 3 characters)');
    if (!resFiles.length && !hasAfter) return setResErr('Upload at least one "after" photo as completion evidence');
    setResErr('');
    const fd = new FormData();
    fd.append('remarks', resRemarks.trim());
    resFiles.forEach((f) => fd.append('images', f));
    act.mutate({ action: 'resolve', body: fd, success: 'Job marked resolved · admin notified for verification' }, { onSuccess: () => { setResolveOpen(false); setResRemarks(''); setResFiles([]); } });
  };

  return (
    <div ref={anchorRef} className="scroll-mt-24 space-y-4">
      <Card>
        <CardHeader title="Job actions" subtitle={pending ? 'Respond to this assignment.' : working ? 'Update the job as you work.' : 'No action required.'} icon={Play} />
        <div className="space-y-2.5 p-5">
          {pending && (
            <>
              {c.assignmentInstructions && <div className="rounded-lg border border-brand-100 bg-brand-50/60 p-3 text-[13px] text-brand-900"><b>Instructions:</b> {c.assignmentInstructions}</div>}
              <Button variant="success" className="w-full" icon={ThumbsUp} loading={act.isPending && act.variables?.action === 'accept'} onClick={() => act.mutate({ action: 'accept', success: 'Assignment accepted · admin and resident notified' })}>
                Accept assignment
              </Button>
              <Button variant="outline" className="w-full text-rose-600" icon={ThumbsDown} onClick={() => open({ action: 'decline', title: 'Decline assignment', label: 'Decline', variant: 'danger', remark: { label: 'Reason', placeholder: 'e.g. Outside my expertise / on leave today', required: true }, success: 'Assignment declined · admin notified' })}>
                Decline
              </Button>
            </>
          )}
          {s === 'ACCEPTED' && (
            <Button className="w-full" icon={Play} loading={act.isPending} onClick={() => act.mutate({ action: 'start', success: 'Status updated to In Progress' })}>
              Start work (In Progress)
            </Button>
          )}
          {s === 'ON_HOLD' && (
            <Button className="w-full" icon={Play} loading={act.isPending} onClick={() => act.mutate({ action: 'start', success: 'Work resumed' })}>
              Resume work
            </Button>
          )}
          {s === 'IN_PROGRESS' && (
            <>
              <Button variant="success" className="w-full" icon={CheckCircle2} onClick={() => setResolveOpen(true)}>
                Mark resolved
              </Button>
              <Button variant="outline" className="w-full" icon={PauseCircle} onClick={() => open({ action: 'hold', title: 'Put job on hold', label: 'Put on hold', remark: { label: 'Reason', placeholder: 'e.g. Waiting for spare part', required: true }, success: 'Job put on hold' })}>
                Put on hold
              </Button>
            </>
          )}
          {!pending && !working && <p className="text-center text-xs text-ink-mute">{s === 'RESOLVED' ? 'Awaiting admin verification.' : `This job is ${s.replace('_', ' ').toLowerCase()}.`}</p>}
        </div>
      </Card>

      {working && (
        <Card>
          <CardHeader title="Update work progress" subtitle="Add notes and before / after photos." icon={Upload} />
          <div className="space-y-3 p-5">
            <Textarea value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="What did you find / do?" className="min-h-[72px]" />
            <Select value={kind} onChange={(e) => setKind(e.target.value as typeof kind)}>
              <option value="before">Photos are: Before work</option>
              <option value="progress">Photos are: During work</option>
              <option value="after">Photos are: After work (completion evidence)</option>
            </Select>
            <ImageUploader files={files} onChange={setFiles} compact label="Add photos" />
            <Button className="w-full" variant="secondary" icon={Upload} disabled={!notes.trim() && !files.length} loading={act.isPending && act.variables?.action === 'progress'} onClick={sendProgress}>
              Save progress update
            </Button>
          </div>
        </Card>
      )}

      <Dialog
        open={resolveOpen}
        onClose={() => setResolveOpen(false)}
        title="Mark job as resolved"
        description="The society admin will verify your work."
        footer={
          <>
            <Button variant="outline" onClick={() => setResolveOpen(false)}>
              Cancel
            </Button>
            <Button variant="success" icon={CheckCircle2} loading={act.isPending} onClick={resolve}>
              Mark resolved
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          {resErr && <div className="rounded-lg bg-rose-50 px-3 py-2 text-sm font-medium text-rose-700">{resErr}</div>}
          <Field label="Work completed" required>
            <Textarea value={resRemarks} onChange={(e) => setResRemarks(e.target.value)} placeholder="e.g. Replaced corroded pipe joint and tested for leaks." />
          </Field>
          <div>
            <div className="mb-1.5 text-[13px] font-medium">
              Completion evidence (after photos){!hasAfter && <span className="text-rose-500">*</span>}
            </div>
            <ImageUploader files={resFiles} onChange={setResFiles} label="Upload after photos" />
            {hasAfter && <p className="mt-1.5 text-xs text-emerald-600">You already uploaded an after photo; more are optional.</p>}
          </div>
        </div>
      </Dialog>
      {dialog}
    </div>
  );
}

// ====================== Resident ======================
export function ResidentActions({ c, trackLink }: { c: Complaint; trackLink: string }) {
  const { open, dialog } = useConfirm(c.id);
  const act = useComplaintAction(c.id);
  const settings = useSettings();
  const [rating, setRating] = useState(0);
  const [hover, setHover] = useState(0);
  const [comment, setComment] = useState('');
  const canFeedback = ['VERIFIED', 'CLOSED'].includes(c.status) && !c.feedback;
  const windowDays = settings.data?.reopenWindowDays ?? 7;
  const withinWindow = !c.resolvedAt || Date.now() - new Date(c.resolvedAt).getTime() <= windowDays * 86400000;
  const canReopen = ['RESOLVED', 'VERIFIED', 'CLOSED'].includes(c.status) && c.reopenCount < 2 && withinWindow;

  return (
    <div className="space-y-4">
      {canFeedback && (
        <Card className="overflow-hidden border-amber-200">
          <div className="bg-gradient-to-br from-amber-50 to-white p-5">
            <div className="flex items-center gap-2 text-sm font-semibold text-amber-900">
              <Star className="h-4 w-4 fill-amber-400 text-amber-400" /> How was the service?
            </div>
            <p className="mt-0.5 text-xs text-amber-800/80">Your rating helps the society improve. Submitting closes this complaint.</p>
            <div className="mt-3 flex gap-1" onMouseLeave={() => setHover(0)}>
              {[1, 2, 3, 4, 5].map((i) => (
                <button key={i} onMouseEnter={() => setHover(i)} onClick={() => setRating(i)} aria-label={`${i} star`}>
                  <Star className={cn('h-8 w-8 transition', (hover || rating) >= i ? 'fill-amber-400 text-amber-400' : 'text-slate-300')} />
                </button>
              ))}
            </div>
            <Textarea value={comment} onChange={(e) => setComment(e.target.value)} placeholder="Anything you'd like to share? (optional)" className="mt-3 min-h-[64px] bg-white" />
            <Button className="mt-3 w-full" disabled={!rating} loading={act.isPending} onClick={() => act.mutate({ action: 'feedback', body: { rating, comment }, success: 'Thanks for your feedback! Complaint closed.' })}>
              Submit feedback
            </Button>
          </div>
        </Card>
      )}
      <Card className="p-5">
        <div className="space-y-2.5">
          <Link to={trackLink} className="flex w-full items-center justify-center gap-2 rounded-lg bg-brand-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-brand-700">
            <Route className="h-4 w-4" /> Full tracking view
          </Link>
          {canReopen && (
            <Button variant="outline" className="w-full" icon={RotateCcw} onClick={() => open({ action: 'reopen', title: 'Reopen complaint', label: 'Reopen', variant: 'danger', description: `You can reopen within ${windowDays} days of resolution (max 2 times).`, remark: { label: 'What is still wrong?', required: true }, success: 'Complaint reopened · admin notified' })}>
              Issue not fixed? Reopen
            </Button>
          )}
          {['SUBMITTED', 'UNDER_REVIEW', 'ASSIGNED', 'ACCEPTED', 'IN_PROGRESS', 'ON_HOLD'].includes(c.status) && (
            <p className="flex items-center justify-center gap-1.5 text-xs text-ink-mute">
              <Hourglass className="h-3.5 w-3.5" /> We'll notify you at every update.
            </p>
          )}
        </div>
      </Card>
      {c.feedback && (
        <Card className="p-5">
          <div className="text-[13px] font-semibold text-ink">Your feedback</div>
          <div className="mt-2">
            <Stars rating={c.feedback.rating} size="lg" />
          </div>
          {c.feedback.comment && <p className="mt-2 text-sm text-ink-soft">"{c.feedback.comment}"</p>}
        </Card>
      )}
      {dialog}
    </div>
  );
}
