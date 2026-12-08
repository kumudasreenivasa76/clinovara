import React, { useEffect, useMemo, useState } from 'react';
import {
  IconLayoutGrid, IconLogout, IconArmchair, IconPlayerPlay, IconCheck, IconAlertTriangle, IconUser, IconNotes, IconDental,
  IconPhoto, IconPill, IconClock, IconHourglass, IconFileAlert, IconArrowBackUp, IconCircleCheck, IconCalendarEvent, IconStethoscope,
} from '@tabler/icons-react';
import Logo from '../components/Logo.jsx';
import InstallApp from '../components/InstallApp.jsx';
import { get, post, patch } from '../lib/api.js';
import { fullName, fmtTime, minutesSince } from '../lib/format.js';
import { useToast } from '../components/ui.jsx';
import { ChartDrawer, FinishVisit, ageOf } from './DoctorDashboard.jsx';
import { RxBuilder } from './DoctorTools2.jsx';

/* The dentist's chairside screen for a tablet: who is in the chair, what to watch out for, one tap to their record,
   prescription or Finish visit, and who is next. The full dashboard stays one tap away. */

const WAITING = ['ready', 'arrived', 'checking_in', 'needs_attention'];
const waitFor = (iso) => { const m = minutesSince(iso); return m >= 120 ? `${Math.floor(m / 60)} h` : `${m} min`; };
const byArrival = (a, b) => (a.stage === 'ready' ? 0 : 1) - (b.stage === 'ready' ? 0 : 1) || (a.visit.arrivedAt || '').localeCompare(b.visit.arrivedAt || '');

