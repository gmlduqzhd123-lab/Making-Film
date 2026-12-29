// Pure Vanilla JS ISO/IEC 18004 QR Code encoder (Byte mode, V1-V10 ECC M + V11-V14 ECC L fallback up to 458 UTF-8 bytes).
(() => {
  const Y = window.YVM;
  const EXP = new Uint8Array(512), LOG = new Uint8Array(256);
  for (let i = 0, x = 1; i < 255; i++) {
    EXP[i] = x; LOG[x] = i;
    x <<= 1; if (x & 0x100) x ^= 0x11d;
  }
  for (let i = 255; i < 512; i++) EXP[i] = EXP[i - 255];

  const gfMul = (a, b) => (a && b) ? EXP[LOG[a] + LOG[b]] : 0;

  function rsGenerator(degree) {
    let poly = [1];
    for (let i = 0; i < degree; i++) {
      const next = new Array(poly.length + 1).fill(0);
      const factor = EXP[i];
      for (let j = 0; j < poly.length; j++) {
        next[j] ^= poly[j];
        next[j + 1] ^= gfMul(poly[j], factor);
      }
      poly = next;
    }
    return poly;
  }

  function rsRemainder(data, ecLen) {
    const gen = rsGenerator(ecLen);
    const rem = new Uint8Array(ecLen);
    for (let i = 0; i < data.length; i++) {
      const factor = data[i] ^ rem[0];
      rem.copyWithin(0, 1);
      rem[ecLen - 1] = 0;
      if (factor) {
        for (let j = 0; j < ecLen; j++) rem[j] ^= gfMul(gen[j + 1], factor);
      }
    }
    return rem;
  }

  // [version, eccBits (0b00=M, 0b01=L), dataCodewords, ecPerBlock, [[blockCount, dataPerBlock], ...], alignmentCenters]
  const SPECS = [
    [1,  0b00, 16,  10, [[1, 16]], []],
    [2,  0b00, 28,  16, [[1, 28]], [6, 18]],
    [3,  0b00, 44,  26, [[1, 44]], [6, 22]],
    [4,  0b00, 64,  18, [[2, 32]], [6, 26]],
    [5,  0b00, 86,  24, [[2, 43]], [6, 30]],
    [6,  0b00, 108, 16, [[4, 27]], [6, 34]],
    [7,  0b00, 124, 18, [[4, 31]], [6, 22, 38]],
    [8,  0b00, 154, 22, [[2, 38], [2, 39]], [6, 24, 42]],
    [9,  0b00, 182, 22, [[3, 36], [2, 37]], [6, 26, 46]],
    [10, 0b00, 216, 26, [[4, 43], [1, 44]], [6, 28, 50]],
    // Automatic ECC Level L fallback for long URLs (214..458 UTF-8 bytes)
    [11, 0b01, 324, 20, [[4, 81]], [6, 30, 54]],
    [12, 0b01, 370, 24, [[2, 92], [2, 93]], [6, 32, 58]],
    [14, 0b01, 461, 30, [[3, 115], [1, 116]], [6, 26, 46, 66]]
  ];

  const MASKS = [
    (r, c) => ((r + c) & 1) === 0,
    (r) => (r & 1) === 0,
    (_, c) => c % 3 === 0,
    (r, c) => (r + c) % 3 === 0,
    (r, c) => (((r >> 1) + Math.floor(c / 3)) & 1) === 0,
    (r, c) => ((r * c) & 1) + ((r * c) % 3) === 0,
    (r, c) => ((((r * c) & 1) + ((r * c) % 3)) & 1) === 0,
    (r, c) => ((((r + c) & 1) + ((r * c) % 3)) & 1) === 0
  ];

  function bchBits(value, poly, dataBits, totalBits) {
    const shift = totalBits - dataBits;
    let rem = value << shift;
    for (let i = totalBits - 1; i >= shift; i--) {
      if ((rem >>> i) & 1) rem ^= poly << (i - shift);
    }
    return (value << shift) | rem;
  }

  function encodeMatrix(text) {
    const bytes = new TextEncoder().encode(String(text || ''));
    const spec = SPECS.find(([v, , cap]) => bytes.length <= cap - (v >= 10 ? 3 : 2));
    if (!spec) return null;
    const [version, eccBits, dataCap, ecLen, groups, align] = spec;
    const size = version * 4 + 17;

    // 1. Build data bitstream (Byte mode 0100)
    const bits = [];
    const pushBits = (val, len) => { for (let i = len - 1; i >= 0; i--) bits.push((val >>> i) & 1); };
    pushBits(0b0100, 4);
    pushBits(bytes.length, version >= 10 ? 16 : 8);
    for (const b of bytes) pushBits(b, 8);
    const maxBits = dataCap * 8;
    const term = Math.min(4, maxBits - bits.length);
    for (let i = 0; i < term; i++) bits.push(0);
    while (bits.length % 8) bits.push(0);
    const codewords = [];
    for (let i = 0; i < bits.length; i += 8) {
      let b = 0;
      for (let j = 0; j < 8; j++) b = (b << 1) | bits[i + j];
      codewords.push(b);
    }
    const pad = [0xec, 0x11];
    for (let i = 0; codewords.length < dataCap; i++) codewords.push(pad[i & 1]);

    // 2. Split into RS blocks & interleave
    const dataBlocks = [], ecBlocks = [];
    let offset = 0, maxDataLen = 0;
    for (const [count, len] of groups) {
      for (let i = 0; i < count; i++) {
        const chunk = codewords.slice(offset, offset + len);
        offset += len;
        dataBlocks.push(chunk);
        ecBlocks.push(rsRemainder(chunk, ecLen));
        if (len > maxDataLen) maxDataLen = len;
      }
    }
    const finalBytes = [];
    for (let col = 0; col < maxDataLen; col++) {
      for (const blk of dataBlocks) if (col < blk.length) finalBytes.push(blk[col]);
    }
    for (let col = 0; col < ecLen; col++) {
      for (const blk of ecBlocks) finalBytes.push(blk[col]);
    }

    // 3. Function patterns
    const grid = Array.from({ length: size }, () => new Uint8Array(size));
    const fixed = Array.from({ length: size }, () => new Uint8Array(size));
    const setFixed = (r, c, dark) => {
      if (r < 0 || c < 0 || r >= size || c >= size) return;
      grid[r][c] = dark ? 1 : 0;
      fixed[r][c] = 1;
    };

    const drawFinder = (top, left) => {
      for (let dr = -1; dr <= 7; dr++) {
        for (let dc = -1; dc <= 7; dc++) {
          const r = top + dr, c = left + dc;
          if (r < 0 || c < 0 || r >= size || c >= size) continue;
          const border = dr === -1 || dr === 7 || dc === -1 || dc === 7;
          const dark = !border && (dr === 0 || dr === 6 || dc === 0 || dc === 6 || (dr >= 2 && dr <= 4 && dc >= 2 && dc <= 4));
          setFixed(r, c, dark);
        }
      }
    };
    drawFinder(0, 0);
    drawFinder(0, size - 7);
    drawFinder(size - 7, 0);

    for (let i = 8; i < size - 8; i++) {
      setFixed(6, i, (i & 1) === 0);
      setFixed(i, 6, (i & 1) === 0);
    }

    for (const r of align) {
      for (const c of align) {
        if ((r <= 8 && c <= 8) || (r <= 8 && c >= size - 9) || (r >= size - 9 && c <= 8)) continue;
        for (let dr = -2; dr <= 2; dr++) {
          for (let dc = -2; dc <= 2; dc++) {
            const dist = Math.max(Math.abs(dr), Math.abs(dc));
            setFixed(r + dr, c + dc, dist !== 1);
          }
        }
      }
    }

    for (let i = 0; i < 9; i++) {
      if (i !== 6) { setFixed(8, i, 0); setFixed(i, 8, 0); }
    }
    for (let i = 0; i < 8; i++) {
      setFixed(8, size - 1 - i, 0);
      if (i < 7) setFixed(size - 1 - i, 8, 0);
    }
    setFixed(size - 8, 8, 1);

    if (version >= 7) {
      const vBits = bchBits(version, 0x1f25, 6, 18);
      for (let i = 0; i < 18; i++) {
        const bit = (vBits >>> i) & 1;
        const a = Math.floor(i / 3), b = size - 11 + (i % 3);
        setFixed(a, b, bit);
        setFixed(b, a, bit);
      }
    }

    // 4. Zigzag data placement
    let bitIdx = 0;
    const totalDataBits = finalBytes.length * 8;
    for (let right = size - 1; right >= 1; right -= 2) {
      if (right === 6) right = 5;
      const upward = (((size - 1 - right) >> 1) & 1) === 0;
      for (let step = 0; step < size; step++) {
        const r = upward ? size - 1 - step : step;
        for (let d = 0; d < 2; d++) {
          const c = right - d;
          if (fixed[r][c]) continue;
          let bit = 0;
          if (bitIdx < totalDataBits) {
            bit = (finalBytes[bitIdx >> 3] >>> (7 - (bitIdx & 7))) & 1;
            bitIdx++;
          }
          grid[r][c] = bit;
        }
      }
    }

    // 5. Evaluate 8 masks and apply format bits
    function applyFormat(mGrid, maskId) {
      const fmt = bchBits((eccBits << 3) | maskId, 0x537, 5, 15) ^ 0x5412;
      const coords1 = [[8,0],[8,1],[8,2],[8,3],[8,4],[8,5],[8,7],[8,8],[7,8],[5,8],[4,8],[3,8],[2,8],[1,8],[0,8]];
      for (let i = 0; i < 15; i++) {
        const bit = (fmt >>> (14 - i)) & 1;
        mGrid[coords1[i][0]][coords1[i][1]] = bit;
        if (i < 7) mGrid[size - 1 - i][8] = bit;
        else mGrid[8][size - 15 + i] = bit;
      }
    }

    function penalty(mGrid) {
      let score = 0, dark = 0;
      for (let r = 0; r < size; r++) {
        let runH = 1, runV = 1;
        for (let c = 0; c < size; c++) {
          dark += mGrid[r][c];
          if (c > 0) {
            if (mGrid[r][c] === mGrid[r][c - 1]) runH++;
            else { if (runH >= 5) score += 3 + (runH - 5); runH = 1; }
            if (mGrid[c][r] === mGrid[c - 1][r]) runV++;
            else { if (runV >= 5) score += 3 + (runV - 5); runV = 1; }
          }
          if (r < size - 1 && c < size - 1) {
            const v = mGrid[r][c];
            if (v === mGrid[r][c + 1] && v === mGrid[r + 1][c] && v === mGrid[r + 1][c + 1]) score += 3;
          }
        }
        if (runH >= 5) score += 3 + (runH - 5);
        if (runV >= 5) score += 3 + (runV - 5);
      }
      const ratio = Math.abs(dark * 100 / (size * size) - 50);
      score += Math.floor(ratio / 5) * 10;
      return score;
    }

    let bestGrid = null, bestScore = Infinity;
    for (let m = 0; m < 8; m++) {
      const candidate = grid.map((row, r) => row.map((v, c) => fixed[r][c] ? v : (v ^ (MASKS[m](r, c) ? 1 : 0))));
      applyFormat(candidate, m);
      const s = penalty(candidate);
      if (s < bestScore) { bestScore = s; bestGrid = candidate; }
    }
    return bestGrid;
  }

  Y.qrMaxBytes = 458;
  Y.qrCanEncode = text => new TextEncoder().encode(String(text || '')).length <= Y.qrMaxBytes;
  Y.qrMatrix = encodeMatrix;
  Y.qrSvgDataUrl = (text, fg = '#0f172a', bg = '#ffffff') => {
    const matrix = encodeMatrix(text);
    if (!matrix) return '';
    const size = matrix.length, quiet = 4, total = size + quiet * 2;
    let d = '';
    for (let r = 0; r < size; r++) {
      for (let c = 0; c < size; c++) {
        if (matrix[r][c]) d += `M${c + quiet},${r + quiet}h1v1h-1z`;
      }
    }
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${total} ${total}" shape-rendering="crispEdges"><rect width="${total}" height="${total}" fill="${bg}"/><path fill="${fg}" d="${d}"/></svg>`;
    return 'data:image/svg+xml;base64,' + btoa(svg);
  };
})();
