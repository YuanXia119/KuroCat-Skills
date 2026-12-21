/**
 * Dual-Cat Gomoku (双猫五子棋 · KCS-DUAL-GOMOKU)
 * Community contribution by YuanXia (https://github.com/YuanXia119, KuroCat PR #323),
 * bridged to KuroCat Skills API v3.1 (`visit.coop`, `pet.react`, `pet.meta`, `storage.local`).
 *
 * Features:
 * - Warm Kaya wood 15x15 canvas board with star points, coordinates, move numbers & pulse ripple
 * - Optional Renju forbidden-move checker (三三 / 四四 / 长连) with red X hover indicator
 * - Live 2D/3D pet portraits & 1:1 real arm/paw stone placement with custom-skin SVG fallback
 * - 90ms real-time peer hover aim ring, deadlock-free undo/rematch negotiation, hardened resign & state resync
 * - Stranger-room safe wire payloads (short ASCII tokens only, compact integer move sync < 1 KB)
 * - Bilingual zh-CN / en-US UI, minimal permissions (zero global input/clipboard hooks), AI sparring & local W/L stats
 */
(function () {
  'use strict';

  var BOARD_SIZE = 15;
  var EMPTY = 0;
  var BLACK = 1;
  var WHITE = 2;
  var MAX_ROUND_SEQ = 9999;
  var MAX_SCORE = 9999;
  var MAX_PAW_CACHE = 8;

  var RASTER_DATA_URL_RE = /^data:image\/(?:png|jpeg|jpg|webp|gif);base64,\s*[A-Za-z0-9+/][A-Za-z0-9+/=\s]*$/i;
  function isSafeImageDataUrl(url) {
    return typeof url === 'string' && url.length > 0 && url.length < 350000 && RASTER_DATA_URL_RE.test(url);
  }

  var uiLang = 'zh';
  function setUiLocale(rawLocale) {
    if (typeof rawLocale === 'string' && rawLocale.trim()) {
      uiLang = /^zh/i.test(rawLocale.trim()) ? 'zh' : 'en';
    }
  }
  function tr(zhText, enText) {
    return uiLang === 'en' ? enText : zhText;
  }

  var DIRS = [
    [0, 1],
    [1, 0],
    [1, 1],
    [1, -1],
  ];

  var COL_LETTERS = 'ABCDEFGHIJKLMNO';
  var STAR_POINTS = [
    [3, 3],
    [3, 11],
    [7, 7],
    [11, 3],
    [11, 11],
  ];

  var QUICK_EMOTES = [
    { id: 'hi', icon: '👋', label: '👋 请多指教', shortLabel: '请多指教', labelEn: '👋 Good luck', shortLabelEn: 'Good luck', text: '👋 请多指教喵~', textEn: '👋 Good luck, meow~', mood: 'happy' },
    { id: 'think', icon: '🤔', label: '🤔 让我想想', shortLabel: '让我想想', labelEn: '🤔 Thinking…', shortLabelEn: 'Thinking…', text: '🤔 这手有点东西，让我想想…', textEn: '🤔 Tricky move, let me think…', mood: 'think' },
    { id: 'nice', icon: '✨', label: '✨ 好棋！', shortLabel: '好棋！', labelEn: '✨ Nice move!', shortLabelEn: 'Nice move!', text: '✨ 哇，这步棋下得真妙！', textEn: '✨ Whoa, brilliant move!', mood: 'surprised' },
    { id: 'gg', icon: '🐾', label: '🐾 承让啦', shortLabel: '承让啦', labelEn: '🐾 Good game', shortLabelEn: 'Good game', text: '🐾 嘿嘿，承让承让~', textEn: '🐾 Hehe, good game~', mood: 'happy' },
  ];

  var EMOTE_BY_ID = Object.create(null);
  for (var ei = 0; ei < QUICK_EMOTES.length; ei++) {
    EMOTE_BY_ID[QUICK_EMOTES[ei].id] = QUICK_EMOTES[ei];
  }

  function getQuickEmoteById(rawId) {
    if (typeof rawId !== 'string') return null;
    return Object.prototype.hasOwnProperty.call(EMOTE_BY_ID, rawId) ? EMOTE_BY_ID[rawId] : null;
  }

  // Inline breed palettes aligned with KuroCat BUILTIN_WEB_CATS
  var DEMO_SKINS = {
    black: {
      id: 'black',
      name: '小黑猫',
      furColor: '#141314',
      earOuterColor: '#141314',
      earInnerColor: '#4c3e47',
      eyeColorTop: '#d4f044',
      eyeColorBottom: '#d4f044',
      pupilColor: '#0e0e10',
      noseColor: '#f472b6',
      blushColor: '#fda4af',
      outlineColor: '#46434b',
    },
    'orange-tabby': {
      id: 'orange-tabby',
      name: '大橘猫',
      furColor: '#f2a452',
      earOuterColor: '#e38c38',
      earInnerColor: '#f3b9b5',
      stripeColor: '#b85d19',
      eyeColorTop: '#b86b14',
      eyeColorBottom: '#ffd369',
      pupilColor: '#141210',
      noseColor: '#ee8d98',
      blushColor: '#f596a2',
      outlineColor: '#6b4322',
    },
    white: {
      id: 'white',
      name: '白团子',
      furColor: '#fcfbf8',
      earOuterColor: '#f2ece2',
      earInnerColor: '#f5b8c2',
      eyeColorTop: '#3b82f6',
      eyeColorBottom: '#93c5fd',
      pupilColor: '#0f172a',
      noseColor: '#f48ea0',
      blushColor: '#fda4af',
      outlineColor: '#6e6258',
    },
    tuxedo: {
      id: 'tuxedo',
      name: '奶牛猫',
      furColor: '#1d1f24',
      earOuterColor: '#1d1f24',
      earInnerColor: '#dfb6bc',
      maskColor: '#faf9f5',
      eyeColorTop: '#6db840',
      eyeColorBottom: '#d8f568',
      pupilColor: '#0e1012',
      noseColor: '#ee9aa6',
      blushColor: '#f492a6',
      outlineColor: '#484c56',
    },
    calico: {
      id: 'calico',
      name: '三花猫',
      furColor: '#fcfaf5',
      earOuterColor: '#3c3634',
      earInnerColor: '#f2bfc4',
      maskColor: '#ea9446',
      eyeColorTop: '#5a8f3d',
      eyeColorBottom: '#c9e87c',
      pupilColor: '#101412',
      noseColor: '#ef95a2',
      blushColor: '#f498a8',
      outlineColor: '#4f4640',
    },
    siamese: {
      id: 'siamese',
      name: '暹罗猫',
      furColor: '#f3eadb',
      earOuterColor: '#3e2e24',
      earInnerColor: '#bfa494',
      maskColor: '#4a382c',
      eyeColorTop: '#245ab8',
      eyeColorBottom: '#8ad4ff',
      pupilColor: '#0e1320',
      noseColor: '#3c2b22',
      blushColor: '#e89aa6',
      outlineColor: '#4c3b30',
    },
    ragdoll: {
      id: 'ragdoll',
      name: '布偶猫',
      furColor: '#f6f0e6',
      earOuterColor: '#968579',
      earInnerColor: '#f4c0c7',
      maskColor: '#9a897d',
      eyeColorTop: '#244b8f',
      eyeColorBottom: '#92d6ff',
      pupilColor: '#101624',
      noseColor: '#ee8e9e',
      blushColor: '#f492a6',
      outlineColor: '#5d5148',
    },
    dafeiyu: {
      id: 'dafeiyu',
      name: '大肥鱼',
      furColor: '#2957a4',
      earOuterColor: '#1d3269',
      earInnerColor: '#5cc8ff',
      eyeColorTop: '#2563eb',
      eyeColorBottom: '#5cc8ff',
      pupilColor: '#101b36',
      noseColor: '#ff6e94',
      blushColor: '#ff6e94',
      outlineColor: '#16203d',
    },
    naiwa: {
      id: 'naiwa',
      name: '奶蛙',
      furColor: '#f8df49',
      earOuterColor: '#e5c62c',
      earInnerColor: '#fff5b8',
      eyeColorTop: '#334155',
      eyeColorBottom: '#64748b',
      pupilColor: '#0f172a',
      noseColor: '#d99f18',
      blushColor: '#fda4af',
      outlineColor: '#7c5d12',
    },
  };

  function resolveDemoCatSkin(breedId, fallbackId) {
    if (breedId && typeof breedId === 'string' && DEMO_SKINS[breedId]) {
      return DEMO_SKINS[breedId];
    }
    if (fallbackId && DEMO_SKINS[fallbackId]) {
      return DEMO_SKINS[fallbackId];
    }
    return DEMO_SKINS.black;
  }

  // ===========================================================================
  // 1. PURE GOMOKU ENGINE + RENJU CHECKER + AI SPARRING PARTNER
  // ===========================================================================

  function inBounds(r, c) {
    return Number.isInteger(r) && Number.isInteger(c) && r >= 0 && r < BOARD_SIZE && c >= 0 && c < BOARD_SIZE;
  }

  function sanitizeStateMoves(rawCompact, rawMoves) {
    var parsed = [];
    var maxLen = BOARD_SIZE * BOARD_SIZE;
    var seen = new Uint8Array(maxLen);
    if (Array.isArray(rawCompact)) {
      var n1 = Math.min(rawCompact.length, maxLen);
      for (var mi = 0; mi < n1; mi++) {
        var code = Number(rawCompact[mi]);
        if (!Number.isInteger(code) || code < 0 || code >= maxLen || seen[code]) continue;
        seen[code] = 1;
        parsed.push({ r: Math.floor(code / BOARD_SIZE), c: code % BOARD_SIZE, color: parsed.length % 2 === 0 ? BLACK : WHITE });
      }
    } else if (Array.isArray(rawMoves)) {
      var n2 = Math.min(rawMoves.length, maxLen);
      for (var mj = 0; mj < n2; mj++) {
        var item = rawMoves[mj];
        if (!item || typeof item !== 'object') continue;
        var pr = Number(item.r);
        var pc = Number(item.c);
        if (!inBounds(pr, pc)) continue;
        var idx = pr * BOARD_SIZE + pc;
        if (seen[idx]) continue;
        seen[idx] = 1;
        parsed.push({ r: pr, c: pc, color: parsed.length % 2 === 0 ? BLACK : WHITE });
      }
    }
    return parsed;
  }

  function validateStateSyncMoves(rawCompact, rawMoves, renjuStrict) {
    var maxLen = BOARD_SIZE * BOARD_SIZE;
    var isCompact = Array.isArray(rawCompact);
    var source = isCompact ? rawCompact : Array.isArray(rawMoves) ? rawMoves : null;
    if (!source || source.length > maxLen) return null;

    var seen = new Uint8Array(maxLen);
    var board = createBoard();
    var replayed = [];
    var win = null;

    for (var i = 0; i < source.length; i++) {
      // Reject any extra moves appended after a winning 5-in-a-row
      if (win) return null;
      var r;
      var c;
      if (isCompact) {
        var code = Number(source[i]);
        if (!Number.isInteger(code) || code < 0 || code >= maxLen) return null;
        r = Math.floor(code / BOARD_SIZE);
        c = code % BOARD_SIZE;
      } else {
        var item = source[i];
        if (!item || typeof item !== 'object') return null;
        r = Number(item.r);
        c = Number(item.c);
        if (!inBounds(r, c)) return null;
      }
      var idx = r * BOARD_SIZE + c;
      if (seen[idx] || board[r][c] !== EMPTY) return null;
      var color = i % 2 === 0 ? BLACK : WHITE;
      if (!isCompact && source[i].color != null && Number(source[i].color) !== color) return null;
      if (renjuStrict && color === BLACK && checkRenjuForbidden(board, r, c)) {
        return null;
      }
      seen[idx] = 1;
      board[r][c] = color;
      replayed.push({ r: r, c: c, color: color });
      win = checkWinAt(board, r, c, renjuStrict);
    }

    return { moves: replayed, board: board, win: win };
  }

  function oppOf(c) {
    return c === BLACK ? WHITE : BLACK;
  }

  function createBoard() {
    var b = new Array(BOARD_SIZE);
    for (var r = 0; r < BOARD_SIZE; r++) {
      b[r] = new Uint8Array(BOARD_SIZE);
    }
    return b;
  }

  function buildBoardFromMoves(moveList) {
    var b = createBoard();
    for (var i = 0; i < moveList.length; i++) {
      var m = moveList[i];
      if (inBounds(m.r, m.c)) b[m.r][m.c] = m.color;
    }
    return b;
  }

  function formatCoord(r, c) {
    return inBounds(r, c) ? COL_LETTERS[c] + String(BOARD_SIZE - r) : '--';
  }

  function getLineAt(board, r, c, dr, dc, color) {
    var cells = [{ r: r, c: c }];
    var nr = r + dr;
    var nc = c + dc;
    while (inBounds(nr, nc) && board[nr][nc] === color) {
      cells.push({ r: nr, c: nc });
      nr += dr;
      nc += dc;
    }
    nr = r - dr;
    nc = c - dc;
    while (inBounds(nr, nc) && board[nr][nc] === color) {
      cells.unshift({ r: nr, c: nc });
      nr -= dr;
      nc -= dc;
    }
    return cells;
  }

  function checkWinAt(board, r, c, renjuStrict) {
    if (!inBounds(r, c)) return null;
    var color = board[r][c];
    if (color !== BLACK && color !== WHITE) return null;
    for (var i = 0; i < DIRS.length; i++) {
      var dr = DIRS[i][0];
      var dc = DIRS[i][1];
      var line = getLineAt(board, r, c, dr, dc, color);
      if (renjuStrict && color === BLACK) {
        if (line.length === 5) return { winner: color, line: line };
      } else if (line.length >= 5) {
        return { winner: color, line: line };
      }
    }
    return null;
  }

  function extractLineStr(board, r, c, dr, dc, color) {
    var out = '';
    for (var k = -5; k <= 5; k++) {
      var nr = r + dr * k;
      var nc = c + dc * k;
      if (!inBounds(nr, nc)) out += 'O';
      else if (board[nr][nc] === color) out += 'X';
      else if (board[nr][nc] === EMPTY) out += '.';
      else out += 'O';
    }
    return out;
  }

  function analyzeDir(board, r, c, dr, dc, color) {
    var s = extractLineStr(board, r, c, dr, dc, color);
    var contig = 1;
    var i = 6;
    while (i < s.length && s[i] === 'X') {
      contig++;
      i++;
    }
    var j = 4;
    while (j >= 0 && s[j] === 'X') {
      contig++;
      j--;
    }
    if (contig > 5) return 'overline';
    if (contig === 5) return 'five';

    var idxOpen4 = s.indexOf('.XXXX.');
    var open4 = idxOpen4 !== -1 && idxOpen4 <= 4 && idxOpen4 + 5 >= 6;
    var winSpots = 0;
    for (var k = -4; k <= 4; k++) {
      if (k === 0) continue;
      var p = 5 + k;
      if (s[p] !== '.') continue;
      var test = s.slice(0, p) + 'X' + s.slice(p + 1);
      var run = 1;
      var a = 6;
      while (a < test.length && test[a] === 'X') {
        run++;
        a++;
      }
      var b = 4;
      while (b >= 0 && test[b] === 'X') {
        run++;
        b--;
      }
      if (run === 5 || (color === WHITE && run >= 5)) winSpots++;
    }
    if (open4 || winSpots >= 2) return 'open_four';
    if (winSpots === 1) return 'four';

    for (var m = -3; m <= 3; m++) {
      if (m === 0) continue;
      var p2 = 5 + m;
      if (s[p2] !== '.') continue;
      var t2 = s.slice(0, p2) + 'X' + s.slice(p2 + 1);
      var idx4 = t2.indexOf('.XXXX.');
      while (idx4 !== -1) {
        if (idx4 < 5 && 5 < idx4 + 5 && idx4 < p2 && p2 < idx4 + 5) return 'open_three';
        idx4 = t2.indexOf('.XXXX.', idx4 + 1);
      }
    }

    var openEnds = 0;
    if (i < s.length && s[i] === '.') openEnds++;
    if (j >= 0 && s[j] === '.') openEnds++;
    if (contig === 3 && openEnds === 1) return 'sleep_three';
    if (contig === 2 && openEnds === 2) return 'open_two';
    if (contig === 2 && openEnds === 1) return 'sleep_two';
    return 'none';
  }

  function checkRenjuForbidden(board, r, c) {
    if (!inBounds(r, c) || board[r][c] !== EMPTY) return null;
    board[r][c] = BLACK;
    var exactFive = false;
    var overline = false;
    var fours = 0;
    var openThrees = 0;
    for (var i = 0; i < DIRS.length; i++) {
      var dr = DIRS[i][0];
      var dc = DIRS[i][1];
      var kind = analyzeDir(board, r, c, dr, dc, BLACK);
      if (kind === 'five') exactFive = true;
      else if (kind === 'overline') overline = true;
      else if (kind === 'open_four' || kind === 'four') {
        var s = extractLineStr(board, r, c, dr, dc, BLACK);
        fours += s.indexOf('X.XXX.X') !== -1 || s.indexOf('XX.XX.XX') !== -1 ? 2 : 1;
      } else if (kind === 'open_three') {
        openThrees += 1;
      }
    }
    board[r][c] = EMPTY;
    if (exactFive) return null;
    if (overline) return tr('长连禁手', 'Overline forbidden');
    if (fours >= 2) return tr('四四禁手', 'Double-four forbidden');
    if (openThrees >= 2) return tr('三三禁手', 'Double-three forbidden');
    return null;
  }

  function detectThreat(board, r, c, color) {
    var openFour = 0;
    var four = 0;
    var openThree = 0;
    for (var i = 0; i < DIRS.length; i++) {
      var k = analyzeDir(board, r, c, DIRS[i][0], DIRS[i][1], color);
      if (k === 'five' || (color === WHITE && k === 'overline')) return 'five';
      if (k === 'open_four') openFour++;
      else if (k === 'four') four++;
      else if (k === 'open_three') openThree++;
    }
    if (openFour > 0) return 'open_four';
    if (four >= 2) return 'double_four';
    if (four >= 1 && openThree >= 1) return 'four_three';
    if (openThree >= 2) return 'double_three';
    if (four >= 1) return 'four';
    return null;
  }

  function scoreCell(board, r, c, color) {
    board[r][c] = color;
    var s = 0;
    var fours = 0;
    var openThrees = 0;
    for (var i = 0; i < DIRS.length; i++) {
      var k = analyzeDir(board, r, c, DIRS[i][0], DIRS[i][1], color);
      if (k === 'five') s += 1000000;
      else if (k === 'overline') s += color === WHITE ? 1000000 : 10;
      else if (k === 'open_four') s += 120000;
      else if (k === 'four') {
        s += 14000;
        fours++;
      } else if (k === 'open_three') {
        s += 10000;
        openThrees++;
      } else if (k === 'sleep_three') s += 1200;
      else if (k === 'open_two') s += 800;
      else if (k === 'sleep_two') s += 160;
      else s += 12;
    }
    if (fours >= 2) s += 90000;
    if (fours >= 1 && openThrees >= 1) s += 85000;
    if (openThrees >= 2) s += 55000;
    s += Math.max(0, 14 - (Math.abs(r - 7) + Math.abs(c - 7))) * 4;
    board[r][c] = EMPTY;
    return s;
  }

  function chooseDemoAiMove(board, aiColor, renjuStrict) {
    var opp = oppOf(aiColor);
    var mark = new Uint8Array(BOARD_SIZE * BOARD_SIZE);
    var hasStone = false;
    for (var r = 0; r < BOARD_SIZE; r++) {
      for (var c = 0; c < BOARD_SIZE; c++) {
        if (board[r][c] !== EMPTY) {
          hasStone = true;
          var rLo = Math.max(0, r - 2);
          var rHi = Math.min(BOARD_SIZE - 1, r + 2);
          var cLo = Math.max(0, c - 2);
          var cHi = Math.min(BOARD_SIZE - 1, c + 2);
          for (var nr = rLo; nr <= rHi; nr++) {
            for (var nc = cLo; nc <= cHi; nc++) {
              if (board[nr][nc] === EMPTY) mark[nr * BOARD_SIZE + nc] = 1;
            }
          }
        }
      }
    }
    if (!hasStone) return { r: 7, c: 7 };
    var best = null;
    for (var idx = 0; idx < mark.length; idx++) {
      if (!mark[idx]) continue;
      var rr = Math.floor(idx / BOARD_SIZE);
      var cc = idx % BOARD_SIZE;
      if (renjuStrict && aiColor === BLACK && checkRenjuForbidden(board, rr, cc)) continue;
      var a = scoreCell(board, rr, cc, aiColor);
      var d = scoreCell(board, rr, cc, opp);
      var val =
        a >= 1000000
          ? 10000000 + a
          : d >= 1000000
            ? 5000000 + d + a * 0.2
            : a * 1.06 + d * 0.98;
      if (!best || val > best.val) best = { r: rr, c: cc, val: val };
    }
    return best ? { r: best.r, c: best.c } : null;
  }

  // ===========================================================================
  // 2. LIGHTWEIGHT CUSTOM-SKIN SVG CAT AVATAR RENDERER
  // ===========================================================================

  var HEX_COLOR_RE = /^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{4}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/;
  var RGB_COLOR_RE = /^rgba?\(\s*(\d{1,3})\s*,\s*(\d{1,3})\s*,\s*(\d{1,3})(?:\s*,\s*(0|1|0?\.\d+|1\.0+))?\s*\)$/;

  function safeColor(raw, fallback) {
    if (!raw || typeof raw !== 'string') return fallback;
    var s = raw.trim();
    if (HEX_COLOR_RE.test(s)) return s;
    var m = RGB_COLOR_RE.exec(s);
    if (m) {
      var r = Number(m[1]), g = Number(m[2]), b = Number(m[3]);
      var a = m[4] !== undefined ? Number(m[4]) : 1;
      if (r >= 0 && r <= 255 && g >= 0 && g <= 255 && b >= 0 && b <= 255 && Number.isFinite(a) && a >= 0 && a <= 1) {
        return s;
      }
    }
    return fallback;
  }

  var COLLAR_HEX = {
    red: '#ef4444',
    blue: '#3b82f6',
    pink: '#f472b6',
    green: '#22c55e',
  };

  var avatarGradSeq = 1;

  function buildCatAvatarSvg(skin, mood, collar) {
    var fur = safeColor(skin && skin.furColor, '#1f2937');
    var earOuter = safeColor(skin && skin.earOuterColor, fur);
    var earInner = safeColor(skin && skin.earInnerColor, '#f4a6b8');
    var eyeTop = safeColor(skin && skin.eyeColorTop, '#facc15');
    var eyeBot = safeColor(skin && skin.eyeColorBottom, eyeTop);
    var pupil = safeColor(skin && skin.pupilColor, '#0f172a');
    var nose = safeColor(skin && skin.noseColor, '#f472b6');
    var blush = safeColor(skin && skin.blushColor, '#fda4af');
    var mask = skin && skin.maskColor ? safeColor(skin.maskColor, '') : '';
    var stripe = skin && skin.stripeColor ? safeColor(skin.stripeColor, '') : '';
    var outline = safeColor(skin && skin.outlineColor, 'rgba(30,20,10,0.28)');
    var collarColor = collar && COLLAR_HEX[collar] ? COLLAR_HEX[collar] : '';
    var gradId = 'ey_' + String(avatarGradSeq++);

    var eyesSvg = '';
    if (mood === 'happy') {
      var happyStroke = eyeTop.toLowerCase() === '#ffffff' ? '#1f2937' : eyeTop;
      eyesSvg =
        '<path d="M16 29 Q20 24 24 29" fill="none" stroke="' +
        happyStroke +
        '" stroke-width="2.6" stroke-linecap="round"/>' +
        '<path d="M32 29 Q36 24 40 29" fill="none" stroke="' +
        happyStroke +
        '" stroke-width="2.6" stroke-linecap="round"/>';
    } else if (mood === 'surprised') {
      eyesSvg =
        '<circle cx="20" cy="28" r="4.6" fill="url(#' +
        gradId +
        ')" stroke="#1f2937" stroke-width="0.9"/>' +
        '<circle cx="36" cy="28" r="4.6" fill="url(#' +
        gradId +
        ')" stroke="#1f2937" stroke-width="0.9"/>' +
        '<circle cx="20" cy="28" r="1.8" fill="' +
        pupil +
        '"/>' +
        '<circle cx="36" cy="28" r="1.8" fill="' +
        pupil +
        '"/>' +
        '<circle cx="18.6" cy="26.4" r="1.1" fill="#ffffff"/>' +
        '<circle cx="34.6" cy="26.4" r="1.1" fill="#ffffff"/>';
    } else if (mood === 'think') {
      eyesSvg =
        '<ellipse cx="20" cy="28" rx="4.2" ry="3.3" fill="url(#' +
        gradId +
        ')"/>' +
        '<ellipse cx="36" cy="28" rx="4.2" ry="3.3" fill="url(#' +
        gradId +
        ')"/>' +
        '<circle cx="21.3" cy="27.2" r="2.0" fill="' +
        pupil +
        '"/>' +
        '<circle cx="37.3" cy="27.2" r="2.0" fill="' +
        pupil +
        '"/>' +
        '<circle cx="19.6" cy="26.3" r="1.0" fill="#ffffff"/>' +
        '<circle cx="35.6" cy="26.3" r="1.0" fill="#ffffff"/>';
    } else {
      eyesSvg =
        '<circle cx="20" cy="28" r="4.1" fill="url(#' +
        gradId +
        ')"/>' +
        '<circle cx="36" cy="28" r="4.1" fill="url(#' +
        gradId +
        ')"/>' +
        '<circle cx="20.3" cy="28.2" r="2.1" fill="' +
        pupil +
        '"/>' +
        '<circle cx="36.3" cy="28.2" r="2.1" fill="' +
        pupil +
        '"/>' +
        '<circle cx="18.9" cy="26.6" r="1.2" fill="#ffffff"/>' +
        '<circle cx="34.9" cy="26.6" r="1.2" fill="#ffffff"/>';
    }

    return (
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 56 56" width="44" height="44" aria-hidden="true">' +
      '<defs>' +
      '<linearGradient id="' +
      gradId +
      '" x1="0" y1="0" x2="0" y2="1">' +
      '<stop offset="0%" stop-color="' +
      eyeTop +
      '"/>' +
      '<stop offset="100%" stop-color="' +
      eyeBot +
      '"/>' +
      '</linearGradient>' +
      '</defs>' +
      '<path d="M10 25 L13 8 L24 17 Z" fill="' +
      earOuter +
      '" stroke="' +
      outline +
      '" stroke-width="1.3" stroke-linejoin="round"/>' +
      '<path d="M46 25 L43 8 L32 17 Z" fill="' +
      earOuter +
      '" stroke="' +
      outline +
      '" stroke-width="1.3" stroke-linejoin="round"/>' +
      '<path d="M13 21 L15 12 L21 18 Z" fill="' +
      earInner +
      '" opacity="0.82"/>' +
      '<path d="M43 21 L41 12 L35 18 Z" fill="' +
      earInner +
      '" opacity="0.82"/>' +
      '<ellipse cx="28" cy="30" rx="19" ry="16.5" fill="' +
      fur +
      '" stroke="' +
      outline +
      '" stroke-width="1.4"/>' +
      (mask ? '<ellipse cx="28" cy="32" rx="12" ry="9" fill="' + mask + '" opacity="0.58"/>' : '') +
      (stripe
        ? '<path d="M24 15 L25 20 M28 14 L28 20 M32 15 L31 20" stroke="' +
          stripe +
          '" stroke-width="2" stroke-linecap="round" opacity="0.72"/>'
        : '') +
      '<ellipse cx="14.5" cy="33.5" rx="3.4" ry="2.1" fill="' +
      blush +
      '" opacity="' +
      (mood === 'happy' ? '0.68' : '0.38') +
      '"/>' +
      '<ellipse cx="41.5" cy="33.5" rx="3.4" ry="2.1" fill="' +
      blush +
      '" opacity="' +
      (mood === 'happy' ? '0.68' : '0.38') +
      '"/>' +
      eyesSvg +
      '<polygon points="28,31.5 25.7,34 30.3,34" fill="' +
      nose +
      '"/>' +
      '<path d="M24 36.2 Q26 38.2 28 36.2 Q30 38.2 32 36.2" fill="none" stroke="' +
      outline +
      '" stroke-width="1.35" stroke-linecap="round"/>' +
      '<path d="M8 31 L14 32 M8 35 L14 35 M48 31 L42 32 M48 35 L42 35" stroke="' +
      outline +
      '" stroke-width="1.1" stroke-linecap="round" opacity="0.7"/>' +
      (collarColor
        ? '<path d="M16 45 Q28 49.5 40 45" fill="none" stroke="' +
          collarColor +
          '" stroke-width="3.2" stroke-linecap="round"/><circle cx="28" cy="48.5" r="2.2" fill="#facc15"/>'
        : '') +
      '</svg>'
    );
  }

  // ===========================================================================
  // 3. SUBTLE WEB AUDIO STONE CLACK & CHIME
  // ===========================================================================

  function createGomokuAudio(isMuted, getVolume) {
    var ctx = null;

    function ensureCtx() {
      if (isMuted()) return null;
      var AudioCtor = window.AudioContext || window.webkitAudioContext;
      if (!ctx && typeof AudioCtor === 'function') {
        try {
          ctx = new AudioCtor();
        } catch (_e) {
          return null;
        }
      }
      if (ctx && ctx.state === 'suspended') {
        try {
          Promise.resolve(ctx.resume()).catch(function () {});
        } catch (_e) {
          // ignore
        }
      }
      return ctx;
    }

    function playStone(isBlack) {
      var ac = ensureCtx();
      if (!ac) return;
      var vol = Math.max(0.05, Math.min(1, getVolume())) * 0.22;
      var now = ac.currentTime;
      var osc = ac.createOscillator();
      var gain = ac.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(isBlack ? 340 : 420, now);
      osc.frequency.exponentialRampToValueAtTime(isBlack ? 95 : 130, now + 0.055);
      gain.gain.setValueAtTime(vol, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.065);
      osc.connect(gain);
      gain.connect(ac.destination);
      osc.start(now);
      osc.stop(now + 0.07);
    }

    function playWin() {
      var ac = ensureCtx();
      if (!ac) return;
      var vol = Math.max(0.05, Math.min(1, getVolume())) * 0.16;
      var notes = [523.25, 659.25, 783.99, 1046.5];
      for (var idx = 0; idx < notes.length; idx++) {
        var t0 = ac.currentTime + idx * 0.085;
        var osc = ac.createOscillator();
        var gain = ac.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(notes[idx], t0);
        gain.gain.setValueAtTime(vol, t0);
        gain.gain.exponentialRampToValueAtTime(0.001, t0 + 0.26);
        osc.connect(gain);
        gain.connect(ac.destination);
        osc.start(t0);
        osc.stop(t0 + 0.28);
      }
    }

    function playNotice() {
      var ac = ensureCtx();
      if (!ac) return;
      var vol = Math.max(0.05, Math.min(1, getVolume())) * 0.12;
      var now = ac.currentTime;
      var osc = ac.createOscillator();
      var gain = ac.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(660, now);
      osc.frequency.exponentialRampToValueAtTime(880, now + 0.09);
      gain.gain.setValueAtTime(vol, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
      osc.connect(gain);
      gain.connect(ac.destination);
      osc.start(now);
      osc.stop(now + 0.13);
    }

    function dispose() {
      if (ctx) {
        try {
          Promise.resolve(ctx.close()).catch(function () {});
        } catch (_e) {
          // ignore
        }
        ctx = null;
      }
    }

    return {
      playStone: playStone,
      playWin: playWin,
      playNotice: playNotice,
      dispose: dispose,
    };
  }

  // ===========================================================================
  // 4. DUAL-CAT GOMOKU MODULE FACTORY
  // ===========================================================================

  function createDualGomokuModule() {
    var mounted = false;
    var rootEl = null;
    var cfg = null;
    var audio = null;
    var resizeObserver = null;

    // Match state
    var roundSeq = 1;
    var renju = false;
    var showCoords = true;
    var showNums = true;
    var moves = [];
    var finished = false;
    var winner = 0;
    var resignedBy = 0;
    var winLine = null;
    var selfScore = 0;
    var peerScore = 0;

    // Live hover & animation state
    var localHover = null;
    var peerHover = null;
    var lastHoverSentAt = 0;
    var lastHoverSentKey = '';
    var pulseAnim = null;
    var pawAnim = null;
    var animRafId = null;
    var pawOverlayCanvas = null;
    var pawOverlayCtx = null;
    var pawOverlayDirty = false;
    var pawStyleCache = Object.create(null);
    var pawStyleOrder = [];
    var pawSpriteCache = Object.create(null);
    var pawSpriteOrder = [];
    var aiTimer = null;
    var privacyPaused = false;
    var stealthMode = false;
    var manualBoardOnly = false;
    var userExitedAutoBoardOnly = false;
    var boardOnlyActive = false;
    var awaitingStateSync = false;
    var lastStateSyncReqAt = 0;

    function putBoundedCache(cache, order, key, value) {
      if (!cache[key]) {
        order.push(key);
        while (order.length > MAX_PAW_CACHE) {
          var evictKey = order.shift();
          if (evictKey && evictKey !== key) delete cache[evictKey];
        }
      }
      cache[key] = value;
    }

    function buildFeatheredPawCanvas(img, w, h) {
      try {
        var featherCanvas = document.createElement('canvas');
        featherCanvas.width = w;
        featherCanvas.height = h;
        var fctx = featherCanvas.getContext('2d');
        if (!fctx) return null;
        fctx.clearRect(0, 0, w, h);
        fctx.drawImage(img, 0, 0, w, h);
        fctx.globalCompositeOperation = 'destination-in';
        var featherH = Math.max(2, h * 0.18);
        var grad = fctx.createLinearGradient(0, 0, 0, featherH);
        grad.addColorStop(0, 'rgba(0, 0, 0, 0)');
        grad.addColorStop(0.35, 'rgba(0, 0, 0, 0.28)');
        grad.addColorStop(1, 'rgba(0, 0, 0, 1)');
        fctx.fillStyle = grad;
        fctx.fillRect(0, 0, w, h);
        fctx.globalCompositeOperation = 'source-over';
        return featherCanvas;
      } catch (_e) {
        return null;
      }
    }

    function loadPawSprite(dataUrl) {
      if (!isSafeImageDataUrl(dataUrl)) return null;
      if (pawSpriteCache[dataUrl]) return pawSpriteCache[dataUrl];
      var entry = { ready: false, failed: false, img: null, featherCanvas: null, w: 0, h: 0 };
      putBoundedCache(pawSpriteCache, pawSpriteOrder, dataUrl, entry);
      try {
        var img = new Image();
        img.onload = function () {
          if (!mounted) return;
          if (img.naturalWidth >= 8 && img.naturalHeight >= 8) {
            entry.img = img;
            entry.w = img.naturalWidth;
            entry.h = img.naturalHeight;
            entry.featherCanvas = buildFeatheredPawCanvas(img, entry.w, entry.h);
            entry.ready = true;
          } else {
            entry.failed = true;
          }
        };
        img.onerror = function () {
          entry.failed = true;
        };
        img.src = dataUrl;
      } catch (_e) {
        entry.failed = true;
      }
      return entry;
    }

    function drawRealCharacterPawSprite(
      g,
      tx,
      ty,
      fromX,
      fromY,
      step,
      slide,
      lift,
      squash,
      alpha,
      stoneSpec,
      sprite,
    ) {
      if (!sprite || !sprite.ready || (!sprite.featherCanvas && !sprite.img) || alpha <= 0.01) return;

      var srcImg = sprite.featherCanvas || sprite.img;
      var sw = Math.max(1, sprite.w);
      var sh = Math.max(1, sprite.h);

      // True 1:1 undistorted aspect ratio sized naturally for the board grid
      var drawH = clampNum(step * 4.4, 58, 146);
      var rawW = drawH * (sw / sh);
      var drawW = clampNum(rawW, 26, 128);
      if (drawW !== rawW) {
        drawH = drawW * (sh / sw);
      }

      var fwdX = -fromX;
      var fwdY = -fromY;
      var angle = Math.atan2(fwdY, fwdX) - Math.PI * 0.5;
      var groundX = tx + fromX * slide;
      var groundY = ty + fromY * slide;
      var handX = groundX;
      var handY = groundY - lift;
      var anchorY = drawH * 0.84;
      var liftNorm = clampNum(lift / 22, 0, 1);

      g.save();
      g.globalAlpha = alpha;

      // 1) Soft realistic cast shadow underneath hand & stone (tightens as lift -> 0)
      g.save();
      var shAlpha = clampNum(0.24 - liftNorm * 0.11, 0.10, 0.25);
      var shRx = clampNum(drawW * 0.36, 9, 34) * (1 + liftNorm * 0.26);
      var shRy = clampNum(drawW * 0.22, 6, 22) * (1 + liftNorm * 0.24);
      var shCx = groundX + 2.2 + lift * 0.26;
      var shCy = groundY + 3.2 + lift * 0.42;
      g.translate(shCx, shCy);
      g.rotate(angle);
      g.scale(shRx, shRy);
      var shGrad = g.createRadialGradient(0, 0, 0.08, 0, 0, 1);
      shGrad.addColorStop(0, 'rgba(34, 18, 6, ' + shAlpha.toFixed(3) + ')');
      shGrad.addColorStop(0.62, 'rgba(34, 18, 6, ' + (shAlpha * 0.48).toFixed(3) + ')');
      shGrad.addColorStop(1, 'rgba(34, 18, 6, 0)');
      g.fillStyle = shGrad;
      g.beginPath();
      g.arc(0, 0, 1, 0, Math.PI * 2);
      g.fill();
      g.restore();

      // 2) Glossy 3D Go stone carried right beneath the hand during Phase 1 descent
      if (stoneSpec) {
        var stoneLead = clampNum(stoneSpec.stoneR * 0.38, 2.5, 5.5) * liftNorm;
        drawStoneAt(
          g,
          handX + fwdX * stoneLead,
          handY + fwdY * stoneLead,
          stoneSpec.stoneR,
          stoneSpec.color,
          lift > 2,
        );
      }

      // 3) Feathered real 3D arm & hand sprite at exact 1:1 proportion with KuroCat impactSquash
      g.save();
      g.translate(handX, handY);
      g.rotate(angle);
      g.scale(1 + squash * 0.48, 1 - squash * 0.28);
      var dropAlpha = clampNum(0.30 - liftNorm * 0.14, 0.14, 0.31);
      g.shadowColor = 'rgba(34, 18, 6, ' + dropAlpha.toFixed(3) + ')';
      g.shadowBlur = 4 + lift * 0.42;
      g.shadowOffsetX = 2.0 + lift * 0.24;
      g.shadowOffsetY = 3.5 + lift * 0.40;
      g.drawImage(srcImg, -drawW * 0.5, -anchorY, drawW, drawH);
      g.restore();

      g.restore();
    }

    var PAW_REACH_MS = 200;
    var PAW_HOLD_MS = 85;
    var PAW_RETRACT_MS = 215;
    var PAW_TOTAL_MS = PAW_REACH_MS + PAW_HOLD_MS + PAW_RETRACT_MS;

    // Uses top-level raster-only isSafeImageDataUrl()

    function clampNum(v, lo, hi) {
      return v < lo ? lo : v > hi ? hi : v;
    }

    function rgbHex(r, g, b) {
      var h = function (n) {
        var c = Math.max(0, Math.min(255, Math.round(n)));
        return (c < 16 ? '0' : '') + c.toString(16);
      };
      return '#' + h(r) + h(g) + h(b);
    }

    function parseHexRgb(hex) {
      if (typeof hex !== 'string' || hex.charAt(0) !== '#') return { r: 34, g: 36, b: 44 };
      var clean = hex.slice(1);
      if (clean.length === 3) {
        clean =
          clean.charAt(0) + clean.charAt(0) +
          clean.charAt(1) + clean.charAt(1) +
          clean.charAt(2) + clean.charAt(2);
      }
      if (clean.length < 6) return { r: 34, g: 36, b: 44 };
      var r = parseInt(clean.slice(0, 2), 16);
      var g = parseInt(clean.slice(2, 4), 16);
      var b = parseInt(clean.slice(4, 6), 16);
      if (isNaN(r) || isNaN(g) || isNaN(b)) return { r: 34, g: 36, b: 44 };
      return { r: r, g: g, b: b };
    }

    function rgbLum(r, g, b) {
      return r * 0.299 + g * 0.587 + b * 0.114;
    }

    function isDarkHex(hex) {
      var c = parseHexRgb(hex);
      return rgbLum(c.r, c.g, c.b) < 118;
    }

    function mixHex(hexA, hexB, t) {
      var a = parseHexRgb(hexA);
      var b = parseHexRgb(hexB);
      var k = clampNum(t, 0, 1);
      return rgbHex(
        a.r + (b.r - a.r) * k,
        a.g + (b.g - a.g) * k,
        a.b + (b.b - a.b) * k,
      );
    }

    function shadeHex(hex, amount) {
      return amount >= 0 ? mixHex(hex, '#ffffff', amount) : mixHex(hex, '#100c08', -amount);
    }

    function rgbToHsl(r, g, b) {
      var rn = r / 255;
      var gn = g / 255;
      var bn = b / 255;
      var max = Math.max(rn, gn, bn);
      var min = Math.min(rn, gn, bn);
      var l = (max + min) * 0.5;
      var h = 0;
      var s = 0;
      if (max !== min) {
        var d = max - min;
        s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
        if (max === rn) h = (gn - bn) / d + (gn < bn ? 6 : 0);
        else if (max === gn) h = (bn - rn) / d + 2;
        else h = (rn - gn) / d + 4;
        h /= 6;
      }
      return { h: h, s: s, l: l };
    }

    function hslToRgb(h, s, l) {
      if (s === 0) {
        var v = Math.round(l * 255);
        return { r: v, g: v, b: v };
      }
      var hue2rgb = function (p, q, t) {
        var tt = t;
        if (tt < 0) tt += 1;
        if (tt > 1) tt -= 1;
        if (tt < 1 / 6) return p + (q - p) * 6 * tt;
        if (tt < 0.5) return q;
        if (tt < 2 / 3) return p + (q - p) * (2 / 3 - tt) * 6;
        return p;
      };
      var q = l < 0.5 ? l * (1 + s) : l + s - l * s;
      var p = 2 * l - q;
      return {
        r: Math.round(hue2rgb(p, q, h + 1 / 3) * 255),
        g: Math.round(hue2rgb(p, q, h) * 255),
        b: Math.round(hue2rgb(p, q, h - 1 / 3) * 255),
      };
    }

    function colorDistSq(a, b) {
      var dr = a.r - b.r;
      var dg = a.g - b.g;
      var db = a.b - b.b;
      return dr * dr + dg * dg + db * db;
    }

    function cleanSampledHex(r, g, b, boostPastel) {
      var lum = rgbLum(r, g, b);
      var hsl = rgbToHsl(r, g, b);
      if (lum > 195 && hsl.s < 0.18) return '#fbf8f3';
      if (lum < 65 && hsl.s < 0.24) return '#202229';
      if (boostPastel && hsl.s >= 0.08) {
        var boostedS = clampNum(hsl.s * 1.26 + 0.06, hsl.s, 0.82);
        var cleanL = hsl.l > 0.36 && hsl.l < 0.86 ? clampNum(hsl.l + 0.02, 0.38, 0.86) : hsl.l;
        var out = hslToRgb(hsl.h, boostedS, cleanL);
        return rgbHex(out.r, out.g, out.b);
      }
      if (hsl.s < 0.1 && lum >= 165) {
        return mixHex(rgbHex(r, g, b), '#fbf8f3', 0.45);
      }
      if (hsl.s < 0.12 && lum <= 88) {
        return mixHex(rgbHex(r, g, b), '#202229', 0.42);
      }
      return rgbHex(r, g, b);
    }

    function samplePortraitPawStyle(dataUrl) {
      if (!isSafeImageDataUrl(dataUrl)) return null;
      if (pawStyleCache[dataUrl]) return pawStyleCache[dataUrl];
      var entry = {
        ready: false,
        armColor: null,
        pawColor: null,
        hasCuff: false,
        isTuxedoPhoto: false,
      };
      putBoundedCache(pawStyleCache, pawStyleOrder, dataUrl, entry);
      try {
        var img = new Image();
        img.onload = function () {
          if (!mounted) return;
          try {
            var S = 32;
            var c = document.createElement('canvas');
            c.width = S;
            c.height = S;
            var cx = c.getContext('2d', { willReadFrequently: true });
            if (!cx) return;
            cx.drawImage(img, 0, 0, S, S);
            var d = cx.getImageData(0, 0, S, S).data;

            // Detect uniform corner background so solid backdrops don't muddy fur/hoodie color
            var corners = [
              [1, 1],
              [S - 2, 1],
              [1, S - 2],
              [S - 2, S - 2],
            ];
            var bgList = [];
            for (var ci = 0; ci < corners.length; ci++) {
              var coff = (corners[ci][1] * S + corners[ci][0]) * 4;
              if (d[coff + 3] > 180) {
                bgList.push({ r: d[coff], g: d[coff + 1], b: d[coff + 2] });
              }
            }
            var bgColor = null;
            if (bgList.length >= 3) {
              var bgR = 0, bgG = 0, bgB = 0;
              for (var bi = 0; bi < bgList.length; bi++) {
                bgR += bgList[bi].r; bgG += bgList[bi].g; bgB += bgList[bi].b;
              }
              var avgBg = { r: bgR / bgList.length, g: bgG / bgList.length, b: bgB / bgList.length };
              var bgUniform = true;
              for (var bj = 0; bj < bgList.length; bj++) {
                if (colorDistSq(bgList[bj], avgBg) > 900) {
                  bgUniform = false;
                  break;
                }
              }
              if (bgUniform) bgColor = avgBg;
            }

            var isBgPixel = function (r, g, b) {
              if (!bgColor) return false;
              return colorDistSq({ r: r, g: g, b: b }, bgColor) < 520;
            };

            // 1) Upper-center face/fur region
            var facePixels = [];
            var darkFaceN = 0;
            var lightFaceN = 0;
            var satFaceSum = 0;
            for (var y = 5; y < 19; y++) {
              for (var x = 8; x < 24; x++) {
                var off = (y * S + x) * 4;
                if (d[off + 3] <= 150) continue;
                var fr = d[off], fg = d[off + 1], fb = d[off + 2];
                if (isBgPixel(fr, fg, fb)) continue;
                var lum = rgbLum(fr, fg, fb);
                var maxC = Math.max(fr, fg, fb);
                var minC = Math.min(fr, fg, fb);
                var sat = maxC > 0 ? (maxC - minC) / maxC : 0;
                facePixels.push({ r: fr, g: fg, b: fb, lum: lum, sat: sat });
                if (lum < 76) darkFaceN++;
                if (lum > 192 && sat < 0.22) lightFaceN++;
                satFaceSum += sat;
              }
            }

            // 2) Lower-center hoodie/collar/chest region
            var lowPixels = [];
            var chromaLow = [];
            var lowDarkN = 0;
            var lowLightN = 0;
            for (var y2 = 20; y2 < 31; y2++) {
              for (var x2 = 5; x2 < 27; x2++) {
                var off2 = (y2 * S + x2) * 4;
                if (d[off2 + 3] <= 150) continue;
                var lr = d[off2], lg = d[off2 + 1], lb = d[off2 + 2];
                if (isBgPixel(lr, lg, lb)) continue;
                var llum = rgbLum(lr, lg, lb);
                var lmax = Math.max(lr, lg, lb);
                var lmin = Math.min(lr, lg, lb);
                var lsat = lmax > 0 ? (lmax - lmin) / lmax : 0;
                var pObj = { r: lr, g: lg, b: lb, lum: llum, sat: lsat };
                lowPixels.push(pObj);
                if (lsat > 0.14 && llum > 45 && llum < 245) chromaLow.push(pObj);
                if (llum < 72) lowDarkN++;
                if (llum > 192 && lsat < 0.22) lowLightN++;
              }
            }

            if (facePixels.length < 10) return;

            var faceN = facePixels.length;
            var avgFaceSat = satFaceSum / faceN;
            var isTuxedoFace =
              darkFaceN / faceN >= 0.22 &&
              lightFaceN / faceN >= 0.2 &&
              avgFaceSat < 0.16;

            // Compute clean face/paw color without dark eye pixels graying light fur
            var pawHex;
            if (isTuxedoFace) {
              pawHex = '#fbf8f3';
            } else if (lightFaceN / faceN >= 0.42 && avgFaceSat < 0.18) {
              pawHex = '#fbf8f3';
            } else if (darkFaceN / faceN >= 0.48 && avgFaceSat < 0.22) {
              pawHex = '#202229';
            } else {
              facePixels.sort(function (a, b) {
                return a.lum - b.lum;
              });
              // Trim darkest 18% (eyes/pupils/outlines) and top 6% specular glints
              var loIdx = Math.floor(faceN * 0.18);
              var hiIdx = Math.max(loIdx + 1, Math.ceil(faceN * 0.94));
              var pR = 0, pG = 0, pB = 0, pW = 0;
              for (var fi = loIdx; fi < hiIdx; fi++) {
                var fp = facePixels[fi];
                var wt = 1 + fp.sat * 0.45;
                pR += fp.r * wt; pG += fp.g * wt; pB += fp.b * wt; pW += wt;
              }
              pawHex = cleanSampledHex(pR / pW, pG / pW, pB / pW, false);
            }

            // Compute sleeve / forearm color
            var armHex = pawHex;
            var hasCuff = false;
            var isTuxedoPhoto = isTuxedoFace;

            if (lowPixels.length >= 10) {
              if (chromaLow.length >= 6 && chromaLow.length / lowPixels.length >= 0.18) {
                // Distinct pastel/colorful hoodie, sweater, or collar!
                var cR = 0, cG = 0, cB = 0, cW = 0;
                for (var chi = 0; chi < chromaLow.length; chi++) {
                  var cp = chromaLow[chi];
                  var cw = 0.6 + cp.sat * 1.4;
                  cR += cp.r * cw; cG += cp.g * cw; cB += cp.b * cw; cW += cw;
                }
                armHex = cleanSampledHex(cR / cW, cG / cW, cB / cW, true);
                var pawRgb = parseHexRgb(pawHex);
                var armRgb = parseHexRgb(armHex);
                if (colorDistSq(pawRgb, armRgb) > 900) {
                  hasCuff = true;
                  isTuxedoPhoto = false;
                }
              } else if (isTuxedoFace) {
                armHex = '#202229';
                pawHex = '#fbf8f3';
                isTuxedoPhoto = true;
              } else if (lowDarkN / lowPixels.length >= 0.44 && !isDarkHex(pawHex)) {
                armHex = '#202229';
                isTuxedoPhoto = true;
              } else if (lowLightN / lowPixels.length >= 0.46 && isDarkHex(pawHex)) {
                // Dark head + white chest tuxedo portrait -> velvet black arm + snowy white mitten!
                armHex = '#202229';
                pawHex = '#fbf8f3';
                isTuxedoPhoto = true;
              } else {
                var aR = 0, aG = 0, aB = 0;
                for (var li = 0; li < lowPixels.length; li++) {
                  aR += lowPixels[li].r; aG += lowPixels[li].g; aB += lowPixels[li].b;
                }
                armHex = cleanSampledHex(aR / lowPixels.length, aG / lowPixels.length, aB / lowPixels.length, true);
                if (colorDistSq(parseHexRgb(pawHex), parseHexRgb(armHex)) > 1500) {
                  hasCuff = true;
                }
              }
            } else if (isTuxedoFace) {
              armHex = '#202229';
              pawHex = '#fbf8f3';
            }

            entry.pawColor = pawHex;
            entry.armColor = armHex;
            entry.hasCuff = hasCuff;
            entry.isTuxedoPhoto = isTuxedoPhoto;
            entry.ready = true;
          } catch (_e) {
            // ignore
          }
        };
        img.src = dataUrl;
      } catch (_e) {
        // ignore
      }
      return entry;
    }

    function resolvePawPalette(isSelf) {
      var skin = isSelf ? getSelfSkin() : getPeerSkin();
      var skinId = (skin && skin.id) || 'black';
      var avatarUrl = isSelf ? (cfg && cfg.hostAvatarDataUrl) : (cfg && cfg.peerAvatarDataUrl);
      var sampled = avatarUrl ? samplePortraitPawStyle(avatarUrl) : null;
      var hasPhoto = Boolean(sampled && sampled.ready && sampled.pawColor);

      var furHex = safeColor(skin && skin.furColor, '#202229');
      var stripeHex = skin && skin.stripeColor ? safeColor(skin.stripeColor, '') : '';
      var maskHex = skin && skin.maskColor ? safeColor(skin.maskColor, '') : '';
      var padBase = safeColor(skin && (skin.blushColor || skin.noseColor), '#f48fa8');
      // Keep toe beans velvety berry-pink rather than dark/muddy
      if (isDarkHex(padBase)) padBase = '#f28ca8';

      var armBase = furHex;
      var pawBase = furHex;
      var cuffMode = 'none'; // 'none' | 'hoodie' | 'tuxedo'
      var cuffColor = null;
      var pattern = 'solid'; // 'solid' | 'tabby' | 'calico' | 'point'
      var pointTip = null;
      var patchA = null;
      var patchB = null;

      if (hasPhoto) {
        pawBase = sampled.pawColor;
        if (sampled.hasCuff && sampled.armColor) {
          cuffMode = 'hoodie';
          cuffColor = sampled.armColor;
          armBase = pawBase;
        } else if (sampled.isTuxedoPhoto) {
          cuffMode = 'tuxedo';
          armBase = '#202229';
          pawBase = '#fbf8f3';
        } else {
          armBase = sampled.armColor || pawBase;
        }
      } else if (skinId === 'tuxedo') {
        armBase = '#202229';
        pawBase = '#fbf8f3';
        cuffMode = 'tuxedo';
      } else if (skinId === 'orange-tabby') {
        armBase = '#f2a452';
        pawBase = '#fae0ba';
        pattern = 'tabby';
        stripeHex = stripeHex || '#b45312';
      } else if (skinId === 'calico') {
        armBase = '#fbf8f3';
        pawBase = '#fbf8f3';
        pattern = 'calico';
        patchA = '#ea9446';
        patchB = '#3e3835';
        stripeHex = '#c56b26';
      } else if (skinId === 'siamese') {
        armBase = '#f4ebdc';
        pawBase = '#eee2ce';
        pattern = 'point';
        pointTip = '#4b3528';
        padBase = '#cf8592';
      } else if (skinId === 'ragdoll') {
        armBase = '#f7f1e7';
        pawBase = '#f6efe4';
        pattern = 'point';
        pointTip = '#88766a';
      } else if (skinId === 'white') {
        armBase = '#fbf8f3';
        pawBase = '#fbf8f3';
      } else if (skinId === 'black') {
        armBase = '#202229';
        pawBase = '#202229';
        padBase = '#f484b4';
      } else if (skinId === 'dafeiyu') {
        armBase = '#2957a4';
        pawBase = '#3d74cc';
        padBase = '#ff85a6';
      } else if (skinId === 'naiwa') {
        armBase = '#f8df49';
        pawBase = '#fce979';
        padBase = '#f79ab0';
      } else if (maskHex && isDarkHex(furHex) && !isDarkHex(maskHex)) {
        armBase = '#202229';
        pawBase = '#fbf8f3';
        cuffMode = 'tuxedo';
      }

      var armDark = isDarkHex(armBase);
      var pawDark = isDarkHex(pawBase);

      var outlineArm = armDark
        ? 'rgba(12, 13, 18, 0.82)'
        : mixHex(armBase, '#3d2817', 0.56);
      var outlinePaw = pawDark
        ? 'rgba(12, 13, 18, 0.86)'
        : mixHex(pawBase, '#432d1c', 0.54);

      return {
        armBase: armBase,
        armLight: armDark ? shadeHex(armBase, 0.16) : shadeHex(armBase, 0.24),
        armShadow: armDark ? shadeHex(armBase, -0.34) : mixHex(armBase, '#6e4e35', 0.22),
        armDeep: armDark ? '#0d0e13' : mixHex(armBase, '#523822', 0.34),
        armRim: armDark ? 'rgba(226, 232, 248, 0.24)' : 'rgba(255, 255, 255, 0.45)',
        pawBase: pawBase,
        pawLight: pawDark ? shadeHex(pawBase, 0.18) : shadeHex(pawBase, 0.28),
        pawShadow: pawDark ? shadeHex(pawBase, -0.32) : mixHex(pawBase, '#74563d', 0.20),
        pawRim: pawDark ? 'rgba(228, 234, 248, 0.36)' : 'rgba(255, 255, 255, 0.52)',
        outlineArm: outlineArm,
        outlinePaw: outlinePaw,
        cleft: pawDark ? 'rgba(224, 230, 245, 0.58)' : mixHex(pawBase, '#47301e', 0.58),
        cleftShadow: pawDark ? 'rgba(0, 0, 0, 0.42)' : 'rgba(120, 86, 56, 0.24)',
        cuffMode: cuffMode,
        cuffColor: cuffColor,
        cuffLight: cuffColor ? shadeHex(cuffColor, 0.26) : null,
        cuffShadow: cuffColor ? mixHex(cuffColor, '#3f2230', 0.24) : null,
        cuffOutline: cuffColor ? mixHex(cuffColor, '#3a222b', 0.46) : null,
        pattern: pattern,
        stripe: stripeHex || null,
        pointTip: pointTip,
        patchA: patchA,
        patchB: patchB,
        pad: padBase,
        padLight: shadeHex(padBase, 0.44),
        padDeep: mixHex(padBase, '#8f2948', 0.36),
        armDark: armDark,
        pawDark: pawDark,
      };
    }

    function drawStoneAt(g, cx, cy, stoneR, color, lifted) {
      g.save();
      if (stealthMode) {
        g.shadowColor = lifted ? 'rgba(15, 23, 42, 0.12)' : 'rgba(15, 23, 42, 0.14)';
        g.shadowBlur = lifted ? 5 : 2;
        g.shadowOffsetX = lifted ? 2 : 0.6;
        g.shadowOffsetY = lifted ? 3.5 : 1.0;
        var stg = g.createRadialGradient(
          cx - stoneR * 0.28,
          cy - stoneR * 0.28,
          stoneR * 0.1,
          cx,
          cy,
          stoneR,
        );
        if (color === BLACK) {
          stg.addColorStop(0, '#5a6678');
          stg.addColorStop(0.65, '#3b4453');
          stg.addColorStop(1, '#2a323f');
        } else {
          stg.addColorStop(0, '#ffffff');
          stg.addColorStop(0.75, '#f6f8fa');
          stg.addColorStop(1, '#e2e8f0');
        }
        g.beginPath();
        g.arc(cx, cy, stoneR, 0, Math.PI * 2);
        g.fillStyle = stg;
        g.fill();
        g.restore();

        if (color === WHITE) {
          g.beginPath();
          g.arc(cx, cy, stoneR, 0, Math.PI * 2);
          g.strokeStyle = 'rgba(100, 116, 139, 0.58)';
          g.lineWidth = 0.9;
          g.stroke();
        }
        return;
      }
      g.shadowColor = lifted ? 'rgba(25, 14, 4, 0.22)' : 'rgba(30, 18, 6, 0.34)';
      g.shadowBlur = lifted ? 8 : 3.5;
      g.shadowOffsetX = lifted ? 3 : 1;
      g.shadowOffsetY = lifted ? 5.5 : 1.8;
      var sg = g.createRadialGradient(
        cx - stoneR * 0.3,
        cy - stoneR * 0.3,
        stoneR * 0.1,
        cx,
        cy,
        stoneR,
      );
      if (color === BLACK) {
        sg.addColorStop(0, '#5a5f6b');
        sg.addColorStop(0.55, '#1b1b1f');
        sg.addColorStop(1, '#09090b');
      } else {
        sg.addColorStop(0, '#ffffff');
        sg.addColorStop(0.72, '#f3efe6');
        sg.addColorStop(1, '#cec4b3');
      }
      g.beginPath();
      g.arc(cx, cy, stoneR, 0, Math.PI * 2);
      g.fillStyle = sg;
      g.fill();
      g.restore();

      if (color === WHITE) {
        g.beginPath();
        g.arc(cx, cy, stoneR, 0, Math.PI * 2);
        g.strokeStyle = 'rgba(130, 114, 92, 0.56)';
        g.lineWidth = 0.9;
        g.stroke();
      }
    }

    // -------------------------------------------------------------------------
    // Studio-Grade Plush Cat Paw Renderer (Local Drop-In Placement on Full-Window Overlay)
    // -------------------------------------------------------------------------

    function evalCubic(p0, p1, p2, p3, t) {
      var mt = 1 - t;
      var mt2 = mt * mt;
      var t2 = t * t;
      return {
        x: mt2 * mt * p0.x + 3 * mt2 * t * p1.x + 3 * mt * t2 * p2.x + t2 * t * p3.x,
        y: mt2 * mt * p0.y + 3 * mt2 * t * p1.y + 3 * mt * t2 * p2.y + t2 * t * p3.y,
      };
    }

    function evalCubicDeriv(p0, p1, p2, p3, t) {
      var mt = 1 - t;
      return {
        x: 3 * mt * mt * (p1.x - p0.x) + 6 * mt * t * (p2.x - p1.x) + 3 * t * t * (p3.x - p2.x),
        y: 3 * mt * mt * (p1.y - p0.y) + 6 * mt * t * (p2.y - p1.y) + 3 * t * t * (p3.y - p2.y),
      };
    }

    function buildArmSplinePoints(q0, q1, q2, q3, steps, shoulderW, wristW, liftPx, pressDip, isShadow, sideSign) {
      var pts = [];
      var left = [];
      var right = [];
      var tangents = [];
      var normals = [];
      var widths = [];

      for (var i = 0; i <= steps; i++) {
        var s = i / steps;
        var base = evalCubic(q0, q1, q2, q3, s);
        var dv = evalCubicDeriv(q0, q1, q2, q3, s);
        var dLen = Math.sqrt(dv.x * dv.x + dv.y * dv.y);
        if (dLen < 0.001) {
          dv = { x: q3.x - q0.x, y: q3.y - q0.y };
          dLen = Math.sqrt(dv.x * dv.x + dv.y * dv.y) || 1;
        }
        var tx = dv.x / dLen;
        var ty = dv.y / dLen;
        var nx = -ty;
        var ny = tx;

        var px = base.x;
        var py = base.y;
        if (isShadow) {
          px += 2.6 + liftPx * 0.34;
          py += 4.0 + liftPx * 0.52;
        } else {
          // Entire local forearm descends together cleanly onto the board intersection
          var liftFactor = 1 + (1 - s) * 0.14;
          py -= liftPx * liftFactor - pressDip * s * s;
        }

        // Natural plush forearm taper from shoulder to sleek kitten wrist
        var easeT = s * s * (3 - 2 * s);
        var swell = Math.sin(s * Math.PI) * 1.6;
        var hw = shoulderW + (wristW - shoulderW) * easeT + swell;
        if (isShadow) hw *= 1.04;

        pts.push({ x: px, y: py });
        tangents.push({ x: tx, y: ty });
        normals.push({ x: nx, y: ny });
        widths.push(hw);
        left.push({ x: px + nx * hw, y: py + ny * hw });
        right.push({ x: px - nx * hw, y: py - ny * hw });
      }

      // Determine which side (left vs right) is the outer visible elbow/wrist silhouette
      var mid = Math.floor(steps / 2);
      var outDirX = -sideSign;
      var outDirY = -0.35;
      var leftDot = normals[mid].x * outDirX + normals[mid].y * outDirY;
      var outerIsLeft = leftDot >= 0;

      return {
        pts: pts,
        left: left,
        right: right,
        tangents: tangents,
        normals: normals,
        widths: widths,
        outerIsLeft: outerIsLeft,
      };
    }

    function traceEdgeWithOptionalTufts(g, edgePts, tangents, normals, sideMult, startAtZero, addTufts, armLen) {
      var n = edgePts.length - 1;
      var elbowIdx = Math.round(n * 0.42);
      var wristIdx = Math.round(n * 0.74);
      var doElbow = addTufts && armLen > 46;
      var doWrist = addTufts && armLen > 72;

      if (startAtZero) {
        for (var i = 1; i <= n; i++) {
          var prev = edgePts[i - 1];
          var cur = edgePts[i];
          if ((doElbow && i === elbowIdx) || (doWrist && i === wristIdx)) {
            var tuftH = i === elbowIdx ? 5.0 : 4.1;
            var tVec = tangents[i];
            var nVec = normals[i];
            var tipX = prev.x + (cur.x - prev.x) * 0.48 + nVec.x * sideMult * tuftH - tVec.x * (tuftH * 0.72);
            var tipY = prev.y + (cur.y - prev.y) * 0.48 + nVec.y * sideMult * tuftH - tVec.y * (tuftH * 0.72);
            var ctrl1X = prev.x + (cur.x - prev.x) * 0.15 + nVec.x * sideMult * (tuftH * 0.72);
            var ctrl1Y = prev.y + (cur.y - prev.y) * 0.15 + nVec.y * sideMult * (tuftH * 0.72);
            var ctrl2X = prev.x + (cur.x - prev.x) * 0.85 + nVec.x * sideMult * (tuftH * 0.25);
            var ctrl2Y = prev.y + (cur.y - prev.y) * 0.85 + nVec.y * sideMult * (tuftH * 0.25);
            g.quadraticCurveTo(ctrl1X, ctrl1Y, tipX, tipY);
            g.quadraticCurveTo(ctrl2X, ctrl2Y, cur.x, cur.y);
          } else {
            g.lineTo(cur.x, cur.y);
          }
        }
      } else {
        for (var j = n - 1; j >= 0; j--) {
          var prevR = edgePts[j + 1];
          var curR = edgePts[j];
          if ((doElbow && j === elbowIdx - 1) || (doWrist && j === wristIdx - 1)) {
            var tuftHR = j === elbowIdx - 1 ? 5.0 : 4.1;
            var tVecR = tangents[j + 1];
            var nVecR = normals[j + 1];
            var tipXR = curR.x + (prevR.x - curR.x) * 0.48 + nVecR.x * sideMult * tuftHR - tVecR.x * (tuftHR * 0.72);
            var tipYR = curR.y + (prevR.y - curR.y) * 0.48 + nVecR.y * sideMult * tuftHR - tVecR.y * (tuftHR * 0.72);
            g.quadraticCurveTo(
              curR.x + (prevR.x - curR.x) * 0.85 + nVecR.x * sideMult * (tuftHR * 0.25),
              curR.y + (prevR.y - curR.y) * 0.85 + nVecR.y * sideMult * (tuftHR * 0.25),
              tipXR,
              tipYR,
            );
            g.quadraticCurveTo(
              curR.x + (prevR.x - curR.x) * 0.15 + nVecR.x * sideMult * (tuftHR * 0.72),
              curR.y + (prevR.y - curR.y) * 0.15 + nVecR.y * sideMult * (tuftHR * 0.72),
              curR.x,
              curR.y,
            );
          } else {
            g.lineTo(curR.x, curR.y);
          }
        }
      }
    }

    function traceForearmRibbonPath(g, geom, addTufts, armLen) {
      var n = geom.pts.length - 1;
      g.beginPath();
      g.moveTo(geom.left[0].x, geom.left[0].y);
      traceEdgeWithOptionalTufts(
        g,
        geom.left,
        geom.tangents,
        geom.normals,
        1,
        true,
        addTufts && geom.outerIsLeft,
        armLen,
      );
      // Rounded wrist cap tucking smoothly into paw palm
      var endPt = geom.pts[n];
      var endT = geom.tangents[n];
      var endW = geom.widths[n];
      g.quadraticCurveTo(
        endPt.x + endT.x * (endW * 0.48),
        endPt.y + endT.y * (endW * 0.48),
        geom.right[n].x,
        geom.right[n].y,
      );
      traceEdgeWithOptionalTufts(
        g,
        geom.right,
        geom.tangents,
        geom.normals,
        -1,
        false,
        addTufts && !geom.outerIsLeft,
        armLen,
      );
      // Rounded shoulder anchor cap inside avatar
      var startPt = geom.pts[0];
      var startT = geom.tangents[0];
      var startW = geom.widths[0];
      g.quadraticCurveTo(
        startPt.x - startT.x * (startW * 0.42),
        startPt.y - startT.y * (startW * 0.42),
        geom.left[0].x,
        geom.left[0].y,
      );
      g.closePath();
    }

    function traceScallopedPawPath(g, R, closeBack) {
      // Unified plush 3-lobe scalloped kitten paw (center toe + two snug flanking toes)
      g.beginPath();
      g.moveTo(-0.68 * R, -0.56 * R);
      // Upper palm -> outer contour of left flanking toe -> front dome -> upper scallop dip
      g.bezierCurveTo(-0.34 * R, -0.75 * R, 0.08 * R, -0.87 * R, 0.44 * R, -0.80 * R);
      g.bezierCurveTo(0.76 * R, -0.75 * R, 0.94 * R, -0.56 * R, 0.87 * R, -0.37 * R);
      g.quadraticCurveTo(0.83 * R, -0.30 * R, 0.72 * R, -0.27 * R);
      // Proud chubby center toe dome
      g.bezierCurveTo(0.93 * R, -0.34 * R, 1.16 * R, -0.20 * R, 1.16 * R, 0);
      g.bezierCurveTo(1.16 * R, 0.20 * R, 0.93 * R, 0.34 * R, 0.72 * R, 0.27 * R);
      // Lower scallop dip -> right flanking toe dome -> lower palm -> bottom wrist
      g.quadraticCurveTo(0.83 * R, 0.30 * R, 0.87 * R, 0.37 * R);
      g.bezierCurveTo(0.94 * R, 0.56 * R, 0.76 * R, 0.75 * R, 0.44 * R, 0.80 * R);
      g.bezierCurveTo(0.08 * R, 0.87 * R, -0.34 * R, 0.75 * R, -0.68 * R, 0.56 * R);
      if (closeBack) {
        g.quadraticCurveTo(-0.92 * R, 0, -0.68 * R, -0.56 * R);
        g.closePath();
      }
    }

    function traceHeartPalmPad(g, cx, cy, rx, ry) {
      g.beginPath();
      g.moveTo(cx + rx * 0.88, cy);
      g.bezierCurveTo(
        cx + rx * 0.86, cy - ry * 0.62,
        cx + rx * 0.10, cy - ry * 1.08,
        cx - rx * 0.46, cy - ry * 0.84,
      );
      g.bezierCurveTo(
        cx - rx * 0.92, cy - ry * 0.64,
        cx - rx * 0.82, cy - ry * 0.08,
        cx - rx * 0.36, cy,
      );
      g.bezierCurveTo(
        cx - rx * 0.82, cy + ry * 0.08,
        cx - rx * 0.92, cy + ry * 0.64,
        cx - rx * 0.46, cy + ry * 0.84,
      );
      g.bezierCurveTo(
        cx + rx * 0.10, cy + ry * 1.08,
        cx + rx * 0.86, cy + ry * 0.62,
        cx + rx * 0.88, cy,
      );
      g.closePath();
    }

    function drawScallopedKittenPaw(g, cx, cy, angle, R, squash, beanPeek, palette, isSmear) {
      g.save();
      g.translate(cx, cy);
      g.rotate(angle);
      // Squash on tap impact, subtle foreshortened curl when lifting to reveal toe beans
      var sx = 1 + squash * 0.55 - beanPeek * 0.08;
      var sy = 1 + squash * 0.88 + beanPeek * 0.04;
      g.scale(sx, sy);

      // Rotate world studio key light (-0.65, -0.76) into local paw coordinates
      var cosA = Math.cos(angle);
      var sinA = Math.sin(angle);
      var lx = -0.65 * cosA + -0.76 * sinA;
      var ly = 0.65 * sinA + -0.76 * cosA;

      traceScallopedPawPath(g, R, true);

      if (isSmear) {
        g.fillStyle = palette.pawBase;
        g.fill();
        g.restore();
        return;
      }

      // 1) Volumetric 3D plush radial fur gradient
      var pawGrad = g.createRadialGradient(
        lx * 0.32 * R,
        ly * 0.32 * R,
        R * 0.12,
        0.08 * R,
        0,
        R * 1.28,
      );
      pawGrad.addColorStop(0, palette.pawLight);
      pawGrad.addColorStop(0.54, palette.pawBase);
      pawGrad.addColorStop(1, palette.pawShadow);
      g.fillStyle = pawGrad;
      g.fill();

      // 2) Clipped interior details (seal-point tips, pillowy toe shading, specular sheens, toe beans)
      g.save();
      traceScallopedPawPath(g, R, true);
      g.clip();

      // Ragdoll / Siamese delicate cocoa/slate seal-point paw tips
      if (palette.pattern === 'point' && palette.pointTip) {
        var ptGrad = g.createLinearGradient(-0.35 * R, 0, 1.16 * R, 0);
        ptGrad.addColorStop(0, 'rgba(0,0,0,0)');
        ptGrad.addColorStop(0.24, 'rgba(0,0,0,0)');
        ptGrad.addColorStop(0.64, mixHex(palette.pawBase, palette.pointTip, 0.72));
        ptGrad.addColorStop(1, palette.pointTip);
        g.fillStyle = ptGrad;
        g.fillRect(-R, -R, R * 2.4, R * 2);
      }

      // Soft ambient shadow along the shadowed lower-rear rim of the palm
      var bellyGrad = g.createLinearGradient(
        lx * R,
        ly * R,
        -lx * R,
        -ly * R,
      );
      bellyGrad.addColorStop(0, 'rgba(255,255,255,0)');
      bellyGrad.addColorStop(0.62, 'rgba(0,0,0,0)');
      bellyGrad.addColorStop(1, palette.pawDark ? 'rgba(0,0,0,0.34)' : 'rgba(92, 62, 38, 0.16)');
      g.fillStyle = bellyGrad;
      g.fillRect(-R * 1.2, -R * 1.2, R * 2.6, R * 2.4);

      // Subtle plush back-of-paw silk sheen
      g.fillStyle = palette.pawDark ? 'rgba(255, 255, 255, 0.12)' : 'rgba(255, 255, 255, 0.36)';
      g.beginPath();
      g.ellipse(-0.08 * R + lx * 0.14 * R, ly * 0.22 * R, 0.42 * R, 0.25 * R, 0.18 * ly, 0, Math.PI * 2);
      g.fill();

      // Individual delicate specular fur sheens on each of the 3 plush toe crowns
      var toeSheens = [
        { x: 0.46 * R, y: -0.50 * R, rx: 0.22 * R, ry: 0.11 * R, rot: -0.22 },
        { x: 0.72 * R, y: -0.02 * R, rx: 0.25 * R, ry: 0.12 * R, rot: 0 },
        { x: 0.46 * R, y: 0.48 * R, rx: 0.22 * R, ry: 0.11 * R, rot: 0.22 },
      ];
      g.fillStyle = palette.pawDark ? 'rgba(240, 245, 255, 0.14)' : 'rgba(255, 255, 255, 0.44)';
      for (var ti = 0; ti < toeSheens.length; ti++) {
        var ts = toeSheens[ti];
        g.beginPath();
        g.ellipse(ts.x + lx * 0.06 * R, ts.y + ly * 0.06 * R, ts.rx, ts.ry, ts.rot, 0, Math.PI * 2);
        g.fill();
      }

      // Subtle rim bounce light along front toe domes for velvet-dark coats
      if (palette.pawDark) {
        traceScallopedPawPath(g, R * 0.94, false);
        g.strokeStyle = palette.pawRim;
        g.lineWidth = 1.1;
        g.stroke();
      }

      // Velvety pink/berry toe beans (1 heart-shaped palm pad + 3 tiny oval toe pads) peeking on lift-off!
      if (beanPeek > 0.04) {
        var beanAlpha = clampNum(beanPeek * 0.96, 0, 0.96);
        g.save();
        g.globalAlpha = beanAlpha;

        // Soft warm cushioned sole tint behind the beans
        var soleGrad = g.createRadialGradient(0.24 * R, 0, 0.08 * R, 0.24 * R, 0, 0.88 * R);
        soleGrad.addColorStop(0, palette.pawDark ? 'rgba(255, 200, 218, 0.14)' : 'rgba(190, 128, 128, 0.10)');
        soleGrad.addColorStop(1, 'rgba(0,0,0,0)');
        g.fillStyle = soleGrad;
        g.beginPath();
        g.arc(0.24 * R, 0, 0.88 * R, 0, Math.PI * 2);
        g.fill();

        // 1) Heart-shaped metacarpal palm pad
        var palmCx = 0.02 * R;
        var palmRx = 0.27 * R;
        var palmRy = 0.28 * R;
        var palmGrad = g.createRadialGradient(
          palmCx - 0.07 * R,
          -0.07 * R,
          0.03 * R,
          palmCx,
          0,
          0.33 * R,
        );
        palmGrad.addColorStop(0, palette.padLight);
        palmGrad.addColorStop(0.55, palette.pad);
        palmGrad.addColorStop(1, palette.padDeep);
        traceHeartPalmPad(g, palmCx, 0, palmRx, palmRy);
        g.fillStyle = palmGrad;
        g.fill();
        g.strokeStyle = palette.padDeep;
        g.lineWidth = 0.75;
        g.stroke();

        // Tiny glossy cushion dot on palm pad
        g.fillStyle = 'rgba(255, 255, 255, 0.56)';
        g.beginPath();
        g.ellipse(palmCx + 0.04 * R, -0.07 * R, 0.08 * R, 0.045 * R, -0.25, 0, Math.PI * 2);
        g.fill();

        // 2) Three tiny oval toe beans nestled inside each scalloped toe
        var toeBeans = [
          { x: 0.50 * R, y: -0.49 * R, rx: 0.175 * R, ry: 0.12 * R, rot: -0.24 },
          { x: 0.74 * R, y: 0, rx: 0.195 * R, ry: 0.132 * R, rot: 0 },
          { x: 0.50 * R, y: 0.49 * R, rx: 0.175 * R, ry: 0.12 * R, rot: 0.24 },
        ];
        for (var bi = 0; bi < toeBeans.length; bi++) {
          var tb = toeBeans[bi];
          var tbGrad = g.createRadialGradient(
            tb.x - 0.04 * R,
            tb.y - 0.04 * R,
            0.02 * R,
            tb.x,
            tb.y,
            tb.rx * 1.15,
          );
          tbGrad.addColorStop(0, palette.padLight);
          tbGrad.addColorStop(0.58, palette.pad);
          tbGrad.addColorStop(1, palette.padDeep);
          g.beginPath();
          g.ellipse(tb.x, tb.y, tb.rx, tb.ry, tb.rot, 0, Math.PI * 2);
          g.fillStyle = tbGrad;
          g.fill();
          g.strokeStyle = palette.padDeep;
          g.lineWidth = 0.65;
          g.stroke();

          g.fillStyle = 'rgba(255, 255, 255, 0.55)';
          g.beginPath();
          g.ellipse(tb.x - 0.02 * R, tb.y - 0.03 * R, tb.rx * 0.34, tb.ry * 0.28, tb.rot, 0, Math.PI * 2);
          g.fill();
        }
        g.restore();
      }
      g.restore(); // end paw interior clip

      // 3) Crisp scalloped kitten paw outer contour (open smoothly at the wrist join)
      traceScallopedPawPath(g, R, false);
      g.strokeStyle = palette.outlinePaw;
      g.lineWidth = 1.55;
      g.lineCap = 'round';
      g.lineJoin = 'round';
      g.stroke();

      // 4) Crisp tapered inner toe-cleft curves with soft pillowy dimple shading
      var cleftSign = [-1, 1];
      for (var ci = 0; ci < 2; ci++) {
        var sg = cleftSign[ci];
        // Soft shadow beside cleft
        g.strokeStyle = palette.cleftShadow;
        g.lineWidth = 2.6;
        g.lineCap = 'round';
        g.beginPath();
        g.moveTo(0.72 * R, sg * 0.27 * R);
        g.quadraticCurveTo(0.50 * R, sg * 0.25 * R, 0.30 * R, sg * 0.21 * R);
        g.stroke();

        // Crisp tapered inner toe-cleft silhouette (filled micro-taper so tip is needle-fine!)
        g.fillStyle = palette.cleft;
        g.beginPath();
        g.moveTo(0.75 * R, sg * (0.27 * R + 0.9));
        g.quadraticCurveTo(0.52 * R, sg * (0.25 * R + 0.55), 0.27 * R, sg * 0.20 * R);
        g.quadraticCurveTo(0.52 * R, sg * (0.25 * R - 0.55), 0.75 * R, sg * (0.27 * R - 0.9));
        g.closePath();
        g.fill();
      }

      g.restore();
    }

    function drawForearmLayer(g, geom, palette, armLen, isSmear) {
      var n = geom.pts.length - 1;
      var mid = Math.floor(n * 0.5);
      var midPt = geom.pts[mid];
      var midN = geom.normals[mid];
      var midW = geom.widths[mid];

      // Orient cross-axis cylindrical gradient so lit ridge faces upper-left studio light
      var lightDot = midN.x * -0.65 + midN.y * -0.76;
      var litSign = lightDot >= 0 ? 1 : -1;
      var gx0 = midPt.x + midN.x * litSign * midW * 1.15;
      var gy0 = midPt.y + midN.y * litSign * midW * 1.15;
      var gx1 = midPt.x - midN.x * litSign * midW * 1.15;
      var gy1 = midPt.y - midN.y * litSign * midW * 1.15;

      traceForearmRibbonPath(g, geom, !isSmear, armLen);

      if (isSmear) {
        g.fillStyle = palette.cuffMode === 'hoodie' && palette.cuffColor ? palette.cuffColor : palette.armBase;
        g.fill();
        return;
      }

      // Base cylindrical 3D shaded fur fill
      var armGrad = g.createLinearGradient(gx0, gy0, gx1, gy1);
      armGrad.addColorStop(0.0, palette.armShadow);
      armGrad.addColorStop(0.26, palette.armLight);
      armGrad.addColorStop(0.58, palette.armBase);
      armGrad.addColorStop(0.88, palette.armShadow);
      armGrad.addColorStop(1.0, palette.armDeep);
      g.fillStyle = armGrad;
      g.fill();

      // Clipped forearm patterns, cuffs, stripes & specular fur rim
      g.save();
      traceForearmRibbonPath(g, geom, true, armLen);
      g.clip();

      // 1) Orange-tabby soft warm curved cuff stripes + creamy wrist sock blend
      if (palette.pattern === 'tabby' && palette.stripe && armLen > 24) {
        var stripeFracs = [0.26, 0.48, 0.68];
        for (var si = 0; si < stripeFracs.length; si++) {
          var sIdx = Math.max(1, Math.min(n - 1, Math.round(n * stripeFracs[si])));
          var sp = geom.pts[sIdx];
          var st = geom.tangents[sIdx];
          var sn = geom.normals[sIdx];
          var sw = geom.widths[sIdx] * 1.15;
          var bandThick = Math.max(4.0, sw * 0.42);

          // Soft painterly tiger-tabby band with gentle tapered tips
          var stGrad = g.createLinearGradient(
            sp.x + sn.x * sw,
            sp.y + sn.y * sw,
            sp.x - sn.x * sw,
            sp.y - sn.y * sw,
          );
          stGrad.addColorStop(0.0, 'rgba(180, 83, 18, 0.12)');
          stGrad.addColorStop(0.24, palette.stripe);
          stGrad.addColorStop(0.76, palette.stripe);
          stGrad.addColorStop(1.0, 'rgba(180, 83, 18, 0.12)');

          g.fillStyle = stGrad;
          g.globalAlpha = 0.62;
          g.beginPath();
          g.moveTo(sp.x + sn.x * sw - st.x * (bandThick * 0.35), sp.y + sn.y * sw - st.y * (bandThick * 0.35));
          g.quadraticCurveTo(
            sp.x + st.x * (bandThick * 1.1),
            sp.y + st.y * (bandThick * 1.1),
            sp.x - sn.x * sw - st.x * (bandThick * 0.35),
            sp.y - sn.y * sw - st.y * (bandThick * 0.35),
          );
          g.lineTo(sp.x - sn.x * sw + st.x * (bandThick * 0.35), sp.y - sn.y * sw + st.y * (bandThick * 0.35));
          g.quadraticCurveTo(
            sp.x + st.x * (bandThick * 1.85),
            sp.y + st.y * (bandThick * 1.85),
            sp.x + sn.x * sw + st.x * (bandThick * 0.35),
            sp.y + sn.y * sw + st.y * (bandThick * 0.35),
          );
          g.closePath();
          g.fill();
        }
        g.globalAlpha = 1;

        // Soft warm creamy wrist fade into the mitten paw
        var tabStart = geom.pts[Math.round(n * 0.72)];
        var tabEnd = geom.pts[n];
        var tabGrad = g.createLinearGradient(tabStart.x, tabStart.y, tabEnd.x, tabEnd.y);
        tabGrad.addColorStop(0, 'rgba(250, 224, 186, 0)');
        tabGrad.addColorStop(1, 'rgba(250, 224, 186, 0.92)');
        g.fillStyle = tabGrad;
        g.fillRect(
          Math.min(tabStart.x, tabEnd.x) - 42,
          Math.min(tabStart.y, tabEnd.y) - 42,
          Math.abs(tabEnd.x - tabStart.x) + 84,
          Math.abs(tabEnd.y - tabStart.y) + 84,
        );
      }

      // 2) Calico organic warm ginger + soft charcoal patches
      if (palette.pattern === 'calico' && armLen > 22) {
        var pIdx1 = Math.max(1, Math.min(n - 1, Math.round(n * 0.36)));
        var p1 = geom.pts[pIdx1];
        var n1 = geom.normals[pIdx1];
        var w1 = geom.widths[pIdx1];
        g.fillStyle = palette.patchA || '#ea9446';
        g.beginPath();
        g.ellipse(
          p1.x + n1.x * w1 * 0.45,
          p1.y + n1.y * w1 * 0.45,
          w1 * 1.15,
          w1 * 0.78,
          Math.atan2(geom.tangents[pIdx1].y, geom.tangents[pIdx1].x),
          0,
          Math.PI * 2,
        );
        g.fill();

        var pIdx2 = Math.max(1, Math.min(n - 1, Math.round(n * 0.68)));
        var p2 = geom.pts[pIdx2];
        var n2 = geom.normals[pIdx2];
        var w2 = geom.widths[pIdx2];
        g.fillStyle = palette.patchB || '#3e3835';
        g.beginPath();
        g.ellipse(
          p2.x - n2.x * w2 * 0.52,
          p2.y - n2.y * w2 * 0.52,
          w2 * 0.96,
          w2 * 0.66,
          Math.atan2(geom.tangents[pIdx2].y, geom.tangents[pIdx2].x),
          0,
          Math.PI * 2,
        );
        g.fill();
      }

      // 3) Ragdoll / Siamese gentle wrist shading into seal-point tips
      if (palette.pattern === 'point' && palette.pointTip && armLen > 22) {
        var wStart = geom.pts[Math.round(n * 0.58)];
        var wEnd = geom.pts[n];
        var pGrad = g.createLinearGradient(wStart.x, wStart.y, wEnd.x, wEnd.y);
        pGrad.addColorStop(0, 'rgba(0,0,0,0)');
        pGrad.addColorStop(1, mixHex(palette.armBase, palette.pointTip, 0.38));
        g.fillStyle = pGrad;
        g.fillRect(
          Math.min(wStart.x, wEnd.x) - 36,
          Math.min(wStart.y, wEnd.y) - 36,
          Math.abs(wEnd.x - wStart.x) + 72,
          Math.abs(wEnd.y - wStart.y) + 72,
        );
      }

      // 4) Tuxedo snowy-white mitten sock transition at the wrist
      if (palette.cuffMode === 'tuxedo' && armLen > 18) {
        var sockIdx = Math.max(1, Math.min(n - 1, Math.round(n * 0.80)));
        var skPt = geom.pts[sockIdx];
        var skEnd = geom.pts[n];
        var skT = geom.tangents[sockIdx];
        var skN = geom.normals[sockIdx];
        var skW = geom.widths[sockIdx] * 1.2;

        g.fillStyle = palette.pawBase;
        g.beginPath();
        g.moveTo(skPt.x + skN.x * skW, skPt.y + skN.y * skW);
        // Cute scalloped fur-sock edge
        g.quadraticCurveTo(
          skPt.x + skN.x * (skW * 0.45) - skT.x * 3.2,
          skPt.y + skN.y * (skW * 0.45) - skT.y * 3.2,
          skPt.x + skT.x * 1.4,
          skPt.y + skT.y * 1.4,
        );
        g.quadraticCurveTo(
          skPt.x - skN.x * (skW * 0.45) - skT.x * 3.2,
          skPt.y - skN.y * (skW * 0.45) - skT.y * 3.2,
          skPt.x - skN.x * skW,
          skPt.y - skN.y * skW,
        );
        g.lineTo(skEnd.x - skN.x * skW * 1.3 + skT.x * 16, skEnd.y - skN.y * skW * 1.3 + skT.y * 16);
        g.lineTo(skEnd.x + skN.x * skW * 1.3 + skT.x * 16, skEnd.y + skN.y * skW * 1.3 + skT.y * 16);
        g.closePath();
        g.fill();
      }

      // 5) Sampled custom hoodie / sweater sleeve + cute plush ribbed cuff band!
      if (palette.cuffMode === 'hoodie' && palette.cuffColor && armLen > 24) {
        var cuffIdx = Math.max(2, Math.min(n - 2, Math.round(n * 0.60)));
        var cfPt = geom.pts[cuffIdx];
        var cfT = geom.tangents[cuffIdx];
        var cfN = geom.normals[cuffIdx];
        var cfW = geom.widths[cuffIdx] * 1.2;

        // Upper hoodie sleeve body (0 .. cuffIdx)
        var sleeveGrad = g.createLinearGradient(gx0, gy0, gx1, gy1);
        sleeveGrad.addColorStop(0.0, palette.cuffShadow);
        sleeveGrad.addColorStop(0.28, palette.cuffLight);
        sleeveGrad.addColorStop(0.60, palette.cuffColor);
        sleeveGrad.addColorStop(1.0, palette.cuffShadow);

        g.fillStyle = sleeveGrad;
        g.beginPath();
        g.moveTo(geom.left[0].x, geom.left[0].y);
        for (var s1 = 1; s1 <= cuffIdx; s1++) {
          g.lineTo(geom.left[s1].x, geom.left[s1].y);
        }
        g.quadraticCurveTo(
          cfPt.x + cfT.x * 5.0,
          cfPt.y + cfT.y * 5.0,
          geom.right[cuffIdx].x,
          geom.right[cuffIdx].y,
        );
        for (var s2 = cuffIdx - 1; s2 >= 0; s2--) {
          g.lineTo(geom.right[s2].x, geom.right[s2].y);
        }
        g.closePath();
        g.fill();

        // Soft cast shadow from sleeve cuff onto the fur wrist right below it
        g.strokeStyle = 'rgba(42, 24, 18, 0.26)';
        g.lineWidth = 4.0;
        g.beginPath();
        g.moveTo(cfPt.x + cfN.x * cfW + cfT.x * 3.0, cfPt.y + cfN.y * cfW + cfT.y * 3.0);
        g.quadraticCurveTo(
          cfPt.x + cfT.x * 8.0,
          cfPt.y + cfT.y * 8.0,
          cfPt.x - cfN.x * cfW + cfT.x * 3.0,
          cfPt.y - cfN.y * cfW + cfT.y * 3.0,
        );
        g.stroke();

        // Cute plush ribbed cuff band with cozy knit stitches
        g.strokeStyle = palette.cuffLight;
        g.lineWidth = 7.4;
        g.lineCap = 'round';
        g.beginPath();
        g.moveTo(cfPt.x + cfN.x * cfW - cfT.x * 1.2, cfPt.y + cfN.y * cfW - cfT.y * 1.2);
        g.quadraticCurveTo(
          cfPt.x + cfT.x * 4.0,
          cfPt.y + cfT.y * 4.0,
          cfPt.x - cfN.x * cfW - cfT.x * 1.2,
          cfPt.y - cfN.y * cfW - cfT.y * 1.2,
        );
        g.stroke();

        // Delicate ribbed knit stitch lines along the cuff band
        g.strokeStyle = palette.cuffShadow;
        g.lineWidth = 1.05;
        g.globalAlpha = 0.55;
        for (var rk = -3; rk <= 3; rk++) {
          var rf = rk * 0.24;
          var rx0 = cfPt.x + cfN.x * (cfW * rf) - cfT.x * 3.2;
          var ry0 = cfPt.y + cfN.y * (cfW * rf) - cfT.y * 3.2;
          g.beginPath();
          g.moveTo(rx0, ry0);
          g.lineTo(rx0 + cfT.x * 5.2, ry0 + cfT.y * 5.2);
          g.stroke();
        }
        g.globalAlpha = 1;

        g.strokeStyle = palette.cuffOutline;
        g.lineWidth = 1.3;
        g.beginPath();
        g.moveTo(cfPt.x + cfN.x * cfW + cfT.x * 1.8, cfPt.y + cfN.y * cfW + cfT.y * 1.8);
        g.quadraticCurveTo(
          cfPt.x + cfT.x * 6.8,
          cfPt.y + cfT.y * 6.8,
          cfPt.x - cfN.x * cfW + cfT.x * 1.8,
          cfPt.y - cfN.y * cfW + cfT.y * 1.8,
        );
        g.stroke();
      }

      // Subtle glossy highlight along the lit outer edge of the forearm
      var litEdge = litSign > 0 ? geom.left : geom.right;
      g.strokeStyle = palette.armRim;
      g.lineWidth = 1.6;
      g.lineCap = 'round';
      g.beginPath();
      for (var ri = 1; ri <= n - 1; ri++) {
        var rpx = litEdge[ri].x - geom.normals[ri].x * litSign * 2.0;
        var rpy = litEdge[ri].y - geom.normals[ri].y * litSign * 2.0;
        if (ri === 1) g.moveTo(rpx, rpy);
        else g.lineTo(rpx, rpy);
      }
      g.stroke();

      g.restore(); // end forearm clip

      // Crisp soft illustrated forearm contour (both sides including 2 cute outer fur-tufts)
      g.strokeStyle = palette.outlineArm;
      g.lineWidth = 1.45;
      g.lineCap = 'round';
      g.lineJoin = 'round';
      g.beginPath();
      g.moveTo(geom.left[0].x, geom.left[0].y);
      traceEdgeWithOptionalTufts(
        g,
        geom.left,
        geom.tangents,
        geom.normals,
        1,
        true,
        geom.outerIsLeft,
        armLen,
      );
      g.moveTo(geom.right[n].x, geom.right[n].y);
      traceEdgeWithOptionalTufts(
        g,
        geom.right,
        geom.tangents,
        geom.normals,
        -1,
        false,
        !geom.outerIsLeft,
        armLen,
      );
      g.stroke();
    }

    function applyShoulderFeatherMask(g, sx, sy, angle, fadeLen) {
      g.save();
      g.globalAlpha = 1;
      g.globalCompositeOperation = 'destination-out';
      g.translate(sx, sy);
      g.rotate(angle);
      var grad = g.createLinearGradient(-32, 0, fadeLen, 0);
      grad.addColorStop(0, 'rgba(0, 0, 0, 1)');
      grad.addColorStop(0.42, 'rgba(0, 0, 0, 0.94)');
      grad.addColorStop(0.72, 'rgba(0, 0, 0, 0.36)');
      grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
      g.fillStyle = grad;
      g.fillRect(-48, -76, 48 + fadeLen, 152);
      g.restore();
    }

    function drawStudioCatPaw(
      g,
      tx,
      ty,
      fromX,
      fromY,
      step,
      slide,
      liftPx,
      squash,
      beanPeek,
      palette,
      pawR,
      isSelf,
      alpha,
      carriedStone,
    ) {
      if (alpha <= 0.01) return;

      var fwdX = -fromX;
      var fwdY = -fromY;
      var pawAngle = Math.atan2(fwdY, fwdX);
      var groundX = tx + fromX * slide;
      var groundY = ty + fromY * slide;
      var armLen = clampNum(step * 3.8, 86, 120);
      var sideSign = isSelf ? 1 : -1;

      // Paw palm sits behind the stone intersection so the 3 plush front toes rest snugly over the stone
      var pawLead = pawR * 0.86;
      var pressDip = squash * 6.0;
      var pawCx = groundX + fromX * pawLead;
      var pawCy = groundY + fromY * pawLead - liftPx + pressDip;

      // Short natural local forearm curving gently into the wrist along the exact entry vector
      var wristDist = pawR * 1.32;
      var q3 = { x: groundX + fromX * wristDist, y: groundY + fromY * wristDist };
      var q0 = { x: q3.x + fromX * armLen, y: q3.y + fromY * armLen };
      var nx = -fwdY;
      var ny = fwdX;
      var bow = armLen * 0.065;
      var q1 = {
        x: q0.x + fwdX * (armLen * 0.36) + nx * bow,
        y: q0.y + fwdY * (armLen * 0.36) + ny * bow,
      };
      var q2 = {
        x: q3.x + fromX * (armLen * 0.28),
        y: q3.y + fromY * (armLen * 0.28),
      };
      var shoulderW = pawR * 0.80;
      var wristW = pawR * 0.56;
      var liftNorm = clampNum(liftPx / 22, 0, 1);
      var fadeLen = armLen * 0.30;

      // 1) Dynamic grounded cast shadow beneath forearm and 3-lobe paw (tightens as liftPx -> 0)
      g.save();
      g.globalAlpha = alpha;
      var shAlpha = clampNum(0.24 - liftNorm * 0.11, 0.10, 0.25);
      g.fillStyle = 'rgba(38, 22, 8, ' + shAlpha.toFixed(3) + ')';
      var shGeom = buildArmSplinePoints(
        q0,
        q1,
        q2,
        q3,
        14,
        shoulderW,
        wristW,
        liftPx,
        0,
        true,
        sideSign,
      );
      traceForearmRibbonPath(g, shGeom, false, armLen);
      g.fill();

      g.save();
      g.translate(
        groundX + fromX * pawLead + 2.6 + liftPx * 0.34,
        groundY + fromY * pawLead + 4.0 + liftPx * 0.52,
      );
      g.rotate(pawAngle);
      g.scale(1.03 + squash * 0.36, 1.03 + squash * 0.52);
      traceScallopedPawPath(g, pawR, true);
      g.fill();
      g.restore();
      g.restore();

      // Softly dissolve shadow shoulder end
      applyShoulderFeatherMask(
        g,
        q0.x + 2.6 + liftPx * 0.34,
        q0.y + 4.0 + liftPx * 0.52,
        pawAngle,
        fadeLen,
      );

      g.save();
      g.globalAlpha = alpha;

      // 2) Carried glossy 3D Go stone right beneath front toes during Phase 1
      if (carriedStone) {
        drawStoneAt(
          g,
          groundX,
          groundY - liftPx,
          carriedStone.stoneR,
          carriedStone.color,
          liftPx > 2,
        );
      }

      // 3) Curved 3D-shaded plush forearm
      var armGeom = buildArmSplinePoints(
        q0,
        q1,
        q2,
        q3,
        18,
        shoulderW,
        wristW,
        liftPx,
        pressDip,
        false,
        sideSign,
      );
      drawForearmLayer(g, armGeom, palette, armLen, false);

      // 4) Studio-grade 3-lobe scalloped kitten paw
      drawScallopedKittenPaw(g, pawCx, pawCy, pawAngle, pawR, squash, beanPeek, palette, false);

      g.restore();

      // 5) Soft cuff / shoulder vignette fade at the forearm shoulder end
      applyShoulderFeatherMask(g, q0.x, q0.y - liftPx * 1.14, pawAngle, fadeLen);
    }

    function syncPawOverlaySize() {
      if (!pawOverlayCanvas) return null;
      var dpr = Math.min(window.devicePixelRatio || 1, 2);
      var rect = pawOverlayCanvas.getBoundingClientRect();
      var vw = Math.max(1, Math.round(rect.width || window.innerWidth || 540));
      var vh = Math.max(1, Math.round(rect.height || window.innerHeight || 540));
      var pw = Math.round(vw * dpr);
      var ph = Math.round(vh * dpr);
      if (pawOverlayCanvas.width !== pw || pawOverlayCanvas.height !== ph) {
        pawOverlayCanvas.width = pw;
        pawOverlayCanvas.height = ph;
      }
      return { dpr: dpr, width: vw, height: vh };
    }

    function clearPawOverlay() {
      if (pawOverlayCanvas && pawOverlayCtx) {
        pawOverlayCtx.save();
        pawOverlayCtx.setTransform(1, 0, 0, 1, 0, 0);
        pawOverlayCtx.clearRect(0, 0, pawOverlayCanvas.width, pawOverlayCanvas.height);
        pawOverlayCtx.restore();
      }
      pawOverlayDirty = false;
    }

    function scheduleAnimFrame() {
      if (!mounted || privacyPaused || animRafId !== null) return;
      animRafId = window.requestAnimationFrame(function () {
        animRafId = null;
        if (!mounted || privacyPaused) return;
        var frameNow = performance.now();
        drawBoard(frameNow);
        drawPawOverlay(frameNow);
        if (pulseAnim || pawAnim) {
          scheduleAnimFrame();
        }
      });
    }

    function drawPawOverlay(frameNow) {
      if (!pawOverlayCanvas || !pawOverlayCtx) return;
      if (privacyPaused || !pawAnim || !canvas) {
        if (pawOverlayDirty) clearPawOverlay();
        return;
      }

      var nowMs = typeof frameNow === 'number' ? frameNow : performance.now();
      var pElapsed = nowMs - pawAnim.start;
      if (pElapsed >= PAW_TOTAL_MS) {
        pawAnim = null;
        clearPawOverlay();
        return;
      }

      var ov = syncPawOverlaySize();
      if (!ov) return;
      var g = pawOverlayCtx;
      var m = getMetrics();
      var canvasRect = canvas.getBoundingClientRect();
      var step = m.step;
      var stoneR = step * 0.44;
      var pawR = clampNum(step * 0.88, 10.5, 24.0);
      var motionScale = clampNum(step / 20, 0.55, 1.15);

      // Measure target intersection (tx, ty) dynamically in full-window viewport coordinates
      var tx = canvasRect.left + m.pad + pawAnim.c * step;
      var ty = canvasRect.top + m.pad + pawAnim.r * step;

      // Local drop-in entry vector anchored directly to (tx, ty):
      // Self enters from bottom-left (-0.62, +0.78); Peer enters from top-right (+0.62, -0.78).
      var rawFromX = pawAnim.isSelf ? -0.62 : 0.62;
      var rawFromY = pawAnim.isSelf ? 0.78 : -0.78;
      var fromLen = Math.sqrt(rawFromX * rawFromX + rawFromY * rawFromY) || 1;
      var fromX = rawFromX / fromLen;
      var fromY = rawFromY / fromLen;

      // 3-Phase Local Drop-In Physics (0->200ms drop-in, 200->285ms tap hold, 285->500ms lift & dissolve)
      var slide = 0;
      var lift = 0;
      var squash = 0;
      var beanPeek = 0;
      var holdingStone = false;
      var alpha = 1;

      if (pElapsed < PAW_REACH_MS) {
        var u = clampNum(pElapsed / PAW_REACH_MS, 0, 1);
        var easeIn = 1 - Math.pow(1 - u, 3);
        var alphaU = clampNum(u / 0.35, 0, 1);
        alpha = 1 - Math.pow(1 - alphaU, 3);
        slide = 46 * motionScale * (1 - easeIn);
        lift = 22 * motionScale * (1 - easeIn);
        beanPeek = Math.sin(u * Math.PI) * 0.14;
        holdingStone = true;
      } else if (pElapsed < PAW_REACH_MS + PAW_HOLD_MS) {
        var hU = clampNum((pElapsed - PAW_REACH_MS) / PAW_HOLD_MS, 0, 1);
        slide = 0;
        lift = 0;
        alpha = 1;
        squash = Math.sin(hU * Math.PI) * 0.16;
        beanPeek = 0;
      } else {
        var rU = clampNum((pElapsed - PAW_REACH_MS - PAW_HOLD_MS) / PAW_RETRACT_MS, 0, 1);
        var easeBack = rU < 0.5 ? 2 * rU * rU : 1 - Math.pow(-2 * rU + 2, 2) / 2;
        lift = 20 * motionScale * easeBack;
        slide = 30 * motionScale * easeBack;
        alpha = clampNum(1 - easeBack, 0, 1);
        beanPeek = Math.sin(clampNum(rU * 1.15, 0, 1) * Math.PI) * 0.88;
      }
      if (stealthMode) {
        alpha *= 0.52;
      }

      var rawPawUrl = pawAnim.isSelf ? (cfg && cfg.hostPawDataUrl) : (cfg && cfg.peerPawDataUrl);
      var realPawSprite = rawPawUrl ? loadPawSprite(rawPawUrl) : null;
      var useRealPaw = Boolean(
        realPawSprite && realPawSprite.ready && (realPawSprite.featherCanvas || realPawSprite.img),
      );
      var stoneSpec = holdingStone ? { stoneR: stoneR, color: pawAnim.color } : null;

      g.save();
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.clearRect(0, 0, pawOverlayCanvas.width, pawOverlayCanvas.height);
      g.setTransform(ov.dpr, 0, 0, ov.dpr, 0, 0);

      if (useRealPaw) {
        drawRealCharacterPawSprite(
          g,
          tx,
          ty,
          fromX,
          fromY,
          step,
          slide,
          lift,
          squash,
          alpha,
          stoneSpec,
          realPawSprite,
        );
      } else {
        var pawPalette = resolvePawPalette(pawAnim.isSelf);
        drawStudioCatPaw(
          g,
          tx,
          ty,
          fromX,
          fromY,
          step,
          slide,
          lift,
          squash,
          beanPeek,
          pawPalette,
          pawR,
          pawAnim.isSelf,
          alpha,
          stoneSpec,
        );
      }

      g.restore();
      pawOverlayDirty = true;
    }

    // Consent state (undo / rematch)
    var pendingUndoIn = false;
    var pendingUndoOut = false;
    var pendingUndoSeq = -1;
    var pendingRematchIn = false;
    var pendingRematchOut = false;

    // Appearance & moods
    var selfMood = 'normal';
    var peerMood = 'normal';
    var selfMoodTimer = null;
    var peerMoodTimer = null;
    var selfBubbleTimer = null;
    var peerBubbleTimer = null;

    // DOM refs
    var appEl = null;
    var mainAreaEl = null;
    var boardWrapEl = null;
    var sideEl = null;
    var canvas = null;
    var ctx2d = null;
    var selfCardEl = null;
    var peerCardEl = null;
    var selfAvatarEl = null;
    var peerAvatarEl = null;
    var selfNameEl = null;
    var peerNameEl = null;
    var selfRoleEl = null;
    var peerRoleEl = null;
    var selfBubbleEl = null;
    var peerBubbleEl = null;
    var scoreNumEl = null;
    var roundSubEl = null;
    var statusTitleEl = null;
    var statusSubEl = null;
    var compactStatusEl = null;
    var btnUndoEl = null;
    var btnResignEl = null;
    var btnRematchEl = null;
    var btnCoordsEl = null;
    var btnNumsEl = null;
    var chkRenjuEl = null;
    var moveInfoEl = null;
    var consentEl = null;
    var consentTextEl = null;
    var consentOkEl = null;
    var consentNoEl = null;

    function isLiveMode() {
      return Boolean(cfg && typeof cfg.sendRelay === 'function');
    }

    function isWaitingPeer() {
      return Boolean(cfg && cfg.waitingPeer);
    }

    function isHostRole() {
      return !cfg || cfg.role !== 'guest';
    }

    function getSelfColorForRound(rSeq) {
      // Round 1: Host = Black, Guest = White; swaps every rematch!
      var hostIsBlack = rSeq % 2 === 1;
      if (isHostRole()) return hostIsBlack ? BLACK : WHITE;
      return hostIsBlack ? WHITE : BLACK;
    }

    function getPeerColorForRound(rSeq) {
      return oppOf(getSelfColorForRound(rSeq));
    }

    function getSelfColor() {
      return getSelfColorForRound(roundSeq);
    }

    function getPeerColor() {
      return oppOf(getSelfColor());
    }

    function isFreshEmptyState() {
      return roundSeq === 1 && moves.length === 0 && selfScore === 0 && peerScore === 0 && !finished;
    }

    function getCurrentTurn() {
      return moves.length % 2 === 0 ? BLACK : WHITE;
    }

    function getSelfSkin() {
      return resolveDemoCatSkin(cfg && cfg.hostBreed, 'black');
    }

    function getPeerSkin() {
      return resolveDemoCatSkin(cfg && cfg.peerBreed, 'orange-tabby');
    }

    function sendRelay(payload) {
      if (cfg && typeof cfg.sendRelay === 'function') {
        cfg.sendRelay(payload);
      }
    }

    function showAvatarBubble(who, text, ms) {
      var el = who === 'self' ? selfBubbleEl : peerBubbleEl;
      if (!el) return;
      var duration = typeof ms === 'number' ? ms : 2800;
      el.textContent = text;
      el.classList.add('show');
      if (who === 'self') {
        if (selfBubbleTimer !== null) window.clearTimeout(selfBubbleTimer);
        selfBubbleTimer = window.setTimeout(function () {
          selfBubbleTimer = null;
          el.classList.remove('show');
        }, duration);
      } else {
        if (peerBubbleTimer !== null) window.clearTimeout(peerBubbleTimer);
        peerBubbleTimer = window.setTimeout(function () {
          peerBubbleTimer = null;
          el.classList.remove('show');
        }, duration);
      }
    }

    function setMood(who, mood, durationMs) {
      var dur = typeof durationMs === 'number' ? durationMs : 2600;
      if (who === 'self') {
        selfMood = mood;
        if (selfMoodTimer !== null) window.clearTimeout(selfMoodTimer);
        if (mood !== 'normal' && dur > 0) {
          selfMoodTimer = window.setTimeout(function () {
            selfMoodTimer = null;
            selfMood = 'normal';
            renderAvatars();
          }, dur);
        }
      } else {
        peerMood = mood;
        if (peerMoodTimer !== null) window.clearTimeout(peerMoodTimer);
        if (mood !== 'normal' && dur > 0) {
          peerMoodTimer = window.setTimeout(function () {
            peerMoodTimer = null;
            peerMood = 'normal';
            renderAvatars();
          }, dur);
        }
      }
      renderAvatars();
    }

    function renderAvatars() {
      if (cfg && cfg.hostPawDataUrl) loadPawSprite(cfg.hostPawDataUrl);
      if (cfg && cfg.peerPawDataUrl) loadPawSprite(cfg.peerPawDataUrl);
      var applyAvatar = function (el, dataUrl, skin, mood, collar) {
        if (!el) return;
        el.classList.toggle('mood-happy', mood === 'happy');
        el.classList.toggle('mood-surprised', mood === 'surprised');
        if (isSafeImageDataUrl(dataUrl)) {
          samplePortraitPawStyle(dataUrl);
          var existingImg = el.querySelector('img.dg-avatar-photo');
          if (existingImg) {
            if (existingImg.getAttribute('src') !== dataUrl) {
              existingImg.setAttribute('src', dataUrl);
            }
          } else {
            el.textContent = '';
            var img = document.createElement('img');
            img.className = 'dg-avatar-photo';
            img.alt = '';
            img.draggable = false;
            img.src = dataUrl;
            el.appendChild(img);
          }
          return;
        }
        el.innerHTML = buildCatAvatarSvg(skin, mood, collar);
      };
      applyAvatar(selfAvatarEl, cfg && cfg.hostAvatarDataUrl, getSelfSkin(), selfMood, cfg && cfg.hostCollar);
      applyAvatar(peerAvatarEl, cfg && cfg.peerAvatarDataUrl, getPeerSkin(), peerMood, cfg && cfg.peerCollar);
    }

    function renderConsentBar() {
      if (!consentEl || !consentTextEl || !consentOkEl || !consentNoEl) return;
      var peerNick = (cfg && cfg.peerNick) || tr('好友猫', 'Friend Cat');
      if (pendingUndoIn) {
        consentTextEl.textContent = tr('↩️ ' + peerNick + ' 请求悔棋一步，是否同意？', '↩️ ' + peerNick + ' requests an undo. Accept?');
        consentOkEl.textContent = tr('同意悔棋', 'Accept');
        consentNoEl.textContent = tr('拒绝', 'Decline');
        consentEl.classList.remove('hidden');
        return;
      }
      if (pendingRematchIn) {
        consentTextEl.textContent = tr('🔄 ' + peerNick + ' 邀请换先再来一局！', '🔄 ' + peerNick + ' invites you to a rematch!');
        consentOkEl.textContent = tr('再来一局', 'Rematch');
        consentNoEl.textContent = tr('稍等', 'Later');
        consentEl.classList.remove('hidden');
        return;
      }
      consentEl.classList.add('hidden');
    }

    function layoutBoardBox() {
      if (!mainAreaEl || !boardWrapEl) return;
      var hostEl = appEl || document.getElementById('dg-app');
      var explicitW = hostEl && hostEl.style && hostEl.style.width ? parseInt(hostEl.style.width, 10) : 0;
      var explicitH = hostEl && hostEl.style && hostEl.style.height ? parseInt(hostEl.style.height, 10) : 0;
      var vw = explicitW > 0 ? explicitW : (hostEl && hostEl.clientWidth) || window.innerWidth || 540;
      var vh = explicitH > 0 ? explicitH : (hostEl && hostEl.clientHeight) || window.innerHeight || 540;
      var isSmallWin = vw < 430 || vh < 410;
      if (!isSmallWin) {
        userExitedAutoBoardOnly = false;
      }
      var nextBoardOnly = manualBoardOnly || (isSmallWin && !userExitedAutoBoardOnly);
      boardOnlyActive = nextBoardOnly;
      var isWide = !nextBoardOnly && vw >= 475 && vh >= 370;
      var isCompact = !nextBoardOnly && !isWide;
      var isMicro = isCompact && (vw <= 315 || vh <= 365);

      if (hostEl) {
        hostEl.classList.toggle('dg-board-only', nextBoardOnly);
        hostEl.classList.toggle('dg-compact', isCompact);
        hostEl.classList.toggle('dg-micro', isMicro);
      }

      var areaRect = mainAreaEl.getBoundingClientRect();
      var sq;
      if (nextBoardOnly) {
        var boW = Math.max(140, Math.floor(areaRect.width));
        var boH = Math.max(140, Math.floor(areaRect.height));
        sq = Math.max(140, Math.min(boW, boH));
        boardWrapEl.style.width = sq + 'px';
        boardWrapEl.style.height = sq + 'px';
        if (sideEl) {
          sideEl.style.maxHeight = '';
        }
      } else if (isCompact) {
        var sideH = sideEl ? Math.ceil(sideEl.getBoundingClientRect().height || (isMicro ? 22 : 26)) : 24;
        var gapV = isMicro ? 3 : 4;
        var availW = Math.max(144, Math.floor(areaRect.width));
        var availH = Math.max(144, Math.floor(areaRect.height - sideH - gapV));
        sq = Math.max(144, Math.min(availW, availH));
        boardWrapEl.style.width = sq + 'px';
        boardWrapEl.style.height = sq + 'px';
        if (sideEl) {
          sideEl.style.maxHeight = '';
        }
      } else {
        var sideW = sideEl ? Math.ceil(sideEl.getBoundingClientRect().width || 148) : 148;
        var gapH = 10;
        var wideW = Math.max(180, Math.floor(areaRect.width - sideW - gapH));
        var wideH = Math.max(180, Math.floor(areaRect.height));
        sq = Math.max(180, Math.min(wideW, wideH));
        boardWrapEl.style.width = sq + 'px';
        boardWrapEl.style.height = sq + 'px';
        if (sideEl) {
          sideEl.style.maxHeight = Math.max(260, sq) + 'px';
        }
      }
      if (cfg && typeof cfg.onBoardOnlyChange === 'function') {
        cfg.onBoardOnlyChange(nextBoardOnly, isSmallWin);
      }
      syncPawOverlaySize();
      drawBoard();
      drawPawOverlay();
    }

    function setBtnIconLabel(btn, icon, label, titleText) {
      if (!btn) return;
      btn.innerHTML = '<span class="dg-btn-ico">' + icon + '</span><span class="dg-btn-txt">' + label + '</span>';
      if (titleText) btn.title = titleText;
    }

    function renderUi() {
      var selfColor = getSelfColor();
      var peerColor = getPeerColor();
      var turn = getCurrentTurn();
      var waitingPeerNow = isWaitingPeer();
      var isMyTurn = !waitingPeerNow && !finished && turn === selfColor;
      var peerNick = (cfg && cfg.peerNick) || (isLiveMode() || waitingPeerNow ? tr('好友猫', 'Friend Cat') : tr('橘猫 AI 陪练', 'Tabby AI'));
      var lastMv = moves.length > 0 ? moves[moves.length - 1] : null;
      var lastCoord = lastMv ? formatCoord(lastMv.r, lastMv.c) : '';

      if (selfNameEl) selfNameEl.textContent = (cfg && cfg.hostNick) || tr('小黑猫', 'KuroCat');
      if (peerNameEl) peerNameEl.textContent = peerNick;

      if (selfRoleEl) {
        selfRoleEl.innerHTML =
          '<span class="dg-stone-dot ' + (selfColor === BLACK ? 'black' : 'white') + '"></span>' +
          '<span class="dg-prole-txt">' + (selfColor === BLACK ? tr('你执黑', 'You · Black') : tr('你执白', 'You · White')) + '</span>';
      }
      if (peerRoleEl) {
        if (waitingPeerNow) {
          peerRoleEl.innerHTML =
            '<span class="dg-prole-txt">' +
            (cfg && cfg.waitingInvited ? tr('⏳ 等待接受邀请…', '⏳ Waiting…') : tr('🟢 串门待开局', '🟢 Ready')) +
            '</span>';
        } else {
          peerRoleEl.innerHTML =
            '<span class="dg-stone-dot ' + (peerColor === BLACK ? 'black' : 'white') + '"></span>' +
            '<span class="dg-prole-txt">' + (peerColor === BLACK ? tr('执黑', 'Black') : tr('执白', 'White')) + '</span>';
        }
      }

      if (selfCardEl) selfCardEl.classList.toggle('is-turn', !waitingPeerNow && !finished && turn === selfColor);
      if (peerCardEl) peerCardEl.classList.toggle('is-turn', !waitingPeerNow && !finished && turn === peerColor);

      if (scoreNumEl) scoreNumEl.textContent = selfScore + ' : ' + peerScore;
      if (roundSubEl) roundSubEl.textContent = tr('第 ' + roundSeq + ' 局', 'R' + roundSeq);

      var turnPhase = 'waiting';
      var compactText = '';
      if (waitingPeerNow) {
        turnPhase = 'waiting';
        if (cfg && cfg.waitingInvited) {
          if (statusTitleEl) statusTitleEl.textContent = tr('⏳ 等待 ' + peerNick + ' 接受邀请…', '⏳ Waiting for ' + peerNick + '…');
          if (statusSubEl) statusSubEl.textContent = tr('对方未安装也会收到一键下载弹窗，接受后立即开局！', 'Peer gets a 1-click install card if needed, then match starts.');
          compactText = tr('⏳ 等待 ' + peerNick + ' 接受邀请…', '⏳ Waiting for ' + peerNick + '…');
        } else {
          if (statusTitleEl) statusTitleEl.textContent = tr('🎮 已连线 ' + peerNick + '，准备开局', '🎮 Connected with ' + peerNick);
          if (statusSubEl) statusSubEl.textContent = tr('点右上角「邀请」开局，或点「AI」先练手', 'Click "Invite" above to play, or "AI" to practice.');
          compactText = tr('🟢 点右上角「邀请」即可开局', '🟢 Click Invite to start');
        }
      } else if (finished) {
        if (resignedBy) {
          var iWonResign = winner === selfColor;
          turnPhase = iWonResign ? 'win' : 'loss';
          if (statusTitleEl) statusTitleEl.textContent = iWonResign ? tr('🎉 对方认输，你赢啦！', '🎉 Opponent resigned — You win!') : tr('🏳️ 你已认输', '🏳️ You resigned');
          if (statusSubEl) statusSubEl.textContent = tr('点击「换先再来」立即开启下一局！', 'Click "Rematch" to swap sides!');
          compactText = iWonResign ? tr('🎉 对方认输 · 你赢啦', '🎉 Peer resigned · Win') : tr('🏳️ 你已认输 · 点重开换先', '🏳️ Resigned · Rematch');
        } else if (winner) {
          var iWon = winner === selfColor;
          turnPhase = iWon ? 'win' : 'loss';
          if (statusTitleEl) statusTitleEl.textContent = iWon ? tr('🏆 五子连珠，你赢啦！', '🏆 Five in a row — You win!') : tr('😿 ' + peerNick + ' 获胜', '😿 ' + peerNick + ' wins');
          if (statusSubEl) statusSubEl.textContent = tr('共 ' + moves.length + ' 手 · 下一局自动互换黑白先手', moves.length + ' moves · Sides swap next round');
          compactText = iWon
            ? tr('🏆 你赢啦！(' + moves.length + '手)', '🏆 You win! (' + moves.length + 'm)')
            : tr('😿 ' + peerNick + ' 胜 (' + moves.length + '手)', '😿 ' + peerNick + ' won');
        } else {
          turnPhase = 'draw';
          if (statusTitleEl) statusTitleEl.textContent = tr('🤝 满盘和棋！', '🤝 Full board draw!');
          if (statusSubEl) statusSubEl.textContent = tr('旗鼓相当，再来一局分高下~', 'Well matched — play a rematch!');
          compactText = tr('🤝 满盘和棋', '🤝 Draw');
        }
      } else if (isMyTurn) {
        turnPhase = 'my_turn';
        if (statusTitleEl) statusTitleEl.textContent = tr('轮到你落子（' + (selfColor === BLACK ? '黑棋' : '白棋') + '）', 'Your turn (' + (selfColor === BLACK ? 'Black' : 'White') + ')');
        if (statusSubEl) {
          statusSubEl.textContent = lastMv
            ? tr('对方刚下 ' + lastCoord + '，点击棋盘落子', 'Peer played ' + lastCoord + ' — click board')
            : tr('黑棋先手，点击天元或任意交点开局', 'Black opens — click any intersection');
        }
        compactText = lastMv
          ? tr('● 轮到你 · 对方 ' + lastCoord + ' (' + moves.length + '手)', '● Your turn · ' + lastCoord + ' (#' + moves.length + ')')
          : tr('● 轮到你 · 黑先开局', '● Your turn · Black opens');
      } else {
        turnPhase = 'peer_turn';
        if (statusTitleEl) statusTitleEl.textContent = tr('等待 ' + peerNick + ' 落子…', 'Waiting for ' + peerNick + '…');
        if (statusSubEl) {
          statusSubEl.textContent = lastMv
            ? tr('你刚落子 ' + lastCoord + (isLiveMode() ? '，实时同步中' : '，猫咪思考中'), 'You played ' + lastCoord + (isLiveMode() ? ' · Syncing live' : ' · Cat thinking'))
            : tr('等待执黑方落第一子', 'Waiting for Black opening move');
        }
        compactText = lastMv
          ? tr('○ 等对方 · 上手 ' + lastCoord + ' (' + moves.length + '手)', '○ Waiting · ' + lastCoord + ' (#' + moves.length + ')')
          : tr('○ 等待对方执黑开局…', '○ Waiting for Black…');
      }

      if (compactStatusEl) {
        compactStatusEl.textContent = compactText;
        compactStatusEl.title = compactText;
      }

      if (moveInfoEl) {
        moveInfoEl.textContent = lastMv
          ? tr('第 ' + moves.length + ' 手 · ' + lastCoord, 'Move ' + moves.length + ' · ' + lastCoord)
          : tr('第 0 手 · 未开局', 'Move 0 · Ready');
      }

      if (btnUndoEl) {
        var canUndo = !waitingPeerNow && !finished && moves.length > 0 && !pendingUndoOut && !pendingUndoIn;
        btnUndoEl.disabled = !canUndo;
        setBtnIconLabel(
          btnUndoEl,
          '↩️',
          pendingUndoOut ? tr('等同意…', 'Pending…') : tr('悔棋', 'Undo'),
          pendingUndoOut ? tr('等待对方同意悔棋', 'Waiting for undo approval') : tr('悔棋一步', 'Undo last move'),
        );
      }
      if (btnResignEl) {
        btnResignEl.disabled = waitingPeerNow || finished || moves.length === 0;
        setBtnIconLabel(btnResignEl, '🏳️', tr('认输', 'Resign'), tr('本局认输', 'Resign this round'));
      }
      if (btnRematchEl) {
        btnRematchEl.disabled = waitingPeerNow || (!finished && moves.length === 0);
        setBtnIconLabel(
          btnRematchEl,
          '🔄',
          pendingRematchOut ? tr('等接受…', 'Wait…') : tr('重开', 'New'),
          pendingRematchOut ? tr('等待对方接受换先重开', 'Waiting for rematch reply') : tr('换先再来一局', 'Rematch (swap sides)'),
        );
      }
      if (chkRenjuEl) {
        chkRenjuEl.checked = renju;
        chkRenjuEl.disabled = waitingPeerNow || moves.length > 0;
      }
      if (btnCoordsEl) btnCoordsEl.classList.toggle('active', showCoords);
      if (btnNumsEl) btnNumsEl.classList.toggle('active', showNums);

      if (cfg && typeof cfg.onTurnStateChange === 'function') {
        cfg.onTurnStateChange({
          phase: turnPhase,
          selfColor: selfColor,
          finished: finished,
          selfScore: selfScore,
          peerScore: peerScore,
          roundSeq: roundSeq,
          moveCount: moves.length,
          lastCoord: lastCoord,
          peerNick: peerNick,
        });
      }

      renderConsentBar();
      drawBoard();
    }

    // =========================================================================
    // 5. CANVAS BOARD RENDERER
    // =========================================================================

    function getMetrics() {
      if (!canvas) return { dpr: 1, size: 280, pad: 20, step: 17, effCoords: true };
      var dpr = Math.min(window.devicePixelRatio || 1, 2);
      var rect = canvas.getBoundingClientRect();
      var cssSize = Math.max(144, Math.round(rect.width || 280));
      var px = Math.round(cssSize * dpr);
      if (canvas.width !== px || canvas.height !== px) {
        canvas.width = px;
        canvas.height = px;
      }
      // On ultra-compact micro boards (< 244px), reclaim margin so every cell stays large & easy to click
      var effCoords = showCoords && cssSize >= 244;
      var pad = effCoords ? cssSize * 0.072 : cssSize * 0.044;
      var step = (cssSize - pad * 2) / (BOARD_SIZE - 1);
      return { dpr: dpr, size: cssSize, pad: pad, step: step, effCoords: effCoords };
    }

    function drawBoard(frameNow) {
      if (!canvas || !ctx2d) return;
      var m = getMetrics();
      var dpr = m.dpr;
      var size = m.size;
      var pad = m.pad;
      var step = m.step;
      var effCoords = m.effCoords;
      var g = ctx2d;
      var board = buildBoardFromMoves(moves);

      g.save();
      g.setTransform(dpr, 0, 0, dpr, 0, 0);

      if (stealthMode) {
        // Low-key matte paper surface for discreet office play
        g.fillStyle = '#f8f9fb';
        g.fillRect(0, 0, size, size);
      } else {
        // Warm Kaya wood surface
        var wood = g.createLinearGradient(0, 0, size, size);
        wood.addColorStop(0, '#f3d7a3');
        wood.addColorStop(0.5, '#e8c17e');
        wood.addColorStop(1, '#d6a45d');
        g.fillStyle = wood;
        g.fillRect(0, 0, size, size);

        // Subtle wood grain
        g.strokeStyle = 'rgba(130, 82, 26, 0.05)';
        g.lineWidth = 1;
        for (var y = 7; y < size; y += 10) {
          g.beginPath();
          g.moveTo(0, y);
          g.bezierCurveTo(size * 0.35, y + 1.8, size * 0.65, y - 1.8, size, y);
          g.stroke();
        }
      }

      // Grid lines
      g.strokeStyle = stealthMode ? 'rgba(71, 85, 105, 0.36)' : 'rgba(84, 52, 18, 0.72)';
      g.lineWidth = size < 240 ? 0.8 : 0.95;
      for (var i = 0; i < BOARD_SIZE; i++) {
        var p = pad + i * step;
        g.beginPath();
        g.moveTo(pad, p);
        g.lineTo(size - pad, p);
        g.stroke();
        g.beginPath();
        g.moveTo(p, pad);
        g.lineTo(p, size - pad);
        g.stroke();
      }
      g.strokeStyle = stealthMode ? 'rgba(71, 85, 105, 0.56)' : 'rgba(84, 52, 18, 0.86)';
      g.lineWidth = size < 240 ? 1.15 : 1.4;
      g.strokeRect(pad, pad, step * (BOARD_SIZE - 1), step * (BOARD_SIZE - 1));

      // Coordinates
      if (effCoords) {
        g.fillStyle = stealthMode ? 'rgba(100, 116, 139, 0.72)' : 'rgba(84, 52, 18, 0.76)';
        g.font = '600 ' + Math.max(7.5, Math.round(step * 0.36)) + 'px Consolas, monospace';
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        for (var ci = 0; ci < BOARD_SIZE; ci++) {
          g.fillText(COL_LETTERS[ci], pad + ci * step, pad * 0.45);
          g.fillText(String(BOARD_SIZE - ci), pad * 0.45, pad + ci * step);
        }
      }

      // Star points
      g.fillStyle = stealthMode ? 'rgba(71, 85, 105, 0.58)' : '#543412';
      for (var si = 0; si < STAR_POINTS.length; si++) {
        var sr = STAR_POINTS[si][0];
        var sc = STAR_POINTS[si][1];
        g.beginPath();
        g.arc(pad + sc * step, pad + sr * step, Math.max(1.8, step * 0.11), 0, Math.PI * 2);
        g.fill();
      }

      // Win line highlight
      if (winLine && winLine.length >= 2) {
        var first = winLine[0];
        var lastCell = winLine[winLine.length - 1];
        g.save();
        g.strokeStyle = stealthMode ? 'rgba(59, 130, 246, 0.42)' : 'rgba(245, 158, 11, 0.82)';
        g.lineWidth = step * 0.4;
        g.lineCap = 'round';
        g.beginPath();
        g.moveTo(pad + first.c * step, pad + first.r * step);
        g.lineTo(pad + lastCell.c * step, pad + lastCell.r * step);
        g.stroke();
        g.restore();
      }

      // Stones
      var stoneR = step * 0.44;
      var nowMs = typeof frameNow === 'number' ? frameNow : performance.now();
      var activePawHoldingLast =
        pawAnim && nowMs - pawAnim.start < PAW_REACH_MS;
      var lastMove = moves.length > 0 ? moves[moves.length - 1] : null;
      var lastAccent = stealthMode ? '#3b82f6' : '#ef4444';
      var showNumsNow = showNums && step >= 12.2;
      for (var idx = 0; idx < moves.length; idx++) {
        var mv = moves[idx];
        var isLast = lastMove === mv;
        if (
          activePawHoldingLast &&
          isLast &&
          pawAnim &&
          mv.r === pawAnim.r &&
          mv.c === pawAnim.c
        ) {
          // Stone is currently being carried in mid-air by the extending cat paw!
          continue;
        }
        var cx = pad + mv.c * step;
        var cy = pad + mv.r * step;
        drawStoneAt(g, cx, cy, stoneR, mv.color, false);

        if (showNumsNow) {
          g.fillStyle = isLast
            ? (stealthMode ? '#93c5fd' : '#fbbf24')
            : mv.color === BLACK
              ? 'rgba(255,255,255,0.84)'
              : stealthMode
                ? 'rgba(51,65,85,0.85)'
                : 'rgba(42,31,20,0.8)';
          var num = idx + 1;
          var numPx = Math.max(7, Math.round(stoneR * (num >= 100 ? 0.72 : 0.88)));
          g.font = (isLast ? '800 ' : '600 ') + numPx + 'px Consolas, sans-serif';
          g.textAlign = 'center';
          g.textBaseline = 'middle';
          g.fillText(String(num), cx, cy + 0.5);
        } else if (isLast) {
          g.beginPath();
          g.arc(cx, cy, Math.max(1.8, stoneR * 0.28), 0, Math.PI * 2);
          g.fillStyle = lastAccent;
          g.fill();
        }
        if (isLast) {
          g.beginPath();
          g.arc(cx, cy, stoneR + (size < 240 ? 1.4 : 2), 0, Math.PI * 2);
          g.strokeStyle = lastAccent;
          g.lineWidth = size < 240 ? 1.4 : 1.8;
          g.stroke();
        }
      }

      // Live peer hover aim ring (90ms real-time multiplayer presence)
      if (peerHover && !finished && board[peerHover.r][peerHover.c] === EMPTY) {
        var px = pad + peerHover.c * step;
        var py = pad + peerHover.r * step;
        g.save();
        g.setLineDash([3, 3]);
        g.beginPath();
        g.arc(px, py, stoneR * 0.92, 0, Math.PI * 2);
        g.strokeStyle = stealthMode ? 'rgba(100, 116, 139, 0.72)' : 'rgba(217, 119, 6, 0.8)';
        g.lineWidth = 1.6;
        g.stroke();
        g.restore();
      }

      // Local hover ghost stone + precision compact crosshair (when it's my turn)
      var selfColor = getSelfColor();
      if (
        localHover &&
        !isWaitingPeer() &&
        !finished &&
        getCurrentTurn() === selfColor &&
        board[localHover.r][localHover.c] === EMPTY
      ) {
        var hx = pad + localHover.c * step;
        var hy = pad + localHover.r * step;
        if (size < 320) {
          g.save();
          g.strokeStyle = stealthMode ? 'rgba(59, 130, 246, 0.26)' : 'rgba(180, 83, 9, 0.24)';
          g.lineWidth = 1;
          g.beginPath();
          g.moveTo(pad, hy);
          g.lineTo(size - pad, hy);
          g.moveTo(hx, pad);
          g.lineTo(hx, size - pad);
          g.stroke();
          g.restore();
        }
        var forb =
          renju && selfColor === BLACK
            ? checkRenjuForbidden(board, localHover.r, localHover.c)
            : null;
        if (forb) {
          g.strokeStyle = '#dc2626';
          g.lineWidth = 2.0;
          var off = stoneR * 0.5;
          g.beginPath();
          g.moveTo(hx - off, hy - off);
          g.lineTo(hx + off, hy + off);
          g.moveTo(hx + off, hy - off);
          g.lineTo(hx - off, hy + off);
          g.stroke();
        } else {
          g.beginPath();
          g.arc(hx, hy, stoneR, 0, Math.PI * 2);
          g.fillStyle = selfColor === BLACK
            ? (stealthMode ? 'rgba(51,65,85,0.34)' : 'rgba(18,18,22,0.38)')
            : 'rgba(255,255,255,0.68)';
          g.fill();
          g.strokeStyle =
            selfColor === BLACK
              ? (stealthMode ? 'rgba(51,65,85,0.5)' : 'rgba(0,0,0,0.45)')
              : (stealthMode ? 'rgba(100,116,139,0.62)' : 'rgba(120,104,84,0.6)');
          g.lineWidth = 1;
          g.stroke();
        }
      }

      // Placement pulse ripple (extending cat paw renders on full-window #dg-paw-overlay!)
      var needsNextFrame = false;
      if (pulseAnim) {
        var elapsed = nowMs - pulseAnim.start;
        if (elapsed >= 0 && elapsed < 520) {
          var t = elapsed / 520;
          g.beginPath();
          g.arc(
            pad + pulseAnim.c * step,
            pad + pulseAnim.r * step,
            stoneR + t * step * 0.7,
            0,
            Math.PI * 2,
          );
          g.strokeStyle =
            (stealthMode ? 'rgba(59, 130, 246, ' : 'rgba(239, 68, 68, ') +
            ((1 - t) * (stealthMode ? 0.5 : 0.72)).toFixed(3) +
            ')';
          g.lineWidth = 2 * (1 - t * 0.5);
          g.stroke();
          needsNextFrame = true;
        } else if (elapsed < 0) {
          needsNextFrame = true;
        } else {
          pulseAnim = null;
        }
      }

      if (needsNextFrame || pawAnim) {
        scheduleAnimFrame();
      }

      g.restore();
    }

    function pointerToCell(ev) {
      if (!canvas) return null;
      var rect = canvas.getBoundingClientRect();
      var m = getMetrics();
      var x = ev.clientX - rect.left;
      var y = ev.clientY - rect.top;
      var c = Math.round((x - m.pad) / m.step);
      var r = Math.round((y - m.pad) / m.step);
      if (!inBounds(r, c)) return null;
      if (Math.hypot(x - (m.pad + c * m.step), y - (m.pad + r * m.step)) > m.step * 0.52) {
        return null;
      }
      return { r: r, c: c };
    }

    // =========================================================================
    // 6. MOVE APPLICATION & REAL-TIME SYNC HANDLERS
    // =========================================================================

    function notifyGameResult(outcome) {
      if (cfg && typeof cfg.onGameResult === 'function') {
        cfg.onGameResult(outcome);
      }
    }

    function applyMove(r, c, color, fromRemote) {
      if (finished || !inBounds(r, c)) return false;
      if (getCurrentTurn() !== color) return false;
      var board = buildBoardFromMoves(moves);
      if (board[r][c] !== EMPTY) return false;

      if (renju && color === BLACK) {
        var forb = checkRenjuForbidden(board, r, c);
        if (forb) {
          if (!fromRemote) {
            showAvatarBubble('self', tr('⛔ ' + forb + '，请换个落点！', '⛔ ' + forb + ' — pick another cell!'), 2400);
            if (audio) audio.playNotice();
          }
          return false;
        }
      }

      moves.push({ r: r, c: c, color: color });
      board[r][c] = color;
      pendingUndoIn = false;
      pendingUndoOut = false;
      pendingUndoSeq = -1;
      pendingRematchIn = false;
      pendingRematchOut = false;
      awaitingStateSync = false;
      if (fromRemote) peerHover = null;

      var isSelfMove = color === getSelfColor();
      var moveNow = performance.now();
      pawAnim = {
        r: r,
        c: c,
        color: color,
        isSelf: isSelfMove,
        start: moveNow,
      };
      // Trigger placement ripple right as the paw taps the stone onto the wood board!
      pulseAnim = { r: r, c: c, start: moveNow + PAW_REACH_MS };
      if (audio) audio.playStone(color === BLACK);
      var win = checkWinAt(board, r, c, renju);
      if (win) {
        finished = true;
        winner = win.winner;
        winLine = win.line;
        if (isSelfMove) {
          selfScore += 1;
          setMood('self', 'happy', 6000);
          setMood('peer', 'surprised', 6000);
          showAvatarBubble('self', tr('🏆 五子连珠！承让啦喵~', '🏆 Five in a row! Good game~'), 3600);
          notifyGameResult('win');
        } else {
          peerScore += 1;
          setMood('peer', 'happy', 6000);
          setMood('self', 'surprised', 6000);
          showAvatarBubble('peer', tr('🏆 耶！五连拿下这局！', '🏆 Yay! Got five in a row!'), 3600);
          notifyGameResult('loss');
        }
        if (audio) audio.playWin();
      } else if (moves.length >= BOARD_SIZE * BOARD_SIZE) {
        finished = true;
        winner = 0;
        showAvatarBubble('self', tr('🤝 满盘和棋！', '🤝 Full board draw!'), 3200);
        notifyGameResult('draw');
      } else {
        var threat = detectThreat(board, r, c, color);
        if (threat === 'open_four' || threat === 'four_three' || threat === 'double_four') {
          setMood(isSelfMove ? 'self' : 'peer', 'happy', 2600);
          setMood(isSelfMove ? 'peer' : 'self', 'surprised', 2600);
          showAvatarBubble(isSelfMove ? 'self' : 'peer', tr('⚡ 杀招已出，小心接招！', '⚡ Strong threat — watch out!'), 2400);
        }
      }

      renderUi();
      drawPawOverlay(moveNow);
      scheduleAnimFrame();

      if (!fromRemote) {
        var movePayload = {
          t: 'v_gomoku_move',
          round: roundSeq,
          seq: moves.length - 1,
          r: r,
          c: c,
          color: color,
        };
        if (moves.length === 1) {
          movePayload.renju = renju;
        }
        sendRelay(movePayload);
        if (!isLiveMode() && !finished) {
          scheduleDemoAiReply();
        }
      } else if (
        !finished &&
        getCurrentTurn() === getSelfColor() &&
        cfg &&
        typeof cfg.onRemoteTurnArrived === 'function'
      ) {
        cfg.onRemoteTurnArrived({
          r: r,
          c: c,
          coord: formatCoord(r, c),
          moveCount: moves.length,
          peerNick: (cfg && cfg.peerNick) || tr('好友猫', 'Friend Cat'),
        });
      }
      return true;
    }

    function scheduleDemoAiReply() {
      if (aiTimer !== null) window.clearTimeout(aiTimer);
      setMood('peer', 'think', 1500);
      aiTimer = window.setTimeout(function () {
        aiTimer = null;
        if (!mounted || finished || isLiveMode()) return;
        var aiColor = getPeerColor();
        if (getCurrentTurn() !== aiColor) return;
        var board = buildBoardFromMoves(moves);
        var mv = chooseDemoAiMove(board, aiColor, renju);
        if (mv) applyMove(mv.r, mv.c, aiColor, true);
      }, 360);
    }

    function resetForRound(nextRound, nextRenju) {
      if (aiTimer !== null) {
        window.clearTimeout(aiTimer);
        aiTimer = null;
      }
      roundSeq = nextRound;
      renju = nextRenju;
      moves = [];
      finished = false;
      winner = 0;
      resignedBy = 0;
      winLine = null;
      peerHover = null;
      pulseAnim = null;
      pawAnim = null;
      clearPawOverlay();
      pendingUndoIn = false;
      pendingUndoOut = false;
      pendingUndoSeq = -1;
      pendingRematchIn = false;
      pendingRematchOut = false;
      awaitingStateSync = false;
      selfMood = 'normal';
      peerMood = 'normal';
      renderAvatars();
      renderUi();

      if (!isLiveMode() && !isWaitingPeer() && getCurrentTurn() === getPeerColor()) {
        scheduleDemoAiReply();
      }
    }

    function performUndo(fromRemote) {
      if (moves.length === 0 || finished) return;
      if (aiTimer !== null) {
        window.clearTimeout(aiTimer);
        aiTimer = null;
      }
      if (!isLiveMode()) {
        var popped = moves.pop();
        if (popped && popped.color !== getSelfColor() && moves.length > 0) {
          moves.pop();
        }
      } else {
        moves.pop();
      }
      pendingUndoIn = false;
      pendingUndoOut = false;
      pendingUndoSeq = -1;
      pendingRematchIn = false;
      pendingRematchOut = false;
      awaitingStateSync = false;
      peerHover = null;
      pulseAnim = null;
      pawAnim = null;
      clearPawOverlay();
      showAvatarBubble(fromRemote ? 'peer' : 'self', tr('↩️ 已悔棋一步~', '↩️ Move undone~'), 2200);
      if (audio) audio.playNotice();
      renderUi();

      // Even-round solo AI opens as Black: replay opening move if undone
      if (!isLiveMode() && !isWaitingPeer() && !finished && getCurrentTurn() === getPeerColor()) {
        scheduleDemoAiReply();
      }
    }

    function sendHoverThrottled(cell) {
      if (!isLiveMode() || finished) return;
      if (cell === null) {
        if (lastHoverSentKey !== '') {
          lastHoverSentKey = '';
          sendRelay({ t: 'v_gomoku_hover', round: roundSeq, off: 1 });
        }
        return;
      }
      var key = cell.r + ',' + cell.c;
      var now = performance.now();
      if (key === lastHoverSentKey || now - lastHoverSentAt < 90) return;
      lastHoverSentKey = key;
      lastHoverSentAt = now;
      sendRelay({ t: 'v_gomoku_hover', round: roundSeq, r: cell.r, c: cell.c });
    }

    function buildCompactStateSyncPayload() {
      // Compact integer encoding (r * 15 + c, 0..224): <= 910 bytes even for full 225-stone board!
      // Strictly numeric + ASCII tokens so stranger-room guard never rejects state sync.
      var compact = [];
      for (var i = 0; i < moves.length; i++) {
        compact.push(moves[i].r * BOARD_SIZE + moves[i].c);
      }
      return {
        t: 'v_gomoku_state_sync',
        round: roundSeq,
        renju: renju,
        m: compact,
        resignedBy: resignedBy,
        hostScore: isHostRole() ? selfScore : peerScore,
        guestScore: isHostRole() ? peerScore : selfScore,
      };
    }

    function requestStateSync(force) {
      if (!isLiveMode()) return;
      var now = performance.now();
      if (!force && awaitingStateSync && lastStateSyncReqAt > 0 && now - lastStateSyncReqAt < 1200) {
        return;
      }
      awaitingStateSync = true;
      lastStateSyncReqAt = now;
      sendRelay({ t: 'v_gomoku_state_req' });
    }

    function handleRemoteRelay(msg) {
      if (!mounted || !msg || typeof msg !== 'object') return;
      var t = String(msg.t || '');

      if (t === 'v_gomoku_exit') {
        detachLive(tr('🚪 好友已结束本次双猫五子棋~', '🚪 Peer left the Gomoku match~'));
        if (cfg && typeof cfg.onPeerExited === 'function') {
          cfg.onPeerExited();
        }
        return;
      }

      if (t === 'v_gomoku_hover') {
        var hRound = Number(msg.round != null ? msg.round : roundSeq);
        if (!Number.isInteger(hRound) || hRound !== roundSeq) return;
        if (msg.off) {
          peerHover = null;
        } else {
          var hr = Number(msg.r);
          var hc = Number(msg.c);
          peerHover = inBounds(hr, hc) ? { r: hr, c: hc } : null;
        }
        drawBoard();
        return;
      }

      if (t === 'v_gomoku_move') {
        var mRound = Number(msg.round != null ? msg.round : 1);
        var seq = Number(msg.seq != null ? msg.seq : -1);
        var mr = Number(msg.r);
        var mc = Number(msg.c);
        var rawColor = Number(msg.color);
        var color = rawColor === WHITE ? WHITE : rawColor === BLACK ? BLACK : 0;

        if (!Number.isInteger(mRound) || mRound < 1 || mRound > MAX_ROUND_SEQ) return;
        if (!Number.isInteger(seq) || seq < 0 || seq >= BOARD_SIZE * BOARD_SIZE) return;
        if (mRound > roundSeq) {
          if (isFreshEmptyState() || (pendingRematchOut && mRound === roundSeq + 1)) {
            requestStateSync(false);
          }
          return;
        }
        if (mRound !== roundSeq) return;
        if (seq !== moves.length) {
          if (
            isFreshEmptyState() ||
            seq === moves.length + 1 ||
            (pendingUndoOut && seq === moves.length - 1)
          ) {
            requestStateSync(false);
          }
          return;
        }
        // Peer can only place stones of its own assigned color on valid integer intersections
        if (color !== getPeerColor() || !inBounds(mr, mc)) return;
        // Align opening-move Renju rule atomically to avoid even-round toggle races
        if (seq === 0 && moves.length === 0 && typeof msg.renju === 'boolean') {
          renju = msg.renju;
        }
        applyMove(mr, mc, color, true);
        return;
      }

      if (t === 'v_gomoku_rule') {
        var rRound = Number(msg.round != null ? msg.round : roundSeq);
        if (Number.isInteger(rRound) && rRound === roundSeq && moves.length === 0) {
          renju = Boolean(msg.renju);
          showAvatarBubble(
            'peer',
            renju
              ? tr('⚖️ 切换为黑方禁手规则', '⚖️ Switched to Renju forbidden rules')
              : tr('🎲 切换为自由无禁手规则', '🎲 Switched to freestyle rules'),
            2200,
          );
          renderUi();
        }
        return;
      }

      if (t === 'v_gomoku_undo_req') {
        var uRound = Number(msg.round != null ? msg.round : roundSeq);
        if (!Number.isInteger(uRound) || uRound !== roundSeq || finished || moves.length === 0) return;
        var reqSeq = Number(msg.seq != null ? msg.seq : moves.length);
        if (!Number.isInteger(reqSeq) || reqSeq < 0) return;
        if (reqSeq !== moves.length) {
          if (isFreshEmptyState() || reqSeq === moves.length + 1) {
            requestStateSync(false);
          }
          return;
        }
        if (pendingUndoOut) {
          // Simultaneous undo click -> resolve immediately without deadlock or double-pop
          sendRelay({ t: 'v_gomoku_undo_res', round: roundSeq, accepted: true, seq: moves.length });
          performUndo(true);
          return;
        }
        pendingUndoIn = true;
        pendingUndoSeq = moves.length;
        if (audio) audio.playNotice();
        renderUi();
        return;
      }

      if (t === 'v_gomoku_undo_res') {
        var urRound = Number(msg.round != null ? msg.round : roundSeq);
        if (!Number.isInteger(urRound) || urRound !== roundSeq) return;
        var wasPending = pendingUndoOut;
        pendingUndoOut = false;
        if (msg.accepted) {
          var ackSeq = typeof msg.seq === 'number' ? msg.seq : moves.length;
          if (!wasPending || !Number.isInteger(ackSeq) || ackSeq !== moves.length) return;
          performUndo(false);
        } else if (wasPending) {
          showAvatarBubble('peer', tr('😼 落子无悔，继续下吧~', '😼 No take-backs, play on~'), 2400);
          renderUi();
        }
        return;
      }

      if (t === 'v_gomoku_resign') {
        var gRound = Number(msg.round != null ? msg.round : roundSeq);
        if (!Number.isInteger(gRound) || gRound !== roundSeq || finished || moves.length === 0) return;
        // Remote resign can only resign the peer's own side (never trust forged byColor)
        var by = getPeerColor();
        resignedBy = by;
        finished = true;
        winner = getSelfColor();
        selfScore += 1;
        pendingUndoIn = false;
        pendingUndoOut = false;
        pendingUndoSeq = -1;
        pendingRematchIn = false;
        pendingRematchOut = false;
        awaitingStateSync = false;
        peerHover = null;
        notifyGameResult('win');
        setMood('self', 'happy', 4000);
        setMood('peer', 'normal', 4000);
        showAvatarBubble('peer', tr('🏳️ 这盘认输啦，下局再战！', '🏳️ I resign this round — rematch!'), 3200);
        if (audio) audio.playWin();
        renderUi();
        return;
      }

      if (t === 'v_gomoku_rematch_req') {
        var nextRound = Number(msg.nextRound != null ? msg.nextRound : roundSeq + 1);
        var nextRenju = typeof msg.renju === 'boolean' ? msg.renju : renju;
        if (!Number.isInteger(nextRound) || nextRound < 1 || nextRound > MAX_ROUND_SEQ) return;
        if (nextRound === roundSeq && roundSeq > 1 && moves.length === 0) {
          sendRelay({
            t: 'v_gomoku_rematch_res',
            accepted: true,
            nextRound: roundSeq,
            renju: renju,
          });
          return;
        }
        if (nextRound !== roundSeq + 1) return;
        // Match local rematch button guard: disallow empty 0-move board swap spam
        if (!finished && moves.length === 0) return;
        if (pendingRematchOut) {
          // Simultaneous rematch click -> accept immediately without deadlock!
          var targetRound = roundSeq + 1;
          sendRelay({
            t: 'v_gomoku_rematch_res',
            accepted: true,
            nextRound: targetRound,
            renju: nextRenju,
          });
          resetForRound(targetRound, nextRenju);
          showAvatarBubble('peer', tr('🔥 默契再来一局，已互换先手！', '🔥 Mutual rematch — sides swapped!'), 2600);
          return;
        }
        pendingRematchIn = true;
        if (audio) audio.playNotice();
        renderUi();
        return;
      }

      if (t === 'v_gomoku_rematch_res') {
        var wasWaitingRematch = pendingRematchOut;
        pendingRematchOut = false;
        if (!wasWaitingRematch) return;
        if (msg.accepted) {
          var targetR = Number(msg.nextRound != null ? msg.nextRound : roundSeq + 1);
          if (!Number.isInteger(targetR) || targetR !== roundSeq + 1 || targetR > MAX_ROUND_SEQ) {
            renderUi();
            return;
          }
          var nextRj = typeof msg.renju === 'boolean' ? msg.renju : renju;
          resetForRound(targetR, nextRj);
          showAvatarBubble('peer', tr('🔄 新一局开始，已互换黑白！', '🔄 New round — sides swapped!'), 2600);
        } else {
          showAvatarBubble('peer', tr('稍等一下再开下一局喵~', 'Maybe a moment before rematch~'), 2200);
          renderUi();
        }
        return;
      }

      if (t === 'v_gomoku_emote') {
        // Stranger-safe prototype-safe whitelist lookup by short ASCII id only
        var em = getQuickEmoteById(msg.id);
        if (!em) return;
        setMood('peer', em.mood, 2600);
        showAvatarBubble('peer', uiLang === 'en' ? em.textEn : em.text, 2800);
        if (audio) audio.playNotice();
        return;
      }

      if (t === 'v_gomoku_state_req') {
        sendRelay(buildCompactStateSyncPayload());
        return;
      }

      if (t === 'v_gomoku_state_sync') {
        if (!awaitingStateSync) return;
        awaitingStateSync = false;

        var rSeq = Number(msg.round != null ? msg.round : 1);
        if (!Number.isInteger(rSeq) || rSeq < 1 || rSeq > MAX_ROUND_SEQ) return;
        var syncRenju = Boolean(msg.renju);
        var replayed = validateStateSyncMoves(msg.m, msg.moves, syncRenju);
        if (!replayed) return;

        var parsedMoves = replayed.moves;
        var winSync = replayed.win;
        var incomingResign =
          Number(msg.resignedBy) === BLACK
            ? BLACK
            : Number(msg.resignedBy) === WHITE
              ? WHITE
              : 0;
        // Cannot both win by 5-in-a-row and resign, and cannot resign on an empty board
        if (incomingResign !== 0 && (winSync || parsedMoves.length === 0)) return;
        var syncFinished = Boolean(winSync || incomingResign || parsedMoves.length >= BOARD_SIZE * BOARD_SIZE);

        if (isFreshEmptyState()) {
          // Cross-round full reconnect restore is ONLY permitted from a brand-new empty local board
          var hasScoreFields = msg.hostScore != null || msg.guestScore != null;
          var hScore = hasScoreFields ? Number(msg.hostScore) : 0;
          var gScore = hasScoreFields ? Number(msg.guestScore) : 0;
          var maxTotalScore = syncFinished ? rSeq : rSeq - 1;
          if (
            !Number.isInteger(hScore) ||
            !Number.isInteger(gScore) ||
            hScore < 0 ||
            hScore > MAX_SCORE ||
            gScore < 0 ||
            gScore > MAX_SCORE ||
            hScore + gScore > maxTotalScore
          ) {
            return;
          }

          var shouldAdoptFresh =
            rSeq > 1 ||
            parsedMoves.length > 0 ||
            syncFinished ||
            (!isHostRole() && syncRenju !== renju);
          if (!shouldAdoptFresh) return;

          roundSeq = rSeq;
          renju = syncRenju;
          moves = parsedMoves;
          resignedBy = incomingResign;
          if (resignedBy) {
            finished = true;
            winner = oppOf(resignedBy);
            winLine = null;
          } else if (winSync) {
            finished = true;
            winner = winSync.winner;
            winLine = winSync.line;
          } else {
            finished = moves.length >= BOARD_SIZE * BOARD_SIZE;
            winner = 0;
            winLine = null;
          }
          selfScore = isHostRole() ? hScore : gScore;
          peerScore = isHostRole() ? gScore : hScore;
          pendingUndoIn = false;
          pendingUndoOut = false;
          pendingUndoSeq = -1;
          pendingRematchIn = false;
          pendingRematchOut = false;
          peerHover = null;
          renderUi();
          return;
        }

        // Mid-game catch-up: NEVER overwrite local scores, NEVER jump arbitrary rounds,
        // and NEVER let a remote peer forge self moves or self resignations.
        if (rSeq === roundSeq + 1 && pendingRematchOut) {
          if (incomingResign !== 0 || parsedMoves.length > 1) return;
          if (parsedMoves.length === 1 && parsedMoves[0].color !== getPeerColorForRound(rSeq)) return;
          resetForRound(rSeq, syncRenju);
          if (parsedMoves.length === 1) {
            applyMove(parsedMoves[0].r, parsedMoves[0].c, parsedMoves[0].color, true);
          }
          return;
        }

        if (rSeq !== roundSeq || finished) return;
        if (moves.length > 0 && syncRenju !== renju) return;

        // Dropped undo_res recovery when local side explicitly requested undo
        if (pendingUndoOut && parsedMoves.length === moves.length - 1 && incomingResign === 0) {
          var undoPrefixOk = true;
          for (var ui = 0; ui < parsedMoves.length; ui++) {
            if (
              parsedMoves[ui].r !== moves[ui].r ||
              parsedMoves[ui].c !== moves[ui].c ||
              parsedMoves[ui].color !== moves[ui].color
            ) {
              undoPrefixOk = false;
              break;
            }
          }
          if (undoPrefixOk) {
            performUndo(false);
          }
          return;
        }

        // Same-round catch-up: existing moves must be an exact prefix with at most 1 missed peer stone
        if (parsedMoves.length < moves.length || parsedMoves.length > moves.length + 1) return;
        for (var pi = 0; pi < moves.length; pi++) {
          if (
            parsedMoves[pi].r !== moves[pi].r ||
            parsedMoves[pi].c !== moves[pi].c ||
            parsedMoves[pi].color !== moves[pi].color
          ) {
            return;
          }
        }
        if (incomingResign !== 0 && incomingResign !== getPeerColor()) return;

        var extraMove = parsedMoves.length === moves.length + 1 ? parsedMoves[moves.length] : null;
        if (extraMove && extraMove.color !== getPeerColor()) return;

        if (extraMove) {
          applyMove(extraMove.r, extraMove.c, extraMove.color, true);
        }
        if (!finished && incomingResign === getPeerColor() && moves.length > 0) {
          resignedBy = getPeerColor();
          finished = true;
          winner = getSelfColor();
          selfScore += 1;
          pendingUndoIn = false;
          pendingUndoOut = false;
          pendingUndoSeq = -1;
          pendingRematchIn = false;
          pendingRematchOut = false;
          peerHover = null;
          notifyGameResult('win');
          setMood('self', 'happy', 4000);
          setMood('peer', 'normal', 4000);
          showAvatarBubble('peer', tr('🏳️ 这盘认输啦，下局再战！', '🏳️ I resign this round — rematch!'), 3200);
          if (audio) audio.playWin();
          renderUi();
        }
      }
    }

    // =========================================================================
    // 7. MOUNT / UNMOUNT / LIVE BRIDGE HELPERS
    // =========================================================================

    function mount(container, mountCfg) {
      unmount();
      mounted = true;
      cfg = mountCfg || {};

      audio = createGomokuAudio(
        function () {
          return privacyPaused || Boolean(cfg && cfg.isSoundMuted && cfg.isSoundMuted());
        },
        function () {
          return cfg && cfg.getSoundVolume ? cfg.getSoundVolume() : 0.8;
        },
      );

      rootEl = document.createElement('div');
      rootEl.className = 'dg-root';
      rootEl.innerHTML =
        '<div class="dg-players">' +
        '  <div class="dg-player self" id="dg-self-card">' +
        '    <div class="dg-avatar" id="dg-self-avatar"></div>' +
        '    <div class="dg-pinfo">' +
        '      <div class="dg-pname" id="dg-self-name">' + tr('小黑猫', 'KuroCat') + '</div>' +
        '      <div class="dg-prole" id="dg-self-role"></div>' +
        '    </div>' +
        '    <div class="dg-bubble" id="dg-self-bubble"></div>' +
        '  </div>' +
        '  <div class="dg-score-mid">' +
        '    <div class="dg-score-num" id="dg-score-num">0 : 0</div>' +
        '    <div class="dg-round-sub" id="dg-round-sub">' + tr('第 1 局', 'Round 1') + '</div>' +
        '  </div>' +
        '  <div class="dg-player peer" id="dg-peer-card">' +
        '    <div class="dg-avatar" id="dg-peer-avatar"></div>' +
        '    <div class="dg-pinfo">' +
        '      <div class="dg-pname" id="dg-peer-name">' + tr('橘猫 AI 陪练', 'Tabby AI') + '</div>' +
        '      <div class="dg-prole" id="dg-peer-role"></div>' +
        '    </div>' +
        '    <div class="dg-bubble" id="dg-peer-bubble"></div>' +
        '  </div>' +
        '</div>' +
        '<div class="dg-main-area" id="dg-main-area">' +
        '  <div class="dg-board-wrap" id="dg-board-wrap">' +
        '    <canvas class="dg-canvas" id="dg-canvas" width="340" height="340" aria-label="' + tr('双猫五子棋棋盘', 'Dual-Cat Gomoku Board') + '"></canvas>' +
        '  </div>' +
        '  <div class="dg-side" id="dg-side">' +
        '    <div class="dg-status-box">' +
        '      <div class="dg-status-title" id="dg-status-title">' + tr('准备开局…', 'Ready…') + '</div>' +
        '      <div class="dg-status-sub" id="dg-status-sub">' + tr('点击棋盘落子', 'Click board to place stone') + '</div>' +
        '    </div>' +
        '    <div class="dg-emotes" id="dg-emotes"></div>' +
        '    <div class="dg-view-row">' +
        '      <button type="button" class="dg-mini-btn active" id="dg-btn-coords" title="' + tr('切换坐标显示', 'Toggle coordinates') + '">' + tr('坐标', 'XY') + '</button>' +
        '      <button type="button" class="dg-mini-btn active" id="dg-btn-nums" title="' + tr('切换手数编号', 'Toggle move numbers') + '">' + tr('手数', '#') + '</button>' +
        '    </div>' +
        '    <div class="dg-actions">' +
        '      <div class="dg-act-row">' +
        '        <button type="button" class="dg-btn" id="dg-btn-undo"><span class="dg-btn-ico">↩️</span><span class="dg-btn-txt">' + tr('悔棋', 'Undo') + '</span></button>' +
        '        <button type="button" class="dg-btn danger" id="dg-btn-resign"><span class="dg-btn-ico">🏳️</span><span class="dg-btn-txt">' + tr('认输', 'Resign') + '</span></button>' +
        '      </div>' +
        '      <button type="button" class="dg-btn primary" id="dg-btn-rematch"><span class="dg-btn-ico">🔄</span><span class="dg-btn-txt">' + tr('重开', 'Rematch') + '</span></button>' +
        '    </div>' +
        '  </div>' +
        '</div>' +
        '<div class="dg-footer">' +
        '  <span id="dg-compact-status" class="dg-compact-status">' + tr('● 轮到你 · 黑先开局', '● Your turn · Black opens') + '</span>' +
        '  <label class="dg-chk" title="' + tr('黑方禁手（三三/四四/长连，仅开局前可切）', 'Black Renju forbidden moves (before Move 1)') + '">' +
        '    <input type="checkbox" id="dg-chk-renju" />' +
        '    <span class="dg-chk-full">' + tr('黑方禁手（三三/四四/长连）', 'Black Renju (3-3 / 4-4 / 6+)') + '</span>' +
        '    <span class="dg-chk-short">' + tr('禁手', 'Renju') + '</span>' +
        '  </label>' +
        '  <span id="dg-move-info">' + tr('第 0 手 · 未开局', 'Move 0 · Ready') + '</span>' +
        '</div>' +
        '<div class="dg-consent hidden" id="dg-consent">' +
        '  <span id="dg-consent-text"></span>' +
        '  <div class="dg-consent-btns">' +
        '    <button type="button" class="dg-cbtn ok" id="dg-consent-ok">' + tr('同意', 'Accept') + '</button>' +
        '    <button type="button" class="dg-cbtn" id="dg-consent-no">' + tr('拒绝', 'Decline') + '</button>' +
        '  </div>' +
        '</div>';

      container.appendChild(rootEl);

      function q(id) {
        return rootEl ? rootEl.querySelector('#' + id) : null;
      }
      appEl = document.getElementById('dg-app');
      mainAreaEl = q('dg-main-area');
      boardWrapEl = q('dg-board-wrap');
      sideEl = q('dg-side');
      canvas = q('dg-canvas');
      ctx2d = canvas ? canvas.getContext('2d') : null;
      pawOverlayCanvas = document.getElementById('dg-paw-overlay');
      pawOverlayCtx = pawOverlayCanvas ? pawOverlayCanvas.getContext('2d') : null;
      syncPawOverlaySize();
      clearPawOverlay();
      selfCardEl = q('dg-self-card');
      peerCardEl = q('dg-peer-card');
      selfAvatarEl = q('dg-self-avatar');
      peerAvatarEl = q('dg-peer-avatar');
      selfNameEl = q('dg-self-name');
      peerNameEl = q('dg-peer-name');
      selfRoleEl = q('dg-self-role');
      peerRoleEl = q('dg-peer-role');
      selfBubbleEl = q('dg-self-bubble');
      peerBubbleEl = q('dg-peer-bubble');
      scoreNumEl = q('dg-score-num');
      roundSubEl = q('dg-round-sub');
      statusTitleEl = q('dg-status-title');
      statusSubEl = q('dg-status-sub');
      compactStatusEl = q('dg-compact-status');
      btnUndoEl = q('dg-btn-undo');
      btnResignEl = q('dg-btn-resign');
      btnRematchEl = q('dg-btn-rematch');
      btnCoordsEl = q('dg-btn-coords');
      btnNumsEl = q('dg-btn-nums');
      chkRenjuEl = q('dg-chk-renju');
      moveInfoEl = q('dg-move-info');
      consentEl = q('dg-consent');
      consentTextEl = q('dg-consent-text');
      consentOkEl = q('dg-consent-ok');
      consentNoEl = q('dg-consent-no');

      if (btnCoordsEl) {
        btnCoordsEl.addEventListener('click', function () {
          showCoords = !showCoords;
          if (cfg && typeof cfg.onDisplayPrefsChange === 'function') {
            cfg.onDisplayPrefsChange({ showCoords: showCoords, showNums: showNums, renju: renju });
          }
          renderUi();
        });
      }
      if (btnNumsEl) {
        btnNumsEl.addEventListener('click', function () {
          showNums = !showNums;
          if (cfg && typeof cfg.onDisplayPrefsChange === 'function') {
            cfg.onDisplayPrefsChange({ showCoords: showCoords, showNums: showNums, renju: renju });
          }
          renderUi();
        });
      }

      // Quick emote buttons (strictly short ASCII token over the wire!)
      var emotesWrap = q('dg-emotes');
      if (emotesWrap) {
        for (var i = 0; i < QUICK_EMOTES.length; i++) {
          (function (em) {
            var b = document.createElement('button');
            b.type = 'button';
            b.className = 'dg-emote-btn';
            b.title = uiLang === 'en' ? em.labelEn : em.label;
            b.innerHTML =
              '<span class="dg-em-ico">' + em.icon + '</span>' +
              '<span class="dg-em-txt">' + (uiLang === 'en' ? em.shortLabelEn : em.shortLabel) + '</span>';
            b.addEventListener('click', function () {
              setMood('self', em.mood, 2400);
              showAvatarBubble('self', uiLang === 'en' ? em.textEn : em.text, 2600);
              sendRelay({ t: 'v_gomoku_emote', id: em.id });
            });
            emotesWrap.appendChild(b);
          })(QUICK_EMOTES[i]);
        }
      }

      // Board interactions
      if (canvas) {
        canvas.addEventListener('mousemove', function (ev) {
          var cell = pointerToCell(ev);
          var changed =
            (!localHover && cell) ||
            (localHover && !cell) ||
            (localHover && cell && (localHover.r !== cell.r || localHover.c !== cell.c));
          if (changed) {
            localHover = cell;
            drawBoard();
            if (!finished && getCurrentTurn() === getSelfColor()) {
              sendHoverThrottled(cell);
            }
          }
        });
        canvas.addEventListener('mouseleave', function () {
          if (localHover) {
            localHover = null;
            drawBoard();
            sendHoverThrottled(null);
          }
        });
        canvas.addEventListener('click', function (ev) {
          var cell = pointerToCell(ev);
          if (!cell || finished) return;
          if (isWaitingPeer()) {
            showAvatarBubble(
              'self',
              cfg && cfg.waitingInvited
                ? tr('⏳ 正在等对方接受邀请，想先练手可点右上角「🤖 单人 AI」', '⏳ Waiting for peer — click "Solo AI" to practice.')
                : tr('🎮 点右上角「邀请好友对弈」开始联机，或点「🤖 单人 AI」先练手', '🎮 Click "Invite Friend" above to play, or "Solo AI" to practice.'),
              2600,
            );
            return;
          }
          if (getCurrentTurn() !== getSelfColor()) {
            showAvatarBubble('self', tr('还没轮到你落子喵~', 'Not your turn yet, meow~'), 1800);
            return;
          }
          sendHoverThrottled(null);
          applyMove(cell.r, cell.c, getSelfColor(), false);
        });
      }

      // Undo / Resign / Rematch / Renju
      if (btnUndoEl) {
        btnUndoEl.addEventListener('click', triggerUndo);
      }

      if (btnResignEl) {
        btnResignEl.addEventListener('click', function () {
          if (finished || moves.length === 0) return;
          resignedBy = getSelfColor();
          finished = true;
          winner = getPeerColor();
          peerScore += 1;
          pendingUndoIn = false;
          pendingUndoOut = false;
          pendingUndoSeq = -1;
          pendingRematchIn = false;
          pendingRematchOut = false;
          awaitingStateSync = false;
          peerHover = null;
          notifyGameResult('loss');
          sendRelay({ t: 'v_gomoku_resign', round: roundSeq, byColor: resignedBy });
          showAvatarBubble('self', tr('🏳️ 这局认输，换先再来！', '🏳️ Resigned — let us rematch!'), 2800);
          renderUi();
        });
      }

      if (btnRematchEl) {
        btnRematchEl.addEventListener('click', triggerRematch);
      }

      if (chkRenjuEl) {
        chkRenjuEl.addEventListener('change', function () {
          if (moves.length > 0) return;
          renju = Boolean(chkRenjuEl && chkRenjuEl.checked);
          awaitingStateSync = false;
          if (cfg && typeof cfg.onDisplayPrefsChange === 'function') {
            cfg.onDisplayPrefsChange({ showCoords: showCoords, showNums: showNums, renju: renju });
          }
          sendRelay({ t: 'v_gomoku_rule', round: roundSeq, renju: renju });
          renderUi();
        });
      }

      if (consentOkEl) {
        consentOkEl.addEventListener('click', function () {
          if (pendingUndoIn) {
            pendingUndoIn = false;
            var undoSeq = pendingUndoSeq > 0 ? pendingUndoSeq : moves.length;
            pendingUndoSeq = -1;
            sendRelay({ t: 'v_gomoku_undo_res', round: roundSeq, accepted: true, seq: undoSeq });
            performUndo(true);
          } else if (pendingRematchIn) {
            pendingRematchIn = false;
            sendRelay({
              t: 'v_gomoku_rematch_res',
              accepted: true,
              nextRound: roundSeq + 1,
              renju: renju,
            });
            resetForRound(roundSeq + 1, renju);
          }
        });
      }

      if (consentNoEl) {
        consentNoEl.addEventListener('click', function () {
          if (pendingUndoIn) {
            pendingUndoIn = false;
            pendingUndoSeq = -1;
            sendRelay({ t: 'v_gomoku_undo_res', round: roundSeq, accepted: false });
            renderUi();
          } else if (pendingRematchIn) {
            pendingRematchIn = false;
            sendRelay({ t: 'v_gomoku_rematch_res', accepted: false });
            renderUi();
          }
        });
      }

      // Reset session state (preserving user's saved display preferences)
      roundSeq = 1;
      if (typeof cfg.showCoords === 'boolean') showCoords = cfg.showCoords;
      if (typeof cfg.showNums === 'boolean') showNums = cfg.showNums;
      renju = !isLiveMode() && typeof cfg.initialRenju === 'boolean' ? cfg.initialRenju : false;
      moves = [];
      finished = false;
      winner = 0;
      resignedBy = 0;
      winLine = null;
      localHover = null;
      peerHover = null;
      lastHoverSentAt = 0;
      lastHoverSentKey = '';
      pulseAnim = null;
      pawAnim = null;
      pendingUndoIn = false;
      pendingUndoOut = false;
      pendingUndoSeq = -1;
      pendingRematchIn = false;
      pendingRematchOut = false;
      awaitingStateSync = false;
      lastStateSyncReqAt = 0;
      selfScore = 0;
      peerScore = 0;
      selfMood = 'normal';
      peerMood = 'normal';

      if (typeof ResizeObserver === 'function') {
        resizeObserver = new ResizeObserver(function () {
          layoutBoardBox();
        });
        if (appEl) resizeObserver.observe(appEl);
        if (mainAreaEl) resizeObserver.observe(mainAreaEl);
      }

      renderAvatars();
      renderUi();
      layoutBoardBox();

      if (!isLiveMode() && !isWaitingPeer() && getCurrentTurn() === getPeerColor()) {
        scheduleDemoAiReply();
      }
    }

    function updateParticipants(patch) {
      if (!mounted || !cfg) return;
      if (patch.hostNick) cfg.hostNick = patch.hostNick;
      if (patch.hostBreed) cfg.hostBreed = patch.hostBreed;
      if (typeof patch.hostAvatarDataUrl === 'string') cfg.hostAvatarDataUrl = patch.hostAvatarDataUrl;
      if (typeof patch.hostPawDataUrl === 'string') cfg.hostPawDataUrl = patch.hostPawDataUrl;
      if (patch.peerNick) cfg.peerNick = patch.peerNick;
      if (patch.peerBreed) cfg.peerBreed = patch.peerBreed;
      if (typeof patch.peerAvatarDataUrl === 'string') cfg.peerAvatarDataUrl = patch.peerAvatarDataUrl;
      if (typeof patch.peerPawDataUrl === 'string') cfg.peerPawDataUrl = patch.peerPawDataUrl;
      if (typeof patch.waitingInvited === 'boolean') cfg.waitingInvited = patch.waitingInvited;
      renderAvatars();
      renderUi();
    }

    function detachLive(noticeText) {
      if (!mounted || !cfg) return;
      cfg.sendRelay = null;
      pendingUndoIn = false;
      pendingUndoOut = false;
      pendingUndoSeq = -1;
      pendingRematchIn = false;
      pendingRematchOut = false;
      awaitingStateSync = false;
      lastStateSyncReqAt = 0;
      peerHover = null;
      if (noticeText) {
        showAvatarBubble('peer', noticeText, 3600);
      }
      renderUi();
    }

    function notifyBubble(who, text, ms) {
      if (!mounted) return;
      showAvatarBubble(who, text, ms);
    }

    function playNoticeSound() {
      if (audio) audio.playNotice();
    }

    function unmount() {
      if (!mounted) return;
      mounted = false;
      if (animRafId !== null) {
        window.cancelAnimationFrame(animRafId);
        animRafId = null;
      }
      pulseAnim = null;
      pawAnim = null;
      clearPawOverlay();
      if (aiTimer !== null) {
        window.clearTimeout(aiTimer);
        aiTimer = null;
      }
      if (selfMoodTimer !== null) window.clearTimeout(selfMoodTimer);
      if (peerMoodTimer !== null) window.clearTimeout(peerMoodTimer);
      if (selfBubbleTimer !== null) window.clearTimeout(selfBubbleTimer);
      if (peerBubbleTimer !== null) window.clearTimeout(peerBubbleTimer);
      selfMoodTimer = null;
      peerMoodTimer = null;
      selfBubbleTimer = null;
      peerBubbleTimer = null;
      if (resizeObserver) {
        resizeObserver.disconnect();
        resizeObserver = null;
      }
      if (audio) {
        audio.dispose();
        audio = null;
      }
      if (rootEl && rootEl.parentNode) {
        rootEl.parentNode.removeChild(rootEl);
      }
      rootEl = null;
      appEl = null;
      mainAreaEl = null;
      boardWrapEl = null;
      sideEl = null;
      compactStatusEl = null;
      canvas = null;
      ctx2d = null;
      pawOverlayCanvas = null;
      pawOverlayCtx = null;
      selfAvatarEl = null;
      peerAvatarEl = null;
      cfg = null;
      pawStyleCache = Object.create(null);
      pawStyleOrder.length = 0;
      pawSpriteCache = Object.create(null);
      pawSpriteOrder.length = 0;
      awaitingStateSync = false;
      lastStateSyncReqAt = 0;
    }

    function setPrivacyPaused(active) {
      var next = Boolean(active);
      if (privacyPaused === next) return;
      privacyPaused = next;
      if (privacyPaused) {
        if (animRafId !== null) {
          window.cancelAnimationFrame(animRafId);
          animRafId = null;
        }
        pawAnim = null;
        pulseAnim = null;
        clearPawOverlay();
      } else if (mounted) {
        drawBoard();
      }
    }

    function triggerUndo() {
      if (!mounted || isWaitingPeer()) return;
      if (finished || moves.length === 0 || pendingUndoOut || pendingUndoIn) return;
      if (!isLiveMode()) {
        performUndo(false);
        return;
      }
      pendingUndoOut = true;
      sendRelay({ t: 'v_gomoku_undo_req', round: roundSeq, seq: moves.length });
      showAvatarBubble('self', tr('↩️ 向对方申请悔棋中…', '↩️ Requesting undo…'), 2200);
      renderUi();
    }

    function exportSoloResume() {
      if (!mounted || isLiveMode() || isWaitingPeer()) return null;
      if (moves.length === 0 && roundSeq === 1 && selfScore === 0 && peerScore === 0 && !finished) {
        return null;
      }
      var compact = [];
      for (var i = 0; i < moves.length; i++) {
        compact.push(moves[i].r * BOARD_SIZE + moves[i].c);
      }
      return {
        v: 1,
        roundSeq: roundSeq,
        renju: Boolean(renju),
        m: compact,
        selfScore: selfScore,
        peerScore: peerScore,
        resignedBy: resignedBy,
        boardOnly: Boolean(boardOnlyActive),
        savedAt: Date.now(),
      };
    }

    function restoreSoloResume(snap) {
      if (!mounted || isLiveMode() || isWaitingPeer()) return false;
      if (!snap || typeof snap !== 'object' || snap.v !== 1) return false;
      var savedAt = Number(snap.savedAt);
      if (!Number.isFinite(savedAt) || Date.now() - savedAt > 86400000 || savedAt > Date.now() + 60000) {
        return false;
      }
      var rSeq = Number(snap.roundSeq);
      var sScore = Number(snap.selfScore);
      var pScore = Number(snap.peerScore);
      if (!Number.isInteger(rSeq) || rSeq < 1 || rSeq > MAX_ROUND_SEQ) return false;
      if (!Number.isInteger(sScore) || sScore < 0 || sScore > MAX_SCORE) return false;
      if (!Number.isInteger(pScore) || pScore < 0 || pScore > MAX_SCORE) return false;
      var nextRenju = Boolean(snap.renju);
      var validated = validateStateSyncMoves(snap.m, null, nextRenju);
      if (!validated) return false;

      if (aiTimer !== null) {
        window.clearTimeout(aiTimer);
        aiTimer = null;
      }
      roundSeq = rSeq;
      renju = nextRenju;
      moves = validated.moves;
      selfScore = sScore;
      peerScore = pScore;
      var rBy = Number(snap.resignedBy);
      resignedBy = rBy === BLACK || rBy === WHITE ? rBy : 0;
      winLine = validated.win ? validated.win.line : null;
      if (validated.win) {
        finished = true;
        winner = validated.win.winner;
        resignedBy = 0;
      } else if (resignedBy && moves.length > 0) {
        finished = true;
        winner = oppOf(resignedBy);
      } else if (moves.length >= BOARD_SIZE * BOARD_SIZE) {
        finished = true;
        winner = 0;
      } else {
        finished = false;
        winner = 0;
      }
      localHover = null;
      peerHover = null;
      pendingUndoIn = false;
      pendingUndoOut = false;
      pendingUndoSeq = -1;
      pendingRematchIn = false;
      pendingRematchOut = false;
      pulseAnim = null;
      pawAnim = null;
      clearPawOverlay();
      if (snap.boardOnly) {
        setBoardOnlyMode(true);
      }
      renderUi();
      layoutBoardBox();
      if (!finished && getCurrentTurn() === getPeerColor()) {
        scheduleDemoAiReply();
      }
      return true;
    }

    function triggerRematch() {
      if (!mounted || isWaitingPeer()) return;
      if (!finished && moves.length === 0) return;
      if (!isLiveMode()) {
        resetForRound(roundSeq + 1, renju);
        showAvatarBubble('self', tr('🔄 换先开始新一局！', '🔄 New round — sides swapped!'), 2200);
        return;
      }
      if (pendingRematchIn) {
        pendingRematchIn = false;
        sendRelay({
          t: 'v_gomoku_rematch_res',
          accepted: true,
          nextRound: roundSeq + 1,
          renju: renju,
        });
        resetForRound(roundSeq + 1, renju);
        return;
      }
      if (pendingRematchOut) return;
      pendingRematchOut = true;
      sendRelay({ t: 'v_gomoku_rematch_req', nextRound: roundSeq + 1, renju: renju });
      showAvatarBubble('self', tr('🔄 邀请对方换先再来一局~', '🔄 Inviting peer to rematch~'), 2400);
      renderUi();
    }

    function setStealthMode(active) {
      var next = Boolean(active);
      if (stealthMode === next) return;
      stealthMode = next;
      if (mounted) {
        drawBoard();
        drawPawOverlay();
      }
    }

    function setBoardOnlyMode(active) {
      var next = Boolean(active);
      var hostEl = appEl || document.getElementById('dg-app');
      var vw = (hostEl && hostEl.clientWidth) || window.innerWidth || 540;
      var vh = (hostEl && hostEl.clientHeight) || window.innerHeight || 540;
      var isSmallWin = vw < 430 || vh < 410;
      if (next) {
        manualBoardOnly = true;
        userExitedAutoBoardOnly = false;
      } else {
        manualBoardOnly = false;
        userExitedAutoBoardOnly = isSmallWin;
      }
      if (mounted) {
        layoutBoardBox();
      }
    }

    function isBoardOnlyMode() {
      return boardOnlyActive;
    }

    function setDisplayPrefs(patch) {
      if (!patch || typeof patch !== 'object') return;
      if (typeof patch.showCoords === 'boolean') showCoords = patch.showCoords;
      if (typeof patch.showNums === 'boolean') showNums = patch.showNums;
      if (typeof patch.renju === 'boolean' && moves.length === 0) {
        renju = patch.renju;
        if (isLiveMode()) {
          sendRelay({ t: 'v_gomoku_rule', round: roundSeq, renju: renju });
        }
      }
      if (mounted) {
        renderUi();
      }
    }

    function getDisplayPrefs() {
      return {
        showCoords: Boolean(showCoords),
        showNums: Boolean(showNums),
        renju: Boolean(renju),
        boardOnly: Boolean(boardOnlyActive),
      };
    }

    return {
      mount: mount,
      unmount: unmount,
      handleRemoteRelay: handleRemoteRelay,
      requestStateSync: requestStateSync,
      updateParticipants: updateParticipants,
      detachLive: detachLive,
      notifyBubble: notifyBubble,
      playNoticeSound: playNoticeSound,
      layoutBoardBox: layoutBoardBox,
      setPrivacyPaused: setPrivacyPaused,
      setStealthMode: setStealthMode,
      setBoardOnlyMode: setBoardOnlyMode,
      isBoardOnlyMode: isBoardOnlyMode,
      setDisplayPrefs: setDisplayPrefs,
      getDisplayPrefs: getDisplayPrefs,
      triggerUndo: triggerUndo,
      triggerRematch: triggerRematch,
      exportSoloResume: exportSoloResume,
      restoreSoloResume: restoreSoloResume,
      clearPawOverlay: clearPawOverlay,
    };
  }

  // ===========================================================================
  // 5. KUROCAT SKILLS API V3.1 BRIDGE & LIFECYCLE
  // ===========================================================================

  var SDK = typeof window.KuroSkill !== 'undefined' ? window.KuroSkill : null;
  var STATS_STORAGE_KEY = 'dual_gomoku_stats_v1';

  var dgAppEl = document.getElementById('dg-app');
  var mountEl = document.getElementById('dg-mount');
  var livePillEl = document.getElementById('dg-live-pill');
  var statsPillEl = document.getElementById('dg-stats-pill');
  var btnInviteEl = document.getElementById('dg-btn-invite');
  var btnSoloEl = document.getElementById('dg-btn-solo');
  var btnBoardOnlyEl = document.getElementById('dg-btn-board-only');
  var btnStealthEl = document.getElementById('dg-btn-stealth');
  var btnBossEl = document.getElementById('dg-btn-boss');
  var btnHideEl = document.getElementById('dg-btn-hide');
  var btnKeysEl = document.getElementById('dg-btn-keys');
  var btnMuteEl = document.getElementById('dg-btn-mute');
  var boDotEl = document.getElementById('dg-bo-dot');
  var boStatusEl = document.getElementById('dg-bo-status');
  var boRematchEl = document.getElementById('dg-bo-rematch');
  var boStealthEl = document.getElementById('dg-bo-stealth');
  var boKeysEl = document.getElementById('dg-bo-keys');
  var boRestoreEl = document.getElementById('dg-bo-restore');
  var inviteBannerEl = document.getElementById('dg-invite-banner');
  var inviteTextEl = document.getElementById('dg-invite-text');
  var inviteAcceptEl = document.getElementById('dg-invite-accept');
  var inviteDeclineEl = document.getElementById('dg-invite-decline');
  var bossCoverEl = document.getElementById('dg-boss-cover');
  var bossTitleEl = document.getElementById('dg-boss-title');
  var bossListEl = document.getElementById('dg-boss-list');
  var bossFootEl = document.getElementById('dg-boss-foot');
  var bossDotEl = document.getElementById('dg-boss-dot');
  var bossResumeEl = document.getElementById('dg-boss-resume');
  var keysModalEl = document.getElementById('dg-keys-modal');
  var keysTitleEl = document.getElementById('dg-keys-title');
  var keysCloseEl = document.getElementById('dg-keys-close');
  var tabHotkeysEl = document.getElementById('dg-tab-hotkeys');
  var tabPrefsEl = document.getElementById('dg-tab-prefs');
  var paneHotkeysEl = document.getElementById('dg-pane-hotkeys');
  var panePrefsEl = document.getElementById('dg-pane-prefs');
  var prefSizeTitleEl = document.getElementById('dg-pref-size-title');
  var prefSizeGroupEl = document.getElementById('dg-pref-size-group');
  var prefSizeMetaEl = document.getElementById('dg-pref-size-meta');
  var prefOptsTitleEl = document.getElementById('dg-pref-opts-title');
  var prefTogglesEl = document.getElementById('dg-pref-toggles');
  var keysHintEl = document.getElementById('dg-keys-hint');
  var keysListEl = document.getElementById('dg-keys-list');
  var keysFeedbackEl = document.getElementById('dg-keys-feedback');
  var keysNoteEl = document.getElementById('dg-keys-note');
  var keysResetAllEl = document.getElementById('dg-keys-reset-all');
  var keysDoneEl = document.getElementById('dg-keys-done');

  var SIZE_PRESETS = {
    auto: null,
    mini: { w: 240, h: 272, boardOnly: true },
    compact: { w: 340, h: 390, boardOnly: false },
    classic: { w: 540, h: 540, boardOnly: false },
  };

  var HOTKEY_CODE_RE =
    /^(?:Escape|Space|Tab|Enter|Backquote|Minus|Equal|BracketLeft|BracketRight|Backslash|Semicolon|Quote|Comma|Period|Slash|Key[A-Z]|Digit[0-9]|F(?:[1-9]|1[0-2])|Arrow(?:Up|Down|Left|Right)|Home|End|PageUp|PageDown|Insert|Numpad[0-9])$/;

  var HOTKEY_DEFS = [
    {
      id: 'quickHide',
      defaultKey: 'Alt+KeyH',
      nameZh: '快捷隐藏窗口',
      nameEn: 'Quick Hide Window',
      descZh: '立即收起棋盘并保存进度，点桌宠挂件续盘',
      descEn: 'Hide window instantly (saves board; click Dock to resume)',
    },
    {
      id: 'bossKey',
      defaultKey: 'Escape',
      nameZh: '老板键伪装',
      nameEn: 'Boss Key Disguise',
      descZh: '一键切换工作便签遮罩并静音（联机不断线）',
      descEn: 'Toggle Work Notes cover & mute (keeps co-op alive)',
    },
    {
      id: 'boardOnly',
      defaultKey: 'KeyB',
      nameZh: '纯棋盘 / 正常视图',
      nameEn: 'Board-Only / Normal',
      descZh: '一键切换纯棋盘迷你小窗或返回正常界面',
      descEn: 'Toggle Board-Only mini view or restore full UI',
    },
    {
      id: 'stealth',
      defaultKey: 'KeyS',
      nameZh: '低调摸鱼配色',
      nameEn: 'Stealth Theme',
      descZh: '切换浅灰极简纸感与暖木棋盘',
      descEn: 'Toggle low-key matte paper & warm wood themes',
    },
    {
      id: 'undo',
      defaultKey: 'Ctrl+KeyZ',
      nameZh: '悔棋',
      nameEn: 'Undo Move',
      descZh: '单人立即悔棋，联机向对方发起悔棋请求',
      descEn: 'Instant undo in solo, or request undo in co-op',
    },
    {
      id: 'mute',
      defaultKey: 'KeyM',
      nameZh: '音效静音',
      nameEn: 'Mute Sound',
      descZh: '一键开关落子与提示音效',
      descEn: 'Toggle stone clack & notice sounds',
    },
  ];

  function createDefaultHotkeys() {
    var map = Object.create(null);
    for (var i = 0; i < HOTKEY_DEFS.length; i++) {
      map[HOTKEY_DEFS[i].id] = HOTKEY_DEFS[i].defaultKey;
    }
    return map;
  }

  function sanitizeHotkeySpec(raw) {
    if (typeof raw !== 'string') return null;
    var trimmed = raw.trim();
    if (!trimmed) return '';
    var parts = trimmed.split('+');
    var ctrl = false;
    var alt = false;
    var shift = false;
    var code = '';
    for (var i = 0; i < parts.length; i++) {
      var p = parts[i].trim();
      if (!p) return null;
      if (p === 'Ctrl' || p === 'Control' || p === 'Meta' || p === 'Cmd') {
        ctrl = true;
      } else if (p === 'Alt' || p === 'Option') {
        alt = true;
      } else if (p === 'Shift') {
        shift = true;
      } else if (!code && HOTKEY_CODE_RE.test(p)) {
        code = p;
      } else {
        return null;
      }
    }
    if (!code) return null;
    return (ctrl ? 'Ctrl+' : '') + (alt ? 'Alt+' : '') + (shift ? 'Shift+' : '') + code;
  }

  function keyFallbackToCode(key) {
    if (typeof key !== 'string' || !key) return '';
    if (key === 'Escape' || key === 'Esc') return 'Escape';
    if (key === ' ') return 'Space';
    if (key === 'Tab' || key === 'Enter' || key === 'Home' || key === 'End' || key === 'PageUp' || key === 'PageDown' || key === 'Insert') {
      return key;
    }
    if (key === '`' || key === '~') return 'Backquote';
    if (key === '-' || key === '_') return 'Minus';
    if (key === '=' || key === '+') return 'Equal';
    if (key === '[' || key === '{') return 'BracketLeft';
    if (key === ']' || key === '}') return 'BracketRight';
    if (key === '\\' || key === '|') return 'Backslash';
    if (key === ';' || key === ':') return 'Semicolon';
    if (key === "'" || key === '"') return 'Quote';
    if (key === ',' || key === '<') return 'Comma';
    if (key === '.' || key === '>') return 'Period';
    if (key === '/' || key === '?') return 'Slash';
    if (/^[a-zA-Z]$/.test(key)) return 'Key' + key.toUpperCase();
    if (/^[0-9]$/.test(key)) return 'Digit' + key;
    if (/^F(?:[1-9]|1[0-2])$/.test(key)) return key;
    if (key === 'ArrowUp' || key === 'ArrowDown' || key === 'ArrowLeft' || key === 'ArrowRight') return key;
    return '';
  }

  function isModifierOnlyEvent(ev) {
    var k = ev && typeof ev.key === 'string' ? ev.key : '';
    var c = ev && typeof ev.code === 'string' ? ev.code : '';
    if (k === 'Control' || k === 'Alt' || k === 'Shift' || k === 'Meta') return true;
    return (
      c === 'ControlLeft' ||
      c === 'ControlRight' ||
      c === 'AltLeft' ||
      c === 'AltRight' ||
      c === 'ShiftLeft' ||
      c === 'ShiftRight' ||
      c === 'MetaLeft' ||
      c === 'MetaRight'
    );
  }

  function normalizeKeyEvent(ev) {
    if (!ev || isModifierOnlyEvent(ev)) return '';
    var rawCode = typeof ev.code === 'string' && HOTKEY_CODE_RE.test(ev.code) ? ev.code : keyFallbackToCode(ev.key);
    if (!rawCode || !HOTKEY_CODE_RE.test(rawCode)) return '';
    var ctrl = Boolean(ev.ctrlKey || ev.metaKey);
    var alt = Boolean(ev.altKey);
    var shift = Boolean(ev.shiftKey);
    return (ctrl ? 'Ctrl+' : '') + (alt ? 'Alt+' : '') + (shift ? 'Shift+' : '') + rawCode;
  }

  function formatHotkeyCode(code) {
    if (!code) return '';
    if (code === 'Escape') return 'Esc';
    if (code === 'Backquote') return '`';
    if (code === 'Space') return 'Space';
    if (code === 'Minus') return '-';
    if (code === 'Equal') return '=';
    if (code === 'BracketLeft') return '[';
    if (code === 'BracketRight') return ']';
    if (code === 'Backslash') return '\\';
    if (code === 'Semicolon') return ';';
    if (code === 'Quote') return "'";
    if (code === 'Comma') return ',';
    if (code === 'Period') return '.';
    if (code === 'Slash') return '/';
    if (code === 'ArrowUp') return '↑';
    if (code === 'ArrowDown') return '↓';
    if (code === 'ArrowLeft') return '←';
    if (code === 'ArrowRight') return '→';
    if (code.indexOf('Key') === 0 && code.length === 4) return code.slice(3);
    if (code.indexOf('Digit') === 0 && code.length === 6) return code.slice(5);
    if (code.indexOf('Numpad') === 0) return 'Num' + code.slice(6);
    return code;
  }

  function formatHotkeyLabel(spec) {
    if (!spec) return tr('未设置', 'Unbound');
    var parts = spec.split('+');
    var out = [];
    for (var i = 0; i < parts.length; i++) {
      var p = parts[i];
      if (p === 'Ctrl' || p === 'Alt' || p === 'Shift') {
        out.push(p);
      } else {
        out.push(formatHotkeyCode(p));
      }
    }
    return out.join(' + ');
  }

  function getHotkeyDef(id) {
    for (var i = 0; i < HOTKEY_DEFS.length; i++) {
      if (HOTKEY_DEFS[i].id === id) return HOTKEY_DEFS[i];
    }
    return null;
  }

  function getHotkeyActionName(id) {
    var def = getHotkeyDef(id);
    if (!def) return id;
    return uiLang === 'en' ? def.nameEn : def.nameZh;
  }

  function getHotkeyHintSuffix(id) {
    var spec = hotkeys[id];
    return spec ? ' (' + formatHotkeyLabel(spec) + ')' : '';
  }

  var mod = createDualGomokuModule();
  var hostNick = '';
  var hostBreed = 'black';
  var hostAvatarDataUrl = '';
  var hostPawDataUrl = '';
  var currentRoom = null;
  var liveCoop = false;
  var waitingMode = false;
  var waitingInvite = false;
  var userChoseSolo = false;
  var soundMuted = false;
  var stealthMode = false;
  var prefBoardOnly = false;
  var prefShowCoords = true;
  var prefShowNums = true;
  var prefRenju = false;
  var prefSizePreset = 'auto';
  var savedWinSize = null;
  var prefsLoaded = false;
  var lastViewportW = 0;
  var lastViewportH = 0;
  var resizeSaveTimer = null;
  var bossDisguised = false;
  var quickHiding = false;
  var keysModalOpen = false;
  var activeSettingsTab = 'hotkeys';
  var recordingActionId = '';
  var keysFeedbackText = '';
  var hotkeys = createDefaultHotkeys();
  var pendingSoloResume = null;
  var boardOnlySmallWin = false;
  var lastTurnState = null;
  var lastDockKey = '';
  var lastTurnBubbleAt = 0;
  var stats = { wins: 0, losses: 0, draws: 0, muted: false, stealth: false };

  function getEffectiveHostNick() {
    return hostNick || tr('小黑猫', 'KuroCat');
  }

  function syncBossCoverLocale() {
    if (bossTitleEl) bossTitleEl.textContent = tr('今日待办清单', 'Daily Work Notes');
    if (bossFootEl) bossFootEl.textContent = tr('本地草稿 · 已自动保存', 'Local draft · Auto-saved');
    if (bossListEl) {
      var spans = bossListEl.querySelectorAll('span');
      var items =
        uiLang === 'en'
          ? [
              'Sync weekly spec updates & API fields',
              'Review regression cases & edge notes',
              'Double-check release checklist & config',
              'Follow up cross-team review timeline',
            ]
          : [
              '核对本周需求文档与接口字段',
              '整理回归测试用例与边界说明',
              '复核发布前检查清单与配置项',
              '同步跨组评审纪要并更新排期',
            ];
      for (var bi = 0; bi < spans.length && bi < items.length; bi++) {
        spans[bi].textContent = items[bi];
      }
    }
  }

  function syncBoardOnlyBar(state) {
    var s = state || lastTurnState;
    if (boDotEl && s) {
      boDotEl.className = 'dg-stone-dot ' + (s.selfColor === WHITE ? 'white' : 'black') + (s.phase === 'my_turn' ? ' is-my-turn' : '');
    }
    if (boRematchEl && s) {
      boRematchEl.classList.toggle('hidden', !s.finished);
      boRematchEl.title = tr('换先再来一局', 'Rematch (swap sides)');
    }
    if (boStatusEl && s) {
      var score = s.selfScore + ':' + s.peerScore;
      var txt = '';
      if (s.phase === 'my_turn') {
        txt = tr('轮到你 · ', 'Your turn · ') + score;
      } else if (s.phase === 'peer_turn') {
        txt = tr('等对方 · ', 'Waiting · ') + score;
      } else if (s.phase === 'win') {
        txt = tr('🏆 胜 ', '🏆 Win ') + score;
      } else if (s.phase === 'loss') {
        txt = tr('😿 负 ', '😿 Loss ') + score;
      } else if (s.phase === 'draw') {
        txt = tr('🤝 和 ', '🤝 Draw ') + score;
      } else {
        txt = tr('待开局 · ', 'Ready · ') + score;
      }
      if (!boardOnlySmallWin && mod.isBoardOnlyMode()) {
        txt += tr(' · 可拖边缘缩小', ' · Drag edge to shrink');
      }
      boStatusEl.textContent = txt;
      boStatusEl.title = txt;
    }
  }

  function handleBoardOnlyChange(active, isSmallWin) {
    boardOnlySmallWin = Boolean(isSmallWin);
    if (btnBoardOnlyEl) {
      btnBoardOnlyEl.classList.toggle('active', Boolean(active));
      btnBoardOnlyEl.setAttribute('aria-pressed', active ? 'true' : 'false');
    }
    syncBoardOnlyBar(lastTurnState);
  }

  function syncHotkeyTooltips() {
    if (btnBoardOnlyEl) {
      btnBoardOnlyEl.title =
        tr(
          '切换纯棋盘摸鱼模式（隐藏侧栏与头像，可拖窗口边缘缩至 220×248）',
          'Switch to Board-Only mode (drag window edge down to 220x248)',
        ) + getHotkeyHintSuffix('boardOnly');
    }
    if (boRestoreEl) {
      boRestoreEl.title = tr('返回正常完整界面', 'Return to full normal view') + getHotkeyHintSuffix('boardOnly');
    }
    var stealthTitle =
      (stealthMode
        ? tr('当前为低调摸鱼配色（点击切回暖木棋盘）', 'Stealth paper theme active (click for Warm Kaya wood)')
        : tr('切换低调摸鱼配色（浅灰极简纸感）', 'Switch to low-key Stealth paper theme')) +
      getHotkeyHintSuffix('stealth');
    if (btnStealthEl) btnStealthEl.title = stealthTitle;
    if (boStealthEl) boStealthEl.title = stealthTitle;
    if (btnBossEl) {
      btnBossEl.title =
        tr('老板键：一键伪装工作便签（联机不断线，自动静音）', 'Boss Key: disguise as Work Notes (keeps co-op, auto-mutes)') +
        getHotkeyHintSuffix('bossKey');
    }
    if (bossResumeEl) {
      bossResumeEl.title = tr('返回棋局', 'Resume board') + getHotkeyHintSuffix('bossKey');
    }
    if (btnHideEl) {
      btnHideEl.title =
        tr(
          '快捷隐藏窗口（自动保存当前棋局，点桌宠身旁挂件可一键续盘）',
          'Quick Hide window (saves board; click cat Dock badge to resume)',
        ) + getHotkeyHintSuffix('quickHide');
    }
    if (btnKeysEl) {
      btnKeysEl.title = tr(
        '快捷键、窗口大小与偏好设置（自动记住上次设置）',
        'Hotkeys, window size & preferences (auto-saved)',
      );
    }
    if (boKeysEl) {
      boKeysEl.title = tr(
        '快捷键、窗口大小与偏好设置（自动记住上次设置）',
        'Hotkeys, window size & preferences (auto-saved)',
      );
    }
    if (btnMuteEl) {
      btnMuteEl.title =
        (soundMuted
          ? tr('音效已静音（点击开启）', 'Sound muted (click to unmute)')
          : tr('点击静音落子音效', 'Click to mute sound effects')) + getHotkeyHintSuffix('mute');
    }
    var undoBtn = document.getElementById('dg-btn-undo');
    if (undoBtn) {
      undoBtn.title = tr('悔棋', 'Undo move') + getHotkeyHintSuffix('undo');
    }
  }

  function sanitizeSavedWinSize(raw) {
    if (!raw || typeof raw !== 'object') return null;
    var w = Math.round(Number(raw.w));
    var h = Math.round(Number(raw.h));
    if (!Number.isFinite(w) || !Number.isFinite(h)) return null;
    if (w < 220 || w > 960 || h < 248 || h > 960) return null;
    return { w: w, h: h };
  }

  function sanitizeSizePreset(raw) {
    if (raw === 'auto' || raw === 'mini' || raw === 'compact' || raw === 'classic') {
      return raw;
    }
    return 'auto';
  }

  function tryHostResizeWindow(w, h) {
    if (!SDK || !SDK.window) return;
    try {
      if (typeof SDK.window.setSize === 'function') {
        Promise.resolve(SDK.window.setSize({ width: w, height: h })).catch(function () {});
      } else if (typeof SDK.window.resize === 'function') {
        Promise.resolve(SDK.window.resize(w, h)).catch(function () {});
      }
    } catch (_e) {
      // Host v5.2.7 panel mode does not expose native window resize yet; handled smoothly in-frame
    }
  }

  function applyWindowSizePref() {
    var vpW = Math.round(window.innerWidth || 540);
    var vpH = Math.round(window.innerHeight || 540);
    var target = null;
    if (prefSizePreset !== 'auto' && SIZE_PRESETS[prefSizePreset]) {
      target = SIZE_PRESETS[prefSizePreset];
    } else if (savedWinSize) {
      target = savedWinSize;
    }

    var shouldFrame = Boolean(target && (target.w < vpW - 10 || target.h < vpH - 10));
    if (dgAppEl) {
      if (shouldFrame) {
        var fw = Math.max(220, Math.min(vpW, target.w));
        var fh = Math.max(248, Math.min(vpH, target.h));
        dgAppEl.style.width = fw + 'px';
        dgAppEl.style.height = fh + 'px';
      } else {
        dgAppEl.style.width = '';
        dgAppEl.style.height = '';
      }
    }
    if (document.body && document.body.classList) {
      document.body.classList.toggle('dg-sized-frame', shouldFrame);
    }
    mod.layoutBoardBox();
  }

  function selectSizePreset(presetKey) {
    var clean = sanitizeSizePreset(presetKey);
    prefSizePreset = clean;
    if (clean === 'auto') {
      savedWinSize = null;
      prefBoardOnly = false;
      mod.setBoardOnlyMode(false);
    } else if (SIZE_PRESETS[clean]) {
      var p = SIZE_PRESETS[clean];
      savedWinSize = { w: p.w, h: p.h };
      prefBoardOnly = Boolean(p.boardOnly);
      mod.setBoardOnlyMode(prefBoardOnly);
      tryHostResizeWindow(p.w, p.h);
    }
    applyWindowSizePref();
    saveStats();
    keysFeedbackText = tr(
      '已保存窗口大小偏好（下次打开自动沿用）',
      'Window size preference saved for future launches',
    );
    renderKeysModal();
  }

  function hasNonDefaultPrefs() {
    return (
      prefSizePreset !== 'auto' ||
      savedWinSize !== null ||
      prefBoardOnly !== false ||
      stealthMode !== false ||
      soundMuted !== false ||
      prefShowCoords !== true ||
      prefShowNums !== true ||
      prefRenju !== false
    );
  }

  function resetAllPrefs() {
    prefSizePreset = 'auto';
    savedWinSize = null;
    prefBoardOnly = false;
    stealthMode = false;
    soundMuted = false;
    prefShowCoords = true;
    prefShowNums = true;
    prefRenju = false;
    mod.setBoardOnlyMode(false);
    mod.setDisplayPrefs({ showCoords: true, showNums: true, renju: false });
    applyStealthTheme();
    applyWindowSizePref();
    tryHostResizeWindow(540, 540);
    saveStats();
    keysFeedbackText = tr('已恢复窗口大小与全部默认偏好', 'Window size & preferences reset to defaults');
    renderKeysModal();
  }

  function handleDisplayPrefsChange(nextPrefs) {
    if (!nextPrefs || typeof nextPrefs !== 'object') return;
    if (typeof nextPrefs.showCoords === 'boolean') prefShowCoords = nextPrefs.showCoords;
    if (typeof nextPrefs.showNums === 'boolean') prefShowNums = nextPrefs.showNums;
    if (typeof nextPrefs.renju === 'boolean') prefRenju = nextPrefs.renju;
    saveStats();
    if (keysModalOpen && activeSettingsTab === 'prefs') renderKeysModal();
  }

  function setSettingsTab(tab) {
    activeSettingsTab = tab === 'prefs' ? 'prefs' : 'hotkeys';
    if (activeSettingsTab !== 'hotkeys') recordingActionId = '';
    keysFeedbackText = '';
    renderKeysModal();
  }

  function renderPrefsPane() {
    if (prefSizeTitleEl) {
      prefSizeTitleEl.textContent = tr(
        '窗口 / 棋盘尺寸（每次打开自动保留上次设置）',
        'Window / Board Size (persisted across launches)',
      );
    }
    if (prefOptsTitleEl) {
      prefOptsTitleEl.textContent = tr(
        '视图与棋盘偏好（更改即永久保存）',
        'View & Board Preferences (saved automatically)',
      );
    }
    if (prefSizeGroupEl) {
      var pillLabels = {
        auto: tr('自适应窗口', 'Auto Fit'),
        mini: tr('迷你 240×272', 'Mini 240×272'),
        compact: tr('紧凑 340×390', 'Compact 340×390'),
        classic: tr('经典 540×540', 'Classic 540×540'),
      };
      var pills = prefSizeGroupEl.children || [];
      for (var pi = 0; pi < pills.length; pi++) {
        var pill = pills[pi];
        var key = pill.getAttribute ? pill.getAttribute('data-size') : '';
        if (key && pillLabels[key]) pill.textContent = pillLabels[key];
        if (pill.classList) pill.classList.toggle('active', key === prefSizePreset);
      }
    }
    if (prefSizeMetaEl) {
      var curW = Math.round(window.innerWidth || 540);
      var curH = Math.round(window.innerHeight || 540);
      var savedLabel = savedWinSize
        ? savedWinSize.w + '×' + savedWinSize.h
        : tr('跟随默认 (540×540)', 'Default (540×540)');
      prefSizeMetaEl.textContent = tr(
        '当前窗口 ' + curW + '×' + curH + ' · 已记忆尺寸：' + savedLabel + '（拖窗口边缘也会自动更新）',
        'Current ' + curW + '×' + curH + ' · Saved: ' + savedLabel + ' (dragging edges updates automatically)',
      );
    }
    if (!prefTogglesEl) return;
    while (prefTogglesEl.firstChild) {
      prefTogglesEl.removeChild(prefTogglesEl.firstChild);
    }
    var toggleDefs = [
      {
        label: tr('视图模式', 'View Mode'),
        on: prefBoardOnly,
        onText: tr('纯棋盘', 'Board Only'),
        offText: tr('完整双栏', 'Full UI'),
        toggle: function () {
          prefBoardOnly = !prefBoardOnly;
          if (!prefBoardOnly && prefSizePreset === 'mini') {
            prefSizePreset = 'auto';
            savedWinSize = null;
          }
          mod.setBoardOnlyMode(prefBoardOnly);
          applyWindowSizePref();
          saveStats();
          keysFeedbackText = tr('已保存视图模式偏好', 'View mode preference saved');
          renderKeysModal();
        },
      },
      {
        label: tr('配色主题', 'Theme'),
        on: stealthMode,
        onText: tr('低调浅灰', 'Stealth'),
        offText: tr('暖木棋盘', 'Warm Wood'),
        toggle: function () {
          stealthMode = !stealthMode;
          applyStealthTheme();
          saveStats();
          keysFeedbackText = tr('已保存配色主题偏好', 'Theme preference saved');
          renderKeysModal();
        },
      },
      {
        label: tr('落子音效', 'Sound FX'),
        on: !soundMuted,
        onText: tr('开启', 'On'),
        offText: tr('静音', 'Muted'),
        toggle: function () {
          soundMuted = !soundMuted;
          saveStats();
          keysFeedbackText = tr('已保存音效开关偏好', 'Sound preference saved');
          renderKeysModal();
        },
      },
      {
        label: tr('棋盘坐标 XY', 'Coords XY'),
        on: prefShowCoords,
        onText: tr('显示', 'Show'),
        offText: tr('隐藏', 'Hide'),
        toggle: function () {
          prefShowCoords = !prefShowCoords;
          mod.setDisplayPrefs({ showCoords: prefShowCoords });
          saveStats();
          keysFeedbackText = tr('已保存坐标显示偏好', 'Coordinates preference saved');
          renderKeysModal();
        },
      },
      {
        label: tr('棋子手数 #', 'Move #'),
        on: prefShowNums,
        onText: tr('显示', 'Show'),
        offText: tr('隐藏', 'Hide'),
        toggle: function () {
          prefShowNums = !prefShowNums;
          mod.setDisplayPrefs({ showNums: prefShowNums });
          saveStats();
          keysFeedbackText = tr('已保存手数显示偏好', 'Move numbers preference saved');
          renderKeysModal();
        },
      },
      {
        label: tr('默认黑方禁手', 'Default Renju'),
        on: prefRenju,
        onText: tr('开启', 'On'),
        offText: tr('关闭', 'Off'),
        toggle: function () {
          prefRenju = !prefRenju;
          mod.setDisplayPrefs({ renju: prefRenju });
          saveStats();
          keysFeedbackText = tr('已保存黑方禁手默认偏好', 'Default Renju preference saved');
          renderKeysModal();
        },
      },
    ];

    for (var ti = 0; ti < toggleDefs.length; ti++) {
      (function (item) {
        var btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'dg-pref-toggle' + (item.on ? ' is-on' : '');
        var lbl = document.createElement('span');
        lbl.textContent = item.label;
        var badge = document.createElement('span');
        badge.className = 'dg-pref-badge';
        badge.textContent = item.on ? item.onText : item.offText;
        btn.appendChild(lbl);
        btn.appendChild(badge);
        btn.addEventListener('click', item.toggle);
        prefTogglesEl.appendChild(btn);
      })(toggleDefs[ti]);
    }
  }

  function renderKeysModal() {
    var isPrefs = activeSettingsTab === 'prefs';
    if (keysTitleEl) {
      keysTitleEl.textContent = tr('⚙️ 快捷键与偏好设置', '⚙️ Hotkeys & Settings');
    }
    if (keysCloseEl) keysCloseEl.title = tr('关闭', 'Close');
    if (tabHotkeysEl) {
      tabHotkeysEl.textContent = tr('⌨️ 快捷键', '⌨️ Hotkeys');
      tabHotkeysEl.classList.toggle('active', !isPrefs);
      tabHotkeysEl.setAttribute('aria-selected', !isPrefs ? 'true' : 'false');
    }
    if (tabPrefsEl) {
      tabPrefsEl.textContent = tr('📐 窗口与偏好', '📐 Size & Prefs');
      tabPrefsEl.classList.toggle('active', isPrefs);
      tabPrefsEl.setAttribute('aria-selected', isPrefs ? 'true' : 'false');
    }
    if (paneHotkeysEl) paneHotkeysEl.classList.toggle('hidden', isPrefs);
    if (panePrefsEl) panePrefsEl.classList.toggle('hidden', !isPrefs);

    if (keysHintEl) {
      keysHintEl.textContent = tr(
        '点击按键录制新键位（支持单键或 Ctrl/Alt/Shift 组合），录制时按 Backspace 可清空；可单独或全部恢复默认。',
        'Click any keycap to rebind (single key or Ctrl/Alt/Shift combo). Press Backspace while recording to clear, or reset to defaults anytime.',
      );
    }
    if (keysNoteEl) {
      keysNoteEl.textContent = isPrefs
        ? tr(
            '注：窗口尺寸、纯棋盘、配色、音效与规则均永久保存在本地，每次打开延续上次设置直到再次修改。',
            'Note: Size, view mode, theme, sound & rules persist locally on every launch until you change them.',
          )
        : tr(
            '提示：快捷隐藏后点桌宠身旁 Dock 挂件可一键续盘；所有键位永久保存在本地隔离存储。',
            'Tip: After Quick Hide, click the cat Dock badge to resume. Hotkeys persist locally.',
          );
    }
    if (keysResetAllEl) {
      if (isPrefs) {
        keysResetAllEl.textContent = tr('↺ 恢复默认设置', '↺ Reset Settings');
        keysResetAllEl.disabled = !hasNonDefaultPrefs();
      } else {
        keysResetAllEl.textContent = tr('↺ 恢复默认键位', '↺ Reset Hotkeys');
        var anyModified = false;
        for (var d = 0; d < HOTKEY_DEFS.length; d++) {
          if (hotkeys[HOTKEY_DEFS[d].id] !== HOTKEY_DEFS[d].defaultKey) {
            anyModified = true;
            break;
          }
        }
        keysResetAllEl.disabled = !anyModified;
      }
    }
    if (keysDoneEl) keysDoneEl.textContent = tr('完成', 'Done');
    if (keysFeedbackEl) keysFeedbackEl.textContent = keysFeedbackText;

    if (isPrefs) {
      renderPrefsPane();
      return;
    }

    if (!keysListEl) return;
    while (keysListEl.firstChild) {
      keysListEl.removeChild(keysListEl.firstChild);
    }

    for (var i = 0; i < HOTKEY_DEFS.length; i++) {
      (function (def) {
        var row = document.createElement('div');
        row.className = 'dg-key-row';

        var meta = document.createElement('div');
        meta.className = 'dg-key-meta';

        var nameEl = document.createElement('div');
        nameEl.className = 'dg-key-name';
        nameEl.textContent = uiLang === 'en' ? def.nameEn : def.nameZh;

        var descEl = document.createElement('div');
        descEl.className = 'dg-key-desc';
        descEl.textContent = uiLang === 'en' ? def.descEn : def.descZh;

        meta.appendChild(nameEl);
        meta.appendChild(descEl);

        var ctrl = document.createElement('div');
        ctrl.className = 'dg-key-ctrl';

        var isRec = recordingActionId === def.id;
        var currentSpec = hotkeys[def.id] || '';

        var capBtn = document.createElement('button');
        capBtn.type = 'button';
        capBtn.className =
          'dg-key-cap' + (isRec ? ' is-recording' : '') + (!isRec && !currentSpec ? ' is-unbound' : '');
        capBtn.setAttribute('data-action', def.id);
        capBtn.textContent = isRec ? tr('请按键…', 'Press key…') : formatHotkeyLabel(currentSpec);
        capBtn.title = isRec
          ? tr('按下目标键位完成绑定（Backspace 清空，再次点击取消）', 'Press a key to bind (Backspace to clear, click again to cancel)')
          : tr('点击自定义该快捷键', 'Click to customize this shortcut');
        capBtn.addEventListener('click', function () {
          if (recordingActionId === def.id) {
            recordingActionId = '';
            keysFeedbackText = '';
          } else {
            recordingActionId = def.id;
            keysFeedbackText = tr(
              '正在录制「' + def.nameZh + '」— 请直接按键（Backspace 清空）',
              'Recording "' + def.nameEn + '" — press a key (Backspace to clear)',
            );
          }
          renderKeysModal();
        });

        var resetBtn = document.createElement('button');
        resetBtn.type = 'button';
        resetBtn.className = 'dg-key-reset';
        resetBtn.textContent = '↺';
        resetBtn.disabled = currentSpec === def.defaultKey;
        resetBtn.title =
          tr('恢复默认：', 'Reset default: ') + formatHotkeyLabel(def.defaultKey);
        resetBtn.addEventListener('click', function () {
          if (recordingActionId === def.id) recordingActionId = '';
          var conflictName = applyHotkeyBinding(def.id, def.defaultKey);
          keysFeedbackText = conflictName
            ? tr(
                '已还原「' + def.nameZh + '」为 ' + formatHotkeyLabel(def.defaultKey) + '（已清空冲突项「' + conflictName + '」）',
                'Reset "' + def.nameEn + '" to ' + formatHotkeyLabel(def.defaultKey) + ' (cleared "' + conflictName + '")',
              )
            : tr(
                '已还原「' + def.nameZh + '」为默认键 ' + formatHotkeyLabel(def.defaultKey),
                'Reset "' + def.nameEn + '" to default ' + formatHotkeyLabel(def.defaultKey),
              );
          renderKeysModal();
        });

        ctrl.appendChild(capBtn);
        ctrl.appendChild(resetBtn);
        row.appendChild(meta);
        row.appendChild(ctrl);
        keysListEl.appendChild(row);
      })(HOTKEY_DEFS[i]);
    }
  }

  function applyHotkeyBinding(actionId, spec) {
    var conflictName = '';
    if (spec) {
      for (var i = 0; i < HOTKEY_DEFS.length; i++) {
        var otherId = HOTKEY_DEFS[i].id;
        if (otherId !== actionId && hotkeys[otherId] === spec) {
          hotkeys[otherId] = '';
          conflictName = getHotkeyActionName(otherId);
        }
      }
    }
    hotkeys[actionId] = spec;
    syncHotkeyTooltips();
    saveStats();
    return conflictName;
  }

  function openKeysModal(initialTab) {
    keysModalOpen = true;
    activeSettingsTab = initialTab === 'prefs' ? 'prefs' : 'hotkeys';
    recordingActionId = '';
    keysFeedbackText = '';
    if (keysModalEl) keysModalEl.classList.remove('hidden');
    if (btnKeysEl) btnKeysEl.classList.add('active');
    if (boKeysEl) boKeysEl.classList.add('active');
    renderKeysModal();
  }

  function closeKeysModal() {
    keysModalOpen = false;
    recordingActionId = '';
    keysFeedbackText = '';
    if (keysModalEl) keysModalEl.classList.add('hidden');
    if (btnKeysEl) btnKeysEl.classList.remove('active');
    if (boKeysEl) boKeysEl.classList.remove('active');
  }

  function resetAllHotkeys() {
    recordingActionId = '';
    hotkeys = createDefaultHotkeys();
    syncHotkeyTooltips();
    saveStats();
    keysFeedbackText = tr('已恢复全部默认快捷键', 'All hotkeys reset to defaults');
    renderKeysModal();
  }

  function buildPersistedState(soloResumeSnap) {
    var hkCopy = {};
    for (var i = 0; i < HOTKEY_DEFS.length; i++) {
      var id = HOTKEY_DEFS[i].id;
      hkCopy[id] = typeof hotkeys[id] === 'string' ? hotkeys[id] : HOTKEY_DEFS[i].defaultKey;
    }
    var data = {
      wins: stats.wins,
      losses: stats.losses,
      draws: stats.draws,
      muted: soundMuted,
      stealth: stealthMode,
      boardOnly: prefBoardOnly,
      showCoords: prefShowCoords,
      showNums: prefShowNums,
      renju: prefRenju,
      sizePreset: prefSizePreset,
      winSize: savedWinSize ? { w: savedWinSize.w, h: savedWinSize.h } : null,
      hotkeys: hkCopy,
    };
    if (soloResumeSnap) {
      data.soloResume = soloResumeSnap;
    }
    return data;
  }

  async function triggerQuickHide() {
    if (quickHiding) return;
    if (keysModalOpen) closeKeysModal();
    quickHiding = true;
    mod.clearPawOverlay();

    var resumeSnap = !liveCoop && !waitingMode ? mod.exportSoloResume() : null;
    if (SDK && SDK.storage && typeof SDK.storage.set === 'function') {
      try {
        await Promise.resolve(SDK.storage.set(STATS_STORAGE_KEY, buildPersistedState(resumeSnap)));
      } catch (_e) {
        // ignore storage errors
      }
    }

    if (SDK && SDK.dock && typeof SDK.dock.set === 'function') {
      try {
        await Promise.resolve(
          SDK.dock.set({
            value: tr('待办', 'Notes'),
            badge: tr('续盘', 'Open'),
            accent: 'violet',
            tooltip: tr('点击一键恢复双猫五子棋', 'Click to restore Dual-Cat Gomoku'),
          }),
        );
      } catch (_e) {
        // ignore dock errors
      }
    }

    if (SDK && SDK.window && typeof SDK.window.close === 'function') {
      try {
        await Promise.resolve(SDK.window.close());
        return;
      } catch (_e) {
        // Fall through to Boss Disguise if host does not implement window.close
      }
    }

    quickHiding = false;
    setBossDisguised(true);
  }

  function syncStaticLocaleUi() {
    document.title = tr('双猫五子棋 · Dual-Cat Gomoku', 'Dual-Cat Gomoku · 双猫五子棋');
    var titleEl = document.querySelector('.dg-title');
    if (titleEl) titleEl.textContent = tr('⚫ 双猫五子棋', '⚫ Gomoku');
    if (statsPillEl) {
      statsPillEl.title = tr(
        '累计战绩（仅保存在本地隔离存储）',
        'Total W/L record (local isolated storage only)',
      );
    }
    if (btnSoloEl) {
      btnSoloEl.textContent = tr('🤖 AI', '🤖 AI');
      btnSoloEl.title = tr('退出本次联机并切回单人 AI 陪练', 'Leave co-op match and switch to Solo AI');
    }
    if (btnBoardOnlyEl) {
      btnBoardOnlyEl.innerHTML =
        '<span class="dg-bo-btn-ico">▦</span><span class="dg-bo-btn-txt"> ' +
        tr('纯棋盘', 'Board Only') +
        '</span>';
    }
    if (boRestoreEl) {
      boRestoreEl.textContent = tr('↩ 返回正常', '↩ Normal');
    }
    if (inviteAcceptEl) inviteAcceptEl.textContent = tr('接受', 'Accept');
    if (inviteDeclineEl) inviteDeclineEl.textContent = tr('拒绝', 'Decline');
    syncHotkeyTooltips();
    syncBossCoverLocale();
    syncBoardOnlyBar(lastTurnState);
    if (keysModalOpen) renderKeysModal();
  }

  function applyStealthTheme() {
    if (document.body && document.body.classList) {
      document.body.classList.toggle('dg-stealth', stealthMode);
    }
    if (btnStealthEl) {
      btnStealthEl.classList.toggle('active', stealthMode);
      btnStealthEl.setAttribute('aria-pressed', stealthMode ? 'true' : 'false');
    }
    if (boStealthEl) {
      boStealthEl.classList.toggle('active', stealthMode);
      boStealthEl.setAttribute('aria-pressed', stealthMode ? 'true' : 'false');
    }
    syncHotkeyTooltips();
    mod.setStealthMode(stealthMode);
    syncDockBadge(lastTurnState);
  }

  function syncBossNotice() {
    if (!bossDotEl) return;
    var hasTurn = Boolean(bossDisguised && lastTurnState && lastTurnState.phase === 'my_turn' && lastTurnState.moveCount > 0);
    bossDotEl.classList.toggle('active', hasTurn);
    bossDotEl.title = hasTurn ? tr('已更新', 'Updated') : '';
  }

  function setBossDisguised(active) {
    var next = Boolean(active);
    if (bossDisguised === next) return;
    bossDisguised = next;
    if (bossCoverEl) bossCoverEl.classList.toggle('hidden', !bossDisguised);
    if (btnBossEl) {
      btnBossEl.classList.toggle('active', bossDisguised);
      btnBossEl.setAttribute('aria-pressed', bossDisguised ? 'true' : 'false');
    }
    if (bossDisguised) {
      mod.clearPawOverlay();
    } else {
      mod.layoutBoardBox();
    }
    syncBossNotice();
    syncDockBadge(lastTurnState);
  }

  function syncDockBadge(state) {
    if (!SDK || !SDK.dock || typeof SDK.dock.set !== 'function') return;
    var s = state || lastTurnState;
    if (!s) return;
    var score = s.selfScore + ':' + s.peerScore;
    var value = '';
    var badge = '';
    var accent = 'violet';
    var tooltip = '';

    if (bossDisguised) {
      var dot = s.phase === 'my_turn' && s.moveCount > 0 ? '·' : '';
      value = tr('便签' + dot, 'Notes' + dot);
      badge = tr('草稿', 'Draft');
      accent = 'violet';
      tooltip = tr('今日待办清单', 'Daily Work Notes');
    } else if (stealthMode) {
      if (s.phase === 'my_turn') {
        value = tr('待处理', 'Ready');
        badge = score;
        accent = 'violet';
      } else if (s.phase === 'peer_turn') {
        value = tr('等待中', 'Wait');
        badge = score;
        accent = 'violet';
      } else if (s.phase === 'win' || s.phase === 'loss' || s.phase === 'draw') {
        value = score;
        badge = tr('已完结', 'Done');
        accent = 'violet';
      } else {
        value = tr('就绪', 'Idle');
        badge = score;
        accent = 'violet';
      }
      tooltip = tr('紧凑棋盘 · ', 'Compact board · ') + score;
    } else if (s.phase === 'my_turn') {
      value = tr('轮到你', 'Your Turn');
      badge = score;
      accent = 'amber';
      tooltip = tr('双猫五子棋 · 轮到你落子', 'Dual-Cat Gomoku · Your turn');
    } else if (s.phase === 'peer_turn') {
      value = tr('等对方', 'Waiting');
      badge = score;
      accent = 'violet';
      tooltip = tr('双猫五子棋 · 等待对手落子', 'Dual-Cat Gomoku · Waiting for peer');
    } else if (s.phase === 'win') {
      value = tr('胜 ' + score, 'Win ' + score);
      badge = tr('五子棋', 'Gomoku');
      accent = 'lime';
      tooltip = tr('双猫五子棋 · 本局获胜', 'Dual-Cat Gomoku · Victory');
    } else if (s.phase === 'loss') {
      value = tr('负 ' + score, 'Loss ' + score);
      badge = tr('五子棋', 'Gomoku');
      accent = 'violet';
      tooltip = tr('双猫五子棋 · 下局再战', 'Dual-Cat Gomoku · Rematch');
    } else if (s.phase === 'draw') {
      value = tr('和 ' + score, 'Draw ' + score);
      badge = tr('五子棋', 'Gomoku');
      accent = 'amber';
      tooltip = tr('双猫五子棋 · 满盘和棋', 'Dual-Cat Gomoku · Draw');
    } else {
      value = tr('五子棋', 'Gomoku');
      badge = liveCoop || waitingMode ? tr('联机', 'Co-op') : score;
      accent = 'violet';
      tooltip = tr('双猫五子棋', 'Dual-Cat Gomoku');
    }

    var key = value + '|' + badge + '|' + accent + '|' + tooltip;
    if (key === lastDockKey) return;
    lastDockKey = key;
    try {
      Promise.resolve(
        SDK.dock.set({
          value: value,
          badge: badge,
          accent: accent,
          tooltip: tooltip,
        }),
      ).catch(function () {});
    } catch (_e) {
      // ignore dock errors
    }
  }

  function handleTurnStateChange(state) {
    lastTurnState = state;
    syncBossNotice();
    syncBoardOnlyBar(state);
    syncDockBadge(state);
  }

  function handleRemoteTurnArrived(info) {
    syncBossNotice();
    if (!liveCoop || bossDisguised || !SDK || !SDK.bubble || typeof SDK.bubble.show !== 'function') {
      return;
    }
    var isUnfocused =
      Boolean(typeof document !== 'undefined' && document.hidden) ||
      Boolean(typeof document !== 'undefined' && typeof document.hasFocus === 'function' && !document.hasFocus());
    if (!isUnfocused) return;
    var now = Date.now();
    if (now - lastTurnBubbleAt < 2500) return;
    lastTurnBubbleAt = now;
    var coord = (info && info.coord) || '';
    var peerNick = (info && info.peerNick) || tr('好友', 'Peer');
    try {
      Promise.resolve(
        SDK.bubble.show(
          stealthMode
            ? {
                icon: '📌',
                title: tr('事项更新', 'Updated') + (coord ? ' (' + coord + ')' : ''),
                accent: 'violet',
                ttlMs: 3000,
              }
            : {
                icon: '⚫',
                title: tr('轮到你落子', 'Your turn') + (coord ? ' · ' + coord : ''),
                sub: peerNick + tr(' 刚落了一子', ' just moved'),
                accent: 'amber',
                ttlMs: 3600,
              },
        ),
      ).catch(function () {});
    } catch (_e) {
      // ignore bubble errors
    }
  }

  function renderStatsPill() {
    if (statsPillEl) {
      statsPillEl.textContent = tr(
        stats.wins + '胜' + stats.losses + '负',
        stats.wins + 'W ' + stats.losses + 'L',
      );
    }
    if (btnMuteEl) {
      btnMuteEl.textContent = soundMuted ? '🔇' : '🔊';
    }
    syncHotkeyTooltips();
  }

  function saveStats() {
    renderStatsPill();
    if (!SDK || !SDK.storage || typeof SDK.storage.set !== 'function') return;
    try {
      Promise.resolve(SDK.storage.set(STATS_STORAGE_KEY, buildPersistedState(null))).catch(function () {});
    } catch (_e) {
      // ignore storage errors
    }
  }

  function triggerWinReaction() {
    if (bossDisguised) return;
    try {
      if (!SDK) return;
      if (SDK.pet && typeof SDK.pet.react === 'function') {
        Promise.resolve(SDK.pet.react('happy', { durationMs: 3200 })).catch(function () {});
      }
      if (!soundMuted && !stealthMode && SDK.pet && typeof SDK.pet.playSfx === 'function') {
        Promise.resolve(SDK.pet.playSfx('chime')).catch(function () {});
      }
      if (SDK.bubble && typeof SDK.bubble.show === 'function') {
        Promise.resolve(
          SDK.bubble.show(
            stealthMode
              ? {
                  icon: '✅',
                  title: tr('本轮已完成', 'Round complete'),
                  accent: 'violet',
                  ttlMs: 3200,
                }
              : {
                  icon: '🏆',
                  title: tr('🏆 五子棋获胜啦喵！', '🏆 Gomoku Victory, meow!'),
                  sub: liveCoop
                    ? tr('双猫五子棋 · 联机五子连珠', 'Dual-Cat Gomoku · Live Co-op Win')
                    : tr('双猫五子棋 · 战胜 AI 陪练', 'Dual-Cat Gomoku · Beat Solo AI'),
                  accent: 'amber',
                  ttlMs: 4500,
                },
          ),
        ).catch(function () {});
      }
    } catch (_e) {
      // ignore host bridge errors
    }
  }

  function triggerLossReaction() {
    if (bossDisguised) return;
    try {
      if (SDK && SDK.pet && typeof SDK.pet.react === 'function') {
        Promise.resolve(SDK.pet.react('curious', { durationMs: 2200 })).catch(function () {});
      }
    } catch (_e) {
      // ignore
    }
  }

  function onGameResult(outcome) {
    if (outcome === 'win') {
      stats.wins += 1;
      saveStats();
      triggerWinReaction();
    } else if (outcome === 'loss') {
      stats.losses += 1;
      saveStats();
      triggerLossReaction();
    } else if (outcome === 'draw') {
      stats.draws += 1;
      saveStats();
    }
  }

  function sendVisitPayload(payload) {
    if (!liveCoop || !currentRoom || !SDK || !SDK.visit || typeof SDK.visit.send !== 'function') {
      return;
    }
    try {
      Promise.resolve(SDK.visit.send(payload)).catch(function (err) {
        if (payload && payload.t === 'v_gomoku_hover') return;
        mod.notifyBubble(
          'self',
          tr('⚠️ 同步受限：', '⚠️ Sync limited: ') +
            (err && err.message ? err.message : tr('发送失败', 'send failed')),
          2800,
        );
      });
    } catch (_e) {
      // ignore
    }
  }

  function syncBridgeUi() {
    var peerLabel = (currentRoom && currentRoom.peer && currentRoom.peer.nick) || tr('好友', 'Friend');
    if (livePillEl) {
      if (liveCoop && currentRoom) {
        livePillEl.textContent = tr('● 联机 · ', '● Live · ') + peerLabel;
        livePillEl.classList.remove('demo');
      } else if (waitingInvite && currentRoom) {
        livePillEl.textContent = tr('⏳ 待加入 · ', '⏳ Inviting · ') + peerLabel;
        livePillEl.classList.add('demo');
      } else if (waitingMode && currentRoom) {
        livePillEl.textContent = tr('🟢 就绪 · ', '🟢 Ready · ') + peerLabel;
        livePillEl.classList.remove('demo');
      } else {
        livePillEl.textContent = tr('🐾 单人 AI', '🐾 Solo AI');
        livePillEl.classList.add('demo');
      }
    }

    if (btnInviteEl) {
      btnInviteEl.classList.toggle('hidden', liveCoop);
      btnInviteEl.disabled = !currentRoom;
      btnInviteEl.classList.toggle('waiting', waitingInvite);
      if (!currentRoom) {
        btnInviteEl.textContent = tr('🎮 邀请', '🎮 Invite');
        btnInviteEl.title = tr('请先进入串门房间再邀请好友对弈', 'Join a Visit room first to invite a friend');
      } else if (waitingInvite) {
        btnInviteEl.textContent = tr('⏳ 取消', '⏳ Cancel');
        btnInviteEl.title = tr('点击取消本次联机邀请', 'Click to cancel this co-op invite');
      } else {
        btnInviteEl.textContent = tr('🎮 邀请', '🎮 Invite');
        btnInviteEl.title = tr(
          '向当前串门好友发送实时五子棋邀请（对方未安装也能一键安全加入）',
          'Invite your Visit peer to live Gomoku (1-click install if missing)',
        );
      }
    }

    if (btnSoloEl) {
      btnSoloEl.classList.toggle('hidden', !(liveCoop || waitingMode));
    }

    renderStatsPill();
  }

  function applySelfRoomProfile(room) {
    if (!room || !room.self) return;
    if (typeof room.self.nick === 'string' && room.self.nick.trim()) {
      hostNick = room.self.nick.trim();
    }
    if (typeof room.self.breed === 'string' && room.self.breed.trim()) {
      hostBreed = room.self.breed.trim();
    }
    if (isSafeImageDataUrl(room.self.avatarDataUrl)) {
      hostAvatarDataUrl = room.self.avatarDataUrl;
    }
    if (isSafeImageDataUrl(room.self.pawDataUrl)) {
      hostPawDataUrl = room.self.pawDataUrl;
    }
  }

  function mountSoloMode() {
    liveCoop = false;
    waitingMode = false;
    waitingInvite = false;
    if (inviteBannerEl) inviteBannerEl.classList.add('hidden');
    var aiBreed = hostBreed === 'orange-tabby' ? 'ragdoll' : 'orange-tabby';
    var aiNick =
      aiBreed === 'ragdoll'
        ? tr('布偶 AI 陪练', 'Ragdoll AI')
        : tr('橘猫 AI 陪练', 'Tabby AI');
    mod.mount(mountEl, {
      role: 'host',
      hostNick: getEffectiveHostNick(),
      hostBreed: hostBreed,
      hostAvatarDataUrl: hostAvatarDataUrl,
      hostPawDataUrl: hostPawDataUrl,
      peerNick: aiNick,
      peerBreed: aiBreed,
      peerAvatarDataUrl: '',
      peerPawDataUrl: '',
      sendRelay: null,
      waitingPeer: false,
      waitingInvited: false,
      isSoundMuted: function () {
        return soundMuted || bossDisguised;
      },
      getSoundVolume: function () {
        return 0.8;
      },
      showCoords: prefShowCoords,
      showNums: prefShowNums,
      initialRenju: prefRenju,
      onGameResult: onGameResult,
      onTurnStateChange: handleTurnStateChange,
      onRemoteTurnArrived: handleRemoteTurnArrived,
      onBoardOnlyChange: handleBoardOnlyChange,
      onDisplayPrefsChange: handleDisplayPrefsChange,
    });
    syncBridgeUi();
  }

  function mountWaitingMode(room, invited) {
    if (!room) {
      mountSoloMode();
      return;
    }
    currentRoom = room;
    liveCoop = false;
    waitingMode = true;
    waitingInvite = Boolean(invited);
    userChoseSolo = false;
    applySelfRoomProfile(room);
    var peerNick = (room.peer && room.peer.nick) || tr('好友猫', 'Friend Cat');
    var peerBreed = (room.peer && room.peer.breed) || (hostBreed === 'orange-tabby' ? 'black' : 'orange-tabby');
    var peerAvatarDataUrl = room.peer && isSafeImageDataUrl(room.peer.avatarDataUrl) ? room.peer.avatarDataUrl : '';
    var peerPawDataUrl = room.peer && isSafeImageDataUrl(room.peer.pawDataUrl) ? room.peer.pawDataUrl : '';
    mod.mount(mountEl, {
      role: room.role === 'guest' ? 'guest' : 'host',
      hostNick: getEffectiveHostNick(),
      hostBreed: hostBreed,
      hostAvatarDataUrl: hostAvatarDataUrl,
      hostPawDataUrl: hostPawDataUrl,
      peerNick: peerNick,
      peerBreed: peerBreed,
      peerAvatarDataUrl: peerAvatarDataUrl,
      peerPawDataUrl: peerPawDataUrl,
      sendRelay: null,
      waitingPeer: true,
      waitingInvited: Boolean(invited),
      isSoundMuted: function () {
        return soundMuted || bossDisguised;
      },
      getSoundVolume: function () {
        return 0.8;
      },
      showCoords: prefShowCoords,
      showNums: prefShowNums,
      initialRenju: prefRenju,
      onGameResult: onGameResult,
      onTurnStateChange: handleTurnStateChange,
      onRemoteTurnArrived: handleRemoteTurnArrived,
      onBoardOnlyChange: handleBoardOnlyChange,
      onDisplayPrefsChange: handleDisplayPrefsChange,
    });
    syncBridgeUi();
  }

  function mountLiveMode(room) {
    if (!room) {
      mountSoloMode();
      return;
    }
    currentRoom = room;
    liveCoop = true;
    waitingMode = false;
    waitingInvite = false;
    userChoseSolo = false;
    if (inviteBannerEl) inviteBannerEl.classList.add('hidden');
    applySelfRoomProfile(room);
    var peerNick = (room.peer && room.peer.nick) || tr('好友猫', 'Friend Cat');
    var peerBreed = (room.peer && room.peer.breed) || (hostBreed === 'orange-tabby' ? 'black' : 'orange-tabby');
    var peerAvatarDataUrl = room.peer && isSafeImageDataUrl(room.peer.avatarDataUrl) ? room.peer.avatarDataUrl : '';
    var peerPawDataUrl = room.peer && isSafeImageDataUrl(room.peer.pawDataUrl) ? room.peer.pawDataUrl : '';
    mod.mount(mountEl, {
      role: room.role === 'guest' ? 'guest' : 'host',
      hostNick: getEffectiveHostNick(),
      hostBreed: hostBreed,
      hostAvatarDataUrl: hostAvatarDataUrl,
      hostPawDataUrl: hostPawDataUrl,
      peerNick: peerNick,
      peerBreed: peerBreed,
      peerAvatarDataUrl: peerAvatarDataUrl,
      peerPawDataUrl: peerPawDataUrl,
      sendRelay: sendVisitPayload,
      waitingPeer: false,
      waitingInvited: false,
      isSoundMuted: function () {
        return soundMuted || bossDisguised;
      },
      getSoundVolume: function () {
        return 0.8;
      },
      showCoords: prefShowCoords,
      showNums: prefShowNums,
      initialRenju: prefRenju,
      onGameResult: onGameResult,
      onTurnStateChange: handleTurnStateChange,
      onRemoteTurnArrived: handleRemoteTurnArrived,
      onBoardOnlyChange: handleBoardOnlyChange,
      onDisplayPrefsChange: handleDisplayPrefsChange,
      onPeerExited: function () {
        liveCoop = false;
        waitingMode = false;
        waitingInvite = false;
        syncBridgeUi();
      },
    });
    // Actively request board state on live mount so reopening mid-match never deadlocks
    mod.requestStateSync(true);
    syncBridgeUi();
  }

  // Bridge button bindings
  if (btnInviteEl) {
    btnInviteEl.addEventListener('click', function () {
      if (!currentRoom || !SDK || !SDK.visit) {
        mod.notifyBubble('self', tr('请先进入串门房间再邀请好友哦~', 'Join a Visit room first to invite a friend~'), 2400);
        return;
      }
      if (waitingInvite) {
        waitingInvite = false;
        if (waitingMode) {
          mod.updateParticipants({ waitingInvited: false });
        }
        syncBridgeUi();
        Promise.resolve(SDK.visit.cancelInvite()).catch(function () {});
        mod.notifyBubble('self', tr('已取消联机邀请', 'Co-op invite canceled'), 2000);
        return;
      }
      userChoseSolo = false;
      if (!waitingMode) {
        mountWaitingMode(currentRoom, true);
      } else {
        waitingInvite = true;
        mod.updateParticipants({ waitingInvited: true });
        syncBridgeUi();
      }
      Promise.resolve(SDK.visit.invite({ mode: 'gomoku15' }))
        .then(function () {
          mod.notifyBubble('self', tr('🎮 已向好友发送五子棋邀请，等待加入…', '🎮 Invite sent — waiting for peer…'), 3000);
        })
        .catch(function (err) {
          waitingInvite = false;
          if (waitingMode) {
            mod.updateParticipants({ waitingInvited: false });
          }
          syncBridgeUi();
          mod.notifyBubble(
            'self',
            tr('⚠️ 邀请失败：', '⚠️ Invite failed: ') + (err && err.message ? err.message : String(err)),
            3200,
          );
        });
    });
  }

  if (btnSoloEl) {
    btnSoloEl.addEventListener('click', function () {
      userChoseSolo = true;
      if (waitingInvite && currentRoom && SDK && SDK.visit) {
        Promise.resolve(SDK.visit.cancelInvite()).catch(function () {});
      }
      if (liveCoop && currentRoom && SDK && SDK.visit) {
        sendVisitPayload({ t: 'v_gomoku_exit' });
        Promise.resolve(SDK.visit.exit('solo_switch')).catch(function () {});
      }
      mountSoloMode();
      mod.notifyBubble('self', tr('🤖 已切回单人 AI 陪练模式', '🤖 Switched to Solo AI sparring'), 2200);
    });
  }

  function setBoardOnlyUserChoice(active, showHint) {
    var next = Boolean(active);
    var wasSmall = boardOnlySmallWin;
    prefBoardOnly = next;
    if (!next) {
      if (prefSizePreset === 'mini') {
        prefSizePreset = 'auto';
        savedWinSize = null;
      } else if (savedWinSize && (savedWinSize.w < 430 || savedWinSize.h < 410)) {
        savedWinSize = null;
      }
      applyWindowSizePref();
    }
    mod.setBoardOnlyMode(next);
    saveStats();
    if (!next && wasSmall && showHint && (window.innerWidth < 430 || window.innerHeight < 410)) {
      mod.notifyBubble(
        'self',
        tr('已返回完整界面（拉宽窗口即可恢复原双栏大窗）', 'Normal view restored (widen window for classic 2-column)'),
        2600,
      );
    }
  }

  if (btnBoardOnlyEl) {
    btnBoardOnlyEl.addEventListener('click', function () {
      setBoardOnlyUserChoice(true, false);
    });
  }

  if (boRestoreEl) {
    boRestoreEl.addEventListener('click', function () {
      setBoardOnlyUserChoice(false, true);
    });
  }

  if (boKeysEl) {
    boKeysEl.addEventListener('click', function () {
      if (keysModalOpen) closeKeysModal();
      else openKeysModal('prefs');
    });
  }

  if (boStealthEl) {
    boStealthEl.addEventListener('click', function () {
      stealthMode = !stealthMode;
      applyStealthTheme();
      saveStats();
    });
  }

  if (boRematchEl) {
    boRematchEl.addEventListener('click', function () {
      mod.triggerRematch();
    });
  }

  if (btnStealthEl) {
    btnStealthEl.addEventListener('click', function () {
      stealthMode = !stealthMode;
      applyStealthTheme();
      saveStats();
    });
  }

  if (btnBossEl) {
    btnBossEl.addEventListener('click', function () {
      setBossDisguised(!bossDisguised);
    });
  }

  if (btnHideEl) {
    btnHideEl.addEventListener('click', function () {
      void triggerQuickHide();
    });
  }

  if (btnKeysEl) {
    btnKeysEl.addEventListener('click', function () {
      if (keysModalOpen) closeKeysModal();
      else openKeysModal('hotkeys');
    });
  }

  if (tabHotkeysEl) {
    tabHotkeysEl.addEventListener('click', function () {
      setSettingsTab('hotkeys');
    });
  }

  if (tabPrefsEl) {
    tabPrefsEl.addEventListener('click', function () {
      setSettingsTab('prefs');
    });
  }

  if (prefSizeGroupEl) {
    var initPills = prefSizeGroupEl.children || [];
    for (var ip = 0; ip < initPills.length; ip++) {
      (function (pillBtn) {
        var key = pillBtn.getAttribute ? pillBtn.getAttribute('data-size') : '';
        if (key) {
          pillBtn.addEventListener('click', function () {
            selectSizePreset(key);
          });
        }
      })(initPills[ip]);
    }
  }

  if (keysCloseEl) {
    keysCloseEl.addEventListener('click', closeKeysModal);
  }

  if (keysDoneEl) {
    keysDoneEl.addEventListener('click', closeKeysModal);
  }

  if (keysResetAllEl) {
    keysResetAllEl.addEventListener('click', function () {
      if (activeSettingsTab === 'prefs') resetAllPrefs();
      else resetAllHotkeys();
    });
  }

  if (keysModalEl) {
    keysModalEl.addEventListener('click', function (ev) {
      if (ev && ev.target === keysModalEl) {
        closeKeysModal();
      }
    });
  }

  if (bossResumeEl) {
    bossResumeEl.addEventListener('click', function () {
      setBossDisguised(false);
    });
  }

  window.addEventListener('keydown', function (ev) {
    if (!ev || ev.repeat) return;

    if (keysModalOpen) {
      if (recordingActionId) {
        if (isModifierOnlyEvent(ev)) return;
        ev.preventDefault();
        if (typeof ev.stopPropagation === 'function') ev.stopPropagation();

        var isClearKey =
          (ev.code === 'Backspace' ||
            ev.code === 'Delete' ||
            ev.key === 'Backspace' ||
            ev.key === 'Delete') &&
          !ev.ctrlKey &&
          !ev.altKey &&
          !ev.shiftKey &&
          !ev.metaKey;

        if (isClearKey) {
          var clearedName = getHotkeyActionName(recordingActionId);
          applyHotkeyBinding(recordingActionId, '');
          recordingActionId = '';
          keysFeedbackText = tr(
            '已清空「' + clearedName + '」快捷键',
            'Cleared shortcut for "' + clearedName + '"',
          );
          renderKeysModal();
          return;
        }

        var recordedSpec = normalizeKeyEvent(ev);
        if (!recordedSpec) {
          keysFeedbackText = tr('不支持该按键，请换一个键位', 'Unsupported key — try another');
          renderKeysModal();
          return;
        }

        var targetName = getHotkeyActionName(recordingActionId);
        var conflictName = applyHotkeyBinding(recordingActionId, recordedSpec);
        recordingActionId = '';
        keysFeedbackText = conflictName
          ? tr(
              '已设「' + targetName + '」为 ' + formatHotkeyLabel(recordedSpec) + '（已清空冲突项「' + conflictName + '」）',
              'Bound "' + targetName + '" to ' + formatHotkeyLabel(recordedSpec) + ' (cleared "' + conflictName + '")',
            )
          : tr(
              '已设「' + targetName + '」为 ' + formatHotkeyLabel(recordedSpec),
              'Bound "' + targetName + '" to ' + formatHotkeyLabel(recordedSpec),
            );
        renderKeysModal();
        return;
      }

      if (ev.key === 'Escape' || ev.code === 'Escape') {
        ev.preventDefault();
        closeKeysModal();
      }
      return;
    }

    if (
      ev.isComposing &&
      !ev.altKey &&
      !ev.ctrlKey &&
      !ev.metaKey &&
      ev.key !== 'Escape' &&
      ev.code !== 'Escape'
    ) {
      return;
    }

    var spec = normalizeKeyEvent(ev);
    if (!spec) return;

    if (hotkeys.quickHide && spec === hotkeys.quickHide) {
      ev.preventDefault();
      void triggerQuickHide();
      return;
    }
    if (hotkeys.bossKey && spec === hotkeys.bossKey) {
      ev.preventDefault();
      setBossDisguised(!bossDisguised);
      return;
    }
    if (bossDisguised) return;

    if (hotkeys.boardOnly && spec === hotkeys.boardOnly) {
      ev.preventDefault();
      setBoardOnlyUserChoice(!mod.isBoardOnlyMode(), true);
      return;
    }
    if (hotkeys.stealth && spec === hotkeys.stealth) {
      ev.preventDefault();
      stealthMode = !stealthMode;
      applyStealthTheme();
      saveStats();
      return;
    }
    if (hotkeys.undo && spec === hotkeys.undo) {
      ev.preventDefault();
      mod.triggerUndo();
      return;
    }
    if (hotkeys.mute && spec === hotkeys.mute) {
      ev.preventDefault();
      soundMuted = !soundMuted;
      saveStats();
    }
  });

  if (btnMuteEl) {
    btnMuteEl.addEventListener('click', function () {
      soundMuted = !soundMuted;
      saveStats();
    });
  }

  if (inviteAcceptEl) {
    inviteAcceptEl.addEventListener('click', function () {
      if (!SDK || !SDK.visit || !currentRoom) {
        if (inviteBannerEl) inviteBannerEl.classList.add('hidden');
        return;
      }
      if (inviteBannerEl) inviteBannerEl.classList.add('hidden');
      Promise.resolve(SDK.visit.acceptInvite())
        .then(function () {
          mountLiveMode(currentRoom);
          mod.notifyBubble('self', tr('🎮 已接受邀请，实时双猫对弈开局！', '🎮 Invite accepted — match started!'), 2600);
        })
        .catch(function (err) {
          mod.notifyBubble(
            'self',
            tr('⚠️ 加入失败：', '⚠️ Failed to join: ') + (err && err.message ? err.message : String(err)),
            3000,
          );
        });
    });
  }

  if (inviteDeclineEl) {
    inviteDeclineEl.addEventListener('click', function () {
      if (inviteBannerEl) inviteBannerEl.classList.add('hidden');
      if (SDK && SDK.visit) {
        Promise.resolve(SDK.visit.declineInvite()).catch(function () {});
      }
    });
  }

  window.addEventListener('resize', function () {
    var curW = Math.round(window.innerWidth || 0);
    var curH = Math.round(window.innerHeight || 0);
    if (
      prefsLoaded &&
      curW >= 220 &&
      curH >= 248 &&
      (Math.abs(curW - lastViewportW) >= 6 || Math.abs(curH - lastViewportH) >= 6)
    ) {
      lastViewportW = curW;
      lastViewportH = curH;
      prefSizePreset = 'auto';
      savedWinSize = { w: curW, h: curH };
      applyWindowSizePref();
      if (resizeSaveTimer !== null) window.clearTimeout(resizeSaveTimer);
      resizeSaveTimer = window.setTimeout(function () {
        resizeSaveTimer = null;
        prefBoardOnly = mod.isBoardOnlyMode();
        saveStats();
        if (keysModalOpen && activeSettingsTab === 'prefs') renderKeysModal();
      }, 300);
      return;
    }
    applyWindowSizePref();
  });

  function handleRoomUpdate(nextRoom) {
    var prevRoomId = currentRoom ? currentRoom.roomId : '';
    currentRoom = nextRoom || null;
    applySelfRoomProfile(currentRoom);

    if (!currentRoom) {
      waitingInvite = false;
      if (inviteBannerEl) inviteBannerEl.classList.add('hidden');
      if (liveCoop) {
        liveCoop = false;
        mod.detachLive(tr('⚡ 好友已离开串门房间，当前棋局已保留', '⚡ Peer left room — board preserved'));
        syncBridgeUi();
      } else if (waitingMode) {
        mountSoloMode();
        mod.notifyBubble('self', tr('⚡ 好友已离开串门房间，已切回单人练手', '⚡ Peer left room — switched to Solo AI'), 2600);
      } else {
        mod.updateParticipants({
          hostNick: getEffectiveHostNick(),
          hostBreed: hostBreed,
          hostAvatarDataUrl: hostAvatarDataUrl,
          hostPawDataUrl: hostPawDataUrl,
        });
        syncBridgeUi();
      }
      return;
    }

    var nextPeerAvatar = currentRoom.peer && isSafeImageDataUrl(currentRoom.peer.avatarDataUrl) ? currentRoom.peer.avatarDataUrl : '';
    var nextPeerPaw = currentRoom.peer && isSafeImageDataUrl(currentRoom.peer.pawDataUrl) ? currentRoom.peer.pawDataUrl : '';

    // Auto-enter live co-op when accepted from Visit invite card or loopback dual-window
    if ((currentRoom.autoJoined || (currentRoom.loopback && !userChoseSolo)) && !liveCoop) {
      mountLiveMode(currentRoom);
      if (currentRoom.autoJoined) {
        mod.notifyBubble('self', tr('🎮 已自动加入双猫五子棋联机！', '🎮 Auto-joined Dual-Cat Gomoku!'), 2800);
      }
      return;
    }

    if (liveCoop) {
      if (prevRoomId && prevRoomId !== currentRoom.roomId) {
        mountLiveMode(currentRoom);
        return;
      }
      mod.updateParticipants({
        hostNick: getEffectiveHostNick(),
        hostBreed: hostBreed,
        hostAvatarDataUrl: hostAvatarDataUrl,
        hostPawDataUrl: hostPawDataUrl,
        peerNick: (currentRoom.peer && currentRoom.peer.nick) || tr('好友猫', 'Friend Cat'),
        peerBreed: (currentRoom.peer && currentRoom.peer.breed) || 'orange-tabby',
        peerAvatarDataUrl: nextPeerAvatar,
        peerPawDataUrl: nextPeerPaw,
      });
      syncBridgeUi();
      return;
    }

    // Explicit invite sent from Visit menu / toy bar while already open
    if (currentRoom.inviting) {
      userChoseSolo = false;
      if (!waitingMode || (prevRoomId && prevRoomId !== currentRoom.roomId)) {
        mountWaitingMode(currentRoom, true);
      } else {
        waitingInvite = true;
        mod.updateParticipants({
          hostNick: getEffectiveHostNick(),
          hostBreed: hostBreed,
          hostAvatarDataUrl: hostAvatarDataUrl,
          hostPawDataUrl: hostPawDataUrl,
          peerNick: (currentRoom.peer && currentRoom.peer.nick) || tr('好友猫', 'Friend Cat'),
          peerBreed: (currentRoom.peer && currentRoom.peer.breed) || 'orange-tabby',
          peerAvatarDataUrl: nextPeerAvatar,
          peerPawDataUrl: nextPeerPaw,
          waitingInvited: true,
        });
        syncBridgeUi();
      }
      return;
    }

    if (!userChoseSolo) {
      if (!waitingMode || (prevRoomId && prevRoomId !== currentRoom.roomId)) {
        mountWaitingMode(currentRoom, waitingInvite);
        return;
      }
      mod.updateParticipants({
        hostNick: getEffectiveHostNick(),
        hostBreed: hostBreed,
        hostAvatarDataUrl: hostAvatarDataUrl,
        hostPawDataUrl: hostPawDataUrl,
        peerNick: (currentRoom.peer && currentRoom.peer.nick) || tr('好友猫', 'Friend Cat'),
        peerBreed: (currentRoom.peer && currentRoom.peer.breed) || 'orange-tabby',
        peerAvatarDataUrl: nextPeerAvatar,
        peerPawDataUrl: nextPeerPaw,
        waitingInvited: waitingInvite,
      });
    } else {
      mod.updateParticipants({
        hostNick: getEffectiveHostNick(),
        hostBreed: hostBreed,
        hostAvatarDataUrl: hostAvatarDataUrl,
        hostPawDataUrl: hostPawDataUrl,
      });
    }
    syncBridgeUi();
  }

  async function boot() {
    // Eagerly apply browser locale before awaiting host IPC to avoid initial-screen flash
    setUiLocale((typeof navigator !== 'undefined' && navigator.language) || 'zh-CN');
    syncStaticLocaleUi();
    syncBridgeUi();

    if (!SDK) {
      mountSoloMode();
      return;
    }

    // Register event listeners before ready() so zero early host pushes are missed
    var onPetEvent =
      SDK.pet && typeof SDK.pet.on === 'function'
        ? SDK.pet.on
        : typeof SDK.on === 'function'
          ? SDK.on
          : null;

    if (onPetEvent) {
      onPetEvent('pet-changed', function (meta) {
        if (!meta || typeof meta !== 'object') return;
        if (typeof meta.locale === 'string' && meta.locale.trim()) {
          setUiLocale(meta.locale);
          syncStaticLocaleUi();
          syncBridgeUi();
        }
        if (typeof meta.name === 'string' && meta.name.trim()) hostNick = meta.name.trim();
        if (typeof meta.breed === 'string' && meta.breed.trim()) hostBreed = meta.breed.trim();
        if (isSafeImageDataUrl(meta.avatarDataUrl)) hostAvatarDataUrl = meta.avatarDataUrl;
        if (isSafeImageDataUrl(meta.pawDataUrl)) hostPawDataUrl = meta.pawDataUrl;
        mod.updateParticipants({
          hostNick: getEffectiveHostNick(),
          hostBreed: hostBreed,
          hostAvatarDataUrl: hostAvatarDataUrl,
          hostPawDataUrl: hostPawDataUrl,
        });
      });

      onPetEvent('privacyChanged', function (ev) {
        mod.setPrivacyPaused(Boolean(ev && ev.active));
      });
    }

    if (SDK.visit && typeof SDK.visit.on === 'function') {
      SDK.visit.on('roomChanged', function (nextRoom) {
        handleRoomUpdate(nextRoom);
      });

      SDK.visit.on('invite', function () {
        var peerName = (currentRoom && currentRoom.peer && currentRoom.peer.nick) || tr('好友', 'Friend');
        if (inviteTextEl) {
          inviteTextEl.textContent = tr(
            '🎮 ' + peerName + ' 邀请你来一局双猫五子棋！',
            '🎮 ' + peerName + ' invited you to Dual-Cat Gomoku!',
          );
        }
        if (inviteBannerEl) inviteBannerEl.classList.remove('hidden');
        mod.playNoticeSound();
      });

      SDK.visit.on('inviteReply', function (ev) {
        waitingInvite = false;
        if (ev && ev.accept && currentRoom) {
          mountLiveMode(currentRoom);
          mod.notifyBubble('self', tr('🎉 好友已接受邀请，实时对弈开局！', '🎉 Invite accepted — match started!'), 2800);
          try {
            if (SDK.pet && typeof SDK.pet.react === 'function') {
              Promise.resolve(SDK.pet.react('happy', { durationMs: 2000 })).catch(function () {});
            }
          } catch (_e) {
            // ignore
          }
        } else {
          if (waitingMode) {
            mod.updateParticipants({ waitingInvited: false });
          }
          syncBridgeUi();
          mod.notifyBubble('self', tr('😅 好友暂时婉拒了五子棋邀请', '😅 Peer declined the invite'), 2600);
        }
      });

      SDK.visit.on('inviteCancel', function () {
        if (inviteBannerEl) inviteBannerEl.classList.add('hidden');
        mod.notifyBubble('peer', tr('好友取消了五子棋邀请', 'Peer canceled the invite'), 2400);
      });

      SDK.visit.on('msg', function (payload) {
        if (!payload || typeof payload !== 'object') return;
        // Never yank a user who explicitly chose Solo AI back into live mode,
        // and never auto-enter live mode on passive/stale hover, exit, or reply packets.
        var pt = typeof payload.t === 'string' ? payload.t : '';
        var canAutoEnter =
          pt.indexOf('v_gomoku_') === 0 &&
          pt !== 'v_gomoku_exit' &&
          pt !== 'v_gomoku_hover' &&
          pt !== 'v_gomoku_state_sync' &&
          pt !== 'v_gomoku_undo_res' &&
          pt !== 'v_gomoku_rematch_res';
        if (!liveCoop && !userChoseSolo && currentRoom && canAutoEnter) {
          mountLiveMode(currentRoom);
        }
        if (liveCoop) {
          mod.handleRemoteRelay(payload);
        }
      });

      SDK.visit.on('exit', function () {
        if (liveCoop) {
          liveCoop = false;
          waitingInvite = false;
          mod.detachLive(tr('🚪 好友退出了双猫五子棋窗口，棋局已保留', '🚪 Peer closed Gomoku — board preserved'));
          syncBridgeUi();
        }
      });

      SDK.visit.on('error', function (err) {
        if (waitingInvite) {
          waitingInvite = false;
          if (waitingMode) {
            mod.updateParticipants({ waitingInvited: false });
          }
          syncBridgeUi();
        }
        var detail = (err && (err.msg || err.code)) || tr('联机同步提示', 'Co-op sync notice');
        mod.notifyBubble('self', '⚠️ ' + detail, 3200);
      });
    }

    window.addEventListener('beforeunload', function () {
      if (resizeSaveTimer !== null) {
        window.clearTimeout(resizeSaveTimer);
        resizeSaveTimer = null;
        prefBoardOnly = mod.isBoardOnlyMode();
        saveStats();
      }
      if (liveCoop && currentRoom && SDK && SDK.visit) {
        sendVisitPayload({ t: 'v_gomoku_exit' });
        try {
          Promise.resolve(SDK.visit.exit('window_closed')).catch(function () {});
        } catch (_e) {
          // ignore
        }
      }
      if (!quickHiding && SDK && SDK.dock && typeof SDK.dock.clear === 'function') {
        try {
          Promise.resolve(SDK.dock.clear()).catch(function () {});
        } catch (_e) {
          // ignore
        }
      }
      mod.unmount();
    });

    var init = null;
    try {
      init = await SDK.ready();
    } catch (_e) {
      init = null;
    }

    var meta = (init && init.petMeta) || null;
    if (init && (init.locale || (meta && meta.locale))) {
      setUiLocale(init.locale || meta.locale);
      syncStaticLocaleUi();
      syncBridgeUi();
    }

    try {
      if (SDK.pet && typeof SDK.pet.getMeta === 'function') {
        var freshMeta = await SDK.pet.getMeta();
        if (freshMeta) meta = freshMeta;
      }
    } catch (_e) {
      // fallback to init.petMeta or defaults
    }

    if ((init && init.locale) || (meta && meta.locale)) {
      setUiLocale((init && init.locale) || (meta && meta.locale));
      syncStaticLocaleUi();
      syncBridgeUi();
    }

    if (meta && typeof meta === 'object') {
      if (typeof meta.name === 'string' && meta.name.trim()) hostNick = meta.name.trim();
      if (typeof meta.breed === 'string' && meta.breed.trim()) hostBreed = meta.breed.trim();
      if (isSafeImageDataUrl(meta.avatarDataUrl)) hostAvatarDataUrl = meta.avatarDataUrl;
      if (isSafeImageDataUrl(meta.pawDataUrl)) hostPawDataUrl = meta.pawDataUrl;
    }

    try {
      if (SDK.storage && typeof SDK.storage.get === 'function') {
        var saved = await SDK.storage.get(STATS_STORAGE_KEY);
        if (saved && typeof saved === 'object') {
          if (Number.isInteger(saved.wins) && saved.wins >= 0 && saved.wins <= 999999) stats.wins = saved.wins;
          if (Number.isInteger(saved.losses) && saved.losses >= 0 && saved.losses <= 999999) stats.losses = saved.losses;
          if (Number.isInteger(saved.draws) && saved.draws >= 0 && saved.draws <= 999999) stats.draws = saved.draws;
          if (typeof saved.muted === 'boolean') soundMuted = saved.muted;
          if (typeof saved.stealth === 'boolean') stealthMode = saved.stealth;
          if (typeof saved.boardOnly === 'boolean') prefBoardOnly = saved.boardOnly;
          if (typeof saved.showCoords === 'boolean') prefShowCoords = saved.showCoords;
          if (typeof saved.showNums === 'boolean') prefShowNums = saved.showNums;
          if (typeof saved.renju === 'boolean') prefRenju = saved.renju;
          if (typeof saved.sizePreset === 'string') prefSizePreset = sanitizeSizePreset(saved.sizePreset);
          if (saved.winSize && typeof saved.winSize === 'object') {
            savedWinSize = sanitizeSavedWinSize(saved.winSize);
          }
          if (saved.hotkeys && typeof saved.hotkeys === 'object') {
            var loadedHotkeys = createDefaultHotkeys();
            var usedSpecs = Object.create(null);
            for (var hi = 0; hi < HOTKEY_DEFS.length; hi++) {
              var hid = HOTKEY_DEFS[hi].id;
              if (Object.prototype.hasOwnProperty.call(saved.hotkeys, hid)) {
                var cleanSpec = sanitizeHotkeySpec(saved.hotkeys[hid]);
                if (cleanSpec !== null) {
                  loadedHotkeys[hid] = cleanSpec;
                }
              }
              if (loadedHotkeys[hid]) {
                if (usedSpecs[loadedHotkeys[hid]]) {
                  loadedHotkeys[hid] = '';
                } else {
                  usedSpecs[loadedHotkeys[hid]] = true;
                }
              }
            }
            hotkeys = loadedHotkeys;
          }
          if (saved.soloResume && typeof saved.soloResume === 'object') {
            pendingSoloResume = saved.soloResume;
          }
        }
      }
    } catch (_e) {
      // ignore storage load error
    }
    applyStealthTheme();
    renderStatsPill();

    var room = (init && init.room) || currentRoom || null;
    if (!room && SDK.visit && typeof SDK.visit.getRoom === 'function') {
      try {
        room = await SDK.visit.getRoom();
      } catch (_e) {
        room = null;
      }
    }
    currentRoom = room || null;

    if (currentRoom && (currentRoom.autoJoined || currentRoom.loopback)) {
      mountLiveMode(currentRoom);
      if (currentRoom.autoJoined) {
        mod.notifyBubble('self', tr('🎮 已自动加入双猫五子棋联机！', '🎮 Auto-joined Dual-Cat Gomoku!'), 2800);
      }
    } else if (currentRoom) {
      mountWaitingMode(currentRoom, Boolean(currentRoom.inviting));
      if (currentRoom.inviting) {
        mod.notifyBubble('self', tr('🎮 已发出联机邀请，等待对方加入…', '🎮 Invite sent — waiting for peer…'), 3200);
      }
    } else {
      mountSoloMode();
      if (pendingSoloResume) {
        var restored = mod.restoreSoloResume(pendingSoloResume);
        pendingSoloResume = null;
        saveStats();
        if (restored) {
          mod.notifyBubble('self', tr('✨ 已恢复上次隐藏的棋局', '✨ Restored your hidden board'), 2400);
        }
      }
    }

    // Apply persisted view mode & remembered window/board size from last session
    if (prefBoardOnly && !mod.isBoardOnlyMode()) {
      mod.setBoardOnlyMode(true);
    }
    var desiredSize =
      prefSizePreset !== 'auto' && SIZE_PRESETS[prefSizePreset]
        ? SIZE_PRESETS[prefSizePreset]
        : savedWinSize;
    if (desiredSize) {
      tryHostResizeWindow(desiredSize.w, desiredSize.h);
    }
    applyWindowSizePref();
    lastViewportW = Math.round(window.innerWidth || 540);
    lastViewportH = Math.round(window.innerHeight || 540);
    prefsLoaded = true;
  }

  void boot();
})();