export default function ChairScreen({ me, onFull, onLogout }) {
  const toast = useToast();
  const [providerId, setProviderId] = useState(() => me.providerId || (() => { try { return localStorage.getItem('clinovara.provider') || ''; } catch { return ''; } })());
  const [data, setData] = useState(null);
  const [busy, setBusy] = useState(null);
  const [chart, setChart] = useState(null); // { patientId, tab }
  const [rx, setRx] = useState(null);
  const [finishing, setFinishing] = useState(null);
  const [clock, setClock] = useState(new Date());

  const load = () => get(`/api/doctor/dashboard?days=1${providerId ? `&providerId=${providerId}` : ''}`).then(setData).catch(() => {});
  useEffect(() => { load(); const i = setInterval(load, 6000); return () => clearInterval(i); }, [providerId]); // eslint-disable-line
  useEffect(() => { const c = setInterval(() => setClock(new Date()), 15000); return () => clearInterval(c); }, []);

  const rows = data?.today?.board || [];
  const inChair = useMemo(() => rows.filter((r) => r.visit && r.stage === 'brought_back').sort((a, b) => (b.visit.broughtBackAt || '').localeCompare(a.visit.broughtBackAt || ''))[0] || null, [rows]);
  const called = rows.filter((r) => r.visit && r.stage === 'called');
  const waiting = rows.filter((r) => r.visit && WAITING.includes(r.stage)).sort(byArrival);
  const later = rows.filter((r) => r.stage === 'expected').sort((a, b) => a.appointment.start.localeCompare(b.appointment.start));
  const done = rows.filter((r) => r.stage === 'done');

  const act = async (key, fn, ok) => {
    setBusy(key);
    try { const out = await fn(); if (ok) toast(ok); await load(); return out; }
    catch (e) { toast(e.message || 'Something went wrong', 'error'); return undefined; }
    finally { setBusy(null); }
  };
  const setStatus = (r, status, ok) => act(r.appointment.id, () => patch(`/api/arrivals/visits/${r.visit.id}`, { status }), ok);
  const callNext = () => act('next', () => post('/api/arrivals/call-next', { providerId: data.provider.id }))
    .then((out) => { if (out?.called) toast(`Called ${out.called.token}. It shows on the waiting-room screen.`); else if (out) toast('No one is waiting'); });
  const open = (r, tab) => setChart({ patientId: r.patient.id, tab });

  if (!data) return <div className="sd ch"><div className="sd-empty"><div className="spin" /></div></div>;
  if (!data.provider) return (
    <div className="sd ch">
      <Header me={me} clock={clock} onFull={onFull} onLogout={onLogout} />
      <section className="ch-pick">
        <h2>Who are you?</h2>
        <p className="muted">Your login is not linked to a dentist yet. Pick your name; the clinic owner can link it for good under Settings → Team.</p>
        <div className="sd-choices">{(data.providers || []).map((p) => <button key={p.id} className="sd-choice tall" onClick={() => { setProviderId(p.id); try { localStorage.setItem('clinovara.provider', p.id); } catch { /* ignore */ } }}><span className="sd-choice-main">{p.name}</span><span className="sd-choice-sub">{p.specialty || p.role}</span></button>)}</div>
      </section>
    </div>
  );

  const p = data.provider;
  const nowRow = inChair || called[0] || null;
  return (
    <div className="sd ch">
      <Header me={me} provider={p} clock={clock} onFull={onFull} onLogout={onLogout} stats={{ done: done.length, total: rows.filter((r) => r.stage !== 'no_show').length }} />

      <div className="ch-grid">
        <section className="ch-now" aria-label="In your chair">
          {nowRow ? (
            <NowCard row={nowRow} mode={inChair ? 'chair' : 'called'} busy={busy === nowRow.appointment.id}
              onSeat={() => setStatus(nowRow, 'brought_back', 'In your chair')}
              onBack={() => setStatus(nowRow, 'ready', 'Back in the waiting list')}
              onOpen={(tab) => open(nowRow, tab)} onRx={() => setRx(nowRow.patient.id)} onFinish={() => setFinishing(nowRow)} />
          ) : (
            <div className="ch-empty">
              <IconArmchair size={56} stroke={1.3} />
              <h2>Your chair is free</h2>
              {waiting[0] ? (
                <button className="sd-btn big ch-callnext" disabled={busy === 'next'} onClick={callNext}>
                  <IconPlayerPlay size={26} />Call next<span className="ch-callnext-who"><b>{waiting[0].visit.token}</b> {fullName(waiting[0].patient)}</span>
                </button>
              ) : later[0] ? <p className="muted">No one is waiting. Next booked: <b>{fmtTime(later[0].appointment.start)}</b>, {fullName(later[0].patient)}.</p>
                : <p className="muted">No one is waiting and nothing else is booked today.</p>}
            </div>
          )}
          {inChair && called.map((r) => (
            <div key={r.appointment.id} className="ch-walking">
              <span className="sd-token small">{r.visit.token}</span>
              <div className="grow"><b>{fullName(r.patient)}</b> is walking in</div>
              <button className="sd-btn soft" disabled={busy === r.appointment.id} onClick={() => setStatus(r, 'brought_back', 'In your chair')}><IconArmchair size={20} />Seated</button>
            </div>
          ))}
        </section>

        <aside className="ch-side">
          <div className="ch-side-head"><h2>Next <span>{waiting.length}</span></h2>{waiting.length > 0 && nowRow && <button className="sd-btn" disabled={busy === 'next'} onClick={callNext}><IconPlayerPlay size={20} />Call next</button>}</div>
          {waiting.length === 0 && <div className="ch-none">No one waiting.</div>}
          {waiting.map((r, i) => (
            <div key={r.appointment.id} className={`ch-q ${i === 0 ? 'first' : ''}`} onClick={() => open(r)} role="button" tabIndex={0}>
              <span className="sd-token small">{r.visit.token}</span>
              <div className="grow">
                <div className="ch-q-name">{fullName(r.patient)}</div>
                <div className="sd-meta"><span>{r.visitType?.name}</span><span><IconHourglass size={14} />{waitFor(r.visit.arrivedAt)}</span>
                  {r.alerts?.some((a) => a.level === 'high') && <span className="bad"><IconAlertTriangle size={14} />Alert</span>}
                  {r.missing?.length > 0 && <span className="warn"><IconFileAlert size={14} />Forms</span>}</div>
              </div>
              <button className="sd-btn soft" disabled={busy === r.appointment.id} onClick={(e) => { e.stopPropagation(); setStatus(r, 'called', `Called ${r.visit.token}`); }}><IconPlayerPlay size={18} />Call in</button>
            </div>
          ))}

          {later.length > 0 && <>
            <div className="ch-side-head"><h3>Later today <span>{later.length}</span></h3></div>
            {later.map((r) => (
              <div key={r.appointment.id} className="ch-q later" onClick={() => open(r)} role="button" tabIndex={0}>
                <span className="ch-time">{fmtTime(r.appointment.start)}</span>
                <div className="grow"><div className="ch-q-name">{fullName(r.patient)}</div><div className="sd-meta"><span>{r.visitType?.name}</span>{r.alerts?.some((a) => a.level === 'high') && <span className="bad"><IconAlertTriangle size={14} />Alert</span>}</div></div>
              </div>
            ))}
          </>}

          {done.length > 0 && <>
            <div className="ch-side-head"><h3>Finished <span>{done.length}</span></h3></div>
            <div className="ch-done">{done.map((r) => <button key={r.appointment.id} onClick={() => open(r)}><IconCircleCheck size={16} />{fullName(r.patient)}</button>)}</div>
          </>}
        </aside>
      </div>

      {chart && <ChartDrawer providerId={p.id} patientId={chart.patientId} initialTab={chart.tab} board={rows} onClose={() => { setChart(null); load(); }} onFinish={(row) => { setChart(null); setFinishing(row); }} />}
      {rx && <RxBuilder patientId={rx} providerId={p.id} onClose={() => setRx(null)} onDone={() => setRx(null)} />}
      {finishing && <FinishVisit row={finishing} data={data} onClose={() => setFinishing(null)} onDone={() => { setFinishing(null); load(); }} />}
    </div>
  );
}

