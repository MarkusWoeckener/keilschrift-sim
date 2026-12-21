// Baut den Prototyp als eine einzige HTML-Datei. Aufruf: node bauen.mjs [Zieldatei]
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const hier=path.dirname(fileURLToPath(import.meta.url)),ziel=path.resolve(process.argv[2]||path.join(hier,'dist/Tafel-aus-ATF-Prototyp.html'));
const lies=f=>fs.readFileSync(path.join(hier,f),'utf8');
let html=lies('Prototyp.html')
  .replace(/<link rel="stylesheet" href="([^"]+)">/g,(_,f)=>'<style>\n'+lies(f)+'</style>')
  .replace(/<script src="([^"]+)"><\/script>/g,(_,f)=>{const c=lies(f);if(/<\/script|<!--/i.test(c))throw Error(f+' enthält eine HTML-Skriptmarke.');return '<script>\n'+c+'\n</script>';});
fs.mkdirSync(path.dirname(ziel),{recursive:true});fs.writeFileSync(ziel,html);console.log(ziel,(html.length/1e6).toFixed(2)+' MB');
