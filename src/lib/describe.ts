// Page-specific meta descriptions built from the data (C4): what Google shows under the link
// and what link previews show. No typing in the admin.
import { t, tr, editionName, dateShort, plainName, type Lang } from './site';

/** Czech plural: n(5, 'hráč', 'hráči', 'hráčů') -> "5 hráčů". */
const n = (k: number, one: string, few: string, many: string) => `${k} ${k === 1 ? one : k >= 2 && k <= 4 ? few : many}`;
const nEn = (k: number, one: string, many: string) => `${k} ${k === 1 ? one : many}`;
const nameOf = (m: any, r: any) => (r.player ? plainName(m.players[r.player], r.player) : r.name ?? '');
const join = (parts: (string | false | null | undefined)[]) => parts.filter(Boolean).join(' ').replace(/\s+/g, ' ').trim();

function mainRows(ed: any): any[] {
  const res = ed.results ?? {};
  return res.singles?.length ? res.singles : (Object.values(res).find((rows: any) => rows?.length) as any[]) ?? [];
}

export function editionDescription(m: any, ed: any, lang: Lang): string {
  const name = editionName(ed, lang);
  const where = ed.venue?.city ?? ed.venue?.name;
  const rows = mainRows(ed);
  const win = rows.find((r) => r.place === 1);
  const league = ed.competition?.kind === 'league';
  if (ed.status !== 'finished' && !win) {
    const when = ed.start_date ? dateShort(ed.start_date, true, lang) : '';
    return lang === 'en'
      ? join([`${name}${when ? `, ${when}` : ''}${where ? `, ${where}` : ''}.`, league ? 'Table, matches and playoff.' : 'Details, entry and results after the tournament.'])
      : join([`${name}${when ? `, ${when}` : ''}${where ? `, ${where}` : ''}.`, league ? 'Tabulka, zápasy a playoff.' : 'Propozice, přihláška a po turnaji výsledky.']);
  }
  const count = rows.length;
  return lang === 'en'
    ? join([`${name}${where ? `, ${where}` : ''}: ${league ? 'final standings' : 'results'}.`, win && `Winner ${nameOf(m, win)}.`, count > 1 && `${nEn(count, 'player', 'players')}.`])
    : join([`${name}${where ? `, ${where}` : ''}: ${league ? 'konečné pořadí' : 'výsledky'}.`, win && `Vítěz ${nameOf(m, win)}.`, count > 1 && `${n(count, 'hráč', 'hráči', 'hráčů')}.`]);
}

export function playerDescription(m: any, p: any, lang: Lang): string {
  const name = plainName(p, p.slug);
  const titles = Object.values(m.rankings).filter((r: any) => r.table.rows.find((x: any) => x.player === p.slug)?.place === 1 && r.year < new Date().getFullYear() + 1).map((r: any) => r.year).sort();
  const res = p.results.length, wins = p.wins;
  return lang === 'en'
    ? join([`${name}: ${nEn(res, 'carrom result', 'carrom results')}, ${nEn(wins, 'win', 'wins')}.`, titles.length > 0 && `Czech champion ${titles.join(', ')}.`])
    : join([`${name}: ${n(res, 'výsledek', 'výsledky', 'výsledků')} v carromu, ${n(wins, 'vítězství', 'vítězství', 'vítězství')}.`, titles.length > 0 && `Mistr ČR ${titles.join(', ')}.`]);
}

