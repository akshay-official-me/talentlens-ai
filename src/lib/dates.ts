const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
/** "2026-12-02" to "2 Dec 2026", without any time-zone shifting. */
export const formatDate = (d: string) => { const m = /^(\d{4})-(\d\d)-(\d\d)/.exec(d); return m ? `${Number(m[3])} ${MONTHS[Number(m[2]) - 1]} ${m[1]}` : d; };
export const formatTime = (iso: string) => `${formatDate(iso)} ${iso.slice(11, 16)} UTC`;
export const today = () => { const d = new Date(); return new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate())).toISOString().slice(0, 10); };
