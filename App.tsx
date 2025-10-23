import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Download, LogOut, MapPin, QrCode, User, Camera, Play, Square, CheckCircle2, Bell, ClipboardList, FileText, Bug } from 'lucide-react';

const uid = () => Math.random().toString(36).slice(2,10);
const nowISO = () => new Date().toISOString();
const fmtTime = (iso: string) => new Date(iso).toLocaleString();
const STORAGE_KEY = 'interpro_app_state_v2';

type ChecklistItem = { id: string; label: string; done?: boolean; notes?: string };
type Site = { id: string; name: string; address: string; scope: ChecklistItem[] };
type Job = { id: string; siteId: string; title: string; start: string; end: string | null; notes: string; photos: {id:string; name:string}[]; checklist: ChecklistItem[] };
type Incident = { id: string; siteId: string; time: string; type: string; details: string; photoIds: string[] };
type AppState = { user: {name:string; role:string; staffId:string} | null; activeSiteId: string | null; jobs: Job[]; incidents: Incident[] };

const mockSites: Site[] = [
  { id: 'site-office-01', name: 'Interpro HQ (Office)', address: 'Unit 2, 40 Irvine Drive, Malaga WA 6090', scope: [
    { id: 'of1', label: 'Reception & common areas: dust and disinfect high-touch points (daily)' },
    { id: 'of2', label: 'Vacuum carpets; mop hard floors with hospital-grade disinfectant (daily)' },
    { id: 'of3', label: 'Empty bins and replace liners (daily)' },
    { id: 'of4', label: 'Kitchenette: benches, sink, appliance exteriors (daily)' },
    { id: 'of5', label: 'Bathrooms: toilets, basins, mirrors, restock consumables (daily)' },
  ]},
  { id: 'site-retail-01', name: 'Retail Site', address: 'Standard Retail – Perth Metro', scope: [
    { id: 'rt1', label: 'Dust shelving & POS counters (daily)' },
    { id: 'rt2', label: 'Glass & entry doors (daily)' },
    { id: 'rt3', label: 'Vacuum/mop floors (daily)' },
    { id: 'rt4', label: 'Bins & cardboard to waste area (daily)' },
    { id: 'rt5', label: 'Toilets & staff room clean (daily)' },
  ]},
  { id: 'site-school-01', name: 'School (Standard Block)', address: 'Perth Metro – Education', scope: [
    { id: 'sc1', label: 'Classrooms: desks, touch points, empty bins (daily)' },
    { id: 'sc2', label: 'Hallways & admin: vacuum/mop (daily)' },
    { id: 'sc3', label: 'Toilets & amenities: disinfect & restock (daily)' },
    { id: 'sc4', label: 'Spot clean glass/doors (daily)' },
  ]},
  { id: 'site-aged-01', name: 'Aged Care (Wing)', address: 'Perth Metro – Aged Care', scope: [
    { id: 'ag1', label: 'Resident rooms: high-touch disinfect, dust, vacuum/mop (daily)' },
    { id: 'ag2', label: 'Common areas & dining: surfaces & floors (daily)' },
    { id: 'ag3', label: 'Ensuite/toilets: disinfect & restock (daily)' },
  ]},
  { id: 'site-health-01', name: 'Healthcare Clinic', address: 'Perth Metro – Healthcare', scope: [
    { id: 'hc1', label: 'Waiting & consult rooms: disinfect touch points (daily)' },
    { id: 'hc2', label: 'Floors: vacuum/mop (daily)' },
    { id: 'hc3', label: 'Bathrooms: clinical clean & restock (daily)' },
  ]},
  { id: 'site-industrial-01', name: 'Warehouse / Industrial', address: 'Perth Metro – Industrial', scope: [
    { id: 'in1', label: 'Sweep/mop warehouse walkways (daily)' },
    { id: 'in2', label: 'Office & lunchroom clean (daily)' },
    { id: 'in3', label: 'Amenities disinfect & restock (daily)' },
  ]},
];

function useLocalState<T>(defaultState: T) {
  const [state, setState] = useState<T>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      return saved ? JSON.parse(saved) as T : defaultState;
    } catch {
      return defaultState;
    }
  });
  useEffect(() => { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); }, [state]);
  return [state, setState] as const;
}

