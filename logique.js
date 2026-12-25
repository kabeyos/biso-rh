// Règles de gestion de BISO RH : dates, présences, congés, paie, données fictives. Aucun accès à la page ici.
const p2 = n => String(n).padStart(2, '0');
const iso = d => `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`;
const jour = s => { const [a, m, j] = s.split('-').map(Number); return new Date(a, m - 1, j); };
const plus = (s, n) => { const d = jour(s); d.setDate(d.getDate() + n); return iso(d); };
const mois = s => s.slice(0, 7);
const moisAvant = m => { const [a, b] = m.split('-').map(Number); return iso(new Date(a, b - 2, 1)).slice(0, 7); };
const minutes = h => { const [a, b] = h.split(':').map(Number); return a * 60 + b; };
const heure = m => `${p2(Math.floor(m / 60))}:${p2(Math.round(m % 60))}`;
const joursDuMois = m => { const r = []; for (let d = m + '-01'; mois(d) === m; d = plus(d, 1)) r.push(d); return r; };

const REGLE = { valide: '2026-01', cnssA: 5, cnssE: 13, inpp: 4, onem: 0.2, t1: 1944000, t2: 21600000, t3: 43200000, r1: 3, r2: 15, r3: 30, r4: 40,
  plafond: 30, charge: 2, chargeMax: 9, majHS: 30, hMois: 195, debut: '08:00', tol: 15, hJour: 8, pause: 30,
  feries: '01-01 01-04 01-16 01-17 04-06 05-01 05-17 06-30 08-01 12-25' };

// La règle applicable à un mois est la plus récente parmi celles déjà en vigueur.
const regleDu = (regles, m) => { const l = Object.values(regles).filter(r => r.valide <= m).sort((a, b) => a.valide < b.valide ? 1 : -1); return l[0] || Object.values(regles).sort((a, b) => a.valide < b.valide ? -1 : 1)[0] || REGLE; };
const ferie = (d, r) => r.feries.split(/\s+/).includes(d.slice(5));
const travaille = (d, r) => { const w = jour(d).getDay(); return w > 0 && w < 6 && !ferie(d, r); };
// Congés : jours ouvrables, du lundi au samedi, hors jours fériés.
const joursOuvrables = (a, b, r) => { let n = 0; for (let d = a; d <= b; d = plus(d, 1)) if (jour(d).getDay() && !ferie(d, r)) n++; return n; };

const congeDu = (S, id, d) => Object.values(S.conges).find(c => c.agent === id && c.etat === 'approuve' && c.du <= d && d <= c.au);
const pointage = (S, id, d) => S.presences[mois(d)]?.j?.[d]?.[id];

function situation(S, id, d, r) {
  const p = pointage(S, id, d), c = congeDu(S, id, d);
  if (c) return { etat: 'conge', conge: c };
  if (!p?.in) return { etat: 'absent', just: p?.just || '' , p };
  const retard = Math.max(0, minutes(p.in) - minutes(r.debut)); const tard = retard > r.tol ? retard : 0;
  let hs = 0; if (p.out) hs = Math.max(0, Math.floor((minutes(p.out) - Math.max(minutes(p.in), minutes(r.debut)) - r.pause - r.hJour * 60) / 30) / 2);
  return { etat: tard ? 'retard' : 'present', retard: tard, hs, hsOk: p.hsOk, just: p.just || '', p };
}

function solde(S, agent, auj) {
  const an = auj.slice(0, 4);
  // Droits : un jour par mois de service sur les douze derniers mois, plus un jour par tranche de cinq ans.
  const t = jour(auj), d0 = jour(agent.entree), moisServis = Math.max(0, (t.getFullYear() - d0.getFullYear()) * 12 + t.getMonth() - d0.getMonth() - (t.getDate() < d0.getDate() ? 1 : 0));
  const e = jour(agent.entree); let ans = t.getFullYear() - e.getFullYear(); if (iso(t).slice(5) < agent.entree.slice(5)) ans--;
  const acquis = Math.min(12, moisServis) + Math.max(0, Math.floor(ans / 5));
  let pris = 0, attente = 0;
  for (const c of Object.values(S.conges)) if (c.agent === agent.id && c.type === 'annuel' && c.cree.slice(0, 4) === an) { if (c.etat === 'approuve') pris += c.jours; else if (c.etat.startsWith('attente')) attente += c.jours; }
  return { acquis, pris, attente, reste: acquis - pris, libre: acquis - pris - attente };
}

function impotMensuel(base, charges, r) {
  const an = base * 12; let i = 0, bas = 0;
  for (const [haut, t] of [[r.t1, r.r1], [r.t2, r.r2], [r.t3, r.r3], [Infinity, r.r4]]) { if (an > bas) i += (Math.min(an, haut) - bas) * t / 100; bas = haut; }
  i = Math.min(i / 12, base * r.plafond / 100);
  return Math.round(i * (1 - Math.min(charges, r.chargeMax) * r.charge / 100));
}

