import { addDays, localToday } from '../../shared/rules.js';

// Made-up vendors for demo mode. Dates are set relative to today, so the
// dashboard always has something overdue, something due soon and so on.
// [vendor, service, category, owner, days until end, renews by itself,
//  notice days, cost, paid, contract length in years, reminders on]
const ROWS = [
  ['KeyStone Locks', 'Door lock system maintenance', 'Guest tech', 'IT Manager', 33, 1, 60, 38000, 'Yearly', 1, 1],
  ['Sentinel CCTV Services', 'CCTV maintenance', 'Security', 'IT Engineer', -12, 0, 30, 24000, 'Yearly', 1, 1],
  ['BrightView IPTV', 'In-room TV system', 'Guest tech', 'Adil Khadar', 78, 1, 60, 54000, 'Yearly', 3, 1],
  ['Microsoft 365 licences', 'Staff email and Office', 'Software licence', 'IT Manager', 19, 0, 0, 5200, 'Monthly', 1, 1],
  ['Gulf Fibre Networks', 'Guest internet, 1 Gbps', 'Network', 'Adil Khadar', 50, 1, 30, 96000, 'Yearly', 2, 1],
  ['Voxline Telecom', 'Phone system maintenance', 'Maintenance', 'IT Engineer', 139, 1, 60, 15000, 'Yearly', 1, 0],
  ['Printlease ME', 'Printer lease, 14 devices', 'Hardware lease', 'IT Manager', 170, 1, 90, 7800, 'Quarterly', 3, 1],
  ['ShieldNet Security', 'Firewall subscription', 'Security', 'IT Engineer', 118, 1, 30, 18500, 'Yearly', 1, 1],
  ['Cloudvault Backup', 'Cloud backup storage', 'Software licence', 'Adil Khadar', 231, 1, 30, 800, 'Monthly', 1, 1],
  ['HospitalitySoft', 'Hotel booking system licence', 'Software licence', 'IT Manager', 628, 1, 90, 120000, 'Yearly', 3, 0]
];

export const DEMO_TEAM = [
  { email: 'adil@example.com', name: 'Adil Khadar', role: 'IT' },
  { email: 'manager@example.com', name: 'IT Manager', role: 'IT Manager' },
  { email: 'engineer@example.com', name: 'IT Engineer', role: 'IT Engineer' }
];

export function demoContracts(today = localToday()) {
  return ROWS.map(([vendor, service, category, owner, endIn, auto, notice, cost, billing, years, remind], i) => {
    const end = addDays(today, endIn);
    return {
      id: `demo-${i + 1}`,
      vendor, service, category, owner,
      start_date: addDays(end, -365 * years),
      end_date: end,
      auto_renew: auto,
      notice_days: notice,
      cost, billing,
      file_location: `\\\\IT-SHARE\\Contracts\\${vendor}`,
      notes: '',
      reminders_on: remind,
      reminder_offsets: '[90,60,30,7]',
      cc_team: 1,
      closed: 0,
      updated_at: new Date().toISOString(),
      updated_by: 'Demo data'
    };
  });
}
