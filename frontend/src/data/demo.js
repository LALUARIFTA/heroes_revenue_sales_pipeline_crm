import alexAvatar from '../assets/avatars/alex.jpg';
import graceAvatar from '../assets/avatars/grace.jpg';
import noahAvatar from '../assets/avatars/noah.jpg';
import jamieAvatar from '../assets/avatars/jamie.jpg';
import sarahAvatar from '../assets/avatars/sarah.jpg';

export const TEAM_MEMBERS = [
  { id: 'alex',  first: 'Alex',  name: 'Alex Santos',  initials: 'AS', role: 'Account Executive', quota: 240000, avatar: alexAvatar },
  { id: 'grace', first: 'Grace', name: 'Grace Miller', initials: 'GM', role: 'Senior AE',         quota: 230000, avatar: graceAvatar },
  { id: 'noah',  first: 'Noah',  name: 'Noah Lee',     initials: 'NL', role: 'Account Executive', quota: 170000, avatar: noahAvatar },
  { id: 'jamie', first: 'Jamie', name: 'Jamie Fox',    initials: 'JF', role: 'Enterprise AE',     quota: 260000, avatar: jamieAvatar },
  { id: 'sarah', first: 'Sarah', name: 'Sarah Nguyen', initials: 'SN', role: 'Head of sales',     quota: 220000, avatar: sarahAvatar }
];

// Harmonized Royal Indigo & Amber Gold Stage System
export const STAGES = [
  { key: 'Lead',        color: '#64748B', bg: '#F1F5F9', text: '#475569', border: '#E2E8F0', dot: '#64748B', barBg: '#94A3B8' },
  { key: 'Qualified',   color: '#0284C7', bg: '#F0F9FF', text: '#0369A1', border: '#BAE6FD', dot: '#0EA5E9', barBg: '#38BDF8' },
  { key: 'Demo',        color: '#4F46E5', bg: '#EEF2FF', text: '#4338CA', border: '#C7D2FE', dot: '#4F46E5', barBg: '#6366F1' },
  { key: 'Proposal',    color: '#D97706', bg: '#FFFBEB', text: '#B45309', border: '#FDE68A', dot: '#F59E0B', barBg: '#F59E0B' },
  { key: 'Negotiation', color: '#E11D48', bg: '#FFF1F2', text: '#BE123C', border: '#FECDD3', dot: '#F43F5E', barBg: '#FB7185' },
  { key: 'Won',         color: '#059669', bg: '#ECFDF5', text: '#047857', border: '#A7F3D0', dot: '#10B981', barBg: '#10B981' }
];

export const STAGE_MAP = Object.fromEntries(STAGES.map(s => [s.key, s]));