function bulletin(S, a, m, auj) {
  const r = regleDu(S.regles, m), ouvres = joursDuMois(m).filter(d => travaille(d, r));
  let abs = 0, hs = 0, pres = 0, cong = 0;
  for (const d of ouvres) { if (d >= auj || d < a.entree) continue; const s = situation(S, a.id, d, r);
    if (s.etat === 'conge') cong++; else if (s.etat === 'absent') { if (!s.just) abs++; } else { pres++; if (s.hsOk) hs += s.hs; } }
  const retAbs = Math.round(a.base / ouvres.length * abs), mHS = Math.round(a.base / r.hMois * hs * (1 + r.majHS / 100));
  const brut = a.base + (a.prime || 0) + mHS - retAbs, cnss = Math.round(brut * r.cnssA / 100), imposable = brut - cnss;
  const impot = impotMensuel(imposable, a.charges || 0, r), avance = a.avance || 0;
  return { base: a.base, prime: a.prime || 0, hs, mHS, abs, retAbs, brut, cnss, imposable, impot, avance, net: imposable - impot - avance, pres, cong,
    patronal: Math.round(brut * (r.cnssE + r.inpp + r.onem) / 100) };
}
const calculerPaie = (S, m, auj) => { const b = {}; for (const a of Object.values(S.agents)) if (a.actif && mois(a.entree) <= m) b[a.id] = bulletin(S, a, m, auj); return b; };

// Code du site affiché à la borne : change toutes les 30 secondes.
const codeSite = (t = Date.now()) => { let x = Math.floor(t / 30000) ^ 0x5bd1e995; x = Math.imul(x ^ x >>> 15, 0x2c1b3c6d); x = Math.imul(x ^ x >>> 12, 0x297a2d39); return String((x ^ x >>> 15) >>> 0).padStart(6, '0').slice(-6); };
const codeValide = c => c === codeSite() || c === codeSite(Date.now() - 30000);