function runDevTests() {
  const tests: {name:string; passed:boolean; message:string}[] = [];
  tests.push({ name: 'Sites list is non-empty', passed: Array.isArray(mockSites) && mockSites.length >= 3, message: `count=${mockSites.length}` });
  tests.push({ name: 'Each site has at least 3 checklist items', passed: mockSites.every(s => Array.isArray(s.scope) && s.scope.length >= 3), message: mockSites.map(s => `${s.id}:${s.scope?.length ?? 0}`).join(', ') });
  const ids = new Set(Array.from({length:50}, ()=>uid()));
  tests.push({ name: 'UIDs appear unique in sample of 50', passed: ids.size===50, message: `unique=${ids.size}` });
  return tests;
}

export default function App() {
  const [app, setApp] = useLocalState<AppState>({ user: null, activeSiteId: null, jobs: [], incidents: [] });
  const [testResults, setTestResults] = useState(runDevTests());

  const activeSite = useMemo(() => mockSites.find(s => s.id === app.activeSiteId) || null, [app.activeSiteId]);
  const [name, setName] = useState('');
  const [role, setRole] = useState('Cleaner');
  const [staffId, setStaffId] = useState('');

  const isLoggedIn = !!app.user;
  const login = () => {
    if (!name.trim()) return alert('Enter your name');
    const user = { name: name.trim(), role, staffId: staffId.trim() || uid() };
    setApp({ ...app, user });
  };
  const logout = () => setApp({ user: null, activeSiteId: null, jobs: [], incidents: [] });

  const selectSite = (siteId: string) => setApp({ ...app, activeSiteId: siteId });

  const startJob = () => {
    if (!activeSite) return alert('Select a site first');
    if (app.jobs.some(j => !j.end)) return alert('You already have an active job. Stop it first.');
    const newJob: Job = {
      id: uid(),
      siteId: activeSite.id,
      title: `Routine Clean – ${activeSite.name}`,
      start: nowISO(),
      end: null,
      notes: '',
      photos: [],
      checklist: (activeSite.scope || []).map(i => ({ ...i, done: false, notes: '' })),
    };
    setApp({ ...app, jobs: [newJob, ...app.jobs] });
  };

  const stopJob = (jobId: string) => setApp({ ...app, jobs: app.jobs.map(j => (j.id===jobId ? { ...j, end: nowISO() } : j)) });
  const toggleChecklist = (jobId: string, itemId: string) => setApp({ ...app, jobs: app.jobs.map(j => j.id===jobId ? { ...j, checklist: j.checklist.map(ci => ci.id===itemId ? { ...ci, done: !ci.done } : ci) } : j) });
  const updateJobNotes = (jobId: string, val: string) => setApp({ ...app, jobs: app.jobs.map(j => j.id===jobId ? { ...j, notes: val } : j) });
  const attachPhotos = (jobId: string, files: FileList | null) => {
    const fileArr = Array.from(files || []);
    const mapped = fileArr.map(f => ({ id: uid(), name: f.name }));
    setApp({ ...app, jobs: app.jobs.map(j => j.id===jobId ? { ...j, photos: [...j.photos, ...mapped] } : j) });
  };

  const [incidentDraft, setIncidentDraft] = useState({ type: 'Hazard', details: '' });
  const logIncident = () => {
    if (!activeSite) return alert('Select a site first');
    if (!incidentDraft.details.trim()) return alert('Please add incident details');
    const rec: Incident = { id: uid(), siteId: activeSite.id, time: nowISO(), type: incidentDraft.type, details: incidentDraft.details.trim(), photoIds: [] };
    setApp({ ...app, incidents: [rec, ...app.incidents] });
    setIncidentDraft({ type: 'Hazard', details: '' });
  };

  const exportJSON = () => {
    const blob = new Blob([JSON.stringify(app, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `interpro-report-${new Date().toISOString().slice(0,10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const todayJobs = useMemo(() => {
    const today = new Date();
    const y = today.getFullYear(), m = today.getMonth(), d = today.getDate();
    const start = new Date(y, m, d).getTime();
    const end = new Date(y, m, d + 1).getTime();
    return app.jobs.filter(j => {
      const t = new Date(j.start).getTime();
      return t >= start && t < end;
    });
  }, [app.jobs]);

  if (!isLoggedIn) {
    return (
      <div style={s.full}>
        <div style={s.card}>
          <div style={s.h2}>Interpro – Staff & Site Access</div>
          <div style={s.row}><User size={16}/><span style={s.muted}>Quick sign-in (demo only)</span></div>
          <input placeholder="Your name" value={name} onChange={e=>setName(e.target.value)} style={s.input}/>
          <select value={role} onChange={e=>setRole(e.target.value)} style={s.input}>
            <option>Cleaner</option>
            <option>Supervisor</option>
            <option>Site Manager</option>
          </select>
          <input placeholder="Staff ID (optional)" value={staffId} onChange={e=>setStaffId(e.target.value)} style={s.input}/>
          <button style={s.btn} onClick={login}>Continue</button>
        </div>
      </div>
    );
  }

  return (
    <div>
      {/* Top Bar */}
      <div style={s.topbar}>
        <div style={s.toprow}>
          <div style={s.badge}>Interpro</div>
          <div style={{marginLeft:'auto', display:'flex', alignItems:'center', gap:8, color:'#334155', fontSize:14}}>
            <MapPin size={16}/>
            <span>{activeSite ? `${activeSite.name} · ${activeSite.address}` : 'No site selected'}</span>
            {/* Site picker */}
            <details>
              <summary style={s.btnOutline}><QrCode size={16} style={{marginRight:6}}/> Scan/Select Site</summary>
              <div style={s.sheet}>
                <div style={s.h3}>Select a site</div>
                <div style={{display:'grid', gap:8}}>
                  {mockSites.map(sit => (
                    <div key={sit.id} onClick={()=>selectSite(sit.id)} style={{...s.siteCard, outline: activeSite?.id===sit.id ? '2px solid #0f172a' : '1px solid #e2e8f0'}}>
                      <div style={{fontWeight:600}}>{sit.name}</div>
                      <div style={{fontSize:13, color:'#475569'}}>{sit.address}</div>
                    </div>
                  ))}
                </div>
                <div style={{fontSize:12, color:'#64748b', marginTop:8}}>QR scan placeholder – in production this opens camera to scan a site QR and auto-select.</div>
              </div>
            </details>
            <div style={s.divider}/>
            <span>{app.user!.name} ({app.user!.role})</span>
            <button onClick={logout} style={s.ghost}><LogOut size={16}/></button>
          </div>
        </div>
      </div>

      {/* Main */}
      <div style={s.container}>
        {/* Tabs */}
        <div style={s.tabs}>
          <Tabbar tabs={['dashboard','jobs','incidents','reports']} />
        </div>

        {/* Dashboard */}
        <Section id="dashboard">
          <div style={s.grid}>
            <div style={{...s.card, gridColumn:'span 2'}}>
              <div style={s.h3}>Today's Jobs</div>
              <div style={{display:'flex', gap:8}}>
                <button style={s.btn} onClick={startJob}><Play size={16} style={{marginRight:6}}/> Start Job</button>
                <button style={s.btnOutline} onClick={exportJSON}><Download size={16} style={{marginRight:6}}/> Export JSON</button>
              </div>
              {todayJobs.length === 0 && <div style={s.muted}>No jobs started yet today.</div>}
              <div style={{display:'grid', gap:8}}>
                {todayJobs.map(job => (
                  <JobCardSimple key={job.id} job={job} onStop={()=>stopJob(job.id)} onToggle={(itemId)=>toggleChecklist(job.id, itemId)} onJobNotes={(v)=>updateJobNotes(job.id, v)} onAttach={(files)=>attachPhotos(job.id, files)} />
                ))}
              </div>
            </div>

            <div style={s.card}>
              <div style={s.h3}>Quick Actions</div>
              <div style={{display:'grid', gap:8}}>
                <button style={s.btnOutline}><ClipboardList size={16} style={{marginRight:6}}/> View Site Scope</button>
                <button style={s.btnOutline}><Camera size={16} style={{marginRight:6}}/> Upload Before/After</button>
                <button style={s.btnOutline}><Bell size={16} style={{marginRight:6}}/> Notify Supervisor</button>
                <div style={{...s.muted, marginTop:6}}>All data is saved locally for offline use. Syncing would be added in production.</div>
              </div>
            </div>
          </div>
        </Section>

        {/* Jobs */}
        <Section id="jobs">
          <div style={{display:'flex', gap:8}}>
            <button style={s.btn} onClick={startJob}><Play size={16} style={{marginRight:6}}/> Start Job</button>
            <button style={s.btnOutline} onClick={exportJSON}><Download size={16} style={{marginRight:6}}/> Export JSON</button>
          </div>
          {app.jobs.length === 0 ? <div style={s.muted}>No jobs yet. Start your first job from Dashboard.</div> : (
            <div style={{display:'grid', gap:8}}>
              {app.jobs.map(job => (
                <JobCardSimple key={job.id} job={job} onStop={()=>stopJob(job.id)} onToggle={(itemId)=>toggleChecklist(job.id, itemId)} onJobNotes={(v)=>updateJobNotes(job.id, v)} onAttach={(files)=>attachPhotos(job.id, files)} />
              ))}
            </div>
          )}
        </Section>

        {/* Incidents */}
        <Section id="incidents">
          <div style={s.card}>
            <div style={s.h3}>Log an Incident</div>
            <div style={{display:'grid', gridTemplateColumns:'1fr 2fr', gap:8}}>
              <select value={incidentDraft.type} onChange={e=>setIncidentDraft({...incidentDraft, type: e.target.value})} style={s.input}>
                <option>Hazard</option>
                <option>Injury</option>
                <option>Damage</option>
                <option>Near Miss</option>
              </select>
              <textarea rows={3} placeholder="Describe what happened…" value={incidentDraft.details} onChange={e=>setIncidentDraft({...incidentDraft, details: e.target.value})} style={s.textarea}/>
            </div>
            <div style={{display:'flex', gap:8, marginTop:8}}>
              <button style={s.btn} onClick={logIncident}><FileText size={16} style={{marginRight:6}}/> Save Incident</button>
            </div>
            <div style={{display:'grid', gap:8, marginTop:8}}>
              {app.incidents.map(i => (
                <div key={i.id} style={{...s.pill, display:'flex', gap:8}}>
                  <div style={s.badgeSecondary}>{i.type}</div>
                  <div>
                    <div style={{fontWeight:600}}>{activeSite?.id===i.siteId ? activeSite?.name : i.siteId}</div>
                    <div style={{...s.muted, fontSize:12}}>{fmtTime(i.time)}</div>
                    <div style={{marginTop:4}}>{i.details}</div>
                  </div>
                </div>
              ))}
              {app.incidents.length === 0 && <div style={s.muted}>No incidents logged yet.</div>}
            </div>
          </div>
        </Section>

        {/* Reports */}
        <Section id="reports">
          <div style={s.card}>
            <div style={{display:'flex', alignItems:'center', justifyContent:'space-between'}}>
              <div style={s.h3}>Daily Summary (Local)</div>
              <button style={s.btnOutline} onClick={()=>setTestResults(runDevTests())}><Bug size={16} style={{marginRight:6}}/> Run Self-Tests</button>
            </div>
            <div style={{display:'grid', gap:4, fontSize:14}}>
              <div style={{display:'flex', alignItems:'center', gap:6}}><CheckCircle2 size={16}/><span>Jobs today: {todayJobs.length}</span></div>
              <div style={{display:'flex', alignItems:'center', gap:6}}><Camera size={16}/><span>Total photos attached: {todayJobs.reduce((a,j)=>a+j.photos.length,0)}</span></div>
              <div style={{display:'flex', alignItems:'center', gap:6}}><ClipboardList size={16}/><span>Checklist items completed: {todayJobs.reduce((a,j)=>a+j.checklist.filter(c=>c.done).length,0)}</span></div>
            </div>
            <div style={{marginTop:8}}>
              <button style={s.btnOutline} onClick={exportJSON}><Download size={16} style={{marginRight:6}}/> Download JSON Report</button>
            </div>
            <div style={{...s.muted, marginTop:6, fontSize:12}}>In production, this would export a branded PDF with signatures and site sign-off, and sync to head office.</div>
            <div style={{marginTop:12}}>
              <div style={{fontWeight:600, marginBottom:6}}>Self-Tests</div>
              <div style={{display:'grid', gap:8, gridTemplateColumns:'repeat(auto-fit, minmax(220px, 1fr))'}}>
                {testResults.map((t, i) => (
                  <div key={i} style={{padding:8, borderRadius:12, background:t.passed?'#dcfce7':'#fee2e2', fontSize:12}}>
                    <div style={{fontWeight:700}}>{t.passed?'PASS':'FAIL'} – {t.name}</div>
                    <div style={{opacity:0.7}}>{t.message}</div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div style={s.card}>
            <div style={s.h3}>Roadmap to Production</div>
            <ul>
              <li>PWA install on staff phones + true offline mode with IndexedDB.</li>
              <li>Secure login (Work email/SSO). Role-based permissions for Cleaner/Supervisor/Site Manager/Admin.</li>
              <li>QR code per site to auto-load scope, frequencies, and site hazards/MSDS.</li>
              <li>Time & attendance with geo-fence and background check-in reminders.</li>
              <li>Photo uploads to cloud storage, with Before/After pairing.</li>
              <li>Incident reporting with mandatory fields and PDF export to WHS inbox.</li>
              <li>Supervisor sign-off + digital signature, shift summary PDFs, automated email to client.</li>
              <li>Admin console for creating sites, scopes, rosters, and pulling KPI dashboards.</li>
              <li>Data privacy, audit logs, and ISO-compliant retention policies.</li>
            </ul>
          </div>
        </Section>
      </div>
    </div>
  );
}

// --- Simple components (no external UI) ---
function Section({ id, children }: {id:string; children: React.ReactNode}) {
  return <section id={id} data-tab={id} style={{marginTop:16}}>{children}</section>;
}

function Tabbar({ tabs }: {tabs:string[]}) {
  const [tab, setTab] = useState('dashboard');
  useEffect(() => {
    const handler = (e: Event) => {
      const target = e.target as HTMLElement;
      if (target.matches('[data-tab]')) {
        const id = target.getAttribute('data-tab')!;
        document.querySelectorAll('section[data-tab]').forEach(el => {
          (el as HTMLElement).style.display = (el.getAttribute('data-tab')===tab) ? 'block' : 'none';
        });
      }
    };
    document.querySelectorAll('section[data-tab]').forEach(el => {
      (el as HTMLElement).style.display = (el.getAttribute('data-tab')===tab) ? 'block' : 'none';
    });
    window.addEventListener('hashchange', handler);
    return () => window.removeEventListener('hashchange', handler);
  }, [tab]);

  return (
    <div style={{display:'grid', gridTemplateColumns:`repeat(${tabs.length}, 1fr)`, gap:6}}>
      {tabs.map(t => (
        <button key={t} onClick={()=>setTab(t)} style={{...s.tab, ...(t===tab? s.tabActive : {})}}>{t[0].toUpperCase()+t.slice(1)}</button>
      ))}
    </div>
  );
}

function JobCardSimple({ job, onStop, onToggle, onJobNotes, onAttach }:{ job: Job; onStop:()=>void; onToggle:(id:string)=>void; onJobNotes:(v:string)=>void; onAttach:(files: FileList | null)=>void; }) {
  const fileRef = useRef<HTMLInputElement | null>(null);
  const active = !job.end;
  return (
    <div style={s.card}>
      <div style={{display:'flex', alignItems:'center', gap:8}}>
        <div style={{fontWeight:600}}>{job.title}</div>
        <div style={{...s.badge, background: active ? '#0f172a' : '#e2e8f0', color: active ? '#fff':'#0f172a'}}>{active ? 'Active' : 'Completed'}</div>
      </div>
      <div style={{...s.muted, fontSize:12}}>Start: {fmtTime(job.start)} {job.end && <>· End: {fmtTime(job.end)}</>}</div>
      <div style={{display:'flex', gap:8, flexWrap:'wrap', marginTop:6}}>
        {active ? <button style={s.btnDestructive} onClick={onStop}><Square size={16} style={{marginRight:6}}/> Stop Job</button> : <button style={{...s.btnOutline, opacity:0.6}} disabled><Square size={16} style={{marginRight:6}}/> Stopped</button>}
        <button style={s.btnOutline} onClick={()=>fileRef.current?.click()}><Camera size={16} style={{marginRight:6}}/> Attach Photos</button>
        <input ref={fileRef} type="file" multiple style={{display:'none'}} onChange={(e)=>onAttach(e.target.files)} />
      </div>
      <div style={{marginTop:8}}>
        <div style={s.h3}>Checklist</div>
        <div style={{display:'grid', gap:6, gridTemplateColumns:'repeat(auto-fit, minmax(240px,1fr))'}}>
          {job.checklist.map(ci => (
            <label key={ci.id} style={s.checkItem}>
              <input type="checkbox" checked={!!ci.done} onChange={()=>onToggle(ci.id)} />
              <span style={{marginLeft:8}}>{ci.label}</span>
            </label>
          ))}
        </div>
      </div>
      <div style={{marginTop:8}}>
        <div style={s.h3}>Notes</div>
        <textarea rows={3} placeholder="Job notes, issues, special requests…" value={job.notes} onChange={e=>onJobNotes(e.target.value)} style={s.textarea} />
      </div>
      {job.photos.length>0 && (
        <div style={{marginTop:8}}>
          <div style={s.h3}>Photos ({job.photos.length})</div>
          <div style={{display:'flex', gap:6, flexWrap:'wrap', fontSize:12, color:'#475569'}}>
            {job.photos.map(p => <div key={p.id} style={s.pill}>{p.name}</div>)}
          </div>
        </div>
      )}
    </div>
  );
}

const s: Record<string, React.CSSProperties> = {
  full: { minHeight:'100vh', background:'linear-gradient(#f8fafc, #f1f5f9)', display:'flex', alignItems:'center', justifyContent:'center', padding:24 },
  container: { maxWidth:960, margin:'0 auto', padding:16 },
  topbar: { position:'sticky', top:0, zIndex:30, background:'rgba(255,255,255,0.85)', backdropFilter:'blur(6px)', borderBottom:'1px solid #e2e8f0' },
  toprow: { maxWidth:960, margin:'0 auto', display:'flex', alignItems:'center', gap:8, padding:'10px 16px' },
  badge: { padding:'4px 10px', borderRadius:999, background:'#e2e8f0', fontSize:12, fontWeight:600 },
  badgeSecondary: { padding:'2px 8px', borderRadius:999, background:'#e2e8f0', fontSize:12, fontWeight:600, display:'inline-block' },
  divider: { width:1, height:24, background:'#e2e8f0' },
  card: { background:'#fff', border:'1px solid #e2e8f0', borderRadius:16, padding:12, boxShadow:'0 1px 0 rgba(0,0,0,0.03)' },
  h2: { fontSize:22, fontWeight:700, marginBottom:8 },
  h3: { fontSize:16, fontWeight:600, margin:'8px 0' },
  row: { display:'flex', alignItems:'center', gap:8 },
  muted: { color:'#64748b' },
  btn: { background:'#0f172a', color:'#fff', padding:'8px 12px', border:'none', borderRadius:12, cursor:'pointer' },
  btnOutline: { background:'#fff', color:'#0f172a', padding:'8px 12px', border:'1px solid #0f172a', borderRadius:12, cursor:'pointer' },
  btnDestructive: { background:'#b91c1c', color:'#fff', padding:'8px 12px', border:'none', borderRadius:12, cursor:'pointer' },
  ghost: { background:'transparent', border:'none', padding:6, cursor:'pointer' },
  input: { padding:'8px 10px', border:'1px solid #e2e8f0', borderRadius:10 },
  textarea: { width:'100%', padding:'8px 10px', border:'1px solid #e2e8f0', borderRadius:10 },
  tabs: { marginBottom:12 },
  tab: { padding:'8px 12px', borderRadius:10, border:'1px solid #e2e8f0', background:'#fff', cursor:'pointer' },
  tabActive: { background:'#0f172a', color:'#fff', borderColor:'#0f172a' },
  grid: { display:'grid', gridTemplateColumns:'2fr 1fr', gap:12 },
  siteCard: { background:'#fff', borderRadius:12, padding:10, cursor:'pointer' },
  sheet: { position:'absolute', right:0, top:'100%', background:'#fff', border:'1px solid #e2e8f0', borderRadius:12, padding:12, width:360, boxShadow:'0 8px 30px rgba(0,0,0,0.12)' },
  pill: { background:'#f1f5f9', padding:'4px 8px', borderRadius:999 }
};
