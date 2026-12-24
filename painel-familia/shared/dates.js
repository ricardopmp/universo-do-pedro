export const dateBR = (v) => v.split('-').reverse().join('/')
export const moment = (s) => new Date(s.date + 'T' + s.time + ':00-03:00')
