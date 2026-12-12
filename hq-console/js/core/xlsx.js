/* =============================================================================
 * core/xlsx.js — 极简 .xlsx 生成器（零依赖，内网可用）
 *
 * 为什么不引 SheetJS：线上是内网静态包，不能依赖 CDN；引入整包又要加几百 KB。
 * 这里只实现本平台需要的最小子集：
 *   · 多个工作表（inline 字符串 + 数字，不需要 sharedStrings）
 *   · 列宽
 *   · 工作表内嵌 PNG 图片（drawing + twoCellAnchor，用于「图表」页）
 * ZIP 全部用 stored（不压缩），CRC32 手算，产物 Excel / WPS 均可直接打开。
 *
 * 用法：
 *   XLSX.download('报表.xlsx', {
 *     sheets: [
 *       { name:'数据',     widths:[8,28,16,10], rows:[[{v:'排名'},{v:'活动'}], ...] },
 *       { name:'口径说明', rows:[...] },
 *       { name:'图表',     rows:[], image:{ png:uint8, w:900, h:460 } }
 *     ]
 *   });
 * 单元格：{ v:值, t:'s'|'n' }（t 省略时按 typeof 推断）。
 * ========================================================================== */
var XLSX = (function(){

  /* ---------- CRC32 ---------- */
  var CRC_T = null;
  function crcTable(){
    if(CRC_T) return CRC_T;
    var t = new Uint32Array(256);
    for(var n = 0; n < 256; n++){
      var c = n;
      for(var k = 0; k < 8; k++) c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1);
      t[n] = c >>> 0;
    }
    CRC_T = t;
    return t;
  }
  function crc32(bytes){
    var t = crcTable(), c = 0xFFFFFFFF;
    for(var i = 0; i < bytes.length; i++) c = t[(c ^ bytes[i]) & 0xFF] ^ (c >>> 8);
    return (c ^ 0xFFFFFFFF) >>> 0;
  }

  /* ---------- 编码小工具 ---------- */
  function enc(str){ return new TextEncoder().encode(str); }
  function u16(v){ return [v & 0xFF, (v >>> 8) & 0xFF]; }
  function u32(v){ return [v & 0xFF, (v >>> 8) & 0xFF, (v >>> 16) & 0xFF, (v >>> 24) & 0xFF]; }
  function xmlEsc(s){
    return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&apos;');
  }

  /* ---------- ZIP（stored，无压缩） ---------- */
  function zip(files){
    /* files: [{ name:'xl/workbook.xml', data:Uint8Array }] */
    var out = [], central = [], offset = 0;
    files.forEach(function(f){
      var nameB = enc(f.name), crc = crc32(f.data), size = f.data.length;
      var head = [].concat(
        u32(0x04034b50), u16(20), u16(0x0800), u16(0), u16(0), u16(0),
        u32(crc), u32(size), u32(size), u16(nameB.length), u16(0)
      );
      out.push(new Uint8Array(head), nameB, f.data);
      central.push({ nameB:nameB, crc:crc, size:size, offset:offset });
      offset += head.length + nameB.length + size;
    });
    var cdSize = 0;
    var cdParts = central.map(function(c){
      var rec = [].concat(
        u32(0x02014b50), u16(20), u16(20), u16(0x0800), u16(0), u16(0), u16(0),
        u32(c.crc), u32(c.size), u32(c.size), u16(c.nameB.length),
        u16(0), u16(0), u16(0), u16(0), u32(0), u32(c.offset)
      );
      cdSize += rec.length + c.nameB.length;
      return { rec:new Uint8Array(rec), nameB:c.nameB };
    });
    cdParts.forEach(function(p){ out.push(p.rec, p.nameB); });
    var end = [].concat(
      u32(0x06054b50), u16(0), u16(0), u16(central.length), u16(central.length),
      u32(cdSize), u32(offset), u16(0)
    );
    out.push(new Uint8Array(end));

    var total = out.reduce(function(a, b){ return a + b.length; }, 0);
    var buf = new Uint8Array(total), p = 0;
    out.forEach(function(b){ buf.set(b, p); p += b.length; });
    return buf;
  }

  /* ---------- 工作表 XML ---------- */
  function colName(i){
    var s = '';
    i++;
    while(i > 0){ var m = (i - 1) % 26; s = String.fromCharCode(65 + m) + s; i = Math.floor((i - 1) / 26); }
    return s;
  }

  function sheetXml(sheet, rels){
    var x = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
      + '<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"'
      + ' xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">';
    if(sheet.widths && sheet.widths.length){
      x += '<cols>' + sheet.widths.map(function(w, i){
        return '<col min="' + (i + 1) + '" max="' + (i + 1) + '" width="' + w + '" customWidth="1"/>';
      }).join('') + '</cols>';
    }
    x += '<sheetData>';
    (sheet.rows || []).forEach(function(row, ri){
      x += '<row r="' + (ri + 1) + '">';
      row.forEach(function(cell, ci){
        if(cell == null) return;
        var v = (cell.v != null) ? cell.v : cell;
        var t = cell.t || (typeof v === 'number' ? 'n' : 's');
        var ref = colName(ci) + (ri + 1);
        if(t === 'n' && isFinite(Number(v))){
          x += '<c r="' + ref + '"><v>' + Number(v) + '</v></c>';
        } else {
          x += '<c r="' + ref + '" t="inlineStr"><is><t xml:space="preserve">' + xmlEsc(v) + '</t></is></c>';
        }
      });
      x += '</row>';
    });
    x += '</sheetData>';
    if(rels && rels.drawing) x += '<drawing r:id="' + rels.drawing + '"/>';
    x += '</worksheet>';
    return x;
  }

  function drawingXml(img){
    /* twoCellAnchor：图片浮在单元格上方，从 B2 起按像素尺寸摆放 */
    var cx = img.w * 9525, cy = img.h * 9525;
    return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
      + '<xdr:wsDr xmlns:xdr="http://schemas.openxmlformats.org/drawingml/2006/spreadsheetDrawing"'
      + ' xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main">'
      + '<xdr:twoCellAnchor editAs="oneCell">'
      + '<xdr:from><xdr:col>1</xdr:col><xdr:colOff>0</xdr:colOff><xdr:row>1</xdr:row><xdr:rowOff>0</xdr:rowOff></xdr:from>'
      + '<xdr:to><xdr:col>1</xdr:col><xdr:colOff>' + cx + '</xdr:colOff><xdr:row>1</xdr:row><xdr:rowOff>' + cy + '</xdr:rowOff></xdr:to>'
      + '<xdr:pic>'
      + '<xdr:nvPicPr><xdr:cNvPr id="2" name="chart.png"/><xdr:cNvPicPr/></xdr:nvPicPr>'
      + '<xdr:blipFill><a:blip r:embed="rId1" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"/>'
      + '<a:stretch><a:fillRect/></a:stretch></xdr:blipFill>'
      + '<xdr:spPr><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></xdr:spPr>'
      + '</xdr:pic>'
      + '<xdr:clientData/>'
      + '</xdr:twoCellAnchor></xdr:wsDr>';
  }

  /* ---------- 组装 ---------- */
  function build(cfg){
    var sheets = cfg.sheets;
    var imgSheetIdx = -1;
    sheets.forEach(function(s, i){ if(s.image && s.image.png) imgSheetIdx = i; });

    var ct = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
      + '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">'
      + '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>'
      + '<Default Extension="xml" ContentType="application/xml"/>'
      + (imgSheetIdx >= 0 ? '<Default Extension="png" ContentType="image/png"/>' : '')
      + '<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>'
      + sheets.map(function(s, i){
          return '<Override PartName="/xl/worksheets/sheet' + (i + 1) + '.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>';
        }).join('')
      + (imgSheetIdx >= 0 ? '<Override PartName="/xl/drawings/drawing1.xml" ContentType="application/vnd.openxmlformats-officedocument.drawing+xml"/>' : '')
      + '</Types>';

    var rootRels = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
      + '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'
      + '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>'
      + '</Relationships>';

    var wb = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
      + '<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"'
      + ' xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>'
      + sheets.map(function(s, i){
          return '<sheet name="' + xmlEsc(s.name) + '" sheetId="' + (i + 1) + '" r:id="rId' + (i + 1) + '"/>';
        }).join('')
      + '</sheets></workbook>';

    var wbRels = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
      + '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'
      + sheets.map(function(s, i){
          return '<Relationship Id="rId' + (i + 1) + '" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet' + (i + 1) + '.xml"/>';
        }).join('')
      + '</Relationships>';

    var files = [
      { name:'[Content_Types].xml', data:enc(ct) },
      { name:'_rels/.rels', data:enc(rootRels) },
      { name:'xl/workbook.xml', data:enc(wb) },
      { name:'xl/_rels/workbook.xml.rels', data:enc(wbRels) }
    ];

    sheets.forEach(function(s, i){
      var rels = (i === imgSheetIdx) ? { drawing:'rId1' } : null;
      files.push({ name:'xl/worksheets/sheet' + (i + 1) + '.xml', data:enc(sheetXml(s, rels)) });
      if(i === imgSheetIdx){
        var sr = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
          + '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'
          + '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/drawing" Target="../drawings/drawing1.xml"/>'
          + '</Relationships>';
        var dr = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
          + '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'
          + '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="../media/image1.png"/>'
          + '</Relationships>';
        files.push({ name:'xl/worksheets/_rels/sheet' + (i + 1) + '.xml.rels', data:enc(sr) });
        files.push({ name:'xl/drawings/drawing1.xml', data:enc(drawingXml(s.image)) });
        files.push({ name:'xl/drawings/_rels/drawing1.xml.rels', data:enc(dr) });
        files.push({ name:'xl/media/image1.png', data:s.image.png });
      }
    });

    return zip(files);
  }

  function download(filename, cfg){
    var buf = build(cfg);
    var blob = new Blob([buf], { type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = filename;
    document.body.appendChild(a); a.click();
    document.body.removeChild(a);
    setTimeout(function(){ URL.revokeObjectURL(a.href); }, 2000);
  }

  return { build:build, download:download };
})();
