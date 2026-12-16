(() => {
  const EMAIL = "anilunni@outlook.com";
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const NS = "http://www.w3.org/2000/svg";

  requestAnimationFrame(() => requestAnimationFrame(() => document.body.classList.add("ready")));

  // Mumbai clock
  const fmt = new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit", hour12: false, timeZone: "Asia/Kolkata" });
  const tick = () => document.querySelectorAll("[data-clock]").forEach((el) => (el.textContent = fmt.format(new Date())));
  tick(); setInterval(tick, 15000);

  /* ---------------- System map ---------------- */
  const svg = document.getElementById("map");
  const desc = document.getElementById("map-desc");
  const routedEl = document.getElementById("routed");
  const HUB = { x: 320, y: 260 };
  const nodes = [
    { id: "inventory",   label: "Inventory",   x: 110, y: 80,  d: "Multi-warehouse stock with live valuation" },
    { id: "procurement", label: "Procurement", x: 320, y: 50,  d: "Requisition to payment, with vendor scorecards" },
    { id: "finance",     label: "Finance",     x: 530, y: 80,  d: "P&L, balance sheet and cash flow in seconds" },
    { id: "crm",         label: "CRM",         x: 580, y: 260, d: "Sales pipelines wired into operations" },
    { id: "reports",     label: "Reports",     x: 530, y: 440, d: "KPI dashboards, from summary to transaction" },
    { id: "hr",          label: "HR & Payroll",x: 320, y: 470, d: "Attendance, payroll and statutory compliance" },
    { id: "logistics",   label: "Logistics",   x: 110, y: 440, d: "Courier and shipment integrations" },
    { id: "sops",        label: "SOPs",        x: 60,  y: 260, d: "200+ procedures digitised and audit-ready" },
  ];
  const byId = Object.fromEntries(nodes.map((n) => [n.id, n]));
  const el = (tag, attrs = {}, parent) => {
    const e = document.createElementNS(NS, tag);
    for (const k in attrs) e.setAttribute(k, attrs[k]);
    parent && parent.appendChild(e);
    return e;
  };

  // orthogonal path with rounded corner: horizontal first, then vertical
  const route = (a, b) => {
    if (a.x === b.x || a.y === b.y) return `M${a.x},${a.y} L${b.x},${b.y}`;
    const r = 18, sx = Math.sign(b.x - a.x), sy = Math.sign(b.y - a.y);
    return `M${a.x},${a.y} H${b.x - sx * r} Q${b.x},${a.y} ${b.x},${a.y + sy * r} V${b.y}`;
  };

  // faint grid
  const grid = el("g", { class: "grid" }, svg);
  for (let x = 40; x <= 600; x += 70) el("line", { x1: x, y1: 10, x2: x, y2: 510 }, grid);
  for (let y = 20; y <= 500; y += 70) el("line", { x1: 10, y1: y, x2: 630, y2: y }, grid);

  const edgesG = el("g", {}, svg);
  const packetsG = el("g", {}, svg);
  const nodesG = el("g", {}, svg);

  const edges = [];
  const addEdge = (from, to, delay) => {
    const p = el("path", { class: "edge", d: route(from, to) }, edgesG);
    const len = p.getTotalLength();
    p.style.setProperty("--len", len);
    p.style.animationDelay = `${delay}s`;
    edges.push({ path: p, len, from, to });
    return edges[edges.length - 1];
  };
  nodes.forEach((n, i) => (n.edges = [addEdge(HUB, n, 0.25 + i * 0.06)]));
  [["procurement", "inventory"], ["procurement", "finance"], ["finance", "reports"], ["logistics", "inventory"], ["hr", "reports"]]
    .forEach(([a, b], i) => {
      const e = addEdge(byId[a], byId[b], 0.8 + i * 0.08);
      byId[a].edges.push(e); byId[b].edges.push(e);
    });

  // nodes
  nodes.forEach((n, i) => {
    const g = el("g", { class: "node", tabindex: "0", "aria-label": `${n.label}: ${n.d}` }, nodesG);
    g.style.transitionDelay = `${0.5 + i * 0.07}s`;
    const w = n.label.length * 7.6 + 26;
    el("rect", { x: n.x - w / 2, y: n.y - 15, width: w, height: 30, rx: 15 }, g);
    const t = el("text", { x: n.x, y: n.y + 4, "text-anchor": "middle" }, g);
    t.textContent = n.label;
    n.g = g;
    const on = () => {
      g.classList.add("on");
      n.edges.forEach((e) => e.path.classList.add("hot"));
      desc.style.opacity = 0;
      setTimeout(() => { desc.textContent = `${n.label}: ${n.d}`; desc.style.opacity = 1; }, 120);
    };
    const off = () => {
      g.classList.remove("on");
      n.edges.forEach((e) => e.path.classList.remove("hot"));
    };
    g.addEventListener("pointerenter", on); g.addEventListener("pointerleave", off);
    g.addEventListener("focus", on); g.addEventListener("blur", off);
    setTimeout(() => (g.style.transitionDelay = "0s"), 2000);
  });

  // hub
  const hub = el("g", { class: "node hub" }, nodesG);
  hub.style.transitionDelay = ".2s";
  const ring = el("circle", { class: "ring", cx: HUB.x, cy: HUB.y, r: 40 }, hub);
  el("circle", { class: "core", cx: HUB.x, cy: HUB.y, r: 40 }, hub);
  const ht = el("text", { x: HUB.x, y: HUB.y + 8, "text-anchor": "middle" }, hub);
  ht.textContent = "AU";

  // packets
  let routed = 18420 + Math.floor(Math.random() * 900);
  routedEl.textContent = routed.toLocaleString("en-IN");
  const packets = [];
  const spawn = () => {
    const e = edges[Math.floor(Math.random() * edges.length)];
    const dir = Math.random() < 0.5 ? 1 : -1;
    const sq = el("rect", { class: "packet", width: 6, height: 6, x: -3, y: -3, rx: 1 }, packetsG);
    packets.push({ e, dir, t: 0, speed: 0.12 + Math.random() * 0.1, sq });
  };
  const pulseHub = () => {
    if (!ring.animate) return;
    ring.animate([{ r: 40, opacity: .8 }, { r: 70, opacity: 0 }], { duration: 900, easing: "cubic-bezier(.16,1,.3,1)" });
  };
  const blink = (pt) => {
    const n = nodes.find((n) => n.x === pt.x && n.y === pt.y);
    if (!n) return;
    n.g.classList.add("blink");
    setTimeout(() => n.g.classList.remove("blink"), 260);
  };

  let last = performance.now(), acc = 0;
  const loop = (now) => {
    const dt = Math.min((now - last) / 1000, 0.05); last = now;
    acc += dt;
    if (acc > 0.32 && packets.length < 22) { acc = 0; spawn(); }
    for (let i = packets.length - 1; i >= 0; i--) {
      const p = packets[i];
      p.t += (p.speed * dt * 300) / p.e.len * 1.6;
      const k = p.dir === 1 ? p.t : 1 - p.t;
      const pt = p.e.path.getPointAtLength(Math.min(Math.max(k, 0), 1) * p.e.len);
      p.sq.setAttribute("transform", `translate(${pt.x},${pt.y})`);
      if (p.t >= 1) {
        const dest = p.dir === 1 ? p.e.to : p.e.from;
        if (dest === HUB) pulseHub(); else blink(dest);
        routed += 1; routedEl.textContent = routed.toLocaleString("en-IN");
        p.sq.remove(); packets.splice(i, 1);
      }
    }
    requestAnimationFrame(loop);
  };
  if (!reduce) setTimeout(() => requestAnimationFrame((t) => { last = t; loop(t); }), 1400);

  /* ---------------- UI ---------------- */
  const toast = document.querySelector(".toast");
  let tt;
  const say = (m) => { toast.textContent = m; toast.classList.add("show"); clearTimeout(tt); tt = setTimeout(() => toast.classList.remove("show"), 2000); };
  document.querySelectorAll("[data-copy]").forEach((b) =>
    b.addEventListener("click", async () => {
      try { await navigator.clipboard.writeText(b.dataset.copy); say("Email copied"); } catch { say(b.dataset.copy); }
    })
  );

  const sheet = document.getElementById("contact");
  let lastFocus;
  const open = () => {
    lastFocus = document.activeElement;
    document.body.classList.add("open");
    if (location.hash !== "#contact") history.replaceState(null, "", "#contact");
    setTimeout(() => sheet.querySelector("#name").focus({ preventScroll: true }), 400);
  };
  const close = () => {
    document.body.classList.remove("open");
    history.replaceState(null, "", location.pathname);
    lastFocus?.focus?.();
  };
  document.querySelectorAll("[data-open]").forEach((b) => b.addEventListener("click", open));
  document.querySelectorAll("[data-close]").forEach((b) => b.addEventListener("click", close));
  addEventListener("keydown", (e) => {
    if (!document.body.classList.contains("open")) return;
    if (e.key === "Escape") close();
    if (e.key === "Tab") {
      const f = [...sheet.querySelectorAll("button,input,select,textarea")];
      const first = f[0], lastEl = f[f.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); lastEl.focus(); }
      else if (!e.shiftKey && document.activeElement === lastEl) { e.preventDefault(); first.focus(); }
    }
  });
  if (location.hash === "#contact") setTimeout(open, 700);

  const form = document.getElementById("contact-form");
  const rules = {
    name: (v) => v.trim().length > 1 || "Please enter your name.",
    email: (v) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.trim()) || "Please enter a valid email.",
    message: (v) => v.trim().length >= 10 || "A few more words, please.",
  };
  const check = (n) => {
    const input = form.elements[n], r = rules[n](input.value), field = input.closest(".field");
    field.classList.toggle("invalid", r !== true);
    field.querySelector(".err").textContent = r === true ? "" : r;
    return r === true;
  };
  Object.keys(rules).forEach((n) => form.elements[n].addEventListener("blur", () => form.elements[n].value && check(n)));
  form.addEventListener("submit", (e) => {
    e.preventDefault();
    if (!Object.keys(rules).map(check).every(Boolean)) { form.querySelector(".invalid input, .invalid textarea")?.focus(); return; }
    const f = form.elements;
    const subject = `${f.topic.value} — ${f.name.value.trim()}`;
    const body = `${f.message.value.trim()}\n\n—\n${f.name.value.trim()}\n${f.email.value.trim()}`;
    location.href = `mailto:${EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
    say("Opening your email app");
  });
})();
