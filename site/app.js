/* Left Off: the page. It shows the saved run in site/data/run.json; it decides nothing and stores nothing.
   Laid out like the store's own car page: the list on the left under a pill tab bar, one shopper's card on the right. */
(function () {
  "use strict";
  var D = null, current = null, group = "ready", allShown = false, listScroll = 0, bringIntoView = false, focusRow = null;
  var $ = function (id) { return document.getElementById(id); };
  var REPO = "https://github.com/Duckky153/left-off";
  var PHONE = window.matchMedia("(max-width: 900px)");
  var GROUPS = [["ready", "Draft ready"], ["person", "Needs a person"], ["do_not_contact", "Do not contact"]];
  var SHOWN = 8;

  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text !== undefined && text !== null) e.textContent = text;
    return e;
  }
  function inGroup(g) { return D.rows.filter(function (r) { return r.outcome === g; }); }
  function byId(id) { return D.rows.filter(function (x) { return x.id === id; })[0]; }

  /* the breadcrumb line, like the store's "All Cars / Hyundai / Santa Fe" */
  function crumbs(parts) {
    var nav = $("crumbs");
    nav.textContent = "";
    parts.forEach(function (p, i) {
      if (i) nav.appendChild(el("span", "sep", "/"));
      if (p[1]) { var a = el("a", "", p[0]); a.href = p[1]; nav.appendChild(a); }
      else nav.appendChild(el("span", i === parts.length - 1 ? "here" : "", p[0]));
    });
  }

  function renderTabs() {
    var box = $("tabs");
    box.textContent = "";
    GROUPS.forEach(function (g) {
      var b = el("button", "tab");
      b.type = "button";
      b.setAttribute("role", "tab");
      b.setAttribute("aria-selected", g[0] === group ? "true" : "false");
      b.appendChild(document.createTextNode(g[1]));
      b.appendChild(el("span", "n", String(inGroup(g[0]).length)));
      b.addEventListener("click", function () {
        if (group === g[0]) return;
        group = g[0]; allShown = false;
        renderTabs(); renderList();
        var on = document.querySelector("#tabs .tab[aria-selected='true']");
        if (on) on.focus();
      });
      box.appendChild(b);
    });
  }

  function renderList() {
    var box = $("list");
    box.textContent = "";
    var these = inGroup(group);
    var shown = allShown ? these : these.slice(0, SHOWN);
    var ul = el("ul", "rows");
    shown.forEach(function (r) {
      var li = el("li");
      var b = el("button", "row");
      b.type = "button";
      b.dataset.id = r.id;
      b.setAttribute("aria-current", r.id === current ? "true" : "false");
      var who = el("span", "who");
      who.appendChild(el("span", "name", r.name));
      who.appendChild(el("span", "facts", r.facts));
      b.appendChild(who);
      b.appendChild(el("span", "when", r.outcome === "ready" ? r.ago : r.list_reason));
      var chev = el("span", "chev");
      chev.setAttribute("aria-hidden", "true");
      b.appendChild(chev);
      b.addEventListener("click", function () {
        listScroll = window.scrollY;
        bringIntoView = true;
        focusRow = r.id;
        location.hash = "s-" + r.id;
      });
      li.appendChild(b);
      ul.appendChild(li);
    });
    box.appendChild(ul);
    var foot = $("listfoot");
    if (foot && !foot.childNodes.length) {
      var c = D.counts;
      foot.appendChild(el("p", "", c.drafts + " drafts written: " + c.ready + " ready to approve, " + (c.drafts - c.ready) + " held for a person."));
      if (D.scores && D.scores.line) foot.appendChild(el("p", "", D.scores.line));
      foot.appendChild(el("p", "", "The AI check is a second AI that only reads; if it doubts a message or a draft, a person takes it."));
    }
    if (these.length > SHOWN) {
      var more = el("button", "showall", allShown ? "Show fewer" : "Show all " + these.length);
      more.type = "button";
      more.addEventListener("click", function () {
        allShown = !allShown; renderList();
        var again = document.querySelector("#list .showall");
        if (again) again.focus({ preventScroll: true });
      });
      box.appendChild(more);
    }
  }

  function marked(text, words) {
    var frag = document.createDocumentFragment();
    if (!words || !words.length) { frag.appendChild(document.createTextNode(text)); return frag; }
    var re = new RegExp("\\b(" + words.map(function (w) { return w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"); }).join("|") + ")\\b", "gi");
    var last = 0, m;
    while ((m = re.exec(text))) {
      frag.appendChild(document.createTextNode(text.slice(last, m.index)));
      frag.appendChild(el("mark", "", m[0]));
      last = m.index + m[0].length;
    }
    frag.appendChild(document.createTextNode(text.slice(last)));
    return frag;
  }

  function joined(xs) {
    return xs.length > 1 ? xs.slice(0, -1).join(", ") + " and " + xs[xs.length - 1] : xs[0];
  }

  /* why a held draft was stopped: each marked word with its reason, then the reasons with no words, then the AI check's readings */
  function stoppedLine(list) {
    var words = list.filter(function (x) { return x.words.length; }).map(function (x) {
      return x.why.replace("{w}", x.words.map(function (w) { return "“" + w + "”"; }).join(", "));
    });
    var plain = list.filter(function (x) { return !x.words.length && x.by === "code"; }).map(function (x) { return x.why; });
    var read = list.filter(function (x) { return x.by === "ai"; }).map(function (x) { return x.why; });
    var out = [];
    if (words.length) out.push("Held: " + words.join("; ") + ".");
    if (plain.length) out.push((out.length ? "It also " : "Held: it ") + joined(plain) + ".");
    if (read.length) out.push((out.length ? "The AI check also " : "Held: the AI check ") + joined(read) + ".");
    if (!out.length) out.push("Held by a check.");
    return out.join(" ");
  }

  /* where they stopped, in the light-blue strip the store uses for "Includes: ..." */
  function stopped(r) {
    var p = el("p", "strip");
    p.appendChild(el("b", "", "Stopped at: "));
    var at = r.journey.steps[r.journey.at];
    p.appendChild(document.createTextNode(at + (r.journey.date ? ", " + r.journey.date.replace(" ", "\u00a0") : "")));
    return p;
  }

  function asked(r, box) {
    var q = el("div", "asked");
    q.appendChild(el("p", "label", r.question ? "Their message · " + r.ago.replace(/^Asked /, "") : r.ago + ", no question waiting"));
    if (r.question) q.appendChild(el("p", "bubble in", r.question));
    box.appendChild(q);
  }

  function record(r, box) {
    if (!r.record || !r.record.length) return;
    var dl = el("dl", "record");
    r.record.forEach(function (x) {
      var row = el("div", x[0] === r.used ? "used" : "");
      row.appendChild(el("dt", "", x[0]));
      var dd = el("dd", "", x[1]);
      if (x[0] === r.used) dd.appendChild(el("span", "intext", "in the draft"));
      row.appendChild(dd);
      dl.appendChild(row);
    });
    box.appendChild(el("p", "label", "From their record"));
    box.appendChild(dl);
  }

  function draft(r, box) {
    var m = r.message;
    box.appendChild(el("p", "label right", r.title + " · " + (m.channel === "email" ? "email" : "text")));
    if (m.channel === "email") {
      var mail = el("div", "mail");
      mail.appendChild(el("p", "subject", m.subject));
      mail.appendChild(el("p", "", m.body));
      if (m.cta) mail.appendChild(el("p", "mailcta", m.cta));
      mail.appendChild(el("p", "foot", "Address and unsubscribe line added when sent."));
      box.appendChild(mail);
    } else {
      box.appendChild(el("p", "bubble out", m.text));
    }
  }

  function copyButton(r) {
    var b = el("button", "cta", "Copy draft");
    b.type = "button";
    b.addEventListener("click", function () {
      var m = r.message, t = m.channel === "email" ? m.subject + "\n\n" + m.body : m.text;
      var done = function () { b.textContent = "Copied"; setTimeout(function () { b.textContent = "Copy draft"; }, 1600); };
      if (navigator.clipboard) navigator.clipboard.writeText(t).then(done, function () {});
    });
    return b;
  }

  /* the card on the right holds only what the store's car card holds: a tag, the name, one line of facts, one strip,
     the one fact that matters (like the price) and one button. The messages sit in the big panel on the left. */
  function renderShopper(r) {
    var box = $("shopper"), cv = $("convo");
    box.textContent = "";
    cv.textContent = "";
    var back = el("a", "back", "All shoppers");
    back.href = "#shoppers";
    box.appendChild(back);
    box.appendChild(el("span", "tag " + r.outcome, r.label));
    box.appendChild(el("h2", "", r.name));
    box.appendChild(el("p", "facts", r.facts));
    box.appendChild(stopped(r));
    document.body.classList.toggle("has-cta", r.outcome === "ready");

    if (r.outcome === "ready") {
      var send = el("p", "send");
      send.appendChild(el("span", "ok", "Sends by " + (r.channel === "text" ? "text" : "email")));
      send.appendChild(document.createTextNode(" · " + r.send_short.replace(/ (am|pm)\b/, "\u00a0$1") + ", once\u00a0approved"));
      box.appendChild(send);
      box.appendChild(copyButton(r));
      asked(r, cv);
      draft(r, cv);
      record(r, cv);
      return;
    }
    if (r.outcome === "person") {
      box.appendChild(el("p", "key", r.kind === "waiting" && r.reply_by ? "A person replies by " + r.reply_by.replace(/ (am|pm)\b/, "\u00a0$1") : "A person decides whether to nudge"));
      asked(r, cv);
      if (r.held_draft) {
        cv.appendChild(el("p", "label", "Held draft"));
        var hb = el("p", "bubble held");
        hb.appendChild(marked(r.held_draft, r.caught));
        cv.appendChild(hb);
        cv.appendChild(el("p", "reason", stoppedLine(r.stopped)));
      } else if (r.strip) {
        cv.appendChild(el("p", "reason", r.strip));
      }
      record(r, cv);
      return;
    }
    box.appendChild(el("p", "key", r.reason || r.label));
    if (r.question) asked(r, cv);
    else cv.appendChild(el("p", "reason", "No message from them, and no draft."));
  }

  function select(id) {
    var r = byId(id);
    if (!r) { location.replace("#shoppers"); return; }
    current = r.id;
    if (group !== r.outcome) { group = r.outcome; allShown = false; }
    var idx = inGroup(group).indexOf(r);
    if (idx >= SHOWN) allShown = true;
    renderTabs();
    renderList();
    renderShopper(r);
    if (focusRow) {
      var fr = document.querySelector('#list .row[data-id="' + focusRow + '"]');
      if (fr) fr.focus({ preventScroll: true });
      focusRow = null;
    }
    var first = PHONE.matches ? "Sample data" : "Sample data as of " + D.sample_date;
    var open = location.hash.indexOf("#s-") === 0;
    crumbs(PHONE.matches && !open ? [[first], [D.counts.shoppers + " shoppers"]] : [[first], [D.counts.shoppers + " shoppers", "#shoppers"], [r.name]]);
  }

  function renderPlan() {
    var c = D.test_plan.cautious, box = $("view-plan");
    box.textContent = "";
    var n = function (x) { return x.toLocaleString("en-US"); };
    var round = function (x) { return n(Math.round(x / 100) * 100); };
    var head = el("div", "promo");
    head.appendChild(el("h1", "", "Does one nudge bring quiet shoppers back?"));
    head.appendChild(el("p", "what", "Written before the test runs."));
    box.appendChild(head);
    var steps = el("ol", "steps");
    [["1 in 5", "held back at random"], ["14 days", "for shoppers to take their next step"], ["About " + round(c.total), "shoppers needed"]].forEach(function (x) {
      var li = el("li");
      li.appendChild(el("p", "big", x[0]));
      li.appendChild(el("p", "", x[1]));
      steps.appendChild(li);
    });
    box.appendChild(steps);
    var card = el("div", "plancard");
    var dl = el("dl");
    [["Who gets it", "Shoppers quiet for 3 to 30 days who may be contacted and have no question waiting. Shoppers partway through a purchase still get their reminder and aren't in the test."],
     ["Held back", "Picked at random. They get everything they get today except this nudge."],
     ["What we measure", "Per 100 shoppers, how many more take their next step within 14 days when nudged than when held back."],
     ["Also tracked", "Opt-outs, complaints, and nudges handed to a person."],
     ["Stop at once", "If any message reaches someone it shouldn't."],
     ["Decision", "Roll it out only if the nudged group is clearly ahead and opt-outs and complaints stay low."],
     ["How many", "Our guess: 8 in 100 take their next step without a nudge. Spotting a gain of 1.5 per 100 then takes about " + round(c.total) +
       " shoppers: about " + round(c.held_back) + " held back, " + round(c.nudged) + " nudged."]]
      .forEach(function (row) { var d = el("div"); d.appendChild(el("dt", "", row[0])); d.appendChild(el("dd", "", row[1])); dl.appendChild(d); });
    card.appendChild(dl);
    box.appendChild(card);
    var links = el("p", "planlinks");
    if (D.scores && D.scores.line) {
      links.appendChild(el("span", "", D.scores.line + " "));
      var a0 = el("a", "", "How it was tested");
      a0.href = REPO + "#how-it-was-tested";
      links.appendChild(a0);
      links.appendChild(el("span", "sep", " · "));
    }
    var a = el("a", "", "The full plan, with the math");
    a.href = REPO + "/blob/main/TEST-PLAN.md";
    links.appendChild(a);
    box.appendChild(links);
  }

  function route() {
    var h = location.hash.replace("#", "");
    var plan = h === "plan";
    $("view-plan").hidden = !plan;
    $("view-shoppers").hidden = plan;
    $("tab-plan").removeAttribute("aria-current");
    $("tab-shoppers").removeAttribute("aria-current");
    $(plan ? "tab-plan" : "tab-shoppers").setAttribute("aria-current", "page");
    if (plan) {
      document.body.classList.remove("open", "has-cta");
      crumbs([[PHONE.matches ? "Sample data" : "Sample data as of " + D.sample_date], ["Test plan"]]);
      window.scrollTo(0, 0);
      return;
    }
    var open = h.indexOf("s-") === 0;
    select(open ? h.slice(2) : (current || inGroup("ready")[0].id));
    document.body.classList.toggle("open", open);
    if (PHONE.matches) window.scrollTo(0, open ? 0 : listScroll);
    else if (bringIntoView) {
      var top = $("convo").getBoundingClientRect().top;
      if (top < 0 || top > window.innerHeight * 0.6) window.scrollTo({ top: window.scrollY + top - 24, behavior: "smooth" });
    }
    bringIntoView = false;
  }

  fetch("data/run.json").then(function (r) { return r.json(); }).then(function (data) {
    D = data;
    $("banner").hidden = !D.stand_in;
    $("headline").textContent = D.counts.shoppers + " shoppers stopped partway";
    var ld = document.querySelector(".loading"); if (ld) ld.remove();
    renderPlan();
    route();
    window.addEventListener("hashchange", route);
  }).catch(function () {
    $("nodata").hidden = false;
    $("view-shoppers").hidden = true;
  });
})();
