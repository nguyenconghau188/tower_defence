@echo off
setlocal
cd /d "%~dp0" || exit /b 1
node -e "const fs=require('node:fs'); const code=fs.readFileSync('BUILD-LOCAL.cmd','utf8'); eval(code.split('// BEGIN NODE').pop())"
set "result=%errorlevel%"
if not "%result%"=="0" echo Cap nhat that bai. Xem thong bao ben tren.
if /i not "%~1"=="--no-pause" pause
exit /b %result%

// BEGIN NODE
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const folder = path.resolve('..', 'Tower-Defence-Play');
const game = path.join(folder, 'game');
const backup = path.join(folder, 'game.previous');
let pending;
const guard = require('node:net').createServer();

guard.on('error', () => {
  console.error('Hay dong PLAY.cmd (cong 4178) roi thu lai.');
  process.exitCode = 1;
});
guard.listen(4178, '127.0.0.1', () => {
  try {
    for (const file of ['PLAY.cmd', 'server.cjs', 'game/index.html']) {
      if (!fs.existsSync(path.join(folder, file))) throw Error('Thieu ' + file + ' trong ' + folder);
    }
    console.log('Dang build Tower Defence...');
    execFileSync('cmd.exe', ['/d', '/c', 'npm.cmd run build'], {stdio:'inherit'});
    if (!fs.statSync('dist/index.html').size || !fs.readdirSync('dist/assets').length)
      throw Error('Ban build thieu tai nguyen.');
    pending = fs.mkdtempSync(path.join(folder, 'game.new-'));
    fs.cpSync('dist', pending, {recursive:true, force:false, errorOnExist:true});
    // Only rotate a backup made by this updater.
    if (fs.existsSync(backup)) {
      if (!fs.existsSync(path.join(backup, '.tower-defence-backup')) || fs.lstatSync(backup).isSymbolicLink())
        throw Error('Thu muc sao luu da ton tai: ' + backup);
      fs.rmSync(backup, {recursive:true});
    }
    fs.renameSync(game, backup);
    try {
      fs.renameSync(pending, game);
      pending = undefined;
    } catch (error) {
      fs.renameSync(backup, game);
      throw error;
    }
    fs.writeFileSync(path.join(backup, '.tower-defence-backup'), '', {flag:'wx'});
    console.log('Da cap nhat. Mo ' + path.join(folder, 'PLAY.cmd') + ' de choi.');
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  } finally {
    guard.close();
    if (pending) fs.rmSync(pending, {recursive:true, force:true});
  }
});
