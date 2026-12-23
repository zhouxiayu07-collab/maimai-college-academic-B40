import fs from 'fs';
import path from 'path';
import { execSync } from 'child_process';

const root = process.cwd();
const apiDir = path.join(root, 'src', 'pages', 'api');
const stashDir = path.join(root, '.api_stash_tmp');
const outDir = path.join(root, 'out');

let moved = false;
try {
    if (fs.existsSync(stashDir)) {
        fs.rmSync(stashDir, { recursive: true, force: true });
    }
    if (fs.existsSync(outDir)) {
        fs.rmSync(outDir, { recursive: true, force: true });
    }
    if (fs.existsSync(apiDir)) {
        fs.renameSync(apiDir, stashDir);
        moved = true;
    }

    execSync('npx next build', {
        cwd: root,
        stdio: 'inherit',
        env: { ...process.env, CAPACITOR_BUILD: '1' },
    });
} finally {
    if (moved && fs.existsSync(stashDir)) {
        fs.renameSync(stashDir, apiDir);
    }
}
