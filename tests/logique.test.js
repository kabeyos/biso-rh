const L=require('../logique.js'),A=require('assert');
// exemple du cahier des charges : 2 800 000 CDF, 2 personnes à charge
const S={agents:{},presences:{},conges:{},regles:{a:L.REGLE}};let b=L.bulletin(S,{id:'x',base:2800000,charges:2,entree:'2020-01-01'},'2026-12','2026-12-01');
A.equal(b.cnss,140000);A.equal(b.imposable,2660000);A.equal(b.impot,488218);A.equal(b.net,2171782);
A.equal(L.impotMensuel(10000000,0,L.REGLE),3000000); // plafond 30 %
A.equal(L.solde({conges:{},regles:{a:L.REGLE}},{id:'x',entree:'2021-01-11'},'2026-12-25').acquis,13); // 5 ans d'ancienneté = 13 jours
A.equal(L.joursOuvrables('2026-12-21','2026-12-27',L.REGLE),5); // Noël et dimanche exclus
A.ok(!L.travaille('2026-12-25',L.REGLE));A.ok(L.codeValide(L.codeSite()));
// une nouvelle règle ne change pas les mois passés
const R={a:L.REGLE,b:{...L.REGLE,valide:'2027-01',cnssA:9}};A.equal(L.regleDu(R,'2026-12').cnssA,5);A.equal(L.regleDu(R,'2027-02').cnssA,9);
for(const d of ['2026-12-25','2026-12-28','2027-01-01','2027-01-15','2027-03-01']){const D=L.demo(d);const m=L.mois(d);A.ok(Object.values(L.calculerPaie(D,m,d)).every(x=>x.net>0));for(const c of Object.values(D.conges))A.ok(c.jours>0)}
const D=L.demo('2026-12-25');const x=Object.values(D.paies)[0].bulletins;console.log('OK',Object.keys(D.presences),JSON.stringify(D).length,x.A007);
for(const d of ['2026-12-23','2026-12-24'])console.log(d,Object.keys(D.agents).map(i=>L.situation(D,i,d,L.REGLE).etat+(L.situation(D,i,d,L.REGLE).hs||'')).join(' '));
console.log(L.solde(D,D.agents.A007,'2026-12-25'));
