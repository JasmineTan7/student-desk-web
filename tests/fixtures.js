// Made-up students for the browser tests (no real data). s5 is in the same group class as s2.
module.exports = function () {
  const AD = { _sd: { s1: '2026-01-05', s2: '2026-03-01', s5: '2026-03-01' } };
  return {
    students: [
      { id: 's1', name: 'Test Alpha', billTo: 'Parent A', defaultHours: 1.5, active: true, notes: '', days: 'Mon,Thu', level: 'Y10', subject: 'Physics, Chemistry', syllabus: 'IGCSE', sitting: 'MJ', sitYear: '27', times: '{"Mon":"16:00","Thu":"20:00"}', commute: 0, location: 'Online', address: '', alarmCfg: '', board: 'CIE', syl2: '', grp: '', slotFor: '{"Mon":"s:Physics","Thu":"s:Chemistry"}' },
      { id: 's2', name: 'Test Beta', billTo: 'Parent B', defaultHours: 2, active: true, notes: '', days: 'Sat', level: '', subject: 'Maths', syllabus: 'AS', sitting: 'ON', sitYear: '27', times: '{"Sat":"10:00"}', commute: 0, location: 'Tuition centre', address: '', alarmCfg: '', board: 'CIE', syl2: '', grp: '["G Maths 28"]', slotFor: '{"Sat":"g:G Maths 28"}' },
      { id: 's5', name: 'Test Epsilon', billTo: 'Parent E', defaultHours: 2, active: true, notes: '', days: 'Sat', level: '', subject: 'Maths', syllabus: 'AS', sitting: 'ON', sitYear: '27', times: '{"Sat":"10:00"}', commute: 0, location: 'Tuition centre', address: '', alarmCfg: '', board: 'CIE', syl2: '', grp: '["G Maths 28"]', slotFor: '{"Sat":"g:G Maths 28"}' }
    ],
    lessons: [], plans: [], payments: [], expenses: [],
    rates: [{ studentId: 's1', effectiveFrom: '2026-01-05', rate: 80 }, { studentId: 's2', effectiveFrom: '2026-03-01', rate: 100 }, { studentId: 's5', effectiveFrom: '2026-03-01', rate: 100 }],
    settings: { alarmDefaults: JSON.stringify(AD) },
    portfolio: []
  };
};
