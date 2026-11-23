import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const rawWiki = JSON.parse(fs.readFileSync('scripts/data/wiki_1961_1983_raw.json', 'utf8'));
const tbmm1983 = JSON.parse(fs.readFileSync('scripts/data/tbmm_1983_wayback.json', 'utf8'));
const provGeo = JSON.parse(fs.readFileSync('public/tr-provinces.geojson', 'utf8'));
const provNames = Object.fromEntries(provGeo.features.map((f) => [f.properties.id, f.properties.name]));

function trNum(s) {
  if (s === undefined || s === null) return 0;
  const clean = String(s)
    .replace(/'''?/g, '')
    .replace(/<ref[^>]*>[\s\S]*?<\/ref>/gi, '')
    .replace(/<[^>]+>/g, '')
    .replace(/\{\{[^}]+\}\}/g, '')
    .replace(/&nbsp;/gi, '')
    .replace(/[*†‡¹²³]/g, '')
    .trim();
  if (!clean || /^[-—•]+$/.test(clean)) return 0;
  const digits = clean.replace(/[.,\s]/g, '').match(/^\d+$/);
  return digits ? Number(digits[0]) : 0;
}

function foldTr(s) {
  return String(s || '')
    .replace(/İ/g, 'i')
    .replace(/I/g, 'i')
    .toLowerCase()
    .replace(/\u0307/g, '')
    .replace(/[âä]/g, 'a')
    .replace(/[î]/g, 'i')
    .replace(/[ûü]/g, 'u')
    .replace(/ğ/g, 'g')
    .replace(/ş/g, 's')
    .replace(/ı/g, 'i')
    .replace(/ö/g, 'o')
    .replace(/ç/g, 'c')
    .replace(/[^a-z0-9]/g, '');
}

function normalizePartyId(rawLabel, year) {
  const s = foldTr(String(rawLabel || '').replace(/\[\[[^|\]]+\|/g, '').replace(/[\[\]]/g, ''));
  if (!s) return null;
  if (s === 'ap' || s.includes('adaletpartisi')) return 'DP';
  if (s === 'chp' || s.includes('cumhuriyethalkpartisi')) return 'CHP';
  if (s === 'hp' || s.includes('halkciparti')) return 'CHP';
  if (s === 'anap' || s.includes('anavatanpartisi')) return 'ANAP';
  if (s === 'mdp' || s.includes('milliyetcidemokrasipartisi')) return 'MDP';
  if (s === 'msp' || s.includes('milliselametpartisi')) return 'SAADET';
  if (s === 'ckmp' || s.includes('cumhuriyetcikoylumilletpartisi')) return 'MHP';
  if (s === 'mhp' || s.includes('milliyetcikareketpartisi') || s.includes('milliyetcihareketpartisi')) return 'MHP';
  if (s === 'ytp' || s.includes('yeniturkiyepartisi')) return 'YTP';
  if (s === 'mp' || s.includes('milletpartisi')) return 'MP';
  if (s === 'tip' || s.includes('turkiyeiscipartisi')) return 'TIP';
  if (s === 'cgp' || s.includes('cumhuriyetciguvenpartisi') || s === 'gp' || s.includes('guvenpartisi')) return 'CGP';
  if (s === 'tbp' || s.includes('turkiyebirlikpartisi') || s === 'bp' || s.includes('birlikpartisi')) return 'TBP';
  if (s === 'dp' || s.includes('demokratikparti')) return year >= 1973 && year <= 1977 ? 'DEMP' : 'DP';
  if (s.startsWith('bgmsz') || s.includes('bagimsiz')) return 'IND';
  if (s === 'toplam' || s === 'gecersiz' || s === 'parti' || s === 'kis') return null;
  return null;
}

function stripWiki(s) {
  return String(s || '')
    .replace(/<ref[^>]*>[\s\S]*?<\/ref>/gi, '')
    .replace(/<ref[^>]*\/>/gi, '')
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/\{\{Yüzde\|[^}]+\}\}/gi, '')
    .replace(/\[\[(?:[^|\]]+\|)?([^\]]+)\]\]/g, '$1')
    .replace(/'''?/g, '')
    .replace(/<[^>]+>/g, '')
    .trim();
}

