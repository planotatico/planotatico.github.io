/* Central do professor · Plano Tático
   Área só do administrador: acompanhamento estatístico dos alunos.
   Carregada sob demanda pelo app (abrirCentral), usa as funções globais do app: api, syncCfg, CONC, ACC, toast. */
(function(){
  "use strict";
  const DIA = 864e5;
  const E = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;","\"":"&quot;","'":"&#39;"}[c]));
  const iso = d => { const z = new Date(d.getTime() - d.getTimezoneOffset() * 6e4); return z.toISOString().slice(0, 10); };
  const pd = s => { const [y, m, d] = String(s).split("-").map(Number); return new Date(y, (m || 1) - 1, d || 1); };
  const mais = (s, n) => { const x = pd(s); x.setDate(x.getDate() + n); return iso(x); };
  const dif = (a, b) => Math.round((pd(a) - pd(b)) / DIA);
  const ddmm = s => s ? s.slice(8, 10) + "/" + s.slice(5, 7) : "—";
  const dmy = s => s ? s.slice(8, 10) + "/" + s.slice(5, 7) + "/" + s.slice(0, 4) : "—";
  const hh = seg => { const h = (seg || 0) / 3600; return h >= 10 ? Math.round(h) + "h" : (Math.round(h * 10) / 10).toString().replace(".", ",") + "h"; };
  const pct = (a, n) => n ? Math.round(100 * a / n) : null;
  const semana = s => { const x = pd(s), w = (x.getDay() + 6) % 7; x.setDate(x.getDate() - w); return iso(x); };
  const nomeConc = k => { const C = typeof CONC !== "undefined" ? CONC : {}; const c = C[k] || C[String(k).split("-")[0]]; return c ? (c.nome || k) : (k || "sem concurso"); };
  const curtoConc = k => { const n = nomeConc(k); return n.length > 34 ? n.split("·").slice(0, 2).join("·").trim() : n; };
  const nomeMat = (cargo, m) => { const C = typeof CONC !== "undefined" ? CONC : {}, c = C[cargo]; return (c && c.MAT && c.MAT[m]) || m; };
  const TAGS = [["", "Sem etiqueta"], ["contato", "Precisa de contato"], ["acompanhando", "Em acompanhamento"], ["risco", "Risco de desistir"], ["destaque", "Destaque"], ["pausa", "Pausa combinada"]];
  const tagNome = k => (TAGS.find(t => t[0] === k) || ["", k])[1];
  const SIT = {dia: ["Em dia", "ok"], aten: ["Atenção", "warn"], parado: ["Parado", "bad"], novo: ["Não começou", "mut"], semacesso: ["Sem acesso", "mut"]};

  let D = null, HOJE = iso(new Date()), VIS = "geral", FILT = {q: "", conc: "", sit: "", tag: ""}, ORD = {k: "risco", d: -1}, CT = {}, BOX = null, FI = "";

  /* ---------- cálculo ---------- */
  function calcula(us, es){
    const porU = {}; for (const e of es) porU[e.u] = e;
    const out = [];
    for (const u of us){
      if (u.dono) continue;
      const e = porU[u.u] || {days: {}, t: {}, q: {}, pf: {}, met: null, nota: null}, days = e.days || {}, pf = e.pf || {}, met = e.met || u.met || {};
      const cargo = pf.cargo || u.cargo || "";
      const dia = d => days[d] || 0;
      let s7 = 0, s7a = 0, s30 = 0, ativos7 = 0;
      for (let i = 0; i < 7; i++){ const v = dia(mais(HOJE, -i)); s7 += v; if (v >= 1800) ativos7++; s7a += dia(mais(HOJE, -7 - i)); }
      for (let i = 0; i < 30; i++) s30 += dia(mais(HOJE, -i));
      let tot = 0; for (const d in days) tot += days[d] || 0;
      let ult = ""; for (const d in days) if (days[d] >= 600 && d > ult && d <= HOJE) ult = d;
      let feitas = 0, ja = 0, a7 = 0, a30 = 0, late = 0, revHoje = 0, pcts = [], nd = 0; const lateIds = [];
      for (const id in (e.t || {})){
        const [f, j, d48, d7, d30, p, n] = e.t[id];
        if (j){ ja++; continue; }
        feitas++; if (f > ult) ult = f > HOJE ? ult : f;
        if (f > mais(HOJE, -7)) a7++; if (f > mais(HOJE, -30)) a30++;
        if (typeof p === "number") pcts.push(p); if (n) nd++;
        const r48 = mais(f, 2), r7 = mais(r48, 7), r30 = mais(r7, 30), prox = !d48 ? r48 : !d7 ? r7 : !d30 ? r30 : null;
        if (prox && prox < HOJE){ late++; lateIds.push([id, prox, !d48 ? "48h" : !d7 ? "7 dias" : "30 dias"]); } else if (prox === HOJE) revHoje++;
      }
      let q30 = 0, q30a = 0, q7 = 0; const qm = {};
      for (const d in (e.q || {})){ if (d <= mais(HOJE, -30)) continue; for (const [m, ac, er] of e.q[d]){ q30 += ac + er; q30a += ac; if (d > mais(HOJE, -7)) q7 += ac + er; const o = (qm[m] = qm[m] || [0, 0]); o[0] += ac + er; o[1] += ac; } }
      const nd7 = (pf.dias || []).length ? (() => { let n = 0; for (let i = 0; i < 7; i++) if (pf.dias.includes(pd(mais(HOJE, -i)).getDay())) n++; return n; })() : 5;
      const metaH7 = (pf.horas || met.hd || 4) * nd7 * 3600;
      const acs = u.acessos || {}, ac = acs[cargo] || Object.values(acs).sort((x, y) => (y.ate || 0) - (x.ate || 0))[0] || null;
      const temAcesso = !!(ac && ac.ativo), venceEm = ac && ac.ativo ? Math.ceil((ac.ate - Date.now()) / DIA) : null;
      const semEstudo = ult ? dif(HOJE, ult) : null, criadoDias = u.criado ? Math.floor((Date.now() - u.criado) / DIA) : null;
      let sit;
      if (!ult && !feitas) sit = "novo";
      else if (semEstudo >= 7) sit = "parado";
      else if (semEstudo >= 3 || late >= 5 || (metaH7 && s7 < metaH7 * 0.5)) sit = "aten";
      else sit = "dia";
      const motivos = [];
      if (semEstudo != null && semEstudo >= 3) motivos.push(`${semEstudo} dias sem estudar`);
      if (!ult && !feitas) motivos.push(criadoDias != null ? `cadastrado há ${criadoDias} dia${criadoDias === 1 ? "" : "s"} e ainda não estudou` : "ainda não estudou");
      if (late >= 3) motivos.push(`${late} revisões atrasadas`);
      if (metaH7 && s7 < metaH7 * 0.5 && ult && semEstudo < 3) motivos.push(`só ${hh(s7)} de ${hh(metaH7)} na semana`);
      if (venceEm != null && venceEm <= 7) motivos.push(`acesso vence em ${venceEm} dia${venceEm === 1 ? "" : "s"}`);
      const risco = (sit === "parado" ? 300 : sit === "aten" ? 200 : sit === "novo" ? 100 : 0) + Math.min(99, (semEstudo || 0) * 5 + late * 2);
      out.push({u: u.u, nome: u.nome || u.u, email: u.email || u.u, wa: u.wa && u.wa.n ? u.wa.n : "", criado: u.criado, cargo, pf, met, e,
        s7, s7a, s30, tot, ativos7, metaH7, ult, semEstudo, feitas, ja, a7, a30, total: met.total || 0, late, lateIds, revHoje,
        acerto: pct(q30a, q30), q30, q7, qm, notaAula: pcts.length ? Math.round(pcts.reduce((a, b) => a + b, 0) / pcts.length) : null, nd,
        seq: met.seq || 0, temAcesso, venceEm, ac, acessos: acs, sit, motivos, risco, nota: e.nota || null, sessoes: u.sessoes || 0});
    }
    return out;
  }

  /* ---------- peças visuais ---------- */
  function barras(vals, rot, o){
    o = o || {}; const max = Math.max(o.meta || 0, ...vals, o.min || 0) || 1, fmt = o.fmt || (v => v);
    const meta = o.meta ? `<div class="cpMeta" style="bottom:${100 * o.meta / max}%"><span>${E(o.metaRot || "meta")}</span></div>` : "";
    return `<div class="cpBars${o.compacto ? " cmp" : ""}" role="img" aria-label="${E(o.aria || "")}">${meta}${vals.map((v, i) => `<div class="cpB" tabindex="0"><i style="height:${v ? Math.max(2, 100 * v / max) : 0}%"${o.cor && o.cor(i, v) ? ` class="${o.cor(i, v)}"` : ""}></i><span class="cpTip">${E(rot[i])}: <b>${E(fmt(v))}</b></span></div>`).join("")}</div>
      <div class="cpEixo"><span>${E(rot[0] || "")}</span><span>${E(rot[Math.floor(rot.length / 2)] || "")}</span><span>${E(rot[rot.length - 1] || "")}</span></div>`;
  }
  function hbar(lista, fmt){
    const max = Math.max(1, ...lista.map(x => x[1]));
    return `<div class="cpH">${lista.map(([k, v, extra]) => `<div class="cpHr"><span class="cpHk">${E(k)}</span><span class="cpHt"><i style="width:${100 * v / max}%"></i></span><span class="cpHv">${E(fmt ? fmt(v, extra) : v)}</span></div>`).join("")}</div>`;
  }
  const tile = (rot, val, sub, cls) => `<div class="cpT${cls ? " " + cls : ""}"><span>${E(rot)}</span><b>${val}</b>${sub ? `<small>${sub}</small>` : ""}</div>`;
  const pill = s => `<span class="cpP ${SIT[s][1]}">${SIT[s][0]}</span>`;
  const delta = (a, b) => { if (!b) return a ? "semana anterior sem estudo" : "igual à semana anterior"; if (b < 3600 || a > b * 5) return "semana anterior: " + hh(b); const p = Math.round(100 * (a - b) / b); return (p >= 0 ? "▲ " : "▼ ") + Math.abs(p) + "% vs. semana anterior"; };

  /* ---------- visão geral ---------- */
  function vGeral(L){
    const n = L.length, at7 = L.filter(x => x.s7 >= 1800).length, h7 = L.reduce((a, x) => a + x.s7, 0), h7a = L.reduce((a, x) => a + x.s7a, 0);
    const a7 = L.reduce((a, x) => a + x.a7, 0), q30 = L.reduce((a, x) => a + x.q30, 0), q30a = L.reduce((a, x) => a + (x.acerto != null ? x.acerto * x.q30 / 100 : 0), 0);
    const aten = L.filter(x => x.sit === "aten" || x.sit === "parado");
    const ativosDia = [], rotD = [];
    for (let i = 29; i >= 0; i--){ const d = mais(HOJE, -i); rotD.push(ddmm(d)); ativosDia.push(L.filter(x => (x.e.days || {})[d] >= 1800).length); }
    const sem = [], rotS = []; const w0 = semana(HOJE);
    for (let i = 11; i >= 0; i--){ const w = mais(w0, -7 * i); rotS.push("sem. " + ddmm(w)); let s = 0; for (const x of L) for (let k = 0; k < 7; k++) s += (x.e.days || {})[mais(w, k)] || 0; sem.push(Math.round(s / 360) / 10); }
    const pc = {}; for (const x of L){ const k = x.cargo || ""; pc[k] = (pc[k] || 0) + 1; }
    const porConc = Object.entries(pc).sort((a, b) => b[1] - a[1]).map(([k, v]) => [curtoConc(k), v]);
    const sits = ["dia", "aten", "parado", "novo"].map(s => [SIT[s][0], L.filter(x => x.sit === s).length, s]);
    const top = L.slice().sort((a, b) => b.s7 - a.s7).slice(0, 5).filter(x => x.s7 > 0);
    return `<div class="cpTiles">
        ${tile("Alunos", n, `${L.filter(x => x.temAcesso).length} com acesso ativo`)}
        ${tile("Estudaram na semana", at7, `${pct(at7, n) ?? 0}% da turma (30 min ou mais)`)}
        ${tile("Horas da turma (7 dias)", hh(h7), delta(h7, h7a))}
        ${tile("Aulas concluídas (7 dias)", a7, `média de ${(n ? a7 / n : 0).toFixed(1).replace(".", ",")} por aluno`)}
        ${tile("Acerto em questões (30 dias)", q30 ? Math.round(100 * q30a / q30) + "%" : "—", q30 ? `${q30} ${q30 === 1 ? "questão resolvida" : "questões resolvidas"}` : "nenhuma questão lançada")}
        ${tile("Precisam de atenção", aten.length, aten.length ? "veja a lista abaixo" : "ninguém agora", aten.length ? "alerta" : "")}
      </div>
      <div class="cpGrid">
        <section class="cpCard"><h3>Alunos que estudaram por dia</h3><p class="cpSub">Últimos 30 dias · 30 minutos ou mais no cronômetro</p>${barras(ativosDia, rotD, {aria: "Alunos ativos por dia", fmt: v => v + " aluno" + (v === 1 ? "" : "s")})}</section>
        <section class="cpCard"><h3>Horas estudadas pela turma</h3><p class="cpSub">Por semana · últimas 12 semanas</p>${barras(sem, rotS, {aria: "Horas da turma por semana", fmt: v => String(v).replace(".", ",") + "h"})}</section>
        <section class="cpCard"><h3>Situação da turma</h3><p class="cpSub">Calculada pelos últimos 7 dias</p>${hbar(sits.map(([k, v]) => [k, v]), v => v + " aluno" + (v === 1 ? "" : "s"))}
          <p class="cpLeg"><b>Em dia</b>: estudou nos últimos 2 dias e está perto da meta. <b>Atenção</b>: 3 a 6 dias parado, 5 ou mais revisões atrasadas ou menos da metade da meta de horas. <b>Parado</b>: 7 dias ou mais sem estudar.</p></section>
        <section class="cpCard"><h3>Alunos por concurso</h3><p class="cpSub">Concurso escolhido no diagnóstico</p>${hbar(porConc, v => v)}</section>
      </div>
      <section class="cpCard"><h3>Precisam de atenção</h3><p class="cpSub">Ordenado do caso mais urgente para o menos urgente</p>
        ${aten.length ? `<div class="cpLista">${aten.sort((a, b) => b.risco - a.risco).map(x => `<button class="cpLi" data-ficha="${E(x.u)}"><span><b>${E(x.nome)}</b> ${pill(x.sit)}${x.nota && x.nota.tag ? ` <span class="cpTag">${E(tagNome(x.nota.tag))}</span>` : ""}<small>${E(curtoConc(x.cargo))}</small></span><span class="cpMot">${E(x.motivos.join(" · ") || "abaixo da meta")}</span></button>`).join("")}</div>` : `<p class="cpVazio">Ninguém parado ou atrasado agora.</p>`}
      </section>
      ${top.length ? `<section class="cpCard"><h3>Quem mais estudou na semana</h3>${hbar(top.map(x => [x.nome, x.s7]), v => hh(v))}</section>` : ""}`;
  }

  /* ---------- lista de alunos ---------- */
  const COLS = [
    ["nome", "Aluno", x => x.nome], ["cargo", "Concurso", x => nomeConc(x.cargo)], ["risco", "Situação", x => x.risco],
    ["ult", "Último estudo", x => x.ult || ""], ["s7", "Horas 7 dias", x => x.s7], ["s30", "Horas 30 dias", x => x.s30],
    ["feitas", "Aulas", x => x.total ? x.feitas / x.total : x.feitas], ["late", "Rev. atrasadas", x => x.late],
    ["acerto", "Acerto 30 dias", x => x.acerto == null ? -1 : x.acerto], ["seq", "Sequência", x => x.seq], ["venceEm", "Acesso", x => x.venceEm == null ? -1 : x.venceEm]];
  function filtra(L){
    const q = FILT.q.trim().toLowerCase();
    return L.filter(x => (!q || (x.nome + " " + x.email).toLowerCase().includes(q)) && (!FILT.conc || x.cargo === FILT.conc) && (!FILT.sit || x.sit === FILT.sit) && (!FILT.tag || ((x.nota && x.nota.tag) || "") === (FILT.tag === "-" ? "" : FILT.tag)));
  }
  function vAlunos(L){
    const concs = [...new Set(L.map(x => x.cargo))].sort((a, b) => nomeConc(a).localeCompare(nomeConc(b)));
    const col = COLS.find(c => c[0] === ORD.k) || COLS[2];
    const R = filtra(L).sort((a, b) => { const va = col[2](a), vb = col[2](b); return (va > vb ? 1 : va < vb ? -1 : 0) * ORD.d; });
    return `<div class="cpFiltros">
        <input type="search" id="cpBusca" placeholder="Buscar por nome ou e-mail" value="${E(FILT.q)}" aria-label="Buscar aluno">
        <select id="cpConc" aria-label="Filtrar por concurso"><option value="">Todos os concursos</option>${concs.map(c => `<option value="${E(c)}"${FILT.conc === c ? " selected" : ""}>${E(curtoConc(c))}</option>`).join("")}</select>
        <select id="cpSit" aria-label="Filtrar por situação"><option value="">Todas as situações</option>${Object.keys(SIT).filter(k => k !== "semacesso").map(k => `<option value="${k}"${FILT.sit === k ? " selected" : ""}>${SIT[k][0]}</option>`).join("")}</select>
        <select id="cpTagF" aria-label="Filtrar por etiqueta"><option value="">Todas as etiquetas</option><option value="-"${FILT.tag === "-" ? " selected" : ""}>Sem etiqueta</option>${TAGS.slice(1).map(([k, n]) => `<option value="${k}"${FILT.tag === k ? " selected" : ""}>${n}</option>`).join("")}</select>
        <span class="cpConta">${R.length} de ${L.length}</span>
      </div>
      <div class="cpTab"><table><thead><tr>${COLS.map(([k, n]) => `<th><button data-ord="${k}" aria-label="Ordenar por ${n}">${n}${ORD.k === k ? (ORD.d > 0 ? " ▲" : " ▼") : ""}</button></th>`).join("")}</tr></thead><tbody>
      ${R.map(x => `<tr data-ficha="${E(x.u)}" tabindex="0">
        <td><b>${E(x.nome)}</b><small>${E(x.email)}</small>${x.nota && x.nota.tag ? `<span class="cpTag">${E(tagNome(x.nota.tag))}</span>` : ""}</td>
        <td>${E(curtoConc(x.cargo))}</td>
        <td>${pill(x.sit)}</td>
        <td>${x.ult ? ddmm(x.ult) + `<small>${x.semEstudo === 0 ? "hoje" : x.semEstudo === 1 ? "ontem" : "há " + x.semEstudo + " dias"}</small>` : "—"}</td>
        <td>${hh(x.s7)}<small>meta ${hh(x.metaH7)}</small><span class="cpMini"><i style="width:${Math.min(100, x.metaH7 ? 100 * x.s7 / x.metaH7 : 0)}%"></i></span></td>
        <td>${hh(x.s30)}</td>
        <td>${x.feitas}${x.total ? `/${x.total}<small>${pct(x.feitas, x.total)}%${x.ja ? ` · +${x.ja} já estudadas` : ""}</small>` : ""}</td>
        <td class="${x.late >= 5 ? "cpRuim" : ""}">${x.late}</td>
        <td>${x.acerto == null ? "—" : x.acerto + "%<small>" + x.q30 + " questões</small>"}</td>
        <td>${x.seq ? x.seq + " dia" + (x.seq === 1 ? "" : "s") : "—"}</td>
        <td>${x.temAcesso ? (x.venceEm > 3650 ? "vitalício" : `${x.venceEm} dia${x.venceEm === 1 ? "" : "s"}<small>até ${new Date(x.ac.ate).toLocaleDateString("pt-BR")}</small>`) : `<span class="cpRuim">sem acesso</span>`}</td></tr>`).join("") || `<tr><td colspan="${COLS.length}" class="cpVazio">Nenhum aluno com esses filtros.</td></tr>`}
      </tbody></table></div>`;
  }

  /* ---------- ficha do aluno ---------- */
  async function aulasDe(cargo){
    if (CT[cargo]) return CT[cargo];
    const c = syncCfg(), R = {};
    try { const r = await api({acao: "conteudo", t: c.t, c: cargo}); if (r.ok && r.x){ CT[cargo] = R; for (const row of (r.x.T || [])) R[row[0]] = row; for (const row of (r.x.TE || [])) R[row[0]] = R[row[0]] || row; } } catch(e){}
    return R;
  }
  async function ficha(u){
    const x = D.L.find(y => y.u === u); if (!x) return;
    const ov = BOX.querySelector("#cpFicha"); ov.classList.add("on"); ov.scrollTop = 0;
    FI = u; const T = await aulasDe(x.cargo); if (FI !== u || !ov.classList.contains("on")) return; // fechou ou abriu outro aluno enquanto carregava
    const dias = [], rot = []; for (let i = 59; i >= 0; i--){ const d = mais(HOJE, -i); rot.push(ddmm(d)); dias.push(Math.round(((x.e.days || {})[d] || 0) / 360) / 10); }
    const metaDia = (x.pf.horas || x.met.hd || 4);
    const sa = [], rs = [], w0 = semana(HOJE);
    for (let i = 11; i >= 0; i--){ const w = mais(w0, -7 * i), w1 = mais(w, 7); rs.push("sem. " + ddmm(w)); sa.push(Object.values(x.e.t || {}).filter(v => !v[1] && v[0] >= w && v[0] < w1).length); }
    const pm = {}; for (const id in T){ const r = T[id]; const o = (pm[r[1]] = pm[r[1]] || [0, 0, 0]); o[1]++; const v = (x.e.t || {})[id]; if (v){ if (v[1]) o[2]++; else o[0]++; } }
    const mats = Object.keys(pm).length ? Object.entries(pm) : Object.entries(x.met.pm || {}).map(([m, v]) => [m, [v[0], v[1], 0]]);
    const qm = Object.entries(x.qm).sort((a, b) => b[1][0] - a[1][0]);
    const lates = x.lateIds.sort((a, b) => a[1] < b[1] ? -1 : 1);
    const ate = x.ac && x.ac.ate ? new Date(x.ac.ate).toLocaleDateString("pt-BR") : "";
    const diasProva = x.pf.prova ? dif(x.pf.prova, HOJE) : null;
    const pn = x.nome.split(" ")[0];
    const msgWa = encodeURIComponent(x.sit === "parado" || x.sit === "aten" ? `Oi, ${pn}! Aqui é o Jean, do Plano Tático. Vi que você está há uns dias sem estudar no plano. Está tudo bem? Posso te ajudar a reorganizar a rotina?` : `Oi, ${pn}! Aqui é o Jean, do Plano Tático. Passando para ver como estão os estudos. Precisa de alguma coisa?`);
    const n = x.nota || {};
    ov.innerHTML = `<div class="cpFi">
      <div class="cpFiTop"><button class="btn small ghost" id="cpVolta">← Voltar</button><span class="cpConta">${pill(x.sit)}</span></div>
      <h2>${E(x.nome)}</h2>
      <p class="cpSub">${E(nomeConc(x.cargo))}${x.pf.plat ? " · plataforma " + E(PLATS[x.pf.plat] || x.pf.plat) : ""}${diasProva != null ? ` · prova em ${dmy(x.pf.prova)}${diasProva >= 0 ? ` (${diasProva === 0 ? "é hoje" : diasProva === 1 ? "falta 1 dia" : `faltam ${diasProva} dias`})` : ""}` : ""}</p>
      <p class="cpSub">${E(x.email)}${x.wa ? " · WhatsApp " + E(x.wa) : ""} · cadastrado em ${x.criado ? new Date(x.criado).toLocaleDateString("pt-BR") : "—"} · ${x.sessoes} aparelho${x.sessoes === 1 ? "" : "s"} conectado${x.sessoes === 1 ? "" : "s"}</p>
      ${x.motivos.length ? `<div class="cpAlerta">${E(x.motivos.join(" · "))}</div>` : ""}
      <div class="row cpAc">
        ${x.wa ? `<a class="btn small" href="https://wa.me/${E(x.wa)}?text=${msgWa}" target="_blank" rel="noopener">Chamar no WhatsApp</a>` : ""}
        <a class="btn small ghost" href="mailto:${E(x.email)}?subject=${encodeURIComponent("Plano Tático")}">Enviar e-mail</a>
      </div>
      <div class="cpTiles">
        ${tile("Horas 7 dias", hh(x.s7), `meta ${hh(x.metaH7)} · ${delta(x.s7, x.s7a)}`)}
        ${tile("Horas 30 dias", hh(x.s30), `total no plano: ${hh(x.tot)}`)}
        ${tile("Aulas concluídas", x.feitas + (x.total ? "/" + x.total : ""), `${x.a7} nos últimos 7 dias${x.ja ? ` · ${x.ja} já estudadas antes` : ""}`)}
        ${tile("Revisões atrasadas", x.late, x.revHoje ? `${x.revHoje} para hoje` : "nenhuma para hoje", x.late >= 5 ? "alerta" : "")}
        ${tile("Acerto em questões", x.acerto == null ? "—" : x.acerto + "%", x.q30 ? `${x.q30} ${x.q30 === 1 ? "questão" : "questões"} em 30 dias` : "nenhuma lançada")}
        ${tile("Sequência", x.seq + " dia" + (x.seq === 1 ? "" : "s"), x.ult ? "último estudo " + dmy(x.ult) : "ainda não estudou")}
      </div>
      <section class="cpCard"><h3>Horas por dia</h3><p class="cpSub">Últimos 60 dias · linha = meta diária de ${metaDia}h</p>${barras(dias, rot, {meta: metaDia, metaRot: "meta " + metaDia + "h", aria: "Horas estudadas por dia", fmt: v => String(v).replace(".", ",") + "h", cor: (i, v) => v >= metaDia ? "bom" : ""})}</section>
      <section class="cpCard"><h3>Aulas concluídas por semana</h3><p class="cpSub">Últimas 12 semanas</p>${barras(sa, rs, {aria: "Aulas por semana", fmt: v => v + " aula" + (v === 1 ? "" : "s")})}</section>
      <div class="cpGrid">
        <section class="cpCard"><h3>Progresso por matéria</h3><p class="cpSub">Aulas concluídas do total do plano</p>
          ${mats.length ? `<div class="cpH">${mats.map(([m, [f, t, j]]) => `<div class="cpHr"><span class="cpHk">${E(nomeMat(x.cargo, m))}</span><span class="cpHt"><i style="width:${t ? 100 * f / t : 0}%"></i>${j ? `<i class="ja" style="width:${100 * j / t}%"></i>` : ""}</span><span class="cpHv">${f}/${t}</span></div>`).join("")}</div>${x.ja ? `<p class="cpLeg">A parte clara da barra são as aulas que o aluno marcou como já estudadas antes do plano.</p>` : ""}` : `<p class="cpVazio">Sem dados ainda.</p>`}</section>
        <section class="cpCard"><h3>Questões por matéria</h3><p class="cpSub">Últimos 30 dias</p>
          ${qm.length ? `<div class="cpH">${qm.map(([m, [t, a]]) => `<div class="cpHr"><span class="cpHk">${E(nomeMat(x.cargo, m))}</span><span class="cpHt"><i class="${pct(a, t) < 60 ? "ruim" : pct(a, t) >= 80 ? "bom" : ""}" style="width:${pct(a, t)}%"></i></span><span class="cpHv">${pct(a, t)}% · ${t}</span></div>`).join("")}</div>` : `<p class="cpVazio">Nenhuma questão lançada nos últimos 30 dias.</p>`}</section>
      </div>
      <section class="cpCard"><h3>Assuntos com mais erros</h3><p class="cpSub">Nas questões táticas do app (certo ou errado)</p>
        ${(x.met.qf || []).length ? `<div class="cpH">${x.met.qf.map(([m, t, tx, n]) => `<div class="cpHr"><span class="cpHk">${E(nomeMat(x.cargo, m))} · ${E(t)}</span><span class="cpHt"><i class="ruim" style="width:${tx}%"></i></span><span class="cpHv">${tx}% de erro · ${n}</span></div>`).join("")}</div>` : `<p class="cpVazio">Ainda sem questões táticas respondidas.</p>`}</section>
      <section class="cpCard"><h3>Revisões atrasadas</h3>
        ${lates.length ? `<div class="cpRevs">${lates.slice(0, 40).map(([id, d, tipo]) => { const r = T[id]; return `<div><span>${r ? `<b>${E(nomeMat(x.cargo, r[1]))}</b> · ${E(r[2])} · ${E(r[3])}` : E(id)}</span><small>rev. ${tipo} · venceu ${ddmm(d)} (${dif(HOJE, d)} dia${dif(HOJE, d) === 1 ? "" : "s"})</small></div>`; }).join("")}${lates.length > 40 ? `<p class="cpLeg">e mais ${lates.length - 40}.</p>` : ""}</div>` : `<p class="cpVazio">Nenhuma revisão atrasada.</p>`}</section>
      <section class="cpCard"><h3>Suas anotações sobre ${E(pn)}</h3><p class="cpSub">Só você vê. O aluno não tem acesso.</p>
        <label class="f">Etiqueta<select id="cpTag">${TAGS.map(([k, nm]) => `<option value="${k}"${(n.tag || "") === k ? " selected" : ""}>${nm}</option>`).join("")}</select></label>
        <label class="f">Anotações<textarea id="cpNota" rows="4" placeholder="Ex.: conversei em 17/12, vai retomar na segunda; dificuldade em Penal.">${E(n.txt || "")}</textarea></label>
        <div class="row"><button class="btn small" id="cpSalva">Salvar anotação</button>${n.em ? `<span class="cpSub">última alteração ${new Date(n.em).toLocaleString("pt-BR")}</span>` : ""}</div></section>
      <section class="cpCard"><h3>Acesso</h3>
        <p class="cpSub">${Object.keys(x.acessos).length ? Object.entries(x.acessos).map(([c, a]) => `${E(curtoConc(c))}: ${a.ativo ? "ativo até " + new Date(a.ate).toLocaleDateString("pt-BR") : "vencido"}${a.status ? " (" + E(a.status) + ")" : ""}`).join("<br>") : "Nenhum acesso registrado."}</p>
        <div class="row">${[30, 90, 365].map(d => `<button class="btn small ghost" data-lib="${d}">${x.temAcesso ? "Estender" : "Liberar"} ${d} dias</button>`).join("")}</div>
        <p class="cpLeg">Libera o curso ${E(curtoConc(x.cargo))} como cortesia, somando ao prazo atual.</p></section>
    </div>`;
    ov.querySelector("#cpVolta").onclick = () => { ov.classList.remove("on"); ov.innerHTML = ""; };
    ov.querySelector("#cpSalva").onclick = async ev => { const b = ev.target; b.disabled = true;
      try { const r = await api({acao: "admin_nota", t: syncCfg().t, u: x.u, txt: ov.querySelector("#cpNota").value, tag: ov.querySelector("#cpTag").value});
        if (r.ok){ x.nota = r.nota.txt || r.nota.tag ? r.nota : null; x.e.nota = x.nota; toast("Anotação salva"); pinta(); } else toast(r.erro || "Não foi possível salvar. Tente de novo"); } catch(e){ toast("Sem conexão"); }
      b.disabled = false; };
    ov.querySelectorAll("[data-lib]").forEach(b => b.onclick = async () => {
      const dd = Number(b.dataset.lib); if (!confirm(`${x.temAcesso ? "Estender" : "Liberar"} ${curtoConc(x.cargo)} para ${x.nome} por ${dd} dias?`)) return; b.disabled = true;
      try { const r = await api({acao: "admin_liberar", t: syncCfg().t, email: x.email, curso: x.cargo, dias: dd}); toast(r.ok ? "Acesso atualizado" : (r.erro || "Erro")); if (r.ok){ await carrega(); ficha(u); } } catch(e){ toast("Sem conexão"); b.disabled = false; } });
  }

  /* ---------- planilha ---------- */
  function csv(L){
    const cab = ["Nome", "E-mail", "WhatsApp", "Concurso", "Situação", "Etiqueta", "Último estudo", "Dias sem estudar", "Horas 7 dias", "Meta horas 7 dias", "Horas 30 dias", "Horas total", "Aulas concluídas", "Aulas do plano", "Já estudadas antes", "Aulas 7 dias", "Revisões atrasadas", "Questões 30 dias", "Acerto 30 dias (%)", "Sequência (dias)", "Acesso até", "Cadastro", "Anotações"];
    const h = s => (Math.round((s || 0) / 36) / 100).toString().replace(".", ",");
    const linhas = L.map(x => [x.nome, x.email, x.wa, nomeConc(x.cargo), SIT[x.sit][0], x.nota ? tagNome(x.nota.tag || "") : "", dmy(x.ult), x.semEstudo ?? "", h(x.s7), h(x.metaH7), h(x.s30), h(x.tot), x.feitas, x.total || "", x.ja, x.a7, x.late, x.q30, x.acerto ?? "", x.seq, x.ac && x.ac.ate ? new Date(x.ac.ate).toLocaleDateString("pt-BR") : "", x.criado ? new Date(x.criado).toLocaleDateString("pt-BR") : "", x.nota ? x.nota.txt || "" : ""]);
    const q = v => { const s = String(v ?? ""); return /[;"\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
    const txt = "\ufeff" + [cab, ...linhas].map(l => l.map(q).join(";")).join("\r\n");
    const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([txt], {type: "text/csv;charset=utf-8"})); a.download = `alunos-plano-tatico-${HOJE}.csv`; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500);
  }

  /* ---------- montagem ---------- */
  function pinta(){
    if (!D) return;
    const corpo = BOX.querySelector("#cpCorpo");
    BOX.querySelectorAll("[data-vis]").forEach(b => b.setAttribute("aria-selected", b.dataset.vis === VIS ? "true" : "false"));
    corpo.innerHTML = VIS === "geral" ? vGeral(D.L) : vAlunos(D.L);
    corpo.querySelectorAll("[data-ficha]").forEach(el => { el.onclick = () => ficha(el.dataset.ficha); el.onkeydown = ev => { if (ev.key === "Enter") ficha(el.dataset.ficha); }; });
    corpo.querySelectorAll("[data-ord]").forEach(b => b.onclick = ev => { ev.stopPropagation(); const k = b.dataset.ord; ORD = {k, d: ORD.k === k ? -ORD.d : (k === "nome" || k === "cargo" ? 1 : -1)}; pinta(); });
    const bu = corpo.querySelector("#cpBusca"); if (bu) bu.oninput = () => { FILT.q = bu.value; const p = bu.selectionStart; pinta(); const n = BOX.querySelector("#cpBusca"); n.focus(); n.setSelectionRange(p, p); };
    [["#cpConc", "conc"], ["#cpSit", "sit"], ["#cpTagF", "tag"]].forEach(([s, k]) => { const el = corpo.querySelector(s); if (el) el.onchange = () => { FILT[k] = el.value; pinta(); }; });
  }
  async function carrega(){
    const c = syncCfg(); const st = BOX.querySelector("#cpEst"); st.textContent = "Atualizando…";
    try {
      const [a, b] = await Promise.all([api({acao: "admin_usuarios", t: c.t}), api({acao: "admin_estat", t: c.t})]);
      if (!a.ok || !b.ok) throw new Error((a.ok ? b : a).erro || "Erro");
      HOJE = b.hoje || iso(new Date()); D = {L: calcula(a.usuarios || [], b.lista || [])};
      st.textContent = "Atualizado às " + new Date().toLocaleTimeString("pt-BR", {hour: "2-digit", minute: "2-digit"});
      pinta();
    } catch(e){ st.textContent = ""; BOX.querySelector("#cpCorpo").innerHTML = `<div class="cpAlerta">Não consegui carregar os alunos: ${E(e.message || "sem conexão")}.</div>`; }
  }
  function abrir(){
    const c = syncCfg && syncCfg(); if (!c || typeof ACC === "undefined" || !ACC.dono) return;
    if (!BOX){
      BOX = document.createElement("div"); BOX.id = "central"; BOX.setAttribute("role", "dialog"); BOX.setAttribute("aria-modal", "true"); BOX.setAttribute("aria-label", "Central do professor");
      BOX.innerHTML = `<div class="cpWrap">
        <header class="cpTopo"><div><span class="cpKick">Plano Tático · só o administrador vê</span><h1>Central do professor</h1></div>
          <div class="cpTopoAc"><span id="cpEst" class="cpSub"></span><button class="btn small ghost" id="cpAtu">Atualizar</button><button class="btn small ghost" id="cpCsv">Baixar planilha</button><button class="btn small" id="cpFecha" aria-label="Fechar a Central do professor">Fechar</button></div></header>
        <nav class="cpAbas" role="tablist"><button role="tab" data-vis="geral">Visão geral</button><button role="tab" data-vis="alunos">Alunos</button></nav>
        <div id="cpCorpo"><p class="cpSub">Carregando…</p></div></div><div id="cpFicha"></div>`;
      document.body.appendChild(BOX);
      BOX.querySelector("#cpFecha").onclick = fechar;
      BOX.querySelector("#cpAtu").onclick = carrega;
      BOX.querySelector("#cpCsv").onclick = () => D && csv(VIS === "alunos" ? filtra(D.L) : D.L);
      BOX.querySelectorAll("[data-vis]").forEach(b => b.onclick = () => { VIS = b.dataset.vis; pinta(); BOX.scrollTop = 0; });
      document.addEventListener("keydown", ev => { if (ev.key === "Escape" && BOX.classList.contains("on")){ const f = BOX.querySelector("#cpFicha"); if (f.classList.contains("on")){ f.classList.remove("on"); f.innerHTML = ""; } else fechar(); } });
    }
    BOX.classList.add("on"); document.documentElement.classList.add("cpAberto");
    try { history.replaceState(null, "", "#professor"); } catch(e){}
    carrega();
  }
  function fechar(){ BOX.classList.remove("on"); document.documentElement.classList.remove("cpAberto"); const f = BOX.querySelector("#cpFicha"); f.classList.remove("on"); f.innerHTML = ""; try { if (location.hash === "#professor") history.replaceState(null, "", location.pathname + location.search); } catch(e){} }

  /* estilos */
  const css = document.createElement("style");
  css.textContent = `
#central{position:fixed;inset:0;z-index:2147483000;background:var(--bg);color:var(--ink);overflow:auto;display:none;-webkit-overflow-scrolling:touch}
#central.on{display:block}html.cpAberto,html.cpAberto body{overflow:hidden}
#central .cpWrap{max-width:1240px;margin:0 auto;padding:18px 18px 60px}
#central h1{margin:2px 0 0;font-size:26px}#central h2{margin:6px 0 4px;font-size:24px;text-transform:none;letter-spacing:0}
#central h3{margin:0 0 2px;font-size:16px;text-transform:none;letter-spacing:0}
.cpKick{font-size:11px;font-weight:800;letter-spacing:.12em;text-transform:uppercase;color:var(--gold)}
.cpTopo{display:flex;justify-content:space-between;align-items:flex-end;gap:12px;flex-wrap:wrap;padding-bottom:12px;border-bottom:1px solid var(--line)}
.cpTopoAc{display:flex;gap:8px;align-items:center;flex-wrap:wrap}
.cpSub{color:var(--muted);font-size:13px;margin:2px 0 10px}
.cpAbas{display:flex;gap:6px;margin:14px 0}
.cpAbas button{border:1px solid var(--line);background:var(--surface);color:var(--ink);border-radius:999px;padding:8px 16px;font:inherit;font-weight:700;cursor:pointer}
.cpAbas button[aria-selected=true]{background:var(--gold);border-color:var(--gold);color:#111}
.cpTiles{display:grid;grid-template-columns:repeat(auto-fill,minmax(170px,1fr));gap:10px;margin:0 0 14px}
.cpT{background:var(--surface);border:1px solid var(--line);border-radius:14px;padding:12px 14px;display:grid;gap:2px}
.cpT span{font-size:12px;color:var(--muted);font-weight:700}.cpT b{font-size:26px;line-height:1.15}.cpT small{font-size:12px;color:var(--muted)}
.cpT.alerta{border-color:#c2410c}.cpT.alerta b{color:#c2410c}
.cpGrid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,460px),1fr));gap:14px}
.cpCard{background:var(--surface);border:1px solid var(--line);border-radius:16px;padding:16px;margin:0 0 14px;min-width:0}
.cpBars{position:relative;display:flex;align-items:flex-end;gap:2px;height:150px;padding-top:6px;border-bottom:1px solid var(--line)}
.cpBars.cmp{height:90px}
.cpB{flex:1;height:100%;display:flex;align-items:flex-end;position:relative;outline:none;min-width:0}
.cpB i{display:block;width:100%;background:var(--gold);border-radius:4px 4px 0 0;opacity:.85}
.cpB i.bom{opacity:1;background:#15803d}
.cpB:hover i,.cpB:focus i{opacity:1;outline:2px solid var(--ink);outline-offset:-2px}
.cpTip{display:none;position:absolute;bottom:100%;left:50%;transform:translateX(-50%);background:var(--ink);color:var(--surface);font-size:12px;padding:4px 8px;border-radius:6px;white-space:nowrap;z-index:2;margin-bottom:4px;pointer-events:none}
.cpB:hover .cpTip,.cpB:focus .cpTip{display:block}
.cpB:first-child .cpTip{left:0;transform:none}.cpB:last-child .cpTip{left:auto;right:0;transform:none}
.cpMeta{position:absolute;left:0;right:0;border-top:2px dashed var(--muted);z-index:1;pointer-events:none}
.cpMeta span{position:absolute;right:0;top:-18px;font-size:11px;color:var(--muted);background:var(--surface);padding:0 4px}
.cpEixo{display:flex;justify-content:space-between;font-size:11px;color:var(--muted);margin-top:4px}
.cpH{display:grid;gap:8px}
.cpHr{display:grid;grid-template-columns:minmax(90px,38%) 1fr auto;gap:10px;align-items:center;font-size:13px}
.cpHk{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.cpHt{height:12px;background:color-mix(in srgb,var(--line) 60%,transparent);border-radius:99px;overflow:hidden;display:flex}
.cpHt i{display:block;height:100%;background:var(--gold);border-radius:99px}.cpHt i.ja{background:color-mix(in srgb,var(--gold) 40%,transparent);border-radius:0 99px 99px 0}
.cpHt i.bom{background:#15803d}.cpHt i.ruim{background:#c2410c}
.cpHv{font-weight:700;white-space:nowrap}
.cpLeg{font-size:12px;color:var(--muted);margin:10px 0 0}
.cpP{display:inline-block;font-size:11px;font-weight:800;padding:2px 9px;border-radius:99px;white-space:nowrap}
.cpP.ok{background:color-mix(in srgb,#15803d 18%,transparent);color:#15803d}
.cpP.warn{background:color-mix(in srgb,#b45309 20%,transparent);color:#b45309}
.cpP.bad{background:color-mix(in srgb,#c2410c 20%,transparent);color:#c2410c}
.cpP.mut{background:color-mix(in srgb,var(--muted) 18%,transparent);color:var(--muted)}
html[data-tema=escuro] .cpP.ok,html.dark .cpP.ok{color:#4ade80}
.cpTag{display:inline-block;font-size:11px;font-weight:700;padding:1px 8px;border-radius:99px;border:1px solid var(--gold);margin-left:4px}
.cpLista{display:grid;gap:6px}
.cpLi{display:flex;justify-content:space-between;gap:12px;align-items:center;text-align:left;width:100%;background:transparent;border:1px solid var(--line);border-radius:12px;padding:10px 12px;color:var(--ink);font:inherit;cursor:pointer;flex-wrap:wrap}
.cpLi:hover,.cpLi:focus{border-color:var(--gold)}
.cpLi small{display:block;color:var(--muted);font-size:12px}.cpMot{font-size:13px;color:var(--muted)}
.cpVazio{color:var(--muted);font-size:14px;padding:8px 0}
.cpFiltros{display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin:0 0 10px}
.cpFiltros input,.cpFiltros select{font:inherit;padding:8px 10px;border-radius:10px;border:1px solid var(--line);background:var(--surface);color:var(--ink);min-height:40px}
.cpFiltros input{flex:1;min-width:200px}
.cpConta{font-size:13px;color:var(--muted);margin-left:auto}
.cpTab{overflow:auto;border:1px solid var(--line);border-radius:14px;background:var(--surface)}
.cpTab table{border-collapse:collapse;width:100%;min-width:1100px;font-size:13px}
.cpTab th{position:sticky;top:0;background:var(--surface);text-align:left;border-bottom:1px solid var(--line);padding:0;z-index:1}
.cpTab th button{all:unset;cursor:pointer;display:block;padding:10px;font-weight:800;font-size:12px;white-space:nowrap}
.cpTab td{padding:9px 10px;border-bottom:1px solid var(--line);vertical-align:top}
.cpTab td small{display:block;color:var(--muted);font-size:11px}
.cpTab tbody tr{cursor:pointer}.cpTab tbody tr:hover,.cpTab tbody tr:focus{background:color-mix(in srgb,var(--gold) 8%,transparent);outline:none}
.cpRuim{color:#c2410c;font-weight:800}
.cpMini{display:block;height:4px;width:70px;background:var(--line);border-radius:9px;margin-top:4px;overflow:hidden}.cpMini i{display:block;height:100%;background:var(--gold)}
#cpFicha{display:none;position:fixed;inset:0;background:var(--bg);overflow:auto;z-index:3}
#cpFicha.on{display:block}
.cpFi{max-width:1000px;margin:0 auto;padding:16px 18px 70px}
.cpFiTop{display:flex;justify-content:space-between;align-items:center}
.cpAlerta{border:1px solid #c2410c;background:color-mix(in srgb,#c2410c 10%,transparent);border-radius:12px;padding:10px 12px;margin:8px 0 12px;font-size:14px}
.cpAc{margin:0 0 14px;gap:8px;flex-wrap:wrap}
.cpRevs{display:grid;gap:6px}.cpRevs div{display:flex;justify-content:space-between;gap:10px;border-bottom:1px solid var(--line);padding:6px 0;font-size:13px;flex-wrap:wrap}.cpRevs small{color:#c2410c;font-weight:700}
#central .f{display:grid;gap:4px;margin:0 0 10px;font-size:13px;font-weight:700}
#central .f select,#central .f textarea{font:inherit;font-weight:400;padding:8px 10px;border-radius:10px;border:1px solid var(--line);background:var(--bg);color:var(--ink)}
@media (max-width:640px){#central .cpWrap{padding:12px 12px 60px}#central h1{font-size:21px}.cpT b{font-size:22px}.cpTiles{grid-template-columns:1fr 1fr}.cpHr{grid-template-columns:minmax(80px,40%) 1fr auto}}
@media print{#central{position:static;overflow:visible}}`;
  document.head.appendChild(css);
  window.CentralProf = {abrir, fechar};
})();
