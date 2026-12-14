export const addMonths = (date, months) => {
  const d = new Date(date);
  const day = d.getDate();
  d.setDate(1);
  d.setMonth(d.getMonth() + months);
  const lastDay = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
  d.setDate(Math.min(day, lastDay));
  return d;
};

export const addDays = (date, days) => {
  const d = new Date(date);
  d.setDate(d.getDate() + Number(days || 0));
  return d;
};

export const daysFromNow = (days) => new Date(Date.now() + days * 86400000).toISOString();

export const daysBetween = (from, to) => Math.ceil((new Date(to) - new Date(from)) / 86400000);