export function rankingDescription(m: any, r: any, lang: Lang): string {
  const top = r.table.rows[0];
  const played = (r.editions ?? []).filter((id: string) => m.editions[id]?.status === 'finished').length;
  const total = top ? Number(top.total) : 0;
  const done = played > 0 && played === (r.editions ?? []).length;
  const ptsCs = top ? (total % 1 ? `${String(total).replace('.', ',')} bodu` : n(total, 'bod', 'body', 'bodů')) : '';
  if (lang === 'en') {
    return join([`Czech Carrom Championship ${r.year}: standings${played ? ` after ${nEn(played, 'tournament', 'tournaments')}` : ''}.`, top && `${done ? 'Champion' : 'Leader'} ${nameOf(m, top)}, ${total} points.`]);
  }
  return join([`Mistrovství ČR v carromu ${r.year}: pořadí${played ? ` po ${played} ${played === 1 ? 'turnaji' : 'turnajích'}` : ''}.`, top && `${done ? 'Mistr ČR' : 'Vede'} ${nameOf(m, top)}, ${ptsCs}.`]);
}

export function competitionDescription(m: any, c: any, code: string, lang: Lang): string {
  const eds = m.editionList.filter((e: any) => e.code === code && ['running', 'finished'].includes(e.status));
  const years = eds.map((e: any) => e.year);
  const span = years.length ? (Math.min(...years) === Math.max(...years) ? `${years[0]}` : `${Math.min(...years)}–${Math.max(...years)}`) : '';
  const name = t(c.name, lang);
  return lang === 'en'
    ? join([`${name}: winners and results of every season${span ? ` ${span}` : ''}.`, eds.length > 1 && `${nEn(eds.length, 'season', 'seasons')}.`])
    : join([`${name}: vítězové a výsledky všech ročníků${span ? ` ${span}` : ''}.`, eds.length > 1 && `${n(eds.length, 'ročník', 'ročníky', 'ročníků')}.`]);
}

export function yearDescription(m: any, year: number, lang: Lang): string {
  const eds = m.editionList.filter((e: any) => e.year === year && e.status === 'finished');
  const names = eds.slice(0, 4).map((e: any) => editionName(e, lang)).join(', ');
  return lang === 'en'
    ? join([`Carrom results ${year} in the Czech Republic: tournaments, leagues and the Czech Championship.`, names && `${names}${eds.length > 4 ? '…' : '.'}`])
    : join([`Výsledky carromu ${year} v Česku: turnaje, ligy a Mistrovství ČR.`, names && `${names}${eds.length > 4 ? '…' : '.'}`]);
}

/** Fixed descriptions for list pages. */
export const LIST_DESCRIPTIONS: Record<string, { cs: string; en: string }> = {
  players: { cs: 'Hráči carromu v Česku: vítězové turnajů a lig a jejich výsledky od roku 2006.', en: 'Carrom players in the Czech Republic: tournament and league winners and their results since 2006.' },
  leagues: { cs: 'Carromové ligy v Česku a kde si zahrát: Pražská carromová liga a další ligy, tabulky, zápasy a přihlášky.', en: 'Carrom leagues in the Czech Republic and where to play: the Prague Carrom League and others, tables, matches and sign-up.' },
  mcr: { cs: 'Mistrovství ČR v carromu: tabulky podle let, body ze tří turnajů a mistři od roku 2011.', en: 'Czech Carrom Championship: tables by year, points from three tournaments and champions since 2011.' },
  gallery: { cs: 'Fotky z carromových turnajů a lig v Česku od roku 2006.', en: 'Photos from carrom tournaments and leagues in the Czech Republic since 2006.' },
  news: { cs: 'Novinky ČCA: kalendář turnajů a lig, příští turnaj a zprávy z carromu.', en: 'Czech carrom news: calendar of tournaments and leagues, the next tournament and stories.' },
  more: { cs: 'Více o carromu a ČCA: hra, galerie, asociace, kontakty a dokumenty.', en: 'More about carrom and the association: the game, gallery, contacts and documents.' },
};
export const newsYearDescription = (year: number, count: number, lang: Lang) =>
  lang === 'en' ? `Czech carrom stories from ${year}: ${nEn(count, 'story', 'stories')}.` : `Zprávy z carromu v roce ${year}: ${n(count, 'zpráva', 'zprávy', 'zpráv')}.`;
