// Shared sample figures and small SVG helpers for the mockups. "Today" is 30 Nov 2026.
(function () {
  const STAGES = [
    { key: "new", label: "New", color: "var(--stage-new)", prob: 10 },
    { key: "qualified", label: "Qualified", color: "var(--stage-qualified)", prob: 25 },
    { key: "proposal", label: "Proposal", color: "var(--stage-proposal)", prob: 50 },
    { key: "negotiation", label: "Negotiation", color: "var(--stage-negotiation)", prob: 75 },
    { key: "won", label: "Won", color: "var(--stage-won)", prob: 100 },
    { key: "lost", label: "Lost", color: "var(--stage-lost)", prob: 0 },
  ];

  const d = (name, org, value, close, contact, late) => ({ name, org, value, close, contact, late: !!late });
  const BOARD = {
    new: [
      d("Plant floor tablets", "Ironridge Manufacturing", 38600, "6 Mar 2027", "Tom Becker"),
      d("POS refresh, 12 stores", "Brightline Retail", 31200, "28 Jan 2027", "Maya Chen"),
      d("Clinic scheduling pilot", "Harbor Health Group", 24000, "2 Feb 2027", "Daniel Okafor"),
      d("Branch kiosks", "Meridian Credit Union", 24000, "9 Jan 2027", "Grace Liu"),
      d("Student portal upgrade", "Westbrook College", 22000, "20 Feb 2027", "Laura Mendes"),
      d("Warehouse scanners rollout", "Northwind Logistics", 18500, "15 Jan 2027", "Priya Raman"),
      d("Fleet telematics", "Cobalt Freight", 15800, "19 Dec 2026", null),
      d("Kitchen display systems", "Saffron Hospitality", 12400, "20 Nov 2026", "Omar Haddad", true),
    ],
    qualified: [
      d("Data warehouse migration", "Atlas Analytics", 54000, "18 Dec 2026", "Ben Carter"),
      d("Claims workflow", "Pinecrest Insurance", 41500, "22 Jan 2027", "Sofia Rossi"),
      d("Ecommerce replatform", "Copperleaf Home", 36000, "24 Nov 2026", "Ethan Brooks", true),
      d("Supplier portal", "Ironridge Manufacturing", 33000, "30 Jan 2027", "Tom Becker"),
      d("LMS licences", "Westbrook College", 29000, "1 Mar 2027", "Laura Mendes"),
      d("Telehealth add-on", "Harbor Health Group", 28500, "12 Feb 2027", "Daniel Okafor"),
      d("Room service app", "Saffron Hospitality", 19000, "12 Dec 2026", "Omar Haddad"),
    ],
    proposal: [
      d("MES integration", "Ironridge Manufacturing", 78000, "27 Nov 2026", "Tom Becker", true),
      d("Route optimisation", "Cobalt Freight", 62000, "22 Dec 2026", "Hannah Price"),
      d("Loyalty programme", "Brightline Retail", 57000, "16 Jan 2027", "Maya Chen"),
      d("Annual support renewal", "Atlas Analytics", 48400, "15 Dec 2026", "Ben Carter"),
      d("Treasury dashboard", "Meridian Credit Union", 46000, "25 Jan 2027", "Grace Liu"),
      d("Patient intake forms", "Bluewater Dental", 21000, "30 Dec 2026", "Ana Silva"),
    ],
    negotiation: [
      d("Enterprise licence, 3 years", "Pinecrest Insurance", 96000, "10 Dec 2026", "Sofia Rossi"),
      d("Multi-site rollout", "Harbor Health Group", 61000, "20 Dec 2026", "Daniel Okafor"),
      d("Cold-chain monitoring", "Northwind Logistics", 52500, "5 Dec 2026", "Priya Raman"),
      d("Campus Wi-Fi analytics", "Westbrook College", 34400, "18 Nov 2026", "Laura Mendes", true),
      d("Inventory forecasting", "Copperleaf Home", 25000, "8 Jan 2027", "Ethan Brooks"),
    ],
    won: [
      d("Store analytics suite", "Brightline Retail", 64000, "30 Nov 2026", "Maya Chen"),
      d("Payroll integration", "Meridian Credit Union", 28500, "24 Nov 2026", "Grace Liu"),
      d("Dock scheduling", "Northwind Logistics", 32100, "19 Nov 2026", "Priya Raman"),
      d("Reporting pack", "Atlas Analytics", 18000, "12 Nov 2026", "Ben Carter"),
      d("Booking engine", "Saffron Hospitality", 41000, "6 Nov 2026", "Omar Haddad"),
    ],
    lost: [
      d("Guest Wi-Fi upgrade", "Saffron Hospitality", 14000, "26 Nov 2026", "Omar Haddad"),
      d("Imaging archive", "Harbor Health Group", 72000, "10 Nov 2026", "Daniel Okafor"),
      d("Bulk SMS", "Copperleaf Home", 6500, "29 Oct 2026", "Ethan Brooks"),
      d("Fleet cameras", "Cobalt Freight", 23000, "14 Oct 2026", null),
    ],
  };
  // Won and Lost columns hold every closed deal; only the newest are drawn in the mockup.
  const CLOSED_TOTALS = { won: { count: 62, value: 987400 }, lost: { count: 21, value: 412000 } };

  const MONTHS = ["Dec", "Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov"];
  const REVENUE = [48200, 61500, 39800, 72400, 85100, 66300, 91700, 78200, 104500, 96800, 118300, 124600];
  const WON = [3, 4, 2, 5, 5, 4, 6, 5, 7, 6, 8, 7];
  const LOST = [1, 2, 1, 1, 3, 2, 1, 2, 2, 1, 3, 2];

  const f = (text, who, deal, date, overdue) => ({ text, who, deal, date, overdue: !!overdue });
  const FOLLOW_UPS = [
    f("Call back about revised pricing", "Sofia Rossi", "Enterprise licence, 3 years", "21 Nov", true),
    f("Send case study", "Tom Becker", "MES integration", "25 Nov", true),
    f("Confirm site visit date", "Laura Mendes", "Campus Wi-Fi analytics", "27 Nov", true),
    f("Chase signed order form", null, null, "28 Nov", true),
    f("Demo for clinical leads", "Daniel Okafor", "Multi-site rollout", "Tomorrow"),
    f("Share security questionnaire", "Ben Carter", "Annual support renewal", "2 Dec"),
    f("Intro call", "Grace Liu", "Branch kiosks", "3 Dec"),
    f("Send proposal draft", "Hannah Price", "Route optimisation", "4 Dec"),
    f("Check budget sign-off", "Priya Raman", "Cold-chain monitoring", "5 Dec"),
    f("Follow up on trial", "Maya Chen", "Loyalty programme", "7 Dec"),
  ];

  const a = (type, text, link, when, from, to) => ({ type, text, link, when, from, to });
  const ACTIVITY = [
    a("stage", "Moved from Negotiation to Won", "Store analytics suite", "Today, 11:42", "negotiation", "won"),
    a("call", "Walked through pricing tiers", "Sofia Rossi", "Today, 10:15"),
    a("email", "Sent revised proposal", "Route optimisation", "Today, 09:03"),
    a("stage", "Moved from Qualified to Proposal", "Patient intake forms", "Yesterday, 16:20", "qualified", "proposal"),
    a("note", "Budget confirmed for Q1", "Priya Raman", "Yesterday, 14:05"),
    a("call", "Discovery call, 3 sites in scope", "Grace Liu", "28 Nov, 11:30"),
    a("stage", "Moved from Proposal to Negotiation", "Inventory forecasting", "28 Nov, 09:10", "proposal", "negotiation"),
    a("email", "Shared two customer references", "Tom Becker", "27 Nov, 15:45"),
    a("stage", "Moved from Negotiation to Lost", "Guest Wi-Fi upgrade", "26 Nov, 10:00", "negotiation", "lost"),
    a("note", "New CFO starts in January", "Ethan Brooks", "26 Nov, 09:20"),
  ];

  const usd = (n) => "US$" + Math.round(n).toLocaleString("en-US");
  const usdShort = (n) =>
    n >= 1e6 ? "US$" + (n / 1e6).toFixed(n >= 1e7 ? 0 : 2).replace(/\.?0+$/, "") + "M"
    : n >= 1e3 ? "US$" + (n / 1e3).toFixed(n >= 1e5 ? 0 : 1).replace(/\.0$/, "") + "k"
    : "US$" + n;

  const stage = (key) => STAGES.find((s) => s.key === key);
  const columnStats = (key) => {
    const deals = BOARD[key];
    if (CLOSED_TOTALS[key]) return { count: CLOSED_TOTALS[key].count, value: CLOSED_TOTALS[key].value, expected: null };
    const value = deals.reduce((s, x) => s + x.value, 0);
    return { count: deals.length, value, expected: (value * stage(key).prob) / 100 };
  };
  const OPEN = ["new", "qualified", "proposal", "negotiation"];
  const openTotals = OPEN.reduce(
    (t, k) => { const c = columnStats(k); return { count: t.count + c.count, value: t.value + c.value, expected: t.expected + c.expected }; },
    { count: 0, value: 0, expected: 0 }
  );
  const lateCount = OPEN.reduce((n, k) => n + BOARD[k].filter((x) => x.late).length, 0);
  // Value that reached each stage: deals now at that stage or later, Lost left out.
  const funnel = ["new", "qualified", "proposal", "negotiation", "won"].map((k, i, arr) => ({
    ...stage(k),
    value: arr.slice(i).reduce((s, kk) => s + columnStats(kk).value, 0),
    count: arr.slice(i).reduce((s, kk) => s + columnStats(kk).count, 0),
  }));
  const winRate = WON.reduce((s, x) => s + x, 0) / (WON.reduce((s, x) => s + x, 0) + LOST.reduce((s, x) => s + x, 0));

  const ICONS = {
    dashboard: '<rect x="3" y="3" width="7" height="9" rx="1.5"/><rect x="14" y="3" width="7" height="5" rx="1.5"/><rect x="14" y="12" width="7" height="9" rx="1.5"/><rect x="3" y="16" width="7" height="5" rx="1.5"/>',
    building: '<rect x="4" y="3" width="16" height="18" rx="2"/><path d="M9 7h1M14 7h1M9 11h1M14 11h1M9 15h1M14 15h1M10 21v-3h4v3"/>',
    user: '<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 4-6 8-6s8 2 8 6"/>',
    deal: '<path d="M12 2v20M17 6H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/>',
    pipeline: '<rect x="3" y="4" width="5" height="16" rx="1.5"/><rect x="10" y="4" width="5" height="11" rx="1.5"/><rect x="17" y="4" width="4" height="7" rx="1.5"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
    call: '<path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2"/>',
    email: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/>',
    note: '<path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z"/><path d="M14 3v6h6M8 13h8M8 17h5"/>',
    stage: '<path d="M5 12h14M13 6l6 6-6 6"/>',
    calendar: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>',
    check: '<path d="m5 12 5 5 9-10"/>',
    up: '<path d="m6 15 6-6 6 6"/>',
    filter: '<path d="M4 5h16l-6 8v5l-4 2v-7z"/>',
    more: '<circle cx="5" cy="12" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/>',
    bell: '<path d="M6 8a6 6 0 1 1 12 0c0 7 3 8 3 8H3s3-1 3-8M10 20a2 2 0 0 0 4 0"/>',
    grip: '<circle cx="9" cy="6" r="1"/><circle cx="15" cy="6" r="1"/><circle cx="9" cy="12" r="1"/><circle cx="15" cy="12" r="1"/><circle cx="9" cy="18" r="1"/><circle cx="15" cy="18" r="1"/>',
  };
  const icon = (name, cls = "") => `<svg class="icon ${cls}" viewBox="0 0 24 24">${ICONS[name]}</svg>`;

  function niceMax(v) {
    const p = Math.pow(10, Math.floor(Math.log10(v)));
    for (const m of [1, 1.2, 1.6, 2, 2.4, 3, 4, 5, 6, 8, 10]) if (m * p >= v) return m * p;
  }

  // Line chart. opts: w, h, color, area (bool), labelLast (bool), money (bool)
  function lineChart(values, labels, opts = {}) {
    const w = opts.w || 640, h = opts.h || 220, pl = 56, pr = 16, pt = 16, pb = 28;
    const max = niceMax(Math.max(...values)), iw = w - pl - pr, ih = h - pt - pb;
    const x = (i) => pl + (i * iw) / (values.length - 1), y = (v) => pt + ih - (v / max) * ih;
    const fmt = opts.money === false ? (v) => v : usdShort;
    let s = `<svg class="chart-svg" viewBox="0 0 ${w} ${h}" role="img">`;
    for (let t = 0; t <= 4; t++) {
      const v = (max * t) / 4, yy = y(v);
      s += `<line x1="${pl}" x2="${w - pr}" y1="${yy}" y2="${yy}" stroke="var(--hairline)" ${t ? 'stroke-dasharray="3 4"' : ""}/>`;
      s += `<text x="${pl - 10}" y="${yy + 4}" text-anchor="end">${fmt(v)}</text>`;
    }
    labels.forEach((l, i) => (s += `<text x="${x(i)}" y="${h - 6}" text-anchor="middle">${l}</text>`));
    const pts = values.map((v, i) => `${x(i)},${y(v)}`).join(" ");
    const color = opts.color || "var(--sea-green)";
    if (opts.area) {
      const id = "g" + Math.random().toString(36).slice(2, 7);
      s += `<defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${opts.areaColor || "#06D6A0"}" stop-opacity=".22"/><stop offset="1" stop-color="${opts.areaColor || "#06D6A0"}" stop-opacity="0"/></linearGradient></defs>`;
      s += `<polygon points="${pl},${y(0)} ${pts} ${x(values.length - 1)},${y(0)}" fill="url(#${id})"/>`;
    }
    s += `<polyline points="${pts}" fill="none" stroke="${color}" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/>`;
    values.forEach((v, i) => {
      const last = i === values.length - 1;
      s += `<circle cx="${x(i)}" cy="${y(v)}" r="${last ? 5 : 3}" fill="${last ? color : "#fff"}" stroke="${color}" stroke-width="2"/>`;
    });
    if (opts.labelLast !== false) {
      const lx = x(values.length - 1), ly = y(values[values.length - 1]);
      s += `<g><rect x="${lx - 74}" y="${ly - 36}" width="74" height="24" rx="6" fill="var(--ink)"/><text x="${lx - 37}" y="${ly - 20}" text-anchor="middle" style="fill:#fff;font-weight:600">${fmt(values[values.length - 1])}</text></g>`;
    }
    return s + "</svg>";
  }

  // Grouped bar chart. series: [{values, color, name}]
  function barChart(series, labels, opts = {}) {
    const w = opts.w || 640, h = opts.h || 220, pl = 32, pr = 8, pt = 12, pb = 28;
    const max = niceMax(Math.max(...series.flatMap((s) => s.values))), iw = w - pl - pr, ih = h - pt - pb;
    const slot = iw / labels.length, gap = opts.gap || 3, bw = Math.min(opts.barWidth || 14, (slot * 0.7 - gap) / series.length);
    const y = (v) => pt + ih - (v / max) * ih;
    let s = `<svg class="chart-svg" viewBox="0 0 ${w} ${h}" role="img">`;
    for (let t = 0; t <= 4; t++) {
      const v = (max * t) / 4;
      s += `<line x1="${pl}" x2="${w - pr}" y1="${y(v)}" y2="${y(v)}" stroke="var(--hairline)" ${t ? 'stroke-dasharray="3 4"' : ""}/>`;
      s += `<text x="${pl - 8}" y="${y(v) + 4}" text-anchor="end">${v}</text>`;
    }
    labels.forEach((l, i) => {
      const cx = pl + slot * i + slot / 2, gw = series.length * bw + (series.length - 1) * gap;
      series.forEach((ser, j) => {
        const v = ser.values[i], bx = cx - gw / 2 + j * (bw + gap), r = Math.min(4, bw / 2);
        const top = y(v), bh = y(0) - top;
        s += `<path d="M${bx},${y(0)} v${-(bh - r)} q0,${-r} ${r},${-r} h${bw - 2 * r} q${r},0 ${r},${r} v${bh - r} z" fill="${ser.color}"/>`;
      });
      s += `<text x="${cx}" y="${h - 6}" text-anchor="middle">${l}</text>`;
    });
    return s + "</svg>";
  }

  // Navigation between the two mocked pages of a direction. Other sections are not mocked.
  const navLink = (direction, key) =>
    key === "dashboard" || key === "pipeline"
      ? `href="${direction}-${key}.html"`
      : 'href="#" title="Not part of this mockup" style="opacity:.55;cursor:not-allowed" onclick="return false"';

  window.M = {
    navLink,
    STAGES, BOARD, MONTHS, REVENUE, WON, LOST, FOLLOW_UPS, ACTIVITY, OPEN,
    usd, usdShort, stage, columnStats, openTotals, lateCount, funnel, winRate, icon, lineChart, barChart,
  };
})();
