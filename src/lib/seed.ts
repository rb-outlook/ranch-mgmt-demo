import { collection, addDoc, getDocs } from 'firebase/firestore';
import { db } from './firebase';
import { Station, ChecklistTemplate, Issue, Alert, UserProfile } from '../types';

const STATIONS: Partial<Station>[] = [
  // Meridian Ranch
  { name: 'North Pasture Trough', type: 'Trough', zoneId: 'North Zone', ranchId: 'Meridian', gpsLat: 34.0522, gpsLng: -118.2437, openIssueCount: 0 },
  { name: 'South Gate Feed Station', type: 'Feeder', zoneId: 'South Zone', ranchId: 'Meridian', gpsLat: 34.0622, gpsLng: -118.2537, openIssueCount: 1 },
  { name: 'Main Entry Fence Line', type: 'Fence', zoneId: 'Outer Perimeter', ranchId: 'Meridian', gpsLat: 34.0722, gpsLng: -118.2637, openIssueCount: 0 },
  { name: 'West Ridge Trough', type: 'Trough', zoneId: 'West Ridge', ranchId: 'Meridian', gpsLat: 34.0822, gpsLng: -118.2737, openIssueCount: 0 },
  { name: 'Creek Crossing Feeder', type: 'Feeder', zoneId: 'North Zone', ranchId: 'Meridian', gpsLat: 34.0922, gpsLng: -118.2837, openIssueCount: 0 },
  { name: 'East Boundary Gate', type: 'Gate', zoneId: 'Outer Perimeter', ranchId: 'Meridian', gpsLat: 34.1022, gpsLng: -118.2937, openIssueCount: 1 },

  // Burleson Ranch
  { name: 'Burleson East Well', type: 'Trough', zoneId: 'Section A', ranchId: 'Burleson', gpsLat: 32.5400, gpsLng: -97.3200, openIssueCount: 1 },
  { name: 'Deer Lease Feeder #4', type: 'Feeder', zoneId: 'Timber Creek', ranchId: 'Burleson', gpsLat: 32.5500, gpsLng: -97.3300, openIssueCount: 0 },
  { name: 'South Paddock Trough', type: 'Trough', zoneId: 'Section B', ranchId: 'Burleson', gpsLat: 32.5600, gpsLng: -97.3400, openIssueCount: 1 },
  { name: 'North Timbers Feeder', type: 'Feeder', zoneId: 'Timber Creek', ranchId: 'Burleson', gpsLat: 32.5700, gpsLng: -97.3500, openIssueCount: 0 },
  { name: 'Lake Access Gate', type: 'Gate', zoneId: 'Waterfront', ranchId: 'Burleson', gpsLat: 32.5800, gpsLng: -97.3600, openIssueCount: 0 },
  { name: 'Hidden Glen Trough', type: 'Trough', zoneId: 'Section C', ranchId: 'Burleson', gpsLat: 32.5900, gpsLng: -97.3700, openIssueCount: 0 },
];

const TEMPLATES: Partial<ChecklistTemplate>[] = [
  {
    stationType: 'Trough',
    items: [
      { id: 't1', label: 'Water flowing?', inputType: 'boolean', required: true },
      { id: 't2', label: 'Trough clean?', inputType: 'boolean', required: true },
      { id: 't3', label: 'Structural integrity', inputType: 'photo', required: false },
      { id: 't4', label: 'Maintenance notes', inputType: 'text', required: false },
    ]
  },
  {
    stationType: 'Feeder',
    items: [
      { id: 'f1', label: 'Feed level', inputType: 'scale5', required: true },
      { id: 'f2', label: 'Dispenser functional?', inputType: 'boolean', required: true },
      { id: 'f3', label: 'Pest activity?', inputType: 'boolean', required: true },
      { id: 'f4', label: 'Refill photo', inputType: 'photo', required: true },
    ]
  },
  {
    stationType: 'Gate',
    items: [
      { id: 'g1', label: 'Gate secure/locked?', inputType: 'boolean', required: true },
      { id: 'g2', label: 'Hinges & latch working?', inputType: 'boolean', required: true },
      { id: 'g3', label: 'Condition photo', inputType: 'photo', required: false },
    ]
  },
  {
    stationType: 'Fence',
    items: [
      { id: 'fn1', label: 'Wire tension adequate?', inputType: 'boolean', required: true },
      { id: 'fn2', label: 'Posts upright?', inputType: 'boolean', required: true },
      { id: 'fn3', label: 'Damage photo', inputType: 'photo', required: false },
      { id: 'fn4', label: 'Notes', inputType: 'text', required: false },
    ]
  }
];

