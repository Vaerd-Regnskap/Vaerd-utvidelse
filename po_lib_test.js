// Værd Reskontro – PowerOffice-funksjoner. Injiseres i en go.poweroffice.net-fane (MAIN world)
// og bruker innloggingen til den som har fanen åpen.
(() => {
  if (window.__vaerd && window.__vaerd.v === 36) return;
  // ⛔ Sperrede klienter skal aldri hentes eller røres, uansett skrivemåte. Koden ligger åpent, så her står bare fingeravtrykk – aldri navn eller org.nr.
  const SPERRET = (() => {
    const ORD = [[10, -427342445, "axyd1q1lwf6ujlpvk1a5narns"]], TALL = ["borpnh2jtxlrp3sifhmknwgc"];
    const fp1 = (s, q) => { let a = 0xdeadbeef ^ q, b = 0x41c6ce57 ^ q; for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); a = Math.imul(a ^ c, 2654435761); b = Math.imul(b ^ c, 1597334677); } a = Math.imul(a ^ a >>> 16, 2246822507) ^ Math.imul(b ^ b >>> 13, 3266489909); b = Math.imul(b ^ b >>> 16, 2246822507) ^ Math.imul(a ^ a >>> 13, 3266489909); return (b >>> 0).toString(36) + (a >>> 0).toString(36); };
    const fp = s => fp1(s, 7) + fp1(s, 99), B = 16777619;
    // Finner ordet hvor som helst i teksten (også inni andre ord), med rullende sum slik at lange tekster går raskt.
    const har = (t, [n, sum, avtrykk]) => { if (t.length < n) return false; let h = 0, p = 1; for (let i = 0; i < n; i++) { h = Math.imul(h, B) + t.charCodeAt(i) | 0; if (i) p = Math.imul(p, B); } for (let i = 0; ; i++) { if (h === sum && fp(t.substr(i, n)) === avtrykk) return true; if (i + n >= t.length) return false; h = Math.imul(h - Math.imul(t.charCodeAt(i), p) | 0, B) + t.charCodeAt(i + n) | 0; } };
    return s => {
      const t = String(s == null ? '' : s), l = t.toLowerCase(); if (ORD.some(o => har(l, o))) return true;
      for (const m of t.matchAll(/(?<!\d)(?=(\d{3}\s?\d{3}\s?\d{3})(?!\d))/g)) if (TALL.includes(fp(m[1].replace(/\s/g, '')))) return true;
      const d = t.replace(/\D/g, ''); return d.length === 9 && TALL.includes(fp(d));
    };
  })();
  const sperret = (...v) => v.some(SPERRET);
  const SPERRET_MSG = 'Klienten er ikke godkjent for bruk av Claude og hentes ikke.';
  const x = (m, url, body, h) => new Promise(res => { const r = new XMLHttpRequest(); r.open(m, url); r.timeout = 120000; for (const k in h) r.setRequestHeader(k, h[k]); r.onload = () => res({ s: r.status, t: r.responseText }); r.onerror = () => res({ s: -1, t: '' }); r.ontimeout = () => res({ s: -2, t: '' }); r.send(body); });
  const tok = async cid => { const r = await fetch('/privileges/token?clientId=' + encodeURIComponent(cid)); if (!r.ok) throw new Error('Fikk ikke tilgang til klienten (' + r.status + ')'); return (await r.json()).fullToken; };
  const hdr = (cid, t) => ({ "__RequestVerificationToken": null, "x-csrf": "1", "GoClientId": cid, "GoClientToken": t, "Content-Type": "application/json", "X-Requested-With": "XMLHttpRequest" });
  const body = (id, viewMode, from, to, skip, contactNo, primary) => JSON.stringify({ id, filter: { contactNoFilter: contactNo == null ? null : contactNo, viewMode, projectId: null, productId: null, departmentIds: [], ledgerStatementViewMode: null, fromDate: from, toDate: to, openItemsToDate: to, freeSearch: "", age: null, contactGroupIds: null, subledgerNumberSeriesIds: null, hideWhenNoOpenItems: null, activityIds: [], enterpriseIds: [], fixedAssetIds: [], dim1Ids: [], dim2Ids: [], dim3Ids: [], locationIds: [], hideReversals: false, includeSubProject: null, onlyAiCoded: null }, sorters: [], skip: skip || 0, top: 5000, canReadFromSecondary: !primary });
  const norm = n => (n || '').toLowerCase().replace(/&/g, ' og ').replace(/a\/s/g, ' as ').replace(/[^a-z0-9æøåäöü ]/g, ' ').replace(/\b(as|asa|ab|enk|da|ans|sa|ltd|oy|avd|nuf)\b/g, ' ').replace(/\s+/g, ' ').trim();
  const dupes = (contacts, openBy) => { const out = []; for (const L of ['K', 'L']) { const cs = contacts.filter(c => c[0] === L); const par = {}; const f = q => par[q] === q ? q : (par[q] = f(par[q])); cs.forEach(c => par[c[1]] = c[1]); const by = {}; for (const c of cs) { for (const k of [c[3] && c[3].length >= 9 ? 'o' + c[3] : null, norm(c[2]) ? 'n' + norm(c[2]) : null]) { if (!k) continue; if (by[k]) par[f(c[1])] = f(by[k]); else by[k] = c[1]; } } const g = {}; for (const c of cs) { (g[f(c[1])] = g[f(c[1])] || []).push(c); } for (const k in g) if (g[k].length > 1) out.push([L, g[k].map(c => [c[1], c[2], c[3], Math.round((openBy[L + c[1]] || 0) * 100) / 100])]); } return out; };
  const today = () => new Date().toISOString().slice(0, 10);
  const cents = a => Math.round(Number(a) * 100);
  const LED = { K: ['customerledger', 'customerLedger'], L: ['supplierledger', 'supplierLedger'] };

  async function openRows(cid, L, contactNo, primary) {
    const [ep, id] = LED[L]; const out = [];
    for (let skip = 0, i = 0; i < 20; i++, skip += 5000) {
      const r = await x('POST', '/api/reports/detail/' + ep + '/livequery', body(id, 0, null, today(), skip, contactNo, primary), hdr(cid, await tok(cid)));
      if (r.s !== 200) throw new Error('Reskontro ' + L + ': HTTP ' + r.s);
      const d = JSON.parse(r.t).data || []; out.push(...d.filter(q => q.rowStyle === 0 && q.due));
      if (d.length < 5000) break;
    }
    return out;
  }

  async function clients() {
    const r = await fetch('/api/viewport/appbar/client/clientmenu'); if (!r.ok) throw new Error('Ikke innlogget i PowerOffice Go');
    return ((await r.json()).data || []).map(c => ({ clientId: c.clientId, name: c.name, closed: c.subscriptionStatus === 5 }));
  }

  async function extract(cid) {
    const rows = [], openBy = {};
    for (const L of ['K', 'L']) {
      for (const q of await openRows(cid, L, null)) {
        const v = q.voucherType, a = q.due; let t;
        if (L === 'K') t = v === 4 ? 'F' : v === 5 ? 'K' : (v === 71 || v === 72) ? 'P' : (v === 19 || v === 9 || v === 131) ? 'B' : (a < 0 ? 'B' : 'M');
        else t = v === 1 ? 'F' : v === 2 ? 'K' : (v === 19 || v === 8) ? 'B' : (a < 0 ? 'F' : 'M');
        const due = ((L === 'K' && a > 0) || (L === 'L' && a < 0)) ? (q.dueDate || '').slice(0, 10) : '';
        rows.push([L, q.subledgerAccountNo, q.subledgerAccountName, (q.date || '').slice(0, 10), due, q.documentNo || '', q.voucherNo, t, Math.round(a * 100) / 100, ((q.description ? q.description + ' – ' : '') + (q.voucherDescription || '')).slice(0, 90), q.cid || '', q.id || '']);
        openBy[L + q.subledgerAccountNo] = (openBy[L + q.subledgerAccountNo] || 0) + a;
      }
    }
    const t = await tok(cid); const contacts = [], cinfo = {}; const used = new Set(rows.map(r => r[0] + '|' + r[1]));
    for (const [L, ce, code] of [['K', 'customers', 'customerCode'], ['L', 'suppliers', 'supplierCode']]) {
      const c = (await (await fetch('/api/clients/contacts/lists/' + ce, { headers: hdr(cid, t) })).json()).data || [];
      for (const k of c) { const no = k[code]; contacts.push([L, no, k.name, (k.organizationNo || '').replace(/\s/g, '')]); if (used.has(L + '|' + no)) cinfo[L + '|' + no] = [k.email || k.contactPersonEmail || k.invoiceEmail || '', k.phoneNumber || '', k.contactPersonName || '']; }
    }
    const from = new Date(Date.now() - 730 * 864e5).toISOString().slice(0, 10);
    for (const no of [...new Set(rows.filter(r => r[0] === 'L' && r[8] > 0 && (r[7] === 'B' || r[7] === 'M')).map(r => r[1]))].slice(0, 60)) {
      try {
        const r = await x('POST', '/api/reports/detail/supplierledger/livequery', body('supplierLedger', 1, from, today(), 0, no), hdr(cid, await tok(cid)));
        const d = (JSON.parse(r.t).data || []).filter(q => q.rowStyle === 0 && q.voucherType === 1).sort((a, b) => (b.date || '').localeCompare(a.date || '')).slice(0, 3);
        const k = 'L|' + no; cinfo[k] = cinfo[k] || ['', '', '']; cinfo[k][3] = d.map(q => [(q.date || '').slice(0, 10), q.documentNo || '', Math.abs(q.amount), q.cid || '', (q.reference && q.reference !== 'NA' ? q.reference : '')]);
      } catch (e) { }
    }
    return { rows, cinfo, dupes: dupes(contacts, openBy), check: { n: rows.length, sumOre: rows.reduce((s, r) => s + Math.round(r[8] * 100), 0) } };
  }

  // want: [{pid, vno, a, cid}] – postene Sander/regnskapsfører har godkjent. dryRun: bare kontroller.
  async function match(cid, L, want, dryRun) {
    if (!LED[L]) throw new Error('Ukjent reskontro');
    if (!Array.isArray(want) || want.length < 2) throw new Error('Minst to poster må velges');
    const nos = [...new Set(want.map(w => String(w.cid)))];
    if (nos.length !== 1) throw new Error('Postene står på ulike nummer (' + nos.join(', ') + '). Det krever ompostering først.');
    const open = await openRows(cid, L, nos[0], true);
    const used = new Set(), found = [];
    for (const w of want) {
      let r = w.pid ? open.find(q => String(q.id) === String(w.pid) && !used.has(q)) : null;
      if (!r) r = open.find(q => !used.has(q) && String(q.voucherNo) === String(w.vno) && cents(q.due) === cents(w.a));
      if (!r) throw new Error('Bilag ' + w.vno + ' (' + w.a + ' kr) er ikke lenger åpent på nr ' + w.cid + '. Oppdater dataene.');
      if (cents(r.due) !== cents(w.a)) throw new Error('Bilag ' + w.vno + ' har nå åpent beløp ' + r.due + ' (godkjent ' + w.a + ').');
      used.add(r); found.push(r);
    }
    const sum = found.reduce((s, r) => s + cents(r.due), 0);
    if (sum !== 0) throw new Error('Postene går ikke i null (' + (sum / 100).toFixed(2) + ').');
    const contactIds = [...new Set(found.map(r => String(r.contactId)))];
    if (contactIds.length !== 1) throw new Error('Postene tilhører ulike kontakter.');
    if (dryRun) return { ok: true, dryRun: true, n: found.length };
    const r = await x('POST', '/api/reports/detail/' + LED[L][0] + '/matchitems', JSON.stringify({ currentDate: new Date().toISOString(), entryIds: found.map(q => q.id), contactId: contactIds[0] }), hdr(cid, await tok(cid)));
    let j = null; try { j = JSON.parse(r.t); } catch (e) { }
    if (r.s !== 200 || (j && j.success === false)) throw new Error('PowerOffice avviste matchingen (HTTP ' + r.s + (j && j.message ? ': ' + j.message : '') + ')');
    let still = [];
    for (let i = 0; i < 5; i++) {
      await new Promise(r => setTimeout(r, i ? 2000 : 800));
      still = (await openRows(cid, L, nos[0], true)).filter(q => found.some(f => String(f.id) === String(q.id)));
      if (!still.length) break;
    }
    if (still.length) throw new Error('PowerOffice svarte OK, men ' + still.length + ' poster står fortsatt åpne etter 10 sekunder. Sjekk i PowerOffice.');
    return { ok: true, n: found.length };
  }

  // 1.8.9 (test): motregn et tilgodehavende hos leverandøren mot en åpen faktura – fakturaen blir stående med restbeløpet.
  // Bruker samme «Avstem»-kall som reskontroen; PowerOffice avgjør om delvis avstemming er lov. Kontrollerer etterpå hva som står åpent.
  async function motregn(cid, w) {
    let no = String(w && w.leverandorNr || '');
    if (!no) { const alle = await openRows(cid, 'L', null, true); const f0 = alle.find(q => String(q.voucherNo) === String(w.fakturaBilag) && q.due < 0); if (!f0) throw new Error('Fant ikke fakturaen (bilag ' + w.fakturaBilag + ') åpen i leverandørreskontroen – den kan allerede være betalt.'); no = String(f0.subledgerAccountNo); }
    const open = await openRows(cid, 'L', no, true);
    const fak = open.find(q => String(q.voucherNo) === String(w.fakturaBilag) && q.due < 0) || open.find(q => q.due < 0 && cents(Math.abs(q.due)) === cents(Math.abs(Number(w.fakturaBelop || 0))));
    if (!fak) throw new Error('Fant ikke fakturaen åpen i leverandørreskontroen.');
    const kred = open.filter(q => q.due > 0 && String(q.contactId) === String(fak.contactId));
    if (!kred.length) throw new Error('Leverandøren har ikke noe til gode – ingenting å motregne.');
    const sumK = kred.reduce((s, q) => s + cents(q.due), 0);
    if (sumK > cents(Math.abs(fak.due))) throw new Error('Tilgodehavendet (' + (sumK / 100).toFixed(2) + ') er større enn fakturaen. Motregn manuelt.');
    if (w.dryRun) return { ok: true, dryRun: true, faktura: fak.due, tilgode: sumK / 100, rest: (cents(Math.abs(fak.due)) - sumK) / 100 };
    const r = await x('POST', '/api/reports/detail/supplierledger/matchitems', JSON.stringify({ currentDate: new Date().toISOString(), entryIds: [fak.id, ...kred.map(q => q.id)], contactId: fak.contactId }), hdr(cid, await tok(cid)));
    let j = null; try { j = JSON.parse(r.t); } catch (e) { }
    if (r.s !== 200 || (j && j.success === false)) throw new Error('PowerOffice godtok ikke motregningen (HTTP ' + r.s + (j && j.message ? ': ' + j.message : '') + '). Motregn manuelt i reskontroen.');
    await sov(1500);
    const etter = await openRows(cid, 'L', no, true);
    const f2 = etter.find(q => String(q.id) === String(fak.id)) || etter.find(q => String(q.voucherNo) === String(fak.voucherNo) && q.due < 0);
    return { ok: true, tilgode: sumK / 100, faktura: Math.abs(fak.due), rest: f2 ? Math.abs(f2.due) : 0, kredIgjen: etter.filter(q => kred.some(k => String(k.id) === String(q.id))).length };
  }

  // 1.9.0: etter føring – match bilaget i reskontroen mot åpne poster hos samme kontakt som går i null (f.eks. kreditnota mot refusjon)
  async function matchEtterForing(cid, w) {
    const L = w && w.L === 'K' ? 'K' : 'L'; const vno = String(w && w.voucherNo || ''); if (!vno) throw new Error('Mangler bilagsnummer.');
    let alle = []; for (let i = 0; i < 4; i++) { alle = await openRows(cid, L, null, true); if (alle.some(q => String(q.voucherNo) === vno)) break; await sov(2000); }
    const ny = alle.find(q => String(q.voucherNo) === vno);
    if (!ny) return { ok: true, matchet: false, grunn: 'ikke åpen' };
    const andre = alle.filter(q => q !== ny && String(q.contactId) === String(ny.contactId)).slice(0, 14);
    const mål = -cents(ny.due); let best = null;
    for (let m = 1; m < (1 << andre.length) && !best; m++) { let s = 0; const valgt = []; for (let i = 0; i < andre.length; i++) if (m & (1 << i)) { s += cents(andre[i].due); valgt.push(andre[i]); } if (s === mål) best = valgt; }
    const sumAndre = andre.reduce((s, q) => s + cents(q.due), 0);
    if (!best) return { ok: true, matchet: false, apne: andre.length, rest: (cents(ny.due) + sumAndre) / 100, poster: andre.map(q => ({ vno: q.voucherNo, a: q.due, doc: q.documentNo || '' })) };
    const ids = [ny.id, ...best.map(q => q.id)];
    const r = await x('POST', '/api/reports/detail/' + LED[L][0] + '/matchitems', JSON.stringify({ currentDate: new Date().toISOString(), entryIds: ids, contactId: ny.contactId }), hdr(cid, await tok(cid)));
    let j = null; try { j = JSON.parse(r.t); } catch (e) { }
    if (r.s !== 200 || (j && j.success === false)) throw new Error('PowerOffice avviste matchingen (HTTP ' + r.s + ')');
    return { ok: true, matchet: true, mot: best.map(q => ({ vno: q.voucherNo, a: q.due, doc: q.documentNo || '' })) };
  }

  async function setEmail(cid, L, no, email) {
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) throw new Error('Ugyldig e-postadresse');
    const t = await tok(cid); const [ce, code] = L === 'K' ? ['customers', 'customerCode'] : ['suppliers', 'supplierCode'];
    const c = ((await (await fetch('/api/clients/contacts/lists/' + ce, { headers: hdr(cid, t) })).json()).data || []).find(k => String(k[code]) === String(no));
    if (!c) throw new Error('Fant ikke kontakt ' + no);
    const r = await x('PUT', '/api/clients/contacts/contact/contact', JSON.stringify({ email, id: c.id }), hdr(cid, await tok(cid)));
    if (r.s !== 200) throw new Error('Kunne ikke lagre e-post (HTTP ' + r.s + ')');
    return { ok: true };
  }

  // Klientliste uten sperrede klienter. Kalles før noe som helst hentes for en klient.
  async function allowedClients() { return (await clients()).filter(c => !sperret(c.name, c.clientId)); }
  async function guard(cid) {
    if (sperret(cid)) throw new Error(SPERRET_MSG);
    const all = await clients();
    const c = all.find(k => String(k.clientId) === String(cid));
    if (!c) throw new Error('Fant ikke klienten i PowerOffice Go.');
    if (sperret(c.name)) throw new Error(SPERRET_MSG);
    return c;
  }
  const guarded = f => async (cid, ...a) => { await guard(cid); return f(cid, ...a); };
  const qs = o => Object.entries(o).map(([k, v]) => encodeURIComponent(k) + '=' + encodeURIComponent(v == null ? '' : v)).join('&');
  const getJ = async (cid, url) => { const r = await x('GET', url, null, hdr(cid, await tok(cid))); if (r.s === 401 || r.s === 403) throw new Error('Ikke innlogget i PowerOffice Go (HTTP ' + r.s + ')'); if (r.s !== 200) throw new Error('PowerOffice svarte HTTP ' + r.s + ' på ' + url.split('?')[0]); const j = JSON.parse(r.t || 'null'); return j && j.data !== undefined ? j.data : j; };
  const iso = d => (d || '').slice(0, 10);

  // Bankposter som ikke er avstemt: Rapporter → Bankavstemming, alle bankkontoer med poster å avstemme.
  async function bank(cid, toDate) {
    const to = (toDate || today()) + 'T00:00:00';
    const accs = await getJ(cid, '/api/reports/reconciliation/bank/bankreconciliationoverview/bankaccounts?' + qs({ toDate: to, '$skip': 0, '$top': 200, '$inlinecount': 'allpages' }));
    const accounts = [], rows = [];
    for (const a of accs || []) {
      accounts.push({ id: a.id, bankAccountNo: a.bankAccountNo, name: a.accountName, glCode: a.generalLedgerAccountCode, glName: a.generalLedgerAccountDescription || '', numToReconcile: a.numToReconcile || 0, bankBalance: a.bankBalance, balanceInGo: a.balanceInGo, currency: a.currencyCode || 'NOK', reconcilable: !!a.isReconcilable });
      if (!a.isReconcilable || !a.numToReconcile) continue;
      const items = await getJ(cid, '/api/reports/reconciliation/bank/bankreconciliation/getbankitemstoreconcile?' + qs({ fromDate: '', toDate: to, bankAccountId: a.id, sortBy: 1, includeAllTransactionDetails: false, bankTransactionTypes: '' }));
      for (const t of items || []) {
        if (t.isReconciled) continue;
        rows.push({ id: String(t.id), accountId: a.id, bankAccountNo: a.bankAccountNo, accountName: a.accountName, glCode: a.generalLedgerAccountCode, date: iso(t.date), amount: Math.round(Number(t.amount) * 100) / 100, currency: t.currencyCode || a.currencyCode || 'NOK', text: t.additionalDescription || '', type: t.linkText || (t.link && t.link.displayText) || '', url: 'https://go.poweroffice.net/#reports/reconciliation/bank/reconcile?%24clientid=' + encodeURIComponent(cid) + '&bankaccountid=' + a.id + '&todate=' + encodeURIComponent(to) });
      }
    }
    return { accounts, rows, check: { n: rows.length, sumOre: rows.reduce((s, r) => s + Math.round(r.amount * 100), 0) } };
  }

  // Fakturaer i innboksen: Regnskap → Bilagsføring (bilagskøen med EHF og skannede bilag som ikke er bokført).
  async function inbox(cid) {
    const q = await getJ(cid, '/api/accounts/journal/entry/entry/voucherqueue?' + qs({ createdFromDate: '', createdToDate: '', voucherFromDate: '', voucherToDate: '', voucherDueDateFrom: '', voucherDueDateTo: '', voucherType: '', accountId: '', projectId: '', departmentId: '', description: '', invoiceNo: '' }));
    const queue = q || []; if (!queue.length) return { rows: [], check: { n: 0, sumOre: 0 } };
    const [sup, acc, vat] = await Promise.all(['suppliers', 'accounts', 'vatgroups'].map(e => getJ(cid, '/api/cache/cachedentities/' + e + '?language=nb-NO').catch(() => [])));
    const S = new Map((sup || []).map(s => [s.id, s])), A = new Map((acc || []).map(a => [a.id, a])), V = new Map((vat || []).map(v => [v.id, v]));
    const rows = [];
    for (let i = 0; i < queue.length; i += 20) {
      const part = queue.slice(i, i + 20);
      const vs = await getJ(cid, '/api/accounts/journal/entry/entry/vouchers?' + part.map(v => 'ids=' + encodeURIComponent(v.id)).join('&'));
      for (const v of vs || []) {
        const qv = part.find(p => p.id === v.id) || {}; const s = S.get(v.supplierId) || {};
        const lines = (v.lines || []).map(l => { const a = A.get(l.debitAccountId) || {}; const vc = V.get(l.debitVatCodeId) || {}; return { konto: a.code || '', kontoNavn: a.name || '', mva: vc.code != null ? String(vc.code) : '', mvaNavn: vc.name || '', belop: Math.round(Number(l.amount) * 100) / 100, tekst: l.description || '' }; });
        rows.push({ id: String(v.id), voucherType: v.voucherType, supplier: s.name || '', supplierCode: s.code || '', orgnr: (s.organizationNo || '').replace(/\D/g, ''), documentNo: v.documentNo || '', description: v.description || '', voucherDate: iso(v.voucherDate), dueDate: iso(v.dueDate || qv.dueDate), amount: Math.round(Number(v.amount) * 100) / 100, vatAmount: v.vatAmount, currency: v.currencyCode || 'NOK', kid: v.cid || '', ehf: !!(v.isIncomingEHF || qv.isIncomingEHF), changed: qv.lastChangedDate || v.lastChangedDate || '', lines, url: 'https://go.poweroffice.net/#accounts/journal/draft?%24clientid=' + encodeURIComponent(cid) });
      }
    }
    return { rows, check: { n: rows.length, queue: queue.length, sumOre: rows.reduce((s, r) => s + Math.round(r.amount * 100), 0) } };
  }

  // ---------- Føring (1.5.0) ----------
  // Felles kontroller: konto og mva slås opp i klientens egne registre, og posten må fortsatt være åpen.
  // 1.7.3: PowerOffice sin egen begrunnelse hentes fra svaret (validation.summary, feltfeil og linjefeil), slik skjermbildet viser den.
  function poFeil(j) {
    const v = (j && j.validation) || {}; const deler = [];
    const legg = t => { t = String(t == null ? '' : t).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim(); if (t && !deler.includes(t)) deler.push(t); };
    legg(v.summary);
    const felt = o => { if (!o || typeof o !== 'object') return; for (const k in o) { if (k === '__message') legg(o[k]); else if (k !== '__boundToCmp') felt(o[k]); } };
    felt(v.fields);
    for (const b of (Array.isArray(v.batchItemErrors) ? v.batchItemErrors : [])) legg(b && (b.error || b.message));
    legg(j && (j.message || j.errorMessage));
    const exc = v.exception ? String(v.exception) : '';
    return { tekst: deler.join(' · '), exception: exc ? exc.charAt(0).toLowerCase() + exc.slice(1) : '', ref: v.errorLogReference || '' };
  }
  const EXC_NAVN = { vatCodeMismatch: 'mva-koden avviker fra fakturaen (EHF)', periodIsClosed: 'perioden er lukket', changesProhibitedPeriodIsClosed: 'perioden er lukket' };
  // args sendes som query-parametre, slik PowerOffice selv gjør (f.eks. doProceedSilVousPlait=true etter bekreftet mva-avvik).
  const postJ = async (cid, url, obj, args) => {
    const full = url + (args && Object.keys(args).length ? (url.includes('?') ? '&' : '?') + qs(args) : '');
    const r = await x('POST', full, JSON.stringify(obj), hdr(cid, await tok(cid))); let j = null; try { j = JSON.parse(r.t || 'null'); } catch (e) { }
    if (r.s === 401 || r.s === 403) throw new Error('Ikke innlogget i PowerOffice Go (HTTP ' + r.s + ')');
    if (r.s !== 200 || (j && j.success === false)) {
      const f = poFeil(j); const navn = EXC_NAVN[f.exception] || '';
      const grunn = f.tekst || navn || (f.exception ? f.exception : 'ingen begrunnelse oppgitt (HTTP ' + r.s + ')');
      const e = new Error('PowerOffice avviste føringen: ' + grunn + (navn && f.tekst && !f.tekst.toLowerCase().includes(navn.split(' ')[0]) ? ' (' + navn + ')' : '') + (f.ref ? ' [ref ' + f.ref + ']' : '') + '. Ingenting er ført.');
      e.poException = f.exception; e.poTekst = f.tekst; throw e;
    }
    return j && j.data !== undefined ? j.data : j;
  };
  // Prøver først uten bekreftelse. Avviker mva-koden fra EHF-en (VatCodeMismatch) og posten er godkjent med akkurat denne koden
  // (bekreftMva), bekreftes avviket slik «Fortsett» i PowerOffice sin dialog gjør, og kallet sendes én gang til.
  async function postBekreft(cid, url, obj, bekreftMva, iBody) {
    try { return { data: await postJ(cid, url, obj), bekreftet: false }; }
    catch (e) {
      if (e.poException !== 'vatCodeMismatch') throw e;
      if (!bekreftMva) throw new Error('PowerOffice avviste føringen: ' + (e.poTekst || 'mva-koden avviker fra fakturaen (EHF)') + '. Er koden valgt med vilje, velg den på nytt i Bilagsflyt – da bekreftes avviket ved neste føring. Ingenting er ført.');
      const data = iBody ? await postJ(cid, url, Object.assign({}, obj, { doProceedSilVousPlait: true })) : await postJ(cid, url, obj, { doProceedSilVousPlait: true });
      return { data, bekreftet: true, avvik: e.poTekst || '' };
    }
  }
  async function registre(cid) {
    const [acc, vat, ba] = await Promise.all(['accounts', 'vatgroups', 'bankaccounts'].map(e => getJ(cid, '/api/cache/cachedentities/' + e + '?language=nb-NO')));
    return { A: acc || [], V: vat || [], BA: ba || [] };
  }
  function kontoOgMva(R, konto, mva) {
    if (!/^\d{4,6}$/.test(String(konto || ''))) throw new Error('Ugyldig konto «' + konto + '».');
    if (mva == null || String(mva) === '') throw new Error('Mangler mva-kode.');
    const a = R.A.find(k => String(k.code) === String(konto) && k.isActive !== false);
    if (!a) throw new Error('Konto ' + konto + ' finnes ikke (eller er inaktiv) i PowerOffice for denne klienten.');
    if (a.isPostable === false) throw new Error('Konto ' + konto + ' kan ikke posteres på direkte.');
    const v = R.V.find(g => String(g.code) === String(mva) && g.isActive !== false);
    if (!v) throw new Error('Mva-kode ' + mva + ' finnes ikke i PowerOffice for denne klienten.');
    if (Array.isArray(a.allowedVatCodeIds) && a.allowedVatCodeIds.length && !a.allowedVatCodeIds.includes(v.id)) throw new Error('Mva-kode ' + mva + ' er ikke tillatt på konto ' + konto + ' (' + a.name + ').');
    return { acc: a, vat: v };
  }
  async function glRader(cid, dato) {
    const r = await x('POST', '/api/reports/detail/generalledger/livequery', body('generalLedger', 1, dato, dato, 0, null, true), hdr(cid, await tok(cid)));
    if (r.s !== 200) throw new Error('Kunne ikke lese hovedboken (HTTP ' + r.s + ')');
    return ((JSON.parse(r.t).data) || []).filter(q => q.rowStyle === 0);
  }
  const sov = ms => new Promise(r => setTimeout(r, ms));

  // ---------- Kvittering fra bilagsmottaket som vedlegg (1.7.3) ----------
  // Slik PowerOffice gjør det i «Legg til postering» i bankavstemmingen: vedlegg er dokumenter i Dokumenter-arkivet
  // (attachmentDocuments: [{ documentId, order }]). Kvitteringen flyttes derfor ut av bilagsmottaket med «Flytt til dokumenter»
  // (samme kall som knappen i Bilagsføring), og dokumentet legges ved føringen. Feiler føringen, flyttes kvitteringen tilbake.
  const DOK_MAPPE = '/api/documents/selector/documentselector/fileDocuments';
  async function dokMappe(cid) {
    const tre = await getJ(cid, '/api/documents/documentfolders/folders');
    const alle = []; const w = n => { if (!n) return; alle.push(n); (n.children || []).forEach(w); }; w(tre);
    const m = alle.find(f => f.isSharedDocuments && f.canEditDocuments) || alle.find(f => f.canEditDocuments && !f.isTemplates && f.folderType !== 3);
    if (!m) throw new Error('Fant ingen dokumentmappe i PowerOffice å legge kvitteringen i.');
    return m;
  }
  const dokListe = async (cid, folderId) => (await getJ(cid, DOK_MAPPE + '?' + qs({ folderId, '$skip': 0, '$top': 1000 }))) || [];
  const dokId = d => String(d.documentId != null ? d.documentId : d.id);
  async function kvitteringTilDokument(cid, kv) {
    const queue = (await getJ(cid, '/api/accounts/journal/entry/entry/voucherqueue?' + qs({ createdFromDate: '', createdToDate: '', voucherFromDate: '', voucherToDate: '', voucherDueDateFrom: '', voucherDueDateTo: '', voucherType: '', accountId: '', projectId: '', departmentId: '', description: '', invoiceNo: '' }))) || [];
    if (!queue.some(q => String(q.id) === String(kv.voucherId))) throw new Error('Kvitteringen ligger ikke lenger i bilagsmottaket i PowerOffice (den kan allerede være ført eller flyttet). Ingenting er ført.');
    const v = ((await getJ(cid, '/api/accounts/journal/entry/entry/vouchers?ids=' + encodeURIComponent(kv.voucherId))) || [])[0];
    if (!v) throw new Error('Fant ikke kvitteringen i PowerOffice. Ingenting er ført.');
    if (v.voucherNo && v.voucherNo > 0) throw new Error('Kvitteringen har allerede bilagsnummer ' + v.voucherNo + ' i PowerOffice. Ingenting er ført.');
    if (!(v.pages || []).length) throw new Error('Kvitteringen har ingen sider i PowerOffice. Ingenting er ført.');
    const mappe = await dokMappe(cid);
    const for_ = new Set((await dokListe(cid, mappe.id)).map(dokId));
    const navn = ('Kvittering ' + (kv.navn || v.documentNo || '') + ' ' + String(kv.dato || v.voucherDate || '').slice(0, 10)).replace(/[\\/:*?"<>|]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 120);
    await postJ(cid, '/api/accounts/journal/entry/entry/movevouchertodocuments', { name: navn, voucherId: String(kv.voucherId), folderId: mappe.id });
    for (let i = 0; i < 8; i++) {
      await sov(i ? 1200 : 500);
      const ny = (await dokListe(cid, mappe.id)).filter(d => !for_.has(dokId(d)));
      const d = ny.find(z => String(z.name || z.fileName || '').startsWith(navn)) || (ny.length === 1 ? ny[0] : null);
      // documentId brukes som vedlegg (attachmentDocuments); id er filen i mappen (brukes for å flytte den tilbake).
      if (d) return { documentId: dokId(d), filId: String(d.id), navn, mappe: mappe.name, mappeId: mappe.id, koFor: new Set(queue.map(q => String(q.id))) };
    }
    throw new Error('Kvitteringen ble flyttet til Dokumenter → ' + mappe.name + ' («' + navn + '»), men dokumentet ble ikke funnet igjen. Bankposten er IKKE ført. Legg kvitteringen ved manuelt i bankavstemmingen.');
  }
  // Flytter kvitteringen tilbake til bilagsmottaket. PowerOffice gir den en ny id der – den returneres så Bilagsflyt kan følge med.
  async function kvitteringTilbake(cid, kv) {
    try { await postJ(cid, '/api/documents/common/documentstab/movedocumenttojournalentry', {}, { id: kv.filId, removeFromDocuments: true }); } catch (e) { return null; }
    for (let i = 0; i < 6; i++) {
      await sov(i ? 1000 : 400);
      const q = (await getJ(cid, '/api/accounts/journal/entry/entry/voucherqueue?' + qs({ createdFromDate: '', createdToDate: '', voucherFromDate: '', voucherToDate: '', voucherDueDateFrom: '', voucherDueDateTo: '', voucherType: '', accountId: '', projectId: '', departmentId: '', description: '', invoiceNo: '' }))) || [];
      const ny = q.filter(v => !kv.koFor.has(String(v.id)));
      if (ny.length === 1) return String(ny[0].id);
    }
    return '';
  }

  // Bankpost i bankavstemmingen: oppretter motposteringen og matcher den mot bankposten (samme kall som «Legg til og avstem»).
  // w: { bankId, amount, date, konto, mva, tekst, prosjektId, kvittering: { voucherId, navn, dato }, bekreftMva }
  async function postBank(cid, w) {
    if (!w || !w.bankId) throw new Error('Mangler id for bankposten.');
    const amount = Number(w.amount), date = String(w.date || '').slice(0, 10);
    if (!isFinite(amount) || !amount) throw new Error('Ugyldig beløp.');
    const B = await bank(cid);
    const row = B.rows.find(t => String(t.id) === String(w.bankId));
    if (!row) throw new Error('Bankposten er ikke lenger åpen i bankavstemmingen – den er allerede avstemt eller ført. Ingenting er endret.');
    if (cents(row.amount) !== cents(amount)) throw new Error('Beløpet i PowerOffice er ' + row.amount + ', men godkjent beløp er ' + amount + '. Ingenting er ført.');
    if (date && row.date !== date) throw new Error('Datoen i PowerOffice er ' + row.date + ', men godkjent dato er ' + date + '. Ingenting er ført.');
    if ((row.currency || 'NOK') !== 'NOK') throw new Error('Bankposten er i ' + row.currency + '. Valutaposter føres manuelt.');
    const R = await registre(cid);
    const { acc, vat } = kontoOgMva(R, w.konto, w.mva);
    const bk = R.BA.find(b => String(b.id) === String(row.accountId));
    if (!bk || !bk.generalLedgerAccountId) throw new Error('Fant ikke hovedbokskontoen til bankkontoen.');
    if (bk.generalLedgerAccountId === acc.id) throw new Error('Motkontoen kan ikke være samme konto som bankkontoen (' + w.konto + ').');
    const before = new Set((await glRader(cid, row.date)).filter(q => q.accountId === bk.generalLedgerAccountId).map(q => String(q.voucherId)));
    const ut = amount < 0, abs = Math.round(Math.abs(amount) * 100) / 100;
    // 1.7.3: prosjekt og avdeling som skjermbildet fyller inn: valgt prosjekt fra Bilagsflyt, ellers kontoens standard.
    const prosjektId = /^\d+$/.test(String(w.prosjektId || '')) ? Number(w.prosjektId) : (acc.projectId || null);
    const line = { tempId: '10', isFirstLine: true, date: row.date, debitAccountId: ut ? acc.id : bk.generalLedgerAccountId, debitVatCodeId: ut ? vat.id : null, creditAccountId: ut ? bk.generalLedgerAccountId : acc.id, creditVatCodeId: ut ? null : vat.id, amount: abs, currencyCode: 'NOK', nativeAmount: abs, description: String(w.tekst || '').slice(0, 200), projectId: prosjektId, departmentId: acc.departmentId || null };
    // Kvittering: ut av bilagsmottaket og inn som vedlegg på føringen.
    const kv = w.kvittering && w.kvittering.voucherId ? await kvitteringTilDokument(cid, w.kvittering) : null;
    let svar;
    try {
      svar = await postBekreft(cid, '/api/reports/reconciliation/bank/bankreconciliation/addtransactionandmatchitems', { bankAccountId: String(row.accountId), bankIds: [String(row.id)], goIds: [], lines: [line], inCurrentPeriod: false, doProceedSilVousPlait: false, attachmentDocuments: kv ? [{ documentId: kv.documentId, order: 10 }] : [] }, !!w.bekreftMva, true);
    } catch (e) {
      if (kv) { const ny = await kvitteringTilbake(cid, kv); e.message += ny != null ? ' Kvitteringen er lagt tilbake i bilagsmottaket' + (ny ? ' [kvittering-id: ' + ny + ']' : '') + '.' : ' NB: Kvitteringen ligger nå i Dokumenter → ' + kv.mappe + ' («' + kv.navn + '») og må flyttes tilbake manuelt.'; }
      throw e;
    }
    // Les tilbake: bankposten skal være borte fra avstemmingen, og bilaget skal ligge i hovedboken på begge kontoene.
    for (let i = 0; i < 6; i++) {
      await sov(i ? 1500 : 700);
      const still = (await getJ(cid, '/api/reports/reconciliation/bank/bankreconciliation/getbankitemstoreconcile?' + qs({ fromDate: '', toDate: today() + 'T00:00:00', bankAccountId: row.accountId, sortBy: 1, includeAllTransactionDetails: false, bankTransactionTypes: '' }))) || [];
      if (still.some(t => String(t.id) === String(row.id) && !t.isReconciled)) continue;
      const gl = await glRader(cid, row.date);
      const bankRad = gl.find(q => q.accountId === bk.generalLedgerAccountId && !before.has(String(q.voucherId)) && cents(q.amount) === cents(amount));
      if (!bankRad) continue;
      const mot = gl.find(q => String(q.voucherId) === String(bankRad.voucherId) && q.accountId === acc.id && cents(q.amount) === -cents(amount));
      if (!mot) throw new Error('Bankposten ble avstemt (bilag ' + bankRad.voucherNo + '), men motposteringen på konto ' + w.konto + ' ble ikke funnet. Sjekk bilaget i PowerOffice.');
      return { ok: true, voucherNo: bankRad.voucherNo, voucherId: bankRad.voucherId, dato: row.date, belop: amount, konto: String(w.konto), mva: String(w.mva), bankkonto: bk.generalLedgerAccountCode, ...(kv ? { kvittering: { documentId: kv.documentId, navn: kv.navn, mappe: kv.mappe } } : {}), ...(svar && svar.bekreftet ? { mvaBekreftet: svar.avvik || true } : {}) };
    }
    throw new Error('PowerOffice svarte OK, men føringen ble ikke funnet ved kontroll. Sjekk bankavstemmingen før du prøver igjen.' + (kv ? ' Kvitteringen ligger i Dokumenter → ' + kv.mappe + ' («' + kv.navn + '»).' : ''));
  }

  // ---------- Motposten til en overføring mellom egne konti (1.7.4) ----------
  // Hovedposten er ført med postBank (bilaget debiterer/krediterer begge bankkontoene). Her matches banklinjen på den andre
  // kontoen mot bilagets postering på samme konto – det samme som å krysse av begge og trykke «Avstem» i bankavstemmingen.
  // Ingenting bokføres. w: { bankId, amount, date, voucherNo, voucherId, vDato }
  async function goItems(cid, accountId) {
    const q = qs({ fromDate: '', toDate: today() + 'T00:00:00', bankAccountId: accountId, sortBy: 1 });
    for (const ep of ['getgoitemstoreconcile', 'getledgeritemstoreconcile', 'getgeneralledgeritemstoreconcile']) {
      try { const r = await getJ(cid, '/api/reports/reconciliation/bank/bankreconciliation/' + ep + '?' + q); if (Array.isArray(r)) return r; } catch (e) { if (/innlogget/.test(String(e && e.message))) throw e; }
    }
    return null;
  }
  async function matchTransfer(cid, w) {
    if (!w || !w.bankId) throw new Error('Mangler id for motposten.');
    const amount = Number(w.amount);
    if (!isFinite(amount) || !amount) throw new Error('Ugyldig beløp.');
    const B = await bank(cid);
    const row = B.rows.find(t => String(t.id) === String(w.bankId));
    if (!row) return { ok: true, alleredeAvstemt: true };
    if (cents(row.amount) !== cents(amount)) throw new Error('Beløpet på motposten i PowerOffice er ' + row.amount + ', men forventet ' + amount + '. Ingenting er matchet.');
    if ((row.currency || 'NOK') !== 'NOK') throw new Error('Motposten er i ' + row.currency + '. Valutaposter matches manuelt.');
    const R = await registre(cid);
    const bk = R.BA.find(b => String(b.id) === String(row.accountId));
    if (!bk || !bk.generalLedgerAccountId) throw new Error('Fant ikke hovedbokskontoen til bankkontoen.');
    const passer = q => cents(q.amount) === cents(amount) && ((w.voucherId && String(q.voucherId) === String(w.voucherId)) || (w.voucherNo && String(q.voucherNo) === String(w.voucherNo)));
    // Bilagets postering på denne bankkontoen: helst fra listen over åpne hovedboksposter i avstemmingen, ellers fra hovedboken.
    let goId = null;
    const G = await goItems(cid, row.accountId);
    if (G) { const g = G.find(q => !q.isReconciled && passer(q)); if (g) goId = String(g.id); }
    if (!goId) {
      for (const dato of [...new Set([w.vDato, w.date, row.date].filter(Boolean).map(v => String(v).slice(0, 10)))]) {
        const gl = (await glRader(cid, dato)).filter(q => q.accountId === bk.generalLedgerAccountId && passer(q));
        if (gl.length === 1) { goId = String(gl[0].id); break; }
        if (gl.length > 1) throw new Error('Fant ' + gl.length + ' posteringer i bilag ' + w.voucherNo + ' på konto ' + bk.generalLedgerAccountCode + ' med samme beløp. Match manuelt.');
      }
    }
    if (!goId) throw new Error('Fant ikke posteringen fra bilag ' + (w.voucherNo || '') + ' på konto ' + bk.generalLedgerAccountCode + ' (' + amount + ' kr). Er hovedposten ført mot riktig bankkonto? Ingenting er matchet.');
    const payload = { bankAccountId: String(row.accountId), bankIds: [String(row.id)], goIds: [goId] };
    let sendt = false, sisteFeil = null;
    for (const [url, obj] of [['/api/reports/reconciliation/bank/bankreconciliation/matchitems', payload], ['/api/reports/reconciliation/bank/bankreconciliation/addtransactionandmatchitems', Object.assign({}, payload, { lines: [], inCurrentPeriod: false, doProceedSilVousPlait: false, attachmentDocuments: [] })]]) {
      try { await postJ(cid, url, obj); sendt = true; break; } catch (e) { sisteFeil = e; if (/innlogget/.test(String(e && e.message))) throw e; }
    }
    if (!sendt) throw new Error(String(sisteFeil && sisteFeil.message || 'PowerOffice avviste matchingen.').replace('føringen', 'matchingen').replace('Ingenting er ført.', 'Ingenting er matchet.'));
    for (let i = 0; i < 6; i++) {
      await sov(i ? 1500 : 700);
      const still = (await getJ(cid, '/api/reports/reconciliation/bank/bankreconciliation/getbankitemstoreconcile?' + qs({ fromDate: '', toDate: today() + 'T00:00:00', bankAccountId: row.accountId, sortBy: 1, includeAllTransactionDetails: false, bankTransactionTypes: '' }))) || [];
      if (still.some(t => String(t.id) === String(row.id) && !t.isReconciled)) continue;
      return { ok: true, bankkonto: bk.generalLedgerAccountCode, voucherNo: w.voucherNo || null, belop: amount };
    }
    throw new Error('PowerOffice svarte OK, men motposten står fortsatt uavstemt. Sjekk bankavstemmingen på konto ' + bk.generalLedgerAccountCode + '.');
  }

  // ---------- Bankpost mot kunde/leverandør (1.7.0) ----------
  // Samme kall som «Legg til postering» i bankavstemmingen med kunden/leverandøren som konto og fakturaen som referanse
  // («Poster & Match»): banklinjen avstemmes, innbetalingen føres på kunden og fakturaen lukkes i reskontroen.
  // En eventuell differanse (inntil 50 kr) føres på en egen linje mot valgt konto.
  // w: { bankId, amount, date, kind: 'K'|'L', kontaktNo, docNo, fakturaBelop, diff, diffKonto, tekst }
  async function postBankResk(cid, w) {
    if (!w || !w.bankId) throw new Error('Mangler id for bankposten.');
    const L = w.kind === 'L' ? 'L' : 'K';
    const amount = Number(w.amount), date = String(w.date || '').slice(0, 10), diff = Math.round(Number(w.diff || 0) * 100) / 100;
    if (!isFinite(amount) || !amount) throw new Error('Ugyldig beløp.');
    if (Math.abs(diff) > 100) throw new Error('Differansen er ' + diff + ' kr – for stor til å føres bort automatisk.');
    if (!w.kontaktNo && !w.docNo) throw new Error('Mangler kunde-/leverandørnummer eller fakturanummer.');
    const B = await bank(cid);
    const row = B.rows.find(t => String(t.id) === String(w.bankId));
    if (!row) throw new Error('Bankposten er ikke lenger åpen i bankavstemmingen – den er allerede avstemt eller ført. Ingenting er endret.');
    if (cents(row.amount) !== cents(amount)) throw new Error('Beløpet i PowerOffice er ' + row.amount + ', men godkjent beløp er ' + amount + '. Ingenting er ført.');
    if (date && row.date !== date) throw new Error('Datoen i PowerOffice er ' + row.date + ', men godkjent dato er ' + date + '. Ingenting er ført.');
    if ((row.currency || 'NOK') !== 'NOK') throw new Error('Bankposten er i ' + row.currency + '. Valutaposter føres manuelt.');
    const R = await registre(cid);
    const bk = R.BA.find(b => String(b.id) === String(row.accountId));
    if (!bk || !bk.generalLedgerAccountId) throw new Error('Fant ikke hovedbokskontoen til bankkontoen.');
    // Fakturanummer først: finn den åpne fakturaen – på oppgitt kunde, ellers på tvers av alle kunder/leverandører (som søket på
    // «Fakturanr.» i bankavstemmingen). Kundenummeret tas da fra fakturaen. Uten fakturanummer føres beløpet direkte på kunden.
    let ref = null;
    if (w.docNo) {
      const forventet = Math.round((Math.abs(amount) - diff) * 100) / 100;
      const passer = q => String(q.documentNo || '') === String(w.docNo);
      const open = w.kontaktNo ? await openRows(cid, L, String(w.kontaktNo), true) : [];
      ref = open.find(passer) || null;
      if (!ref) { const alle = (await openRows(cid, L, null, true)).filter(passer); ref = alle.find(q => cents(Math.abs(q.due)) === cents(forventet)) || (alle.length === 1 ? alle[0] : null); if (ref) w.kontaktNo = String(ref.subledgerAccountNo); }
      if (!ref) throw new Error('Faktura ' + w.docNo + ' er ikke åpen i ' + (L === 'K' ? 'kunde' : 'leverandør') + 'reskontroen – den kan allerede være betalt. Ingenting er ført.');
      if (cents(Math.abs(ref.due)) !== cents(forventet)) throw new Error('Faktura ' + w.docNo + ' har åpent beløp ' + Math.abs(ref.due) + ', men bankposten minus differanse er ' + forventet + '. Ingenting er ført.');
    }
    if (!w.kontaktNo) throw new Error('Fant ikke kunden/leverandøren.');
    // Kunden/leverandøren er en egen konto i PowerOffice (reskontrokonto) med kundenummeret som kode.
    const kand = R.A.filter(a => String(a.code) === String(w.kontaktNo) && a.isActive !== false && a.isPostable !== false && !/^\d{4}$/.test(String(a.code)));
    const typ = L === 'K' ? 3 : 4;
    const konto = kand.find(a => a.accountType === typ) || (kand.length === 1 ? kand[0] : null);
    if (!konto) throw new Error((L === 'K' ? 'Kunde' : 'Leverandør') + ' nr ' + w.kontaktNo + ' finnes ikke i PowerOffice for denne klienten.');
    const inn = amount > 0, hoved = Math.round((Math.abs(amount) - (inn ? diff : diff)) * 100) / 100;
    const glBank = bk.generalLedgerAccountId;
    const linje = (id, first, belop, motId, mvaId, tekst, refFelt) => {
      const pos = belop > 0, b = Math.abs(belop);
      // Innbetaling: debet bank / kredit motkonto. Utbetaling: debet motkonto / kredit bank. Negativ linje snur retningen.
      const debetBank = inn ? pos : !pos;
      return Object.assign({ tempId: id, isFirstLine: first, date: row.date, debitAccountId: debetBank ? glBank : motId, debitVatCodeId: debetBank ? null : mvaId, creditAccountId: debetBank ? motId : glBank, creditVatCodeId: debetBank ? mvaId : null, amount: b, currencyCode: 'NOK', nativeAmount: b, description: String(tekst || '').slice(0, 200) }, refFelt || {});
    };
    const refFelt = ref ? { referenceId: ref.voucherId, referenceNo: String(w.docNo), referenceSubledgerAccountId: konto.id } : {};
    const lines = [linje('10', true, Math.abs(amount) - diff, konto.id, null, w.tekst || (w.docNo ? (L === 'K' ? 'Innbetaling faktura ' : 'Betaling faktura ') + w.docNo : (L === 'K' ? 'Innbetaling fra ' : 'Betaling til ') + konto.name), refFelt)];
    if (diff) {
      const { acc, vat } = kontoOgMva(R, w.diffKonto || '7740', '0');
      lines.push(linje('20', false, diff, acc.id, vat.id, 'Differanse ' + (w.docNo ? 'faktura ' + w.docNo : '')));
    }
    const before = new Set((await glRader(cid, row.date)).filter(q => q.accountId === glBank).map(q => String(q.voucherId)));
    await postJ(cid, '/api/reports/reconciliation/bank/bankreconciliation/addtransactionandmatchitems', { bankAccountId: String(row.accountId), bankIds: [String(row.id)], goIds: [], lines, inCurrentPeriod: false, doProceedSilVousPlait: false, attachmentDocuments: [] });
    for (let i = 0; i < 6; i++) {
      await sov(i ? 1500 : 700);
      const still = (await getJ(cid, '/api/reports/reconciliation/bank/bankreconciliation/getbankitemstoreconcile?' + qs({ fromDate: '', toDate: today() + 'T00:00:00', bankAccountId: row.accountId, sortBy: 1, includeAllTransactionDetails: false, bankTransactionTypes: '' }))) || [];
      if (still.some(t => String(t.id) === String(row.id) && !t.isReconciled)) continue;
      const gl = await glRader(cid, row.date);
      const bankRad = gl.find(q => q.accountId === glBank && !before.has(String(q.voucherId)) && cents(q.amount) === cents(amount));
      if (!bankRad) continue;
      let lukket = true;
      if (ref) { const open2 = await openRows(cid, L, String(w.kontaktNo), true); lukket = !open2.some(q => String(q.id) === String(ref.id)); }
      return { ok: true, voucherNo: bankRad.voucherNo, voucherId: bankRad.voucherId, dato: row.date, belop: amount, konto: String(w.kontaktNo), mva: '0', bankkonto: bk.generalLedgerAccountCode, fakturaLukket: lukket, diff };
    }
    throw new Error('PowerOffice svarte OK, men føringen ble ikke funnet ved kontroll. Sjekk bankavstemmingen før du prøver igjen.');
  }

  // Leverandørfaktura/utlegg i bilagsføringen: setter konto og mva og sender bilaget videre (til godkjenning eller bokføring,
  // slik klienten er satt opp – samme kall som knappen i Bilagsføring). w: { voucherId, amount, date, orgnr, konto, mva, keepLines }
  // 1.9.13: opprett konto i kontoplanen (samme kall som «Legg til konto»). w: { kode, navn, mva, laast }
  async function opprettKonto(cid, w) {
    const kode = String(w && w.kode || '').trim(), navn = String(w && w.navn || '').trim();
    if (!/^\d{4,6}$/.test(kode)) throw new Error('Ugyldig kontonummer «' + kode + '».');
    if (!navn) throw new Error('Kontoen mangler navn.');
    const B = '/api/accounts/chartofaccounts/chartofaccounts';
    const R = await registre(cid);
    if (R.A.some(k => String(k.code) === kode)) throw new Error('Konto ' + kode + ' finnes allerede i PowerOffice' + (R.A.find(k => String(k.code) === kode).isActive === false ? ' (inaktiv – aktiver den i kontoplanen)' : '') + '.');
    const vr = await x('GET', B + '/validateaccountcode?' + qs({ code: kode, agriculturalDepartment: 0 }), null, hdr(cid, await tok(cid)));
    let vj = null; try { vj = JSON.parse(vr.t); } catch (_) { }
    if (!vj || vj.success === false || !vj.data) throw new Error('PowerOffice godtar ikke kontonummer ' + kode + ': ' + ((vj && vj.validation && vj.validation.summary) || vr.s) + '. Ingenting er opprettet.');
    const v = vj.data;
    let vatCodeId = v.vatCodeId;
    if (w.mva != null && String(w.mva) !== '') { const g = R.V.find(q => String(q.code) === String(w.mva) && q.isActive !== false); if (!g) throw new Error('Mva-kode ' + w.mva + ' finnes ikke hos klienten. Ingenting er opprettet.');
      if (Array.isArray(v.availableVatCodeIds) && v.availableVatCodeIds.length && !v.availableVatCodeIds.includes(g.id)) throw new Error('Mva-kode ' + w.mva + ' kan ikke brukes på konto ' + kode + ' i PowerOffice. Ingenting er opprettet.');
      vatCodeId = g.id; }
    const laast = w.laast === true || w.laast === 'true';
    const body = { ...v, code: Number(kode), name: navn.slice(0, 100), vatCodeId, isVatCodeLockedAfterPosting: laast, isVatCodeLocked: laast, isActive: true, agriculturalDepartment: 0, unit: '', unit2: '', openingBalance: 0, projectId: null, departmentId: null };
    let r = await x('POST', B + '/account', JSON.stringify(body), hdr(cid, await tok(cid)));
    if (r.s === 404 || r.s === 405) r = await x('PUT', B + '/account', JSON.stringify(body), hdr(cid, await tok(cid)));
    let rj = null; try { rj = JSON.parse(r.t); } catch (_) { }
    if (r.s < 200 || r.s >= 300 || (rj && rj.success === false)) throw new Error('PowerOffice opprettet ikke kontoen: ' + ((rj && rj.validation && rj.validation.summary) || (rj && rj.message) || r.s) + '. Ingenting er opprettet.');
    const A2 = (await getJ(cid, '/api/cache/cachedentities/accounts?language=nb-NO')) || [];
    const ny = A2.find(k => String(k.code) === kode);
    if (!ny) throw new Error('Kontoen ble forsøkt opprettet, men finnes ikke i kontoplanen etterpå. Sjekk kontoplanen i PowerOffice.');
    const vg = R.V.find(q => q.id === ny.vatCodeId);
    return { ok: true, id: ny.id, kode, navn: ny.name, mva: vg ? String(vg.code) : '', laast: !!ny.isVatCodeLocked };
  }
  async function postInvoice(cid, w) {
    if (!w || !w.voucherId) throw new Error('Mangler id for bilaget.');
    const amount = Number(w.amount);
    const queue = (await getJ(cid, '/api/accounts/journal/entry/entry/voucherqueue?' + qs({ createdFromDate: '', createdToDate: '', voucherFromDate: '', voucherToDate: '', voucherDueDateFrom: '', voucherDueDateTo: '', voucherType: '', accountId: '', projectId: '', departmentId: '', description: '', invoiceNo: '' }))) || [];
    if (!queue.some(q => String(q.id) === String(w.voucherId))) throw new Error('Bilaget ligger ikke lenger i bilagsføringen – det er allerede sendt videre eller bokført. Ingenting er endret.');
    let opprettetLev = null;
    let v = ((await getJ(cid, '/api/accounts/journal/entry/entry/vouchers?ids=' + encodeURIComponent(w.voucherId))) || [])[0];
    if (!v) throw new Error('Fant ikke bilaget i PowerOffice.');
    if (v.voucherNo && v.voucherNo > 0) throw new Error('Bilaget har allerede bilagsnummer ' + v.voucherNo + '. Ingenting er endret.');
    // 1.8.9: kreditnota (voucherType 2) – kostnadskontoen står på kreditsiden av linjene, og beløpet sammenlignes uten fortegn
    const kred = Number(v.voucherType) === 2;
    const DA = kred ? 'creditAccountId' : 'debitAccountId', DV = kred ? 'creditVatCodeId' : 'debitVatCodeId';
    if (!isFinite(amount) || cents(Math.abs(v.amount)) !== cents(Math.abs(amount))) throw new Error('Beløpet i PowerOffice er ' + v.amount + ', men godkjent beløp er ' + w.amount + '. Ingenting er ført.');
    // 1.8.7: lukket periode – regnskapsføreren har godtatt føring i åpen periode (nyDato) i Bilagsflyt
    const nyDato = /^\d{4}-\d{2}-\d{2}$/.test(String(w.nyDato || '')) ? String(w.nyDato) : null;
    // 1.9.8: mangler bilagsdato i PowerOffice (skannet faktura), brukes datoen som er godkjent i Bilagsflyt – på samme måte som forfall
    if (!/^\d{4}-\d{2}-\d{2}/.test(String(v.voucherDate || '')) && /^\d{4}-\d{2}-\d{2}$/.test(String(w.date || '').slice(0, 10))) { v.voucherDate = String(w.date).slice(0, 10); for (const l of v.lines || []) { if ('voucherDate' in l && !l.voucherDate) l.voucherDate = v.voucherDate; if ('date' in l && !l.date) l.date = v.voucherDate; } }
    if (!nyDato && w.date && String(v.voucherDate || '').slice(0, 10) !== String(w.date).slice(0, 10)) throw new Error('Bilagsdatoen i PowerOffice er ' + String(v.voucherDate).slice(0, 10) + ', men godkjent dato er ' + w.date + '. Ingenting er ført.');
    // 1.9.10: valuta satt i Bilagsflyt. Vi lagrer valutaen på utkastet i PowerOffice (samme lagring som skjermbildet gjør), og PowerOffice
    // regner selv ut kursen og NOK-beløpet for bilagsdatoen. Deretter leses utkastet på nytt og kontrolleres før noe sendes videre.
    {
      const vx = /^[A-Z]{3}$/.test(String(w.valuta || '')) ? String(w.valuta) : null;
      if (vx && vx !== (v.currencyCode || 'NOK')) {
        if (!/^\d{4}-\d{2}-\d{2}/.test(String(v.voucherDate || ''))) throw new Error('Bilaget mangler dato i PowerOffice, så kursen kan ikke hentes. Ingenting er ført.');
        const m = { ...v, currencyCode: vx, nativeAmount: null, defaultCurrencyRate: null, currencyRate: null, lines: (v.lines || []).map(l => ({ ...l, nativeAmount: null, currencyRate: null, defaultCurrencyRate: null })) };
        const pr = await x('PUT', '/api/accounts/journal/entry/entry', JSON.stringify(m), hdr(cid, await tok(cid)));
        let pj = null; try { pj = JSON.parse(pr.t); } catch (_) { }
        if (pr.s < 200 || pr.s >= 300 || (pj && pj.success === false)) throw new Error('PowerOffice godtok ikke valuta ' + vx + ' på bilaget (' + ((pj && pj.message) || pr.s) + '). Ingenting er ført.');
        const v2 = ((await getJ(cid, '/api/accounts/journal/entry/entry/vouchers?ids=' + encodeURIComponent(w.voucherId))) || [])[0];
        const kurs = Number(v2 && (v2.currencyRate || v2.defaultCurrencyRate));
        if (!v2 || v2.currencyCode !== vx || (vx !== 'NOK' && !(kurs > 0 && Number(v2.nativeAmount) > 0))) throw new Error('Klarte ikke å sette valuta ' + vx + ' med kurs i PowerOffice (står nå i ' + ((v2 && v2.currencyCode) || '?') + '). Ingenting er ført.');
        if (cents(Math.abs(v2.amount)) !== cents(Math.abs(amount))) throw new Error('Beløpet endret seg da valutaen ble satt (' + v2.amount + '). Ingenting er ført.');
        if (!/^\d{4}-\d{2}-\d{2}/.test(String(v2.voucherDate || '')) && v.voucherDate) v2.voucherDate = v.voucherDate;
        v = v2;
      }
    }
    // 1.8.5: valuta bekreftet i Bilagsflyt. Står utkastet i en annen valuta enn den regnskapsføreren har satt, settes valutaen på bilaget
    // (PowerOffice regner om til NOK med dagens kurs). Uten valuta fra Bilagsflyt føres fortsatt bare NOK automatisk.
    const valuta = /^[A-Z]{3}$/.test(String(w.valuta || '')) ? String(w.valuta) : null;
    if ((v.currencyCode || 'NOK') !== 'NOK' && valuta !== v.currencyCode) throw new Error('Bilaget er i ' + v.currencyCode + ' i PowerOffice, men ' + (valuta || 'NOK') + ' i Bilagsflyt. Sett riktig valuta i Bilagsflyt og prøv igjen. Ingenting er ført.');
    const R = await registre(cid);
    // 1.8.5: leverandør mangler på utkastet (skannet faktura) – finn den i PowerOffice etter navnet fra Bilagsflyt
    if (!v.supplierId && !v.employeeId && w.leverandor) {
      const S = ((await getJ(cid, '/api/cache/cachedentities/suppliers?language=nb-NO')) || []).filter(x => x.isActive !== false);
      // Navn på skannede fakturaer avviker ofte («Mario Đurić (Pro-X / S…)» mot «Mario Duric»): fjern aksenter og parenteser, og sammenlign ordene
      const nm = t => norm(String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[đĐ]/g, 'd').replace(/\(.*?\)/g, ' ')).replace(/\b(d o o|sh p k|dooel|pr|llc|inc|limited|gmbh)\b/g, ' ').replace(/\s+/g, ' ').trim();
      const ord = t => nm(t).split(' ').filter(x => x.length > 1);
      const n = nm(w.leverandor); let T = S.filter(x => nm(x.name) === n);
      if (T.length !== 1) { const D = S.filter(x => { const m = nm(x.name); return m.length > 3 && (m.includes(n) || n.includes(m)); }); if (D.length === 1) T = D; }
      if (T.length !== 1) { const a = ord(w.leverandor); const P = S.map(x => { const b = ord(x.name); const felles = a.filter(o => b.includes(o)).length; return { x, felles, alle: felles >= Math.min(a.length, b.length) }; }).filter(o => o.felles >= 2 || (o.alle && o.felles >= 1 && Math.min(a.length, ord(o.x.name).length) === 1 && a.length === 1));
        const best = P.sort((p, q) => q.felles - p.felles); if (best.length && (best.length === 1 || best[0].felles > best[1].felles)) T = [best[0].x]; }
      // 1.9.1: kontonummer/IBAN fra fakturaen mot leverandørens registrerte kontoer, og nesten-like navn (skrivefeil som «AURELIONT» mot «Aurelion»)
      if (T.length !== 1) { const kn = t => String(t || '').replace(/[^0-9A-Za-z]/g, '').toUpperCase(); const ko = [w.kontonr, v.suggestedBankAccountNo, v.bankAccountNo, v.partyBankAccountNo].map(kn).filter(k => k.length >= 8);
        if (ko.length) { const B = S.filter(x => (x.bankAccounts || []).some(b => ko.includes(kn(b.accountNumber)))); if (B.length === 1) T = B; } }
      if (T.length !== 1) { const lev = (a, b) => { const m = a.length, n2 = b.length; if (Math.abs(m - n2) > 2) return 9; let p = Array.from({ length: n2 + 1 }, (_, j) => j); for (let i = 1; i <= m; i++) { const c = [i]; for (let j = 1; j <= n2; j++) c[j] = Math.min(p[j] + 1, c[j - 1] + 1, p[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); p = c; } return p[n2]; };
        if (n.length >= 6) { const N = S.map(x => ({ x, d: lev(nm(x.name), n) })).filter(o => o.d <= 2).sort((a, b) => a.d - b.d); if (N.length === 1 || (N.length > 1 && N[0].d < N[1].d)) T = [N[0].x]; } }
      // 1.9.12: navnet i parentes er ofte personen/firmaet som står i PowerOffice («Flipped Studios (Trim Sokoli)» = «Trim Sokoli»)
      if (T.length !== 1) { const inni = (String(w.leverandor).match(/\(([^)]+)\)/g) || []).map(s => nm(s.slice(1, -1))).filter(s => s.length > 3);
        for (const pn of inni) { const I = S.filter(x => nm(x.name) === pn); if (I.length >= 1) { T = I; break; } } }
      // Samme leverandør registrert flere ganger: velg den som har kontonummeret fra fakturaen
      if (T.length > 1) { const kn = t => String(t || '').replace(/[^0-9A-Za-z]/g, '').toUpperCase(); const ko = [w.kontonr, v.suggestedBankAccountNo, v.bankAccountNo].map(kn).filter(k => k.length >= 8);
        const B = T.filter(x => (x.bankAccounts || []).some(b => ko.includes(kn(b.accountNumber)))); if (B.length === 1) T = B; else if (!B.length && T.every(x => nm(x.name) === nm(T[0].name))) T = [T.slice().sort((a, b) => (b.bankAccounts || []).length - (a.bankAccounts || []).length || Number(a.id) - Number(b.id))[0]]; }
      // 1.9.12: finnes leverandøren ikke i det hele tatt, opprettes den (navn, land og kontonr./IBAN fra fakturaen). Kontrolleres etterpå.
      if (!T.length && w.opprettLev !== false) {
        const kn = t => String(t || '').replace(/[^0-9A-Za-z]/g, '').toUpperCase(); const iban = kn(w.kontonr || v.suggestedBankAccountNo || '');
        const land = /^[A-Z]{2}\d{2}/.test(iban) ? iban.slice(0, 2) : 'NO';
        const tpl = await getJ(cid, '/api/clients/contacts/contact/newcontact?' + qs({ hint: String(w.leverandor).slice(0, 100) }));
        if (!tpl || typeof tpl !== 'object') throw new Error('Leverandøren «' + w.leverandor + '» finnes ikke i PowerOffice, og den kunne ikke opprettes (fikk ikke mal). Ingenting er ført.');
        const c = { ...tpl, name: String(w.leverandor).slice(0, 100), isSupplier: true, organizationNo: /^\d{9}$/.test(String(w.orgnr || '')) ? String(w.orgnr) : (tpl.organizationNo || null), mailAddress: { ...(tpl.mailAddress || {}), countryCode: land } };
        if (iban.length >= 8) c.bankAccounts = [{ accountNumber: iban, bicSwift: null, isActive: true, countryCode: land }];
        let r = await x('POST', '/api/clients/contacts/contact/contact', JSON.stringify(c), hdr(cid, await tok(cid)));
        if (r.s === 404 || r.s === 405) r = await x('PUT', '/api/clients/contacts/contact/contact', JSON.stringify(c), hdr(cid, await tok(cid)));
        let rj = null; try { rj = JSON.parse(r.t); } catch (_) { }
        if (r.s < 200 || r.s >= 300 || (rj && rj.success === false)) throw new Error('Leverandøren «' + w.leverandor + '» finnes ikke i PowerOffice, og PowerOffice godtok ikke å opprette den (' + ((rj && (rj.message || (rj.validations && JSON.stringify(rj.validations).slice(0, 200)))) || r.s) + '). Ingenting er ført.');
        const S2 = ((await getJ(cid, '/api/cache/cachedentities/suppliers?language=nb-NO')) || []).filter(q => nm(q.name) === nm(c.name));
        if (S2.length !== 1) throw new Error('Leverandøren «' + w.leverandor + '» ble forsøkt opprettet, men finnes ikke som leverandør etterpå. Sjekk kontakter i PowerOffice. Ingenting er ført.');
        T = S2; opprettetLev = { id: S2[0].id, navn: S2[0].name, kode: S2[0].code };
      }
      if (T.length !== 1) throw new Error('Leverandøren «' + w.leverandor + '» ' + (T.length ? 'finnes flere ganger' : 'finnes ikke') + ' i PowerOffice for denne klienten. Velg/opprett leverandøren på bilaget i PowerOffice (med kontonr./IBAN) og prøv igjen. Ingenting er ført.');
      v.supplierId = T[0].id;
    }
    if (!v.supplierId && !v.employeeId && v.voucherType === 1) throw new Error('Bilaget mangler leverandør i PowerOffice. Velg leverandøren der og prøv igjen. Ingenting er ført.');
    if (w.orgnr) { const sup = ((await getJ(cid, '/api/cache/cachedentities/suppliers?language=nb-NO')) || []).find(s => s.id === v.supplierId); const o = String(sup && sup.organizationNo || '').replace(/\D/g, ''); if (o && o !== String(w.orgnr).replace(/\D/g, '')) throw new Error('Leverandøren på bilaget (org.nr. ' + o + ') stemmer ikke med posten du godkjente. Ingenting er ført.'); }
    if (!Array.isArray(v.lines) || !v.lines.length) throw new Error('Bilaget har ingen linjer i PowerOffice.');
    if (!v.supplierId && !v.employeeId && v.lines.every(l => !Number(l.amount))) throw new Error('PowerOffice har ikke tolket bilaget (ingen leverandør, og beløpet på linjen er 0). Velg leverandør og beløp i PowerOffice, eller kjør «Gjenta OCR tolk» der, og prøv igjen. Ingenting er ført.');
    const { acc, vat } = kontoOgMva(R, w.konto, w.mva);
    // 1.9.14: fakturaen delt på flere kontoer i Bilagsflyt (w.linjerJson: [{konto, mva, belop, prosjektId}]) – kostnadslinjene erstattes
    let delt = null;
    try { const LJ = w.linjerJson ? JSON.parse(w.linjerJson) : null; if (Array.isArray(LJ) && LJ.length > 1) delt = LJ; } catch (_) { throw new Error('Ugyldige linjer fra Bilagsflyt. Ingenting er ført.'); }
    if (delt) {
      const sum = delt.reduce((s, l) => s + cents(Math.abs(Number(l.belop))), 0);
      if (sum !== cents(Math.abs(amount))) throw new Error('Linjene summerer til ' + sum / 100 + ', men fakturaen er ' + Math.abs(amount) + '. Ingenting er ført.');
      const mal = v.lines.find(l => Number(l.amount)) || v.lines[0];
      const sign = Number(mal.amount) < 0 ? -1 : 1;
      const utl = (v.currencyCode || 'NOK') !== 'NOK';
      v.lines = delt.map((l, i) => { const k = kontoOgMva(R, l.konto, l.mva == null || l.mva === '' ? '0' : l.mva);
        if (String(l.konto) === '5990' && String(k.vat.code) !== '0') throw new Error('Konto 5990 skal alltid ha mva-kode 0.');
        const o = { ...mal }; if (i > 0) { o.id = null; o.lineId = (self.crypto && crypto.randomUUID) ? crypto.randomUUID() : ('xxxxxxxx-xxxx-4xxx-8xxx-xxxxxxxxxxxx'.replace(/x/g, () => (Math.random() * 16 | 0).toString(16))); }
        const b = Math.round(Math.abs(Number(l.belop)) * 100) / 100 * sign;
        o[DA] = k.acc.id; o[DV] = k.vat.id; o.amount = b; o.nativeAmount = utl ? null : b; o.sortOrder = i;
        if (/^\d+$/.test(String(l.prosjektId || ''))) o.projectId = Number(l.prosjektId);
        return o; });
      // Lagre utkastet med de nye linjene (samme lagring som skjermbildet), les det på nytt og kontroller før det sendes videre
      const m = { ...v }; delete m.regional;
      const pr = await x('PUT', '/api/accounts/journal/entry/entry', JSON.stringify(m), hdr(cid, await tok(cid)));
      let pj = null; try { pj = JSON.parse(pr.t); } catch (_) { }
      if (pr.s < 200 || pr.s >= 300 || (pj && pj.success === false)) throw new Error('PowerOffice godtok ikke linjene (' + ((pj && pj.validation && pj.validation.summary) || (pj && pj.message) || pr.s) + '). Ingenting er ført.');
      const v2 = ((await getJ(cid, '/api/accounts/journal/entry/entry/vouchers?ids=' + encodeURIComponent(w.voucherId))) || [])[0];
      const ok2 = v2 && Array.isArray(v2.lines) && v2.lines.length === delt.length && v2.lines.reduce((s, l) => s + cents(Math.abs(Number(l.amount))), 0) === cents(Math.abs(amount));
      if (!ok2) throw new Error('Linjene ble ikke lagret riktig i PowerOffice. Sjekk bilaget der. Ingenting er ført.');
      v = v2;
    }
    if (delt) { }
    else if (w.keepLines) {
      // 1.9.16: linjer uten konto i PowerOffice får kontoen og mva-koden som er godkjent i Bilagsflyt (resten av forhåndskodingen beholdes)
      const tomme = v.lines.filter(l => !l[DA] && Number(l.amount));
      if (tomme.length === v.lines.filter(l => Number(l.amount)).length) { for (const l of v.lines) { l[DA] = acc.id; l[DV] = vat.id; } }
      else for (const l of tomme) { l[DA] = acc.id; l[DV] = vat.id; }
      for (const l of v.lines) { if (!l[DA] && Number(l.amount)) throw new Error('En av linjene mangler konto i PowerOffice. Før bilaget manuelt.'); }
    }
    else {
      // 1.5.1: flere linjer med ulik mva i PowerOffice skal ikke slås sammen til én kode – da blir mva-en feil.
      const vatIds = new Set(v.lines.filter(l => l[DA] || l[DV]).map(l => String(l[DV] || '')));
      if (v.lines.length > 1 && vatIds.size > 1) throw new Error('Bilaget har ' + v.lines.length + ' linjer med ulike mva-koder i PowerOffice. Før det manuelt, eller la PowerOffice-kodingen stå. Ingenting er ført.');
      for (const l of v.lines) { l[DA] = acc.id; l[DV] = vat.id; }
    }
    const send = { ...v }; delete send.regional;
    // 1.9.16: fakturanummer fra Bilagsflyt når PowerOffice mangler det («Du må angi et fakturanummer»)
    if (!String(send.documentNo || '').trim() && String(w.fakturanr || '').trim()) send.documentNo = String(w.fakturanr).trim().slice(0, 50);
    if (nyDato) { send.voucherDate = nyDato; for (const l of send.lines || []) { if ('voucherDate' in l) l.voucherDate = nyDato; if ('date' in l) l.date = nyDato; } }
    // 1.8.5: prosjekt, forfall, kontonr. og valuta fra Bilagsflyt
    const prosjektId = /^\d+$/.test(String(w.prosjektId || '')) ? Number(w.prosjektId) : null;
    if (prosjektId) { send.projectId = prosjektId; for (const l of send.lines) if (!(delt && l.projectId)) l.projectId = prosjektId; }
    if (/^\d{4}-\d{2}-\d{2}$/.test(String(w.forfall || ''))) send.dueDate = String(w.forfall);
    // 1.9.1: ny dato i åpen periode – forfallet flyttes like mye, så det ikke blir før bilagsdatoen
    if (nyDato) { const d0 = String(v.voucherDate || '').slice(0, 10), f0 = String(send.dueDate || '').slice(0, 10); const dg = (/^\d{4}-\d{2}-\d{2}$/.test(d0) && /^\d{4}-\d{2}-\d{2}$/.test(f0)) ? Math.max(0, Math.round((new Date(f0) - new Date(d0)) / 864e5)) : 0; if (!f0 || f0 < nyDato) { const nf = new Date(nyDato + 'T12:00:00Z'); nf.setUTCDate(nf.getUTCDate() + dg); send.dueDate = nf.toISOString().slice(0, 10); } }
    if (w.kontonr && !send.partyBankAccountId) send.suggestedBankAccountNo = String(w.kontonr).replace(/\s+/g, '').slice(0, 40);
    // 1.9.9: valutaen endres ALDRI stille. PowerOffice lagret bilaget i NOK da Bilagsflyt satte en annen valuta uten kurs.
    // Er bilaget godkjent i en annen valuta enn det står i PowerOffice, stopper vi – valutaen (og kursen) settes på bilaget i PowerOffice.
    if ((valuta || 'NOK') !== (send.currencyCode || 'NOK')) throw new Error('Bilaget står i ' + (send.currencyCode || 'NOK') + ' i PowerOffice, men er godkjent i ' + (valuta || 'NOK') + ' i Bilagsflyt. Sett valuta ' + (valuta || 'NOK') + ' på bilaget i PowerOffice (da henter PowerOffice kursen), og før på nytt. Ingenting er ført.');
    // 1.8.2: fast godkjenner per klient – sendes som «Send til godkjenning» med valgt godkjenner, slik PowerOffice-dialogen gjør.
    let url = '/api/accounts/journal/entry/entry';
    const gk = await finnGodkjenner(cid, w.godkjennerId, w.godkjennerNavn);
    if (gk) url += '?' + qs({ approverUserId: gk.id, approverUserIds: gk.id, approverName: gk.navn || '', approvalComment: '' });
    let svar;
    try { svar = await postBekreft(cid, url, send, !!w.bekreftMva, false); }
    catch (e) {
      // 1.9.5/1.9.6: «Bankkonto ikke funnet i bilaget» – føres med leverandørens kontonr. fra PowerOffice
      // – bare når regnskapsføreren har godtatt varselet i Bilagsflyt (utenBetaling).
      if (/bankkonto ikke funnet/i.test(String(e.message)) && (w.utenBetaling === true || w.utenBetaling === 'true')) {
        // 1.9.6: bruk kontonummeret som ligger på leverandøren i PowerOffice (ikke kontonr. tolket fra fakturaen), og behold betalingen.
        const sup = ((await getJ(cid, '/api/cache/cachedentities/suppliers?language=nb-NO')) || []).find(s => String(s.id) === String(send.supplierId));
        const kn = t => String(t || '').replace(/[^0-9A-Za-z]/g, '').toUpperCase();
        const nr = b => b && (b.accountNumber || b.bankAccountNo || b.iban || b.accountNo || '');
        const B = ((sup && sup.bankAccounts) || []).filter(b => nr(b));
        const k = kn(w.kontonr);
        const b = (k && B.find(x => kn(nr(x)) === k)) || (B.length === 1 ? B[0] : B.find(x => x.isDefault || x.isStandard || x.isPrimary));
        if (!b) throw new Error('PowerOffice finner ikke bankkontoen på bilaget, og ' + (B.length ? 'leverandøren har ' + B.length + ' kontonr. uten standardkonto' : 'fant ikke kontonr. på leverandøren') + ' i PowerOffice. Velg kontonr. på bilaget i PowerOffice og prøv igjen. Ingenting er ført.');
        const s2 = { ...send, suggestedBankAccountNo: nr(b) };
        if (b.id != null) s2.partyBankAccountId = b.id;
        svar = await postBekreft(cid, url, s2, !!w.bekreftMva, false);
      } else {
      if (!gk && /sendes til godkjenning/i.test(String(e.message))) throw new Error('PowerOffice krever at bilaget sendes til godkjenning, men leverandøren har ingen fast godkjenner. Velg godkjenner for klienten i Bilagsflyt (Selskaper) og prøv igjen. Ingenting er ført.');
      throw e;
      }
    }
    const res = svar.data;
    // Les tilbake: bilaget skal være ute av køen og ha riktig beløp og koding.
    for (let i = 0; i < 6; i++) {
      await sov(i ? 1500 : 700);
      const q2 = (await getJ(cid, '/api/accounts/journal/entry/entry/voucherqueue?' + qs({ createdFromDate: '', createdToDate: '', voucherFromDate: '', voucherToDate: '', voucherDueDateFrom: '', voucherDueDateTo: '', voucherType: '', accountId: '', projectId: '', departmentId: '', description: '', invoiceNo: '' }))) || [];
      if (q2.some(q => String(q.id) === String(w.voucherId))) continue;
      // Bilag som går til godkjenning kan ikke leses med vouchers?ids før de er godkjent. Bokførte bilag leses tilbake og kontrolleres.
      const v2 = ((await getJ(cid, '/api/accounts/journal/entry/entry/vouchers?ids=' + encodeURIComponent(w.voucherId)).catch(() => [])) || [])[0];
      if (v2) {
        if (cents(v2.amount) !== cents(amount)) throw new Error('Bilaget ble sendt, men beløpet er nå ' + v2.amount + '. Sjekk i PowerOffice.');
        if (!w.keepLines && !delt && (v2.lines || []).some(l => l[DA] !== acc.id || l[DV] !== vat.id)) throw new Error('Bilaget ble sendt, men kodingen stemmer ikke. Sjekk i PowerOffice.');
      }
      const no = (v2 && v2.voucherNo > 0) ? v2.voucherNo : ((res && res.voucherNo > 0) ? res.voucherNo : null);
      // 1.9.12: kontroll etter føring – leser leverandørreskontroen og sjekker valuta og beløp på det førte bilaget (kaster aldri)
      let kontroll = null;
      if (no) { try {
        const dt = String(send.voucherDate || v.voucherDate || '').slice(0, 10);
        const r = await postJ(cid, '/api/reports/detail/supplierledger/livequery', JSON.parse(body('supplierLedger', 1, dt, dt, 0, null, true)));
        const rows = (Array.isArray(r) ? r : (r && r.data) || []).filter(q => Number(q.voucherNo) === Number(no));
        if (rows.length) { const q = rows[0]; const vf = valuta || 'NOK'; const cur = q.currencyCode || 'NOK'; const ca = Math.abs(Number(cur === 'NOK' ? q.amount : q.currencyAmount));
          kontroll = (cur === vf && cents(ca) === cents(Math.abs(amount))) ? { ok: true } : { ok: false, melding: 'Ført i ' + cur + ' ' + ca + ', men godkjent ' + vf + ' ' + Math.abs(amount) }; }
      } catch (_) { } }
      return { ok: true, kontroll, opprettetLev, voucherNo: no, status: no ? 'bokført' : 'sendt til godkjenning', ...(gk && !no ? { godkjenner: gk.navn || gk.id } : {}), voucherId: String(w.voucherId), belop: amount, documentNo: v.documentNo || '', supplierId: v.supplierId || null, voucherType: v.voucherType, konto: w.keepLines ? null : String(w.konto), mva: w.keepLines ? null : String(w.mva), ...(svar.bekreftet ? { mvaBekreftet: svar.avvik || true } : {}) };
    }
    throw new Error('PowerOffice svarte OK, men bilaget ligger fortsatt i bilagsføringen. Sjekk i PowerOffice før du prøver igjen.');
  }

  // Fast godkjenner: id fra PowerOffice, eller bare navnet (slås opp blant aktive godkjennere på klienten). Bytte av godkjenner krever da ingen ny utvidelse.
  async function finnGodkjenner(cid, id, navn) {
    if (!id && !navn) return null;
    const L = ((await getJ(cid, '/api/cache/cachedentities/approvers?language=nb-NO')) || []).filter(a => a.isActive !== false);
    let a = id ? L.find(g => String(g.id) === String(id)) : null;
    if (!a && navn) { const n = norm(navn); const T = L.filter(g => norm(g.name) === n); a = T.length === 1 ? T[0] : null; if (!a) { const D = L.filter(g => norm(g.name).includes(n) || n.includes(norm(g.name))); if (D.length === 1) a = D[0]; } }
    if (!a) throw new Error('Fant ikke godkjenneren «' + (navn || id) + '» blant aktive godkjennere i PowerOffice for klienten. Ingenting er ført.');
    return { id: String(a.id), navn: a.name };
  }
  // Manuelt bilag (bilagstype 11): én eller flere linjer med debet- og kreditkonto, mva på debetsiden. For f.eks. kortkjøp på en
  // bankkonto uten bankavstemming (Folio), der kvitteringen føres direkte mot bankkontoen.
  async function postManuell(cid, w) {
    if (!w || !w.voucherId) throw new Error('Mangler id for bilaget.');
    let L; try { L = JSON.parse(String(w.linjerJson || '[]')); } catch (e) { throw new Error('Ugyldige linjer.'); }
    if (!Array.isArray(L) || !L.length || L.length > 30) throw new Error('Manuelt bilag må ha 1–30 linjer.');
    const queue = (await getJ(cid, KO_URL)) || [];
    if (!queue.some(q => String(q.id) === String(w.voucherId))) throw new Error('Bilaget ligger ikke lenger i bilagsmottaket – det er allerede sendt videre eller bokført. Ingenting er endret.');
    const v = ((await getJ(cid, '/api/accounts/journal/entry/entry/vouchers?ids=' + encodeURIComponent(w.voucherId))) || [])[0];
    if (!v) throw new Error('Fant ikke bilaget i PowerOffice.');
    if (v.voucherNo > 0) throw new Error('Bilaget har allerede bilagsnummer ' + v.voucherNo + '. Ingenting er endret.');
    const R = await registre(cid);
    const dato0 = String(w.date || v.voucherDate || '').slice(0, 10);
    const tekst0 = String(w.tekst || v.description || '').slice(0, 200);
    const gamle = v.lines || [];
    // 1.9.7: linjer kan være ensidige (bare debet eller bare kredit, som i et inkassooppgjør), og kreditsiden kan være en kunde
    // (l.kunde = kundenr.) med fakturareferanse (l.faktura) – da lukkes fakturaen i kundereskontroen. Vanlige linjer er uendret.
    const lines = []; let sumD = 0, sumK = 0;
    for (let i = 0; i < L.length; i++) {
      const l = L[i];
      const b = Math.round(Number(l.belop) * 100) / 100;
      if (!isFinite(b) || b <= 0) throw new Error('Linje ' + (i + 1) + ': beløpet må være større enn 0.');
      const kunde = l.kunde ? String(l.kunde).trim() : '';
      if (!l.debet && !l.kredit && !kunde) throw new Error('Linje ' + (i + 1) + ' mangler konto.');
      if (l.debet && l.kredit && String(l.debet) === String(l.kredit)) throw new Error('Linje ' + (i + 1) + ': debet og kredit kan ikke være samme konto.');
      const D = l.debet ? kontoOgMva(R, l.debet, l.mva == null || l.mva === '' ? '0' : l.mva) : null;
      let K = null, ref = {};
      if (kunde) {
        const kand = R.A.filter(a => String(a.code) === kunde && a.isActive !== false && a.isPostable !== false && !/^\d{4}$/.test(String(a.code)));
        const konto = kand.find(a => a.accountType === 3) || (kand.length === 1 ? kand[0] : null);
        if (!konto) throw new Error('Kunde nr ' + kunde + ' finnes ikke i PowerOffice for denne klienten. Ingenting er ført.');
        K = { acc: konto, vat: { id: null } };
        if (l.faktura) {
          const open = await openRows(cid, 'K', kunde, true);
          const f = open.find(q => String(q.documentNo || '') === String(l.faktura));
          if (!f) throw new Error('Faktura ' + l.faktura + ' er ikke åpen på kunde ' + kunde + ' – den kan allerede være betalt. Ingenting er ført.');
          if (cents(b) > cents(Math.abs(f.due))) throw new Error('Faktura ' + l.faktura + ' har åpent beløp ' + Math.abs(f.due) + ', men linjen er ' + b + '. Ingenting er ført.');
          ref = { referenceId: f.voucherId, referenceNo: String(l.faktura), referenceSubledgerAccountId: konto.id };
        }
      } else if (l.kredit) K = kontoOgMva(R, l.kredit, l.kmva == null || l.kmva === '' ? '0' : l.kmva);
      if (String(l.debet) === '5990' && D && String(D.vat.code) !== '0') throw new Error('Konto 5990 skal alltid ha mva-kode 0.');
      const dt = String(l.dato || dato0).slice(0, 10); if (!/^\d{4}-\d{2}-\d{2}$/.test(dt)) throw new Error('Linje ' + (i + 1) + ' mangler dato.');
      if (D) sumD += cents(b); if (K) sumK += cents(b);
      const o = gamle[i] || {};
      const pr = /^\d+$/.test(String(l.prosjektId || '')) ? { projectId: Number(l.prosjektId) } : {};
      lines.push({ ...(o.lineId ? { lineId: o.lineId } : {}), ...(o.id ? { id: o.id } : {}), sortOrder: i, date: dt, debitAccountId: D ? D.acc.id : null, debitVatCodeId: D ? D.vat.id : null, creditAccountId: K ? K.acc.id : null, creditVatCodeId: K ? K.vat.id : null, amount: b, nativeAmount: b, currencyCode: 'NOK', description: String(l.tekst || tekst0).slice(0, 200), ...ref, ...pr });
    }
    if (sumD !== sumK) throw new Error('Debet (' + sumD / 100 + ') og kredit (' + sumK / 100 + ') går ikke i null. Ingenting er ført.');
    const send = { ...v }; delete send.regional;
    send.voucherType = 11; send.supplierId = null; send.customerId = null; send.employeeId = null; send.cid = null; send.partyBankAccountId = null;
    send.voucherDate = dato0; send.description = tekst0; send.lines = lines; send.currencyCode = 'NOK';
    const svar = await postBekreft(cid, '/api/accounts/journal/entry/entry', send, !!w.bekreftMva, false);
    for (let i = 0; i < 6; i++) {
      await sov(i ? 1500 : 700);
      const q2 = (await getJ(cid, KO_URL)) || [];
      if (q2.some(q => String(q.id) === String(w.voucherId))) continue;
      const v2 = ((await getJ(cid, '/api/accounts/journal/entry/entry/vouchers?ids=' + encodeURIComponent(w.voucherId)).catch(() => [])) || [])[0];
      const no = (v2 && v2.voucherNo > 0) ? v2.voucherNo : ((svar.data && svar.data.voucherNo > 0) ? svar.data.voucherNo : null);
      return { ok: true, voucherNo: no, status: no ? 'bokført' : 'sendt videre', voucherId: String(w.voucherId), linjer: lines.length, belop: lines.reduce((a, l) => a + l.amount, 0), voucherType: 11 };
    }
    throw new Error('PowerOffice svarte OK, men bilaget ligger fortsatt i bilagsføringen. Sjekk i PowerOffice før du prøver igjen.');
  }

  // 1.8.4: alle sidene i et dokument i bilagsmottaket slik PowerOffice viser dem (også EHF-vedlegg og flersidige skann).
  // Gir antall sider, og bildene (JPEG, base64) fra og med side «fra». Bare lesing.

  // 1.8.8: last opp en faktura fra Bilagsflyt til bilagsmottaket – samme kall som «Legg til» i Bilagsføring (uploadVoucher).
  // Svaret har ingen id, så vi finner det nye utkastet ved å sammenligne bilagskøen før og etter.
  async function lastOpp(cid, w) {
    const navn = String(w && w.navn || 'faktura.pdf').replace(/[\\/:*?"<>|]+/g, ' ').slice(0, 120);
    const type = /^(application\/pdf|image\/(jpeg|png))$/.test(String(w && w.type || '')) ? String(w.type) : 'application/pdf';
    const b64 = String(w && w.data || '');
    if (!b64) throw new Error('Mangler fil.');
    const bin = atob(b64); const u8 = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
    if (u8.length > 25 * 1024 * 1024) throw new Error('Filen er for stor (over 25 MB).');
    const qq = () => getJ(cid, '/api/accounts/journal/entry/entry/voucherqueue?' + qs({ createdFromDate: '', createdToDate: '', voucherFromDate: '', voucherToDate: '', voucherDueDateFrom: '', voucherDueDateTo: '', voucherType: '', accountId: '', projectId: '', departmentId: '', description: '', invoiceNo: '' }));
    const for0 = new Set(((await qq()) || []).map(q => String(q.id)));
    const fd = new FormData(); fd.append('file0', new File([u8], navn, { type }));
    const h = hdr(cid, await tok(cid)); delete h['Content-Type']; h.GoCallbackEventName = 'vaerd_' + Date.now().toString(36);
    const r = await x('POST', '/api/accounts/journal/entry/entry/uploadVoucher', fd, h);
    if (r.s !== 200) throw new Error('PowerOffice tok ikke imot filen (HTTP ' + r.s + ').');
    let ok = true; try { ok = JSON.parse(r.t || '{}').success !== false; } catch (_) {}
    if (!ok) throw new Error('PowerOffice avviste filen.');
    for (let i = 0; i < 30; i++) {
      await sov(i < 5 ? 2000 : 4000);
      const nye = ((await qq()) || []).filter(q => !for0.has(String(q.id)));
      if (nye.length) { nye.sort((a, b) => String(b.createdDate || b.created || '').localeCompare(String(a.createdDate || a.created || ''))); return { voucherId: String(nye[0].id), antall: nye.length }; }
    }
    return { voucherId: '', antall: 0, melding: 'Filen er lastet opp, men dukket ikke opp i bilagsmottaket innen to minutter.' };
  }
  // 1.9.2: Sletter et dokument fra bilagsmottaket – samme kall som søppelbøtta i Bilagsføring («Slett bilag», ikke rapportert som svindel).
  // Kalles bare etter at regnskapsføreren har trykket «Slett» og bekreftet i Bilagsflyt. Dokumentet må ligge i bilagsmottaket.
  async function slettUtkast(cid, w) {
    const id = String(w && w.voucherId || ''); if (!/^[0-9a-f-]{36}$/i.test(id)) throw new Error('Ugyldig bilags-id.');
    const ko = (await getJ(cid, KO_URL)) || []; if (!ko.some(q => String(q.id) === id)) throw new Error('Bilaget ligger ikke lenger i bilagsmottaket – ingenting er slettet.');
    const r = await x('DELETE', '/api/accounts/journal/entry/entry/deletevoucherwithscam', JSON.stringify({ id, reportAsScam: false, scamReason: null }), hdr(cid, await tok(cid)));
    let j = null; try { j = JSON.parse(r.t || 'null'); } catch (_) {}
    if (r.s === 401 || r.s === 403) throw new Error('Ikke innlogget i PowerOffice Go (HTTP ' + r.s + ')');
    if (r.s !== 200 || (j && j.success === false)) { const f = poFeil(j); throw new Error('PowerOffice slettet ikke bilaget: ' + (f.tekst || f.exception || 'HTTP ' + r.s) + '.'); }
    await sov(1500); const etter = (await getJ(cid, KO_URL)) || [];
    if (etter.some(q => String(q.id) === id)) throw new Error('PowerOffice svarte OK, men bilaget ligger fortsatt i bilagsmottaket.');
    return { slettet: true, voucherId: id };
  }
  // 1.9.4: Alle vedleggene på et bilag i bilagsmottaket (EHF-faktura, vedlagte PDF-er og bilder), samme filer som PowerOffice viser.
  async function vedlegg(cid, w) {
    const v = ((await getJ(cid, '/api/accounts/journal/entry/entry/vouchers?ids=' + encodeURIComponent(String(w && w.voucherId || '')))) || [])[0];
    if (!v) throw new Error('Fant ikke dokumentet i PowerOffice.');
    const rek = { 1: 0, 0: 1, 2: 2, 4: 3 };
    const A = (v.attachments || []).filter(a => !/\.(html?|xml)$/i.test(a.name || '')).sort((a, b) => (rek[a.type] ?? 9) - (rek[b.type] ?? 9)).slice(0, 8);
    const t = await tok(cid); const ut = []; let tot = 0;
    for (const a of A) {
      const r = await fetch('/api/accounts/journal/entry/entry/loadattachment?attachmentId=' + encodeURIComponent(a.id), { headers: hdr(cid, t) });
      if (!r.ok) continue; const mime = (r.headers.get('content-type') || '').split(';')[0];
      if (!/pdf|image\//i.test(mime)) continue;
      const buf = new Uint8Array(await r.arrayBuffer()); tot += buf.length; if (tot > 25 * 1024 * 1024) break;
      let bin = ''; for (let i = 0; i < buf.length; i += 0x8000) bin += String.fromCharCode.apply(null, buf.subarray(i, i + 0x8000));
      ut.push({ navn: a.name || '', type: a.type, mime, data: btoa(bin) });
    }
    return { antall: (v.attachments || []).length, ehf: !!v.isIncomingEHF, filer: ut, sider: (v.pages || []).length };
  }
  async function sider(cid, w) {
    const v = ((await getJ(cid, '/api/accounts/journal/entry/entry/vouchers?ids=' + encodeURIComponent(String(w && w.voucherId || '')))) || [])[0];
    if (!v) throw new Error('Fant ikke dokumentet i PowerOffice.');
    const P = (v.pages || []).slice().sort((a, b) => (a.pageNo || 0) - (b.pageNo || 0));
    const fra = Math.max(0, Number(w.fra) || 0), ut = [];
    const t = await tok(cid);
    for (const p of P.slice(fra, fra + 20)) {
      const r = await fetch('/api/accounts/journal/entry/entry/voucherpageimage?pageId=' + encodeURIComponent(p.id), { headers: hdr(cid, t) });
      if (!r.ok) throw new Error('Kunne ikke hente side ' + ((p.pageNo || 0) + 1) + ' (HTTP ' + r.status + ').');
      const buf = new Uint8Array(await r.arrayBuffer()); let bin = ''; for (let i = 0; i < buf.length; i += 0x8000) bin += String.fromCharCode.apply(null, buf.subarray(i, i + 0x8000));
      ut.push({ side: (p.pageNo || 0) + 1, mime: (r.headers.get('content-type') || 'image/jpeg').split(';')[0], data: btoa(bin) });
    }
    return { antall: P.length, sider: ut };
  }

  // ---------- Utlegg og sammenslåing i bilagsmottaket (1.8.1) ----------
  const KO_URL = '/api/accounts/journal/entry/entry/voucherqueue?' + qs({ createdFromDate: '', createdToDate: '', voucherFromDate: '', voucherToDate: '', voucherDueDateFrom: '', voucherDueDateTo: '', voucherType: '', accountId: '', projectId: '', departmentId: '', description: '', invoiceNo: '' });
  const UTLEGG_TYPE = 14; // bilagstype «Utlegg» i PowerOffice (samme som utlegg registrert av ansatte)
  // Slår sammen dokumentene i bilagsmottaket slik sidebehandleren i Bilagsføring gjør («mergepages»): sidene til hovedbilaget først,
  // deretter sidene til de andre, med sideskift bare på første side. De andre bilagene forsvinner fra køen, sidene blir med i hovedbilaget.
  async function mergeVouchers(cid, w) {
    const hoved = String(w.voucherId || ''), andre = (Array.isArray(w.andre) ? w.andre : []).map(String).filter(i => i && i !== hoved);
    if (!hoved || !andre.length) throw new Error('Mangler bilag å slå sammen.');
    const queue = (await getJ(cid, KO_URL)) || [];
    for (const id of [hoved, ...andre]) if (!queue.some(q => String(q.id) === id)) throw new Error('Et av dokumentene ligger ikke lenger i bilagsmottaket i PowerOffice. Ingenting er endret.');
    const V = (await getJ(cid, '/api/accounts/journal/entry/entry/vouchers?' + [hoved, ...andre].map(i => 'ids=' + encodeURIComponent(i)).join('&'))) || [];
    const vH = V.find(v => String(v.id) === hoved); if (!vH) throw new Error('Fant ikke hovedbilaget i PowerOffice.');
    const sider = [];
    for (const id of [hoved, ...andre]) { const v = V.find(z => String(z.id) === id); if (!v) throw new Error('Fant ikke et av dokumentene i PowerOffice.'); if (v.voucherNo > 0) throw new Error('Et av dokumentene er allerede bokført. Ingenting er endret.');
      for (const p of (v.pages || []).slice().sort((a, b) => (a.pageNo || 0) - (b.pageNo || 0))) sider.push(p.id); }
    if (!sider.length) throw new Error('Dokumentene har ingen sider.');
    const forventet = sider.length;
    await postJ(cid, '/api/accounts/journal/entry/entry/mergepages', { ocr: false, pages: sider.map((id, i) => ({ pageId: id, isBreak: i === 0, isDeleted: false, rotate: 0 })) });
    for (let i = 0; i < 8; i++) {
      await sov(i ? 1200 : 600);
      const q2 = (await getJ(cid, KO_URL)) || [];
      if (andre.some(id => q2.some(q => String(q.id) === id))) continue;
      const nye = q2.filter(q => !queue.some(o => String(o.id) === String(q.id)));
      const kand = [hoved, ...nye.map(n => String(n.id))];
      const L = (await getJ(cid, '/api/accounts/journal/entry/entry/vouchers?' + kand.map(i => 'ids=' + encodeURIComponent(i)).join('&')).catch(() => [])) || [];
      const ny = L.find(v => (v.pages || []).length === forventet);
      if (ny) return { ok: true, voucherId: String(ny.id), sider: forventet, nyId: String(ny.id) !== hoved };
    }
    throw new Error('PowerOffice svarte OK, men sammenslåingen ble ikke funnet ved kontroll. Sjekk bilagsmottaket i PowerOffice.');
  }
  // Gjør et dokument i bilagsmottaket om til et utlegg på en ansatt (bilagstype Utlegg, ansatt = employeeId/partyId), setter kostnadskonto
  // og mva, og sender det videre som PowerOffice gjør («Send til godkjenning»/«Bokfør»). Motkontoen er den ansattes gjeld i PowerOffice.
  async function postUtlegg(cid, w) {
    if (!w || !w.voucherId) throw new Error('Mangler id for bilaget.');
    if (!w.ansattId) throw new Error('Mangler ansatt – velg den ansatte som la ut i Bilagsflyt.');
    const queue = (await getJ(cid, KO_URL)) || [];
    if (!queue.some(q => String(q.id) === String(w.voucherId))) throw new Error('Bilaget ligger ikke lenger i bilagsmottaket – det er allerede sendt videre eller bokført. Ingenting er endret.');
    const v = ((await getJ(cid, '/api/accounts/journal/entry/entry/vouchers?ids=' + encodeURIComponent(w.voucherId))) || [])[0];
    if (!v) throw new Error('Fant ikke bilaget i PowerOffice.');
    if (v.voucherNo > 0) throw new Error('Bilaget har allerede bilagsnummer ' + v.voucherNo + '. Ingenting er endret.');
    const amount = Number(w.amount);
    if (!isFinite(amount) || !amount) throw new Error('Mangler beløp på utlegget.');
    if ((v.currencyCode || 'NOK') !== 'NOK') throw new Error('Bilaget er i ' + v.currencyCode + '. Valutautlegg føres manuelt.');
    const R = await registre(cid);
    const { acc, vat } = kontoOgMva(R, w.konto, w.mva);
    const dato = String(w.date || v.voucherDate || '').slice(0, 10);
    const send = { ...v }; delete send.regional;
    send.voucherType = UTLEGG_TYPE; send.employeeId = Number(w.ansattId); send.supplierId = null; send.customerId = null;
    send.documentNo = send.documentNo || ''; send.voucherDate = dato; send.description = String(w.tekst || v.description || 'Utlegg').slice(0, 200);
    send.cid = null; send.partyBankAccountId = v.voucherType === UTLEGG_TYPE ? v.partyBankAccountId : null;
    const l0 = (v.lines || [])[0] || {};
    send.lines = [{ ...(l0.lineId ? { lineId: l0.lineId } : {}), ...(l0.id ? { id: l0.id } : {}), sortOrder: 0, date: dato, debitAccountId: acc.id, debitVatCodeId: vat.id, creditAccountId: null, creditVatCodeId: null, amount: Math.abs(amount), nativeAmount: Math.abs(amount), currencyCode: 'NOK', description: send.description }];
    send.amount = Math.abs(amount); send.nativeAmount = Math.abs(amount);
    const svar = await postBekreft(cid, '/api/accounts/journal/entry/entry', send, !!w.bekreftMva, false);
    for (let i = 0; i < 6; i++) {
      await sov(i ? 1500 : 700);
      const q2 = (await getJ(cid, KO_URL)) || [];
      if (q2.some(q => String(q.id) === String(w.voucherId))) continue;
      const v2 = ((await getJ(cid, '/api/accounts/journal/entry/entry/vouchers?ids=' + encodeURIComponent(w.voucherId)).catch(() => [])) || [])[0];
      if (v2 && v2.voucherType !== UTLEGG_TYPE) throw new Error('Bilaget ble sendt, men står ikke som utlegg i PowerOffice. Sjekk det i PowerOffice.');
      const no = (v2 && v2.voucherNo > 0) ? v2.voucherNo : ((svar.data && svar.data.voucherNo > 0) ? svar.data.voucherNo : null);
      return { ok: true, voucherNo: no, status: no ? 'bokført' : 'sendt til godkjenning', voucherId: String(w.voucherId), belop: Math.abs(amount), konto: String(w.konto), mva: String(w.mva), ansattId: Number(w.ansattId), voucherType: UTLEGG_TYPE };
    }
    throw new Error('PowerOffice svarte OK, men utlegget ligger fortsatt i bilagsføringen. Sjekk i PowerOffice før du prøver igjen.');
  }

  // Status for bilag som er sendt til godkjenning: er de bokført, og med hvilket bilagsnummer? (bare lesing)
  // items: [{ id, documentNo, amount, date }]. Leter i leverandørreskontroen etter samme fakturanummer og beløp.
  async function voucherStatus(cid, items) {
    const out = []; const list = (items || []).slice(0, 200);
    const sup = (await getJ(cid, '/api/cache/cachedentities/suppliers?language=nb-NO').catch(() => [])) || [];
    for (const it of list) {
      let r = { id: String(it.id), voucherNo: null, status: 'ukjent' };
      try {
        const v = ((await getJ(cid, '/api/accounts/journal/entry/entry/vouchers?ids=' + encodeURIComponent(it.id)).catch(() => [])) || [])[0];
        if (v && v.voucherNo > 0) r = { ...r, voucherNo: v.voucherNo, status: 'bokført' };
        else if (it.documentNo && it.supplierId) {
          const s = sup.find(z => z.id === it.supplierId);
          if (s && s.code) {
            const from = new Date(Date.parse((it.date || today()) + 'T12:00:00') - 60 * 864e5).toISOString().slice(0, 10);
            const q = await x('POST', '/api/reports/detail/supplierledger/livequery', body('supplierLedger', 1, from, today(), 0, s.code, true), hdr(cid, await tok(cid)));
            const rows = q.s === 200 ? ((JSON.parse(q.t).data) || []).filter(z => z.rowStyle === 0 && String(z.documentNo || '') === String(it.documentNo) && cents(Math.abs(z.amount)) === cents(Math.abs(it.amount))) : [];
            if (rows.length) r = { ...r, voucherNo: rows[0].voucherNo, status: 'bokført' };
            else r.status = v ? 'i bilagsføringen' : 'venter på godkjenning';
          }
        } else if (v) r.status = 'i bilagsføringen';
      } catch (e) { r.feil = String(e && e.message || e); }
      out.push(r);
    }
    return out;
  }

  const wrap = f => async (...a) => { try { return { ok: true, result: await f(...a) }; } catch (e) { return { ok: false, error: String(e && e.message || e) }; } };
  window.__vaerd = { v: 36, opprettKonto: wrap(guarded(opprettKonto)), vedlegg: wrap(guarded(vedlegg)), slettUtkast: wrap(guarded(slettUtkast)), matchEtterForing: wrap(guarded(matchEtterForing)), motregn: wrap(guarded(motregn)), lastOpp: wrap(guarded(lastOpp)), sider: wrap(guarded(sider)), postManuell: wrap(guarded(postManuell)), mergeVouchers: wrap(guarded(mergeVouchers)), postUtlegg: wrap(guarded(postUtlegg)), matchTransfer: wrap(guarded(matchTransfer)), postBank: wrap(guarded(postBank)), postBankResk: wrap(guarded(postBankResk)), postInvoice: wrap(guarded(postInvoice)), voucherStatus: wrap(guarded(voucherStatus)), clients: wrap(allowedClients), extract: wrap(guarded(extract)), match: wrap(guarded(match)), setEmail: wrap(guarded(setEmail)), bank: wrap(guarded(bank)), inbox: wrap(guarded(inbox)), guard: wrap(guard) };
})();
