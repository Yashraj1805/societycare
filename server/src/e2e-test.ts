/**
 * End-to-end API test of the client demo scenario + multi-tenant isolation.
 * Run against a running API:  npm --prefix server run test
 * (API_URL defaults to http://localhost:4000)
 */
const API = process.env.API_URL || 'http://localhost:4000';
const PW = 'Demo@123';

// 1x1 PNG
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');

let passed = 0;
let failed = 0;
const results: string[] = [];
function check(name: string, ok: boolean, info = '') {
  if (ok) passed++;
  else failed++;
  const line = `${ok ? 'PASS' : 'FAIL'}  ${name}${info ? `  (${info})` : ''}`;
  results.push(line);
  console.log(line);
}

async function call(method: string, path: string, token?: string, body?: unknown) {
  const headers: Record<string, string> = {};
  if (token) headers.Authorization = `Bearer ${token}`;
  let payload: BodyInit | undefined;
  if (body instanceof FormData) payload = body;
  else if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
    payload = JSON.stringify(body);
  }
  const res = await fetch(API + path, { method, headers, body: payload });
  const data = await res.json().catch(() => ({}));
  return { status: res.status, data };
}

async function login(email: string) {
  const r = await call('POST', '/api/auth/login', undefined, { email, password: PW });
  if (r.status !== 200) throw new Error(`login failed for ${email}: ${JSON.stringify(r.data)}`);
  return r.data.token as string;
}

function form(fields: Record<string, string>, photos = 1) {
  const fd = new FormData();
  for (const [k, v] of Object.entries(fields)) fd.append(k, v);
  for (let i = 0; i < photos; i++) fd.append('images', new Blob([PNG], { type: 'image/png' }), `photo-${i + 1}.png`);
  return fd;
}