// Helper: strip undefined keys before writing to Firestore
const cleanData = (data: any) => {
  const clean: any = {};
  Object.keys(data).forEach(key => {
    if (data[key] !== undefined) clean[key] = data[key];
  });
  return clean;
};

// Helper: build an ISO timestamp N days ago at a given local hour/minute
const daysAgoAt = (days: number, hour = 9, minute = 0) => {
  const d = new Date();
  d.setDate(d.getDate() - days);
  d.setHours(hour, minute, 0, 0);
  return d.toISOString();
};

// Helper: YYYY-MM-DD string N days ago (local)
const dateStr = (days: number) => {
  const d = new Date();
  d.setDate(d.getDate() - days);
  return d.toISOString().split('T')[0];
};

export async function seedDemoData(userId: string) {
  console.log('Validating Mission Control Data Integrity...');

  let stationsSnap, templatesSnap, alertsSnap, issuesSnap, inspectionsSnap, routesSnap, usersSnap, freezeSnap;
  try {
    [stationsSnap, templatesSnap, alertsSnap, issuesSnap, inspectionsSnap, routesSnap, usersSnap, freezeSnap] = await Promise.all([
      getDocs(collection(db, 'stations')),
      getDocs(collection(db, 'checklistTemplates')),
      getDocs(collection(db, 'alerts')),
      getDocs(collection(db, 'issues')),
      getDocs(collection(db, 'inspections')),
      getDocs(collection(db, 'routes')),
      getDocs(collection(db, 'users')),
      getDocs(collection(db, 'freezeEvents')),
    ]);

    const hasStations = stationsSnap.size >= 12;
    const hasTemplates = templatesSnap.size >= 4;
    const hasAlerts = alertsSnap.size >= 10;
    const hasIssues = issuesSnap.size >= 8;
    const hasWeekOfInspections = inspectionsSnap.size >= 50;

    if (hasStations && hasTemplates && hasAlerts && hasIssues && hasWeekOfInspections) {
      console.log('Mission Control Data Synchronized.');
      return;
    }
    console.log('Seeding one week of demo data...');
  } catch (err) {
    console.warn('Seed data check failed (likely Firestore quota). Skipping seed this session:', err);
    return;
  }

  const stationIds: string[] = [];
  const todayStr = dateStr(0);
  const yesterdayStr = dateStr(1);

  // 1. Templates (only if missing — keeps seed idempotent)
  if (templatesSnap!.size < TEMPLATES.length) {
    for (const template of TEMPLATES) {
      await addDoc(collection(db, 'checklistTemplates'), cleanData(template));
    }
  }

  // 2. Stations (tracking last-inspected to drive Stale/Overdue UI states)
  const stationsAlreadySeeded = stationsSnap!.size >= STATIONS.length;
  if (stationsAlreadySeeded) {
    stationsSnap!.forEach(d => stationIds.push(d.id));
  }
  for (const [idx, station] of STATIONS.entries()) {
    if (stationsAlreadySeeded) break;
    // Stagger last-inspected dates across the week so the dashboard shows
    // a realistic mix of fresh / stale / overdue stations.
    let lastInspect: string;
    if (idx === 0 || idx === 6) lastInspect = daysAgoAt(0, 7, 15);          // inspected this morning
    else if (idx === 1 || idx === 7) lastInspect = daysAgoAt(0, 10, 30);    // inspected today late morning
    else if (idx === 2) lastInspect = daysAgoAt(1, 16, 0);                   // inspected yesterday
    else if (idx === 3) lastInspect = daysAgoAt(2, 11, 0);                   // 2 days ago -> stale
    else if (idx === 4) lastInspect = daysAgoAt(1, 8, 45);
    else if (idx === 5) lastInspect = daysAgoAt(4, 14, 0);                   // overdue
    else if (idx === 8) lastInspect = daysAgoAt(1, 9, 30);
    else if (idx === 9) lastInspect = daysAgoAt(3, 10, 0);                   // stale
    else if (idx === 10) lastInspect = daysAgoAt(5, 12, 0);                  // overdue
    else lastInspect = daysAgoAt(2, 13, 0);

    const ref = await addDoc(collection(db, 'stations'), cleanData({
      ...station,
      lastInspectedAt: lastInspect,
      lastInspectedBy: idx % 2 === 0 ? userId : 'hand-002',
    }));
    stationIds.push(ref.id);
  }

  // 3. Users (demo placeholders for ranch hands)
  const users: Partial<UserProfile>[] = [
    { id: 'hand-002', displayName: 'Cody Miller',  role: 'hand', email: 'cody@ranch.com',  ranchId: 'Meridian' },
    { id: 'hand-003', displayName: 'Sarah West',   role: 'hand', email: 'sarah@ranch.com', ranchId: 'Burleson' },
    { id: 'hand-004', displayName: 'Jake Rivera',  role: 'hand', email: 'jake@ranch.com',  ranchId: 'Meridian' },
  ];
  if (usersSnap!.size < users.length + 1) { // +1 for the signed-in admin profile
    for (const u of users) {
      await addDoc(collection(db, 'users'), cleanData(u));
    }
  }

  const HANDS = [userId, 'hand-002', 'hand-003', 'hand-004'];

  // 4. Routes — today in-progress/pending, prior days complete (builds a weekly rhythm)
  const routes = [
    // Today
    { ranchHandId: userId,     date: todayStr,       ranchId: 'Meridian', stationIds: [stationIds[0], stationIds[1], stationIds[4]].filter(Boolean), status: 'in_progress' },
    { ranchHandId: 'hand-002', date: todayStr,       ranchId: 'Meridian', stationIds: [stationIds[2], stationIds[3], stationIds[5]].filter(Boolean), status: 'pending' },
    { ranchHandId: 'hand-003', date: todayStr,       ranchId: 'Burleson', stationIds: [stationIds[6], stationIds[7], stationIds[8]].filter(Boolean), status: 'in_progress' },
    // Yesterday
    { ranchHandId: userId,     date: yesterdayStr,   ranchId: 'Meridian', stationIds: [stationIds[0], stationIds[2]].filter(Boolean), status: 'complete' },
    { ranchHandId: 'hand-002', date: yesterdayStr,   ranchId: 'Meridian', stationIds: [stationIds[1], stationIds[4]].filter(Boolean), status: 'complete' },
    { ranchHandId: 'hand-003', date: yesterdayStr,   ranchId: 'Burleson', stationIds: [stationIds[6], stationIds[8], stationIds[11]].filter(Boolean), status: 'complete' },
    // 2 days ago
    { ranchHandId: userId,     date: dateStr(2),     ranchId: 'Meridian', stationIds: [stationIds[0], stationIds[3]].filter(Boolean), status: 'complete' },
    { ranchHandId: 'hand-003', date: dateStr(2),     ranchId: 'Burleson', stationIds: [stationIds[7], stationIds[9]].filter(Boolean), status: 'complete' },
    // 3 days ago
    { ranchHandId: 'hand-002', date: dateStr(3),     ranchId: 'Meridian', stationIds: [stationIds[1], stationIds[4], stationIds[5]].filter(Boolean), status: 'complete' },
    { ranchHandId: 'hand-003', date: dateStr(3),     ranchId: 'Burleson', stationIds: [stationIds[6], stationIds[11]].filter(Boolean), status: 'complete' },
  ];
  if (routesSnap!.size < routes.length) {
    for (const r of routes) {
      await addDoc(collection(db, 'routes'), cleanData(r));
    }
  }

  // 5. Issues — a realistic pipeline across the week
  const issues: Partial<Issue>[] = [
    // Fresh critical — reported today, still open
    {
      stationId: stationIds[1] || '',
      ranchId: 'Meridian', zoneId: 'South Zone', ranchHandId: 'hand-002',
      category: 'Feeder', severity: 'Critical', status: 'open',
      description: 'Main motor seized on feeder 2. Needs immediate replacement.',
      reportedAt: daysAgoAt(0, 7, 45),
    },
    // New today — assigned
    {
      stationId: stationIds[6] || '',
      ranchId: 'Burleson', zoneId: 'Section A', ranchHandId: 'hand-003',
      category: 'Water', severity: 'High', status: 'assigned',
      description: 'Leak in main supply line to East Well. Pressure dropping.',
      reportedAt: daysAgoAt(0, 8, 20),
      assignedTo: userId,
      assignedAt: daysAgoAt(0, 9, 0),
      expectedResolutionDate: dateStr(-1), // tomorrow
    },
    // Yesterday — still open, aging
    {
      stationId: stationIds[5] || '',
      ranchId: 'Meridian', zoneId: 'Outer Perimeter', ranchHandId: 'hand-002',
      category: 'Equipment', severity: 'Low', status: 'open',
      description: 'Hinge on East Boundary Gate is squeaking and needs grease.',
      reportedAt: daysAgoAt(1, 15, 10),
    },
    // 2 days ago — in progress, assigned
    {
      stationId: stationIds[8] || '',
      ranchId: 'Burleson', zoneId: 'Section B', ranchHandId: 'hand-003',
      category: 'Animal', severity: 'Medium', status: 'assigned',
      description: 'Aggressive bull observed near South Paddock Trough. Hand safety concern.',
      reportedAt: daysAgoAt(2, 11, 5),
      assignedTo: 'hand-004',
      assignedAt: daysAgoAt(2, 12, 0),
    },
    // 3 days ago — resolved 1 day ago (shows resolution workflow)
    {
      stationId: stationIds[0] || '',
      ranchId: 'Meridian', zoneId: 'North Zone', ranchHandId: userId,
      category: 'Fence', severity: 'Medium', status: 'resolved',
      description: 'Loose wire on perimeter near creek.',
      reportedAt: daysAgoAt(3, 13, 30),
      assignedTo: 'hand-002',
      assignedAt: daysAgoAt(3, 14, 0),
      resolvedAt: daysAgoAt(1, 10, 15),
      resolvedBy: 'hand-002',
      resolutionNote: 'Tightened with come-along and secured with new staples.',
    },
    // 4 days ago — resolved same day
    {
      stationId: stationIds[4] || '',
      ranchId: 'Meridian', zoneId: 'North Zone', ranchHandId: 'hand-002',
      category: 'Feeder', severity: 'Low', status: 'resolved',
      description: 'Feed bridge forming — feed not dropping.',
      reportedAt: daysAgoAt(4, 9, 0),
      resolvedAt: daysAgoAt(4, 11, 30),
      resolvedBy: 'hand-002',
      resolutionNote: 'Cleared blockage and tested three cycles.',
    },
    // 5 days ago — open (aging / at-risk SLA)
    {
      stationId: stationIds[9] || '',
      ranchId: 'Burleson', zoneId: 'Timber Creek', ranchHandId: 'hand-003',
      category: 'Safety', severity: 'High', status: 'open',
      description: 'Tree limb down across access road to North Timbers — blocks UTV passage.',
      reportedAt: daysAgoAt(5, 16, 45),
    },
    // 6 days ago — resolved 3 days ago (a full closed ticket for reports)
    {
      stationId: stationIds[11] || '',
      ranchId: 'Burleson', zoneId: 'Section C', ranchHandId: 'hand-003',
      category: 'Water', severity: 'Medium', status: 'resolved',
      description: 'Algae buildup in Hidden Glen Trough.',
      reportedAt: daysAgoAt(6, 10, 0),
      assignedTo: 'hand-003',
      assignedAt: daysAgoAt(6, 11, 0),
      resolvedAt: daysAgoAt(3, 9, 30),
      resolvedBy: 'hand-003',
      resolutionNote: 'Drained, scrubbed, and refilled. Will recheck in 10 days.',
    },
  ];
  if (issuesSnap!.size < issues.length) {
    for (const issue of issues) {
      await addDoc(collection(db, 'issues'), cleanData(issue));
    }
  }

  // 6. Alerts — spread across the week (read + unread)
  const alerts: Partial<Alert>[] = [
    { type: 'critical-issue', stationId: stationIds[1], ranchId: 'Meridian',
      message: 'CRITICAL: Feeder motor failure at South Gate Feed Station',
      timestamp: daysAgoAt(0, 7, 50), severity: 'critical', read: false },
    { type: 'critical-issue', stationId: stationIds[6], ranchId: 'Burleson',
      message: 'WELL FAILURE: East Well pressure drop detected',
      timestamp: daysAgoAt(0, 8, 25), severity: 'high', read: false },
    { type: 'low-feed',       stationId: stationIds[7], ranchId: 'Burleson',
      message: 'FEED ALERT: Deer Lease Feeder #4 below 15%',
      timestamp: daysAgoAt(0, 6, 10), severity: 'medium', read: false },
    { type: 'missed-check',   stationId: stationIds[5], ranchId: 'Meridian',
      message: 'COMPLIANCE: East Boundary Gate overdue for inspection (4 days)',
      timestamp: daysAgoAt(0, 5, 0), severity: 'medium', read: false },
    { type: 'missed-check',   stationId: stationIds[10], ranchId: 'Burleson',
      message: 'COMPLIANCE: Lake Access Gate overdue for inspection (5 days)',
      timestamp: daysAgoAt(1, 5, 0), severity: 'medium', read: true },
    { type: 'missed-check',   stationId: stationIds[3], ranchId: 'Meridian',
      message: 'STATION STALE: West Ridge Trough skipped 2 consecutive days',
      timestamp: daysAgoAt(1, 6, 0), severity: 'medium', read: true },
    { type: 'low-feed',       stationId: stationIds[1], ranchId: 'Meridian',
      message: 'FEED ALERT: South Gate Feed Station under 25% — refill scheduled',
      timestamp: daysAgoAt(2, 14, 30), severity: 'medium', read: true },
    { type: 'critical-issue', stationId: stationIds[9], ranchId: 'Burleson',
      message: 'SAFETY: Access road blocked at North Timbers (tree down)',
      timestamp: daysAgoAt(5, 17, 0), severity: 'high', read: true },
    { type: 'critical-issue', stationId: stationIds[8], ranchId: 'Burleson',
      message: 'ANIMAL INCIDENT: Aggressive bull reported at South Paddock',
      timestamp: daysAgoAt(2, 11, 10), severity: 'high', read: true },
    { type: 'freeze-event',   ranchId: 'Global',
      message: 'WEATHER: Overnight low forecast 34°F — freeze protocol on standby',
      timestamp: daysAgoAt(3, 18, 0), severity: 'medium', read: true },
    { type: 'missed-check',   stationId: stationIds[3], ranchId: 'Meridian',
      message: 'FOLLOW-UP: West Ridge Trough still not inspected since Monday',
      timestamp: daysAgoAt(0, 6, 30), severity: 'medium', read: false },
    { type: 'low-feed',       stationId: stationIds[4], ranchId: 'Meridian',
      message: 'FEED ALERT: Creek Crossing Feeder under 30%',
      timestamp: daysAgoAt(4, 9, 15), severity: 'medium', read: true },
  ];
  if (alertsSnap!.size < alerts.length) {
    for (const alert of alerts) {
      await addDoc(collection(db, 'alerts'), cleanData(alert));
    }
  }

  // 7. Inspections — one full week of activity across stations/hands
  console.log('Generating one week of inspection history...');

  // Per-station inspection cadence for the week (days-ago offsets).
  // Designed so analytics, compliance, and station history all have signal.
  const cadence: Record<number, number[]> = {
    0:  [0, 1, 2, 3, 4, 5, 6],   // North Pasture Trough — inspected daily
    1:  [0, 1, 3, 4, 6],         // South Gate Feeder — mostly daily (motor issues)
    2:  [1, 3, 5],               // Fence Line — every other day
    3:  [2, 6],                  // West Ridge Trough — missed a couple days
    4:  [1, 2, 4, 5],            // Creek Crossing Feeder
    5:  [4, 6],                  // East Boundary Gate — sparse
    6:  [0, 1, 2, 3, 5, 6],      // Burleson East Well — near-daily
    7:  [0, 2, 3, 5],            // Deer Lease Feeder
    8:  [1, 2, 4, 6],            // South Paddock Trough
    9:  [2, 5, 6],               // North Timbers Feeder
    10: [5],                     // Lake Access Gate — only once this week
    11: [0, 3, 6],               // Hidden Glen Trough
  };

  const templateItemsByType: Record<string, string[]> = {
    Trough:  ['t1', 't2', 't3', 't4'],
    Feeder:  ['f1', 'f2', 'f3', 'f4'],
    Gate:    ['g1', 'g2', 'g3'],
    Fence:   ['fn1', 'fn2', 'fn3', 'fn4'],
    Other:   ['t1'],
  };

  let inspectionCount = 0;
  const skipInspections = inspectionsSnap!.size >= 50;
  for (let stIdx = 0; stIdx < STATIONS.length && !skipInspections; stIdx++) {
    const st = STATIONS[stIdx];
    const sId = stationIds[stIdx];
    if (!sId) continue;
    const days = cadence[stIdx] || [];
    const itemIds = templateItemsByType[st.type as string] || ['t1'];

    for (const d of days) {
      // Randomize submission time-of-day slightly but deterministically
      const hour = 7 + ((stIdx + d) % 9);
      const minute = (stIdx * 7 + d * 11) % 60;
      const submittedAt = daysAgoAt(d, hour, minute);
      const startedAt = new Date(new Date(submittedAt).getTime() - 12 * 60000).toISOString();
      const hand = HANDS[(stIdx + d) % HANDS.length];
      // ~10% of inspections flag attention_required to drive analytics
      const attention = ((stIdx * 3 + d * 7) % 11 === 0);

      const items = itemIds.map((id, i) => {
        if (id === 'f1') return { templateItemId: id, value: attention ? 2 : 4 }; // scale5 feed level
        if (id === 'f3') return { templateItemId: id, value: attention };          // pest activity
        if (id === 't4' || id === 'fn4') return { templateItemId: id, value: attention ? 'Needs follow-up' : 'Normal' };
        if (id.endsWith('3') || id === 'f4') return { templateItemId: id, value: null }; // photo field
        return { templateItemId: id, value: attention ? (i % 2 === 0) : true };
      });

      await addDoc(collection(db, 'inspections'), cleanData({
        stationId: sId,
        ranchHandId: hand,
        ranchId: st.ranchId,
        zoneId: st.zoneId,
        startedAt,
        submittedAt,
        gpsLat: st.gpsLat,
        gpsLng: st.gpsLng,
        items,
        status: attention ? 'attention_required' : 'complete',
      }));
      inspectionCount++;
    }
  }
  console.log(`Seeded ${inspectionCount} inspections across the week.`);

  // 8. Freeze event — resolved historical, with a few checks for records
  if (freezeSnap!.size > 0) {
    console.log('Demo seed complete — one week of operational data loaded.');
    return;
  }
  const freezeRef = await addDoc(collection(db, 'freezeEvents'), cleanData({
    title: 'Late February Frost',
    description: 'Historical freeze event for record keeping.',
    status: 'resolved',
    declaredAt: daysAgoAt(30, 18, 0),
    declaredBy: 'System Auto-Detect',
    resolvedAt: daysAgoAt(28, 10, 0),
    resolvedBy: userId,
    ranchId: 'Global'
  }));

  for (let i = 0; i < 3; i++) {
    const sId = stationIds[i];
    if (!sId) continue;
    await addDoc(collection(db, 'freezeChecks'), cleanData({
      eventId: freezeRef.id,
      stationId: sId,
      ranchId: 'Meridian',
      staffId: userId,
      staffName: 'Admin',
      timestamp: daysAgoAt(29, 6 + i, 0),
      waterFlowing: true,
      icePresent: false,
      actionTaken: 'Standard bypass applied',
      photoUrl: 'https://images.unsplash.com/photo-1541000000-000000000000?auto=format&fit=crop&q=80&w=400'
    }));
  }

  console.log('Demo seed complete — one week of operational data loaded.');
}
