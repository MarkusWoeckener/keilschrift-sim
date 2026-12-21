'use strict';
// Wortliste des Satzbaukastens Deutsch → ATF, von Hand zusammengestellt. Die Belege dazu stehen in
// web/atf/satzbelege.js (erzeugt mit tools/satzbelege.py aus den Oracc-Textsammlungen).
// Nomen: atf, sg, pl, g(enus) m/f/n, art (tier | person | ware), lemma (Wörterbuchform), auch: weitere deutsche Wörter.
// Mengen wie „2 Sila Bier“ stehen als ein Eintrag: sg = pl = „Sila Bier“.
// zahl: Zahlzeichen der Einer, wenn nicht disz (Kor werden mit asz gezählt). mz: Schreibung ab zwei Stück.
// Eigenschaften: atf, stamm (deutsch, wird gebeugt), auch.
// Namen: atf, de, w: Frauenname.
const SatzWoerter={
  sux:{
    name:'Sumerisch',zeit:'Verwaltungstexte der Zeit Ur III, um 2050 v. Chr.',lang:'sux',sammlung:'Ur-III-Urkunden',
    nomen:{
      schaf:{atf:'udu',sg:'Schaf',pl:'Schafe',g:'n',art:'tier',lemma:'udu'},
      mutterschaf:{atf:'u8',sg:'Mutterschaf',pl:'Mutterschafe',g:'n',art:'tier',lemma:'u₈'},
      lamm:{atf:'sila4',sg:'Lamm',pl:'Lämmer',g:'n',art:'tier',lemma:'sila₄'},
      ziege:{atf:'ud5',sg:'Ziege',pl:'Ziegen',g:'f',art:'tier',lemma:'ud₅ (weibliche Ziege)'},
      ziegenbock:{atf:'masz2-gal',sg:'Ziegenbock',pl:'Ziegenböcke',g:'m',art:'tier',lemma:'maš₂-gal',auch:['Bock','Böcke']},
      zicklein:{atf:'masz2',sg:'Zicklein',pl:'Zicklein',g:'n',art:'tier',lemma:'maš₂ (junger Bock)'},
      rind:{atf:'gu4',sg:'Rind',pl:'Rinder',g:'n',art:'tier',lemma:'gu₄ (Ochse, Rind)',auch:['Ochse','Ochsen']},
      kuh:{atf:'ab2',sg:'Kuh',pl:'Kühe',g:'f',art:'tier',lemma:'ab₂'},
      esel:{atf:'ansze',sg:'Esel',pl:'Esel',g:'m',art:'tier',lemma:'anše'},
      ente:{atf:'uz-tur',sg:'Ente',pl:'Enten',g:'f',art:'tier',lemma:'uz-tur'},
      gazelle:{atf:'masz-da3',sg:'Gazelle',pl:'Gazellen',g:'f',art:'tier',lemma:'maš-da₃'},
      arbeiter:{atf:'gurusz',sg:'Arbeiter',pl:'Arbeiter',g:'m',art:'person',lemma:'ŋuruš',auch:['Mann','Männer']},
      arbeiterin:{atf:'geme2',sg:'Arbeiterin',pl:'Arbeiterinnen',g:'f',art:'person',lemma:'geme₂',auch:['Magd','Mägde']},
      gewand:{atf:'tug2',sg:'Gewand',pl:'Gewänder',g:'n',art:'ware',lemma:'tug₂'},
      fisch:{atf:'ku6',sg:'Fisch',pl:'Fische',g:'m',art:'ware',lemma:'ku₆'},
      rohr:{atf:'sa gi',sg:'Bündel Rohr',pl:'Bündel Rohr',g:'n',art:'ware',lemma:'sa gi',auch:['Bündel Schilf']},
      bier:{atf:'sila3 kasz',sg:'Sila Bier',pl:'Sila Bier',g:'n',art:'ware',lemma:'sila₃ kaš (1 Sila ist etwa 1 Liter)',auch:['Liter Bier']},
      brot:{atf:'sila3 ninda',sg:'Sila Brot',pl:'Sila Brot',g:'n',art:'ware',lemma:'sila₃ ninda (Brot, nach dem Mehl gemessen)',auch:['Liter Brot']},
      oel:{atf:'sila3 i3-gesz',sg:'Sila Öl',pl:'Sila Öl',g:'n',art:'ware',lemma:'sila₃ i₃-ŋeš (Sesamöl)',auch:['Liter Öl','Sila Sesamöl']},
      datteln:{atf:'sila3 zu2-lum',sg:'Sila Datteln',pl:'Sila Datteln',g:'n',art:'ware',lemma:'sila₃ zu₂-lum',auch:['Liter Datteln']},
      gerste:{atf:'sze gur',sg:'Kor Gerste',pl:'Kor Gerste',g:'n',art:'ware',zahl:'asz',lemma:'še gur (1 Kor ist etwa 300 Liter)',auch:['Gur Gerste']},
      wolle:{atf:'ma-na siki',sg:'Mine Wolle',pl:'Minen Wolle',g:'f',art:'ware',lemma:'ma-na siki (1 Mine ist etwa 500 g)'},
      silber:{atf:'gin2 ku3-babbar',sg:'Sekel Silber',pl:'Sekel Silber',g:'m',art:'ware',lemma:'gin₂ ku₃-babbar (1 Sekel ist etwa 8 g)',auch:['Schekel Silber']}
    },
    eigenschaften:{
      fett:{atf:'niga',stamm:'gemästet',auch:['fett']},
      gras:{atf:'u2',stamm:'grasgefüttert'},
      gross:{atf:'mah2',stamm:'ausgewachsen',auch:['groß']},
      milch:{atf:'ga',stamm:'saugend'},
      tot:{atf:'ba-usz2',stamm:'tot'},
      verendet:{atf:'ri-ri-ga',stamm:'verendet'}
    },
    namen:{
      abbasaga:{atf:'ab-ba-sa6-ga',de:'Abbasaga'},
      ludingira:{atf:'lu2-dingir-ra',de:'Lu-dingira'},
      nalu:{atf:'na-lu5',de:'Nalu'},
      intaea:{atf:'in-ta-e3-a',de:'Intaea'},
      nasa:{atf:'na-sa6',de:'Nasa'},
      duga:{atf:'du11-ga',de:'Duga'},
      lukalla:{atf:'lu2-kal-la',de:'Lukalla'},
      akalla:{atf:'a-kal-la',de:'Akalla'},
      urmes:{atf:'ur-mes',de:'Ur-mes'},
      urnigar:{atf:'ur-nigar{gar}',de:'Ur-nigar'},
      urbaba:{atf:'ur-{d}ba-ba6',de:'Ur-Baba'},
      urszulpae:{atf:'ur-{d}szul-pa-e3',de:'Ur-Šulpae'}
    },
    goetter:{
      inana:{atf:'{d}inana',de:'Inana',w:true},
      ninlil:{atf:'{d}nin-lil2',de:'Ninlil',w:true},
      ningal:{atf:'{d}nin-gal',de:'Ningal',w:true},
      nansze:{atf:'{d}nansze',de:'Nanše',w:true},
      nanna:{atf:'{d}nanna',de:'Nanna'},
      enlil:{atf:'{d}en-lil2',de:'Enlil'},
      enki:{atf:'{d}en-ki',de:'Enki'},
      utu:{atf:'{d}utu',de:'Utu'}
    },
    herrscher:{
      urnamma:{atf:'ur-{d}namma',de:'Ur-Namma',titel:'lugal uri5{ki}-ma-ke4',titelDe:'König von Ur'},
      szulgi:{atf:'{d}szul-gi',de:'Šulgi',titel:'lugal uri5{ki}-ma-ke4',titelDe:'König von Ur'},
      amarsuen:{atf:'{d}amar-{d}suen',de:'Amar-Suen',titel:'lugal uri5{ki}-ma-ke4',titelDe:'König von Ur'},
      gudea:{atf:'gu3-de2-a',de:'Gudea',titel:'ensi2 lagasz{ki}-ke4',titelDe:'Stadtfürst von Lagaš'}
    }
  },
  akk:{
    name:'Akkadisch',zeit:'altbabylonische Briefe und Urkunden, um 1750 v. Chr.',lang:'akk-x-oldbab',sammlung:'altbabylonischen Texten',
    nomen:{
      schaf:{atf:'UDU.NITA2',sg:'Schaf',pl:'Schafe',g:'n',art:'tier',lemma:'immeru',auch:['Widder']},
      rind:{atf:'GU4',mz:'GU4.HI.A',sg:'Rind',pl:'Rinder',g:'n',art:'tier',lemma:'alpu',auch:['Ochse','Ochsen']},
      sklave:{atf:'SAG.ARAD',sg:'Sklave',pl:'Sklaven',g:'m',art:'person',lemma:'wardu'},
      sklavin:{atf:'SAG.GEME2',mz:'SAG.GEME2.MESZ',sg:'Sklavin',pl:'Sklavinnen',g:'f',art:'person',lemma:'amtu'},
      weberin:{atf:'{munus}USZ.BAR',mz:'{munus}USZ.BAR-MESZ',sg:'Weberin',pl:'Weberinnen',g:'f',art:'person',lemma:'išpartu'},
      schiff:{atf:'{gesz}MA2',mz:'MA2.HI.A',sg:'Schiff',pl:'Schiffe',g:'n',art:'ware',lemma:'eleppu',auch:['Boot','Boote']},
      gewand:{atf:'TUG2',mz:'TUG2.HI.A',sg:'Gewand',pl:'Gewänder',g:'n',art:'ware',lemma:'ṣubātu'},
      rohr:{atf:'{gi}SA-HI.A',sg:'Bündel Rohr',pl:'Bündel Rohr',g:'n',art:'ware',lemma:'kiššu',auch:['Bündel Schilf']},
      oel:{atf:'SILA3 I3.GESZ',sg:'Sila Öl',pl:'Sila Öl',g:'n',art:'ware',lemma:'qû šamnu (Sesamöl)',auch:['Liter Öl','Sila Sesamöl']},
      silber:{atf:'GIN2 KU3.BABBAR',sg:'Sekel Silber',pl:'Sekel Silber',g:'m',art:'ware',lemma:'šiqlu kaspu (1 Sekel ist etwa 8 g)',auch:['Schekel Silber']},
      mine:{atf:'MA.NA KU3.BABBAR',sg:'Mine Silber',pl:'Minen Silber',g:'f',art:'ware',lemma:'manû kaspu (1 Mine ist etwa 500 g)'}
    },
    eigenschaften:{},
    namen:{
      nuratum:{atf:'nu-ra-tum',de:'Nūratum'},
      ilimaabi:{atf:'i3-li2-ma-a-bi',de:'Ilī-ma-abī'},
      ahuwaqar:{atf:'a-hu-wa-qar',de:'Aḫu-waqar'},
      siniddinam:{atf:'{d}SUEN-i-din-nam',de:'Sîn-iddinam'},
      sineribam:{atf:'{d}SUEN-e-ri-ba-am',de:'Sîn-erībam'},
      siniqisam:{atf:'{d}SUEN-i-qi2-sza-am',de:'Sîn-iqīšam'},
      marduknasir:{atf:'{d}MARDUK-na-s,i-ir',de:'Marduk-nāṣir'},
      awililim:{atf:'a-wi-il-DINGIR',de:'Awīl-ilim'},
      iltani:{atf:'il-ta-ni',de:'Iltani',w:true},
      belessunu:{atf:'be-le-su-nu',de:'Bēlessunu',w:true}
    }
  }
};
