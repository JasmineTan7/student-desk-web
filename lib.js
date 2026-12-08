/* Student Desk helpers: PDF writer, ZIP writer, image + download utilities. No outside libraries. */
(function (g) {
  'use strict';

  /* ---------- Helvetica metrics (units per 1000), characters 32..126 ---------- */
  var REG = [278,278,355,556,556,889,667,191,333,333,389,584,278,333,278,278,556,556,556,556,556,556,556,556,556,556,278,278,584,584,584,556,1015,
    667,667,722,722,667,611,778,722,278,500,667,556,833,722,778,667,778,722,667,611,722,667,944,667,667,611,278,278,278,469,556,333,
    556,556,500,556,556,278,556,556,222,222,500,222,833,556,556,556,556,333,500,278,556,500,722,500,500,500,334,260,334,584];
  var BOLD = [278,333,474,556,556,889,722,238,333,333,389,584,278,333,278,278,556,556,556,556,556,556,556,556,556,556,333,333,584,584,584,611,975,
    722,722,722,722,667,611,778,722,278,556,722,611,833,722,778,667,778,722,667,611,722,667,944,667,667,611,333,278,333,584,556,333,
    556,611,556,611,556,333,611,611,278,278,556,278,889,611,611,611,611,389,556,333,611,556,778,556,556,500,389,280,389,584];

  var MAP = { 0x2013: 0x96, 0x2014: 0x97, 0x2018: 0x91, 0x2019: 0x92, 0x201C: 0x93, 0x201D: 0x94, 0x2022: 0x95, 0x2026: 0x85, 0x20AC: 0x80, 0x2192: 0x3E, 0x2212: 0x2D, 0x2713: 0x76 };

  /** Turns unicode text into a string whose char codes are WinAnsi bytes. */
  function win(s) {
    s = String(s == null ? '' : s);
    var out = '';
    for (var i = 0; i < s.length; i++) {
      var c = s.charCodeAt(i);
      if (c === 0xA0) c = 32;
      if (c > 255) c = MAP[c] || 63;
      if (c < 32 && c !== 10) c = 32;
      out += String.fromCharCode(c);
    }
    return out;
  }
  function esc(s) { return s.replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)'); }
  function strBytes(s) { var u = new Uint8Array(s.length); for (var i = 0; i < s.length; i++) u[i] = s.charCodeAt(i) & 255; return u; }
  function num(n) { return (Math.round(n * 100) / 100).toString(); }
  function hex(c) {
    c = c || '#000000'; if (c[0] === '#') c = c.slice(1);
    if (c.length === 3) c = c[0] + c[0] + c[1] + c[1] + c[2] + c[2];
    return [0, 2, 4].map(function (i) { return num(parseInt(c.substr(i, 2), 16) / 255); }).join(' ');
  }

  function textWidth(s, size, bold) {
    s = win(s); var t = bold ? BOLD : REG, w = 0;
    for (var i = 0; i < s.length; i++) { var c = s.charCodeAt(i) - 32; w += (c >= 0 && c < t.length) ? t[c] : 556; }
    return w * size / 1000;
  }
  function wrap(text, maxW, size, bold) {
    var out = [], paras = String(text == null ? '' : text).split('\n');
    paras.forEach(function (p) {
      var words = p.split(/\s+/).filter(Boolean), line = '';
      if (!words.length) { out.push(''); return; }
      words.forEach(function (w) {
        while (textWidth(w, size, bold) > maxW && w.length > 1) {          // break very long words
          var k = w.length; while (k > 1 && textWidth(w.slice(0, k), size, bold) > maxW) k--;
          if (line) { out.push(line); line = ''; }
          out.push(w.slice(0, k)); w = w.slice(k);
        }
        var test = line ? line + ' ' + w : w;
        if (textWidth(test, size, bold) <= maxW) line = test; else { if (line) out.push(line); line = w; }
      });
      out.push(line);
    });
    return out;
  }

  /* ---------- JPEG info ---------- */
  function jpegInfo(u8) {
    var i = 2;
    while (i < u8.length) {
      if (u8[i] !== 0xFF) { i++; continue; }
      var m = u8[i + 1];
      if (m === 0xD8 || m === 0x01 || (m >= 0xD0 && m <= 0xD7) || m === 0xFF) { i += (m === 0xFF ? 1 : 2); continue; }
      if (m >= 0xC0 && m <= 0xCF && m !== 0xC4 && m !== 0xC8 && m !== 0xCC) {
        return { h: (u8[i + 5] << 8) | u8[i + 6], w: (u8[i + 7] << 8) | u8[i + 8], comps: u8[i + 9] };
      }
      i += 2 + ((u8[i + 2] << 8) | u8[i + 3]);
    }
    throw new Error('Not a JPEG image');
  }

  /* ---------- PDF document ---------- */
  var A4W = 595.28, A4H = 841.89;

  function Page(doc) { this.doc = doc; this.ops = []; this.used = {}; this.w = A4W; this.h = A4H; }
  Page.prototype.text = function (x, y, str, o) {
    o = o || {}; var size = o.size || 10, bold = !!o.bold, s = win(str);
    var w = textWidth(s, size, bold);
    if (o.align === 'right') x = x - w; else if (o.align === 'center') x = x - w / 2;
    this.ops.push('BT /' + (bold ? 'F2' : 'F1') + ' ' + num(size) + ' Tf ' + hex(o.color) + ' rg ' + num(x) + ' ' + num(this.h - y) + ' Td (' + esc(s) + ') Tj ET');
    return w;
  };
  Page.prototype.line = function (x1, y1, x2, y2, o) {
    o = o || {};
    this.ops.push(hex(o.color || '#999999') + ' RG ' + num(o.w || 0.5) + ' w ' + num(x1) + ' ' + num(this.h - y1) + ' m ' + num(x2) + ' ' + num(this.h - y2) + ' l S');
  };
  Page.prototype.rect = function (x, y, w, h, o) {
    o = o || {}; var s = '';
    if (o.fill) s += hex(o.fill) + ' rg ';
    if (o.stroke) s += hex(o.stroke) + ' RG ' + num(o.lw || 0.5) + ' w ';
    s += num(x) + ' ' + num(this.h - y - h) + ' ' + num(w) + ' ' + num(h) + ' re ' + (o.fill && o.stroke ? 'B' : o.fill ? 'f' : 'S');
    this.ops.push(s);
  };
  Page.prototype.image = function (img, x, y, w, h) {
    this.used[img.id] = true;
    this.ops.push('q ' + num(w) + ' 0 0 ' + num(h) + ' ' + num(x) + ' ' + num(this.h - y - h) + ' cm /Im' + img.id + ' Do Q');
  };

  function Doc(opts) { this.opts = opts || {}; this.pages = []; this.images = []; }
  Doc.prototype.addPage = function () { var p = new Page(this); this.pages.push(p); return p; };
  Doc.prototype.addJPEG = function (bytes) {
    var info = jpegInfo(bytes);
    if (info.comps !== 1 && info.comps !== 3) throw new Error('Unsupported JPEG colour format');
    var img = { id: this.images.length, bytes: bytes, w: info.w, h: info.h, comps: info.comps };
    this.images.push(img); return img;
  };
  Doc.prototype.bytes = function () {
    var chunks = [], offs = [], len = 0, self = this;
    function push(x) { if (typeof x === 'string') x = strBytes(x); chunks.push(x); len += x.length; }
    var nImg = this.images.length, pageBase = 5 + nImg, nObj = 4 + nImg + this.pages.length * 2;
    function begin(n) { offs[n] = len; push(n + ' 0 obj\n'); }
    push('%PDF-1.4\n%\xE2\xE3\xCF\xD3\n');
    var kids = this.pages.map(function (p, k) { return (pageBase + 2 * k + 1) + ' 0 R'; }).join(' ');
    begin(1); push('<< /Type /Catalog /Pages 2 0 R >>\nendobj\n');
    begin(2); push('<< /Type /Pages /Kids [' + kids + '] /Count ' + this.pages.length + ' >>\nendobj\n');
    begin(3); push('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>\nendobj\n');
    begin(4); push('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>\nendobj\n');
    this.images.forEach(function (im, i) {
      begin(5 + i);
      push('<< /Type /XObject /Subtype /Image /Width ' + im.w + ' /Height ' + im.h + ' /ColorSpace /' + (im.comps === 1 ? 'DeviceGray' : 'DeviceRGB') + ' /BitsPerComponent 8 /Filter /DCTDecode /Length ' + im.bytes.length + ' >>\nstream\n');
      push(im.bytes); push('\nendstream\nendobj\n');
    });
    this.pages.forEach(function (p, k) {
      var content = strBytes(p.ops.join('\n')), cObj = pageBase + 2 * k, pObj = cObj + 1;
      begin(cObj); push('<< /Length ' + content.length + ' >>\nstream\n'); push(content); push('\nendstream\nendobj\n');
      var xo = Object.keys(p.used).map(function (id) { return '/Im' + id + ' ' + (5 + (+id)) + ' 0 R'; }).join(' ');
      begin(pObj);
      push('<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ' + num(p.w) + ' ' + num(p.h) + '] /Resources << /Font << /F1 3 0 R /F2 4 0 R >>' + (xo ? ' /XObject << ' + xo + ' >>' : '') + ' >> /Contents ' + cObj + ' 0 R >>\nendobj\n');
    });
    var xref = len;
    var x = 'xref\n0 ' + (nObj + 1) + '\n0000000000 65535 f \n';
    for (var n = 1; n <= nObj; n++) x += ('0000000000' + offs[n]).slice(-10) + ' 00000 n \n';
    push(x);
    push('trailer\n<< /Size ' + (nObj + 1) + ' /Root 1 0 R /Info << /Title (' + esc(win(this.opts.title || 'Student Desk')) + ') /Producer (Student Desk) >> >>\nstartxref\n' + xref + '\n%%EOF\n');
    var out = new Uint8Array(len), p = 0;
    chunks.forEach(function (c) { out.set(c, p); p += c.length; });
    return out;
  };
  Doc.prototype.blob = function () { return new Blob([this.bytes()], { type: 'application/pdf' }); };

  /* ---------- Report builder: title, headings, tables with page breaks and page numbers ---------- */
  var INK = '#12343B', MUTED = '#5F7276', LINE = '#D5DCDC', BAND = '#EEF3F2', ACCENT = '#0F4C5C';

  function Report(o) {
    this.o = o || {}; this.doc = new Doc({ title: o.title }); this.M = 40; this.y = 0; this.page = null; this.newPage(true);
  }
  Report.prototype.newPage = function (first) {
    this.page = this.doc.addPage(); var p = this.page, M = this.M;
    p.rect(0, 0, A4W, 6, { fill: ACCENT });
    this.y = 40;
    if (first) {
      p.text(M, this.y + 8, this.o.title || 'Report', { size: 20, bold: true, color: INK });
      this.y += 26;
      if (this.o.subtitle) { p.text(M, this.y + 2, this.o.subtitle, { size: 10.5, color: MUTED }); this.y += 16; }
      if (this.o.right) { p.text(A4W - M, 48, this.o.right, { size: 9, color: MUTED, align: 'right' }); }
      p.line(M, this.y + 4, A4W - M, this.y + 4, { color: LINE, w: 0.8 }); this.y += 18;
    } else { this.y = 46; }
  };
  Report.prototype.ensure = function (h) { if (this.y + h > A4H - 56) this.newPage(false); };
  Report.prototype.space = function (h) { this.y += h; };
  Report.prototype.heading = function (t, o) {
    o = o || {}; this.ensure(34); this.page.text(this.M, this.y + 12, t, { size: o.size || 13, bold: true, color: INK }); this.y += (o.size || 13) + 8;
  };
  Report.prototype.para = function (t, o) {
    o = o || {}; var size = o.size || 9.5, lines = wrap(t, A4W - 2 * this.M, size, !!o.bold), self = this;
    lines.forEach(function (l) { self.ensure(size + 5); self.page.text(self.M, self.y + size, l, { size: size, color: o.color || MUTED, bold: !!o.bold }); self.y += size + 4; });
  };
  /** cols: [{key,label,w,align}] w = relative width. rows: objects; row.__type: 'group' | 'total' | undefined */
  Report.prototype.table = function (cols, rows, o) {
    o = o || {}; var self = this, M = this.M, W = A4W - 2 * M, size = o.size || 9, pad = 5, lh = size + 3;
    var sum = cols.reduce(function (a, c) { return a + c.w; }, 0);
    var xs = [], x = M; cols.forEach(function (c) { c._w = W * c.w / sum; xs.push(x); x += c._w; });
    function header() {
      var hl = cols.map(function (c) { return wrap(c.label, c._w - 2 * pad, size, true); }), hh = Math.max.apply(null, hl.map(function (a) { return a.length; })) * lh + 8;
      self.ensure(hh + 4);
      self.page.rect(M, self.y, W, hh, { fill: ACCENT });
      cols.forEach(function (c, i) {
        var tx = c.align === 'right' ? xs[i] + c._w - pad : xs[i] + pad;
        hl[i].forEach(function (t, k) { self.page.text(tx, self.y + 4 + size + k * lh + 1, t, { size: size, bold: true, color: '#FFFFFF', align: c.align === 'right' ? 'right' : 'left' }); });
      });
      self.y += hh;
    }
    header();
    rows.forEach(function (r) {
      if (r.__type === 'group') {
        self.ensure(26);
        self.page.rect(M, self.y, W, 20, { fill: BAND });
        self.page.text(M + pad, self.y + 13.5, r.label, { size: size + 0.5, bold: true, color: INK });
        if (r.right) self.page.text(M + W - pad, self.y + 13.5, r.right, { size: size + 0.5, bold: true, color: INK, align: 'right' });
        self.y += 20; return;
      }
      var bold = r.__type === 'total', cells = cols.map(function (c) { return wrap(r[c.key], c._w - 2 * pad, size, bold); });
      var rowH = Math.max.apply(null, cells.map(function (l) { return l.length; })) * lh + 8;
      if (self.y + rowH > A4H - 56) { self.newPage(false); header(); }
      if (bold) self.page.line(M, self.y, M + W, self.y, { color: INK, w: 0.8 });
      cells.forEach(function (lines, i) {
        lines.forEach(function (l, k) {
          var tx = cols[i].align === 'right' ? xs[i] + cols[i]._w - pad : xs[i] + pad;
          self.page.text(tx, self.y + 4 + size + k * lh, l, { size: size, bold: bold, color: r.color || INK, align: cols[i].align === 'right' ? 'right' : 'left' });
        });
      });
      self.y += rowH;
      self.page.line(M, self.y, M + W, self.y, { color: LINE, w: 0.4 });
    });
    this.y += 8;
  };
  Report.prototype.finish = function () {
    var n = this.doc.pages.length, left = this.o.footer || 'Student Desk';
    this.doc.pages.forEach(function (p, i) {
      p.line(40, A4H - 40, A4W - 40, A4H - 40, { color: LINE, w: 0.5 });
      p.text(40, A4H - 27, left, { size: 8, color: MUTED });
      p.text(A4W - 40, A4H - 27, 'Page ' + (i + 1) + ' of ' + n, { size: 8, color: MUTED, align: 'right' });
    });
    return this.doc;
  };

  /* ---------- Evidence page: one A4 page with details + receipt + proof, as large as will fit ---------- */
  function fit(img, bw, bh) { var s = Math.min(bw / img.w, bh / img.h); return { w: img.w * s, h: img.h * s, s: s }; }
  /** entry: {title, lines:[ [label,value] ], docs:[{label, img|null, note}]}. Adds a page to doc. */
  function evidencePage(doc, entry) {
    var p = doc.addPage(), M = 32, W = A4W - 2 * M;
    p.rect(0, 0, A4W, 6, { fill: ACCENT });
    p.text(M, 34, entry.title, { size: 14, bold: true, color: INK });
    var y = 46, half = (W - 12) / 2;
    (entry.lines || []).forEach(function (kv, i) {
      var col = i % 2, row = Math.floor(i / 2), x = M + col * (half + 12), yy = y + row * 32;
      p.text(x, yy + 10, kv[0], { size: 7.5, color: MUTED });
      var lines = wrap(kv[1], half, 9, true).slice(0, 2);
      lines.forEach(function (l, k) { p.text(x, yy + 20 + k * 10, l, { size: 9, bold: true, color: INK }); });
    });
    y += Math.ceil((entry.lines || []).length / 2) * 32 + 6;
    p.line(M, y, A4W - M, y, { color: LINE, w: 0.8 }); y += 8;
    var top = y, bottom = A4H - 46, availH = bottom - top;
    var docs = entry.docs || [], withImg = docs.filter(function (d) { return d.img; });
    function boxFor(layout, i) { return layout === 'side' ? { x: M + i * (half + 12), y: top + 14, w: half, h: availH - 14 } : { x: M, y: top + i * (availH / docs.length) + 14, w: W, h: availH / docs.length - 18 }; }
    var best = 'side';
    if (docs.length === 2 && withImg.length === 2) {
      var sSide = Math.min.apply(null, docs.map(function (d, i) { var b = boxFor('side', i); return fit(d.img, b.w, b.h).s; }));
      var sStack = Math.min.apply(null, docs.map(function (d, i) { var b = boxFor('stack', i); return fit(d.img, b.w, b.h).s; }));
      best = sStack > sSide ? 'stack' : 'side';
    }
    docs.forEach(function (d, i) {
      var b = docs.length === 1 ? { x: M, y: top + 14, w: W, h: availH - 14 } : boxFor(best, i);
      p.text(b.x, b.y - 4, d.label, { size: 9, bold: true, color: ACCENT });
      p.rect(b.x, b.y, b.w, b.h, { stroke: LINE, lw: 0.6 });
      if (d.img) { var f = fit(d.img, b.w - 4, b.h - 4); p.image(d.img, b.x + (b.w - f.w) / 2, b.y + 2, f.w, f.h); }
      else { wrap(d.note || 'File could not be shown on this page.', b.w - 20, 9, false).forEach(function (l, k) { p.text(b.x + 10, b.y + 18 + k * 12, l, { size: 9, color: MUTED }); }); }
    });
    p.line(M, A4H - 36, A4W - M, A4H - 36, { color: LINE, w: 0.5 });
    p.text(M, A4H - 24, 'Evidence kept for tax filing records. Original files are stored in your Student Desk evidence folder.', { size: 7.5, color: MUTED });
    return p;
  }

  /* ---------- ZIP (stored, no compression) ---------- */
  var CRC = (function () { var t = [], c, n, k; for (n = 0; n < 256; n++) { c = n; for (k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
  function crc32(u8) { var c = 0xFFFFFFFF; for (var i = 0; i < u8.length; i++) c = CRC[(c ^ u8[i]) & 255] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; }
  function zip(files) {
    var enc = new TextEncoder(), chunks = [], central = [], offset = 0, d = new Date();
    var dt = ((d.getFullYear() - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate(), tm = (d.getHours() << 11) | (d.getMinutes() << 5) | (d.getSeconds() >> 1);
    function u16(v) { return [v & 255, (v >>> 8) & 255]; } function u32(v) { return [v & 255, (v >>> 8) & 255, (v >>> 16) & 255, (v >>> 24) & 255]; }
    files.forEach(function (f) {
      var name = enc.encode(f.name), data = f.data, crc = crc32(data);
      var lh = new Uint8Array([0x50, 0x4B, 3, 4].concat(u16(20), u16(0x0800), u16(0), u16(tm), u16(dt), u32(crc), u32(data.length), u32(data.length), u16(name.length), u16(0)));
      chunks.push(lh, name, data);
      central.push({ name: name, crc: crc, size: data.length, off: offset });
      offset += lh.length + name.length + data.length;
    });
    var cdStart = offset;
    central.forEach(function (e) {
      var h = new Uint8Array([0x50, 0x4B, 1, 2].concat(u16(20), u16(20), u16(0x0800), u16(0), u16(tm), u16(dt), u32(e.crc), u32(e.size), u32(e.size), u16(e.name.length), u16(0), u16(0), u16(0), u16(0), u32(0), u32(e.off)));
      chunks.push(h, e.name); offset += h.length + e.name.length;
    });
    var end = new Uint8Array([0x50, 0x4B, 5, 6].concat(u16(0), u16(0), u16(central.length), u16(central.length), u32(offset - cdStart), u32(cdStart), u16(0)));
    chunks.push(end);
    return new Blob(chunks, { type: 'application/zip' });
  }

  /* ---------- Images and downloads ---------- */
  function b64ToBytes(b64) { var s = atob(b64), u = new Uint8Array(s.length); for (var i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); return u; }
  function bytesToB64(u8) { var s = '', k = 0x8000; for (var i = 0; i < u8.length; i += k) s += String.fromCharCode.apply(null, u8.subarray(i, i + k)); return btoa(s); }
  function blobToB64(blob) { return new Promise(function (res, rej) { var r = new FileReader(); r.onload = function () { res(String(r.result).split(',')[1] || ''); }; r.onerror = function () { rej(new Error('Could not read file')); }; r.readAsDataURL(blob); }); }
  function loadImage(src) { return new Promise(function (res, rej) { var im = new Image(); im.onload = function () { res(im); }; im.onerror = function () { rej(new Error('Could not open this image')); }; im.src = src; }); }
  /** Any image (blob/file) -> JPEG bytes, longest side at most maxDim. */
  function toJpeg(blob, maxDim, quality) {
    maxDim = maxDim || 2000; quality = quality || 0.86;
    var url = URL.createObjectURL(blob);
    return loadImage(url).then(function (im) {
      var w = im.naturalWidth, h = im.naturalHeight, s = Math.min(1, maxDim / Math.max(w, h));
      var c = document.createElement('canvas'); c.width = Math.round(w * s); c.height = Math.round(h * s);
      var x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(im, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url);
      return new Promise(function (res, rej) { c.toBlob(function (b) { b ? res(b) : rej(new Error('Could not convert image')); }, 'image/jpeg', quality); });
    }).then(function (b) { return b.arrayBuffer(); }).then(function (ab) { var u = new Uint8Array(ab), i = jpegInfo(u); return { bytes: u, w: i.w, h: i.h }; });
  }
  /** Saves a file on this device. Inside the Android app it goes to Downloads; elsewhere the browser downloads it. */
  function saveBlob(name, blob) {
    if (g.AndroidAlarm && g.AndroidAlarm.saveFile) {
      return blobToB64(blob).then(function (b64) { var ok = g.AndroidAlarm.saveFile(name, blob.type || 'application/octet-stream', b64); if (!ok && g.toast) g.toast('Could not save the file.', true); return ok; });
    }
    var a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 4000);
    return Promise.resolve(true);
  }
  function safeName(s) { return String(s || 'file').replace(/[^A-Za-z0-9._ -]+/g, '_').replace(/\s+/g, ' ').trim().slice(0, 80) || 'file'; }

  g.SDLib = { Doc: Doc, Report: Report, evidencePage: evidencePage, zip: zip, crc32: crc32, jpegInfo: jpegInfo, textWidth: textWidth, wrap: wrap,
    b64ToBytes: b64ToBytes, bytesToB64: bytesToB64, blobToB64: blobToB64, toJpeg: toJpeg, saveBlob: saveBlob, safeName: safeName, A4W: A4W, A4H: A4H };
  if (typeof module !== 'undefined') module.exports = g.SDLib;
})(typeof window !== 'undefined' ? window : globalThis);
