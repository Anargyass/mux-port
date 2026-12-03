// Hasil build Vite selalu bernama index.html; pemain menerima MUX-PORT.html dan peluncurnya.
import { copyFileSync, renameSync, statSync } from 'node:fs';
renameSync('dist/index.html', 'dist/MUX-PORT.html');
copyFileSync('scripts/MAINKAN.cmd', 'dist/MAINKAN.cmd');
console.log(`dist/MUX-PORT.html: ${(statSync('dist/MUX-PORT.html').size / 1024).toFixed(0)} KB`);