export function getSeedData() {
  const deals = [
    { id: 'd1',  company: 'Kestrel Logistics',    industry: 'Logistics',     seats: 240, iconBg: '#1E293B', iconGlyph: 'K',  stage: 'Negotiation', owner: 'Jamie Fox',    value: 186000, prob: 82, activity: [1,2,3,2,3,3,2,3,3,3, 0,1,2,3,2,3,3,2,3,3, 1,2,2,3,3,2,3,3,3,3], nextStep: 'Redlines back from legal', nextIcon: 'file-text',  dueLabel: 'Today',      dueType: 'today',  lastTouchDays: 0,  lastTouchLabel: 'Today',  closingQ4: true,  needsYou: true,  region: 'NA',   notes: 'CFO approved pricing tier; legal reviewing MSA indemnity clause.' },
    { id: 'd2',  company: 'Mirabel Health',       industry: 'Healthcare',    seats: 420, iconBg: '#4F46E5', iconGlyph: 'M',  stage: 'Proposal',    owner: 'Sarah Nguyen', value: 164500, prob: 58, activity: [0,1,1,2,2,1,2,3,2,2, 1,1,2,1,2,3,2,2,3,2, 0,0,1,2,2,2,3,2,2,2], nextStep: 'Security review',          nextIcon: 'shield',     dueLabel: 'Wed',        dueType: 'normal', lastTouchDays: 2,  lastTouchLabel: '2d ago', closingQ4: true,  needsYou: false, region: 'NA',   notes: 'HIPAA BAA questionnaire submitted to InfoSec.' },
    { id: 'd3',  company: 'Tidewell Energy',      industry: 'Energy',        seats: 180, iconBg: '#B45309', iconGlyph: 'T',  stage: 'Demo',        owner: 'Alex Santos',  value: 142000, prob: 41, activity: [0,0,1,1,2,1,2,2,1,2, 0,1,1,2,1,2,2,1,2,2, 0,0,1,1,1,2,2,2,1,2], nextStep: 'Technical demo',           nextIcon: 'monitor',    dueLabel: 'Thu 14:00',  dueType: 'normal', lastTouchDays: 4,  lastTouchLabel: '4d ago', closingQ4: true,  needsYou: false, region: 'EMEA', notes: 'VP Engineering attending architecture walkthrough.' },
    { id: 'd4',  company: 'Arcfield Robotics',    industry: 'Manufacturing', seats: 95,  iconBg: '#BE123C', iconGlyph: 'A',  stage: 'Negotiation', owner: 'Grace Miller', value: 128000, prob: 76, activity: [1,1,2,3,2,3,3,2,3,2, 1,2,2,2,3,3,2,3,3,3, 0,1,2,3,3,2,3,2,3,3], nextStep: 'Pricing call with CFO',    nextIcon: 'phone',      dueLabel: 'Tomorrow',   dueType: 'normal', lastTouchDays: 1,  lastTouchLabel: '1d ago', closingQ4: true,  needsYou: false, region: 'NA',   notes: 'Multi-year discount option requested (2-year commit).' },
    { id: 'd5',  company: 'Granite Peak Capital', industry: 'Finance',       seats: 60,  iconBg: '#C2410C', iconGlyph: 'G',  stage: 'Won',         owner: 'Sarah Nguyen', value: 118000, prob: 100,activity: [2,2,3,3,2,3,3,3,2,1, 2,3,3,2,3,3,3,2,1,1, 1,2,3,3,3,2,2,1,1,0], nextStep: 'Kickoff invite sent',      nextIcon: 'mail-check', dueLabel: 'Done',       dueType: 'done',   lastTouchDays: 6,  lastTouchLabel: '6d ago', closingQ4: true,  needsYou: false, region: 'NA',   notes: 'Signed order form received. Onboarding starts Monday.' },
    { id: 'd6',  company: 'Bluehaven Insurance',  industry: 'Insurance',     seats: 310, iconBg: '#4338CA', iconGlyph: 'B',  stage: 'Proposal',    owner: 'Jamie Fox',    value: 112400, prob: 62, activity: [0,1,2,2,1,2,2,1,1,0, 1,1,2,2,2,1,2,1,1,0, 0,1,1,2,2,1,1,1,0,0], nextStep: 'Send revised proposal',    nextIcon: 'send',       dueLabel: '2 days late',dueType: 'late',   lastTouchDays: 9,  lastTouchLabel: '9d ago', closingQ4: true,  needsYou: true,  region: 'EMEA', notes: 'Waiting on updated seat tier breakdown for UK & DE offices.' },
    { id: 'd7',  company: 'Driftwood Hotels',     industry: 'Hospitality',   seats: 140, iconBg: '#92400E', iconGlyph: 'D',  stage: 'Qualified',   owner: 'Noah Lee',     value: 96000,  prob: 24, activity: [0,0,0,1,1,1,2,1,1,1, 0,0,1,1,1,2,1,1,2,1, 0,0,0,0,1,1,1,2,1,1], nextStep: 'Discovery call',           nextIcon: 'phone-call', dueLabel: 'Fri',        dueType: 'normal', lastTouchDays: 3,  lastTouchLabel: '3d ago', closingQ4: false, needsYou: false, region: 'NA',   notes: 'Evaluating centralized CRM across 14 boutique properties.' },
    { id: 'd8',  company: 'Lumos Pay',            industry: 'Fintech',       seats: 75,  iconBg: '#0D9488', iconGlyph: 'L',  stage: 'Demo',        owner: 'Alex Santos',  value: 88500,  prob: 44, activity: [0,1,1,2,2,2,3,2,2,3, 0,0,1,2,2,3,2,2,3,3, 0,1,1,1,2,2,3,2,3,2], nextStep: 'Demo for the risk team',   nextIcon: 'monitor',    dueLabel: 'Today 16:30',dueType: 'today',  lastTouchDays: 1,  lastTouchLabel: '1d ago', closingQ4: true,  needsYou: false, region: 'EMEA', notes: 'Focus on audit logs and granular RBAC permissions.' },
    { id: 'd9',  company: 'Foxglove Bio',         industry: 'Biotech',       seats: 55,  iconBg: '#15803D', iconGlyph: 'F',  stage: 'Negotiation', owner: 'Grace Miller', value: 84000,  prob: 71, activity: [1,2,2,3,2,1,1,0,0,0, 1,2,2,2,1,1,0,0,0,0, 1,1,2,2,1,0,0,0,0,0], nextStep: 'Chase signed order form',  nextIcon: 'file-check', dueLabel: '6 days late',dueType: 'late',   lastTouchDays: 14, lastTouchLabel: '14d ago',closingQ4: true,  needsYou: true,  region: 'NA',   notes: 'Champion on PTO last week; follow up with procurement lead.' },
    { id: 'd10', company: 'Saltmarsh Coffee',     industry: 'Retail',        seats: 48,  iconBg: '#0F766E', iconGlyph: 'S',  stage: 'Won',         owner: 'Noah Lee',     value: 72000,  prob: 100,activity: [1,2,2,3,3,2,3,2,2,2, 1,2,3,3,2,3,2,2,2,1, 1,1,2,3,3,2,2,2,1,1], nextStep: 'Onboarding week 2',        nextIcon: 'sparkles',   dueLabel: 'Thu',        dueType: 'normal', lastTouchDays: 2,  lastTouchLabel: '2d ago', closingQ4: true,  needsYou: false, region: 'NA',   notes: 'Data migration 80% complete.' },
    { id: 'd11', company: 'Juniper Schools',      industry: 'Education',     seats: 600, iconBg: '#1D4ED8', iconGlyph: 'J',  stage: 'Lead',        owner: 'Alex Santos',  value: 68000,  prob: 10, activity: [0,0,0,0,1,1,1,2,1,1, 0,0,0,1,1,1,1,1,2,1, 0,0,0,0,0,1,1,1,1,1], nextStep: 'Intro from Granite Peak',  nextIcon: 'user-plus',  dueLabel: 'Today',      dueType: 'today',  lastTouchDays: 5,  lastTouchLabel: '5d ago', closingQ4: false, needsYou: false, region: 'NA',   notes: 'Warm referral via Granite Peak board member.' },
    { id: 'd12', company: 'Ironleaf Security',    industry: 'Security',      seats: 130, iconBg: '#334155', iconGlyph: 'I',  stage: 'Proposal',    owner: 'Sarah Nguyen', value: 66800,  prob: 55, activity: [0,1,1,2,2,2,2,3,2,2, 0,1,2,2,1,2,2,2,2,2, 0,0,1,1,2,2,2,2,2,1], nextStep: 'Procurement sync',         nextIcon: 'briefcase',  dueLabel: 'Mon',        dueType: 'normal', lastTouchDays: 3,  lastTouchLabel: '3d ago', closingQ4: true,  needsYou: false, region: 'EMEA', notes: 'SOC2 Type II report shared.' },
    { id: 'd13', company: 'Oakline Studio',       industry: 'Agency',        seats: 32,  iconBg: '#7C3AED', iconGlyph: 'O',  stage: 'Qualified',   owner: 'Jamie Fox',    value: 54000,  prob: 27, activity: [0,0,1,1,1,2,1,1,1,1, 0,0,0,1,1,2,1,1,1,1, 0,0,0,1,1,1,1,1,1,0], nextStep: 'Book the demo',            nextIcon: 'calendar',   dueLabel: 'This week',  dueType: 'normal', lastTouchDays: 6,  lastTouchLabel: '6d ago', closingQ4: false, needsYou: false, region: 'NA',   notes: 'Interested in client portal & pipeline views.' },
    { id: 'd14', company: 'Marlow Air',           industry: 'Aviation',      seats: 210, iconBg: '#D97706', iconGlyph: 'M',  stage: 'Lead',        owner: 'Grace Miller', value: 52500,  prob: 10, activity: [0,1,1,1,0,0,0,0,0,0, 0,0,1,1,0,0,0,0,0,0, 0,0,0,1,0,0,0,0,0,0], nextStep: 'First call',               nextIcon: 'phone',      dueLabel: 'Wed',        dueType: 'normal', lastTouchDays: 11, lastTouchLabel: '11d ago',closingQ4: false, needsYou: false, region: 'EMEA', notes: 'Re-engage fleet operations director.' },
    { id: 'd15', company: 'Parallax Systems',     industry: 'Software',      seats: 85,  iconBg: '#DB2777', iconGlyph: 'P',  stage: 'Demo',        owner: 'Noah Lee',     value: 48000,  prob: 38, activity: [0,1,2,1,1,0,0,0,0,0, 0,1,1,2,1,0,0,0,0,0, 0,0,1,1,0,0,0,0,0,0], nextStep: 'Follow up on demo',        nextIcon: 'message-square',dueLabel: '4 days late',dueType: 'late',  lastTouchDays: 12, lastTouchLabel: '12d ago',closingQ4: false, needsYou: true,  region: 'NA',   notes: 'Send API integration recording to CTO.' },
    { id: 'd16', company: 'Northstar Freight',    industry: 'Logistics',     seats: 110, iconBg: '#0284C7', iconGlyph: 'N',  stage: 'Won',         owner: 'Grace Miller', value: 46000,  prob: 100,activity: [1,2,2,2,3,2,2,2,1,1, 1,2,2,3,2,2,2,1,1,1, 1,1,2,2,2,2,1,1,1,0], nextStep: 'Handover to CS',           nextIcon: 'check-circle',dueLabel: 'Done',      dueType: 'done',   lastTouchDays: 5,  lastTouchLabel: '5d ago', closingQ4: true,  needsYou: false, region: 'NA',   notes: 'Closed ahead of schedule.' },
    { id: 'd17', company: 'Veridian Labs',        industry: 'Biotech',       seats: 90,  iconBg: '#059669', iconGlyph: 'V',  stage: 'Proposal',    owner: 'Alex Santos',  value: 39300,  prob: 52, activity: [0,0,1,1,2,2,2,2,1,2, 0,1,1,2,2,1,2,2,2,1, 0,0,1,1,1,2,2,1,2,1], nextStep: 'Finalize SOW',             nextIcon: 'file-text',  dueLabel: 'Fri',        dueType: 'normal', lastTouchDays: 4,  lastTouchLabel: '4d ago', closingQ4: false, needsYou: false, region: 'EMEA', notes: 'Renewal + 30 expansion seats.' },
    { id: 'd18', company: 'Cinder Cloud',         industry: 'Software',      seats: 65,  iconBg: '#6366F1', iconGlyph: 'C',  stage: 'Qualified',   owner: 'Sarah Nguyen', value: 38000,  prob: 30, activity: [0,0,1,1,1,1,2,2,1,1, 0,0,0,1,1,2,1,2,1,1, 0,0,0,1,1,1,1,2,1,1], nextStep: 'Technical scoping',        nextIcon: 'cpu',        dueLabel: 'Next Tue',   dueType: 'normal', lastTouchDays: 3,  lastTouchLabel: '3d ago', closingQ4: false, needsYou: false, region: 'NA',   notes: 'Strong fit for automated forecasting.' },
    { id: 'd19', company: 'Redwood Dental',       industry: 'Healthcare',    seats: 50,  iconBg: '#E11D48', iconGlyph: 'R',  stage: 'Qualified',   owner: 'Jamie Fox',    value: 32000,  prob: 28, activity: [0,0,0,1,1,1,1,1,2,1, 0,0,1,1,1,1,1,2,1,1, 0,0,0,0,1,1,1,1,1,1], nextStep: 'ROI worksheet review',     nextIcon: 'bar-chart-2',dueLabel: 'Mon',        dueType: 'normal', lastTouchDays: 7,  lastTouchLabel: '7d ago', closingQ4: false, needsYou: false, region: 'NA',   notes: 'Regional clinic network.' },
    { id: 'd20', company: 'Helios Solar',         industry: 'Energy',        seats: 72,  iconBg: '#F59E0B', iconGlyph: 'H',  stage: 'Demo',        owner: 'Grace Miller', value: 31500,  prob: 42, activity: [0,1,1,1,2,2,1,2,2,1, 0,0,1,1,2,2,1,2,1,2, 0,0,1,1,1,2,1,1,2,1], nextStep: 'Sandbox trial setup',      nextIcon: 'layers',     dueLabel: 'Thu',        dueType: 'normal', lastTouchDays: 2,  lastTouchLabel: '2d ago', closingQ4: false, needsYou: false, region: 'EMEA', notes: 'EMEA renewal with solar ops team.' },
    { id: 'd21', company: 'Bramble Retail',       industry: 'Retail',        seats: 40,  iconBg: '#7C3AED', iconGlyph: 'B',  stage: 'Lead',        owner: 'Noah Lee',     value: 31000,  prob: 15, activity: [0,0,0,1,1,0,1,1,1,0, 0,0,0,0,1,1,0,1,1,0, 0,0,0,0,0,1,1,1,0,0], nextStep: 'Qualification email',      nextIcon: 'mail',       dueLabel: 'Next week',  dueType: 'normal', lastTouchDays: 8,  lastTouchLabel: '8d ago', closingQ4: false, needsYou: false, region: 'NA',   notes: 'Inbound from Q4 webinar.' },
    { id: 'd22', company: 'Cobalt Logistics',     industry: 'Logistics',     seats: 58,  iconBg: '#0369A1', iconGlyph: 'C',  stage: 'Lead',        owner: 'Alex Santos',  value: 29800,  prob: 14, activity: [0,0,0,0,1,1,1,1,0,1, 0,0,0,0,0,1,1,1,1,0, 0,0,0,0,0,0,1,1,1,0], nextStep: 'Intro call',               nextIcon: 'phone',      dueLabel: 'Fri',        dueType: 'normal', lastTouchDays: 6,  lastTouchLabel: '6d ago', closingQ4: false, needsYou: false, region: 'EMEA', notes: 'Exploring EU warehouse CRM.' }
  ];

  const companies = deals.map((d, idx) => ({
    id: 'c' + (idx + 1),
    name: d.company,
    industry: d.industry,
    seats: d.seats,
    region: d.region,
    iconBg: d.iconBg,
    iconGlyph: d.iconGlyph,
    owner: d.owner,
    domain: d.company.toLowerCase().replace(/[^a-z0-9]/g, '') + '.example',
    status: d.stage === 'Won' ? 'Customer' : (d.stage === 'Lead' ? 'Prospect' : 'Active Opportunity'),
    arr: d.value
  }));

  const firstNames = ['Elena', 'Marcus', 'Priya', 'Daniel', 'Hannah', 'Liam', 'Sophia', 'Lucas', 'Maya', 'Owen', 'Chloe', 'Ethan', 'Nadia', 'Victor', 'Clara', 'Ryan', 'Mei', 'Julian', 'Tessa', 'Amir', 'Zoe', 'Gavin', 'Isabelle', 'Caleb', 'Anya', 'Devon', 'Leah', 'Nolan', 'Sienna', 'Mateo', 'Audrey', 'Felix', 'Kira', 'Henry', 'Eva', 'Samir'];
  const lastNames  = ['Vance', 'Chen', 'Patel', 'Brooks', 'Keller', 'Olsen', 'Reyes', 'Hayes', 'Kim', 'Mercer', 'Diaz', 'Grant', 'Lin', 'Foster', 'Mendez', 'Cole', 'Tan', 'Weber', 'Alvarez', 'Haddad', 'Price', 'Walsh', 'Moreau', 'Sato', 'Novak', 'Reed', 'Park', 'Stone', 'Bauer', 'Cruz', 'Shaw', 'Kwan', 'Bell', 'Ross', 'Berg', 'Shah'];
  const roles      = ['VP of Operations', 'Chief Financial Officer', 'Head of IT Security', 'VP of Engineering', 'Director of Procurement', 'Chief Operating Officer', 'Revenue Operations Lead', 'Head of Digital'];
  const contacts = Array.from({ length: 36 }, (_, i) => {
    const comp = companies[i % companies.length];
    const fullName = `${firstNames[i]} ${lastNames[i]}`;
    const ownerObj = TEAM_MEMBERS[i % TEAM_MEMBERS.length];
    return {
      id: 'ct' + (i + 1),
      name: fullName,
      initials: firstNames[i][0] + lastNames[i][0],
      role: roles[i % roles.length],
      company: comp.name,
      email: `${firstNames[i].toLowerCase()}.${lastNames[i].toLowerCase()}@${comp.domain}`,
      phone: `+1 (202) 555-01${String(i).padStart(2, '0')}`,
      owner: ownerObj.name,
      decisionMaker: i % 3 === 0,
      lastContacted: i % 4 === 0 ? 'Today' : `${(i % 9) + 1}d ago`
    };
  });

  const tasks = [
    { id: 't1',  title: 'Review MSA redlines from Kestrel legal',     deal: 'Kestrel Logistics',    owner: 'Jamie Fox',    priority: 'High',   due: 'Today',       status: 'Open',      overdue: false },
    { id: 't2',  title: 'Send revised UK/DE seat pricing to Bluehaven', deal: 'Bluehaven Insurance', owner: 'Jamie Fox',    priority: 'High',   due: '2 days late', status: 'Open',      overdue: true  },
    { id: 't3',  title: 'Chase signed order form with Foxglove Bio',  deal: 'Foxglove Bio',         owner: 'Grace Miller', priority: 'High',   due: '6 days late', status: 'Open',      overdue: true  },
    { id: 't4',  title: 'Send API demo recording to Parallax CTO',    deal: 'Parallax Systems',     owner: 'Noah Lee',     priority: 'High',   due: '4 days late', status: 'Open',      overdue: true  },
    { id: 't5',  title: 'Prepare risk-team demo deck for Lumos Pay',  deal: 'Lumos Pay',            owner: 'Alex Santos',  priority: 'Medium', due: 'Today 16:30', status: 'Open',      overdue: false },
    { id: 't6',  title: 'Follow up on Granite Peak intro to Juniper', deal: 'Juniper Schools',      owner: 'Alex Santos',  priority: 'Medium', due: 'Today',       status: 'Open',      overdue: false },
    { id: 't7',  title: 'Prepare CFO pricing scenarios for Arcfield', deal: 'Arcfield Robotics',    owner: 'Grace Miller', priority: 'High',   due: 'Tomorrow',    status: 'Open',      overdue: false },
    { id: 't8',  title: 'Complete HIPAA BAA checklist for Mirabel',   deal: 'Mirabel Health',       owner: 'Sarah Nguyen', priority: 'Medium', due: 'Wed',         status: 'Open',      overdue: false },
    { id: 't9',  title: 'Confirm technical demo attendees at Tidewell',deal: 'Tidewell Energy',     owner: 'Alex Santos',  priority: 'Medium', due: 'Thu 14:00',   status: 'Open',      overdue: false },
    { id: 't10', title: 'Schedule procurement sync with Ironleaf',    deal: 'Ironleaf Security',    owner: 'Sarah Nguyen', priority: 'Low',    due: 'Mon',         status: 'Open',      overdue: false },
    { id: 't11', title: 'Draft ROI sheet for Driftwood discovery',    deal: 'Driftwood Hotels',     owner: 'Noah Lee',     priority: 'Low',    due: 'Fri',         status: 'Open',      overdue: false },
    { id: 't12', title: 'Send kickoff invite to Granite Peak Capital',deal: 'Granite Peak Capital', owner: 'Sarah Nguyen', priority: 'Medium', due: 'Done',        status: 'Completed', overdue: false }
  ];

  const inbox = [
    { id: 'm1', sender: 'Elena Vance',   company: 'Kestrel Logistics',   subject: 'Re: MSA Redlines — Ready for final review', preview: 'Hi Jamie & Sarah, our legal counsel accepted Section 8.2. Attached is the clean version ready for signature.', time: '14m ago', unread: true,  category: 'Deal Alert', dealId: 'd1', replies: [] },
    { id: 'm2', sender: 'Jamie Fox',     company: 'Bluehaven Insurance', subject: '@Sarah approval needed for 12% EMEA tier',  preview: 'Bluehaven asked for a 2-year multi-region discount to sign before Dec 31. Can we approve 12%?',             time: '42m ago', unread: true,  category: 'Mention',    dealId: 'd6', replies: [] },
    { id: 'm3', sender: 'Grace Miller',  company: 'Foxglove Bio',        subject: 'Deal stalled 14 days — Procurement update', preview: 'Procurement confirmed budget is locked for Q4, waiting on VP Finance e-signature.',                          time: '2h ago',  unread: true,  category: 'Deal Alert', dealId: 'd9', replies: [] },
    { id: 'm4', sender: 'Priya Patel',   company: 'Mirabel Health',      subject: 'Security Questionnaire Follow-up',          preview: 'Thanks for sending the SOC2 report. One quick question on data residency for EU clinical trials.',           time: '3h ago',  unread: true,  category: 'Client',     dealId: 'd2', replies: [] },
    { id: 'm5', sender: 'Alex Santos',   company: 'Lumos Pay',           subject: 'Risk Team Demo at 16:30 Today',             preview: 'Confirmed 4 stakeholders from Risk & Compliance will join our live walkthrough.',                            time: '4h ago',  unread: true,  category: 'Mention',    dealId: 'd8', replies: [] },
    { id: 'm6', sender: 'Noah Lee',      company: 'Parallax Systems',    subject: 'Follow-up overdue — Need technical SE',     preview: 'Can we loop in Solutions Engineering to answer their webhook rate-limit questions?',                         time: '5h ago',  unread: true,  category: 'Deal Alert', dealId: 'd15',replies: [] },
    { id: 'm7', sender: 'Marcus Chen',   company: 'Arcfield Robotics',   subject: 'CFO Call Agenda for Tomorrow',              preview: 'Looking forward to reviewing the 95-seat rollout timeline and annual billing terms.',                        time: '6h ago',  unread: true,  category: 'Client',     dealId: 'd4', replies: [] },
    { id: 'm8', sender: 'Hannah Keller', company: 'Granite Peak Capital',subject: 'Signed Order Form & Kickoff Confirmed',     preview: 'Everything is countersigned! Our team is excited to kick off onboarding on Monday.',                         time: '1d ago',  unread: false, category: 'Client',     dealId: 'd5', replies: [] }
  ];

  const notifications = [
    { id: 'n1', title: 'Kestrel Logistics legal redlines returned', desc: 'Jamie Fox · Deal $186,000 (Negotiation)', time: '14m ago', unread: true,  targetView: 'deals', targetId: 'd1' },
    { id: 'n2', title: 'Foxglove Bio stalled 14 days',              desc: 'Grace Miller · Order form 6 days late',   time: '2h ago',  unread: true,  targetView: 'deals', targetId: 'd9' },
    { id: 'n3', title: 'Bluehaven Insurance proposal overdue',      desc: 'Jamie Fox · 2 days late',                 time: '4h ago',  unread: true,  targetView: 'deals', targetId: 'd6' },
    { id: 'n4', title: 'Granite Peak Capital marked Won',           desc: 'Sarah Nguyen · +$118,000 toward Q4',      time: '1d ago',  unread: false, targetView: 'deals', targetId: 'd5' }
  ];

  return {
    workspace: 'Heroes Revenue',
    q4Target: 900000,
    deals,
    companies,
    contacts,
    tasks,
    inbox,
    notifications,
    quotas: Object.fromEntries(TEAM_MEMBERS.map(m => [m.name, m.quota]))
  };
}
