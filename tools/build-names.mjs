// Opening names keyed by position, from lichess-org/chess-openings (CC0). node build-names.mjs <dir with a-e.tsv>
import fs from 'fs';import {Chess} from '../vendor/chess.js';
const o={};for(const f of 'abcde')for(const l of fs.readFileSync(`${process.argv[2]}/${f}.tsv`,'utf8').trim().split('\n').slice(1)){const [eco,name,pgn]=l.split('\t');const c=new Chess();c.loadPgn(pgn);o[c.fen().split(' ').slice(0,3).join(' ')]=eco+' '+name}
fs.writeFileSync('../data/opening-names.json','{\n'+Object.entries(o).map(([k,v])=>JSON.stringify(k)+':'+JSON.stringify(v)).join(',\n')+'\n}\n');console.log(Object.keys(o).length);
