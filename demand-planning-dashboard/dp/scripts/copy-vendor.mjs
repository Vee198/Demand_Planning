// Copies browser bundles of chart.js and SheetJS into public/vendor (runs automatically after npm install)
import fs from 'node:fs';
fs.mkdirSync('public/vendor', { recursive: true });
for (const [src, dst] of [['node_modules/chart.js/dist/chart.umd.min.js', 'public/vendor/chart.umd.min.js'], ['node_modules/xlsx/dist/xlsx.full.min.js', 'public/vendor/xlsx.full.min.js']]) {
  try { fs.copyFileSync(src, dst); } catch (e) { console.warn('copy-vendor:', e.message); }
}
