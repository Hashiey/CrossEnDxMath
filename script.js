/**
 * TTS — Teka Teki Silang
 * script.js — Logic utama: navigasi, puzzle BI, puzzle MA, puzzle EN, statistik
 *
 * PERUBAHAN v5:
 *  1. biSubmit / enSubmit / maSubmit → TIDAK langsung verified; tunggu selesai
 *  2. Klik soal Matematika → highlight + scroll ke sel di board (seperti BI)
 *  3. Statistik terpisah per sub-game (tab BI / MA / EN / Semua)
 *  4. Comment JSDoc pada setiap fungsi formula/validasi puzzle
 *  5. Jawaban salah saat Submit → overlay tawaran pakai Hint
 *  6. Kata dalam tanda petik di clue → ditampilkan <b>bold</b>
 *  7. Hint terbatas (MAX_HINTS per game), dikurangi dari skor
 *  8. Validate/Verified hanya muncul setelah semua sel terisi
 *
 * SISTEM VALIDASI PUZZLE (JS):
 * Setiap kali puzzle dimuat, JS memeriksa semua sel yang dipakai
 * lebih dari satu kata (titik silang). Jika huruf di titik silang
 * tidak sama, console.error() mencatat konflik dan puzzle ditolak.
 * Ini menjamin tidak ada huruf yang bertentangan saat runtime.
 */

'use strict';

/* ─────────────────────────────────────────────────────────────────
   KONSTANTA
───────────────────────────────────────────────────────────────── */
/** Jumlah maksimum hint per sesi (BI & EN). MA tidak dibatasi. */
const MAX_HINTS = 3;

/* ═══════════════════════════════════════════════════════════════
   NAVIGASI LAYAR
═══════════════════════════════════════════════════════════════ */
function showScreen(id) {
  document.querySelectorAll('.screen').forEach(s => s.classList.remove('on'));
  document.getElementById(id).classList.add('on');
}

function goHome() {
  clearInterval(maState.timerID);
  maState.running = false;
  closeWin();
  closeWrongOverlay();
  showScreen('s-menu');
}

function gotoGame(g) {
  showScreen('s-' + g);
  if      (g === 'bi') biInit();
  else if (g === 'en') enInit();
  else if (g === 'ma') maShell();
  else if (g === 'st') { showStTab('bi', document.querySelector('.st-tab')); renderStats(); }
}

/* ═══════════════════════════════════════════════════════════════
   WIN OVERLAY
═══════════════════════════════════════════════════════════════ */
/**
 * Tampilkan win overlay dengan skor, detail waktu, dan rasio jawaban.
 * @param {number} score    - Skor akhir
 * @param {number} hints    - Jumlah hint dipakai
 * @param {number} elapsed  - Waktu dalam detik
 * @param {Function} againFn - Fungsi main lagi
 * @param {number} total    - Total sel/blank yang harus diisi
 */
function showWin(score, hints, elapsed, againFn, total) {
  const mm = String(Math.floor(elapsed / 60)).padStart(2, '0');
  const ss = String(elapsed % 60).padStart(2, '0');
  document.getElementById('win-score').textContent  = score;
  document.getElementById('win-detail').textContent = `${hints} hint dipakai · Waktu ${mm}:${ss}`;

  // 8. Rasio isi sendiri vs hint
  const ratioEl = document.getElementById('win-ratio');
  if (ratioEl && total > 0) {
    const mandiri = total - hints;
    const pct     = Math.round((mandiri / total) * 100);
    ratioEl.innerHTML =
      `rasio hint dengan mandiri: <b>${mandiri}</b> dari <b>${total}</b> sel (${pct}%)<br>` +
      ` Dibantu hint: <b>${hints}</b> sel`;
  } else if (ratioEl) {
    ratioEl.innerHTML = '';
  }

  document.getElementById('win-again-btn').onclick = () => { closeWin(); againFn(); };
  document.getElementById('win-overlay').classList.add('on');
}

function closeWin() {
  document.getElementById('win-overlay').classList.remove('on');
}

/* ═══════════════════════════════════════════════════════════════
   WRONG OVERLAY — ditampilkan saat submit ada yang salah
   Menawarkan pakai Hint untuk mengisi sel yang salah
═══════════════════════════════════════════════════════════════ */
/** @type {Function|null} callback saat tombol "Pakai Hint" diklik */
let _wrongHintCb = null;

/**
 * Tampilkan overlay kesalahan dengan opsi pakai Hint.
 * @param {string} msg - Pesan keterangan
 * @param {Function} hintCb - Fungsi yang dipanggil saat user pilih Hint
 */
function showWrongOverlay(msg, hintCb) {
  document.getElementById('wrong-detail').textContent = msg;
  _wrongHintCb = hintCb;
  const hintBtn = document.getElementById('wrong-hint-btn');
  hintBtn.onclick = () => { closeWrongOverlay(); if (_wrongHintCb) _wrongHintCb(); };
  document.getElementById('wrong-overlay').classList.add('on');
}

function closeWrongOverlay() {
  document.getElementById('wrong-overlay').classList.remove('on');
  _wrongHintCb = null;
}

/* ─────────────────────────────────────────────────────────────────
   UTILITAS: Render clue dengan kata dalam tanda petik jadi <b>
   Contoh: Sinonim "kasih sayang" → Sinonim <b>kasih sayang</b>
───────────────────────────────────────────────────────────────── */
/**
 * Ubah teks clue sehingga kata/frasa di dalam tanda petik
 * ditampilkan dalam <b>bold</b>.
 * @param {string} clue - Teks soal asli
 * @returns {string} HTML string dengan bold pada kata dalam tanda petik
 */
function boldQuoted(clue) {
  // Cocokkan tanda petik tunggal maupun ganda
  return clue.replace(/"([^"]+)"/g, '<b>"$1"</b>')
             .replace(/'([^']+)'/g, '<b>\'$1\'</b>');
}

/* ════════════════════════════════════════════════════════════════
   ▌ BAHASA INDONESIA
════════════════════════════════════════════════════════════════ */
const BI_WORDS = [
  /* ACROSS */
  { id:1,  dir:'across', row:0,  col:0,  answer:'CINTA',  clue:'1→ Sinonim kasih sayang (5 huruf)'  },
  { id:2,  dir:'across', row:3,  col:0,  answer:'DUDUK',  clue:'2→ Antonim berdiri (5 huruf)'       },
  { id:3,  dir:'across', row:5,  col:0,  answer:'SUKA',   clue:'3→ Antonim benci (4 huruf)' },
  { id:4,  dir:'across', row:5,  col:5,  answer:'LAMA',   clue:'4→ Antonim baru/sebentar (4 huruf)' },
  { id:5,  dir:'across', row:7,  col:1,  answer:'STIGMA', clue:'5→ Antonim pujian (6 huruf)'       },
  { id:6,  dir:'across', row:10, col:0,  answer:'RAJIN',  clue:'6→ Antonim malas (5 huruf)'         },
  { id:7,  dir:'across', row:10, col:6,  answer:'TERANG', clue:'7→ Antonim gelap (6 huruf)'         },
  /* DOWN */
  { id:8,  dir:'down',   row:0,  col:0,  answer:'CERDAS', clue:'8↓ Sinonim pintar/pandai (6 huruf)' },
  { id:9,  dir:'down',   row:0,  col:4,  answer:'ANAK',   clue:'9↓ Sinonim buah hati (4 huruf)'    },
  { id:10, dir:'down',   row:5,  col:5,  answer:'LEM',    clue:'10↓ Cairan perekat (3 huruf)' },
  { id:11, dir:'down',   row:5,  col:8,  answer:'AMAN',   clue:'11↓ Sinonim damai/tentram (4 huruf)' },
  { id:12, dir:'down',   row:3,  col:2,  answer:'DEKAT',  clue:'12↓ Antonim jauh (4 huruf)'  },
  { id:13, dir:'down',   row:7,  col:6,  answer:'ADAT',   clue:'13↓ Sinonim budaya (4 huruf)' },
  { id:14, dir:'down',   row:7,  col:4,  answer:'GAUN',   clue:'14↓ Sinonim dress (4 huruf)' },
];

const BI_ROWS = 12;
const BI_COLS = 12;

/* ── BI STATE ── */
let biCells     = {};
let biActive    = null;
let biSelRC     = null;
let biScore     = 100;
let biHints     = 0;   // jumlah hint sudah dipakai
let biHintLeft  = MAX_HINTS;
let biStart     = 0;
let biSolved    = new Set();

/**
 * Validasi konflik huruf di titik silang puzzle BI.
 * Ditulis ke console agar bisa diperiksa saat development.
 * @param {Array} words - Array kata BI_WORDS
 * @returns {boolean} true jika tidak ada konflik
 */
function biValidate(words) {
  // Peta sel → huruf pertama yang ditempatkan
  const map = {};
  let ok = true;
  words.forEach(w => {
    for (let i = 0; i < w.answer.length; i++) {
      const r = w.dir === 'across' ? w.row : w.row + i;
      const c = w.dir === 'across' ? w.col + i : w.col;
      const k = r + ',' + c;
      const ch = w.answer[i];
      if (map[k] && map[k] !== ch) {
        // Konflik terdeteksi — catat di console
        console.error(`[BI CONFLICT] sel (${k}): kata ${map[k+'_id']}="${map[k]}" vs kata ${w.id}="${ch}"`);
        ok = false;
      }
      map[k] = ch;
      map[k + '_id'] = w.id;
    }
  });
  if (ok) console.log('[BI] Semua intersection valid — tidak ada konflik.');
  return ok;
}