function demo(auj, maint = '23:59') {
  let g = 42; const h = () => { g = g + 0x6D2B79F5 | 0; let t = Math.imul(g ^ g >>> 15, 1 | g); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const L = [['Mbuyi Kalonji', 'Esther', 'Direction', 'Directrice générale', 4200000, '2009-03-02', '', 3], ['Ilunga Mwamba', 'Clarisse', 'Ressources humaines', 'Gestionnaire RH', 1900000, '2015-06-01', 'A001', 2],
    ['Lukusa Tshibangu', 'Patrick', 'Finances', 'Gestionnaire de paie', 1850000, '2017-02-13', 'A008', 4], ['Nsimba Matondo', 'Joël', 'Informatique', 'Chef de service', 2600000, '2012-09-03', 'A001', 3],
    ['Kasongo Ngoy', 'Ruth', 'Informatique', 'Développeuse', 1700000, '2021-01-11', 'A004', 1], ['Mukendi Banza', 'Serge', 'Informatique', 'Technicien réseau', 1250000, '2019-04-08', 'A004', 5],
    ['Bolamba Ekofo', 'Grâce', 'Informatique', 'Technicienne support', 1100000, '2020-10-05', 'A004', 2], ['Kabasele Mutombo', 'Henri', 'Finances', 'Chef de service', 2700000, '2010-01-18', 'A001', 4],
    ['Nzuzi Makiese', 'Béatrice', 'Finances', 'Comptable', 1500000, '2016-05-02', 'A008', 2], ['Amisi Kitoko', 'Fatuma', 'Finances', 'Caissière', 1150000, '2022-08-01', 'A008', 1],
    ['Mpoyi Kapinga', 'Alain', 'Ressources humaines', 'Archiviste', 950000, '2014-11-03', 'A002', 6], ['Lelo Mavungu', 'Sarah', 'Accueil', 'Agente d’accueil', 800000, '2023-03-06', 'A002', 0],
    ['Bokungu Ilonga', 'Didier', 'Accueil', 'Agent de sécurité', 780000, '2018-07-02', 'A002', 3], ['Tshimanga Kabeya', 'Lydie', 'Direction', 'Auditrice interne', 2300000, '2013-02-04', 'A001', 2]];
  const S = { agents: {}, presences: {}, conges: {}, visites: {}, paies: {}, regles: { '2026-01': { ...REGLE } }, journal: {} };
  L.forEach((x, i) => { const id = 'A' + String(i + 1).padStart(3, '0'); S.agents[id] = { id, nom: x[0], prenom: x[1], service: x[2], fonction: x[3], base: x[4], entree: x[5], chef: x[6], charges: x[7], prime: i % 3 ? 0 : 150000, avance: i === 9 ? 100000 : 0, contrat: i === 11 ? 'CDD' : 'CDI', fin: i === 11 ? plus(auj, 48) : '', pin: '1' + id.slice(1), actif: true }; });
  const m1 = mois(auj), m0 = moisAvant(m1), r = REGLE; if (m0 < REGLE.valide) { S.regles = { [m0]: { ...REGLE, valide: m0 } }; }
  const lundi = (() => { let d = plus(auj, 10); while (jour(d).getDay() !== 1 || ferie(d, REGLE)) d = plus(d, 1); return d; })();
  let passe = m0 + '-09'; while (jour(passe).getDay() !== 1) passe = plus(passe, 1);
  const c = (id, agent, type, du, n, etat, motif) => { let au = du; while (joursOuvrables(du, au, r) < n) au = plus(au, 1); S.conges[id] = { id, agent, type, du, au, jours: joursOuvrables(du, au, r), etat, motif, cree: plus(auj, -3), decisions: etat === 'approuve' ? 'Validé par Ilunga Clarisse' : '' }; };
  c('C001', 'A009', 'annuel', passe, 6, 'approuve', 'Congé annuel'); c('C002', 'A006', 'annuel', plus(passe, 7), 5, 'approuve', 'Congé annuel');
  c('C003', 'A007', 'annuel', lundi, 5, 'attente_chef', 'Voyage en famille'); c('C004', 'A010', 'annuel', plus(lundi, 7), 4, 'attente_rh', 'Congé annuel');
  c('C005', 'A005', 'circonstance', lundi, 2, 'attente_rh', 'Mariage'); c('C006', 'A013', 'annuel', plus(lundi, 1), 3, 'attente_chef', 'Repos');
  const ouv = []; for (const m of [m0, m1]) { S.presences[m] = { j: {} }; for (const d of joursDuMois(m)) if (d <= auj && travaille(d, r)) ouv.push(d); }
  const recents = ouv.slice(-4);
  for (const d of ouv) { const J = S.presences[mois(d)].j[d] = {}; for (const a of Object.values(S.agents)) { if (congeDu(S, a.id, d)) continue; const x = h(), y = h(), z = h(), rec = recents.includes(d);
      if (x < .05 || (d === recents.at(-2) && a.id === 'A011')) { if (!rec) J[a.id] = { just: 'Maladie, justificatif présenté' }; continue; }
      const p = { in: heure(x > .9 ? 496 + y * 40 : 455 + y * 35), src: z < .3 ? 'borne' : 'telephone' }; if (minutes(p.in) > 495 && !rec) p.just = 'Embouteillage';
      if (d === auj && (a.id === 'A007' || p.in > maint)) continue;
      if (d < auj) { p.out = heure(z > .9 ? 1080 + y * 45 : 990 + y * 20); if (z > .9 && !rec) p.hsOk = true; } J[a.id] = p; } }
  const v = (id, nom, org, tel, hote, date, h1, motif, etat, x = {}) => S.visites[id] = { id, nom, org, tel, hote, date, heure: h1, motif, etat, ...x };
  const veille = ouv.filter(d => d < auj).at(-1);
  v('V7K3PQ', 'Jean Mutamba', 'Fournitures Kin', '+243 810 000 101', 'A008', auj, '10:00', 'Dépôt de facture', 'accepte'); v('V4M9TX', 'Aline Bosenge', 'Particulier', '+243 990 000 102', 'A002', auj, '11:30', 'Dépôt de dossier', 'accepte');
  v('V2R8HD', 'Marc Tumba', 'Réseaux Plus', '+243 820 000 103', 'A004', plus(auj, 3), '09:30', 'Maintenance du réseau', 'demande'); v('V9C5WE', 'Nadine Lusamba', 'Université', '+243 970 000 104', 'A007', plus(auj, 4), '14:00', 'Demande de stage', 'demande');
  v('V6F2JN', 'Paul Ngoma', 'Banque partenaire', '+243 850 000 105', 'A001', veille, '10:00', 'Réunion', 'sorti', { entree: '09:52', sortie: '11:08', piece: 'Carte d’électeur' }); v('V3Y7LB', 'Rachel Zola', 'Presse', '+243 890 000 106', 'A001', veille, '15:00', 'Interview', 'refuse', { raison: 'Agenda complet' });
  S.paies[m0] = { mois: m0, etat: 'approuvee', prepare: 'A003', prepareLe: m1 + '-01', approuve: 'A001', approuveLe: m1 + '-02', bulletins: calculerPaie(S, m0, auj) };
  S.journal[m1] = { e: { j0: { t: auj + 'T07:00:00', qui: 'Système', quoi: 'Données fictives chargées' } } };
  return S;
}
if (typeof module !== 'undefined') module.exports = { iso, jour, plus, mois, travaille, joursOuvrables, situation, solde, impotMensuel, bulletin, calculerPaie, codeSite, codeValide, demo, REGLE, regleDu };
