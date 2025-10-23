import React, { useEffect, useMemo, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { Download, LogOut, MapPin, QrCode, User, Camera, Play, Square, CheckCircle2, Bell, ClipboardList, FileText, Bug } from "lucide-react";

// --- Utilities ---
const uid = () => Math.random().toString(36).slice(2, 10);
const nowISO = () => new Date().toISOString();
const fmtTime = (iso) => new Date(iso).toLocaleString();

const STORAGE_KEY = "interpro_app_state_v2";

function useLocalState(defaultState) {
  const [state, setState] = useState(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      return saved ? JSON.parse(saved) : defaultState;
    } catch {
      return defaultState;
    }
  });
  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  }, [state]);
  return [state, setState];
}

// --- Mock data ---
const mockSites = [
  { id: "site-office-01", name: "Interpro HQ (Office)", address: "Unit 2, 40 Irvine Drive, Malaga WA 6090", scope: [
    { id: "of1", label: "Reception & common areas: dust and disinfect high-touch points (daily)" },
    { id: "of2", label: "Vacuum carpets; mop hard floors with hospital-grade disinfectant (daily)" },
    { id: "of3", label: "Empty bins and replace liners (daily)" },
    { id: "of4", label: "Kitchenette: benches, sink, appliance exteriors (daily)" },
    { id: "of5", label: "Bathrooms: toilets, basins, mirrors, restock consumables (daily)" },
  ]},
  { id: "site-retail-01", name: "Retail Site", address: "Standard Retail – Perth Metro", scope: [
    { id: "rt1", label: "Dust shelving & POS counters (daily)" },
    { id: "rt2", label: "Glass & entry doors (daily)" },
    { id: "rt3", label: "Vacuum/mop floors (daily)" },
    { id: "rt4", label: "Bins & cardboard to waste area (daily)" },
    { id: "rt5", label: "Toilets & staff room clean (daily)" },
  ]},
  { id: "site-school-01", name: "School (Standard Block)", address: "Perth Metro – Education", scope: [
    { id: "sc1", label: "Classrooms: desks, touch points, empty bins (daily)" },
    { id: "sc2", label: "Hallways & admin: vacuum/mop (daily)" },
    { id: "sc3", label: "Toilets & amenities: disinfect & restock (daily)" },
    { id: "sc4", label: "Spot clean glass/doors (daily)" },
  ]},
  { id: "site-aged-01", name: "Aged Care (Wing)", address: "Perth Metro – Aged Care", scope: [
    { id: "ag1", label: "Resident rooms: high-touch disinfect, dust, vacuum/mop (daily)" },
    { id: "ag2", label: "Common areas & dining: surfaces & floors (daily)" },
    { id: "ag3", label: "Ensuite/toilets: disinfect & restock (daily)" },
  ]},
  { id: "site-health-01", name: "Healthcare Clinic", address: "Perth Metro – Healthcare", scope: [
    { id: "hc1", label: "Waiting & consult rooms: disinfect touch points (daily)" },
    { id: "hc2", label: "Floors: vacuum/mop (daily)" },
    { id: "hc3", label: "Bathrooms: clinical clean & restock (daily)" },
  ]},
  { id: "site-industrial-01", name: "Warehouse / Industrial", address: "Perth Metro – Industrial", scope: [
    { id: "in1", label: "Sweep/mop warehouse walkways (daily)" },
    { id: "in2", label: "Office & lunchroom clean (daily)" },
    { id: "in3", label: "Amenities disinfect & restock (daily)" },
  ]},
];

const roles = ["Cleaner", "Supervisor", "Site Manager"];

// --- Dev Self-Tests ---
function runDevTests() {
  const tests = [];
  // Test 1: sites present
  tests.push({ name: "Sites list is non-empty", passed: Array.isArray(mockSites) && mockSites.length >= 3, message: `count=${mockSites.length}` });
  // Test 2: each site has daily scope
  tests.push({ name: "Each site has at least 3 checklist items", passed: mockSites.every(s => Array.isArray(s.scope) && s.scope.length >= 3), message: mockSites.map(s => `${s.id}:${s.scope?.length ?? 0}`).join(", ") });
  // Test 3: uid uniqueness (sample)
  const ids = new Set(Array.from({ length: 50 }, () => uid()));
  tests.push({ name: "UIDs appear unique in sample of 50", passed: ids.size === 50, message: `unique=${ids.size}` });
  return tests;
}