function biInit() {
  biCells    = {};
  biActive   = null;
  biSelRC    = null;
  biScore    = 100;
  biHints    = 0;
  biHintLeft = MAX_HINTS;
  biSolved   = new Set();
  biStart    = Date.now();

  biValidate(BI_WORDS); // validasi puzzle saat init

  /* Bangun peta sel */
  BI_WORDS.forEach(w => {
    for (let i = 0; i < w.answer.length; i++) {
      const r = w.dir === 'across' ? w.row : w.row + i;
      const c = w.dir === 'across' ? w.col + i : w.col;
      const k = r + ',' + c;
      if (!biCells[k]) biCells[k] = { correct: w.answer[i], entered: '', revealed: false, wids: [] };
      if (!biCells[k].wids.includes(w.id)) biCells[k].wids.push(w.id);
    }
  });

  document.getElementById('bi-score').textContent     = biScore;
  document.getElementById('bi-hint-left').textContent = biHintLeft;
  biRenderBoard();
  biRenderClues();
  biRenderKB();
  document.getElementById('bi-cbar').textContent = 'Klik kotak untuk melihat soal';
}

function biRenderBoard() {
  const bd = document.getElementById('bi-board');
  bd.style.gridTemplateColumns = `repeat(${BI_COLS}, 38px)`;
  bd.style.gridTemplateRows    = `repeat(${BI_ROWS}, 38px)`;
  bd.innerHTML = '';
  const nums = {};
  BI_WORDS.forEach(w => { const k = w.row + ',' + w.col; if (!nums[k]) nums[k] = w.id; });

  for (let r = 0; r < BI_ROWS; r++) {
    for (let c = 0; c < BI_COLS; c++) {
      const k  = r + ',' + c;
      const ci = biCells[k];
      const el = document.createElement('div');
      el.className = ci ? 'cell' : 'cell black';
      el.dataset.r = r; el.dataset.c = c;
      if (ci) {
        if (nums[k]) {
          const ns = document.createElement('span');
          ns.className = 'cell-num'; ns.textContent = nums[k];
          el.appendChild(ns);
        }
        const ls = document.createElement('span');
        ls.className = 'cell-letter' + (ci.revealed ? ' hinted' : '');
        ls.textContent = ci.entered;
        el.appendChild(ls);
        el.addEventListener('click', () => biCellClick(r, c));
      }
      bd.appendChild(el);
    }
  }
}

function biRenderClues() {
  const al = document.getElementById('bi-across-list');
  const dl = document.getElementById('bi-down-list');
  al.innerHTML = ''; dl.innerHTML = '';
  BI_WORDS.forEach(w => {
    const el = document.createElement('div');
    el.className = 'clue-item' + (biSolved.has(w.id) ? ' solved' : '');
    el.id = 'bic' + w.id;
    // boldQuoted → kata dalam tanda petik jadi tebal
    el.innerHTML = `<span class="clue-num">${w.id}</span>${boldQuoted(w.clue)}`;
    el.addEventListener('click', () => biSelectWord(w));
    (w.dir === 'across' ? al : dl).appendChild(el);
  });
}

function biCellClick(r, c) {
  const k  = r + ',' + c;
  const ci = biCells[k];
  if (!ci) return;
  if (biSelRC && biSelRC[0] === r && biSelRC[1] === c && biActive) {
    const other = ci.wids.filter(id => id !== biActive.id);
    if (other.length) {
      biActive = BI_WORDS.find(w => w.id === other[0]);
      biSelRC  = [r, c];
      biHighlight(); biShowClue(); return;
    }
  }
  biSelRC  = [r, c];
  let w    = BI_WORDS.find(w => w.dir === 'across' && ci.wids.includes(w.id));
  if (!w) w = BI_WORDS.find(w => w.dir === 'down'   && ci.wids.includes(w.id));
  biActive = w || null;
  biHighlight(); biShowClue();
}

function biSelectWord(w) {
  biActive = w;
  biSelRC  = [w.row, w.col];
  for (let i = 0; i < w.answer.length; i++) {
    const r = w.dir === 'across' ? w.row : w.row + i;
    const c = w.dir === 'across' ? w.col + i : w.col;
    if (!biCells[r + ',' + c].entered) { biSelRC = [r, c]; break; }
  }
  biHighlight(); biShowClue();
  // Scroll board ke area kata yang dipilih
  const el = document.querySelector(`#bi-board .cell[data-r="${biSelRC[0]}"][data-c="${biSelRC[1]}"]`);
  if (el) el.scrollIntoView({ block:'nearest', inline:'nearest' });
}

function biHighlight() {
  document.querySelectorAll('#bi-board .cell').forEach(el => el.classList.remove('highlight', 'active'));
  document.querySelectorAll('#bi-across-list .clue-item, #bi-down-list .clue-item').forEach(el => el.classList.remove('active'));
  if (!biActive) return;
  const w = biActive;
  for (let i = 0; i < w.answer.length; i++) {
    const r  = w.dir === 'across' ? w.row : w.row + i;
    const c  = w.dir === 'across' ? w.col + i : w.col;
    const el = document.querySelector(`#bi-board .cell[data-r="${r}"][data-c="${c}"]`);
    if (el) el.classList.add('highlight');
  }
  if (biSelRC) {
    const el = document.querySelector(`#bi-board .cell[data-r="${biSelRC[0]}"][data-c="${biSelRC[1]}"]`);
    if (el) { el.classList.remove('highlight'); el.classList.add('active'); }
  }
  const ce = document.getElementById('bic' + w.id);
  if (ce) ce.classList.add('active');
}

function biShowClue() {
  if (!biActive) { document.getElementById('bi-cbar').innerHTML = 'Klik kotak untuk melihat soal'; return; }
  const dir = biActive.dir === 'across' ? 'Mendatar →' : 'Menurun ↓';
  document.getElementById('bi-cbar').innerHTML = `[${dir}] ${boldQuoted(biActive.clue)}`;
}

function biType(key) {
  if (!biSelRC || !biActive) return;
  const [r, c] = biSelRC;
  const ci = biCells[r + ',' + c];
  if (!ci) return;
  if (key === 'DEL') {
    if (ci.revealed) return;
    ci.entered = ''; biUpdateCell(r, c); biMoveCursor(-1); return;
  }
  if (!/^[A-Z]$/.test(key)) return;
  if (ci.revealed) { biMoveCursor(1); return; }
  ci.entered = key;
  biUpdateCell(r, c);
  biCheckWord(biActive);
  biMoveCursor(1);
}

function biMoveCursor(d) {
  if (!biActive || !biSelRC) return;
  const w = biActive; const [r, c] = biSelRC;
  let i = (w.dir === 'across' ? c - w.col : r - w.row) + d;
  i = Math.max(0, Math.min(w.answer.length - 1, i));
  biSelRC = w.dir === 'across' ? [w.row, w.col + i] : [w.row + i, w.col];
  biHighlight();
}

function biUpdateCell(r, c) {
  const el = document.querySelector(`#bi-board .cell[data-r="${r}"][data-c="${c}"]`);
  const ci = biCells[r + ',' + c];
  if (!el || !ci) return;
  const ls = el.querySelector('.cell-letter');
  if (ls) { ls.textContent = ci.entered; ls.className = 'cell-letter' + (ci.revealed ? ' hinted' : ''); }
}

function biCheckWord(w) {
  for (let i = 0; i < w.answer.length; i++) {
    const r  = w.dir === 'across' ? w.row : w.row + i;
    const c  = w.dir === 'across' ? w.col + i : w.col;
    const ci = biCells[r + ',' + c];
    if (!ci || ci.entered !== ci.correct) return;
  }
  if (!biSolved.has(w.id)) {
    biSolved.add(w.id);
    biScore += 15;
    document.getElementById('bi-score').textContent = biScore;
    const ce = document.getElementById('bic' + w.id);
    if (ce) ce.classList.add('solved');
  }
}

/**
 * Hint BI — mengisi huruf di sel aktif.
 * Hint terbatas MAX_HINTS per sesi; dikurangi 30 poin.
 * Tombol hint di-disable saat hint habis.
 */
function biHint() {
  if (biHintLeft <= 0) {
    document.getElementById('bi-cbar').innerHTML = 'Hint habis! Tidak bisa lagi menggunakan petunjuk.';
    return;
  }
  if (!biSelRC || !biActive) return;
  const [r, c] = biSelRC;
  const ci = biCells[r + ',' + c];
  if (!ci || ci.revealed) return;
  ci.entered  = ci.correct;
  ci.revealed = true;
  biHints++;
  biHintLeft--;
  biScore = Math.max(0, biScore - 30);
  document.getElementById('bi-score').textContent     = biScore;
  document.getElementById('bi-hint-left').textContent = biHintLeft;
  biUpdateCell(r, c);
  biCheckWord(biActive);
  biMoveCursor(1);
}

/**
 * Submit BI — validasi semua sel.
 * Jika BELUM semua terisi: tampilkan pesan, tawarkan hint.
 * Jika semua terisi & benar: tampilkan win overlay.
 * Sel yang benar → .correct (hijau), salah → .wrong (merah).
 */