function splitWikiRows(tableText) {
  const lines = tableText.split(/\r?\n/);
  const rows = [];
  let cur = [];
  for (const line of lines) {
    const t = line.trim();
    if (t.startsWith('|-')) {
      if (cur.length > 0) rows.push(cur);
      cur = [];
      continue;
    }
    if (t.startsWith('|}')) {
      if (cur.length > 0) rows.push(cur);
      cur = [];
      break;
    }
    if (t.startsWith('{|') || t.startsWith('{{Seçim tablosu')) continue;
    if (t.startsWith('|') || t.startsWith('!')) {
      const prefix = t[0];
      const parts = t.slice(1).split(prefix === '|' ? /\|\|/ : /!!/);
      for (const p of parts) {
        const cellParts = p.split('|');
        const val = cellParts.length > 1 && /[="]/.test(cellParts[0]) ? cellParts.slice(1).join('|') : p;
        cur.push(val.trim());
      }
    }
  }
  if (cur.length > 0) rows.push(cur);
  return rows;
}

function parseMainSummary(text) {
  let reg = 0, cast = 0, valid = 0, mps = 0;
  const statMatch = text.match(/\{\|\s*class=["']?wikitable["']?[^]*?\n\|\}/i);
  if (statMatch) {
    for (const row of splitWikiRows(statMatch[0])) {
      const label = foldTr(stripWiki(row[0]));
      const val = trNum(row[1]);
      if (!val) continue;
      if (label.includes('toplamsecmen') || label.includes('kayitlisecmen')) reg = val;
      else if (label.includes('kullanilanoy')) cast = val;
      else if (label.includes('gecerlioy')) valid = val;
      else if (label.includes('milletvekilisayisi')) mps = val;
    }
  }
  return { reg, cast, valid, mps };
}

function parseIlceWinnersSection(year, text) {
  const secMatch = text.match(/==+\s*İlçelerde en yüksek oyu alanlar\s*==+([\s\S]*?)(?:\n==|$)/i);
  if (!secMatch) return [];
  const tblMatch = secMatch[1].match(/\{\|[\s\S]*?\n\|\}/);
  if (!tblMatch) return [];
  const lines = tblMatch[0].split(/\r?\n/);
  const entries = [];
  let curCells = [];
  let pendingParty = null;
  let pendingLeft = 0;

  const flushRow = (cells) => {
    if (cells.length === 0) return;
    const ilceName = stripWiki(cells[0]);
    if (!ilceName || foldTr(ilceName) === 'ilce' || foldTr(ilceName) === 'ilceler') return;
    let partyCell = null;
    if (pendingLeft > 0) {
      partyCell = pendingParty;
      pendingLeft -= 1;
    } else if (cells.length >= 2) {
      const rawCell = cells[1];
      const rsMatch = rawCell.match(/rowspan\s*=\s*["']?(\d+)/i);
      const val = stripWiki(rawCell.includes('|') ? rawCell.split('|').pop() : rawCell);
      partyCell = val;
      if (rsMatch) {
        const span = Number(rsMatch[1]) || 1;
        if (span > 1) {
          pendingParty = val;
          pendingLeft = span - 1;
        }
      }
    }
    if (partyCell) {
      const partyId = normalizePartyId(partyCell, year);
      if (partyId) entries.push({ ilceName, partyId });
    }
  };

  for (const line of lines) {
    const t = line.trim();
    if (t.startsWith('|-')) { flushRow(curCells); curCells = []; continue; }
    if (t.startsWith('|}')) { flushRow(curCells); curCells = []; break; }
    if (t.startsWith('{|') || t.startsWith('!')) continue;
    if (t.startsWith('|')) {
      for (const p of t.slice(1).split('||')) curCells.push(p.trim());
    }
  }
  return entries;
}

function parseProvinceArticle(year, ilId, text, defaultValidRatio) {
  let reg = 0, cast = 0, headerValid = 0, headerMp = 0;

  const htmlMatch = text.match(/<table[^>]*class=["']?main["']?[^>]*>([\s\S]*?)<\/table>/i);
  if (htmlMatch) {
    for (const tr of htmlMatch[1].matchAll(/<tr>([\s\S]*?)<\/tr>/gi)) {
      const tds = [...tr[1].matchAll(/<t[dh][^>]*>([\s\S]*?)<\/t[dh]>/gi)].map((m) => stripWiki(m[1]));
      if (tds.length < 2) continue;
      const lbl = foldTr(tds[0]);
      const val = trNum(tds[1]);
      if (lbl.includes('secmen')) reg = reg || val;
      else if (lbl.includes('kullanilan')) cast = cast || val;
      else if (lbl.includes('gecerlioy')) headerValid = headerValid || val;
      else if (lbl.includes('milletvekilisayisi')) headerMp = headerMp || val;
    }
  }

  const preRegionText = text.split(/==\s*1\.\s*Bölge\s*==/i)[0];
  const metaTables = [...preRegionText.matchAll(/\{\|\s*(?:\{\|\s*)?class=["']?wikitable[^]*?\n\|\}/gi)];
  for (const mt of metaTables) {
    if (/Parti|Toplam oy|Oy oranı/i.test(mt[0])) continue;
    for (const row of splitWikiRows(mt[0])) {
      if (row.length < 2) continue;
      const lbl = foldTr(stripWiki(row[0]));
      const val = trNum(row[1]);
      if (!val) continue;
      if (lbl.includes('kayitlisecmen') || lbl.includes('toplamsecmen') || lbl === 'secmensayisi') reg = reg || val;
      else if (lbl.includes('oykullanan') || lbl.includes('kullanilanoy')) cast = cast || val;
      else if (lbl === 'gecerlioy' || lbl === 'toplamgecerlioy') headerValid = headerValid || val;
      else if (lbl === 'milletvekilligi' || lbl === 'milletvekilisayisi') headerMp = headerMp || val;
    }
  }

  const partyVotes = {};
  const officialSeats = {};
  const indCandidates = [];

  if (/\{\{Seçim tablosu/i.test(preRegionText)) {
    const stIdx = preRegionText.search(/\{\{Seçim tablosu/i);
    const endIdx = preRegionText.indexOf('\n|}', stIdx);
    const tbl = endIdx >= 0 ? preRegionText.slice(stIdx, endIdx + 3) : preRegionText.slice(stIdx);
    const rows = splitWikiRows(tbl);
    for (let i = 0; i < rows.length; i++) {
      const r = rows[i];
      const secColIdx = r.findIndex((c) => foldTr(stripWiki(c)).includes('toplamsecmen'));
      if (secColIdx >= 0 && rows[i + 1]?.[secColIdx]) {
        reg = reg || trNum(rows[i + 1][secColIdx]);
        continue;
      }
      if (r.length === 0 || r.some((c) => foldTr(stripWiki(c)) === 'toplam')) continue;
      if (r.length >= 4) {
        const codeCand = stripWiki(r[1]);
        const nameCand = stripWiki(r[2]);
        const pid = normalizePartyId(codeCand, year) || normalizePartyId(nameCand, year);
        if (!pid) continue;
        const votes = trNum(r[3]);
        const seats = r[5] !== undefined ? trNum(r[5]) : 0;
        if (pid === 'IND') {
          partyVotes.IND = (partyVotes.IND || 0) + votes;
          if (seats > 0) officialSeats.IND = (officialSeats.IND || 0) + seats;
          if (votes > 0) indCandidates.push({ name: nameCand, votes, seats });
        } else {
          partyVotes[pid] = (partyVotes[pid] || 0) + votes;
          if (seats > 0) officialSeats[pid] = (officialSeats[pid] || 0) + seats;
        }
      }
    }
  } else {
    const resultsTbl = metaTables.find((mt) => /Parti/i.test(mt[0]) && !/İlçe/i.test(mt[0]));
    if (!resultsTbl) throw new Error(`No party results table for ${year} il=${ilId}`);
    const headerRow = splitWikiRows(resultsTbl[0]).find((r) => r.some((c) => /Parti/i.test(c))) || [];
    const hasDeltaCols = headerRow.some((c) => /\+\/–|\+\/-/.test(c));
    for (const r of splitWikiRows(resultsTbl[0])) {
      if (r.length < 2) continue;
      const lbl = stripWiki(r[0]);
      if (foldTr(lbl) === 'parti' || foldTr(lbl) === 'toplam') continue;
      const pid = normalizePartyId(lbl, year);
      if (!pid) continue;
      const votes = trNum(r[1]);
      const seatCol = hasDeltaCols ? (r[4] !== undefined ? r[4] : r[3]) : r[3];
      const seats = seatCol !== undefined ? trNum(seatCol) : 0;
      if (pid === 'IND') {
        partyVotes.IND = (partyVotes.IND || 0) + votes;
        if (seats > 0) officialSeats.IND = (officialSeats.IND || 0) + seats;
        if (votes > 0) indCandidates.push({ name: lbl, votes, seats });
      } else {
        partyVotes[pid] = (partyVotes[pid] || 0) + votes;
        if (seats > 0) officialSeats[pid] = (officialSeats[pid] || 0) + seats;
      }
    }
  }

  // Known verified Wikipedia data corrections
  if (year === 1965 && ilId === '19') {
    partyVotes.YTP = partyVotes.TIP || 9899;
    partyVotes.TIP = 0;
  }
  if (year === 1973 && ilId === '25') {
    officialSeats.IND = 1; // Mehmet Fuat Firat listed in Secilenler (table omitted mark)
  }

  const valid = Object.values(partyVotes).reduce((a, b) => a + b, 0);
  if (!cast && valid > 0) {
    cast = Math.min(reg || Infinity, Math.round(valid / defaultValidRatio));
  }
  const mpCount = Object.values(officialSeats).reduce((a, b) => a + b, 0);
  assert.ok(valid > 0 && mpCount > 0, `Invalid parsed province ${year} ${ilId}`);

  return {
    id: ilId,
    name: provNames[ilId] || ilId,
    reg,
    cast,
    valid,
    headerValid,
    mpCount,
    statutoryMpCount: headerMp || mpCount,
    partyVotes,
    officialSeats,
    indCandidates,
    ilceWinners: parseIlceWinnersSection(year, text),
  };
}

function solve1983CircleSeats(votes, mp, statutoryMp = mp) {
  const tot = (votes.ANAP || 0) + (votes.CHP || 0) + (votes.MDP || 0) + (votes.IND || 0);
  const thr = 100 / Math.max(1, statutoryMp);
  let elig = ['ANAP', 'CHP', 'MDP'].filter((p) => ((votes[p] || 0) / tot) * 100 >= thr - 1e-9);
  if (elig.length === 0) elig = ['ANAP', 'CHP', 'MDP'];
  const q = [];
  for (const p of elig) for (let k = 1; k <= mp; k++) q.push({ v: (votes[p] || 0) / k, p });
  q.sort((a, b) => b.v - a.v || (votes[b.p] || 0) - (votes[a.p] || 0));
  const s = {};
  for (let i = 0; i < mp; i++) s[q[i].p] = (s[q[i].p] || 0) + 1;
  return s;
}

const SPLIT_MP_1983 = {
  '01': [7, 5],
  '06': [7, 6, 5, 4],
  '16': [7, 3],
  '34': [5, 7, 7, 5, 5, 7],
  '35': [7, 6, 3],
  '42': [7, 6],
  '45': [5, 3],
  '55': [5, 3],
  '67': [4, 4],
};

function apportionRegByCast(totalReg, casts) {
  const sumCast = casts.reduce((a, b) => a + b, 0) || 1;
  const exact = casts.map((c) => (totalReg * c) / sumCast);
  const fl = exact.map((e) => Math.floor(e));
  let left = totalReg - fl.reduce((a, b) => a + b, 0);
  const idx = exact.map((e, i) => ({ i, f: e - fl[i] })).sort((a, b) => b.f - a.f);
  for (let k = 0; k < left; k++) fl[idx[k].i] += 1;
  return fl;
}

const EXPECTED_TBMM_SEATS = {
  1961: { total: 450, CHP: 173, DP: 158, YTP: 65, MHP: 54 },
  1965: { total: 450, DP: 240, CHP: 134, MP: 31, YTP: 19, TIP: 15, MHP: 11 },
  1969: { total: 450, DP: 256, CHP: 143, CGP: 15, TBP: 8, MP: 6, YTP: 6, TIP: 2, MHP: 1, IND: 13 },
  1973: { total: 450, CHP: 185, DP: 149, SAADET: 48, DEMP: 45, CGP: 13, MHP: 3, TBP: 1, IND: 6 },
  1977: { total: 450, CHP: 213, DP: 189, SAADET: 24, MHP: 16, CGP: 3, DEMP: 1, IND: 4 },
  1983: { total: 399, ANAP: 211, CHP: 117, MDP: 71 },
};

function build1983Circles(provs) {
  // Parse all 83 cast/valid rows from tbmm1983.cevreleri
  const cevMap = {};
  for (const m of tbmm1983.cevreleri.html.matchAll(
    /p_il_kodu=(\d+)[^>]*>([^<]+)<\/A><\/TD>\s*<TD[^>]*>([\d.]+)<\/TD>\s*<TD[^>]*>([\d.]+)<\/TD>/gi
  )) {
    cevMap[m[1]] = { name: m[2].trim(), cast: trNum(m[3]), valid: trNum(m[4]) };
  }

  const circles = [];
  for (const ilId of Object.keys(provs).sort()) {
    const p = provs[ilId];
    const mps = SPLIT_MP_1983[ilId];
    if (!mps) {
      const tbCode = String(Number(ilId));
      const cev = cevMap[tbCode];
      const cast = p.cast || cev?.cast || Math.round(p.valid / 0.951);
      circles.push({
        id: ilId,
        ilId,
        name: p.name,
        mpCount: p.mpCount,
        statutoryMpCount: ilId === '12' ? 3 : p.mpCount,
        constituencyThresholdPct: ilId === '12' ? 100 / 3 : 100 / p.mpCount,
        reg: p.reg,
        cast,
        totValid: p.valid,
        votes: p.partyVotes,
        officialSeats: p.officialSeats,
      });
      continue;
    }

    const sub = [];
    for (let idx = 1; idx <= mps.length; idx++) {
      const code = `${Number(ilId)}0${idx}`;
      const cev = cevMap[code];
      const ch = tbmm1983.circles[code]?.html;
      assert.ok(cev && ch, `Missing TBMM 1983 circle ${code}`);
      const votes = { ANAP: 0, CHP: 0, MDP: 0, IND: 0 };
      for (const pm of ch.matchAll(/<A[^>]*>([^<]+)<\/A><\/TD>\s*<TD[^>]*>([\d.]+)<\/TD>/gi)) {
        const pid = pm[1].startsWith('BA') ? 'IND' : pm[1] === 'HP' ? 'CHP' : pm[1];
        votes[pid] = trNum(pm[2]);
      }
      if (votes.ANAP + votes.CHP + votes.MDP === cev.valid) votes.IND = 0;
      assert.strictEqual(
        votes.ANAP + votes.CHP + votes.MDP + votes.IND,
        cev.valid,
        `Vote sum mismatch on 1983 circle ${code}`
      );
      const mp = mps[idx - 1];
      const seats = solve1983CircleSeats(votes, mp, mp);
      sub.push({
        id: `${ilId}-${idx}`,
        ilId,
        name: `${p.name} ${idx}. Bölge`,
        mpCount: mp,
        statutoryMpCount: mp,
        constituencyThresholdPct: 100 / mp,
        cast: cev.cast,
        totValid: cev.valid,
        votes,
        officialSeats: seats,
      });
    }

    // Verify circle seats sum identically to official province seats
    for (const pid of ['ANAP', 'CHP', 'MDP']) {
      const sumS = sub.reduce((a, s) => a + (s.officialSeats[pid] || 0), 0);
      assert.strictEqual(sumS, p.officialSeats[pid] || 0, `1983 split ${ilId} ${pid} mismatch`);
    }
    const regs = apportionRegByCast(p.reg, sub.map((s) => s.cast));
    sub.forEach((s, i) => {
      s.reg = regs[i];
      circles.push(s);
    });
  }
  return circles;
}

function main() {
  const out = { generatedAt: new Date().toISOString(), years: {} };
  const fixturesDir = path.resolve('src/engine/__tests__/fixtures');

  for (const year of [1961, 1965, 1969, 1973, 1977, 1983]) {
    const yrRaw = rawWiki.years[String(year)];
    const main = parseMainSummary(yrRaw.main.text);
    const defaultValidRatio = main.cast > 0 && main.valid > 0 ? main.valid / main.cast : 0.955;

    const provs = {};
    for (const ilId of Object.keys(yrRaw.provinces).sort()) {
      provs[ilId] = parseProvinceArticle(year, ilId, yrRaw.provinces[ilId].text, defaultValidRatio);
    }

    if (year === 1983) {
      // Derive Bolu (14) registered voters from official national total - other 66 provinces, and cast from TBMM
      const sumOtherReg = Object.values(provs)
        .filter((p) => p.id !== '14')
        .reduce((s, p) => s + p.reg, 0);
      provs['14'].reg = main.reg - sumOtherReg;
      const boluM = tbmm1983.cevreleri.html.match(
        /p_il_kodu=14[^>]*>BOLU<\/A><\/TD>\s*<TD[^>]*>([\d.]+)<\/TD>/i
      );
      if (boluM) provs['14'].cast = trNum(boluM[1]);
    }

    // Assert exact national seats vs TBMM truth
    const natSeats = {};
    const natVotes = {};
    let totalSeats = 0;
    for (const p of Object.values(provs)) {
      totalSeats += p.mpCount;
      for (const [k, s] of Object.entries(p.officialSeats)) {
        if (s > 0) natSeats[k] = (natSeats[k] || 0) + s;
      }
      for (const [k, v] of Object.entries(p.partyVotes)) {
        natVotes[k] = (natVotes[k] || 0) + v;
      }
    }
    const exp = EXPECTED_TBMM_SEATS[year];
    assert.strictEqual(totalSeats, exp.total, `${year} total seats mismatch`);
    for (const [k, s] of Object.entries(exp)) {
      if (k === 'total') continue;
      assert.strictEqual(natSeats[k] || 0, s, `${year} ${k} seat mismatch`);
    }

    const circles83 = year === 1983 ? build1983Circles(provs) : undefined;
    if (circles83) {
      assert.strictEqual(circles83.length, 83);
      assert.strictEqual(circles83.reduce((s, c) => s + c.mpCount, 0), 399);
    }

    // Write provincial official fixture (format cleanly matching test verification)
    const provFixture = {};
    for (const ilId of Object.keys(provs).sort()) {
      const p = provs[ilId];
      provFixture[ilId] = {
        id: p.id,
        name: p.name,
        mpCount: p.mpCount,
        reg: p.reg,
        cast: p.cast,
        totValid: p.valid,
        votes: p.partyVotes,
        officialSeats: p.officialSeats,
      };
    }
    fs.writeFileSync(
      path.join(fixturesDir, `official${year}_prov.json`),
      JSON.stringify(provFixture, null, 2),
      'utf8'
    );
    if (circles83) {
      fs.writeFileSync(
        path.join(fixturesDir, 'official_regions_1983.json'),
        JSON.stringify(circles83, null, 2),
        'utf8'
      );
    }

    out.years[year] = {
      main,
      natSeats,
      natVotes,
      provs,
      ...(circles83 ? { circles: circles83 } : {}),
    };
    console.log(`[OK ${year}] 67 provs${circles83 ? ' / 83 circles' : ''} | totalMP=${totalSeats} | seats=${JSON.stringify(natSeats)}`);
  }

  const outPath = path.resolve('scripts/data/tr-1961-1983-official.json');
  fs.writeFileSync(outPath, JSON.stringify(out, null, 2), 'utf8');
  console.log(`Wrote ${outPath} + all 7 official fixtures.`);
}

main();
