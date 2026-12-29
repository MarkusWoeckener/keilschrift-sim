// Baut die ganze App als eine einzige HTML-Datei, die ohne Ordner, Server und Netz läuft: Startseite, Schreib-App,
// Satzbaukasten und ATF-Editor. Aufruf: node tools/einzeldatei.mjs [Zieldatei] [--version 2.0.0]
// Ohne Zieldatei entsteht dist/Keilschrift.html. Die Museumsfotos bleiben bewusst draußen
// (Bedingungen von Penn Museum und CDLI); die Einzeldatei schreibt mit den Umzeichnungen.
//
// Jede Seite aus web/ bleibt eine eigene Seite: ?teil=… in der Adresse wählt sie, ein kleines Ladeskript setzt nur
// ihren Inhalt ein und startet nur ihre Skripte. Gemeinsame Skripte, Zeichenliste und Schriften stehen einmal in der Datei.
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import zlib from 'node:zlib';
import {einbettung} from './einbettung.mjs';

const repo=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const web=path.join(repo,'web');

// Fotohinweis der Einzeldatei: hier gibt es keinen Projektordner zum Einrichten.
export const photoHint='Diese Einzeldatei enthält keine Museumsfotos. Geschrieben wird mit der Umzeichnung. '+
  'Die Originalaufnahmen zeigt CDLI online.';

const read=file=>fs.readFileSync(path.join(web,file),'utf8');
function replaceOnce(text,search,replacement,what){
  const at=text.indexOf(search);
  if(at<0||text.indexOf(search,at+1)>=0)throw Error('Einzeldatei: '+what+' nicht genau einmal gefunden.');
  return text.slice(0,at)+replacement+text.slice(at+search.length);
}
// Inhalt einer Projektdatei als Text, den der Browser weder ausführt noch anwendet.
function daten(file,code){
  // Diese Folgen würden das umgebende <script> vorzeitig beenden oder umdeuten.
  if(/<\/script|<!--|<script/i.test(code))throw Error('Einzeldatei: '+file+' enthält eine HTML-Skriptmarke.');
  return '<script type="text/plain" data-datei="'+file+'">'+code+'</script>';
}

// Freie Schriften aus web/atf/schriften.js: [Kennung, Datei in web/schriften/].
export function fontFiles(){
  const block=read('atf/schriften.js').match(/const FREI=\{([\s\S]*?)\n  \};/);
  if(!block)throw Error('Einzeldatei: Schriftliste in atf/schriften.js nicht gefunden.');
  return [...block[1].matchAll(/(\w+):\{[^}]*datei:'([^']+)'/g)].map(m=>[m[1],m[2]]);
}

// Seiten der Einzeldatei: [Kennung in ?teil=, Datei in web/].
const SEITEN=[['start','start.html'],['schreiben','index.html'],['satzbaukasten','satzbaukasten.html'],['editor','atf-editor.html']];
// Verweise zwischen den Seiten: 'index.html?uebung=weiter' wird zu '?teil=schreiben&uebung=weiter'.
const verweise=text=>SEITEN.reduce((t,[teil,file])=>t.replace(new RegExp('(["\'])'+file.replace('.','\\.')+'(\\?)?(?=[^"\'\\s]*["\'])','g'),
  (_,q,frage)=>q+'?teil='+teil+(frage?'&':'')),text);