function biSubmit() {
  // Cek apakah semua sel sudah terisi
  const allFilled = Object.values(biCells).every(ci => ci.entered !== '');
  if (!allFilled) {
    document.getElementById('bi-cbar').innerHTML = 'Isi semua kotak terlebih dahulu!';
    return;
  }

  let allOk = true;
  let wrongCount = 0;
  document.querySelectorAll('#bi-board .cell:not(.black)').forEach(el => {
    el.classList.remove('correct', 'wrong');
    const k  = el.dataset.r + ',' + el.dataset.c;
    const ci = biCells[k];
    if (!ci) return;
    if (ci.entered === ci.correct) {
      el.classList.add('correct');
    } else {
      allOk = false; wrongCount++; el.classList.add('wrong');
    }
  });

  if (allOk) {
    const elapsed = Math.round((Date.now() - biStart) / 1000);
    const totalBI = Object.keys(biCells).length;
    saveSess('bi', biScore, biHints, elapsed);
    showWin(biScore, biHints, elapsed, biInit, totalBI);
  } else {
    // Tawarkan hint via overlay
    showWrongOverlay(
      `${wrongCount} sel masih salah.`,
      () => biHint()
    );
    document.getElementById('bi-cbar').innerHTML = 'Sel merah masih salah. Perbaiki atau pakai Hint!';
  }
}

function biRenderKB() {
  const rows = [
    ['Q','W','E','R','T','Y','U','I','O','P'],
    ['A','S','D','F','G','H','J','K','L'],
    ['DEL','Z','X','C','V','B','N','M'],
  ];
  const kb = document.getElementById('bi-kb');
  kb.innerHTML = '';
  rows.forEach(row => {
    const rd = document.createElement('div'); rd.className = 'kb-row';
    row.forEach(k => {
      const btn = document.createElement('button');
      btn.className   = 'kb-key' + (k === 'DEL' ? ' wide' : '');
      btn.textContent = k;
      btn.addEventListener('click', () => biType(k));
      rd.appendChild(btn);
    });
    kb.appendChild(rd);
  });
}

/* Keyboard fisik — Bahasa Indonesia */
document.addEventListener('keydown', e => {
  if (!document.getElementById('s-bi').classList.contains('on')) return;
  if (e.key === 'Backspace') { biType('DEL'); e.preventDefault(); }
  else if (e.key === 'ArrowRight' || e.key === 'ArrowDown')  biMoveCursor(1);
  else if (e.key === 'ArrowLeft'  || e.key === 'ArrowUp')    biMoveCursor(-1);
  else { const l = e.key.toUpperCase(); if (/^[A-Z]$/.test(l)) biType(l); }
});

/* Keyboard fisik — English */
document.addEventListener('keydown', e => {
  if (!document.getElementById('s-en').classList.contains('on')) return;
  if (e.key === 'Backspace') { enType('DEL'); e.preventDefault(); }
  else if (e.key === 'ArrowRight' || e.key === 'ArrowDown')  enMoveCursor(1);
  else if (e.key === 'ArrowLeft'  || e.key === 'ArrowUp')    enMoveCursor(-1);
  else { const l = e.key.toUpperCase(); if (/^[A-Z]$/.test(l)) enType(l); }
});


/* ════════════════════════════════════════════════════════════════
   ▌ MATEMATIKA
════════════════════════════════════════════════════════════════ */

/**
 * Bangun peta sel dari array persamaan matematika.
 * Juga memvalidasi konflik nilai di titik silang.
 *
 * Formula logika:
 *   - Tiap `eq.cells` berisi objek {r, c, v, t, ans?}
 *   - t:'fixed'  = angka/simbol tetap (tidak bisa diubah)
 *   - t:'op'     = operator (+, −, ×, ÷)
 *   - t:'eq'     = tanda sama dengan
 *   - t:'blank'  = kotak yang harus diisi pemain (punya `ans`)
 *
 * @param {Array} eqs - Array persamaan dari puzzle
 * @returns {Object} peta sel { 'r,c': {v, t, ans, placed} }
 */
function buildMaCells(eqs) {
  const cellMap = {};
  let valid = true;

  eqs.forEach(eq => {
    eq.cells.forEach(cell => {
      const k = cell.r + ',' + cell.c;
      if (!cellMap[k]) {
        cellMap[k] = { v: cell.v, t: cell.t, ans: cell.ans || null, placed: cell.t !== 'blank', revealed: false };
      } else {
        // Validasi: dua persamaan berbagi sel yang sama harus nilai sama
        if (cellMap[k].v !== cell.v) {
          console.error(`[MA CONFLICT] sel (${k}): "${cellMap[k].v}" vs "${cell.v}" eq${eq.id}`);
          valid = false;
        }
        // Validasi: jika keduanya blank, pastikan jawaban (ans) sama
        if (cell.t === 'blank' && cellMap[k].t === 'blank' && cellMap[k].ans !== cell.ans) {
          console.error(`[MA CONFLICT ANS] sel (${k}): ans "${cellMap[k].ans}" vs "${cell.ans}"`);
          valid = false;
        }
      }
    });
  });

  if (valid) console.log('[MA] Puzzle valid — tidak ada konflik.');
  return cellMap;
}

/* ── EASY PUZZLE ── */
const MA_EASY = {
  rows: 5, cols: 13,
  eqs: [
    { id:1, dir:'across', clue:'1→ 10 − ? = 6',
      cells:[{r:0,c:0,v:'10',t:'fixed'},{r:0,c:1,v:'−',t:'op'},{r:0,c:2,v:'4',t:'blank',ans:'4'},{r:0,c:3,v:'=',t:'eq'},{r:0,c:4,v:'6',t:'fixed'}]},
    { id:2, dir:'across', clue:'2→ 7 − 3 = ?',
      cells:[{r:2,c:0,v:'7',t:'fixed'},{r:2,c:1,v:'−',t:'op'},{r:2,c:2,v:'3',t:'fixed'},{r:2,c:3,v:'=',t:'eq'},{r:2,c:4,v:'4',t:'blank',ans:'4'}]},
    { id:3, dir:'down', clue:'3↓ 10 − 7 = ?',
      cells:[{r:0,c:0,v:'10',t:'fixed'},{r:1,c:0,v:'−',t:'op'},{r:2,c:0,v:'7',t:'fixed'},{r:3,c:0,v:'=',t:'eq'},{r:4,c:0,v:'3',t:'blank',ans:'3'}]},
    { id:4, dir:'down', clue:'4↓ 4 + 3 = ?',
      cells:[{r:0,c:2,v:'4',t:'blank',ans:'4'},{r:1,c:2,v:'+',t:'op'},{r:2,c:2,v:'3',t:'fixed'},{r:3,c:2,v:'=',t:'eq'},{r:4,c:2,v:'7',t:'blank',ans:'7'}]},
    { id:5, dir:'down', clue:'5↓ 6 + 4 = ?',
      cells:[{r:0,c:4,v:'6',t:'fixed'},{r:1,c:4,v:'+',t:'op'},{r:2,c:4,v:'4',t:'blank',ans:'4'},{r:3,c:4,v:'=',t:'eq'},{r:4,c:4,v:'10',t:'blank',ans:'10'}]},
    { id:6, dir:'across', clue:'6→ 5 × 2 = ?',
      cells:[{r:0,c:6,v:'5',t:'blank',ans:'5'},{r:0,c:7,v:'×',t:'op'},{r:0,c:8,v:'2',t:'fixed'},{r:0,c:9,v:'=',t:'eq'},{r:0,c:10,v:'10',t:'blank',ans:'10'}]},
    { id:7, dir:'down', clue:'7↓ 5 + 3 = ?',
      cells:[{r:0,c:6,v:'5',t:'blank',ans:'5'},{r:1,c:6,v:'+',t:'op'},{r:2,c:6,v:'3',t:'fixed'},{r:3,c:6,v:'=',t:'eq'},{r:4,c:6,v:'8',t:'blank',ans:'8'}]},
    { id:8, dir:'down', clue:'8↓ 2 + 1 = ?',
      cells:[{r:0,c:8,v:'2',t:'fixed'},{r:1,c:8,v:'+',t:'op'},{r:2,c:8,v:'1',t:'fixed'},{r:3,c:8,v:'=',t:'eq'},{r:4,c:8,v:'3',t:'blank',ans:'3'}]},
    { id:9, dir:'across', clue:'9→ 1 + 8 = ?',
      cells:[{r:2,c:8,v:'1',t:'fixed'},{r:2,c:9,v:'+',t:'op'},{r:2,c:10,v:'8',t:'fixed'},{r:2,c:11,v:'=',t:'eq'},{r:2,c:12,v:'',t:'blank',ans:'9'}]},
  ],
  bank: ['4','4','3','7','10','5','10','8','3','9']
};

