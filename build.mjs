// Rebuilds the extension folder: copies src/, then generates data/fixes.json and vendor/proxy-main.js.
import fs from 'node:fs';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
process.chdir(path.dirname(fileURLToPath(import.meta.url)));
fs.rmSync('dist', {recursive: true, force: true});
fs.cpSync('src', 'dist', {recursive: true});
fs.mkdirSync('dist/data', {recursive: true});
execFileSync(process.execPath, ['convert.mjs', 'original/dynamic-theme-fixes.config', 'src/vendor/darkreader.js', 'dist'], {stdio: 'inherit'});
for (const f of ['dist/data/fixes.json', 'dist/vendor/proxy-main.js', 'dist/vendor/darkreader.js'])
  console.log(createHash('sha256').update(fs.readFileSync(f)).digest('hex'), f);