// Eine Seite zerlegen: Titel, Stylesheets, Skripte in ihrer Reihenfolge und der übrige Inhalt.
function seite([teil,file]){
  let html=read(file);
  if(file==='index.html')html=html.replace(/(<p id="photoHint" hidden>)[\s\S]*?(<\/p>)/,(_,open,close)=>open+photoHint+close);
  const [,titel]=html.match(/<title>([^<]*)<\/title>/),[,kopf]=html.match(/<head>([\s\S]*?)<\/head>/),[,inhalt]=html.match(/<body>([\s\S]*)<\/body>/);
  const src=text=>[...text.matchAll(/<script src="([^"]+)"><\/script>/g)].map(m=>m[1]);
  const rest=inhalt.replace(/<script src="[^"]+"><\/script>/g,'').trim();
  if(/<script|<template/i.test(rest))throw Error('Einzeldatei: '+file+' enthält ein eingebettetes Skript.');
  return {teil,titel,rest,css:[...kopf.matchAll(/<link rel="stylesheet" href="([^"]+)">/g)].map(m=>m[1]),kopfJs:src(kopf),js:src(inhalt)};
}
// Skripte der Schreib-App zeigen auf Bilddateien: Umzeichnung einbetten, Fotos weglassen.
function skript(file){
  let code=read(file);
  if(file==='schreiben.js'){
    code=code.replaceAll("'umzeichnung.svg'","'data:image/svg+xml;base64,"+Buffer.from(read('umzeichnung.svg')).toString('base64')+"'");
    // Fotos: Statt eines Dateipfads ein leeres Datenbild. Es lädt nie, also schaltet die App ohne
    // Dateizugriff auf die Umzeichnung um und zeigt den Hinweis.
    code=replaceOnce(code,"'../gruppe/Original.png'","'data:,'",'Foto N5147');
  }
  if(file==='haustiere/vorlage.js'){
    code=code.replaceAll("'haustiere/zeilen.png'","'data:,'");
    // Die Seite „Befund und Quellen“ liegt nicht in der Einzeldatei. Die CDLI-Quelle bleibt verlinkt.
    code=replaceOnce(code,' · <a href="haustiere/Auswertung.html">Befund und Quellen</a>','','Link Befund und Quellen');
  }
  return code;
}

// Läuft in der fertigen Datei am Seitenende. Ohne ?teil= öffnet eine Adresse mit Übung (?uebung=, #atf …) die
// Schreib-App wie in früheren Fassungen, sonst die Startseite.
function laden(seiten){
  const adresse=window.seitenAdresse||location,suche=new URLSearchParams(adresse.search),wunsch=suche.get('teil');
  const s=seiten[wunsch]||(!wunsch&&(suche.has('uebung')||/^#(einstieg|haustiere|n5147|atf)$/.test(adresse.hash))?seiten.schreiben:seiten.start);
  const text=datei=>document.querySelector('script[data-datei="'+datei+'"]').textContent;
  const neu=(tag,datei,ziel)=>{const e=document.createElement(tag);e.textContent=text(datei)+(tag==='script'?'\n//# sourceURL='+datei:'');ziel.append(e);};
  window.teilLaden?.vorher();
  document.title=s.titel;
  for(const datei of s.css)neu('style',datei,document.head);
  document.body.append(document.getElementById('seite-'+s.teil).content);
  for(const datei of s.js)neu('script',datei,document.body);
  window.teilLaden?.nachher();
}

export function buildSingleFile({version}={}){
  const seiten=SEITEN.map(seite),alle=key=>[...new Set(seiten.flatMap(s=>s[key]))];
  // Was jede Seite im Kopf braucht (Grundstil, Hell/Dunkel), steht fest im Kopf, damit nichts aufblitzt.
  const [grund]=seiten[0].css,kopfJs=alle('kopfJs');
  if(!seiten.every(s=>s.css[0]===grund&&s.kopfJs.join()===kopfJs.join()))throw Error('Einzeldatei: Die Seiten haben verschiedene Köpfe.');
  // Keilschrift-Schriften (OFL): unverändert, nur gzip-komprimiert und als Base64 eingebettet.
  // web/atf/schriften.js entpackt sie erst, wenn eine Seite sie braucht. Kein Skript, das der Browser ausführt.
  const fonts=fontFiles().map(([id,file])=>'<script type="application/octet-stream" id="schriftdaten-'+id+'">'+
    zlib.gzipSync(fs.readFileSync(path.join(web,'schriften',file)),{level:9}).toString('base64')+'</script>');
  const plan=Object.fromEntries(seiten.map(({teil,titel,css,js})=>[teil,{teil,titel,css:css.slice(1),js}]));
  const kopf=kopfJs.map(file=>{daten(file,read(file));return '<script>/* '+file+' */\n'+read(file)+'\n</script>';});
  // data-fest: gehört zur Datei. Daraus baut tools/einbettung.mjs in einer Vorschau die Kopie für den inneren Rahmen.
  const fest=element=>element.replace(/^<(\w+)/,'<$1 data-fest');
  const html=['<!doctype html>','<html lang="de"><head><meta charset="utf-8"><meta name="generator" content="Keilschrift-Simulation'+(version?' '+version:'')+' · Einzeldatei">',
    '<meta name="viewport" content="width=device-width, initial-scale=1"><title>Keilschrift</title>',
    ...['<style>/* '+grund+' */\n'+read(grund)+'\n</style>','<script>('+einbettung+')();</script>',...kopf].map(fest),'</head>','<body>',
    ...[...seiten.map(s=>'<template id="seite-'+s.teil+'">'+verweise(s.rest)+'</template>'),
      ...fonts,...alle('css').slice(1).map(file=>daten(file,read(file))),...alle('js').map(file=>daten(file,verweise(skript(file)))),
      '<script>('+laden+')('+JSON.stringify(plan)+');</script>'].map(fest),'</body></html>',''].join('\n');
  // Jede Datei aus dem Projekt muss eingebettet sein: kein relativer Verweis darf übrig bleiben.
  const pruefen=html.replace(/ data-datei="[^"]*"/g,'').replace(JSON.stringify(plan),'');
  const left=[...pruefen.matchAll(/\b(?:src|href)\s*[=:]\s*["']([^"']*)["']/g)].map(m=>m[1])
    .filter(v=>v&&!/^(?:https?:|data:|blob:|#|mailto:|\?teil=)/.test(v)&&!v.startsWith('url(#'));
  const paths=[...pruefen.matchAll(/["']([\w./-]+\.(?:png|jpe?g|svg|js|css|html|json)(?:[?#][^"']*)?)["']/g)].map(m=>m[1]);
  if(left.length||paths.length)throw Error('Einzeldatei: Verweise auf Dateien übrig: '+[...left,...paths].join(', '));
  return html;
}

if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  const args=process.argv.slice(2),v=args.indexOf('--version');
  const version=v>=0?args.splice(v,2)[1]:undefined;
  const target=path.resolve(args[0]||path.join(repo,'dist','Keilschrift.html'));
  fs.mkdirSync(path.dirname(target),{recursive:true});
  fs.writeFileSync(target,buildSingleFile({version}));
  console.log('Einzeldatei geschrieben: '+target+' ('+(fs.statSync(target).size/1e6).toFixed(2)+' MB)');
}