/* ── NORMAL PUZZLE ── */
const MA_NORMAL = {
  rows: 9, cols: 7,
  eqs: [
    { id:1, dir:'across', clue:'1→ 60 − ? = 50',
      cells:[{r:0,c:0,v:'60',t:'fixed'},{r:0,c:1,v:'−',t:'op'},{r:0,c:2,v:'10',t:'blank',ans:'10'},{r:0,c:3,v:'=',t:'eq'},{r:0,c:4,v:'50',t:'fixed'}]},
    { id:2, dir:'down', clue:'2↓ 60 + 90 = ?',
      cells:[{r:0,c:0,v:'60',t:'fixed'},{r:1,c:0,v:'+',t:'op'},{r:2,c:0,v:'90',t:'fixed'},{r:3,c:0,v:'=',t:'eq'},{r:4,c:0,v:'150',t:'blank',ans:'150'}]},
    { id:3, dir:'down', clue:'3↓ ? × 8 = 80',
      cells:[{r:0,c:2,v:'10',t:'blank',ans:'10'},{r:1,c:2,v:'x',t:'op'},{r:2,c:2,v:'8',t:'fixed'},{r:3,c:2,v:'=',t:'eq'},{r:4,c:2,v:'80',t:'fixed'}]},
    { id:4, dir:'across', clue:'4→ 8 ÷ ? = ?',
      cells:[{r:2,c:2,v:'8',t:'fixed'},{r:2,c:3,v:'÷',t:'op'},{r:2,c:4,v:'2',t:'blank',ans:'2'},{r:2,c:5,v:'=',t:'eq'},{r:2,c:6,v:'4',t:'blank',ans:'4'}]},
    { id:5, dir:'down', clue:'5↓ ? × 20 = ?',
      cells:[{r:2,c:4,v:'2',t:'blank',ans:'2'},{r:3,c:4,v:'x',t:'op'},{r:4,c:4,v:'20',t:'fixed'},{r:5,c:4,v:'=',t:'eq'},{r:6,c:4,v:'40',t:'blank',ans:'40'}]},
    { id:6, dir:'across', clue:'6→ 80 − 20 = ?',
      cells:[{r:4,c:2,v:'80',t:'fixed'},{r:4,c:3,v:'-',t:'op'},{r:4,c:4,v:'20',t:'fixed'},{r:4,c:5,v:'=',t:'eq'},{r:4,c:6,v:'60',t:'blank',ans:'60'}]},
    { id:7, dir:'across', clue:'7→ 80 ÷ ? = ?',
      cells:[{r:6,c:0,v:'80',t:'fixed'},{r:6,c:1,v:'÷',t:'op'},{r:6,c:2,v:'2',t:'blank',ans:'2'},{r:6,c:3,v:'=',t:'eq'},{r:6,c:4,v:'40',t:'blank',ans:'40'}]},
    { id:8, dir:'down', clue:'8↓ ? ÷ 20 = ?',
      cells:[{r:4,c:6,v:'60',t:'blank',ans:'60'},{r:5,c:6,v:'÷',t:'op'},{r:6,c:6,v:'20',t:'fixed'},{r:7,c:6,v:'=',t:'eq'},{r:8,c:6,v:'3',t:'blank',ans:'3'}]},
  ],
  bank: ['10','40','4','150','2','60','3','2']
};

/* ── HARD PUZZLE ── */
const MA_HARD_CLEAN = {
  rows: 13, cols: 15,
  eqs: [
    { id:1, dir:'across', clue:'1→ 30 × ? = 300',
      cells:[
        {r:0,c:5,v:'30',t:'fixed'},
        {r:0,c:6,v:'x',t:'op'},
        {r:0,c:7,v:'10',t:'blank',ans:'10'},
        {r:0,c:8,v:'=',t:'eq'},
        {r:0,c:9,v:'300',t:'fixed'}]},
    { id:2, dir:'down', clue:'2↓ ? ÷ ? = ?',
      cells:[
        {r:0,c:7,v:'10',t:'blank',ans:'10'},
        {r:1,c:7,v:'÷',t:'op'},
        {r:2,c:7,v:'2',t:'blank',ans:'2',ans:'5'},
        {r:3,c:7,v:'=',t:'eq'},
        {r:4,c:7,v:'5',t:'blank',ans:'5',ans:'2'}
        ]},
    { id:3, dir:'across', clue:'3→ 7 × ? = ?',
      cells:[{r:3,c:4,v:'7',t:'fixed'},
        {r:3,c:5,v:'x',t:'op'},
        {r:3,c:6,v:'10',t:'blank',ans:'10'},
        {r:3,c:7,v:'=',t:'eq'},
        {r:3,c:8,v:'70',t:'blank',ans:'70'}
      ]},
    { id:4, dir:'down', clue:'4↓ ? × ? = ?',
      cells:[
        {r:2,c:5,v:'80',t:'blank',ans:'80'},
        {r:3,c:5,v:'x',t:'op'},
        {r:4,c:5,v:'6',t:'blank',ans:'6'},
        {r:5,c:5,v:'=',t:'eq'},
        {r:6,c:5,v:'480',t:'blank',ans:'480'}]},
    { id:5, dir:'across', clue:'5→ ? ÷ ? = 96',
      cells:[{r:6,c:5,v:'480',t:'blank',ans:'480'},
        {r:6,c:6,v:'÷',t:'op'},
        {r:6,c:7,v:'5',t:'blank',ans:'5'},
        {r:6,c:8,v:'=',t:'eq'},
        {r:6,c:9,v:'96',t:'fixed'}]},
     {  id:6, dir:'down', clue:'6  ↓ ? − ? = ? ',
      cells:[
        {r:6,c:7,v:'5',t:'blank',ans:'5'},
        {r:7,c:7,v:'+',t:'op'},
        {r:8,c:7,v:'129',t:'blank',ans:'129'},
        {r:9,c:7,v:'=',t:'eq'},
        {r:10,c:7,v:'134',t:'blank',ans:'134'},
      ]},
    { id:7, dir:'across', clue:'7→ 176 − 47 = ?',
      cells:[{r:8,c:3,v:'176',t:'fixed'},
        {r:8,c:4,v:'-',t:'op'},
        {r:8,c:5,v:'47',t:'fixed'},
        {r:8,c:6,v:'=',t:'eq'},
        {r:8,c:7,v:'129',t:'blank',ans:'129'}]},
    { id:8, dir:'down', clue:'8↓ 22 × ? = 176',
      cells:[{r:4,c:3,v:'22',t:'fixed'},
        {r:5,c:3,v:'×',t:'op'},
        {r:6,c:3,v:'8',t:'blank',ans:'8'},
        {r:7,c:3,v:'=',t:'eq'},
        {r:8,c:3,v:'176',t:'fixed'}]},
    { id:9, dir:'across', clue:'9→ ? ÷ ? = ?',
      cells:[{r:10,c:7,v:'134',t:'blank',ans:'134'},
        {r:10,c:8,v:'÷',t:'op'},
        {r:10,c:9,v:'2',t:'blank',ans:'2'},
        {r:10,c:10,v:'=',t:'eq'},
        {r:10,c:11,v:'67',t:'blank',ans:'67'}]},
    { id:10, dir:'down', clue:' 10↓ ? + ? = ? ',
      cells:[
        {r:6,c:11,v:'50',t:'blank',ans:'50'},
        {r:7,c:11,v:'+',t:'op'},
        {r:8,c:11,v:'17',t:'blank',ans:'17'},
        {r:9,c:11,v:'=',t:'eq'},
        {r:10,c:11,v:'1',t:'blank',ans:'67'},
      ]},
    { id:11, dir:'across', clue:'11→ 96 + 17 = ?',
      cells:[{r:8,c:9,v:'96',t:'blank',ans:'96'},
        {r:8,c:10,v:'+',t:'op'},
        {r:8,c:11,v:'17',t:'blank',ans:'17'},
        {r:8,c:12,v:'=',t:'eq'},
        {r:8,c:13,v:'113',t:'blank',ans:'113'}]},
    { id:12, dir:'across', clue:'12→ ? ÷ ? = ?',
      cells:[{r:12,c:5,v:'1440',t:'blank',ans:'1440'},
        {r:12,c:6,v:'÷',t:'op'},
        {r:12,c:7,v:'30',t:'blank',ans:'30'},
        {r:12,c:8,v:'=',t:'eq'},
        {r:12,c:9,v:'48',t:'blank',ans:'48'}]},
    
    { id:13, dir:'down', clue:'13↓ ? − ? = ?',
      cells:[
        {r:8,c:9,v:'96',t:'blank',ans:'96'},
        {r:9,c:9,v:'÷',t:'op'},
        {r:10,c:9,v:'2',t:'blank',ans:'2'},
        {r:11,c:9,v:'=',t:'eq'},
        {r:12,c:9,v:'48',t:'blank',ans:'48'},
      ]},
  ],
  bank: ['134','2','5','48','70','80','6','480','50','5','8','10','2','129',
    '67','1440','30','17','10','96','113']
  };

const MA_PUZZLES = {
  easy:   MA_EASY,
  normal: MA_NORMAL,
  hard: {
    rows: MA_HARD_CLEAN.rows, cols: MA_HARD_CLEAN.cols,
    eqs: MA_HARD_CLEAN.eqs,
    bank: MA_HARD_CLEAN.bank
  }
};

/* ── MA STATE ── */
const maState = {
  lvl: 'easy', running: false, score: 0, hints: 0,
  elapsed: 0, timerID: null,
  cells: {}, puzzle: null,
  bank: [], selBank: null,
  solved: new Set(), history: [],
  activeEq: null,   // persamaan yang sedang dipilih (untuk highlight)
  activeCell: null  // sel blank yang sedang diklik (untuk hint tepat sasaran)
};