export default function InterproStaffSitesApp() {
  const [app, setApp] = useLocalState({
    user: null, // {name, role, staffId}
    activeSiteId: null,
    jobs: [], // {id, siteId, title, start, end, checklist: {id,label,done, notes}, photos:[], notes}
    incidents: [], // {id, siteId, time, type, details, photoIds: []}
  });

  const [testResults, setTestResults] = useState([]);
  useEffect(() => { setTestResults(runDevTests()); }, []);

  const activeSite = useMemo(() => mockSites.find(s => s.id === app.activeSiteId) || null, [app.activeSiteId]);

  // --- Auth ---
  const [name, setName] = useState("");
  const [role, setRole] = useState("Cleaner");
  const [staffId, setStaffId] = useState("");

  const isLoggedIn = !!app.user;

  const login = () => {
    if (!name.trim()) return alert("Enter your name");
    const user = { name: name.trim(), role, staffId: staffId.trim() || uid() };
    setApp({ ...app, user });
  };
  const logout = () => setApp({ user: null, activeSiteId: null, jobs: [], incidents: [] });

  // --- Site selection (QR placeholder) ---
  const selectSite = (siteId) => setApp({ ...app, activeSiteId: siteId });

  // --- Jobs ---
  const startJob = () => {
    if (!activeSite) return alert("Select a site first");
    if (app.jobs.some(j => !j.end)) return alert("You already have an active job. Stop it first.");
    const newJob = {
      id: uid(),
      siteId: activeSite.id,
      title: `Routine Clean – ${activeSite.name}`,
      start: nowISO(),
      end: null,
      notes: "",
      photos: [],
      checklist: (activeSite.scope || []).map(i => ({ ...i, done: false, notes: "" })),
    };
    setApp({ ...app, jobs: [newJob, ...app.jobs] });
  };

  const stopJob = (jobId) => {
    setApp({ ...app, jobs: app.jobs.map(j => (j.id === jobId ? { ...j, end: nowISO() } : j)) });
  };

  const toggleChecklist = (jobId, itemId) => {
    setApp({
      ...app,
      jobs: app.jobs.map(j => j.id === jobId ? { ...j, checklist: j.checklist.map(ci => ci.id === itemId ? { ...ci, done: !ci.done } : ci) } : j),
    });
  };

  const updateChecklistNote = (jobId, itemId, val) => {
    setApp({ ...app, jobs: app.jobs.map(j => j.id === jobId ? { ...j, checklist: j.checklist.map(ci => ci.id === itemId ? { ...ci, notes: val } : ci) } : j) });
  };

  const updateJobNotes = (jobId, val) => {
    setApp({ ...app, jobs: app.jobs.map(j => (j.id === jobId ? { ...j, notes: val } : j)) });
  };

  const attachPhotos = (jobId, files) => {
    const fileArr = Array.from(files || []);
    const mapped = fileArr.map(f => ({ id: uid(), name: f.name })); // placeholder (no upload backend)
    setApp({ ...app, jobs: app.jobs.map(j => (j.id === jobId ? { ...j, photos: [...j.photos, ...mapped] } : j)) });
  };

  // --- Incidents ---
  const [incidentDraft, setIncidentDraft] = useState({ type: "Hazard", details: "" });
  const logIncident = () => {
    if (!activeSite) return alert("Select a site first");
    if (!incidentDraft.details.trim()) return alert("Please add incident details");
    const rec = { id: uid(), siteId: activeSite.id, time: nowISO(), type: incidentDraft.type, details: incidentDraft.details.trim(), photoIds: [] };
    setApp({ ...app, incidents: [rec, ...app.incidents] });
    setIncidentDraft({ type: "Hazard", details: "" });
  };

  // --- Export daily report ---
  const exportJSON = () => {
    const blob = new Blob([JSON.stringify(app, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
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
      <div className="min-h-screen w-full bg-gradient-to-b from-slate-50 to-slate-100 flex items-center justify-center p-6">
        <Card className="w-full max-w-md shadow-xl rounded-2xl">
          <CardHeader>
            <CardTitle className="text-2xl">Interpro – Staff & Site Access</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center gap-2"><User className="h-4 w-4"/><span className="text-sm text-slate-600">Quick sign-in (no backend, demo only)</span></div>
            <Input placeholder="Your name" value={name} onChange={e=>setName(e.target.value)} />
            <Select value={role} onValueChange={setRole}>
              <SelectTrigger><SelectValue placeholder="Select role"/></SelectTrigger>
              <SelectContent>
                {roles.map(r => <SelectItem key={r} value={r}>{r}</SelectItem>)}
              </SelectContent>
            </Select>
            <Input placeholder="Staff ID (optional)" value={staffId} onChange={e=>setStaffId(e.target.value)} />
            <Button className="w-full" onClick={login}>Continue</Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50">
      {/* Top Bar */}
      <div className="sticky top-0 z-30 bg-white/80 backdrop-blur border-b">
        <div className="max-w-5xl mx-auto px-4 py-3 flex items-center gap-3">
          <img src="/mnt/data/Interpro Logo on blue CMYK-croped -23-05-2019.jpg" alt="Interpro Property Services" className="h-8 w-auto rounded"/>
          <Badge variant="secondary" className="rounded-xl">Interpro</Badge>
          <div className="ml-auto flex items-center gap-3 text-sm text-slate-600">
            <MapPin className="h-4 w-4"/>
            <span>{activeSite ? `${activeSite.name} · ${activeSite.address}` : "No site selected"}</span>
            <>
              <Sheet>
                <SheetTrigger asChild>
                  <Button variant="outline" size="sm"><QrCode className="h-4 w-4 mr-2"/>Scan/Select Site</Button>
                </SheetTrigger>
                <SheetContent>
                  <SheetHeader>
                    <SheetTitle>Select a site</SheetTitle>
                  </SheetHeader>
                  <div className="mt-4 space-y-2">
                    {mockSites.map(s => (
                      <Card key={s.id} className={`cursor-pointer ${activeSite?.id===s.id?"ring-2 ring-slate-800":""}`} onClick={()=>selectSite(s.id)}>
                        <CardHeader className="py-3">
                          <CardTitle className="text-base">{s.name}</CardTitle>
                        </CardHeader>
                        <CardContent className="text-sm text-slate-600">{s.address}</CardContent>
                      </Card>
                    ))}
                    <div className="text-xs text-slate-500 p-2">QR scan placeholder – in production this opens camera to scan a site QR and auto-select.</div>
                  </div>
                </SheetContent>
              </Sheet>
              <div className="h-6 w-px bg-slate-200"/>
            </>
            <span>{app.user.name} ({app.user.role})</span>
            <Button variant="ghost" size="sm" onClick={logout}><LogOut className="h-4 w-4"/></Button>
          </div>
        </div>
      </div>

      {/* Main */}
      <div className="max-w-5xl mx-auto p-4">
        <Tabs defaultValue="dashboard" className="w-full">
          <TabsList className="grid grid-cols-4 w-full">
            <TabsTrigger value="dashboard">Dashboard</TabsTrigger>
            <TabsTrigger value="jobs">Jobs</TabsTrigger>
            <TabsTrigger value="incidents">Incidents</TabsTrigger>
            <TabsTrigger value="reports">Reports</TabsTrigger>
          </TabsList>

          {/* Dashboard */}
          <TabsContent value="dashboard" className="pt-4 space-y-4">
            <div className="grid md:grid-cols-3 gap-4">
              <Card className="md:col-span-2">
                <CardHeader className="pb-2"><CardTitle className="text-lg">Today's Jobs</CardTitle></CardHeader>
                <CardContent className="space-y-3">
                  <div className="flex gap-2">
                    <Button onClick={startJob}><Play className="h-4 w-4 mr-2"/>Start Job</Button>
                    <Button variant="outline" onClick={exportJSON}><Download className="h-4 w-4 mr-2"/>Export JSON</Button>
                  </div>
                  {todayJobs.length === 0 && (
                    <div className="text-sm text-slate-500">No jobs started yet today.</div>
                  )}
                  <div className="space-y-3">
                    {todayJobs.map(job => (
                      <JobCard key={job.id} job={job} onStop={()=>stopJob(job.id)} onToggle={(itemId)=>toggleChecklist(job.id, itemId)} onNote={(itemId, v)=>updateChecklistNote(job.id, itemId, v)} onJobNotes={(v)=>updateJobNotes(job.id, v)} onAttach={(files)=>attachPhotos(job.id, files)} />
                    ))}
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="pb-2"><CardTitle className="text-lg">Quick Actions</CardTitle></CardHeader>
                <CardContent className="grid gap-2">
                  <Button variant="outline"><ClipboardList className="h-4 w-4 mr-2"/> View Site Scope</Button>
                  <Button variant="outline"><Camera className="h-4 w-4 mr-2"/> Upload Before/After</Button>
                  <Button variant="outline"><Bell className="h-4 w-4 mr-2"/> Notify Supervisor</Button>
                  <p className="text-xs text-slate-500 mt-2">All data is saved locally for offline use. Syncing would be added in production.</p>
                </CardContent>
              </Card>
            </div>
          </TabsContent>

          {/* Jobs */}
          <TabsContent value="jobs" className="pt-4 space-y-3">
            <div className="flex gap-2">
              <Button onClick={startJob}><Play className="h-4 w-4 mr-2"/>Start Job</Button>
              <Button variant="outline" onClick={exportJSON}><Download className="h-4 w-4 mr-2"/>Export JSON</Button>
            </div>
            {app.jobs.length === 0 ? (
              <div className="text-sm text-slate-500">No jobs yet. Start your first job from Dashboard.</div>
            ) : (
              <div className="space-y-3">
                {app.jobs.map(job => (
                  <JobCard key={job.id} job={job} onStop={()=>stopJob(job.id)} onToggle={(itemId)=>toggleChecklist(job.id, itemId)} onNote={(itemId, v)=>updateChecklistNote(job.id, itemId, v)} onJobNotes={(v)=>updateJobNotes(job.id, v)} onAttach={(files)=>attachPhotos(job.id, files)} />
                ))}
              </div>
            )}
          </TabsContent>

          {/* Incidents */}
          <TabsContent value="incidents" className="pt-4">
            <Card>
              <CardHeader className="pb-2"><CardTitle className="text-lg">Log an Incident</CardTitle></CardHeader>
              <CardContent className="space-y-3">
                <div className="grid md:grid-cols-3 gap-3">
                  <Select value={incidentDraft.type} onValueChange={(v)=>setIncidentDraft({...incidentDraft, type: v})}>
                    <SelectTrigger><SelectValue placeholder="Type"/></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="Hazard">Hazard</SelectItem>
                      <SelectItem value="Injury">Injury</SelectItem>
                      <SelectItem value="Damage">Damage</SelectItem>
                      <SelectItem value="Near Miss">Near Miss</SelectItem>
                    </SelectContent>
                  </Select>
                  <div className="md:col-span-2">
                    <Textarea rows={3} placeholder="Describe what happened…" value={incidentDraft.details} onChange={e=>setIncidentDraft({...incidentDraft, details: e.target.value})}/>
                  </div>
                </div>
                <div className="flex gap-2">
                  <Button onClick={logIncident}><FileText className="h-4 w-4 mr-2"/>Save Incident</Button>
                </div>
                <div className="space-y-2">
                  {app.incidents.map(i => (
                    <div key={i.id} className="text-sm p-3 bg-slate-100 rounded-xl flex items-start gap-3">
                      <Badge variant="secondary">{i.type}</Badge>
                      <div>
                        <div className="font-medium">{activeSite?.id === i.siteId ? activeSite?.name : i.siteId}</div>
                        <div className="text-xs text-slate-500">{fmtTime(i.time)}</div>
                        <div className="mt-1">{i.details}</div>
                      </div>
                    </div>
                  ))}
                  {app.incidents.length === 0 && <div className="text-sm text-slate-500">No incidents logged yet.</div>}
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          {/* Reports */}
          <TabsContent value="reports" className="pt-4 space-y-4">
            <Card>
              <CardHeader className="pb-2 flex items-center justify-between">
                <CardTitle className="text-lg">Daily Summary (Local)</CardTitle>
                <Button size="sm" variant="outline" onClick={()=>setTestResults(runDevTests())}><Bug className="h-4 w-4 mr-2"/>Run Self-Tests</Button>
              </CardHeader>
              <CardContent className="space-y-2 text-sm">
                <div className="flex items-center gap-2"><CheckCircle2 className="h-4 w-4"/><span>Jobs today: {todayJobs.length}</span></div>
                <div className="flex items-center gap-2"><Camera className="h-4 w-4"/><span>Total photos attached: {todayJobs.reduce((a,j)=>a+j.photos.length,0)}</span></div>
                <div className="flex items-center gap-2"><ClipboardList className="h-4 w-4"/><span>Checklist items completed: {todayJobs.reduce((a,j)=>a+j.checklist.filter(c=>c.done).length,0)}</span></div>
                <div className="pt-3">
                  <Button variant="outline" onClick={exportJSON}><Download className="h-4 w-4 mr-2"/>Download JSON Report</Button>
                </div>
                <p className="text-xs text-slate-500">In production, this would export a branded PDF with signatures and site sign-off, and sync to head office.</p>
                {/* Self-test results */}
                <div className="pt-4">
                  <div className="font-medium mb-2">Self-Tests</div>
                  <div className="grid md:grid-cols-3 gap-2">
                    {testResults.map((t, i) => (
                      <div key={i} className={`p-2 rounded-xl text-xs ${t.passed?"bg-green-100":"bg-red-100"}`}>
                        <div className="font-semibold">{t.passed?"PASS":"FAIL"} – {t.name}</div>
                        <div className="opacity-70">{t.message}</div>
                      </div>
                    ))}
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-2"><CardTitle className="text-lg">Roadmap to Production</CardTitle></CardHeader>
              <CardContent className="text-sm space-y-2 text-slate-700">
                <ul className="list-disc pl-5 space-y-1">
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
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
}

function JobCard({ job, onStop, onToggle, onNote, onJobNotes, onAttach }) {
  const active = !job.end;
  const fileRef = useRef(null);
  return (
    <Card className="rounded-2xl">
      <CardHeader className="pb-2">
        <CardTitle className="text-base flex items-center gap-2">
          {job.title}
          {active ? (
            <Badge variant="default">Active</Badge>
          ) : (
            <Badge variant="secondary">Completed</Badge>
          )}
        </CardTitle>
        <div className="text-xs text-slate-500">Start: {fmtTime(job.start)} {job.end && <>· End: {fmtTime(job.end)}</>}</div>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex flex-wrap gap-2">
          {active ? (
            <Button variant="destructive" onClick={onStop}><Square className="h-4 w-4 mr-2"/>Stop Job</Button>
          ) : (
            <Button variant="outline" disabled><Square className="h-4 w-4 mr-2"/>Stopped</Button>
          )}
          <Button variant="outline" onClick={()=>fileRef.current?.click()}><Camera className="h-4 w-4 mr-2"/>Attach Photos</Button>
          <input ref={fileRef} type="file" multiple className="hidden" onChange={(e)=>onAttach(e.target.files)} />
        </div>

        <div>
          <div className="font-medium mb-2">Checklist</div>
          <div className="grid md:grid-cols-2 gap-2">
            {job.checklist.map(ci => (
              <div key={ci.id} className="flex items-start gap-3 p-2 bg-slate-100 rounded-xl">
                <Checkbox id={`${job.id}-${ci.id}`} checked={ci.done} onCheckedChange={()=>onToggle(ci.id)} />
                <label htmlFor={`${job.id}-${ci.id}`} className="text-sm leading-tight cursor-pointer">{ci.label}</label>
              </div>
            ))}
          </div>
        </div>

        <div>
          <div className="font-medium mb-2">Notes</div>
          <Textarea rows={3} placeholder="Job notes, issues, special requests…" value={job.notes} onChange={(e)=>onJobNotes(e.target.value)} />
        </div>

        {job.photos.length > 0 && (
          <div>
            <div className="font-medium mb-2">Photos ({job.photos.length})</div>
            <div className="flex flex-wrap gap-2 text-xs text-slate-600">
              {job.photos.map(p => (
                <div key={p.id} className="px-2 py-1 bg-slate-100 rounded-full">{p.name}</div>
              ))}
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