async function main() {
  console.log(`SocietyCare E2E test against ${API}\n`);

  // ---- Auth ----
  const bad = await call('POST', '/api/auth/login', undefined, { email: 'neha.gupta@greenvalley.in', password: 'wrong' });
  check('Login rejects wrong password', bad.status === 401);
  const noAuth = await call('GET', '/api/complaints');
  check('Protected API rejects missing token', noAuth.status === 401);

  const resident = await login('neha.gupta@greenvalley.in');
  const me = await call('GET', '/api/auth/me', resident);
  check('Resident session restores via /me', me.data.user?.role === 'RESIDENT' && me.data.user?.flat === 'A-204');

  // ---- STEP 2-3: resident raises complaint with photo ----
  const created = await call(
    'POST',
    '/api/complaints',
    resident,
    form({
      title: 'Water Leakage in Bathroom',
      category: 'Water Leakage',
      subcategory: 'Bathroom leakage',
      description: 'Continuous water leakage from the bathroom ceiling pipe.',
      priority: 'HIGH',
      flat: 'A-204',
      preferredVisitTime: 'Morning (9 AM - 12 PM)',
      contactPhone: '+91 98731 45210',
    }),
  );
  const c = created.data;
  check('Resident creates complaint with photo', created.status === 201 && c.images?.length === 1, c.code);
  check('Complaint ID format SC-GVR-YYYY-NNNN', /^SC-GVR-\d{4}-\d{4}$/.test(c.code || ''));
  const otherFlat = await call('POST', '/api/complaints', resident, form({ title: 'Test other flat', category: 'Plumbing', subcategory: 'Blocked drain', description: 'Trying another flat number', priority: 'LOW', flat: 'B-301', contactPhone: '9999999999' }, 0));
  check('Resident cannot raise complaint for another flat', otherFlat.status === 403);

  // ---- STEP 4-5: GV admin assigns Rahul ----
  const gvAdmin = await login('amit.sharma@greenvalley.in');
  const adminView = await call('GET', `/api/complaints/${c.id}`, gvAdmin);
  check('GV admin can open the new complaint', adminView.status === 200);
  const techs = await call('GET', `/api/complaints/${c.id}/technicians`, gvAdmin);
  const rahul = techs.data.technicians?.find((t: { name: string }) => t.name === 'Rahul Kumar');
  check('Plumber is recommended for Water Leakage', rahul?.recommended === true && techs.data.technicians[0].specialization === 'Plumber');
  const rohitRec = techs.data.technicians?.find((t: { name: string }) => t.name === 'Rohit Verma');
  check('Electrician is not recommended for Water Leakage', rohitRec?.recommended === false);
  const assigned = await call('POST', `/api/complaints/${c.id}/assign`, gvAdmin, { technicianId: rahul.id, instructions: 'Please attend today, ceiling pipe.' });
  check('Admin assigns Rahul Kumar', assigned.status === 200 && assigned.data.status === 'ASSIGNED' && assigned.data.technician?.name === 'Rahul Kumar');

  // ---- Isolation ----
  const rrAdmin = await login('priya.sharma@royalresidency.in');
  const rrResident = await login('kavita.joshi@royalresidency.in');
  const rrPeek = await call('GET', `/api/complaints/${c.id}`, rrAdmin);
  check('Royal Residency admin cannot read Green Valley complaint', rrPeek.status === 404);
  const rrAssign = await call('POST', `/api/complaints/${c.id}/assign`, rrAdmin, { technicianId: rahul.id });
  check('Royal Residency admin cannot assign on Green Valley complaint', rrAssign.status === 404);
  const rrList = await call('GET', '/api/complaints', rrAdmin);
  check('RR admin list only contains RR complaints', rrList.data.every((x: { code: string }) => x.code.startsWith('SC-RR-')), `${rrList.data.length} items`);
  const rrResList = await call('GET', '/api/complaints', rrResident);
  check('RR resident sees only own complaints', rrResList.data.every((x: { resident: { email: string } }) => x.resident.email === 'kavita.joshi@royalresidency.in'));
  const rrUsers = await call('GET', '/api/users', rrAdmin);
  check('RR admin user directory excludes GV users', rrUsers.data.every((u: { email: string }) => !u.email.endsWith('greenvalley.in')));
  const rrSocieties = await call('GET', '/api/societies', rrAdmin);
  check('RR admin sees only own society', rrSocieties.data.length === 1 && rrSocieties.data[0].code === 'RR');
  const resSoc = await call('GET', '/api/societies', resident);
  check('Residents cannot list societies', resSoc.status === 403);
  const otherResident = await login('karan.malhotra@greenvalley.in');
  const peer = await call('GET', `/api/complaints/${c.id}`, otherResident);
  check('Another GV resident cannot read Neha\'s complaint', peer.status === 404);
  const rohit = await login('rohit.verma@greenvalley.in');
  const rohitPeek = await call('GET', `/api/complaints/${c.id}`, rohit);
  check('Unassigned technician cannot read the job', rohitPeek.status === 404);

  // ---- STEP 6-10: Rahul accepts, starts, uploads evidence, resolves ----
  const rahulTok = await login('rahul.kumar@greenvalley.in');
  const notif = await call('GET', '/api/notifications', rahulTok);
  check('Rahul received assignment notification', notif.data.items?.some((n: { complaintId: string; type: string }) => n.complaintId === c.id && n.type === 'ASSIGNED'));
  const early = await call('POST', `/api/complaints/${c.id}/resolve`, rahulTok, form({ remarks: 'Done' }));
  check('Cannot resolve before accepting (workflow guard)', early.status === 409);
  const acc = await call('POST', `/api/complaints/${c.id}/accept`, rahulTok, {});
  check('Rahul accepts assignment', acc.data.status === 'ACCEPTED');
  const start = await call('POST', `/api/complaints/${c.id}/start`, rahulTok, { remarks: 'Reached flat A-204' });
  check('Rahul updates status to In Progress', start.data.status === 'IN_PROGRESS');
  const prog = await call('POST', `/api/complaints/${c.id}/progress`, rahulTok, form({ remarks: 'Old joint corroded. Replacing pipe section.', kind: 'before' }));
  check('Rahul adds progress remarks + before photo', prog.status === 200 && prog.data.evidence.length === 1);
  const noEvidence = await call('POST', `/api/complaints/${c.id}/resolve`, rahulTok, { remarks: 'Fixed without photo' });
  check('Resolve requires an after photo', noEvidence.status === 400);
  const resolved = await call('POST', `/api/complaints/${c.id}/resolve`, rahulTok, form({ remarks: 'Replaced corroded ceiling pipe joint, leak tested for 30 minutes.' }));
  check('Rahul marks job Resolved with completion evidence', resolved.data.status === 'RESOLVED' && resolved.data.evidence.some((e: { kind: string }) => e.kind === 'after'));

  // ---- STEP 11-12: admin verifies ----
  const ver = await call('POST', `/api/complaints/${c.id}/verify`, gvAdmin, { remarks: 'Checked on site. Leak fixed.' });
  check('Admin verifies completed work', ver.data.status === 'VERIFIED');

  // ---- STEP 13-14: resident timeline + feedback ----
  const final = await call('GET', `/api/complaints/${c.id}`, resident);
  const statuses = final.data.timeline.map((e: { status: string }) => e.status);
  check('Timeline has full history', ['SUBMITTED', 'ASSIGNED', 'ACCEPTED', 'IN_PROGRESS', 'RESOLVED', 'VERIFIED'].every((s) => statuses.includes(s)), statuses.join(' > '));
  const fb = await call('POST', `/api/complaints/${c.id}/feedback`, resident, { rating: 5, comment: 'Quick fix, thank you Rahul!' });
  check('Resident submits feedback and complaint closes', fb.data.status === 'CLOSED' && fb.data.feedback?.rating === 5);
  const fb2 = await call('POST', `/api/complaints/${c.id}/feedback`, resident, { rating: 1 });
  check('Duplicate feedback rejected', fb2.status === 409);
  const resNotifs = await call('GET', '/api/notifications', resident);
  const types = new Set(resNotifs.data.items.filter((n: { complaintId: string }) => n.complaintId === c.id).map((n: { type: string }) => n.type));
  check('Resident got assigned/accepted/started/resolved/verified notifications', ['ASSIGNED', 'ACCEPTED', 'IN_PROGRESS', 'RESOLVED', 'VERIFIED'].every((t) => types.has(t)), [...types].join(','));

  // ---- Scenario 2: electricity -> electrician (decline + reassign path) ----
  const elec = await call('POST', '/api/complaints', resident, form({ title: 'Switchboard sparking in bedroom', category: 'Electricity', subcategory: 'Switch / socket repair', description: 'Bedroom switchboard sparks when the fan is switched on.', priority: 'EMERGENCY', contactPhone: '+91 98731 45210' }));
  check('Scenario 2: resident raises electricity complaint', elec.status === 201);
  const etech = await call('GET', `/api/complaints/${elec.data.id}/technicians`, gvAdmin);
  check('Scenario 2: Electrician recommended first', etech.data.technicians[0].specialization === 'Electrician');
  const deepak = etech.data.technicians.find((t: { name: string }) => t.name === 'Deepak Singh');
  await call('POST', `/api/complaints/${elec.data.id}/assign`, gvAdmin, { technicianId: deepak.id });
  const deepakTok = await login('deepak.singh@greenvalley.in');
  const decl = await call('POST', `/api/complaints/${elec.data.id}/decline`, deepakTok, { remarks: 'Needs a licensed electrician' });
  check('Technician can reject an assignment', decl.data.status === 'UNDER_REVIEW' && decl.data.technician === null);
  const rohitId = etech.data.technicians.find((t: { name: string }) => t.name === 'Rohit Verma').id;
  const re = await call('POST', `/api/complaints/${elec.data.id}/assign`, gvAdmin, { technicianId: rohitId, instructions: 'Emergency - isolate circuit first.' });
  check('Admin reassigns to Rohit Verma (Electrician)', re.data.technician?.name === 'Rohit Verma');
  await call('POST', `/api/complaints/${elec.data.id}/accept`, rohit, {});
  await call('POST', `/api/complaints/${elec.data.id}/start`, rohit, {});
  const eRes = await call('POST', `/api/complaints/${elec.data.id}/resolve`, rohit, form({ remarks: 'Replaced switchboard and fan regulator.' }));
  check('Scenario 2: electrician resolves job', eRes.data.status === 'RESOLVED');

  // ---- Analytics derived from data ----
  const an = await call('GET', '/api/analytics', gvAdmin);
  const all = await call('GET', '/api/complaints', gvAdmin);
  check('Analytics total equals complaint count', an.data.totals.complaints === all.data.length, `${an.data.totals.complaints}`);
  const sup = await login('superadmin@societycare.in');
  const supAn = await call('GET', '/api/analytics', sup);
  check('Super admin analytics spans both societies', supAn.data.societyComparison.length === 2);

  // ---- Search ----
  const search = await call('GET', `/api/complaints?q=${encodeURIComponent('bathroom')}`, gvAdmin);
  check('Search finds the new complaint', search.data.some((x: { id: string }) => x.id === c.id));
  const filt = await call('GET', '/api/complaints?status=CLOSED&category=Water%20Leakage', gvAdmin);
  check('Filters by status + category', filt.data.every((x: { status: string; category: string }) => x.status === 'CLOSED' && x.category === 'Water Leakage'));

  console.log(`\n${passed} passed, ${failed} failed`);
  process.exit(failed ? 1 : 0);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