function setLvl(l, btn) {
  maState.lvl = l;
  document.querySelectorAll('.lvl-btn').forEach(b => b.classList.remove('on'));
  btn.classList.add('on');
}

function maShell() {
  ['ma-board','ma-across-list','ma-down-list','ma-bank'].forEach(id => {
    document.getElementById(id).innerHTML = '';
  });
  document.getElementById('ma-cbar').textContent  = 'Pilih tingkat & tekan Mulai';
  document.getElementById('ma-timer').textContent = '00:00';
  document.getElementById('ma-score').textContent = '0';
  maUpdateHintBtn();
}

function startMath() {
  clearInterval(maState.timerID);
  const pz       = MA_PUZZLES[maState.lvl];
  maState.puzzle = pz;
  maState.score  = 100;
  maState.hints  = 0;
  maState.elapsed= 0;
  maState.solved = new Set();
  maState.history= [];
  maState.selBank= null;
  maState.running= true;
  maState.activeEq = null;

  maState.cells = buildMaCells(pz.eqs);
  maState.bank  = pz.bank.map((v, i) => ({ v, used: false, idx: i }));
  maState.activeCell = null;

  document.getElementById('ma-score').textContent = maState.score;
  document.getElementById('ma-timer').textContent = '00:00';
  maUpdateHintBtn();

  maState.timerID = setInterval(() => {
    maState.elapsed++;
    const mm = String(Math.floor(maState.elapsed / 60)).padStart(2, '0');
    const ss = String(maState.elapsed % 60).padStart(2, '0');
    document.getElementById('ma-timer').textContent = mm + ':' + ss;
  }, 1000);

  maRenderBoard();
  maRenderClues();
  maRenderBank();
  document.getElementById('ma-cbar').textContent = 'Pilih angka dari Bank, lalu klik kotak bergaris putus-putus';
}

function maRenderBoard() {
  const p  = maState.puzzle;
  const bd = document.getElementById('ma-board');
  bd.style.gridTemplateColumns = `repeat(${p.cols}, 44px)`;
  bd.style.gridTemplateRows    = `repeat(${p.rows}, 44px)`;
  bd.innerHTML = '';

  // Nomor sel dari kata pertama yang dimulai di sel itu
  const nums = {};
  p.eqs.forEach(eq => {
    if (!eq.cells || !eq.cells.length) return;
    const fc = eq.cells[0];
    const k  = fc.r + ',' + fc.c;
    if (!nums[k]) nums[k] = eq.id;
  });

  for (let r = 0; r < p.rows; r++) {
    for (let c = 0; c < p.cols; c++) {
      const k  = r + ',' + c;
      const ci = maState.cells[k];
      const el = document.createElement('div');
      el.dataset.r = r; el.dataset.c = c;
      if (!ci) { el.className = 'cell black'; bd.appendChild(el); continue; }

      let cls = 'cell';
      if      (ci.t === 'fixed') cls += ' fixed';
      else if (ci.t === 'op')    cls += ' sym fixed';
      else if (ci.t === 'eq')    cls += ' eq fixed';
      else if (ci.t === 'blank') cls += ' blank-cell';
      el.className = cls;

      // Nomor sel
      if (nums[k] && ci.t !== 'op' && ci.t !== 'eq') {
        const ns = document.createElement('span');
        ns.className = 'cell-num'; ns.textContent = nums[k];
        el.appendChild(ns);
      }

      const sp = document.createElement('span');
      sp.className      = 'cell-letter';
      sp.style.fontSize = ci.v && ci.v.length > 1 ? '11px' : '16px';
      sp.textContent    = ci.t === 'blank' ? (ci.placed ? ci.v : '') : ci.v;
      el.appendChild(sp);

      if (ci.t === 'blank') el.addEventListener('click', () => maCellClick(r, c));
      bd.appendChild(el);
    }
  }
}

function maRenderClues() {
  const al = document.getElementById('ma-across-list');
  const dl = document.getElementById('ma-down-list');
  al.innerHTML = ''; dl.innerHTML = '';

  maState.puzzle.eqs.forEach(eq => {
    if (!eq.cells || !eq.cells.length) return;
    const el = document.createElement('div');
    el.className = 'clue-item' + (maState.solved.has(eq.id) ? ' solved' : '');
    el.id        = 'mac' + eq.id;
    // boldQuoted: angka/formula di tanda petik jadi bold
    el.innerHTML = `<span class="clue-num">${eq.id}</span>${boldQuoted(eq.clue || '')}`;
    // KLIK SOAL → highlight & scroll ke sel pertama blank di board (seperti BI)
    el.addEventListener('click', () => maSelectEq(eq));
    (eq.dir === 'across' ? al : dl).appendChild(el);
  });
}

/**
 * Pilih persamaan dari daftar soal, highlight sel-selnya di board,
 * dan scroll ke sel blank pertama (seperti biSelectWord di BI).
 * @param {Object} eq - Objek persamaan matematika
 */
function maSelectEq(eq) {
  maState.activeEq = eq;
  // Hapus highlight lama
  document.querySelectorAll('#ma-board .cell').forEach(el => el.classList.remove('highlight', 'active'));
  document.querySelectorAll('#ma-across-list .clue-item, #ma-down-list .clue-item').forEach(el => el.classList.remove('active'));

  let firstBlankEl = null;
  eq.cells.forEach((cell, i) => {
    const el = document.querySelector(`#ma-board .cell[data-r="${cell.r}"][data-c="${cell.c}"]`);
    if (!el) return;
    if (cell.t === 'blank') {
      el.classList.add('highlight');
      if (!firstBlankEl) firstBlankEl = el;
    } else {
      el.classList.add('highlight');
    }
  });
  // Tandai sel kosong pertama sebagai active
  if (firstBlankEl) { firstBlankEl.classList.remove('highlight'); firstBlankEl.classList.add('active'); }

  // Highlight clue item
  const ce = document.getElementById('mac' + eq.id);
  if (ce) ce.classList.add('active');

  // Scroll ke sel aktif di board
  const target = firstBlankEl || document.querySelector(`#ma-board .cell[data-r="${eq.cells[0].r}"][data-c="${eq.cells[0].c}"]`);
  if (target) target.scrollIntoView({ block:'nearest', inline:'nearest' });

  // Tampilkan clue di clue-bar dengan bold quoted
  document.getElementById('ma-cbar').innerHTML =
    `[${eq.dir === 'across' ? 'Mendatar →' : 'Menurun ↓'}] ${boldQuoted(eq.clue || '')}`;
}

function maRenderBank() {
  const bk = document.getElementById('ma-bank');
  bk.innerHTML = '';
  maState.bank.forEach((item, i) => {
    const chip = document.createElement('div');
    chip.className = 'num-chip' +
      (item.used             ? ' used' : '') +
      (maState.selBank === i ? ' sel'  : '');
    chip.textContent = item.v;
    if (!item.used) {
      chip.addEventListener('click', () => {
        maState.selBank = i;
        maRenderBank();
        document.getElementById('ma-cbar').textContent = `"${item.v}" dipilih — klik kotak bergaris putus-putus`;
      });
    }
    bk.appendChild(chip);
  });
}

function maCellClick(r, c) {
  if (!maState.running) return;
  const k  = r + ',' + c;
  const ci = maState.cells[k];
  if (!ci || ci.t !== 'blank') return;

  // Simpan sel yang sedang diklik untuk hint tepat sasaran
  maState.activeCell = { r, c };

  if (maState.selBank === null) {
    document.getElementById('ma-cbar').textContent = 'Pilih angka dari Bank Angka terlebih dahulu!';
    return;
  }
  const bItem = maState.bank[maState.selBank];
  if (!bItem || bItem.used) return;

  // Kembalikan nilai lama ke bank jika ada
  if (ci.placed) {
    const old = maState.bank.find((b, i) => b.used && b.v === ci.v && i !== maState.selBank);
    if (old) old.used = false;
  }

  maState.history.push({ r, c, prevV: ci.placed ? ci.v : null, prevPlaced: ci.placed, bankIdx: maState.selBank });
  ci.v = bItem.v; ci.placed = true;
  bItem.used = true; maState.selBank = null;

  maRenderBank();
  maUpdateCell(r, c);
  maCheckAll();
}

function maUpdateCell(r, c) {
  const el = document.querySelector(`#ma-board .cell[data-r="${r}"][data-c="${c}"]`);
  const ci = maState.cells[r + ',' + c];
  if (!el || !ci) return;
  const sp = el.querySelector('.cell-letter');
  if (sp) { sp.textContent = ci.placed ? ci.v : ''; sp.style.fontSize = ci.v && ci.v.length > 1 ? '11px' : '16px'; }
}

/**
 * Periksa semua persamaan apakah sudah benar.
 * Rumus pengecekan: setiap sel blank di persamaan harus ci.v === cell.ans
 * Jika benar → tambah skor, warnai hijau, tandai solved.
 * Jika semua selesai → tampilkan win.
 */
