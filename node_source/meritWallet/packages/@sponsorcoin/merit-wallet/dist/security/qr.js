// File: src/security/qr.ts
//
// 2026-12-04 (owner): the QR code under the authenticator key. A small, dependency-free QR encoder (byte mode, error correction level M, versions 1 to 10: up to 213 bytes, far more than an otpauth:// link needs),
// so the wallet package needs no new library (and no lock file change in the apps that carry it). Returns the dark modules as rows of booleans; the screen draws them.
const DATA_BLOCKS = {
    1: { ec: 10, groups: [[1, 16]] },
    2: { ec: 16, groups: [[1, 28]] },
    3: { ec: 26, groups: [[1, 44]] },
    4: { ec: 18, groups: [[2, 32]] },
    5: { ec: 24, groups: [[2, 43]] },
    6: { ec: 16, groups: [[4, 27]] },
    7: { ec: 18, groups: [[4, 31]] },
    8: { ec: 22, groups: [[2, 38], [2, 39]] },
    9: { ec: 22, groups: [[3, 36], [2, 37]] },
    10: { ec: 26, groups: [[4, 43], [1, 44]] },
};
const ALIGN = { 1: [], 2: [6, 18], 3: [6, 22], 4: [6, 26], 5: [6, 30], 6: [6, 34], 7: [6, 22, 38], 8: [6, 24, 42], 9: [6, 26, 46], 10: [6, 28, 50] };
// GF(256) with the QR polynomial 0x11D
const EXP = [];
const LOG = new Array(256).fill(0);
for (let i = 0, x = 1; i < 255; i++) {
    EXP[i] = x;
    LOG[x] = i;
    x <<= 1;
    if (x & 0x100)
        x ^= 0x11d;
}
const mul = (a, b) => (a === 0 || b === 0 ? 0 : EXP[(LOG[a] + LOG[b]) % 255]);
function rsDivisor(degree) {
    let result = [1];
    for (let i = 0; i < degree; i++) {
        const next = new Array(result.length + 1).fill(0);
        for (let j = 0; j < result.length; j++) {
            next[j] ^= result[j];
            next[j + 1] ^= mul(result[j], EXP[i]);
        }
        result = next;
    }
    result.shift(); // the leading 1 is implicit
    return result;
}
function rsRemainder(data, divisor) {
    const out = new Array(divisor.length).fill(0);
    for (const byte of data) {
        const factor = byte ^ out.shift();
        out.push(0);
        divisor.forEach((coef, i) => {
            out[i] ^= mul(coef, factor);
        });
    }
    return out;
}
const bchBits = (value, poly, polyBits, shift) => {
    let rem = value;
    for (let i = 0; i < shift; i++)
        rem = (rem << 1) ^ (((rem >>> (polyBits - 2)) & 1) * poly);
    return rem;
};
function dataCapacity(version) {
    return DATA_BLOCKS[version].groups.reduce((sum, [count, size]) => sum + count * size, 0);
}
export function qrModules(text) {
    const bytes = Array.from(new TextEncoder().encode(text));
    let version = 1;
    // mode (4) + count (8, or 16 from version 10) + data, must fit the data codewords
    while (version <= 10 && 4 + (version >= 10 ? 16 : 8) + bytes.length * 8 > dataCapacity(version) * 8)
        version++;
    if (version > 10)
        throw new Error('The text is too long for the QR code.');
    const size = version * 4 + 17;
    // the bit stream
    const bits = [];
    const push = (value, count) => {
        for (let i = count - 1; i >= 0; i--)
            bits.push((value >>> i) & 1);
    };
    push(0b0100, 4);
    push(bytes.length, version >= 10 ? 16 : 8);
    bytes.forEach((b) => push(b, 8));
    const capacityBits = dataCapacity(version) * 8;
    push(0, Math.min(4, capacityBits - bits.length));
    while (bits.length % 8)
        bits.push(0);
    for (let pad = 0xec; bits.length < capacityBits; pad ^= 0xec ^ 0x11)
        push(pad, 8);
    const codewords = [];
    for (let i = 0; i < bits.length; i += 8)
        codewords.push(parseInt(bits.slice(i, i + 8).join(''), 2));
    // blocks, error correction, interleave
    const spec = DATA_BLOCKS[version];
    const divisor = rsDivisor(spec.ec);
    const blocks = [];
    let at = 0;
    for (const [count, len] of spec.groups) {
        for (let i = 0; i < count; i++) {
            const data = codewords.slice(at, at + len);
            at += len;
            blocks.push({ data, ec: rsRemainder(data, divisor) });
        }
    }
    const stream = [];
    const longest = Math.max(...blocks.map((b) => b.data.length));
    for (let i = 0; i < longest; i++)
        blocks.forEach((b) => (i < b.data.length ? stream.push(b.data[i]) : undefined));
    for (let i = 0; i < spec.ec; i++)
        blocks.forEach((b) => stream.push(b.ec[i]));
    // the grid: modules and which are function modules (not data)
    const grid = Array.from({ length: size }, () => new Array(size).fill(false));
    const fixed = Array.from({ length: size }, () => new Array(size).fill(false));
    const set = (x, y, dark) => {
        if (x < 0 || y < 0 || x >= size || y >= size)
            return;
        grid[y][x] = dark;
        fixed[y][x] = true;
    };
    const finder = (cx, cy) => {
        for (let dy = -4; dy <= 4; dy++)
            for (let dx = -4; dx <= 4; dx++) {
                const d = Math.max(Math.abs(dx), Math.abs(dy));
                set(cx + dx, cy + dy, d !== 2 && d !== 4);
            }
    };
    finder(3, 3);
    finder(size - 4, 3);
    finder(3, size - 4);
    for (let i = 8; i < size - 8; i++) {
        set(6, i, i % 2 === 0);
        set(i, 6, i % 2 === 0);
    }
    const marks = ALIGN[version];
    marks.forEach((cy, yi) => marks.forEach((cx, xi) => {
        if ((xi === 0 && yi === 0) || (xi === 0 && yi === marks.length - 1) || (xi === marks.length - 1 && yi === 0))
            return;
        for (let dy = -2; dy <= 2; dy++)
            for (let dx = -2; dx <= 2; dx++)
                set(cx + dx, cy + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1);
    }));
    // reserve the format and version areas (written below)
    for (let i = 0; i < 9; i++) {
        if (i === 6)
            continue; // the timing pattern runs through here
        set(8, i, false);
        set(i, 8, false);
    }
    for (let i = 0; i < 8; i++) {
        set(size - 1 - i, 8, false);
        set(8, size - 1 - i, false);
    }
    set(8, size - 8, true); // the always-dark module
    if (version >= 7) {
        const info = (version << 12) | bchBits(version, 0x1f25, 13, 12);
        for (let i = 0; i < 18; i++) {
            const dark = ((info >>> i) & 1) === 1;
            const a = size - 11 + (i % 3);
            const b = Math.floor(i / 3);
            set(a, b, dark);
            set(b, a, dark);
        }
    }
    // data bits, zig-zag from the bottom right
    const dataBits = [];
    stream.forEach((byte) => push2(dataBits, byte, 8));
    let bitAt = 0;
    for (let right = size - 1; right >= 1; right -= 2) {
        if (right === 6)
            right = 5;
        for (let v = 0; v < size; v++)
            for (let j = 0; j < 2; j++) {
                const x = right - j;
                const upward = ((right + 1) & 2) === 0;
                const y = upward ? size - 1 - v : v;
                if (!fixed[y][x] && bitAt < dataBits.length)
                    grid[y][x] = dataBits[bitAt++] === 1;
            }
    }
    // the best mask, by the standard penalty score
    const maskFns = [
        (x, y) => (x + y) % 2 === 0,
        (_x, y) => y % 2 === 0,
        (x) => x % 3 === 0,
        (x, y) => (x + y) % 3 === 0,
        (x, y) => (Math.floor(x / 3) + Math.floor(y / 2)) % 2 === 0,
        (x, y) => ((x * y) % 2) + ((x * y) % 3) === 0,
        (x, y) => (((x * y) % 2) + ((x * y) % 3)) % 2 === 0,
        (x, y) => (((x + y) % 2) + ((x * y) % 3)) % 2 === 0,
    ];
    let best;
    let bestScore = Infinity;
    for (let mask = 0; mask < 8; mask++) {
        const trial = grid.map((row, y) => row.map((dark, x) => (fixed[y][x] ? dark : dark !== maskFns[mask](x, y))));
        drawFormat(trial, size, mask);
        const score = penalty(trial, size);
        if (score < bestScore) {
            bestScore = score;
            best = trial;
        }
    }
    return best;
}
function push2(into, value, count) {
    for (let i = count - 1; i >= 0; i--)
        into.push((value >>> i) & 1);
}
function drawFormat(m, size, mask) {
    const data = (0b00 << 3) | mask; // level M = 00
    const bits = ((data << 10) | bchBits(data, 0x537, 11, 10)) ^ 0x5412;
    const bit = (i) => ((bits >>> i) & 1) === 1;
    for (let i = 0; i <= 5; i++)
        m[i][8] = bit(i);
    m[7][8] = bit(6);
    m[8][8] = bit(7);
    m[8][7] = bit(8);
    for (let i = 9; i < 15; i++)
        m[8][14 - i] = bit(i);
    for (let i = 0; i < 8; i++)
        m[8][size - 1 - i] = bit(i);
    for (let i = 8; i < 15; i++)
        m[size - 15 + i][8] = bit(i);
    m[size - 8][8] = true;
}
function penalty(m, size) {
    let score = 0;
    const line = (get) => {
        let run = 1;
        for (let i = 1; i < size; i++) {
            if (get(i) === get(i - 1)) {
                run++;
                if (run === 5)
                    score += 3;
                else if (run > 5)
                    score++;
            }
            else
                run = 1;
        }
    };
    for (let a = 0; a < size; a++) {
        line((i) => m[a][i]);
        line((i) => m[i][a]);
    }
    for (let y = 0; y < size - 1; y++)
        for (let x = 0; x < size - 1; x++)
            if (m[y][x] === m[y][x + 1] && m[y][x] === m[y + 1][x] && m[y][x] === m[y + 1][x + 1])
                score += 3;
    const pattern = [true, false, true, true, true, false, true];
    const finderLike = (get, at) => {
        if (!pattern.every((v, k) => get(at + k) === v))
            return false;
        const light = (from, to) => {
            for (let i = from; i < to; i++)
                if (i >= 0 && i < size && get(i))
                    return false;
            return true;
        };
        return light(at - 4, at) || light(at + 7, at + 11);
    };
    for (let a = 0; a < size; a++)
        for (let at = 0; at + 7 <= size; at++) {
            if (finderLike((i) => m[a][i], at))
                score += 40;
            if (finderLike((i) => m[i][a], at))
                score += 40;
        }
    let dark = 0;
    m.forEach((row) => row.forEach((d) => (dark += d ? 1 : 0)));
    score += 10 * Math.max(0, Math.ceil(Math.abs(dark * 20 - size * size * 10) / (size * size)) - 1);
    return score;
}
/** The QR code as a standalone SVG image (white page, black modules, a quiet border), `px` wide, for copying as a picture. */
export function qrSvg(text, px = 512) {
    const modules = qrModules(text);
    const quiet = 4;
    const total = modules.length + quiet * 2;
    let path = '';
    modules.forEach((row, y) => row.forEach((dark, x) => { if (dark)
        path += `M${x + quiet} ${y + quiet}h1v1h-1z`; }));
    return `<svg xmlns="http://www.w3.org/2000/svg" width="${px}" height="${px}" viewBox="0 0 ${total} ${total}" shape-rendering="crispEdges"><rect width="${total}" height="${total}" fill="white"/><path d="${path}" fill="black"/></svg>`;
}
