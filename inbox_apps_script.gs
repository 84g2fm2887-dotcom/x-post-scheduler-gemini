/**
 * X 发帖排期工作台 · Google 表格中转收件箱（只读 Web App）
 *
 * 部署步骤（5 步即可完成）：
 * 1. 打开存放新稿的 Google 表格（默认读取名为 Inbox 或 Posts 的工作表，不存在则读取第 1 个工作表）。
 *    第 1 行为表头，推荐列名：
 *    id | title | tag | format | part1 | part2 | note | scheduledAt | createdAt
 *    （也兼容 memo 作为 note 别名，不区分大小写；可按需省略可选列。）
 * 2. 点击顶部菜单：扩展程序 → Apps Script，清空默认代码并粘贴本文件全部内容，保存。
 * 3. 点击右上角：部署 → 新建部署 → 类型选择「Web 应用」。
 * 4. 「执行身份」选「我」，「谁可以访问」选「所有人」，点击「部署」并完成授权。
 * 5. 复制生成的 Web App URL（以 /exec 结尾），粘贴到工作台：
 *    「设置 → 云同步 & 快照 → 中转收件箱 JSON 地址」，保存后点击顶部「拉取新稿」即可。
 *
 * 可选参数：在 URL 后追加 ?sheet=工作表名 可指定读取的工作表。
 */

function doGet(e) {
  try {
    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var reqSheet = e && e.parameter && e.parameter.sheet ? String(e.parameter.sheet).trim() : '';
    var sheet = null;
    if (reqSheet) {
      sheet = ss.getSheetByName(reqSheet);
    } else {
      sheet = ss.getSheetByName('Inbox') || ss.getSheetByName('Posts') || ss.getSheets()[0];
    }

    if (!sheet || sheet.getLastRow() < 2) {
      return jsonOutput_({ posts: [] });
    }

    var values = sheet.getDataRange().getValues();
    var headers = values[0].map(function (h) {
      return String(h == null ? '' : h).trim().toLowerCase();
    });

    function colIndex_(names) {
      for (var i = 0; i < names.length; i++) {
        var idx = headers.indexOf(names[i].toLowerCase());
        if (idx !== -1) return idx;
      }
      return -1;
    }

    function cellStr_(row, idx) {
      if (idx === -1 || idx >= row.length) return '';
      var val = row[idx];
      if (val === null || val === undefined) return '';
      if (Object.prototype.toString.call(val) === '[object Date]') {
        return isNaN(val.getTime()) ? '' : val.toISOString();
      }
      return String(val);
    }

    var idxId = colIndex_(['id']);
    var idxTitle = colIndex_(['title']);
    var idxTag = colIndex_(['tag']);
    var idxFormat = colIndex_(['format']);
    var idxPart1 = colIndex_(['part1']);
    var idxPart2 = colIndex_(['part2']);
    var idxNote = colIndex_(['note', 'memo']);
    var idxScheduledAt = colIndex_(['scheduledAt', 'scheduled_at']);
    var idxCreatedAt = colIndex_(['createdAt', 'created_at']);

    var posts = [];
    for (var r = 1; r < values.length; r++) {
      var row = values[r];
      var part1 = cellStr_(row, idxPart1);
      var part2 = cellStr_(row, idxPart2);
      var title = cellStr_(row, idxTitle).trim();
      if (!part1.trim() && !part2.trim() && !title) {
        continue;
      }
      var formatRaw = cellStr_(row, idxFormat).trim();
      posts.push({
        id: cellStr_(row, idxId).trim(),
        title: title,
        tag: cellStr_(row, idxTag).trim(),
        format: formatRaw || 'thread',
        part1: part1,
        part2: part2,
        note: cellStr_(row, idxNote).trim(),
        scheduledAt: cellStr_(row, idxScheduledAt).trim(),
        createdAt: cellStr_(row, idxCreatedAt).trim()
      });
    }

    return jsonOutput_({ posts: posts });
  } catch (err) {
    return jsonOutput_({ error: String(err), posts: [] });
  }
}

function jsonOutput_(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}