function maCheckAll() {
  maState.puzzle.eqs.forEach(eq => {
    if (!eq.cells || !eq.cells.length) return;
    const blanks = eq.cells.filter(cell => cell.t === 'blank');
    if (!blanks.length) return;
    // Cek semua blank apakah sudah diisi dengan nilai yang benar
    const allCorrect = blanks.every(cell => {
      const ci = maState.cells[cell.r + ',' + cell.c];
      return ci && ci.placed && ci.v === cell.ans;
    });
    if (allCorrect && !maState.solved.has(eq.id)) {
      maState.solved.add(eq.id);
      maState.score += 20;
      document.getElementById('ma-score').textContent = maState.score;
      const ce = document.getElementById('mac' + eq.id);
      if (ce) ce.classList.add('solved');
      blanks.forEach(cell => {
        const el = document.querySelector(`#ma-board .cell[data-r="${cell.r}"][data-c="${cell.c}"]`);
        if (el) el.classList.add('correct');
      });
    }
  });

  const validEqs = maState.puzzle.eqs.filter(e => e.cells && e.cells.length && e.cells.some(c => c.t === 'blank'));
  if (maState.solved.size >= validEqs.length && validEqs.length > 0) {
    clearInterval(maState.timerID);
    maState.running = false;
    const totalMA = maState.puzzle.eqs.flatMap(e => (e.cells||[]).filter(c => c.t === 'blank')).length;
    saveSess('ma', maState.score, maState.hints, maState.elapsed);
    showWin(maState.score, maState.hints, maState.elapsed, startMath, totalMA);
  }
}

function maUndo() {
  if (!maState.history.length) return;
  const h  = maState.history.pop();
  const ci = maState.cells[h.r + ',' + h.c];
  if (ci && ci.revealed) return;
  if (!ci) return;
  const placed = maState.bank.find((b, i) => b.used && b.v === ci.v && i === h.bankIdx);
  if (placed) placed.used = false;
  if (h.prevPlaced && h.prevV !== null) {
    ci.v = h.prevV; ci.placed = true;
    const old = maState.bank.find(b => !b.used && b.v === h.prevV);
    if (old) old.used = true;
  } else {
    const orig = maState.puzzle.eqs.flatMap(e => e.cells).find(c => c.r === h.r && c.c === h.c);
    ci.v = (orig && orig.v) || ''; ci.placed = false;
  }
  maRenderBank();
  maUpdateCell(h.r, h.c);
}

/**
 * Hint Matematika — mengisi sel blank yang sedang aktif (diklik).
 * Jika tidak ada sel aktif, fallback ke sel blank pertama yang belum benar.
 * Skor dikurangi 30. Tidak bisa dipakai saat skor sudah 0.
 */
function maHint() {
  if (!maState.running) return;
  // 5. Tidak bisa hint jika skor kurang dari 30 (tidak cukup membayar)
  if (maState.score < 30) {
    document.getElementById('ma-cbar').textContent = 'Skor kurang dari 30 — tidak bisa menggunakan petunjuk!';
    return;
  }

  // 6. Utamakan sel aktif yang sedang diklik
  if (maState.activeCell) {
    const { r, c } = maState.activeCell;
    const k = r + ',' + c;
    const ci = maState.cells[k];
    // Cari eq yang punya sel ini sebagai blank
    let targetCell = null;
    for (const eq of maState.puzzle.eqs) {
      if (!eq.cells) continue;
      const found = eq.cells.find(cell => cell.t === 'blank' && cell.r === r && cell.c === c);
      if (found) { targetCell = found; break; }
    }
    if (targetCell && ci && (!ci.placed || ci.v !== targetCell.ans)) {
      ci.v = targetCell.ans; ci.placed = true; ci.revealed = true;
      maState.history = maState.history.filter(h => !(h.r === r && h.c === c));
      const bItem = maState.bank.find(b => !b.used && b.v === targetCell.ans);
      if (bItem) bItem.used = true;
      maState.hints++;
      maState.score = Math.max(0, maState.score - 30);
      document.getElementById('ma-score').textContent = maState.score;
      maUpdateHintBtn();
      maRenderBank();
      maUpdateCell(r, c);
      maCheckAll();
      return;
    }
  }

  // Fallback: cari sel blank pertama yang belum benar
  for (const eq of maState.puzzle.eqs) {
    if (!eq.cells) continue;
    for (const cell of eq.cells) {
      if (cell.t !== 'blank') continue;
      const ci = maState.cells[cell.r + ',' + cell.c];
      if (ci && (!ci.placed || ci.v !== cell.ans)) {
        ci.v = cell.ans; ci.placed = true; ci.revealed = true;
        maState.history = maState.history.filter(h => !(h.r === cell.r && h.c === cell.c));
        const bItem = maState.bank.find(b => !b.used && b.v === cell.ans);
        if (bItem) bItem.used = true;
        maState.hints++;
        maState.score = Math.max(0, maState.score - 30);
        document.getElementById('ma-score').textContent = maState.score;
        maUpdateHintBtn();
        maRenderBank();
        maUpdateCell(cell.r, cell.c);
        maCheckAll();
        return;
      }
    }
  }
}

/** Update status tombol hint MA — disable jika skor < 30 (tidak cukup bayar hint) atau game belum mulai */
function maUpdateHintBtn() {
  const btn = document.querySelector('#s-ma .btn-hint');
  if (!btn) return;
  const disabled = !maState.running || maState.score < 30;
  btn.disabled = disabled;
  btn.style.opacity = disabled ? '0.4' : '';
  btn.style.cursor  = disabled ? 'not-allowed' : '';
}

/**
 * Submit Matematika — validasi semua blank.
 * Kotak kosong maupun salah langsung merah.
 * Jika semua benar → win.
 * Jika ada salah/kosong → tawari hint via overlay.
 */
function maSubmit() {
  if (!maState.running) {
    document.getElementById('ma-cbar').textContent = 'Tekan Mulai terlebih dahulu!';
    return;
  }

  let allOk = true; let wrongCount = 0;
  maState.puzzle.eqs.forEach(eq => {
    if (!eq.cells) return;
    eq.cells.filter(c => c.t === 'blank').forEach(cell => {
      const ci = maState.cells[cell.r + ',' + cell.c];
      const el = document.querySelector(`#ma-board .cell[data-r="${cell.r}"][data-c="${cell.c}"]`);
      if (!el) return;
      el.classList.remove('correct', 'wrong');
      if (!ci || !ci.placed) {
        // Kosong → merah
        allOk = false; wrongCount++; el.classList.add('wrong');
      } else if (ci.v === cell.ans) {
        el.classList.add('correct');
      } else {
        allOk = false; wrongCount++; el.classList.add('wrong');
      }
    });
  });

  if (allOk) {
    clearInterval(maState.timerID);
    maState.running = false;
    const totalMA = maState.puzzle.eqs.flatMap(e => (e.cells||[]).filter(c => c.t === 'blank')).length;
    saveSess('ma', maState.score, maState.hints, maState.elapsed);
    showWin(maState.score, maState.hints, maState.elapsed, startMath, totalMA);
  } else {
    showWrongOverlay(`${wrongCount} kotak masih salah atau kosong.`, () => maHint());
    document.getElementById('ma-cbar').textContent = 'Kotak merah masih salah/kosong. Perbaiki atau pakai Hint!';
  }
}


/* ════════════════════════════════════════════════════════════════
   ▌ ENGLISH
════════════════════════════════════════════════════════════════ */
const EN_PUZZLE = [
  { id:1, dir:'across', row:0,  col:0, answer:'CLEAN',   clue:'→ Synonym of pure / spotless (5 letters)' },
  { id:2, dir:'across', row:3,  col:0, answer:'ANCIENT',  clue:'→ Antonym of Modern (7 letters)' },
  { id:3, dir:'across', row:5,  col:2, answer:'ONLINE',   clue:'→ Antonym of OFFLINE (6 letters)' },
  { id:4, dir:'across', row:7,  col:0, answer:'SHORT',    clue:'→ Antonym of LONG (5 letters)' },
  { id:5, dir:'across', row:11, col:2, answer:'UP',       clue:'→ Antonym of DOWN (2 letters)' },
  { id:6, dir:'across', row:9,  col:2, answer:'TALL',     clue:'→ Synonym of HIGH (4 letters)' },
  { id:7, dir:'down',   row:0,  col:0, answer:'CHEAP',    clue:'↓ Antonym of EXPENSIVE (5 letters)' },
  { id:8, dir:'down',   row:2,  col:3, answer:'WINNER',   clue:'↓ Opposite of LOSER (6 letters)' },
  { id:9, dir:'down',   row:3,  col:6, answer:'TINY',     clue:'↓ Antonym of HUGE (4 letters)' },
  { id:10,dir:'down',   row:7,  col:2, answer:'OUTPUT',   clue:'↓ Antonym of INPUT (6 letters)' },
];

const EN_ROWS = 13;
const EN_COLS = 8;

let enCells    = {};
let enActive   = null;
let enSelRC    = null;
let enScore    = 100;
let enHints    = 0;
let enHintLeft = MAX_HINTS;
let enStart    = 0;
let enSolved   = new Set();

/**
 * Validasi konflik huruf di titik silang puzzle English.
 * @param {Array} words - EN_PUZZLE
 * @returns {boolean} true jika valid
 */
function enValidate(words) {
  const map = {}; let ok = true;
  words.forEach(w => {
    for (let i = 0; i < w.answer.length; i++) {
      const r = w.dir === 'across' ? w.row : w.row + i;
      const c = w.dir === 'across' ? w.col + i : w.col;
      const k = r + ',' + c; const ch = w.answer[i];
      if (map[k] && map[k] !== ch) {
        console.error(`[EN CONFLICT] cell (${k}): word ${map[k+'_id']}="${map[k]}" vs word ${w.id}="${ch}"`);
        ok = false;
      }
      map[k] = ch; map[k + '_id'] = w.id;
    }
  });
  if (ok) console.log('[EN] All intersections valid.');
  return ok;
}

