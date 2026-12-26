(() => {
  const $ = (s, root = document) => root.querySelector(s);
  const list = $("#posts"), state = $("#state"), more = $("#more"), fresh = $("#fresh"), toast = $(".toast"), main = $("#composer");
  const store = { get: (k) => { try { return localStorage.getItem(k) || ""; } catch { return ""; } }, set: (k, v) => { try { v ? localStorage.setItem(k, v) : localStorage.removeItem(k); } catch {} } };
  let next = null, isOwner = false, newest = 0, timer;

  // Owner mode: open feed.html#owner and enter the key once on this device.
  const signIn = () => {
    if (location.hash !== "#owner") return;
    history.replaceState(null, "", location.pathname);
    const box = document.createElement("form");
    box.className = "composer";
    box.innerHTML = '<label class="sr" for="o-key">Owner key</label><input id="o-key" type="password" autocomplete="current-password" placeholder="Owner key" /><div class="composer-foot"><button class="post-btn" type="submit">Sign in</button></div>';
    box.addEventListener("submit", (e) => { e.preventDefault(); store.set("feed-key", $("input", box).value.trim()); location.reload(); });
    main.before(box);
    $("input", box).focus();
  };

  const say = (m) => { toast.textContent = m; toast.classList.add("show"); clearTimeout(timer); timer = setTimeout(() => toast.classList.remove("show"), 2600); };
  const api = async (query, body) => {
    const headers = {}, key = store.get("feed-key");
    if (key) headers["x-owner-key"] = key;
    if (body) headers["content-type"] = "application/json";
    let r, data;
    try {
      r = await fetch(`/api/feed${query}`, { method: body ? "POST" : "GET", headers, body: body && JSON.stringify(body) });
      data = await r.json();
    } catch { throw new Error("Couldn't reach the feed. Please try again."); }
    if (r.status === 403 && key && !body) { store.set("feed-key", ""); }
    if (!r.ok) throw new Error(data.error);
    return data;
  };

  const ago = (ts) => {
    const s = Math.max(0, (Date.now() - ts) / 1000);
    if (s < 60) return "now";
    if (s < 3600) return `${Math.floor(s / 60)}m`;
    if (s < 86400) return `${Math.floor(s / 3600)}h`;
    if (s < 604800) return `${Math.floor(s / 86400)}d`;
    return new Date(ts).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
  };
  // User content only ever goes in as text, never as HTML.
  const make = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const act = (label, run) => {
    const b = make("button", "", label); b.type = "button";
    b.addEventListener("click", async () => { b.disabled = true; try { await run(b); } catch (e) { say(e.message); } b.disabled = false; });
    return b;
  };

  const wire = (form, parent, done) => {
    const { name, text } = form.elements, count = $(".count", form), err = $(".form-err", form), btn = $(".post-btn", form);
    const sync = () => {
      const left = 280 - [...text.value.trim()].length;
      count.textContent = left; count.classList.toggle("low", left < 20);
      btn.disabled = left < 0 || !text.value.trim() || (!isOwner && !name.value.trim());
      text.style.height = "auto"; text.style.height = `${text.scrollHeight}px`;
    };
    name.value = store.get("feed-name"); name.hidden = isOwner;
    form.sync = () => { name.hidden = isOwner; sync(); };
    form.addEventListener("input", () => { err.textContent = ""; sync(); });
    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      if (btn.disabled) return;
      btn.disabled = true; err.textContent = "";
      try {
        const { post } = await api("", { action: "post", name: name.value, text: text.value, parent });
        if (!isOwner) store.set("feed-name", post.name);
        text.value = "";
        done(post);
      } catch (x) { err.textContent = x.message; }
      sync();
    });
    sync();
  };

  const render = (p, isReply = false) => {
    const el = make("article", `post${p.hidden ? " hidden-post" : ""}`);
    const face = make("span", `avatar${p.owner ? " me" : ""}`, p.owner ? "AU" : [...p.name][0].toUpperCase());
    face.setAttribute("aria-hidden", "true");
    face.style.setProperty("--h", [...p.name].reduce((n, c) => (n * 31 + c.codePointAt(0)) % 360, 7));
    const body = make("div", "post-body"), who = make("p", "who");
    who.append(make("b", "", p.name));
    if (p.owner) who.append(make("span", "badge mono", "Author"));
    const time = make("time", "", ago(p.ts)); time.dateTime = new Date(p.ts).toISOString(); time.title = new Date(p.ts).toLocaleString();
    who.append(time);
    if (p.hidden) who.append(make("span", "badge mono", "Hidden by reports"));
    const acts = make("div", "acts"), replies = make("div", "replies");

    const like = act("", async () => { Object.assign(p, await api("", { action: "like", id: p.id, on: !p.liked })); paint(); });
    const paint = () => {
      like.textContent = `${p.liked ? "♥" : "♡"} ${p.likes || "Like"}`;
      like.classList.toggle("liked", p.liked);
      like.setAttribute("aria-pressed", p.liked);
      like.setAttribute("aria-label", `Like, ${p.likes} so far`);
    };
    paint();
    acts.append(like);

    if (!isReply) {
      acts.append(act("Reply", () => {
        const open = $(".composer", replies);
        if (open) return open.remove();
        const form = main.cloneNode(true);
        form.removeAttribute("id");
        form.querySelectorAll("[id]").forEach((f) => { const id = `${f.id}-${p.id}`; $(`label[for="${f.id}"]`, form).htmlFor = id; f.id = id; });
        form.elements.text.value = ""; form.elements.text.placeholder = `Reply to ${p.name}`;
        $(".form-err", form).textContent = ""; $(".post-btn", form).textContent = "Reply";
        replies.append(form);
        wire(form, p.id, (post) => { form.before(render(post, true)); form.remove(); });
        form.elements[isOwner || form.elements.name.value ? "text" : "name"].focus();
      }));
    }
    if (p.mine || isOwner) {
      let armed;
      acts.append(act("Delete", async (b) => {
        if (!armed) { armed = true; b.textContent = "Delete for good?"; setTimeout(() => { armed = false; b.textContent = "Delete"; }, 4000); return; }
        await api("", { action: "delete", id: p.id }); el.remove(); say("Deleted"); empty();
      }));
    }
    if (!p.mine && !p.owner && !isOwner) acts.append(act("Report", async (b) => { await api("", { action: "report", id: p.id }); b.textContent = "Reported"; say("Thanks, noted"); }));
    if (p.hidden && isOwner) acts.append(act("Restore", async (b) => { await api("", { action: "restore", id: p.id }); el.classList.remove("hidden-post"); b.remove(); say("Restored"); }));

    p.replies.forEach((r) => replies.append(render(r, true)));
    body.append(who, make("p", "text", p.text), acts, replies);
    el.append(face, body);
    return el;
  };

  const empty = () => { state.textContent = list.children.length || next ? "" : "No notes yet. Be the first to write one."; };
  const load = async (older) => {
    try {
      const data = await api(older ? `?before=${next}` : "");
      isOwner = data.owner; next = data.next; main.sync?.();
      if (!older) { list.replaceChildren(); newest = data.posts[0]?.ts ?? 0; fresh.hidden = true; }
      list.append(...data.posts.map((p) => render(p)));
      more.hidden = !next; empty();
    } catch (e) { if (older) say(e.message); else state.textContent = e.message; }
    list.setAttribute("aria-busy", "false");
  };

  wire(main, "", (post) => { list.prepend(render(post)); newest = Math.max(newest, post.ts); empty(); say("Posted"); });
  more.addEventListener("click", () => load(true));
  fresh.addEventListener("click", () => load());
  setInterval(async () => {
    if (document.hidden) return;
    try { const { posts } = await api(""); if (posts[0]?.ts > newest) fresh.hidden = false; } catch {}
  }, 60000);
  addEventListener("hashchange", signIn);
  signIn();
  load();
})();
