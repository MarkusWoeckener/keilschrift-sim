'use strict';
// Satzbaukasten Deutsch → ATF: feste Satzmuster mit der Wortliste aus web/atf/satzwoerter.js.
// Ein Satz ist {sprache, muster, posten:[{n,nomen,eig}], a, b, gott, herrscher, preis, zins, leute, tage, satz}. Daraus
// entstehen der deutsche Satz, die ATF-Zeilen und zu jedem Teil der Beleg. deute() liest umgekehrt einen deutschen Satz.
// Eine Tafel ist {sprache, saetze:[…], summe, tag, monat, jahr}: mehrere Sätze mit Summe und Datum.
// Ohne DOM, also ohne Browser prüfbar: node web/satzbau-test.mjs
const Satzbau=(()=>{
  // urkunde: kann mit anderen Sätzen, Summe und Datum auf einer Tafel stehen.
  const MUSTER={
    liste:{name:'Liste',urkunde:true,sprachen:['sux','akk'],felder:['posten'],beispiel:{sux:'5 Schafe, 2 Ziegen',akk:'5 Schafe, 2 Sekel Silber'}},
    empfang:{name:'Empfang',urkunde:true,sprachen:['sux','akk'],felder:['a','b','posten'],a:'Empfänger',b:'Von wem',
      beispiel:{sux:'Intaea hat von Abbasaga 5 Schafe übernommen',akk:'Nūratum hat von Ilī-ma-abī 2 Sekel Silber empfangen'}},
    brief:{name:'Brief',sprachen:['sux','akk'],felder:['a','b','posten'],
      a:'Brief an',b:{sux:'Wer etwas bekommen soll',akk:'Absender'},
      beispiel:{sux:'Sag zu Lukalla: Er soll Ur-mes 2 Sila Bier geben',akk:'Sag zu Sîn-iddinam: So spricht Iltani: Schick mir 5 Schafe'}},
    geben:{name:'Übergabe',urkunde:true,sprachen:['akk'],felder:['a','b','posten'],a:'Wer gibt',b:'Wem',
      beispiel:{akk:'Marduk-nāṣir hat Iltani 2 Sklavinnen gegeben'}},
    kauf:{name:'Kauf',urkunde:true,sprachen:['sux','akk'],felder:['a','b','posten','preis'],a:'Käufer',b:'Verkäufer',
      beispiel:{sux:'Lukalla hat von Akalla 1 Rind für 10 Sekel Silber gekauft',akk:'Nūratum hat von Iltani 1 Rind für 10 Sekel Silber gekauft'}},
    darlehen:{name:'Darlehen',urkunde:true,sprachen:['sux','akk'],felder:['a','b','posten','zins'],a:'Schuldner',b:'Gläubiger',einPosten:true,
      beispiel:{sux:'Lukalla hat von Akalla 5 Sekel Silber mit Zins geliehen',akk:'Nūratum hat von Iltani 2 Kor Gerste ohne Zins geliehen'}},
    lohn:{name:'Lohn',urkunde:true,sprachen:['sux','akk'],felder:{sux:['leute','tage','satz','a'],akk:['posten','a']},
      a:{sux:'Aufseher',akk:'Wer zahlt'},
      beispiel:{sux:'5 Mietarbeiter haben 3 Tage für je 6 Sila Gerste am Tag gearbeitet, Aufseher war Lukalla',
        akk:'Nūratum hat 2 Sekel Silber als Lohn für Mietarbeiter ausgegeben'}},
    bau:{name:'Bauinschrift',sprachen:['sux'],felder:['herrscher','gott'],
      beispiel:{sux:'Šulgi hat für Inana ihren Tempel gebaut'}}
  };
  const text=(wert,sprache)=>typeof wert==='object'?wert[sprache]:wert;
  const beispiel=(muster,sprache)=>MUSTER[muster].beispiel[sprache];
  const felder=(muster,sprache)=>{const f=MUSTER[muster].felder;return Array.isArray(f)?f:f[sprache];};
  // Wörter, die in einem Muster stehen dürfen: Verliehen werden nur Silber und Gerste.
  const nomenFuer=(muster,sprache)=>Object.keys(SatzWoerter[sprache].nomen).filter(k=>muster!=='darlehen'||SatzWoerter[sprache].nomen[k].leihe);
  const musterFuer=sprache=>Object.keys(MUSTER).filter(m=>MUSTER[m].sprachen.includes(sprache));

  // ---- Deutsch ----
  const endung={m:'er',f:'e',n:'es'};
  function postenDeutsch(p,s){
    const w=SatzWoerter[s].nomen[p.nomen],e=p.eig&&SatzWoerter[s].eigenschaften[p.eig];
    return p.n+' '+(e?e.stamm+(p.n===1?endung[w.g]:'e')+' ':'')+(p.n===1?w.sg:w.pl);
  }
  // Im Satz steht der Posten im Akkusativ: „1 gemästeten Arbeiter“.
  function postenAkkusativ(p,s){
    const w=SatzWoerter[s].nomen[p.nomen],t=postenDeutsch(p,s);
    if(p.n!==1||w.g!=='m')return t;
    return (p.eig?t.replace(/er (?=\S+$)/,'en '):t).replace(w.sg,w.akkusativ||w.sg);
  }
  const reihe=l=>l.length<2?l.join(''):l.slice(0,-1).join(', ')+' und '+l[l.length-1];
  const nameDe=(s,k)=>SatzWoerter[s].namen[k].de;
  const tageDe=n=>n===1?'1 Tag':n+' Tage';
  function deutsch(z){
    const s=z.sprache,p=(z.posten||[]).map(x=>postenAkkusativ(x,s)),n=k=>nameDe(s,z[k]);
    if(z.muster==='liste')return z.posten.map(x=>postenDeutsch(x,s)).join(', ');
    if(z.muster==='empfang')return n('a')+' hat von '+n('b')+' '+reihe(p)+' '+(s==='sux'&&lebend(z)?'übernommen':'empfangen')+'.';
    if(z.muster==='geben')return n('a')+' hat '+n('b')+' '+reihe(p)+' gegeben.';
    if(z.muster==='kauf')return n('a')+' hat von '+n('b')+' '+reihe(p)+' für '+z.preis+' Sekel Silber gekauft.';
    if(z.muster==='darlehen')return n('a')+' hat von '+n('b')+' '+p[0]+' '+z.zins+' Zins geliehen.';
    if(z.muster==='lohn')return s==='akk'?n('a')+' hat '+reihe(p)+' als Lohn für Mietarbeiter ausgegeben.'
      :z.leute+' Mietarbeiter '+(z.leute===1?'hat ':'haben ')+tageDe(z.tage)+' für je '+z.satz+' Sila Gerste am Tag gearbeitet, Aufseher war '+n('a')+'.';
    if(z.muster==='brief')return s==='sux'?'Sag zu '+n('a')+': Er soll '+n('b')+' '+reihe(p)+' geben.'
      :'Sag zu '+n('a')+': So spricht '+n('b')+': Schick mir '+reihe(p)+'!';
    const h=SatzWoerter[s].herrscher[z.herrscher],g=SatzWoerter[s].goetter[z.gott];
    return h.de+', '+h.titelDe+', hat für '+g.de+', '+(g.w?'seine Herrin, ihren':'seinen Herrn, seinen')+' Tempel gebaut.';
  }

  // ---- ATF ----
  const art=(z,x)=>SatzWoerter[z.sprache].nomen[x.nomen].art;
  // Sumerisch: Tiere und Personen „übernimmt“ man (i3-dab5), Waren „empfängt“ man (szu ba-ti).
  const lebend=z=>z.posten.every(x=>art(z,x)!=='ware');
  const gemischt=z=>!lebend(z)&&z.posten.some(x=>art(z,x)!=='ware');
  function zahl(n,einer='disz'){
    const t=Atf.sechziger(n);
    if(!t)throw Error('Die Zahl '+n+' ist zu groß.');
    return t.map(x=>x.replace('(disz)','('+einer+')')).join(' ');
  }
  // Ein Teil einer Zeile: atf, Bedeutung und der Schlüssel, unter dem der Beleg steht (sonst wie atf; null: ohne Beleg).
  const teil=(atf,de,key=atf)=>({atf,de,key});
  // Mengen in den Maßen der Tafeln. Hohlmaß: n Sila als Kor zu 300 Sila, barig zu 60, ban2 zu 10 und Sila, also
  // 1(barig) 4(ban2) für 100 Sila. Das Wort „Sila“ steht nur bei einzelnen Sila, „Kor“ hinter der Ware.
  function hohlmass(n,einheiten,ware,de){
    const kor=Math.floor(n/300),barig=Math.floor(n%300/60),ban=Math.floor(n%60/10),sila=n%10;
    const z=[kor&&zahl(kor,'asz'),barig&&barig+'(barig)',ban&&ban+'(ban2)',sila&&sila+'(disz)'].filter(Boolean).join(' ');
    if(einheiten.einzeln)return [teil(z,String(n),null),...sila?[teil(einheiten.sila,'Sila')]:[],teil(ware,de),...kor?[teil(einheiten.kor,'Kor zu 300 Sila')]:[]];
    const wort=[sila&&einheiten.sila,ware,kor&&einheiten.kor].filter(Boolean).join(' ');
    return [teil(z,String(n),null),...wort?[teil(wort,de)]:[]];
  }
  // Gewicht: n Sekel, ab 60 als Minen und Sekel.
  function gewicht(n,einheiten,ware,de){
    const mine=Math.floor(n/60),sekel=n%60;
    return [...mine?[teil(zahl(mine),String(mine),null),teil(einheiten.mine+(sekel?'':' '+ware),'Mine zu 60 Sekel'+(sekel?'':' · '+de))]:[],
      ...sekel?[teil(zahl(sekel),String(sekel),null),teil(einheiten.sekel+' '+ware,de)]:[]];
  }
  function postenTeile(p,s){
    const w=SatzWoerter[s].nomen[p.nomen],e=p.eig&&SatzWoerter[s].eigenschaften[p.eig];
    if(w.mass)return (w.mass==='hohl'?hohlmass:gewicht)(p.n,SatzWoerter[s].einheiten,w.atf,(p.n===1?w.sg:w.pl)+' · '+w.lemma);
    const wort=p.n>1&&w.mz||w.atf;
    return [teil(zahl(p.n,w.zahl),String(p.n),null),teil(e?wort+' '+e.atf:wort,(e?e.stamm+' · ':'')+(p.n===1?w.sg:w.pl)+' · '+w.lemma)];
  }
  // Der Satz als ATF-Zeilen: [{teile:[…], de}].
  function zeilen(z){
    const s=z.sprache,W=SatzWoerter[s],N=k=>W.namen[z[k]];
    const zeile=(de,...teile)=>({teile,atf:teile.map(t=>t.atf).join(' '),de});
    const posten=()=>z.posten.map(p=>zeile(postenDeutsch(p,s),...postenTeile(p,s)));
    const mitUnd=()=>posten().map((l,i,alle)=>{
      if(!i||i<alle.length-1)return l;
      return zeile('und '+l.de,teil('u3','und'),...l.teile);
    });
    if(z.muster==='liste')return posten();
    if(z.muster==='empfang'&&s==='sux')return [...posten(),
      zeile('von '+N('b').de,teil('ki '+N('b').atf+'-ta','von '+N('b').de+' (wörtlich „vom Ort des …“)')),
      lebend(z)?zeile(N('a').de+' hat es übernommen',teil(N('a').atf,N('a').de),teil('i3-dab5','hat übernommen'))
        :zeile(N('a').de+' hat es empfangen',teil(N('a').atf,N('a').de),teil('szu ba-ti','hat empfangen'))];
    if(z.muster==='empfang')return [...posten(),
      zeile('Empfang durch '+N('a').de,teil('SZU.TI.A','Empfang · namḫartu'),teil(N('a').atf,N('a').de)),
      zeile('von '+N('b').de,teil('KI','von · itti'),teil(N('b').atf,N('b').de))];
    const E=W.einheiten,silber=W.nomen.silber,preis=()=>gewicht(z.preis,E,silber.atf,'Sekel Silber · '+silber.lemma);
    if(z.muster==='kauf'&&s==='sux')return [...posten(),
      zeile('Kaufpreis: '+z.preis+' Sekel Silber',teil('nig2-sa10-am3-bi','sein Kaufpreis'),...preis()),
      zeile('von '+N('b').de,teil('ki '+N('b').atf+'-ta','von '+N('b').de+' (wörtlich „vom Ort des …“)')),
      zeile(N('a').de,teil(N('a').atf,N('a').de)),
      zeile('hat es gekauft',teil('in-szi-sa10','hat gekauft'))];
    // Altbabylonische Verträge stehen auch bei akkadischen Namen in sumerischen Formeln. Belegt sind sie an den
    // Musterverträgen der Schreiberschulen, dort klein geschrieben und mit den Lesungen jener Ausgabe (kug, giŋ₄, aŋ₂).
    if(z.muster==='kauf')return [...posten(),
      zeile('von '+N('b').de,teil('KI','von · itti'),teil(N('b').atf,N('b').de)),
      zeile(N('a').de,teil(N('a').atf,N('a').de)),
      zeile('hat es gekauft',teil('IN.SZI.SA10','hat gekauft (sumerische Vertragsformel)','in-szi-sa10')),
      zeile('Als vollen Kaufpreis',teil('SZAM2 TIL.LA.BI.SZE3','für seinen vollen Kaufpreis (sumerische Vertragsformel)','sam2 til-la-bi-sze3')),
      zeile(z.preis+' Sekel Silber',...preis()),
      zeile('abgewogen, also bezahlt',teil('IN.NA.AN.LA2','hat ihm abgewogen, also bezahlt (sumerische Vertragsformel)','in-na-an-la2'))];
    if(z.muster==='darlehen'){
      const metall=z.posten[0].nomen==='silber',[ware]=posten(),mit=z.zins==='mit';
      if(s==='sux')return [zeile(ware.de+' als Darlehen',...ware.teile,teil('ur5-sze3','als Darlehen')),
        !mit?zeile('ohne Zins',teil('masz2 nu-tuku','hat keinen Zins'))
          :metall?zeile('Zins: 1 Sekel je 5 Sekel',teil('masz2 5(disz) gin2 1(disz) gin2-ta','Zins: je 5 Sekel 1 Sekel, also 20 Prozent'))
            :zeile('Zins: 100 Sila je Kor',teil('masz2 1(asz) gur 1(barig) 4(ban2)-ta','Zins: je Kor 100 Sila, also ein Drittel')),
        zeile('von '+N('b').de,teil('ki '+N('b').atf+'-ta','von '+N('b').de+' (wörtlich „vom Ort des …“)')),
        zeile(N('a').de+' hat es empfangen',teil(N('a').atf,N('a').de),teil('szu ba-ti','hat empfangen')),
        zeile('Es ist zurückzugeben',teil('su-su-dam','ist zurückzugeben'))];
      return [ware,
        !mit?zeile('ohne Zins',teil('MASZ2 NU.UB.TUKU','hat keinen Zins (sumerische Vertragsformel)','masz2 nu-ub-tuku'))
          :metall?zeile('Zins: 12 Sekel je Mine',teil('MASZ2 1(disz) MA.NA 1(u) 2(disz) GIN2.TA','Zins: je Mine 12 Sekel, also 20 Prozent (sumerische Vertragsformel)','masz2 1 ma-na 12 gij4-ta'))
            :zeile('Zins: 100 Sila je Kor',teil('MASZ2 1(asz) GUR 1(barig) 4(ban2) SZE.TA.AM3','Zins: je Kor 100 Sila Gerste, also ein Drittel (sumerische Vertragsformel)','masz2 1(asz) gur 1(barig) 4(ban2) sze-ta-am3')),
        zeile('von '+N('b').de,teil('KI','von · itti'),teil(N('b').atf,N('b').de)),
        zeile(N('a').de,teil(N('a').atf,N('a').de)),
        zeile('hat es empfangen',teil('SZU BA.AN.TI','hat empfangen (sumerische Vertragsformel)','szu ba-an-ti')),
        metall?zeile('Das Silber ist zurückzuzahlen',teil('KU3.BABBAR','Silber · kaspu'),teil('I3.LA2.E','wird abwiegen, also zahlen (sumerische Vertragsformel)','i3-la2-e'))
          :zeile('Die Gerste ist zurückzugeben',teil('SZE I3.AG2.E','wird die Gerste zumessen (sumerische Vertragsformel)','sze i3-aj2-e'))];
    }
    if(z.muster==='lohn'&&s==='sux'){
      const gesamt=z.leute*z.tage*z.satz,ban=Math.floor(z.satz/10),rest=z.satz%10;
      const satz=[ban&&ban+'(ban2)',rest&&rest+'(disz) sila3'].filter(Boolean).join(' ')+'-ta';
      return [zeile(z.leute+' Mietarbeiter für '+tageDe(z.tage),teil(zahl(z.leute),String(z.leute),null),teil('gurusz hun-ga2','Mietarbeiter (gemietete Arbeiter)'),
          teil('u4 '+zahl(z.tage)+'-sze3','für '+tageDe(z.tage),'u4 1(disz)-sze3')),
        zeile('Lohn: je '+z.satz+' Sila',teil('a2 '+satz,'Lohn: je '+z.satz+' Sila am Tag','a2 6(disz) sila3-ta')),
        zeile('Gerste dafür: '+gesamt+' Sila',teil('sze-bi','die Gerste dafür'),...hohlmass(gesamt,E,'','Maß')),
        zeile('Aufseher: '+N('a').de,teil('ugula','Aufseher'),teil(N('a').atf,N('a').de))];
    }
    if(z.muster==='lohn')return [...posten(),
      zeile('als Lohn für Mietarbeiter',teil('a-na i-di ERIM.HUN.GA2','als Lohn für Mietarbeiter · ana idī agrī')),
      zeile('Ausgabe',teil('ZI.GA','Ausgabe · ṣītum')),
      zeile('durch '+N('a').de,teil('NIG2.SZU','unter der Verantwortung von · ša qāt'),teil(N('a').atf,N('a').de))];
    if(z.muster==='brief'&&s==='sux')return [
      zeile('Zu '+N('a').de,teil(N('a').atf+'-ra','zu '+N('a').de)),
      zeile('sprich:',teil('u3-na-a-du11','sprich')),
      ...posten(),
      zeile('an '+N('b').de,teil(N('b').atf+'-ra','an '+N('b').de)),
      zeile('soll er geben.',teil('he2-na-ab-szum2-mu','er soll ihm geben'))];
    if(z.muster==='brief')return [
      zeile('Zu '+N('a').de,teil('a-na','zu · ana'),teil(N('a').atf,N('a').de)),
      zeile('sprich:',teil('qi2-bi2-ma','sprich · qibī-ma')),
      zeile('So spricht '+N('b').de+':',teil('um-ma','so (spricht) · umma'),teil(N('b').atf+'-ma',N('b').de+', mit angehängtem -ma',N('b').atf)),
      zeile('Šamaš und Marduk',teil('{d}UTU u3 {d}MARDUK','Šamaš und Marduk')),
      N('a').w?zeile('mögen dich (Frau) am Leben erhalten.',teil('li-ba-al-li-t,u2-ki','sie mögen dich am Leben erhalten, an eine Frau · liballiṭūki'))
        :zeile('mögen dich (Mann) am Leben erhalten.',teil('li-ba-al-li-t,u2-ka','sie mögen dich am Leben erhalten, an einen Mann · liballiṭūka')),
      ...mitUnd(),
      zeile('schick mir!',teil('szu-bi-lam','schick mir · šūbilam'))];
    if(z.muster==='geben')return [
      zeile(N('a').de,teil(N('a').atf,N('a').de)),
      ...mitUnd(),
      zeile('an '+N('b').de,teil('a-na','an · ana'),teil(N('b').atf,N('b').de)),
      zeile('hat gegeben.',teil('id-di-in','er oder sie hat gegeben · iddin'))];
    const h=W.herrscher[z.herrscher],g=W.goetter[z.gott];
    // Der Titel verteilt sich in den Inschriften Gudeas auf zwei Zeilen, belegt sind darum seine beiden Wörter einzeln.
    const titel=h.titel.startsWith('ensi2')?h.titel.split(' ').map((t,i)=>teil(t,i?'von Lagaš, mit -ke₄ (Genitiv und Ergativ)':'Stadtfürst'))
      :[teil(h.titel,h.titelDe+', mit -ke₄ (Genitiv und Ergativ)')];
    return [zeile('Für '+g.de+',',teil(g.atf,g.de)),
      g.w?zeile('seine Herrin,',teil('nin-a-ni','seine Herrin')):zeile('seinen Herrn,',teil('lugal-a-ni','sein Herr')),
      zeile('hat '+h.de+',',teil(h.atf,h.de)),
      zeile(h.titelDe+',',...titel),
      zeile((g.w?'ihren':'seinen')+' Tempel',teil('e2-a-ni',(g.w?'ihr':'sein')+' Tempel (wörtlich „Haus“)')),
      zeile('gebaut.',teil('mu-na-du3','hat ihm oder ihr gebaut'))];
  }

  // ---- Ganze Tafel ----
  const urkunde=t=>t.saetze.every(z=>MUSTER[z.muster].urkunde);
  // Summe je Wort über alle Posten der Tafel, ohne Eigenschaften.
  function summen(t){
    const n=new Map();
    for(const z of t.saetze)for(const p of z.posten||[])n.set(p.nomen,(n.get(p.nomen)||0)+p.n);
    return [...n].map(([nomen,n])=>({n,nomen,eig:''}));
  }
  // Schluss der Tafel: Summe, Monat, Tag, Jahr. Briefe und Bauinschriften haben keinen.
  function schluss(t){
    const s=t.sprache,W=SatzWoerter[s],l=[],sux=s==='sux';
    if(!urkunde(t))return l;
    const zeile=(de,...teile)=>({teile,atf:teile.map(x=>x.atf).join(' '),de});
    if(t.summe)for(const p of summen(t))l.push(zeile('Summe: '+postenDeutsch(p,s),teil(sux?'szu-nigin2':'SZU.NIGIN2',sux?'Summe':'Summe · napḫarum'),...postenTeile(p,s)));
    const monat=t.monat&&W.monate[t.monat],jahr=t.jahr&&W.jahre[t.jahr],tag=t.tag?zahl(t.tag):'';
    const monatDe=monat&&monat.de+' ('+monat.gruppe+')';
    if(sux){
      if(monat)l.push(zeile(monat.de,teil('iti '+monat.atf,'Monat · '+monatDe)));
      if(tag)l.push(zeile('Tag '+t.tag,teil('u4','Tag'),teil(tag,String(t.tag),null),teil('ba-zal','ist vergangen')));
    }else if(monat||tag)l.push(zeile([monat&&monat.de,tag&&'Tag '+t.tag].filter(Boolean).join(', '),
      ...monat?[teil('{iti}'+monat.atf,'Monat · '+monatDe)]:[],...tag?[teil('U4 '+tag+'-KAM','Tag '+t.tag,'U4')]:[]));
    if(jahr)l.push(zeile('Jahr: '+jahr.de,teil((sux?'mu ':'MU ')+jahr.atf,'Jahr · '+jahr.de,jahr.key)));
    return l;
  }
  const tafelZeilen=t=>[...t.saetze.flatMap(zeilen),...schluss(t)];
  const alsTafel=x=>x.saetze?x:{sprache:x.sprache,saetze:[x]};
  function pruefeTafel(t){
    if(t.summe)for(const p of summen(t))if(!Atf.sechziger(p.n))fehler('Die Summe '+p.n+' lässt sich hier nicht schreiben.');
  }

  // ---- Belege ----
  // Stufe eines Teils: belegt (ab 5 Stellen), selten (1–4), keine. Ohne Schlüssel (Zahlen): null.
  function beleg(sprache,t){
    if(!t.key)return null;
    const [n,stelle]=SatzBelege[sprache][t.key]||[0,''];
    return {n,stelle,stufe:n>=5?'belegt':n?'selten':'keine'};
  }
  // Was am Satz unsicher ist, als deutsche Sätze.
  function hinweise(x){
    const h=[],tafel=alsTafel(x);
    for(const l of tafelZeilen(tafel))for(const t of l.teile){
      const z=tafel,b=beleg(z.sprache,t);
      if(b&&b.stufe==='keine')h.push('„'+anzeige(t.atf)+'“ ist in '+(z.sprache==='sux'?'den ':'')+SatzWoerter[z.sprache].sammlung+' der Sammlung nicht belegt, also nach der Regel gebildet.');
      if(b&&b.stufe==='selten')h.push('„'+anzeige(t.atf)+'“ ist selten: '+b.n+(b.n===1?' Stelle.':' Stellen.'));
    }
    for(const z of tafel.saetze){
      if(z.muster==='empfang'&&z.sprache==='sux'&&gemischt(z))
        h.push('Tiere oder Personen und Waren stehen gemischt. Das Verb „šu ba-ti“ passt nur zu den Waren.');
      if(z.muster==='geben')h.push('Der ganze Satz folgt der akkadischen Wortstellung, ist so aber keiner bestimmten Tafel entnommen.');
      if(z.a&&z.a===z.b)h.push('Beide Personen sind dieselbe.');
    }
    if(urkunde(tafel)&&tafel.summe&&new Set(tafel.saetze.filter(z=>z.posten).map(z=>z.muster)).size>1)
      h.push('Die Summe zählt Posten aus verschiedenen Vorgängen zusammen, etwa Gekauftes und Empfangenes.');
    return [...new Set(h)];
  }
  const anzeige=atf=>atf.split(/([ .{}-])/).map(t=>Atf.anzeige(t)).join('');
  // Alle Schlüssel, die einen Beleg brauchen (für tools/satzbelege.py).
  function schluessel(){
    const alle={};
    for(const s of Object.keys(SatzWoerter)){
      const m=alle[s]=new Set(),W=SatzWoerter[s],N=Object.keys(W.namen);
      const dazu=z=>{for(const l of zeilen(Object.assign({sprache:s},z)))for(const t of l.teile)if(t.key)m.add(t.key);};
      // Bei Maßen alle Fälle: nur Sila, ohne Sila, mit Kor, beides, nur Minen.
      for(const nomen of Object.keys(W.nomen))for(const eig of ['',...W.nomen[nomen].art==='tier'?Object.keys(W.eigenschaften):[]])for(const n of W.nomen[nomen].mass?[1,10,60,61,300,301]:[1,2])dazu({muster:'liste',posten:[{n,nomen,eig}]});
      const zu=t=>{for(const l of schluss(Object.assign({sprache:s,saetze:[{sprache:s,muster:'liste',posten:[{n:1,nomen:'schaf'}]}]},t)))for(const x of l.teile)if(x.key)m.add(x.key);};
      zu({summe:true,tag:1});for(const monat of Object.keys(W.monate))zu({monat});for(const jahr of Object.keys(W.jahre))zu({jahr});
      for(const muster of musterFuer(s)){
        if(muster==='bau'){for(const herrscher of Object.keys(W.herrscher))for(const gott of Object.keys(W.goetter))dazu({muster,herrscher,gott});continue;}
        if(muster==='liste')continue;
        if(muster==='lohn')for(const leute of [1,10,300,301])dazu({muster,a:N[0],leute,tage:1,satz:1,posten:[{n:1,nomen:'silber'}]});
        else for(const nomen of nomenFuer(muster,s))for(const a of N)for(const zins of muster==='darlehen'?['mit','ohne']:[''])
          dazu({muster,a,b:a,zins,preis:61,posten:muster==='darlehen'?[{n:1,nomen}]:[{n:1,nomen},{n:2,nomen}]});
      }
    }
    return Object.fromEntries(Object.entries(alle).map(([s,m])=>[s,[...m].sort()]));
  }
  // Eigenschaften, die mit diesem Nomen gut belegt sind. Bei Waren und Personen steht dahinter oft etwas anderes
  // (guruš u₂ … „Arbeiter, die Gras …“), darum nur bei Tieren.
  const eigenschaftenZu=(s,nomen)=>{
    const w=SatzWoerter[s].nomen[nomen],E=SatzWoerter[s].eigenschaften;
    return w.art!=='tier'?[]:Object.keys(E).filter(e=>(SatzBelege[s][w.atf+' '+E[e].atf]||[0])[0]>=5);
  };

  // Eigene Textnummer je Satz, damit jeder Satz in der Schreib-App seine eigene Tafel bekommt. Zwölf Ziffern statt der
  // üblichen sechs: Mit sechs träfen sich verschiedene Sätze zu oft auf derselben Tafel.
  function nummer(atf){
    let h=0xcbf29ce484222325n;for(const c of atf)h=BigInt.asUintN(64,(h^BigInt(c.codePointAt(0)))*0x100000001b3n);
    return 'X'+String(h%10n**12n).padStart(12,'0');
  }
  // ATF eines Satzes oder einer ganzen Tafel.
  function atf(x){
    const z=alsTafel(x),l=tafelZeilen(z),h=hinweise(z);
    const kern=l.map((x,i)=>(i+1)+'. '+x.atf+'\n#tr.de: '+x.de).join('\n');
    return '&'+nummer(z.sprache+kern)+' = Satzbaukasten: '+(z.saetze.length>1?'Urkunde':MUSTER[z.saetze[0].muster].name)+'\n#atf: lang '+SatzWoerter[z.sprache].lang+
      '\n# Übungstext, aus belegten Wörtern zusammengesetzt. Keine Abschrift einer Tafel.\n'+
      h.map(x=>'# Unsicher: '+x+'\n').join('')+'@tablet\n@obverse\n'+kern+'\n';
  }

  // ---- Deutschen Satz lesen ----
  // Vergleichsform: klein, ohne Akzente und Bindestriche, š = sch = sh = s. Umlaute wie ae, oe, ue.
  const falte=t=>t.toLowerCase().replace(/ä/g,'ae').replace(/ö/g,'oe').replace(/ü/g,'ue').replace(/ß/g,'ss').normalize('NFD').replace(/[\u0300-\u036f]/g,'')
    .replace(/sch|sh/g,'s').replace(/[-’'ʾ]/g,'');
  const ZAHLWORT={ein:1,eine:1,einen:1,eins:1,zwei:2,drei:3,vier:4,fuenf:5,sechs:6,sieben:7,acht:8,neun:9,zehn:10,elf:11,zwoelf:12,
    zwanzig:20,dreissig:30,vierzig:40,fuenfzig:50,sechzig:60,hundert:100};
  const zahlwort=new Map(Object.entries(ZAHLWORT).map(([k,v])=>[falte(k),v]));
  function abstand(a,b){
    let z=[...Array(b.length+1).keys()];
    for(let i=1;i<=a.length;i++){const n=[i];for(let j=1;j<=b.length;j++)n[j]=Math.min(z[j]+1,n[j-1]+1,z[j-1]+(a[i-1]!==b[j-1]));z=n;}
    return z[b.length];
  }
  // Nächstes Wort aus einer Auswahl, wenn es nah genug liegt.
  function aehnlich(wort,auswahl){
    const f=falte(wort);let best=null,d=Math.max(2,Math.floor(f.length/3))+1;
    for(const a of auswahl){const x=abstand(f,falte(a));if(x<d){d=x;best=a;}}
    return best;
  }
  const fehler=m=>{throw Object.assign(Error(m),{satz:true});};
  function findeName(wort,eintraege,was){
    const f=falte(wort);
    for(const [k,e] of Object.entries(eintraege))if(falte(e.de)===f)return k;
    const n=aehnlich(wort,Object.values(eintraege).map(e=>e.de));
    fehler(was+' „'+wort+'“ steht nicht in der Wortliste.'+(n?' Meinst du „'+n+'“?':' Möglich sind: '+Object.values(eintraege).map(e=>e.de).join(', ')+'.'));
  }
  function leseZahl(z,was,max=359999){
    const n=/^\d+$/.test(z)?+z:zahlwort.get(falte(z));
    if(!n||n>max)fehler(was+' „'+z+'“ geht hier nicht. Möglich ist eine Zahl von 1 bis '+max+'.');
    return n;
  }
  // Höchstwerte der einzelnen Zahlfelder. Zusammen bleiben Leute, Tage und Lohn unter der größten Zahl der Tafeln.
  const HOECHST={preis:9999,leute:999,tage:30,satz:59};
  function lesePosten(t,s){
    const W=SatzWoerter[s];
    return t.split(/\s*(?:,|;|\n|\+|\bund\b)\s*/i).filter(x=>x.trim()).map(stueck=>{
      const w=stueck.trim().split(/\s+/),z=w.shift();
      const n=/^\d+$/.test(z)?+z:zahlwort.get(falte(z));
      if(n===undefined)fehler('Vor „'+stueck.trim()+'“ fehlt die Zahl, etwa „5 Schafe“.');
      if(n<1||!Atf.sechziger(n))fehler('Die Zahl '+z+' lässt sich hier nicht schreiben.');
      if(!w.length)fehler('Nach der Zahl '+z+' fehlt das Wort, etwa „'+z+' Schafe“.');
      let eig='';
      const nomenZu=wort=>Object.keys(W.nomen).find(k=>[W.nomen[k].sg,W.nomen[k].pl,W.nomen[k].akkusativ||'',...W.nomen[k].auch||[]].some(x=>falte(x)===falte(wort)));
      let nomen=nomenZu(w.join(' '));
      if(!nomen&&w.length>1){
        const a=falte(w[0]);
        const passt=x=>{const f=falte(x);return a.startsWith(f)&&/^(e|er|es|en)?$/.test(a.slice(f.length));};
        eig=Object.keys(W.eigenschaften).find(k=>[W.eigenschaften[k].stamm,...W.eigenschaften[k].auch||[]].some(passt))||'';
        nomen=nomenZu(w.slice(1).join(' '));
        if(nomen&&!eig){
          const alle=Object.values(W.eigenschaften).map(e=>e.stamm);
          fehler('Die Eigenschaft „'+w[0]+'“ steht nicht in der Wortliste. '+(alle.length?'Möglich sind: '+alle.join(', ')+'.':'Im '+W.name+'en gibt es hier noch keine Eigenschaften.'));
        }
      }
      if(!nomen){
        const wort=(eig?w.slice(1):w).join(' '),v=aehnlich(wort,Object.values(W.nomen).flatMap(e=>[e.sg,e.pl]));
        // Das Wort gibt es vielleicht in der anderen Sprache.
        const andere=Object.keys(SatzWoerter).find(o=>o!==s&&Object.values(SatzWoerter[o].nomen).some(e=>[e.sg,e.pl,...e.auch||[]].some(x=>falte(x)===falte(wort))));
        fehler('„'+wort+'“ steht nicht in der Wortliste für '+W.name+'.'+(andere?' Es gibt das Wort im Baukasten für '+SatzWoerter[andere].name+'.':v?' Meinst du „'+v+'“?':''));
      }
      if(eig&&W.nomen[nomen].art!=='tier')fehler('Die Eigenschaft „'+W.eigenschaften[eig].stamm+'“ gibt es hier nur bei Tieren.');
      return {n,nomen,eig};
    });
  }
  const FORMEN=[
    ['kauf',null,/^(\S+)\s+hat\s+von\s+(\S+)\s+(.+?)\s+für\s+(\S+)\s+(?:Sekel|Schekel)(?:\s+Silber)?\s+gekauft$/i,['a','b','posten','preis']],
    ['darlehen',null,/^(\S+)\s+hat\s+von\s+(\S+)\s+(.+?)(?:,?\s+(mit|ohne)\s+Zins(?:en)?)?\s+(?:geliehen|entliehen|ausgeliehen)$/i,['a','b','posten','zins']],
    ['lohn','sux',/^(\S+)\s+Mietarbeiter\s+(?:hat|haben)\s+(\S+)\s+Tage?\s+für\s+(?:je\s+)?(\S+)\s+(?:Sila|Liter)\s+Gerste\s+(?:am|pro|je)\s+Tag\s+gearbeitet,?\s+Aufseher\s+(?:war|ist)\s+(\S+)$/i,['leute','tage','satz','a']],
    ['lohn','akk',/^(\S+)\s+hat\s+(.+?)\s+als\s+Lohn\s+für\s+(?:die\s+)?Mietarbeiter\s+(?:ausgegeben|gezahlt|bezahlt)$/i,['a','posten']],
    ['brief','akk',/^(?:sage?|sprich)\s+zu\s+(\S+?)\s*[:,]?\s+so\s+spricht\s+(\S+?)\s*[:,]?\s+schicke?\s+mir\s+(.+)$/i,['a','b','posten']],
    ['brief','sux',/^(?:sage?|sprich)\s+zu\s+(\S+?)\s*[:,]?\s+er\s+soll\s+(\S+)\s+(.+?)\s+geben$/i,['a','b','posten']],
    ['empfang',null,/^(\S+)\s+hat\s+von\s+(\S+)\s+(.+?)\s+(?:übernommen|empfangen|erhalten|bekommen)$/i,['a','b','posten']],
    ['bau','sux',/^([^\s,]+)(?:,.*?,)?\s+hat\s+(?:für\s+)?([^\s,]+)(?:,[^,]*?,|,\s*sein\S*\s+Herr\S*,)?\s+(?:ihren|seinen|einen|den)\s+Tempel\s+gebaut$/i,['herrscher','gott']],
    ['geben','akk',/^(\S+)\s+hat\s+(?:an\s+)?(\S+)\s+(.+?)\s+gegeben$/i,['a','b','posten']]
  ];
  // Deutscher Satz → Satz-Objekt. Wirft einen Fehler mit deutscher Meldung (satz:true), wenn etwas nicht passt.
  function deute(eingabe,sprache){
    const t=String(eingabe).normalize('NFC').replace(/[.!?\s]+$/,'').trim().replace(/\s+/g,' ');
    if(!t)fehler('Bitte einen Satz eingeben, etwa „'+beispiel('liste',sprache)+'“.');
    const W=SatzWoerter[sprache];
    for(const [muster,nur,re,felder] of FORMEN){
      const m=t.match(re);if(!m)continue;
      if(nur&&nur!==sprache&&MUSTER[muster].sprachen.includes(sprache))fehler('Auf '+SatzWoerter[sprache].name+' lautet dieses Muster so: „'+beispiel(muster,sprache)+'“.');
      if(nur&&nur!==sprache)fehler('Diesen Satz gibt es hier nur auf '+SatzWoerter[nur].name+'. Bitte oben die Sprache wechseln'+
        (MUSTER[muster].beispiel[sprache]?' oder so schreiben: „'+beispiel(muster,sprache)+'“.':'.'));
      const z={sprache,muster};
      felder.forEach((f,i)=>{
        const w=m[i+1];
        z[f]=HOECHST[f]?leseZahl(w,{preis:'Der Preis',leute:'Die Zahl der Arbeiter',tage:'Die Zahl der Tage',satz:'Der Lohn'}[f],HOECHST[f])
          :f==='zins'?(w||'mit').toLowerCase():f==='posten'?lesePosten(w,sprache):f==='gott'?findeName(w,W.goetter,'Die Gottheit'):f==='herrscher'?findeName(w,W.herrscher,'Der Herrscher'):findeName(w,W.namen,'Der Name');
      });
      if(muster==='darlehen'&&(z.posten.length>1||!nomenFuer(muster,sprache).includes(z.posten[0].nomen)))
        fehler('Ein Darlehen besteht hier aus einem Posten Silber oder Gerste, etwa „'+beispiel(muster,sprache)+'“.');
      return z;
    }
    if(/\s/.test(t)&&/\b(hat|ist|sag|sage|sprich|soll|haben|war|gibt|baut|schickt?)\b/i.test(t))
      fehler('Dieser Satz passt zu keinem Muster. Möglich sind: '+musterFuer(sprache).map(m=>'„'+beispiel(m,sprache)+'“').join(', ')+'.');
    return {sprache,muster:'liste',posten:lesePosten(t,sprache)};
  }
  return {MUSTER,HOECHST,felder,nomenFuer,urkunde,tafelZeilen,pruefeTafel,musterFuer,beispiel,text,deutsch,postenDeutsch,zeilen,atf,beleg,hinweise,anzeige,schluessel,eigenschaftenZu,deute,zahl};
})();