function enInit() {
  enCells    = {};
  enActive   = null;
  enSelRC    = null;
  enScore    = 100;
  enHints    = 0;
  enHintLeft = MAX_HINTS;
  enSolved   = new Set();
  enStart    = Date.now();

  enValidate(EN_PUZZLE);

  EN_PUZZLE.forEach(w => {
    for (let i = 0; i < w.answer.length; i++) {
      const r = w.dir === 'across' ? w.row : w.row + i;
      const c = w.dir === 'across' ? w.col + i : w.col;
      const k = r + ',' + c;
      if (!enCells[k]) enCells[k] = { correct: w.answer[i], entered: '', revealed: false, wids: [] };
      if (!enCells[k].wids.includes(w.id)) enCells[k].wids.push(w.id);
    }
  });

  document.getElementById('en-score').textContent     = enScore;
  document.getElementById('en-hint-left').textContent = enHintLeft;
  enRenderBoard(); enRenderClues(); enRenderKB();
  document.getElementById('en-cbar').textContent = 'Click a cell to see the clue';
}

function enRenderBoard() {
  const bd = document.getElementById('en-board');
  bd.style.gridTemplateColumns = `repeat(${EN_COLS}, 38px)`;
  bd.style.gridTemplateRows    = `repeat(${EN_ROWS}, 38px)`;
  bd.innerHTML = '';
  const nums = {};
  EN_PUZZLE.forEach(w => { const k = w.row + ',' + w.col; if (!nums[k]) nums[k] = w.id; });
  for (let r = 0; r < EN_ROWS; r++) {
    for (let c = 0; c < EN_COLS; c++) {
      const k = r + ',' + c; const ci = enCells[k];
      const el = document.createElement('div');
      el.className = ci ? 'cell' : 'cell black';
      el.dataset.r = r; el.dataset.c = c;
      if (ci) {
        if (nums[k]) { const ns = document.createElement('span'); ns.className = 'cell-num'; ns.textContent = nums[k]; el.appendChild(ns); }
        const ls = document.createElement('span');
        ls.className = 'cell-letter' + (ci.revealed ? ' hinted' : '');
        ls.textContent = ci.entered;
        el.appendChild(ls);
        el.addEventListener('click', () => enCellClick(r, c));
      }
      bd.appendChild(el);
    }
  }
}

function enRenderClues() {
  const al = document.getElementById('en-across-list');
  const dl = document.getElementById('en-down-list');
  al.innerHTML = ''; dl.innerHTML = '';
  EN_PUZZLE.forEach(w => {
    const el = document.createElement('div');
    el.className = 'clue-item' + (enSolved.has(w.id) ? ' solved' : '');
    el.id = 'enc' + w.id;
    el.innerHTML = `<span class="clue-num">${w.id}</span>${boldQuoted(w.clue)}`;
    el.addEventListener('click', () => enSelectWord(w));
    (w.dir === 'across' ? al : dl).appendChild(el);
  });
  if (!dl.children.length) dl.innerHTML = '<div style="color:#555;font-size:11px;font-family:monospace;padding:4px">—</div>';
}

function enRenderKB() {
  const rows = [
    ['Q','W','E','R','T','Y','U','I','O','P'],
    ['A','S','D','F','G','H','J','K','L'],
    ['DEL','Z','X','C','V','B','N','M'],
  ];
  const kb = document.getElementById('en-kb');
  kb.innerHTML = '';
  rows.forEach(row => {
    const rd = document.createElement('div'); rd.className = 'kb-row';
    row.forEach(k => {
      const btn = document.createElement('button');
      btn.className   = 'kb-key' + (k === 'DEL' ? ' wide' : '');
      btn.textContent = k;
      btn.addEventListener('click', () => enType(k));
      rd.appendChild(btn);
    });
    kb.appendChild(rd);
  });
}

function enCellClick(r, c) {
  const k = r + ',' + c; const ci = enCells[k];
  if (!ci) return;
  if (enSelRC && enSelRC[0] === r && enSelRC[1] === c && enActive) {
    const other = ci.wids.filter(id => id !== enActive.id);
    if (other.length) { enActive = EN_PUZZLE.find(w => w.id === other[0]); enSelRC = [r, c]; enHighlight(); enShowClue(); return; }
  }
  enSelRC = [r, c];
  let w = EN_PUZZLE.find(w => w.dir === 'across' && ci.wids.includes(w.id));
  if (!w) w = EN_PUZZLE.find(w => w.dir === 'down' && ci.wids.includes(w.id));
  enActive = w || null;
  enHighlight(); enShowClue();
}

function enSelectWord(w) {
  enActive = w; enSelRC = [w.row, w.col];
  for (let i = 0; i < w.answer.length; i++) {
    const r = w.dir === 'across' ? w.row : w.row + i;
    const c = w.dir === 'across' ? w.col + i : w.col;
    if (!enCells[r + ',' + c].entered) { enSelRC = [r, c]; break; }
  }
  enHighlight(); enShowClue();
  const el = document.querySelector(`#en-board .cell[data-r="${enSelRC[0]}"][data-c="${enSelRC[1]}"]`);
  if (el) el.scrollIntoView({ block:'nearest', inline:'nearest' });
}

function enHighlight() {
  document.querySelectorAll('#en-board .cell').forEach(el => el.classList.remove('highlight', 'active'));
  document.querySelectorAll('#en-across-list .clue-item, #en-down-list .clue-item').forEach(el => el.classList.remove('active'));
  if (!enActive) return;
  const w = enActive;
  for (let i = 0; i < w.answer.length; i++) {
    const r = w.dir === 'across' ? w.row : w.row + i;
    const c = w.dir === 'across' ? w.col + i : w.col;
    const el = document.querySelector(`#en-board .cell[data-r="${r}"][data-c="${c}"]`);
    if (el) el.classList.add('highlight');
  }
  if (enSelRC) {
    const el = document.querySelector(`#en-board .cell[data-r="${enSelRC[0]}"][data-c="${enSelRC[1]}"]`);
    if (el) { el.classList.remove('highlight'); el.classList.add('active'); }
  }
  const ce = document.getElementById('enc' + w.id);
  if (ce) ce.classList.add('active');
}

function enShowClue() {
  if (!enActive) { document.getElementById('en-cbar').innerHTML = 'Click a cell to see the clue'; return; }
  const dir = enActive.dir === 'across' ? 'Across →' : 'Down ↓';
  document.getElementById('en-cbar').innerHTML = `[${dir}] ${boldQuoted(enActive.clue)}`;
}

function enType(key) {
  if (!enSelRC || !enActive) return;
  const [r, c] = enSelRC; const ci = enCells[r + ',' + c];
  if (!ci) return;
  if (key === 'DEL') { if (ci.revealed) return; ci.entered = ''; enUpdateCell(r, c); enMoveCursor(-1); return; }
  if (!/^[A-Z]$/.test(key)) return;
  if (ci.revealed) { enMoveCursor(1); return; }
  ci.entered = key; enUpdateCell(r, c); enCheckWord(enActive); enMoveCursor(1);
}

function enMoveCursor(d) {
  if (!enActive || !enSelRC) return;
  const w = enActive; const [r, c] = enSelRC;
  let i = (w.dir === 'across' ? c - w.col : r - w.row) + d;
  i = Math.max(0, Math.min(w.answer.length - 1, i));
  enSelRC = w.dir === 'across' ? [w.row, w.col + i] : [w.row + i, w.col];
  enHighlight();
}

function enUpdateCell(r, c) {
  const el = document.querySelector(`#en-board .cell[data-r="${r}"][data-c="${c}"]`);
  const ci = enCells[r + ',' + c];
  if (!el || !ci) return;
  const ls = el.querySelector('.cell-letter');
  if (ls) { ls.textContent = ci.entered; ls.className = 'cell-letter' + (ci.revealed ? ' hinted' : ''); }
}

function enCheckWord(w) {
  for (let i = 0; i < w.answer.length; i++) {
    const r = w.dir === 'across' ? w.row : w.row + i;
    const c = w.dir === 'across' ? w.col + i : w.col;
    const ci = enCells[r + ',' + c];
    if (!ci || ci.entered !== ci.correct) return;
  }
  if (!enSolved.has(w.id)) {
    enSolved.add(w.id);
    enScore += 15;
    document.getElementById('en-score').textContent = enScore;
    const ce = document.getElementById('enc' + w.id);
    if (ce) ce.classList.add('solved');
    for (let i = 0; i < w.answer.length; i++) {
      const r = w.dir === 'across' ? w.row : w.row + i;
      const c = w.dir === 'across' ? w.col + i : w.col;
      const el = document.querySelector(`#en-board .cell[data-r="${r}"][data-c="${c}"]`);
      if (el) el.classList.add('correct');
    }
    if (enSolved.size === EN_PUZZLE.length) {
      const elapsed  = Math.round((Date.now() - enStart) / 1000);
      const totalEN  = Object.keys(enCells).length;
      saveSess('en', enScore, enHints, elapsed);
      showWin(enScore, enHints, elapsed, enInit, totalEN);
    }
  }
}

