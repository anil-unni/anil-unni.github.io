(() => {
  const EMAIL = "anilunni@outlook.com";
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const fine = matchMedia("(pointer: fine)").matches;
  const NS = "http://www.w3.org/2000/svg";
  const lerp = (a, b, t) => a + (b - a) * t;
  const body = document.body;

  /* ---------------- Intro ---------------- */
  const reveal = () => requestAnimationFrame(() => body.classList.add("ready"));
  const skip = document.documentElement.classList.contains("skip");
  if (skip) {
    reveal();
  } else {
    const count = document.getElementById("count");
    const line = document.getElementById("bar-line");
    const start = performance.now(), dur = 1500;
    const step = (t) => {
      const p = Math.min((t - start) / dur, 1);
      const e = 1 - Math.pow(1 - p, 3);
      count.textContent = String(Math.round(e * 100)).padStart(3, "0");
      line.style.width = e * 100 + "%";
      if (p < 1) return requestAnimationFrame(step);
      setTimeout(() => {
        body.classList.add("loaded");
        setTimeout(reveal, 350);
        try { sessionStorage.setItem("au-intro", "1"); } catch {}
      }, 180);
    };
    requestAnimationFrame(step);
  }

  /* ---------------- Clock ---------------- */
  const fmt = new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit", hour12: false, timeZone: "Asia/Kolkata" });
  const tick = () => document.querySelectorAll("[data-clock]").forEach((el) => (el.textContent = fmt.format(new Date())));
  tick(); setInterval(tick, 15000);

  /* ---------------- Cursor ---------------- */
  const mouse = { x: innerWidth / 2, y: innerHeight / 2 };
  if (fine && !reduce) {
    const ring = document.querySelector(".cursor"), dot = document.querySelector(".cursor-dot");
    const pos = { x: mouse.x, y: mouse.y };
    addEventListener("pointermove", (e) => {
      mouse.x = e.clientX; mouse.y = e.clientY;
      body.classList.add("has-cursor");
      dot.style.transform = `translate(${mouse.x}px,${mouse.y}px)`;
    }, { passive: true });
    document.addEventListener("pointerleave", () => body.classList.remove("has-cursor"));
    const loop = () => {
      pos.x = lerp(pos.x, mouse.x, 0.18); pos.y = lerp(pos.y, mouse.y, 0.18);
      ring.style.transform = `translate(${pos.x}px,${pos.y}px)`;
      requestAnimationFrame(loop);
    };
    loop();
    document.addEventListener("pointerover", (e) => {
      body.classList.toggle("cursor-hover", !!e.target.closest("a,button,select,input,textarea,.node:not(.hub)"));
    });

    // Magnetic
    document.querySelectorAll("[data-magnetic]").forEach((m) => {
      m.addEventListener("pointermove", (e) => {
        const r = m.getBoundingClientRect();
        const x = e.clientX - r.left - r.width / 2, y = e.clientY - r.top - r.height / 2;
        m.style.transform = `translate(${x * 0.25}px,${y * 0.35}px)`;
      });
      m.addEventListener("pointerleave", () => {
        m.style.transition = "transform .7s cubic-bezier(.16,1,.3,1)";
        m.style.transform = "";
        setTimeout(() => (m.style.transition = ""), 700);
      });
    });
  }

  /* ---------------- Scramble ---------------- */
  const GLYPHS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789/—_";
  document.querySelectorAll("[data-scramble]").forEach((el) => {
    const final = el.textContent;
    let raf, running = false;
    el.addEventListener("pointerenter", () => {
      if (reduce || running) return;
      running = true;
      const t0 = performance.now();
      const run = (t) => {
        const p = (t - t0) / 550;
        el.textContent = final.split("").map((c, i) =>
          c === " " || i / final.length < p ? c : GLYPHS[(Math.random() * GLYPHS.length) | 0]
        ).join("");
        if (p < 1) raf = requestAnimationFrame(run);
        else { el.textContent = final; running = false; }
      };
      raf = requestAnimationFrame(run);
    });
  });

  /* ---------------- System map ---------------- */
  const svg = document.getElementById("map");
  const stage = document.getElementById("map-stage");
  const desc = document.getElementById("map-desc");
  const routedEl = document.getElementById("routed");
  const HUB = { x: 320, y: 260 };
  const nodes = [
    { id: "inventory",   label: "INVENTORY",   x: 110, y: 82,  d: "Multi-warehouse stock with live valuation." },
    { id: "procurement", label: "PROCUREMENT", x: 320, y: 46,  d: "Requisition to payment, with vendor scorecards." },
    { id: "finance",     label: "FINANCE",     x: 530, y: 82,  d: "P&L, balance sheet and cash flow in seconds." },
    { id: "crm",         label: "CRM",         x: 590, y: 260, d: "Sales pipelines wired straight into operations." },
    { id: "reports",     label: "REPORTS",     x: 530, y: 438, d: "KPI dashboards, from summary to transaction." },
    { id: "hr",          label: "HR · PAYROLL",x: 320, y: 474, d: "Attendance, payroll and statutory compliance." },
    { id: "logistics",   label: "LOGISTICS",   x: 110, y: 438, d: "Courier and shipment integrations, end to end." },
    { id: "sops",        label: "SOPS",        x: 50,  y: 260, d: "200+ procedures digitised and audit-ready." },
  ];
  const TITLES = { inventory: "Inventory", procurement: "Procurement", finance: "Finance", crm: "CRM", reports: "Reports", hr: "HR & Payroll", logistics: "Logistics", sops: "SOPs" };
  const byId = Object.fromEntries(nodes.map((n) => [n.id, n]));
  const el = (tag, attrs = {}, parent) => {
    const e = document.createElementNS(NS, tag);
    for (const k in attrs) e.setAttribute(k, attrs[k]);
    parent && parent.appendChild(e);
    return e;
  };
  const route = (a, b) => {
    if (a.x === b.x || a.y === b.y) return `M${a.x},${a.y} L${b.x},${b.y}`;
    const r = 20, sx = Math.sign(b.x - a.x), sy = Math.sign(b.y - a.y);
    return `M${a.x},${a.y} H${b.x - sx * r} Q${b.x},${a.y} ${b.x},${a.y + sy * r} V${b.y}`;
  };

  // dot grid
  const grid = el("g", { class: "grid" }, svg);
  for (let x = 20; x <= 620; x += 30) for (let y = 20; y <= 500; y += 30) el("circle", { cx: x, cy: y, r: 0.9 }, grid);
  el("circle", { class: "halo", cx: HUB.x, cy: HUB.y, r: 170 }, svg);

  const edgesG = el("g", {}, svg), packetsG = el("g", {}, svg), nodesG = el("g", {}, svg);
  const edges = [];
  const addEdge = (from, to, delay) => {
    const p = el("path", { class: "edge", d: route(from, to) }, edgesG);
    const len = p.getTotalLength();
    p.style.setProperty("--len", len);
    p.style.animationDelay = `${delay}s`;
    const e = { path: p, d: p.getAttribute("d"), len, from, to };
    edges.push(e);
    return e;
  };
  nodes.forEach((n, i) => (n.edges = [addEdge(HUB, n, 0.2 + i * 0.07)]));
  [["procurement", "inventory"], ["procurement", "finance"], ["finance", "reports"], ["logistics", "inventory"], ["hr", "reports"], ["hr", "logistics"]]
    .forEach(([a, b], i) => {
      const e = addEdge(byId[a], byId[b], 0.9 + i * 0.08);
      byId[a].edges.push(e); byId[b].edges.push(e);
    });

  let descTimer;
  const setDesc = (html) => {
    clearTimeout(descTimer);
    desc.classList.add("out");
    descTimer = setTimeout(() => {
      desc.innerHTML = html;
      desc.classList.remove("out"); desc.classList.add("in-start");
      void desc.offsetWidth;
      desc.classList.remove("in-start");
    }, 260);
  };

  nodes.forEach((n, i) => {
    const g = el("g", { class: "node", tabindex: "0", role: "button", "aria-label": `${n.label}: ${n.d}` }, nodesG);
    g.style.transitionDelay = `${0.6 + i * 0.07}s`;
    const b = el("g", { class: "body" }, g);
    const w = n.label.length * 7.4 + 40;
    el("rect", { x: n.x - w / 2, y: n.y - 16, width: w, height: 32, rx: 16 }, b);
    n.pip = el("circle", { class: "pip", cx: n.x - w / 2 + 15, cy: n.y, r: 3 }, b);
    const t = el("text", { x: n.x + 7, y: n.y + 3.8, "text-anchor": "middle" }, b);
    t.textContent = n.label;
    n.g = g;
    const on = () => {
      g.classList.add("on");
      n.edges.forEach((e) => e.path.classList.add("hot"));
      setDesc(`<b>${TITLES[n.id]}</b>${n.d}`);
      n.burst = true;
    };
    const off = () => {
      g.classList.remove("on");
      n.edges.forEach((e) => e.path.classList.remove("hot"));
      n.burst = false;
    };
    g.addEventListener("pointerenter", on); g.addEventListener("pointerleave", off);
    g.addEventListener("focus", on); g.addEventListener("blur", off);
  });
  setTimeout(() => nodes.forEach((n) => (n.g.style.transitionDelay = "0s")), 2600);

  const hub = el("g", { class: "node hub" }, nodesG);
  hub.style.transitionDelay = ".3s";
  el("circle", { class: "orbit", cx: HUB.x, cy: HUB.y, r: 62 }, hub);
  el("circle", { class: "orbit o2", cx: HUB.x, cy: HUB.y, r: 62 }, hub);
  const ring = el("circle", { class: "ring", cx: HUB.x, cy: HUB.y, r: 42 }, hub);
  el("circle", { class: "core", cx: HUB.x, cy: HUB.y, r: 42 }, hub);
  const ht = el("text", { x: HUB.x, y: HUB.y + 9, "text-anchor": "middle" }, hub);
  ht.textContent = "AU";

  // packets with trails
  let routed = 0;
  const TRAIL = 46;
  const packets = [];
  const spawn = (edge, dir) => {
    const e = edge || edges[(Math.random() * edges.length) | 0];
    const d = dir || (Math.random() < 0.5 ? 1 : -1);
    const trail = el("path", { class: "trail", d: e.d, "stroke-dasharray": `0 ${e.len * 2}` }, packetsG);
    const head = el("circle", { class: "head", r: 3.2 }, packetsG);
    packets.push({ e, dir: d, s: 0, v: 70 + Math.random() * 60, trail, head });
  };
  const pulseHub = () => ring.animate && ring.animate([{ r: 42, opacity: .9 }, { r: 82, opacity: 0 }], { duration: 1000, easing: "cubic-bezier(.16,1,.3,1)" });
  const blink = (pt) => {
    const n = nodes.find((n) => n.x === pt.x && n.y === pt.y);
    if (!n) return;
    n.g.classList.add("blink");
    setTimeout(() => n.g.classList.remove("blink"), 300);
  };

  // tilt
  const tilt = { x: 0, y: 0 };
  let last = 0, acc = 0, burstAcc = 0;
  const frame = (now) => {
    const dt = Math.min((now - last) / 1000, 0.05); last = now;
    acc += dt; burstAcc += dt;
    if (acc > 0.26 && packets.length < 18) { acc = 0; spawn(); }
    if (burstAcc > 0.22) {
      burstAcc = 0;
      const hot = nodes.find((n) => n.burst);
      if (hot && packets.length < 26) spawn(hot.edges[(Math.random() * hot.edges.length) | 0], Math.random() < 0.5 ? 1 : -1);
    }
    for (let i = packets.length - 1; i >= 0; i--) {
      const p = packets[i];
      p.s += p.v * dt;
      const L = p.e.len;
      const pos = p.dir === 1 ? p.s : L - p.s;
      const pt = p.e.path.getPointAtLength(Math.min(Math.max(pos, 0), L));
      p.head.setAttribute("cx", pt.x); p.head.setAttribute("cy", pt.y);
      const a = p.dir === 1 ? Math.max(0, pos - TRAIL) : Math.min(L, pos);
      const b = p.dir === 1 ? Math.max(0, pos) : Math.min(L, pos + TRAIL);
      p.trail.setAttribute("stroke-dasharray", `${Math.max(0, b - a)} ${L * 2}`);
      p.trail.setAttribute("stroke-dashoffset", -a);
      if (p.s >= L) {
        const dest = p.dir === 1 ? p.e.to : p.e.from;
        if (dest === HUB) pulseHub(); else blink(dest);
        routed += 1; routedEl.textContent = String(routed).padStart(5, "0");
        p.trail.remove(); p.head.remove(); packets.splice(i, 1);
      }
    }
    if (fine) {
      const r = stage.getBoundingClientRect();
      const tx = ((mouse.x - (r.left + r.width / 2)) / innerWidth) * 10;
      const ty = ((mouse.y - (r.top + r.height / 2)) / innerHeight) * -10;
      tilt.x = lerp(tilt.x, ty, 0.06); tilt.y = lerp(tilt.y, tx, 0.06);
      stage.style.transform = `rotateX(${tilt.x.toFixed(2)}deg) rotateY(${tilt.y.toFixed(2)}deg)`;
    }
    requestAnimationFrame(frame);
  };
  routedEl.textContent = "00000";
  if (!reduce) setTimeout(() => requestAnimationFrame((t) => { last = t; frame(t); }), skip ? 1200 : 2600);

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
    body.classList.add("open");
    if (location.hash !== "#contact") history.replaceState(null, "", "#contact");
    setTimeout(() => sheet.querySelector("#name").focus({ preventScroll: true }), 700);
  };
  const close = () => {
    body.classList.remove("open");
    history.replaceState(null, "", location.pathname);
    lastFocus?.focus?.();
  };
  document.querySelectorAll("[data-open]").forEach((b) => b.addEventListener("click", open));
  document.querySelectorAll("[data-close]").forEach((b) => b.addEventListener("click", close));
  addEventListener("keydown", (e) => {
    if (!body.classList.contains("open")) return;
    if (e.key === "Escape") close();
    if (e.key === "Tab") {
      const f = [...sheet.querySelectorAll("a,button,input,select,textarea")];
      const first = f[0], lastEl = f[f.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); lastEl.focus(); }
      else if (!e.shiftKey && document.activeElement === lastEl) { e.preventDefault(); first.focus(); }
    }
  });
  if (location.hash === "#contact") setTimeout(open, skip ? 600 : 2300);

  const form = document.getElementById("contact-form");
  const rules = {
    name: (v) => v.trim().length > 1 || "Please enter your name.",
    email: (v) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.trim()) || "Please enter a valid email.",
    message: (v) => v.trim().length >= 10 || "A few more words, please.",
  };
  const check = (n) => {
    const input = form.elements[n], r = rules[n](input.value), field = input.closest(".field");
    field.classList.toggle("invalid", r !== true);
    field.classList.toggle("has-err", r !== true);
    field.querySelector(".err").textContent = r === true ? "" : r;
    return r === true;
  };
  Object.keys(rules).forEach((n) => form.elements[n].addEventListener("blur", () => form.elements[n].value && check(n)));
  form.addEventListener("submit", (e) => {
    e.preventDefault();
    if (!Object.keys(rules).map(check).every(Boolean)) { form.querySelector(".invalid input, .invalid textarea")?.focus(); return; }
    const f = form.elements;
    const subject = `${f.topic.value} — ${f.name.value.trim()}`;
    const bodyText = `${f.message.value.trim()}\n\n—\n${f.name.value.trim()}\n${f.email.value.trim()}`;
    location.href = `mailto:${EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(bodyText)}`;
    say("Opening your email app");
  });
})();
