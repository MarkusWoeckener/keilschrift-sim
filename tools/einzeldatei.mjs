// Baut die Schreib-App als eine einzige HTML-Datei, die ohne Ordner, Server und Netz läuft.
// Aufruf: node tools/einzeldatei.mjs [Zieldatei] [--version 2.0.0] [--editor | --satzbaukasten]
// Ohne Zieldatei entsteht dist/Keilschrift.html, mit --editor dist/ATF-Editor.html,
// mit --satzbaukasten dist/Satzbaukasten.html. Die Museumsfotos bleiben bewusst draußen
// (Bedingungen von Penn Museum und CDLI); die Einzeldatei schreibt mit den Umzeichnungen.
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import zlib from 'node:zlib';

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
function script(file){
  const code=read(file);
  // Diese Folgen würden das eingebettete <script> vorzeitig beenden oder umdeuten.
  if(/<\/script|<!--|<script/i.test(code))throw Error('Einzeldatei: '+file+' enthält eine HTML-Skriptmarke.');
  return '<script>/* '+file+' */\n'+code+'\n</script>';
}

// Freie Schriften aus web/atf/schriften.js: [Kennung, Datei in web/schriften/].
export function fontFiles(){
  const block=read('atf/schriften.js').match(/const FREI=\{([\s\S]*?)\n  \};/);
  if(!block)throw Error('Einzeldatei: Schriftliste in atf/schriften.js nicht gefunden.');
  return [...block[1].matchAll(/(\w+):\{[^}]*datei:'([^']+)'/g)].map(m=>[m[1],m[2]]);
}

// Stylesheets und Skripte einbetten, Schriften als Datenblöcke anhängen, Erzeugerangabe setzen und prüfen,
// dass kein Verweis auf eine Projektdatei übrig bleibt. Gilt für die Schreib-App und den ATF-Editor.
const inline=html=>html
  .replace(/<link rel="stylesheet" href="([^"]+)">/g,(_,file)=>'<style>/* '+file+' */\n'+read(file)+'\n</style>')
  .replace(/<script src="([^"]+)"><\/script>/g,(_,file)=>script(file));
function embed(html,{version,what}){
  // Keilschrift-Schriften der ATF-Vorlage (OFL): unverändert, nur gzip-komprimiert und als Base64 eingebettet.
  // web/atf/schriften.js entpackt sie erst, wenn eine ATF-Vorlage sie braucht. Kein Skript, das der Browser ausführt.
  const fonts=fontFiles().map(([id,file])=>'<script type="application/octet-stream" id="schriftdaten-'+id+'">'+
    zlib.gzipSync(fs.readFileSync(path.join(web,'schriften',file)),{level:9}).toString('base64')+'</script>');
  // Vor allen Skripten, damit eine schon beim Laden gewählte ATF-Vorlage die Daten findet.
  html=replaceOnce(html,'<body>','<body>\n'+fonts.join('\n'),'Seitenanfang');
  const stamp='<meta name="generator" content="'+what+(version?' '+version:'')+' · Einzeldatei">';
  html=replaceOnce(html,'<meta charset="utf-8">','<meta charset="utf-8">'+stamp,'Zeichensatz');
  // Jede Datei aus dem Projekt muss eingebettet sein: kein relativer Verweis darf übrig bleiben.
  const left=[...html.matchAll(/\b(?:src|href)\s*[=:]\s*["']([^"']*)["']/g)].map(m=>m[1])
    .filter(v=>v&&!/^(?:https?:|data:|blob:|#|mailto:)/.test(v)&&!v.startsWith('url(#'));
  const paths=[...html.matchAll(/["']([\w./-]+\.(?:png|jpe?g|svg|js|css|html|json)(?:#\w*)?)["']/g)].map(m=>m[1]);
  if(left.length||paths.length)throw Error('Einzeldatei: Verweise auf Dateien übrig: '+[...left,...paths].join(', '));
  return html;
}

// ATF-Editor als eigene Datei. Ohne Nachbardatei übergibt „In der Schreib-App üben“ den Text nur über den
// Browserspeicher, den alle lokal geöffneten Dateien im selben Browser teilen.
export function buildEditorFile({version}={}){
  const html=replaceOnce(inline(read('atf-editor.html')),"const appSeite='index.html#atf';","const appSeite='';",'Pfad zur Schreib-App');
  return embed(html,{version,what:'ATF-Editor'});
}

// Satzbaukasten Deutsch → ATF als eigene Datei, Übergabe an die Schreib-App wie beim ATF-Editor.
export function buildPhraseFile({version}={}){
  const html=replaceOnce(inline(read('satzbaukasten.html')),"const appSeite='index.html#atf';","const appSeite='';",'Pfad zur Schreib-App');
  return embed(html,{version,what:'Satzbaukasten'});
}

export function buildSingleFile({version}={}){
  let html=inline(read('index.html'));
  const drawing='data:image/svg+xml;base64,'+Buffer.from(read('umzeichnung.svg')).toString('base64');
  html=html.replaceAll("'umzeichnung.svg'","'"+drawing+"'");
  // Fotos: Statt eines Dateipfads ein leeres Datenbild. Es lädt nie, also schaltet die App ohne
  // Dateizugriff auf die Umzeichnung um und zeigt den Hinweis.
  html=replaceOnce(html,"'../gruppe/Original.png'","'data:,'",'Foto N5147');
  html=html.replaceAll("'haustiere/zeilen.png'","'data:,'");
  html=html.replace(/(<p id="photoHint" hidden>)[\s\S]*?(<\/p>)/,(_,open,close)=>open+photoHint+close);
  // Die Seite „Befund und Quellen“ liegt nicht in der Einzeldatei. Die CDLI-Quelle bleibt verlinkt.
  html=replaceOnce(html,' · <a href="haustiere/Auswertung.html">Befund und Quellen</a>','','Link Befund und Quellen');
  return embed(html,{version,what:'Keilschrift-Simulation'});
}

if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  const args=process.argv.slice(2),v=args.indexOf('--version');
  const version=v>=0?args.splice(v,2)[1]:undefined;
  // --editor baut den ATF-Editor, --satzbaukasten den Satzbaukasten statt der Schreib-App.
  const option=name=>{const i=args.indexOf(name);if(i>=0)args.splice(i,1);return i>=0;};
  const [name,build]=option('--editor')?['ATF-Editor',buildEditorFile]:option('--satzbaukasten')?['Satzbaukasten',buildPhraseFile]:['Keilschrift',buildSingleFile];
  const target=path.resolve(args[0]||path.join(repo,'dist',name+'.html'));
  fs.mkdirSync(path.dirname(target),{recursive:true});
  fs.writeFileSync(target,build({version}));
  console.log('Einzeldatei geschrieben: '+target+' ('+(fs.statSync(target).size/1e6).toFixed(2)+' MB)');
}