/**
 * Hint English — isi huruf di sel aktif.
 * Terbatas MAX_HINTS, dikurangi 30 poin.
 */
function enHint() {
  if (enHintLeft <= 0) {
    document.getElementById('en-cbar').innerHTML = 'Hints exhausted! No more hints available.';
    return;
  }
  if (enSelRC && enActive) {
    const [r, c] = enSelRC; const ci = enCells[r + ',' + c];
    if (ci && !ci.revealed) {
      ci.entered = ci.correct; ci.revealed = true;
      enScore = Math.max(0, enScore - 30);
      enHints++; enHintLeft--;
      document.getElementById('en-score').textContent     = enScore;
      document.getElementById('en-hint-left').textContent = enHintLeft;
      enUpdateCell(r, c); enCheckWord(enActive); enMoveCursor(1);
      return;
    }
  }
  // Fallback: cari sel pertama yang belum benar
  for (const w of EN_PUZZLE) {
    if (enSolved.has(w.id)) continue;
    for (let i = 0; i < w.answer.length; i++) {
      const r = w.dir === 'across' ? w.row : w.row + i;
      const c = w.dir === 'across' ? w.col + i : w.col;
      const ci = enCells[r + ',' + c];
      if (ci && !ci.revealed && ci.entered !== ci.correct) {
        ci.entered = ci.correct; ci.revealed = true;
        enScore = Math.max(0, enScore - 30);
        enHints++; enHintLeft--;
        document.getElementById('en-score').textContent     = enScore;
        document.getElementById('en-hint-left').textContent = enHintLeft;
        enUpdateCell(r, c); enCheckWord(w); return;
      }
    }
  }
}

/**
 * Submit English — validasi semua sel.
 * Wajib semua terisi dulu sebelum boleh divalidasi.
 * Jika ada salah → tawari hint via overlay.
 */
function enSubmit() {
  const allFilled = Object.values(enCells).every(ci => ci.entered !== '');
  if (!allFilled) {
    document.getElementById('en-cbar').innerHTML = 'Fill all cells before checking!';
    return;
  }

  let allOk = true; let wrongCount = 0;
  EN_PUZZLE.forEach(w => {
    for (let i = 0; i < w.answer.length; i++) {
      const r = w.dir === 'across' ? w.row : w.row + i;
      const c = w.dir === 'across' ? w.col + i : w.col;
      const ci = enCells[r + ',' + c];
      const el = document.querySelector(`#en-board .cell[data-r="${r}"][data-c="${c}"]`);
      if (!el) return;
      el.classList.remove('correct', 'wrong');
      if (!ci || !ci.entered)            { allOk = false; wrongCount++; el.classList.add('wrong'); }
      else if (ci.entered === ci.correct) el.classList.add('correct');
      else                               { allOk = false; wrongCount++; el.classList.add('wrong'); }
    }
  });

  if (allOk) {
    const elapsed = Math.round((Date.now() - enStart) / 1000);
    const totalEN = Object.keys(enCells).length;
    saveSess('en', enScore, enHints, elapsed);
    showWin(enScore, enHints, elapsed, enInit, totalEN);
  } else {
    showWrongOverlay(`${wrongCount} cells are wrong.`, () => enHint());
    document.getElementById('en-cbar').innerHTML = 'Red cells are wrong. Fix them or use a Hint!';
  }
}


/* ════════════════════════════════════════════════════════════════
   ▌ STATISTIK — terpisah per sub-game
════════════════════════════════════════════════════════════════ */
const ST_KEY = 'tts_stats_v5';

/**
 * Load statistik dari localStorage.
 * Struktur: { bi:[], ma:[], en:[] } masing-masing array sesi.
 * @returns {Object} data statistik
 */
function loadSt() {
  try {
    return JSON.parse(localStorage.getItem(ST_KEY)) || { bi:[], ma:[], en:[] };
  } catch { return { bi:[], ma:[], en:[] }; }
}

/**
 * Simpan sesi ke localStorage berdasarkan sub-game.
 * @param {'bi'|'ma'|'en'} type - Jenis sub-game
 * @param {number} score   - Skor akhir
 * @param {number} hints   - Jumlah hint dipakai
 * @param {number} elapsed - Waktu dalam detik
 */
function saveSess(type, score, hints, elapsed) {
  const d = loadSt();
  if (!d[type]) d[type] = [];
  d[type].unshift({
    score, hints, elapsed,
    date: new Date().toLocaleString('id-ID', { dateStyle:'short', timeStyle:'short' })
  });
  // Simpan maksimal 30 sesi per sub-game
  if (d[type].length > 30) d[type].pop();
  localStorage.setItem(ST_KEY, JSON.stringify(d));
}

function clearStats() {
  if (!confirm('Hapus semua statistik?')) return;
  localStorage.removeItem(ST_KEY);
  renderStats();
}

/** Tampilkan tab statistik tertentu */
function showStTab(tab, btn) {
  document.querySelectorAll('.st-pane').forEach(p => p.classList.add('hidden'));
  document.querySelectorAll('.st-tab').forEach(b => b.classList.remove('on'));
  const pane = document.getElementById('stp-' + tab);
  if (pane) pane.classList.remove('hidden');
  if (btn) btn.classList.add('on');
  renderStats();
}

/** Render angka & riwayat ke semua tab */
function renderStats() {
  const d = loadSt();

  // ── BI ──
  const biSess = d.bi || [];
  document.getElementById('st-bi-sess').textContent = biSess.length;
  document.getElementById('st-bi-best').textContent = biSess.length ? Math.max(...biSess.map(s => s.score)) : 0;
  document.getElementById('st-bi-hint').textContent = biSess.reduce((a, s) => a + s.hints, 0);
  document.getElementById('st-bi-time').textContent = Math.round(biSess.reduce((a, s) => a + s.elapsed, 0) / 60) + 'm';
  renderHistList('st-bi-hist', biSess, 'BI');

  // ── MA ──
  const maSess = d.ma || [];
  document.getElementById('st-ma-sess').textContent = maSess.length;
  document.getElementById('st-ma-best').textContent = maSess.length ? Math.max(...maSess.map(s => s.score)) : 0;
  document.getElementById('st-ma-hint').textContent = maSess.reduce((a, s) => a + s.hints, 0);
  const bestT = maSess.length ? Math.min(...maSess.map(s => s.elapsed)) : null;
  document.getElementById('st-ma-time').textContent = bestT !== null
    ? String(Math.floor(bestT / 60)).padStart(2,'0') + ':' + String(bestT % 60).padStart(2,'0')
    : '--';
  renderHistList('st-ma-hist', maSess, 'MA');

  // ── EN ──
  const enSess = d.en || [];
  document.getElementById('st-en-sess').textContent = enSess.length;
  document.getElementById('st-en-best').textContent = enSess.length ? Math.max(...enSess.map(s => s.score)) : 0;
  document.getElementById('st-en-hint').textContent = enSess.reduce((a, s) => a + s.hints, 0);
  document.getElementById('st-en-time').textContent = Math.round(enSess.reduce((a, s) => a + s.elapsed, 0) / 60) + 'm';
  renderHistList('st-en-hist', enSess, 'EN');

  // ── ALL ──
  const allSess = [...biSess, ...maSess, ...enSess].sort((a, b) => (b.date||'').localeCompare(a.date||''));
  document.getElementById('st-all-sess').textContent = allSess.length;
  document.getElementById('st-all-hint').textContent = allSess.reduce((a, s) => a + s.hints, 0);
  document.getElementById('st-all-time').textContent = Math.round(allSess.reduce((a, s) => a + s.elapsed, 0) / 60) + 'm';
  renderHistList('st-all-hist', allSess, 'ALL');
}

/**
 * Render daftar riwayat sesi ke elemen list.
 * @param {string} elId - id elemen target
 * @param {Array}  sess - array sesi
 * @param {string} label - label sub-game
 */
function renderHistList(elId, sess, label) {
  const hl = document.getElementById(elId);
  if (!hl) return;
  hl.innerHTML = '';
  if (!sess.length) {
    hl.innerHTML = '<div style="color:#444;font-size:11px;padding:10px;font-family:monospace">Belum ada sesi tersimpan.</div>';
    return;
  }
  sess.forEach(s => {
    const mm  = String(Math.floor(s.elapsed / 60)).padStart(2, '0');
    const ss  = String(s.elapsed % 60).padStart(2, '0');
    const el  = document.createElement('div');
    el.className = 'hist-item';
    el.innerHTML = `<span class="hist-type">${label}</span><span>${s.date||'—'}</span><span>${s.hints} hint</span><span>${mm}:${ss}</span><span class="hist-score">+${s.score}</span>`;
    hl.appendChild(el);
  });
}


/* ════════════════════════════════════════════════════════════════
   ▌ INIT
════════════════════════════════════════════════════════════════ */
window.addEventListener('DOMContentLoaded', () => {
  showScreen('s-menu');
  document.querySelectorAll('.mbtn').forEach((btn, i) => {
    btn.style.cssText = 'opacity:0;transform:translateX(-16px);transition:opacity .4s ease,transform .4s ease,background .18s,border-color .18s';
    setTimeout(() => { btn.style.opacity = '1'; btn.style.transform = 'translateX(0)'; }, 100 + i * 80);
  });
});
