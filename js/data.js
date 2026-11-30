/**
 * IEOM // Data & State Store
 * Institutional Event Operations Management & Real-Time Incident Response System
 * Holds reactive operational state, RBAC definitions, and realistic seed datasets.
 */
(function (global) {
  'use strict';

  const now = Date.now();
  const minAgo = (m) => now - m * 60000;

  const ROLE_PERMISSIONS = {
    'Administrator': {
      'View Telemetry': true, 'Create Incident': true, 'Escalate Incident': true,
      'Dispatch Teams': true, 'Emergency Broadcast': true, 'Export Reports': true, 'Manage Users': true
    },
    'Incident Commander': {
      'View Telemetry': true, 'Create Incident': true, 'Escalate Incident': true,
      'Dispatch Teams': true, 'Emergency Broadcast': true, 'Export Reports': true, 'Manage Users': false
    },
    'Security Officer': {
      'View Telemetry': true, 'Create Incident': true, 'Escalate Incident': true,
      'Dispatch Teams': true, 'Emergency Broadcast': false, 'Export Reports': false, 'Manage Users': false
    },
    'Medical Officer': {
      'View Telemetry': true, 'Create Incident': true, 'Escalate Incident': true,
      'Dispatch Teams': true, 'Emergency Broadcast': false, 'Export Reports': true, 'Manage Users': false
    },
    'Event Manager': {
      'View Telemetry': true, 'Create Incident': true, 'Escalate Incident': false,
      'Dispatch Teams': false, 'Emergency Broadcast': false, 'Export Reports': true, 'Manage Users': false
    },
    'Technical Support': {
      'View Telemetry': true, 'Create Incident': true, 'Escalate Incident': false,
      'Dispatch Teams': false, 'Emergency Broadcast': false, 'Export Reports': false, 'Manage Users': false
    }
  };

  const initialState = {
    theme: localStorage.getItem('ieom_theme') || 'dark',
    activeView: 'dashboard',
    activeRole: 'Incident Commander',
    simRunning: true,
    simCountdown: 5,
    tickCount: 0,
    bootTime: now - 51728000, // ~14h22m uptime
    selectedEventId: 'EVT-101',
    selectedChannelId: 'cmd-net',
    notifFilter: 'all',

    weather: {
      tempC: 26.4,
      condition: 'Clear Sky',
      windKmh: 14,
      humidity: 52,
      heatIndexRisk: 'Low'
    },

    events: [
      {
        id: 'EVT-101',
        name: 'National Inter-University Tech & Cultural Fest',
        category: 'University Festival',
        venue: 'Main Arena & Central Quad',
        status: 'Live',
        risk: 'High',
        healthScore: 86,
        attendance: 68400,
        capacity: 80000,
        commander: 'Cmdr. Elena Vance',
        zones: ['Main Arena', 'North Gate', 'Food & Plaza']
      },
      {
        id: 'EVT-102',
        name: 'Global Ministerial Digital Governance Summit',
        category: 'Government Program',
        venue: 'VIP Concourse & Diplomatic Hall',
        status: 'Live',
        risk: 'Moderate',
        healthScore: 95,
        attendance: 12400,
        capacity: 15000,
        commander: 'Dir. Rajiv Kapoor',
        zones: ['VIP Concourse', 'Media Center']
      },
      {
        id: 'EVT-103',
        name: 'International AI & Cybersecurity Symposium',
        category: 'International Conference',
        venue: 'Exhibition Hall A',
        status: 'Live',
        risk: 'Low',
        healthScore: 97,
        attendance: 24800,
        capacity: 30000,
        commander: 'Dr. Hannah Lin',
        zones: ['Exhibition Hall A', 'Media Center']
      },
      {
        id: 'EVT-104',
        name: 'Continental Stadium Athletics Championship',
        category: 'Sports Tournament',
        venue: 'Olympic Bowl & South Perimeter',
        status: 'Live',
        risk: 'High',
        healthScore: 84,
        attendance: 74200,
        capacity: 82000,
        commander: 'Capt. Marcus Reed',
        zones: ['Main Arena', 'South Perimeter', 'Transit Hub']
      },
      {
        id: 'EVT-105',
        name: 'Smart Cities & Clean Energy Expo',
        category: 'Exhibition',
        venue: 'North Pavilion',
        status: 'Live',
        risk: 'Moderate',
        healthScore: 92,
        attendance: 28900,
        capacity: 40000,
        commander: 'S. Patel',
        zones: ['North Gate', 'Exhibition Hall A']
      },
      {
        id: 'EVT-106',
        name: 'Civic Heritage Lantern & Symphony Night',
        category: 'Cultural Event',
        venue: 'Lakeside Amphitheater',
        status: 'Staging',
        risk: 'Moderate',
        healthScore: 93,
        attendance: 16100,
        capacity: 25000,
        commander: 'M. Al-Mansoor',
        zones: ['Food & Plaza', 'Transit Hub']
      }
    ],

    zones: [
      { id: 'Z1', name: 'Main Arena', capacity: 80000, current: 66400, entryRate: 410, exitRate: 260, evacClearance: 94, x: 460, y: 270, r: 68, restricted: false },
      { id: 'Z2', name: 'North Gate', capacity: 25000, current: 21500, entryRate: 530, exitRate: 180, evacClearance: 89, x: 460, y: 95, r: 44, restricted: false },
      { id: 'Z3', name: 'Exhibition Hall A', capacity: 30000, current: 21300, entryRate: 220, exitRate: 195, evacClearance: 97, x: 205, y: 215, r: 52, restricted: false },
      { id: 'Z4', name: 'VIP Concourse', capacity: 12000, current: 7400, entryRate: 65, exitRate: 50, evacClearance: 99, x: 755, y: 175, r: 42, restricted: true },
      { id: 'Z5', name: 'Food & Plaza', capacity: 28000, current: 22900, entryRate: 310, exitRate: 280, evacClearance: 91, x: 255, y: 420, r: 48, restricted: false },
      { id: 'Z6', name: 'Transit Hub', capacity: 35000, current: 26800, entryRate: 490, exitRate: 440, evacClearance: 93, x: 775, y: 440, r: 50, restricted: false },
      { id: 'Z7', name: 'South Perimeter', capacity: 20000, current: 11200, entryRate: 140, exitRate: 130, evacClearance: 98, x: 500, y: 495, r: 42, restricted: false },
      { id: 'Z8', name: 'Media Center', capacity: 8000, current: 5100, entryRate: 40, exitRate: 38, evacClearance: 99, x: 760, y: 310, r: 36, restricted: true }
    ],

    incidents: [
      {
        id: 'INC-2041',
        title: 'Turnstile Bottleneck & Crowd Surge at North Gate',
        eventId: 'EVT-101',
        zone: 'North Gate',
        category: 'Crowd',
        severity: 'Critical',
        status: 'Dispatched',
        assignedTeam: 'Security Team Alpha',
        createdAt: minAgo(6),
        escalated: true,
        description: 'High ingress throughput causing queue compression at Lanes 4-7. Secondary barriers opening.',
        timeline: [
          { time: minAgo(6), note: 'Reported by North Gate Sensor Grid & Steward #19' },
          { time: minAgo(5), note: 'Auto-triaged as CRITICAL; SLA timer initiated' },
          { time: minAgo(4), note: 'Security Team Alpha dispatched via North Corridor' }
        ]
      },
      {
        id: 'INC-2040',
        title: 'Heat Exhaustion & Syncope — Section 14 Bleachers',
        eventId: 'EVT-104',
        zone: 'Main Arena',
        category: 'Medical',
        severity: 'High',
        status: 'On-Scene',
        assignedTeam: 'Medical Response Unit 1',
        createdAt: minAgo(11),
        escalated: false,
        description: 'Adult attendee experiencing dizziness and dehydration. Paramedic cart on scene.',
        timeline: [
          { time: minAgo(11), note: 'Logged via Medical Triage Tablet' },
          { time: minAgo(9), note: 'Medical Response Unit 1 arrived on-scene (02:14)' }
        ]
      },
      {
        id: 'INC-2039',
        title: 'Sub-Distribution Power Trip in Hall A West Wing',
        eventId: 'EVT-103',
        zone: 'Exhibition Hall A',
        category: 'Technical',
        severity: 'Medium',
        status: 'Dispatched',
        assignedTeam: 'Tech Support Grid Ops',
        createdAt: minAgo(14),
        escalated: false,
        description: 'Backup UPS holding critical AV; breaker inspection underway.',
        timeline: [
          { time: minAgo(14), note: 'Telemetry voltage drop detected on Bus B2' },
          { time: minAgo(12), note: 'Tech Support Grid Ops en route with portable analyzer' }
        ]
      },
      {
        id: 'INC-2038',
        title: 'Thermal Anomaly Near Food Vendor Generator #4',
        eventId: 'EVT-101',
        zone: 'Food & Plaza',
        category: 'Fire/Hazmat',
        severity: 'High',
        status: 'Reported',
        assignedTeam: 'Unassigned',
        createdAt: minAgo(3),
        escalated: false,
        description: 'IR camera detected exhaust manifold overheat (142°C) near LPG staging area.',
        timeline: [
          { time: minAgo(3), note: 'AI Thermal Sensor Alert triggered at Plaza Stall 12' }
        ]
      },
      {
        id: 'INC-2037',
        title: 'Unbadged Vehicle Attempt at VIP Service Ramp',
        eventId: 'EVT-102',
        zone: 'VIP Concourse',
        category: 'Security',
        severity: 'Medium',
        status: 'Resolved',
        assignedTeam: 'Security Team Alpha',
        createdAt: minAgo(34),
        escalated: false,
        description: 'Delivery van lacked diplomatic manifest; redirected to Logistics Yard.',
        timeline: [
          { time: minAgo(34), note: 'Gate sensor flagged unverified plate' },
          { time: minAgo(26), note: 'Verified vendor manifest and escorted off perimeter; Resolved.' }
        ]
      }
    ],

    teams: [
      { id: 'TM-FIRE', name: 'Fire Response Team', wing: 'Fire & Hazmat', status: 'Ready', members: 28, activeMembers: 24, zone: 'South Perimeter', x: 480, y: 465, etaMin: 2.1 },
      { id: 'TM-MED', name: 'Medical Team', wing: 'Trauma & Triage', status: 'Engaged', members: 42, activeMembers: 38, zone: 'Main Arena', x: 430, y: 290, etaMin: 1.8 },
      { id: 'TM-SEC', name: 'Security Team', wing: 'Perimeter & Crowd', status: 'Engaged', members: 140, activeMembers: 126, zone: 'North Gate', x: 465, y: 125, etaMin: 1.5 },
      { id: 'TM-TECH', name: 'Technical Support Team', wing: 'Power, AV & Cyber', status: 'Engaged', members: 32, activeMembers: 27, zone: 'Exhibition Hall A', x: 230, y: 235, etaMin: 2.4 }
    ],

    dispatches: [
      { id: 'DSP-901', incidentId: 'INC-2041', teamId: 'TM-SEC', vehicleId: 'VEH-03', priority: 'Code 3 - Lights & Sirens', status: 'En Route', startedAt: minAgo(4), etaSec: 95, orders: 'Open Auxiliary Lanes 8-10 and divert ingress to East Walkway.' },
      { id: 'DSP-902', incidentId: 'INC-2040', teamId: 'TM-MED', vehicleId: 'VEH-01', priority: 'Code 2 - Urgent', status: 'On-Scene', startedAt: minAgo(9), etaSec: 0, orders: 'Stabilize patient and transport to Arena Aid Station B.' },
      { id: 'DSP-903', incidentId: 'INC-2039', teamId: 'TM-TECH', vehicleId: 'VEH-06', priority: 'Code 2 - Urgent', status: 'En Route', startedAt: minAgo(11), etaSec: 60, orders: 'Isolate Bus B2 and verify generator transfer switch.' }
    ],

    vehicles: [
      { id: 'VEH-01', name: 'ALS Ambulance 01', type: 'Medical', zone: 'Main Arena', fuel: 88, status: 'Deployed' },
      { id: 'VEH-02', name: 'ALS Ambulance 02', type: 'Medical', zone: 'Transit Hub', fuel: 94, status: 'Standby' },
      { id: 'VEH-03', name: 'Rapid Patrol SUV 04', type: 'Security', zone: 'North Gate', fuel: 76, status: 'Deployed' },
      { id: 'VEH-04', name: 'Rapid Fire Pumper F-2', type: 'Fire', zone: 'South Perimeter', fuel: 91, status: 'Standby' },
      { id: 'VEH-05', name: 'Hazmat & Rescue Van', type: 'Fire', zone: 'Food & Plaza', fuel: 84, status: 'Standby' },
      { id: 'VEH-06', name: 'Mobile Tech & Comms Unit', type: 'Technical', zone: 'Exhibition Hall A', fuel: 79, status: 'Deployed' },
      { id: 'VEH-07', name: 'EOC Command Bus', type: 'Command', zone: 'VIP Concourse', fuel: 96, status: 'Active HQ' }
    ],

    equipment: [
      { id: 'EQ-01', name: 'Automated External Defibrillators (AED)', available: 34, total: 40, unit: 'units', threshold: 10 },
      { id: 'EQ-02', name: 'Encrypted Mesh Radios', available: 185, total: 220, unit: 'sets', threshold: 40 },
      { id: 'EQ-03', name: 'Thermal Surveillance Drones', available: 6, total: 8, unit: 'UAVs', threshold: 2 },
      { id: 'EQ-04', name: 'Crowd Control Stanchions & Barricades', available: 420, total: 500, unit: 'panels', threshold: 80 },
      { id: 'EQ-05', name: 'Portable 45kVA Silent Generators', available: 7, total: 10, unit: 'rigs', threshold: 2 },
      { id: 'EQ-06', name: 'Class-ABC / Hazmat Suppression Kits', available: 22, total: 24, unit: 'kits', threshold: 6 }
    ],

    personnel: [
      { id: 'PER-01', name: 'Cmdr. Elena Vance', role: 'Incident Commander', wing: 'EOC Command', zone: 'Command HQ', status: 'Active' },
      { id: 'PER-02', name: 'Dr. Arjun Mehta', role: 'Medical Officer', wing: 'Trauma Triage', zone: 'Main Arena', status: 'Deployed' },
      { id: 'PER-03', name: 'Lt. Sarah Connor', role: 'Security Officer', wing: 'Gate Control', zone: 'North Gate', status: 'Deployed' },
      { id: 'PER-04', name: 'Chief Owen Brooks', role: 'Fire Lead', wing: 'Fire & Rescue', zone: 'South Perimeter', status: 'Standby' },
      { id: 'PER-05', name: 'Maya Chen', role: 'Technical Support', wing: 'Grid & Telemetry', zone: 'Exhibition Hall A', status: 'Deployed' },
      { id: 'PER-06', name: 'Dir. Rajiv Kapoor', role: 'Event Manager', wing: 'Summit Ops', zone: 'VIP Concourse', status: 'Active' }
    ],

    channels: [
      { id: 'cmd-net', name: 'Command Net #1', desc: 'Cross-Department EOC Primary Frequency', unread: 0 },
      { id: 'sec-ops', name: 'Security Ops', desc: 'Perimeter, K9, CCTV & Gate Control', unread: 2 },
      { id: 'med-triage', name: 'Medical Triage', desc: 'Paramedics, Aid Stations & Ambulance Dispatch', unread: 1 },
      { id: 'fire-rescue', name: 'Fire & Hazmat', desc: 'Suppression Units & Thermal Drone Telemetry', unread: 0 },
      { id: 'tech-grid', name: 'Tech & Power Grid', desc: 'Generators, Network Backhaul & PA Systems', unread: 0 }
    ],

    messages: {
      'cmd-net': [
        { sender: 'Cmdr. Elena Vance', role: 'Incident Commander', time: '13:52', tag: 'INFO', text: 'All wings report hourly readiness check. North Gate ingress surging ahead of headline keynote.' },
        { sender: 'Lt. Sarah Connor', role: 'Security Officer', time: '13:56', tag: 'WARNING', text: 'North Gate Lanes 4-7 at 86% saturation. Requesting Auxiliary East Walkway diversion.' },
        { sender: 'Dr. Arjun Mehta', role: 'Medical Officer', time: '13:59', tag: 'INFO', text: 'Arena Aid Station B fully stocked. Ambulance 01 handling Section 14 syncope case.' }
      ],
      'sec-ops': [
        { sender: 'Lt. Sarah Connor', role: 'Security Officer', time: '13:58', tag: 'WARNING', text: 'Deploying 8 additional marshals to North Turnstile.' }
      ],
      'med-triage': [
        { sender: 'Dr. Arjun Mehta', role: 'Medical Officer', time: '13:55', tag: 'INFO', text: 'Hydration misting fans active in Main Arena & South Perimeter.' }
      ],
      'fire-rescue': [
        { sender: 'Chief Owen Brooks', role: 'Fire Lead', time: '13:45', tag: 'INFO', text: 'Thermal drone sweep scheduled for Food & Plaza generator line.' }
      ],
      'tech-grid': [
        { sender: 'Maya Chen', role: 'Technical Support', time: '13:51', tag: 'WARNING', text: 'Hall A Bus B2 load balancing in progress; UPS nominal at 98%.' }
      ]
    },

    publicAnnouncements: [
      { time: '13:40', target: 'All Campus PA & Digital Signage', text: 'Welcome attendees. Hydration stations are open at Plaza East and Arena Gates C & D.' }
    ],

    notifications: [
      { id: 'NTF-1', type: 'Critical', title: 'North Gate Congestion Threshold Exceeded (86%)', body: 'Ingress flow at 530 pax/min. Security Team Alpha dispatched.', time: minAgo(4), read: false },
      { id: 'NTF-2', type: 'Escalation', title: 'INC-2041 Escalated to Incident Commander', body: 'Crowd compression risk elevated at North Gate Lanes 4-7.', time: minAgo(5), read: false },
      { id: 'NTF-3', type: 'Emergency', title: 'Thermal Anomaly Detected — Food & Plaza', body: 'Generator #4 exhaust manifold at 142°C. Fire unit assignment advised.', time: minAgo(3), read: false },
      { id: 'NTF-4', type: 'Warning', title: 'Hall A West Wing Power Sub-Distribution Trip', body: 'UPS active; Tech Support en route for breaker reset.', time: minAgo(13), read: true },
      { id: 'NTF-5', type: 'Info', title: 'Ministerial Motorcade Cleared VIP Concourse', body: 'Escort complete; VIP perimeter restored to standard protocol.', time: minAgo(22), read: true }
    ],

    activityFeed: [
      { time: '14:02:10', text: 'AI Risk Engine updated North Gate congestion probability to 78%.' },
      { time: '14:00:45', text: 'DSP-901: Rapid Patrol SUV 04 routed via North Emergency Corridor.' },
      { time: '13:58:12', text: 'INC-2040: Medical Response Unit 1 arrived on-scene at Main Arena.' },
      { time: '13:55:00', text: 'Telemetry Sync: 224,800 active attendees tracked across 6 events.' }
    ],

    aiThreats: [
      { id: 'THR-1', severity: 'Critical', zone: 'North Gate', title: 'Ingress Chokepoint Saturation in 14 mins', confidence: 91, detail: 'Arrival rate exceeds turnstile throughput by +145 pax/min.' },
      { id: 'THR-2', severity: 'High', zone: 'Food & Plaza', title: 'Generator Thermal Drift + LPG Proximity', confidence: 84, detail: 'Continuous IR anomaly near Stall 12 manifold.' },
      { id: 'THR-3', severity: 'Medium', zone: 'Main Arena', title: 'Post-Keynote Egress Pulse Forecast', confidence: 79, detail: 'Projected 18,000 simultaneous exits at 15:30.' }
    ],

    aiRecommendations: [
      { id: 'REC-1', text: 'Open East Auxiliary Gates 8-12 & push mobile signage diversion', impact: '-22% North Gate Density', applied: false, targetZone: 'North Gate' },
      { id: 'REC-2', text: 'Dispatch Fire Pumper F-2 for preventive cooling at Food & Plaza', impact: '-35% Fire Risk Score', applied: false, targetZone: 'Food & Plaza' },
      { id: 'REC-3', text: 'Pre-stage 20 Crowd Marshals along Transit Hub egress bridge', impact: '+18% Evac Readiness', applied: false, targetZone: 'Transit Hub' }
    ],

    crowdFlowHistory: [
      { label: '13:15', entries: 1580, exits: 920 },
      { label: '13:25', entries: 1740, exits: 1050 },
      { label: '13:35', entries: 1920, exits: 1180 },
      { label: '13:45', entries: 2150, exits: 1310 },
      { label: '13:55', entries: 2290, exits: 1490 },
      { label: '14:00', entries: 2205, exits: 1573 }
    ],

    responseTimeHistory: [
      { label: '10:00', actual: 3.1, target: 4.0 },
      { label: '11:00', actual: 2.9, target: 4.0 },
      { label: '12:00', actual: 3.3, target: 4.0 },
      { label: '13:00', actual: 2.7, target: 4.0 },
      { label: '14:00', actual: 2.8, target: 4.0 }
    ],

    users: [
      { id: 'USR-01', name: 'Cmdr. Elena Vance', role: 'Incident Commander', dept: 'EOC Central Command', status: 'Online' },
      { id: 'USR-02', name: 'Marcus Sterling', role: 'Administrator', dept: 'Enterprise IT & Security', status: 'Online' },
      { id: 'USR-03', name: 'Lt. Sarah Connor', role: 'Security Officer', dept: 'Perimeter & Access', status: 'On Duty' },
      { id: 'USR-04', name: 'Dr. Arjun Mehta', role: 'Medical Officer', dept: 'Emergency Medicine', status: 'On Duty' },
      { id: 'USR-05', name: 'Dir. Rajiv Kapoor', role: 'Event Manager', dept: 'Institutional Programs', status: 'Online' },
      { id: 'USR-06', name: 'Maya Chen', role: 'Technical Support', dept: 'Grid, AV & Comms', status: 'On Duty' }
    ]
  };

  global.IEOM = global.IEOM || {};
  global.IEOM.ROLE_PERMISSIONS = ROLE_PERMISSIONS;
  global.IEOM.state = initialState;
})(window);