function Header({ me, provider, clock, onFull, onLogout, stats }) {
  return (
    <header className="sd-head">
      <div className="sd-brand">
        <div className="brand-mark"><Logo size={28} /></div>
        <div>
          <div className="sd-clinic">{provider?.name || me?.user?.name}</div>
          <div className="sd-clock">{provider ? `${provider.specialty || provider.role} · ` : ''}{fmtTime(clock.toISOString())}{stats?.total ? ` · ${stats.done} of ${stats.total} seen` : ''}</div>
        </div>
      </div>
      <div className="sd-head-tools">
        <InstallApp kind="chair" />
        <button className="sd-tool" onClick={() => onFull()}><IconLayoutGrid size={20} /><span>Full view</span></button>
        {onLogout && <button className="sd-tool icon" onClick={onLogout} aria-label="Log out" title="Log out"><IconLogout size={20} /></button>}
      </div>
    </header>
  );
}

function NowCard({ row, mode, busy, onSeat, onBack, onOpen, onRx, onFinish }) {
  const pt = row.patient || {};
  const high = (row.alerts || []).filter((a) => a.level === 'high');
  const other = (row.alerts || []).filter((a) => a.level !== 'high');
  const since = mode === 'chair' ? row.visit.broughtBackAt : row.visit.calledAt;
  return (
    <div className={`ch-card ${mode}`}>
      <div className="ch-eyebrow">{mode === 'chair' ? <><IconArmchair size={18} />In your chair</> : <><IconPlayerPlay size={18} />Called, walking in</>}{since ? <span>· {minutesSince(since)} min</span> : null}</div>
      <div className="ch-who">
        <span className="sd-token">{row.visit.token}</span>
        <div>
          <div className="ch-name">{fullName(pt)}</div>
          <div className="ch-sub">{[pt.dob ? `${ageOf(pt.dob)} yrs` : '', pt.gender, row.visitType?.name, `booked ${fmtTime(row.appointment.start)}`].filter(Boolean).join(' · ')}</div>
        </div>
      </div>
      {row.appointment.notes && <div className="ch-note"><IconCalendarEvent size={18} />{row.appointment.notes}</div>}
      {row.chiefComplaint && <div className="ch-says"><span>Patient says</span>“{row.chiefComplaint}”</div>}
      <div className="ch-alerts">
        {high.map((a, i) => <span key={`h${i}`} className="ch-alert high"><IconAlertTriangle size={18} />{a.text}</span>)}
        {other.map((a, i) => <span key={`o${i}`} className={`ch-alert ${a.level === 'medium' ? 'medium' : ''}`}>{a.text}</span>)}
        {!row.alerts?.length && <span className="ch-alert ok"><IconCheck size={18} />No medical alerts on the form</span>}
        {row.missing?.length > 0 && <span className="ch-alert medium"><IconFileAlert size={18} />Forms not finished</span>}
      </div>

      {mode === 'called' ? (
        <div className="ch-actions two">
          <button className="ch-act primary" disabled={busy} onClick={onSeat}><IconArmchair size={30} />Seated in chair</button>
          <button className="ch-act" onClick={() => onOpen()}><IconUser size={30} />Patient profile</button>
          <button className="ch-act quiet" disabled={busy} onClick={onBack}><IconArrowBackUp size={26} />Not here, back to waiting</button>
        </div>
      ) : (
        <div className="ch-actions">
          <button className="ch-act" onClick={() => onOpen('summary')}><IconUser size={30} />Profile</button>
          <button className="ch-act" onClick={() => onOpen('notes')}><IconNotes size={30} />Notes</button>
          <button className="ch-act" onClick={() => onOpen('teeth')}><IconDental size={30} />Tooth chart</button>
          <button className="ch-act" onClick={() => onOpen('photos')}><IconPhoto size={30} />Photos &amp; X-rays</button>
          <button className="ch-act" onClick={onRx}><IconPill size={30} />Prescribe</button>
          <button className="ch-act" onClick={() => onOpen('treatment')}><IconStethoscope size={30} />Treatment plan</button>
          <button className="ch-act primary wide" onClick={onFinish}><IconCheck size={30} />Finish visit</button>
        </div>
      )}
      {mode === 'chair' && <div className="ch-hint"><IconClock size={15} />Finishing sends the patient to the front desk for payment, with your notes and aftercare.</div>}
    </div>
  );
}
