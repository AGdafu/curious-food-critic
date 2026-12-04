export function calcAge(birthday: string | null): number | null {
  if (!birthday) return null;
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(birthday);
  if (!m) return null;
  const [, y, mo, d] = m;
  const by = +y;
  const bm = +mo;
  const bd = +d;
  const now = new Date();
  let age = now.getFullYear() - by;
  const cm = now.getMonth() + 1;
  const cd = now.getDate();
  if (cm < bm || (cm === bm && cd < bd)) age -= 1;
  return age >= 0 && age < 150 ? age : null;
}
