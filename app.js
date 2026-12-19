/* ---------------------------------------------------------------
   War Room — an RNE Holdings product
   A recruiting war room for College Football 27 Dynasty.

   The game's team-needs screen lies: it will tell you to sign three
   linebackers when you have eight coming back. Everything here is
   counted from the roster you actually typed in, and nothing else.

   Everything is stored in this browser via localStorage. No server,
   no account, no data leaves the machine.
   --------------------------------------------------------------- */

(function () {
  'use strict';

  var STORE_KEY = 'warroom.v1';
  var THEME_KEY = 'warroom.theme';

  /* ---------- the football ---------- */

  /* CFB 25/26 position names. Group ids double as generic positions, so a
     lineman you have not slotted yet can just be "OL". */
  var GROUPS = [
    { id: 'QB',   name: 'Quarterback',       side: 'Offense',       target: 4 },
    { id: 'HB',   name: 'Halfback',          side: 'Offense',       target: 6 },
    { id: 'WR',   name: 'Wide Receiver',     side: 'Offense',       target: 11 },
    { id: 'TE',   name: 'Tight End',         side: 'Offense',       target: 5 },
    { id: 'OL',   name: 'Offensive Line',    side: 'Offense',       target: 16 },
    { id: 'EDGE', name: 'Edge Rusher',       side: 'Defense',       target: 7 },
    { id: 'DT',   name: 'Defensive Tackle',  side: 'Defense',       target: 7 },
    { id: 'LB',   name: 'Linebacker',        side: 'Defense',       target: 8 },
    { id: 'CB',   name: 'Cornerback',        side: 'Defense',       target: 10 },
    { id: 'S',    name: 'Safety',            side: 'Defense',       target: 8 },
    { id: 'K',    name: 'Kicker',            side: 'Special Teams', target: 2 },
    { id: 'P',    name: 'Punter',            side: 'Special Teams', target: 1 }
  ];
  var ATH_GROUP = { id: 'ATH', name: 'Athlete', side: 'Unassigned', target: 0 };
  var SIDES = ['Offense', 'Defense', 'Special Teams'];

  var POS_GROUP = {
    QB: 'QB', HB: 'HB', WR: 'WR', TE: 'TE',
    LT: 'OL', LG: 'OL', C: 'OL', RG: 'OL', RT: 'OL', OL: 'OL',
    LEDG: 'EDGE', REDG: 'EDGE', EDGE: 'EDGE', DT: 'DT',
    SAM: 'LB', MIKE: 'LB', WILL: 'LB', LB: 'LB',
    CB: 'CB', FS: 'S', SS: 'S', S: 'S',
    K: 'K', P: 'P', ATH: 'ATH'
  };
  /* What people actually type. */
  var POS_ALIAS = {
    RB: 'HB', FB: 'HB', OT: 'OL', OG: 'OL', G: 'OL', T: 'OL', OC: 'C',
    DE: 'EDGE', LE: 'LEDG', RE: 'REDG', DL: 'DT', NT: 'DT',
    OLB: 'LB', ILB: 'LB', MLB: 'MIKE', LOLB: 'SAM', ROLB: 'WILL',
    SAF: 'S', SAFETY: 'S', DB: 'CB', ATHLETE: 'ATH', PK: 'K'
  };
  var POS_OPTIONS = [
    { label: 'Offense', list: ['QB', 'HB', 'WR', 'TE', 'LT', 'LG', 'C', 'RG', 'RT', 'OL'] },
    { label: 'Defense', list: ['LEDG', 'REDG', 'EDGE', 'DT', 'SAM', 'MIKE', 'WILL', 'LB', 'CB', 'FS', 'SS', 'S'] },
    { label: 'Special teams', list: ['K', 'P'] },
    { label: 'Undecided', list: ['ATH'] }
  ];

  var YEARS = ['FR', 'SO', 'JR', 'SR'];
  var DEVS = ['Normal', 'Impact', 'Star', 'Elite'];
  var EXITS = [
    { id: '',       label: 'Returning' },
    { id: 'draft',  label: 'Declaring for the draft' },
    { id: 'portal', label: 'Entering the portal' },
    { id: 'cut',    label: 'Cutting (encourage transfer)' }
  ];
  var STATUSES = [
    { id: 'board',     label: 'On the board' },
    { id: 'committed', label: 'Committed' },
    { id: 'signed',    label: 'Signed' },
    { id: 'lost',      label: 'Lost' }
  ];
  var STATES = 'AL AK AZ AR CA CO CT DE FL GA HI ID IL IN IA KS KY LA ME MD MA MI MN MS MO MT NE NV NH NJ NM NY NC ND OH OK OR PA RI SC SD TN TX UT VT VA WA WV WI WY DC'.split(' ');

  /* ---------- helpers ---------- */

  var uid = function () {
    return Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  };
  var esc = function (s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  };
  var int = function (v, lo, hi) {
    var n = parseInt(String(v).replace(/[^0-9\-]/g, ''), 10);
    if (!isFinite(n)) n = 0;
    if (lo != null && n < lo) n = lo;
    if (hi != null && n > hi) n = hi;
    return n;
  };
  var plural = function (n, one, many) { return n === 1 ? one : (many || one + 's'); };
  var $ = function (sel, root) { return (root || document).querySelector(sel); };
  var $$ = function (sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); };

  function groupOf(pos) { return POS_GROUP[pos] || 'ATH'; }
  function groupInfo(id) {
    for (var i = 0; i < GROUPS.length; i++) if (GROUPS[i].id === id) return GROUPS[i];
    return ATH_GROUP;
  }
  function normalisePos(raw) {
    var p = String(raw || '').toUpperCase().replace(/[^A-Z]/g, '');
    if (POS_GROUP[p]) return p;
    if (POS_ALIAS[p]) return POS_ALIAS[p];
    return null;
  }
  function yearLabel(p) { return (p.rs ? 'RS ' : '') + (p.year || 'FR'); }
  function nextYear(y) { var i = YEARS.indexOf(y); return i < 0 ? 'FR' : YEARS[Math.min(i + 1, 3)]; }
  function isSenior(p) { return p.year === 'SR'; }
  function isLeaving(p) { return isSenior(p) || !!p.exit; }
  /* A player with no name is depth. He counts against the 85 and fills a
     spot at his position, and that is all anyone needs from him -- a panel
     show never says a backup's name either. Give him one the week he does
     something, and he becomes a player like any other.

     He is an ordinary record with a blank name, so the count, the season
     rollover and the class all keep working untouched; only the roster
     screen collapses them into a number. */
  function isDepth(p) { return !String(p.name || '').trim(); }
  function namedPlayers() { return state.players.filter(function (p) { return !isDepth(p); }); }
  function depthAt(groupId, year) {
    return state.players.filter(function (p) {
      return isDepth(p) && groupOf(p.pos) === groupId && (!year || p.year === year);
    });
  }
  function exitLabel(p) {
    if (p.exit === 'draft') return 'Draft';
    if (p.exit === 'portal') return 'Portal';
    if (p.exit === 'cut') return 'Cut';
    if (isSenior(p)) return 'Graduating';
    return '';
  }
  function isIncoming(r) { return r.status === 'committed' || r.status === 'signed'; }
  function statusLabel(id) {
    for (var i = 0; i < STATUSES.length; i++) if (STATUSES[i].id === id) return STATUSES[i].label;
    return id;
  }
  function byOvr(a, b) { return (b.ovr || 0) - (a.ovr || 0) || String(a.name).localeCompare(String(b.name)); }
  function byStars(a, b) {
    return (b.stars || 0) - (a.stars || 0) || (b.ovr || 0) - (a.ovr || 0) || (a.rank || 9999) - (b.rank || 9999) || String(a.name).localeCompare(String(b.name));
  }

  /* ---------- icons: stroked, 24 grid ---------- */

  var ICON = {
    plus: '<path d="M12 5v14M5 12h14"/>',
    x: '<path d="M6 6l12 12M18 6L6 18"/>',
    sliders: '<path d="M4 7h10M18 7h2M4 17h4M12 17h8"/><circle cx="16" cy="7" r="2"/><circle cx="10" cy="17" r="2"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
    moon: '<path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z"/>',
    paste: '<rect x="8" y="3" width="8" height="4" rx="1"/><path d="M8 5H6a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2h-2M9 13h6M9 17h6"/>',
    download: '<path d="M12 4v11M7 10l5 5 5-5M4 20h16"/>',
    upload: '<path d="M12 15V4M7 9l5-5 5 5M4 20h16"/>',
    trash: '<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/>',
    forward: '<path d="M5 12h14M13 6l6 6-6 6"/>',
    check: '<path d="M5 12l5 5L20 7"/>',
    alert: '<path d="M12 3L2 21h20L12 3zM12 10v5M12 18v.5"/>',
    flag: '<path d="M5 21V4M5 4h12l-2 4 2 4H5"/>',
    /* a bookmark, not a book: at 14px the book's spine turns to mush */
    book: '<path d="M7 4h10v16l-5-4-5 4z"/>',
    mic: '<path d="M12 3a3 3 0 0 1 3 3v6a3 3 0 0 1-6 0V6a3 3 0 0 1 3-3zM5 11a7 7 0 0 0 14 0M12 18v3M8 21h8"/>',
    users: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0M16 4.5a3.5 3.5 0 0 1 0 7M21.5 20a6.5 6.5 0 0 0-4.5-6.2"/>',
    camera: '<path d="M3 8a2 2 0 0 1 2-2h2.5l1.2-2h6.6l1.2 2H19a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><circle cx="12" cy="12.5" r="3.5"/>',
    spin: '<path d="M12 3a9 9 0 1 0 9 9" />'
  };
  function icon(name, cls) {
    return '<svg class="ic' + (cls ? ' ' + cls : '') + '" viewBox="0 0 24 24" aria-hidden="true">' + (ICON[name] || '') + '</svg>';
  }
  var STAR_PATH = '<path d="M12 2.5l2.9 6.1 6.6.8-4.9 4.6 1.3 6.5L12 17.3l-5.9 3.2 1.3-6.5L2.5 9.4l6.6-.8z"/>';
  function stars(n, big) {
    var out = '<span class="stars' + (big ? ' big' : '') + '" title="' + n + '-star">';
    for (var i = 1; i <= 5; i++) out += '<svg viewBox="0 0 24 24" class="' + (i <= n ? 'on' : '') + '" aria-hidden="true">' + STAR_PATH + '</svg>';
    return out + '</span>';
  }

  /* ---------- state ---------- */

  function defaultTargets() {
    var t = {};
    GROUPS.forEach(function (g) { t[g.id] = g.target; });
    return t;
  }
  function defaultState() {
    return {
      v: 1,
      school: { name: '', mascot: '', state: '', color: '#2a78d6' },
      season: 2027,
      cap: 85,
      targets: defaultTargets(),
      players: [],
      recruits: [],
      storylines: [],
      games: [],
      schedule: [],
      rivals: [],
      quarterLen: 5,
      show: { title: 'HARD COUNT', host: 'Dale Whitcomb', player: 'Terrance Mabry', analyst: 'Kelsey Harlan', insider: 'Nate Ridenour', useInsider: true },
      history: []
    };
  }
  function load() {
    var s = defaultState();
    try {
      var raw = localStorage.getItem(STORE_KEY);
      if (raw) {
        var parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object') {
          s.school = Object.assign(s.school, parsed.school || {});
          s.season = int(parsed.season || s.season, 1900, 2999);
          s.cap = int(parsed.cap || s.cap, 1, 200);
          s.targets = Object.assign(s.targets, parsed.targets || {});
          s.players = Array.isArray(parsed.players) ? parsed.players : [];
          s.recruits = Array.isArray(parsed.recruits) ? parsed.recruits : [];
          s.storylines = Array.isArray(parsed.storylines) ? parsed.storylines : [];
          s.games = Array.isArray(parsed.games) ? parsed.games : [];
          s.schedule = Array.isArray(parsed.schedule) ? parsed.schedule : [];
          s.rivals = Array.isArray(parsed.rivals) ? parsed.rivals : [];
          if (parsed.show && typeof parsed.show === 'object') {
            var ps = parsed.show;
            /* Every save writes the cast into storage, so a phone that has
               been used since the first cast shipped holds those names and
               would never see a change of defaults. If it still has exactly
               the old default line-up, nobody chose it -- move it on. A cast
               anybody actually edited is left alone. */
            if (ps.host === 'Ray Okonkwo' && ps.player === 'Marcus Boone' &&
                ps.analyst === 'Erin Vasquez' && ps.insider === 'Gabe Sandoval') {
              ps = Object.assign({}, ps, { host: s.show.host, player: s.show.player, analyst: s.show.analyst, insider: s.show.insider });
            }
            s.show = Object.assign(s.show, ps);
          }
          s.history = Array.isArray(parsed.history) ? parsed.history : [];
          s.quarterLen = parsed.quarterLen == null ? 5 : int(parsed.quarterLen, 3, 15);
        }
      }
    } catch (e) {
      /* An unreadable store is set aside, never overwritten: the first save
         after starting clean would otherwise destroy the only copy. */
      try { localStorage.setItem(STORE_KEY + '.unreadable', localStorage.getItem(STORE_KEY) || ''); } catch (e2) {}
    }
    return s;
  }

  /* ---------- automatic copies ----------
     A user lost everything across an update (2026-09-13) with no way back
     but an old export. So the data is copied, inside this browser, at the
     moments it is at risk: the first open of a new build, once a day, and
     before anything that replaces it wholesale -- a restore, the sample,
     starting over, advancing the season. And a save that would empty a
     program that had players, recruits or games copies what was there first.
     Copies live in their own key, so they survive a bad save of the main one;
     they do not survive the browser clearing the site, which is what Export
     is for. */
  var APP_BUILD = 'warroom-v40';   /* bump with CACHE in sw.js */
  var SNAP_KEY = 'warroom.snapshots';
  var SNAP_MAX = 6;
  function countsOf(o) {
    o = o || {};
    return { players: (o.players || []).length, recruits: (o.recruits || []).length, games: (o.games || []).length };
  }
  function hasData(c) { return c.players + c.recruits + c.games > 0; }
  function snapshots() {
    try { var a = JSON.parse(localStorage.getItem(SNAP_KEY) || '[]'); return Array.isArray(a) ? a : []; }
    catch (e) { return []; }
  }
  /* A show script is thousands of words and there is one per game, so six
     copies of the program is six copies of every script ever written. A
     script that has not been edited is rebuilt from the game whenever it is
     opened, so a copy keeps only the ones somebody actually typed into.
     That is most of the weight of a backup, gone, for nothing lost. */
  function slimForCopy(o) {
    var out;
    try { out = JSON.parse(JSON.stringify(o)); } catch (e) { return o; }
    (out.games || []).forEach(function (g) {
      var edited = !!g.script && g.script !== g.scriptAuto;
      delete g.scriptAuto;
      if (!edited) delete g.script;
    });
    return out;
  }

  function takeSnapshot(raw, why) {
    var o;
    try { o = JSON.parse(raw); } catch (e) { return false; }
    var c = countsOf(o);
    if (!hasData(c)) return false;
    /* counts come from the whole program; only the stored copy is slimmed */
    var slim = JSON.stringify(slimForCopy(o));
    var list = snapshots().filter(function (x) { return x && x.raw !== slim; });
    list.unshift({ at: Date.now(), why: why, build: APP_BUILD, counts: c, school: (o.school && o.school.name) || '', season: o.season || '', raw: slim });
    list = list.slice(0, SNAP_MAX);
    /* storage is small; give up the oldest copies rather than the newest */
    while (list.length) {
      try { localStorage.setItem(SNAP_KEY, JSON.stringify(list)); return true; }
      catch (e) { if (list.length === 1) return false; list.pop(); }
    }
    return false;
  }
  /* Returns true when the save got through after giving something up. */
  function freeSpaceAndRetry() {
    var list = snapshots();
    while (list.length) {
      list.pop();
      try {
        localStorage.setItem(SNAP_KEY, JSON.stringify(list));
        localStorage.setItem(STORE_KEY, JSON.stringify(state));
        toast(list.length
          ? 'Storage was full, so the oldest automatic copies were dropped. Your data is saved.'
          : 'Storage was full, so the automatic copies were dropped. Your data is saved — export a backup from Settings.');
        return true;
      } catch (e2) {}
    }
    /* Nothing left to drop. One last try with no copies at all. */
    try {
      localStorage.removeItem(SNAP_KEY);
      localStorage.setItem(STORE_KEY, JSON.stringify(state));
      toast('Storage was full, so the automatic copies were dropped. Your data is saved — export a backup from Settings.');
      return true;
    } catch (e3) {}
    return false;
  }

  /* Rough, and rough is enough: a browser will not say what it has given
     this site, and the number is here to be acted on, not audited. */
  function storageUsed() {
    var live = 0, copies = 0, count = 0;
    try { live = (localStorage.getItem(STORE_KEY) || '').length; } catch (e) {}
    try { copies = (localStorage.getItem(SNAP_KEY) || '').length; } catch (e) {}
    try { count = snapshots().length; } catch (e) {}
    return { live: live, copies: copies, count: count, total: live + copies, budget: 5 * 1024 * 1024 };
  }
  function kb(n) { return n >= 1024 * 1024 ? (Math.round(n / 1024 / 1024 * 10) / 10) + ' MB' : Math.max(1, Math.round(n / 1024)) + ' KB'; }

  function snapshotNow(why) {
    try { var raw = localStorage.getItem(STORE_KEY); if (raw) return takeSnapshot(raw, why); } catch (e) {}
    return false;
  }
  (function snapshotOnOpen() {
    var last;
    try { last = localStorage.getItem('warroom.build'); } catch (e) {}
    var newest = snapshots()[0];
    if (last !== APP_BUILD) snapshotNow(last ? 'Before the app updated' : 'When the app opened');
    else if (!newest || Date.now() - newest.at > 20 * 3600 * 1000) snapshotNow('Daily copy');
    try { localStorage.setItem('warroom.build', APP_BUILD); } catch (e) {}
    /* asks the browser not to clear this site under storage pressure */
    try { if (navigator.storage && navigator.storage.persist) navigator.storage.persist(); } catch (e) {}
  })();

  var state = load();
  function save() {
    /* One hook instead of eight: every mutation path ends up here, so
       storylines open and close themselves without any caller remembering to
       ask. */
    syncStorylines();
    try {
      var before = localStorage.getItem(STORE_KEY);
      if (before && !hasData(countsOf(state))) {
        var old = null;
        try { old = JSON.parse(before); } catch (e) {}
        if (old && hasData(countsOf(old))) takeSnapshot(before, 'Before it was emptied');
      }
      localStorage.setItem(STORE_KEY, JSON.stringify(state));
    }
    catch (e) {
      /* The automatic copies exist to protect this data. Letting them fill
         the drive so that the live save fails is the one way they can
         destroy it instead, so they go first, oldest first, and only when
         there is nothing left to give up does it say it could not save. */
      if (freeSpaceAndRetry()) return;
      toast('Could not save — storage is full. Export a backup from Settings, then start a new season.');
    }
  }

  /* ---------- the count ---------- */

  function computeNeeds() {
    var rows = GROUPS.map(function (g) {
      var on = state.players.filter(function (p) { return groupOf(p.pos) === g.id; });
      var leaving = on.filter(isLeaving);
      var incoming = state.recruits.filter(function (r) { return groupOf(r.pos) === g.id && isIncoming(r); });
      var board = state.recruits.filter(function (r) { return groupOf(r.pos) === g.id && r.status === 'board'; });
      var target = int(state.targets[g.id], 0, 99);
      var returning = on.length - leaving.length;
      var projected = returning + incoming.length;
      /* Players who have said they want out but have not gone. They still
         count as here, because until he enters the portal he is on your
         roster — but you want to see the hole coming. */
      var atRisk = on.filter(function (p) { return p.risk && !isLeaving(p); }).length;
      return {
        group: g, on: on.length, leaving: leaving.length, returning: returning,
        incoming: incoming.length, board: board.length, target: target,
        atRisk: atRisk,
        projected: projected, need: target - projected,
        needIfRisk: target - (projected - atRisk)
      };
    });
    var athIn = state.recruits.filter(function (r) { return groupOf(r.pos) === 'ATH' && isIncoming(r); }).length;
    /* An athlete has no row, but he still graduates, declares and transfers.
       Counting every one as returning kept a senior ATH -- or one ticked Gone
       -- holding a scholarship that advancing the season then freed. */
    var ath = state.players.filter(function (p) { return groupOf(p.pos) === 'ATH'; });
    var athLeaving = ath.filter(isLeaving).length;
    var t = {
      on: ath.length, leaving: athLeaving, returning: ath.length - athLeaving, incoming: athIn, target: 0, board: 0,
      atRisk: ath.filter(function (p) { return p.risk && !isLeaving(p); }).length
    };
    rows.forEach(function (r) {
      t.on += r.on; t.leaving += r.leaving; t.returning += r.returning;
      t.incoming += r.incoming; t.target += r.target; t.board += r.board;
      t.atRisk += r.atRisk;
    });
    t.projected = t.returning + t.incoming;
    t.open = state.cap - t.projected;
    t.openNow = state.cap - t.on;
    t.ath = athIn;
    t.portalOut = state.players.filter(function (p) { return p.exit === 'portal'; }).length;
    t.openIfRisk = t.open + t.atRisk;   /* if everyone unhappy actually goes */
    return { rows: rows, totals: t };
  }

  /* ---------- the show ----------
     Type in what happened in a game and get a debate-show script out, the
     shape of the shouting-panel format: a host who sets it up, one voice that
     goes too far, one that pulls it back. The roles are deliberately generic
     -- no real broadcaster is having words put in their mouth -- and every
     name is editable before it leaves.

     The output is plain text in a box you can edit, because what it is
     actually for is being pasted into something that makes audio. Print is
     there for the PDF; Copy is the button that gets used. */

  var VERDICTS = [
    { id: 'standout',  label: 'Balled out' },
    { id: 'solid',     label: 'Did his job' },
    { id: 'struggled', label: 'Rough day' }
  ];

  function gameLabel(g) {
    var rT = rankOf(g.rankAgainst);
    return (g.home ? 'vs ' : 'at ') + (rT ? 'No. ' + rT + ' ' : '') + (g.opponent || 'Opponent') + ' · ' +
      (g.result || 'W') + ' ' + int(g.scoreFor, 0, 999) + '–' + int(g.scoreAgainst, 0, 999);
  }
  /* Rankings are what the poll said going into this game, typed on the game
     itself. Nothing is carried from week to week -- the user updates them
     as the season goes, which is how the game shows them anyway. */
  function rankOf(v) { var n = blankInt(v, 0, 25); return n === '' || n < 1 ? '' : n; }
  /* An upset is a win over a team ranked above you (unranked counts as
     below everybody), or a loss to one ranked below you. "Big" is the one
     people remember: unranked over a top-ten team, or ten or more spots. */
  function upsetOf(g) {
    var us = rankOf(g.rankFor), them = rankOf(g.rankAgainst);
    if (g.result === 'W' && them && (!us || us > them)) return { kind: 'win', us: us, them: them, big: (!us && them <= 10) || (!!us && us - them >= 10) };
    if (g.result === 'L' && us && (!them || them > us)) return { kind: 'loss', us: us, them: them, big: (!them && us <= 10) || (!!them && them - us >= 10) };
    return null;
  }
  function gameMargin(g) { return Math.abs(int(g.scoreFor, 0, 999) - int(g.scoreAgainst, 0, 999)); }
  function recordThrough(g) {
    var w = 0, l = 0, t = 0;
    state.games.forEach(function (x) {
      if (x.season !== g.season || int(x.week, 0, 99) > int(g.week, 0, 99)) return;
      if (x.result === 'W') w++; else if (x.result === 'L') l++; else t++;
    });
    return w + '-' + l + (t ? '-' + t : '');
  }

  /* A stat line gets typed as a fragment -- "168 yards on 19 carries" -- and
     then dropped into the middle of somebody's speech, so it has to be turned
     into a sentence or it reads as "want from the man? did not give up a
     pressure". */
  function sentence(s) {
    s = String(s || '').trim();
    if (!s) return '';
    s = s.charAt(0).toUpperCase() + s.slice(1);
    return /[.!?]$/.test(s) ? s : s + '.';
  }

  /* Box-score shorthand, said the way a broadcaster says it. A stat line is
     typed the way it appears on screen -- "24/31, 312 yds, 3 TD, 1 INT" --
     and a voice reads that as "three tee dee". Applied to everything a
     person types that ends up in someone's mouth, and again by voice.js on
     the way out, so a script written or edited before this still sounds
     right. */
  var SAY_POS = {
    QB: 'quarterback', HB: 'halfback', RB: 'running back', FB: 'fullback', WR: 'wide receiver', TE: 'tight end',
    OL: 'offensive lineman', LT: 'left tackle', LG: 'left guard', C: 'center', RG: 'right guard', RT: 'right tackle',
    OT: 'offensive tackle', OG: 'guard', LEDG: 'left edge', REDG: 'right edge', EDGE: 'edge rusher',
    DE: 'defensive end', DT: 'defensive tackle', DL: 'defensive lineman', NT: 'nose tackle',
    SAM: 'Sam linebacker', MIKE: 'Mike linebacker', WILL: 'Will linebacker', LB: 'linebacker',
    OLB: 'outside linebacker', MLB: 'middle linebacker', ILB: 'inside linebacker',
    CB: 'cornerback', DB: 'defensive back', FS: 'free safety', SS: 'strong safety', S: 'safety',
    K: 'kicker', PK: 'kicker', P: 'punter', ATH: 'athlete'
  };
  function sayPos(p) { return SAY_POS[String(p || '').toUpperCase()] || p; }
  function cap1(x) { return x ? String(x).charAt(0).toUpperCase() + String(x).slice(1) : x; }
  function list2(arr) { return arr.length > 1 ? arr.slice(0, -1).join(', ') + ' and ' + arr[arr.length - 1] : (arr[0] || ''); }
  var STATE_NAMES = {
    AL: 'Alabama', AK: 'Alaska', AZ: 'Arizona', AR: 'Arkansas', CA: 'California', CO: 'Colorado', CT: 'Connecticut',
    DE: 'Delaware', FL: 'Florida', GA: 'Georgia', HI: 'Hawaii', ID: 'Idaho', IL: 'Illinois', IN: 'Indiana', IA: 'Iowa',
    KS: 'Kansas', KY: 'Kentucky', LA: 'Louisiana', ME: 'Maine', MD: 'Maryland', MA: 'Massachusetts', MI: 'Michigan',
    MN: 'Minnesota', MS: 'Mississippi', MO: 'Missouri', MT: 'Montana', NE: 'Nebraska', NV: 'Nevada',
    NH: 'New Hampshire', NJ: 'New Jersey', NM: 'New Mexico', NY: 'New York', NC: 'North Carolina',
    ND: 'North Dakota', OH: 'Ohio', OK: 'Oklahoma', OR: 'Oregon', PA: 'Pennsylvania', RI: 'Rhode Island',
    SC: 'South Carolina', SD: 'South Dakota', TN: 'Tennessee', TX: 'Texas', UT: 'Utah', VT: 'Vermont',
    VA: 'Virginia', WA: 'Washington', WV: 'West Virginia', WI: 'Wisconsin', WY: 'Wyoming', DC: 'Washington, D.C.'
  };
  /* [abbreviation pattern, one, many, only with a number in front]. The
     last flag is for the ones that are also ordinary words or names: "Pat",
     "car", "rec". Order matters: touchdowns and yards go before catches so
     "rec TD" is a receiving touchdown and not "catch TD". */
  var SAY_STAT = [
    ['tds?', 'touchdown', 'touchdowns'],
    ['ints?', 'interception', 'interceptions'],
    ['yds?|yrds?', 'yard', 'yards'],
    ['cmps?|comps?', 'completion', 'completions'],
    ['atts?', 'attempt', 'attempts', true],
    ['cars?|carr?', 'carry', 'carries', true],
    ['recs?', 'catch', 'catches', true],
    ['tgts?', 'target', 'targets'],
    ['scks?|sks?', 'sack', 'sacks'],
    ['tkls?|tcks?', 'tackle', 'tackles'],
    ['tfls?', 'tackle for loss', 'tackles for loss'],
    ['ffs?', 'forced fumble', 'forced fumbles'],
    ['frs?', 'fumble recovery', 'fumble recoveries', true],
    ['fums?|fmbs?', 'fumble', 'fumbles'],
    ['pbus?|pds?', 'pass breakup', 'pass breakups'],
    ['qbhs?', 'quarterback hurry', 'quarterback hurries'],
    ['fgs?', 'field goal', 'field goals'],
    ['xps?|pats?', 'extra point', 'extra points', true],
    ['krs?', 'kick return', 'kick returns', true],
    ['prs?', 'punt return', 'punt returns', true],
    ['pens?', 'penalty', 'penalties', true],
    ['drps?', 'drop', 'drops']
  ].map(function (e) {
    return {
      re: new RegExp('(\\d+(?:\\.\\d+)?\\s*)?\\b((?:rush(?:ing)?|pass(?:ing)?|rec(?:eiving)?|ret(?:urn)?)\\s+)?\\b(' + e[0] + ')\\b(?![.\\/]\\w)', 'gi'),
      one: e[1], many: e[2], needsNum: !!e[3]
    };
  });
  var SAY_MOD = { rush: 'rushing', rushing: 'rushing', pass: 'passing', passing: 'passing', rec: 'receiving', receiving: 'receiving', ret: 'return', return: 'return' };
  var ORDINAL = { 1: 'first', 2: 'second', 3: 'third', 4: 'fourth', 5: 'fifth' };
  /* Positions inside typed text: only the unmistakable ones, in capitals.
     SAM, MIKE and WILL are names, OT is overtime, DE is Delaware, and a lone
     C or S is anything. */
  var SAY_POS_RE = new RegExp('\\b(' + Object.keys(SAY_POS).filter(function (k) {
    return k.length > 1 && ['SAM', 'MIKE', 'WILL', 'OT', 'DE'].indexOf(k) < 0;
  }).join('|') + ')(s?)\\b(?!\\.\\w)', 'g');

  function spoken(s) {
    s = String(s == null ? '' : s);
    if (!s) return s;
    s = s
      .replace(/\b([A-Z])\.(?=[A-Z][a-z])/g, '$1. ')             /* J.Carty */
      .replace(/\bNo\. ?(\d{1,2})\b/g, 'number $1')                /* No. 5 USC */
      .replace(/\bw\/o\b/gi, 'without').replace(/\bw\/\s*/gi, 'with ')
      .replace(/(\d+)\s*(?:\/|-for-)\s*(\d+)/gi, '$1 of $2')
      .replace(/\b2\s*-?\s*pts?\b(?:\s*conv(?:ersion)?s?\b)?/gi, 'two-point conversion')
      .replace(/(\d)\s*\+/g, '$1-plus')
      .replace(/(\d)\s*%/g, '$1 percent')
      .replace(/\b([1-5])(?:st|nd|rd|th)\b/gi, function (m, d) { return ORDINAL[d]; })
      .replace(/\b(first|second|third|fourth)\s*(?:&|-?and-?|-)\s*(\d+|goal|long|short|inches)\b/gi, '$1 and $2')
      .replace(/\b(in|during)\s+Q([1-4])\b/gi, function (m, w, d) { return w + ' the ' + ORDINAL[d] + ' quarter'; })
      .replace(/\bQ([1-4])\b/g, function (m, d) { return ORDINAL[d] + ' quarter'; })
      .replace(/\b2OT\b/g, 'double overtime').replace(/\bOT\b/g, 'overtime')
      .replace(/\blng\b\.?:?\s*(\d+)/gi, 'a long of $1')
      .replace(/\bypc\b/gi, 'yards per carry').replace(/\bypa\b/gi, 'yards per attempt').replace(/\bypr\b/gi, 'yards per catch')
      .replace(/\bavg\b\.?/gi, 'average').replace(/\b(?:qbr|rtg)\b/gi, 'passer rating')
      .replace(/\bpick[\s-]?6\b/gi, 'pick-six')
      /* "45 yd FG" is a 45-yard field goal, not "45 yards field goal" */
      .replace(/(\d+)\s*-?\s*(?:yds?|yards?)\s+(?=(?:fgs?|field goals?|tds?|touchdowns?|run|pass|catch|reception|return|punt|scramble|strike|score|gain|loss|line|bomb|shot|completion)\b)/gi, '$1-yard ')
      /* "3TD" -> "3 TD", so the number is found */
      .replace(/(\d)(tds?|ints?|yds?|scks?|sks?|ffs?|fgs?|tfls?|pds?|pbus?|recs?|cars?|atts?|xps?|drps?|tkls?)\b/gi, '$1 $2');
    SAY_STAT.forEach(function (e) {
      s = s.replace(e.re, function (m, num, mod, abbr) {
        if (e.needsNum && !num) return m;
        var n = num ? parseFloat(num) : null;
        var many = n != null ? n !== 1 : /s$/i.test(abbr);
        return (num ? num.trim() + ' ' : '') + (mod ? SAY_MOD[mod.trim().toLowerCase()] + ' ' : '') + (many ? e.many : e.one);
      });
    });
    return s
      .replace(/\b(rush|pass|rec)\s+(?=yards?\b|touchdowns?\b|attempts?\b)/gi, function (m, w) { return SAY_MOD[w.toLowerCase()] + ' '; })
      .replace(SAY_POS_RE, function (m, p, pl) { return (p === 'OL' ? 'offensive line' : SAY_POS[p]) + pl; })
      .replace(/\s*&\s*/g, ' and ').replace(/\s@\s/g, ' at ').replace(/\bvs\.?(?=\s)/gi, 'versus')
      .replace(/ {2,}/g, ' ');
  }

  /* ---------- the box score ----------
     Every number is blank until typed, and 0 is a real answer: nobody
     turning it over, 0 of 2 on fourth down. Games saved before these fields
     existed kept third downs and penalties as text; that is read here, so
     old games argue with the new numbers without being re-entered. */
  var BOX = [
    ['rushFor', -200, 1000], ['rushAgainst', -200, 1000], ['passFor', -50, 1000], ['passAgainst', -50, 1000],
    ['yardsFor', -200, 1500], ['yardsAgainst', -200, 1500], ['toFor', 0, 20], ['toAgainst', 0, 20],
    ['thirdFor', 0, 40], ['thirdForAtt', 0, 40], ['thirdAgainst', 0, 40], ['thirdAgainstAtt', 0, 40],
    ['fourthFor', 0, 20], ['fourthForAtt', 0, 20], ['fourthAgainst', 0, 20], ['fourthAgainstAtt', 0, 20],
    ['penFor', 0, 40], ['penForYds', 0, 400], ['penAgainst', 0, 40], ['penAgainstYds', 0, 400],
    /* how the points actually arrived. Losing to five field goals is a
       different game from losing to five touchdowns, and the panel could not
       tell the difference until it could see this. */
    ['tdFor', 0, 20], ['tdAgainst', 0, 20], ['fgFor', 0, 12], ['fgAgainst', 0, 12],
    ['rzFor', 0, 20], ['rzForAtt', 0, 20], ['rzAgainst', 0, 20], ['rzAgainstAtt', 0, 20],
    /* and how it was called: 44 throws for 71 yards is a play-sheet problem */
    ['rushAttFor', 0, 90], ['passAttFor', 0, 90],
    /* a pick six is seven points the offense never had to earn, and the
       panel was reading those scoreboards as if the offense had */
    ['defTdFor', 0, 6], ['defTdAgainst', 0, 6]
  ];
  function blankInt(v, lo, hi) { return v === '' || v == null || !/\d/.test(String(v)) ? '' : int(v, lo, hi); }
  function pairOf(s) {
    var m = /(\d+)\s*(?:of|for|\/|-|–)\s*(\d+)/i.exec(String(s || ''));
    return m ? [+m[1], +m[2]] : null;
  }
  function boxOf(g) {
    var b = {};
    BOX.forEach(function (f) { b[f[0]] = blankInt(g[f[0]], f[1], f[2]); });
    var t = pairOf(g.thirdDown), p = pairOf(g.penalties);
    if (t && b.thirdFor === '' && b.thirdForAtt === '') { b.thirdFor = t[0]; b.thirdForAtt = t[1]; }
    if (p && b.penFor === '' && b.penForYds === '') { b.penFor = p[0]; b.penForYds = p[1]; }
    if (b.yardsFor === '' && b.rushFor !== '' && b.passFor !== '') b.yardsFor = b.rushFor + b.passFor;
    if (b.yardsAgainst === '' && b.rushAgainst !== '' && b.passAgainst !== '') b.yardsAgainst = b.rushAgainst + b.passAgainst;
    return b;
  }
  function boxHasAny(b) { return BOX.some(function (f) { return b[f[0]] !== ''; }); }

  /* The printed table under THE NUMBERS. Not voiced -- it is for whoever
     reads the PDF -- so it can be a table. */
  function boxLines(b) {
    var rows = [];
    var cell = function (v) { return v === '' ? '—' : String(v); };
    var pair = function (a, c, word) { return a === '' && c === '' ? '—' : cell(a) + ' ' + word + ' ' + cell(c); };
    var row = function (label, us, them) {
      if (us === '—' && them === '—') return;
      rows.push('   ' + (label + '                  ').slice(0, 18) + (us + '             ').slice(0, 13) + them);
    };
    row('Rushing yards', cell(b.rushFor), cell(b.rushAgainst));
    row('Passing yards', cell(b.passFor), cell(b.passAgainst));
    row('Total yards', cell(b.yardsFor), cell(b.yardsAgainst));
    row('Turnovers', cell(b.toFor), cell(b.toAgainst));
    row('Third downs', pair(b.thirdFor, b.thirdForAtt, 'of'), pair(b.thirdAgainst, b.thirdAgainstAtt, 'of'));
    row('Fourth downs', pair(b.fourthFor, b.fourthForAtt, 'of'), pair(b.fourthAgainst, b.fourthAgainstAtt, 'of'));
    row('Penalties', pair(b.penFor, b.penForYds, 'for'), pair(b.penAgainst, b.penAgainstYds, 'for'));
    row('Touchdowns', cell(b.tdFor), cell(b.tdAgainst));
    row('Defense / ST TDs', cell(b.defTdFor), cell(b.defTdAgainst));
    row('Field goals', cell(b.fgFor), cell(b.fgAgainst));
    row('Red zone', pair(b.rzFor, b.rzForAtt, 'of'), pair(b.rzAgainst, b.rzAgainstAtt, 'of'));
    row('Run / pass', b.rushAttFor === '' && b.passAttFor === '' ? '—' : cell(b.rushAttFor) + ' / ' + cell(b.passAttFor), '—');
    if (rows.length) rows.unshift('   ' + '                  ' + 'US           THEM');
    return rows;
  }

  /* What each number means for the game, as something the analyst can say
     and something the ex-player can push back on. Weight is how much of the
     result the number explains: turnovers first because they swing the most
     games, a result that disagrees with the yardage next because that is the
     argument, then the stats that decide drives. Only numbers somebody typed
     in are ever mentioned. */
  function readBox(b, g, pick, T) {
    T = T || {};
    T.us = T.us || 'They'; T.them = T.them || 'them'; T.P = T.P || PERSONA.player.M; T.ctx = T.ctx || { avg: {} };
    /* team totals shrink with shorter quarters, so the bars for "a big
       rushing day" shrink with them */
    var Q = quarterScale();
    var won = g.result === 'W', tied = g.result === 'T';
    /* measured against what this team usually does, once there are games to
       measure against */
    var vsAvg = function (k, v, doing) {
      var a = T.ctx.avg[k];
      if (a == null || Math.abs(v - a) < 50 * Q) return '';
      return ' And that’s way ' + (v > a ? 'above' : 'below') + ' the ' + a + ' they’d been ' + doing + '.';
    };
    var m = gameMargin(g);
    var say = function (n) { return n < 0 ? 'minus ' + -n : String(n); };
    var has = function (k) { return b[k] !== ''; };
    var plural = function (n, one, many) { return n + ' ' + (n === 1 ? one : many); };
    var I = [];
    var add = function (key, weight, analyst, player) { I.push({ key: key, weight: weight, analyst: analyst, player: player, order: I.length }); };

    /* turnovers */
    if (has('toFor') || has('toAgainst')) {
      var toDiff = int(b.toAgainst, 0, 99) - int(b.toFor, 0, 99);
      if (toDiff < 0) {
        add('to', 5, T.us + ' lost the turnover battle by ' + -toDiff + (won ? ' and won anyway' : '') + '. Teams that do that lose about seven times in ten. That is the base rate, not a story I am telling you. Every one of those is a possession gone, and usually a short field for the other side.',
          pick([
            'See, this is where you and I live in different buildings. Turnovers are not a base rate. They are a man not wrapping up, or a quarterback getting hit as he throws because somebody lost a one-on-one.',
            'Every one of those numbers has a human being attached to it. You said seven in ten. I say somebody was careless with the football. Those are the same sentence.',
            'I do not care about the rate. I care about which play it happened on and who was standing there.'
          ]));
      } else if (toDiff > 0) {
        add('to', 5, won
          ? 'Plus ' + toDiff + ' in takeaways, and that is most of your margin right there. Every takeaway is an extra possession, usually on a short field. Take those away and this is a different broadcast.'
          /* on a loss there is no margin for the takeaways to explain */
          : 'Plus ' + toDiff + ' in takeaways and they still ' + (tied ? 'could not win it' : 'lost by ' + m) + '. Win the turnover battle and not the game, and the problem is everything else.',
          pick([
            'That is effort. Takeaways do not fall out of the sky. Somebody ran through a ball carrier and somebody else was hustling to be there when it came out.',
            'You call it a stat. I call it eleven men running to the football.'
          ]));
      } else if (int(b.toFor, 0, 99) === 0) {
        add('to', 2, 'Nobody turned it over. Not once, either side. That means nobody gets to hide behind a fluke. This one was decided by execution.',
          'Clean football. Protect the ball and you give yourself a chance every week. Nobody talks about it because nothing happened.');
      } else {
        add('to', 1, 'Even in turnovers, which means nobody gets to hide behind the football. This was decided by execution.',
          'Then it comes down to who blocked and who tackled. My kind of game.');
      }
    }

    /* the result against the yardage */
    if (has('yardsFor') && has('yardsAgainst')) {
      var yd = b.yardsFor - b.yardsAgainst;
      if (won && yd <= -50 * Q) {
        add('yds', 4, T.us + ' got outgained by ' + -yd + ' yards and still won. That is usually turnovers, special teams, or a couple of big plays, and none of those are promised to show up next week.',
          pick(['A win is a win. Yards do not go on the scoreboard. They made the plays when it counted.',
                T.P.been + ' You bend, you do not break, and you get on the bus a winner.']));
      } else if (!won && !tied && yd >= 50 * Q) {
        add('yds', 4, 'Here’s the one that should drive the staff crazy. ' + T.us + ' outgained ' + T.them + ' by ' + yd + ' yards and lost. Yards between the twenties do not count. That is the red zone, or giving the ball away, and it is fixable, which somehow makes it worse.',
          'That is finishing. You drive it all the way down there and kick field goals, you lose football games. Punch it in.');
      } else if (Math.abs(yd) >= 150 * Q) {
        add('yds', 2, yd > 0
          ? T.us + ' outgained ' + T.them + ' by ' + yd + ' yards, ' + say(b.yardsFor) + ' to ' + say(b.yardsAgainst) + '. When the gap is that big, the scoreboard is telling the truth. It was not a fluke.'
          : 'Outgained by ' + -yd + ' yards, ' + say(b.yardsFor) + ' to ' + say(b.yardsAgainst) + '. That is not bad luck. That is getting beaten at the line of scrimmage, snap after snap.',
          yd > 0 ? 'They physically dominated them. That is what that number means to me.'
                 : 'They got pushed around. I do not need a spreadsheet to tell me that. I watched it.');
      } else {
        add('yds', 1, 'Total yards were ' + say(b.yardsFor) + ' to ' + say(b.yardsAgainst) + '. Close enough that yardage does not explain this one.',
          'Which is why you watch the tape and not the sheet.');
      }
    }

    /* running the ball */
    if (has('rushFor')) {
      var rf = b.rushFor;
      if (rf >= 200 * Q) {
        add('rushFor', 3, T.us + ' ran for ' + rf + ' yards. That is how you control a football game. The clock goes away, their offense sits there watching it happen, and the safeties start creeping up so you can go over the top.' + vsAvg('rushFor', rf, 'averaging on the ground'),
          pick(['That is the offensive line, and nobody ever puts them on a graphic. ' + rf + ' yards on the ground means five men up front moved grown men where they did not want to go.',
                'You run for ' + rf + ', you are telling the other sideline you are tougher than they are. By the fourth quarter, they believed it.']));
      } else if (rf < 90 * Q) {
        add('rushFor', won ? 2 : 3, 'Only ' + say(rf) + ' rushing yards. When you cannot run, you are one-dimensional. The defense stops respecting the run, pins its ears back and comes after the quarterback, and every third down turns into third and long.' + vsAvg('rushFor', rf, 'averaging on the ground'),
          T.P.trenches + ' That is the line losing at the point of attack, and no play call fixes it.');
      } else {
        add('rushFor', 1, 'They ran for ' + rf + '. Fine. Not the story either way.',
          'Fine is not a word I ever want to hear about a run game.');
      }
    }
    if (has('rushAgainst')) {
      var ra = b.rushAgainst;
      if (ra >= 200 * Q) {
        add('rushAgainst', 3, 'The number I would lose sleep over is ' + ra + ' rushing yards allowed. A team that can run on you does not have to take a single risk, and it can drain the clock whenever it wants.' + vsAvg('rushAgainst', ra, 'giving up on the ground'),
          'Scheme had nothing to do with it. That is want-to. Getting off blocks, fitting your gap, wrapping up. You get run on for ' + ra + ', that is a toughness question, and they are going to hear about it in the film room.');
      } else if (ra < 90 * Q) {
        add('rushAgainst', 2, T.us + ' held ' + T.them + ' to ' + say(ra) + ' yards on the ground. Take the run away and an offense becomes predictable. The defense knew the pass was coming.',
          'The front seven owned the line of scrimmage. That is where football games are won. Everything else is decoration.');
      }
    }

    /* throwing it */
    if (has('passFor')) {
      var pf = b.passFor;
      var ranWell = has('rushFor') && b.rushFor >= 200 * Q, ranBadly = has('rushFor') && b.rushFor < 90 * Q;
      if (pf >= 300 * Q) {
        var garbage = !won && !tied && m >= 14;
        add('passFor', 2, pf + ' passing yards' + (ranBadly
          ? ', and do not mistake that for balance. They could not run, so they had to throw.'
          : garbage
            ? ', and I would discount some of it. Passing yards pile up when the other team is sitting on a lead and giving you everything underneath.'
            : '. That stretches a defense vertically, and it is part of why everything else opened up.') + vsAvg('passFor', pf, 'averaging through the air'),
          garbage ? 'Do not tell me garbage time. The kid was still out there competing when everybody else had stopped.'
                  : 'The quarterback stood in there and took shots to make those throws. Give the man his flowers.');
      } else if (pf < 150 * Q) {
        add('passFor', won && ranWell ? 1 : 2, won && ranWell
          ? 'Only ' + say(pf) + ' through the air, and it did not matter, because they never needed to throw.'
          : 'Just ' + say(pf) + ' passing yards. If you cannot throw, the defense puts eight men in the box and dares you to, and the run game dies with it.',
          won && ranWell ? 'Why would you throw it? You are running it down their throats. Keep doing that.'
                         : 'Receivers have to win their routes and the quarterback has to have time. That is on all of them, not just the man under center.');
      }
    }
    if (has('passAgainst')) {
      var pa = b.passAgainst;
      if (pa >= 300 * Q) {
        add('passAgainst', 3, T.us + ' gave up ' + pa + ' yards through the air. That is the secondary getting targeted and losing, and it usually means explosive plays, the kind that flip field position in one snap.',
          'Corners on an island all day with no pass rush to help them. You cannot cover forever. That is a scheme problem before it is a player problem.');
      } else if (pa < 150 * Q) {
        add('passAgainst', 2, T.us + ' held ' + T.them + ' to ' + say(pa) + ' passing yards. The secondary won its matchups, and that let the front take chances.',
          'That is a pass rush. The quarterback never got comfortable, and a quarterback who is not comfortable does not throw for yards.');
      }
    }

    /* third down: whether drives lived or died */
    if (has('thirdForAtt') && b.thirdForAtt > 0) {
      var tf = int(b.thirdFor, 0, b.thirdForAtt), tfa = b.thirdForAtt, tfp = Math.round(tf / tfa * 100);
      var usual = T.ctx.avg.thirdPct != null && Math.abs(tfp - T.ctx.avg.thirdPct) >= 10 ? ' They came in converting ' + T.ctx.avg.thirdPct + ' percent.' : '';
      if (tfa >= 4 && tfp >= 50) {
        add('thirdFor', 3, tf + ' of ' + tfa + ' on third down. That is ' + tfp + ' percent, and anything over about 45 is elite. Converting third downs keeps drives alive, keeps your own defense resting on the sideline, and never lets the other offense find a rhythm.' + usual,
          'Third down is the grown-man down. Everybody in the stadium knows what is coming and you convert anyway. That is execution, and that is the players.');
      } else if (tfa >= 4 && tfp < 34) {
        add('thirdFor', won ? 2 : 3, T.us + ' was ' + tf + ' of ' + tfa + ' on third down. ' + tfp + ' percent. Every failed third down is a punt, a drive that died, and the defense back on the field before it has caught its breath.' + usual,
          'Third and long all day, and that starts on first down. Stay ahead of the chains and third down takes care of itself.');
      } else {
        add('thirdFor', 1, tf + ' of ' + tfa + ' on third down, ' + tfp + ' percent. Middle of the road. Nothing to build a case on.',
          'Middle of the road is where you get run over.');
      }
    }
    if (has('thirdAgainstAtt') && b.thirdAgainstAtt > 0) {
      var ta = int(b.thirdAgainst, 0, b.thirdAgainstAtt), taa = b.thirdAgainstAtt, tap = Math.round(ta / taa * 100);
      if (taa >= 4 && tap >= 50) {
        add('thirdAgainst', 3, T.them + ' converted ' + ta + ' of ' + taa + ' on third down. ' + tap + ' percent. That is the defense doing the hard part, getting them to third down, and then not getting off the field. Nothing wears a defense out faster.',
          'You got them to third down! That is the job half done, and then you let them off the hook. That is tackling, and eyes in the right place.');
      } else if (taa >= 4 && tap <= 30) {
        add('thirdAgainst', 3, 'And the defense held them to ' + ta + ' of ' + taa + ' on third down. Get off the field like that and you hand your own offense extra possessions all afternoon.',
          'That is a defense that wanted to get back to the sideline. You love to see it.');
      } else {
        add('thirdAgainst', 1, T.us + ' allowed ' + ta + ' of ' + taa + ' on third down. About average.',
          'Average does not win you a conference.');
      }
    }

    /* fourth down: the gambles */
    if (has('fourthForAtt') && b.fourthForAtt > 0) {
      var ff = int(b.fourthFor, 0, b.fourthForAtt), ffa = b.fourthForAtt;
      if (ff === ffa) {
        add('fourthFor', ffa >= 2 ? 2 : 1, T.us + ' went for it on fourth down ' + (ffa === 1 ? 'once and converted' : ffa + ' times and converted every one') + '. That is a staff playing to win, and every conversion is a possession they got to keep.',
          'Love it. The coach trusted his guys, and his guys paid him back.');
      } else {
        add('fourthFor', !won && m <= 8 ? 4 : 2, (ff === 0 ? T.us + ' went 0 for ' + ffa : T.us + ' was ' + ff + ' of ' + ffa) + ' on fourth down. A failed fourth down is a turnover by another name, and it usually hands the other side a short field.',
          'I will never criticize a coach for going for it. Call the play, then block the play. That is execution, not courage.');
      }
    }
    if (has('fourthAgainstAtt') && b.fourthAgainstAtt > 0 && int(b.fourthAgainst, 0, 20) > 0) {
      var fa = int(b.fourthAgainst, 0, b.fourthAgainstAtt);
      add('fourthAgainst', 1, T.them + ' converted ' + fa + ' of ' + b.fourthAgainstAtt + ' on fourth down against this defense, and a stop there would have been as good as a turnover.',
        'Fourth down is a gut check, and the defense did not win it.');
    }

    /* flags */
    if (has('penFor')) {
      var pn = b.penFor, py = b.penForYds;
      if (pn >= 9 * Q || (py !== '' && py >= 80 * Q)) {
        add('penFor', 2, plural(pn, 'penalty', 'penalties') + (py !== '' ? ' for ' + py + ' yards' : '') + '. ' + (py !== '' && py >= 80 ? 'That is most of a football field handed away. ' : '') + 'Flags kill your own drives and keep theirs going. And they are the easiest thing in the sport to fix.',
          'That is discipline, and discipline is coaching. I will put that one on the staff.');
      } else if (pn <= 3) {
        add('penFor', 1, 'Only ' + plural(pn, 'penalty', 'penalties') + '. Disciplined. That does not win games on its own, but it stops you losing them.',
          'Clean football. Nobody talks about it, but it matters.');
      }
    }
    if (has('penAgainst') && (b.penAgainst >= 9 * Q || (b.penAgainstYds !== '' && b.penAgainstYds >= 80 * Q))) {
      add('penAgainst', 1, T.them + ' gave away ' + plural(b.penAgainst, 'penalty', 'penalties') + (b.penAgainstYds !== '' ? ' for ' + b.penAgainstYds + ' yards' : '') + '. That is free yardage.',
        'Take the gifts. Good teams do.');
    }

    return I.sort(function (a, c) { return c.weight - a.weight || a.order - c.order; });
  }

  /* Seeded, so one game always reads the same way but two in a row do not
     open with the same sentence. */
  function picker(seed) {
    var s = (seed >>> 0) || 1;
    return function (arr) {
      s = (s * 1664525 + 1013904223) >>> 0;
      return arr[Math.floor(s / 4294967296 * arr.length)];
    };
  }

  /* ---------- reading a player's stat line ----------
     The panel used to take the verdict ("Balled out") and hype whatever
     was attached to it, so 134 passing yards got the same treatment as 400,
     and a quarterback with two touchdown passes was said to have had "no
     help" -- when two touchdown passes means somebody caught them.

     What a normal game looks like (FBS, 2024-25, full-length games): a team
     throws for about 220 yards and runs for about 160, 4.6 yards a carry,
     around 400 yards and 28 points, roughly 62 percent completions and 7.2
     yards an attempt. A starting quarterback's 300-yard day is big, a
     back's 100 is good, a receiver's 100 is good, a linebacker's double-digit
     tackles is a busy day. Rates (completion percentage, yards a carry, a
     catch or an attempt) do not depend on how long the game is; counting
     stats do.

     CFB 27 quarters are shorter. Community testing puts 12-minute quarters
     with the accelerated clock at about a real game's snap count; 5-minute
     quarters give far fewer plays. But a game you play yourself runs more
     efficiently than a sim, and the user -- who plays 5-minute quarters --
     calls 134 passing yards an ordinary day. That puts 5 minutes at about
     0.6 of a full game, and 13 minutes or more at a full one. */
  function quarterScale() {
    var q = int(state.quarterLen == null ? 5 : state.quarterLen, 3, 15);
    return Math.min(1, 0.35 + q * 0.05);
  }

  /* [ordinary, good, great] for a starter in a full-length game */
  var BENCH = {
    QB:   { passYds: [220, 280, 350], passTd: [1.6, 3, 4], rushYds: [25, 60, 100] },
    HB:   { rushYds: [75, 110, 160], rushTd: [0.6, 1.5, 2.5], recYds: [15, 45, 80], carries: [14, 22, 30] },
    WR:   { recYds: [55, 95, 140], catches: [4, 7, 10], recTd: [0.4, 1, 2] },
    TE:   { recYds: [35, 65, 100], catches: [3, 5, 8], recTd: [0.3, 1, 2] },
    OL:   {},
    EDGE: { tackles: [3, 5, 8], sacks: [0.4, 1, 2], tfl: [0.8, 1.5, 3] },
    DT:   { tackles: [3, 5, 8], sacks: [0.3, 1, 2], tfl: [0.6, 1.5, 3] },
    LB:   { tackles: [6, 9, 13], sacks: [0.3, 1, 2], tfl: [0.7, 1.5, 3], pbu: [0.3, 1, 2], defInts: [0.1, 1, 2] },
    CB:   { tackles: [4, 6, 9], pbu: [0.6, 2, 3], defInts: [0.1, 1, 2] },
    S:    { tackles: [5, 8, 11], pbu: [0.5, 1, 3], defInts: [0.1, 1, 2] },
    K:    { fgMade: [1, 3, 4] },
    P:    {}
  };
  /* rates: [ordinary, good, great], never scaled */
  var RATES = {
    compPct: [62, 68, 75], ypa: [7.2, 8.5, 10], ypc: [4.6, 5.8, 7.5], ypr: [12, 15, 19]
  };
  var WORD_TO_NUM = { a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12 };

  function statsOf(line, pos) {
    var grp = groupOf(normalisePos(pos || '') || String(pos || '').toUpperCase());
    var t = ' ' + spoken(line || '').toLowerCase()
      .replace(/\b(a|an|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve)\s+(?=(touchdowns?|scores?|interceptions?|picks?|fumbles?|sacks?|drops?|catches|carries|tackles?|pass breakups?|forced fumbles?|field goals?|missed))/g,
        function (m, w) { return WORD_TO_NUM[w] + ' '; }) + ' ';
    var st = {};
    var num = function (re) { var m = re.exec(t); return m ? parseFloat(m[1]) : null; };
    var kind = function (mod, before) {
      if (/pass/.test(mod || '')) return 'pass';
      if (/rush/.test(mod || '')) return 'rush';
      if (/receiv/.test(mod || '')) return 'rec';
      if (/catch|reception/.test(before)) return 'rec';
      if (/carr|rush/.test(before)) return 'rush';
      if (/ of \d+|completion|attempt|throw/.test(before)) return 'pass';
      return grp === 'QB' ? 'pass' : grp === 'HB' ? 'rush' : (grp === 'WR' || grp === 'TE') ? 'rec' : 'rush';
    };
    var m, re;
    var ff = num(/(\d+) forced fumbles?/);
    if (ff != null) { st.ff = ff; t = t.replace(/\d+ forced fumbles?/g, ' '); }
    var tfl = num(/(\d+(?:\.\d+)?) tackles? for loss/);
    if (tfl != null) { st.tfl = tfl; t = t.replace(/\d+(?:\.\d+)? tackles? for loss/g, ' '); }
    var fgPair = /field goals? (\d+) of (\d+)|(\d+) of (\d+) (?:on )?field goals?/.exec(t);
    if (fgPair) { st.fgMade = +(fgPair[1] || fgPair[3]); st.fgAtt = +(fgPair[2] || fgPair[4]); t = t.replace(fgPair[0], ' '); }
    var missed = /missed (\d+)?\s*(?:[\d-]+-yard )?field goals?/.exec(t);
    if (missed) st.fgMissed = missed[1] ? +missed[1] : 1;
    var lng = num(/a long of (\d+)/);
    if (lng != null) st.long = lng;
    var pair = /(\d+) of (\d+)/.exec(t);
    if (pair && grp !== 'K') { st.comp = +pair[1]; st.att = +pair[2]; }
    re = /(\d+)(?:-yard)?\s+(rushing |passing |receiving |return )?yards?\b/g;
    while ((m = re.exec(t))) {
      var k = kind(m[2], t.slice(Math.max(0, m.index - 28), m.index)) + 'Yds';
      if (st[k] == null) st[k] = +m[1];
    }
    re = /(\d+)\s+(rushing |passing |receiving |return )?(?:touchdowns?|scores?)\b/g;
    while ((m = re.exec(t))) {
      var tk = kind(m[2], t.slice(Math.max(0, m.index - 28), m.index)) + 'Td';
      st[tk] = (st[tk] || 0) + (+m[1]);
    }
    var ints = num(/(\d+) (?:interceptions?|picks?)\b/);
    if (ints != null) { if (grp === 'QB') st.ints = ints; else st.defInts = ints; }
    var attn = num(/(\d+) attempts?/); if (attn != null && st.att == null) st.att = attn;
    var car = num(/(\d+) carries/); if (car != null) st.carries = car;
    var cat = num(/(\d+) (?:catches|receptions?)/); if (cat != null) st.catches = cat;
    var tk2 = num(/(\d+) tackles?\b/); if (tk2 != null) st.tackles = tk2;
    /* Sacks go to whoever the line says they go to. "Allowed" or "given up"
       is a sack conceded whatever the position, and a lineman never records
       one of his own -- that is the whole job. */
    var skAllowed = num(/(\d+(?:\.\d+)?) sacks? (?:allowed|given up|surrendered|conceded)/);
    if (skAllowed == null) skAllowed = num(/(?:allowed|gave up|surrendered|conceded) (\d+(?:\.\d+)?) sacks?/);
    var sk = num(/(\d+(?:\.\d+)?) sacks?\b/);
    if (sk == null) sk = num(/sacked (\d+) times?/);
    if (sk == null) sk = num(/(\d+) times? sacked/);
    if (skAllowed != null) { st.sacksAllowed = skAllowed; }
    else if (sk != null) {
      if (grp === 'QB') st.sacked = sk;
      else if (grp === 'OL') st.sacksAllowed = sk;
      else st.sacks = sk;
    }
    var pb = num(/(\d+) pass breakups?/); if (pb != null) st.pbu = pb;
    var fum = num(/(\d+) fumbles?\b/); if (fum != null) st.fumbles = fum;
    var dr = num(/(\d+) drops?\b/); if (dr != null) st.drops = dr;
    st.group = grp;
    return st;
  }

  var LEVEL_WORDS = ['a quiet day', 'a solid day', 'a good day', 'a big day', 'a monster day'];

  /* How good the line actually is, in words the panel can use honestly. */
  function gradeLine(p, s) {
    var st = statsOf(p.line, p.pos);
    var grp = st.group;
    var bench = BENCH[grp] || {};
    var levels = [], plus = [], minus = [], facts = [];
    var levelOf = function (v, b, scale) {
      var k = scale == null ? s : scale;
      if (v >= b[2] * 1.3 * k) return 4;
      if (v >= b[2] * k) return 3;
      if (v >= b[1] * k) return 2;
      if (v >= b[0] * 0.7 * k) return 1;
      return 0;
    };
    var say = function (n, one, many) { return n + ' ' + (n === 1 ? one : many); };
    Object.keys(bench).forEach(function (k) {
      if (st[k] == null) return;
      var lv = levelOf(st[k], bench[k]);
      levels.push({ k: k, lv: lv });
    });
    /* rates, only on enough volume to mean something */
    if (grp === 'QB' && st.att >= Math.max(6, Math.round(15 * s))) {
      st.compPct = Math.round(st.comp / st.att * 100);
      levels.push({ k: 'compPct', lv: levelOf(st.compPct, RATES.compPct, 1) });
      if (st.passYds != null) { st.ypa = Math.round(st.passYds / st.att * 10) / 10; levels.push({ k: 'ypa', lv: levelOf(st.ypa, RATES.ypa, 1) }); }
    }
    if (grp === 'HB' && st.carries >= Math.max(5, Math.round(10 * s)) && st.rushYds != null) {
      st.ypc = Math.round(st.rushYds / st.carries * 10) / 10;
      levels.push({ k: 'ypc', lv: levelOf(st.ypc, RATES.ypc, 1) });
    }
    if ((grp === 'WR' || grp === 'TE') && st.catches >= 3 && st.recYds != null) {
      st.ypr = Math.round(st.recYds / st.catches * 10) / 10;
    }
    if (grp === 'K' && st.fgAtt) levels.push({ k: 'fgPct', lv: st.fgMade === st.fgAtt ? (st.fgAtt >= 3 ? 3 : 2) : st.fgMade / st.fgAtt >= 0.66 ? 1 : 0 });
    if (grp === 'K' && st.long >= 50) levels.push({ k: 'long', lv: st.long >= 55 ? 4 : 3 });

    var neg = 0;
    if (st.ints) { neg -= st.ints === 1 ? 0.5 : st.ints === 2 ? 1.5 : 2.5; minus.push(say(st.ints, 'interception', 'interceptions')); }
    if (st.fumbles) { neg -= st.fumbles; minus.push(st.fumbles === 1 ? 'a fumble' : st.fumbles + ' fumbles'); }
    if (st.drops) { neg -= st.drops * 0.7; minus.push(st.drops === 1 ? 'a drop' : st.drops + ' drops'); }
    if (st.fgMissed) { neg -= st.fgMissed; minus.push(st.fgMissed === 1 ? 'a missed field goal' : st.fgMissed + ' missed field goals'); }
    if (st.compPct != null && st.compPct < 52) { neg -= 1; minus.push('completing ' + st.compPct + ' percent of his throws'); }
    if (st.ypc != null && st.ypc < 3.2) { neg -= 1; minus.push('under ' + Math.ceil(st.ypc) + ' yards a carry'); }

    /* the combinations that actually hurt a team. Each one caps the grade,
       because no amount of volume rescues them, and each one hands the panel
       a sentence that says exactly what is wrong. */
    var combos = [], cap = 4;
    var capAt = function (n, phrase) { cap = Math.min(cap, n); if (phrase) combos.push(phrase); };
    if (grp === 'QB') {
      if (st.ints >= 1 && st.passTd != null && st.ints > st.passTd) capAt(0, 'he threw it to the other team more than he threw it to his own');
      else if (st.ints >= 1 && st.passTd != null && st.ints === st.passTd && st.ints >= 2) capAt(1, 'as many interceptions as touchdowns');
      else if (st.ints >= 2) capAt(1, say(st.ints, 'interception', 'interceptions') + ' is a losing afternoon on its own');
      if (st.ypa != null && st.ypa < 5 && st.att >= 15 * s) capAt(1, st.att + ' throws for ' + st.ypa + ' a pop, which is a lot of effort for nothing');
      if (st.compPct != null && st.compPct < 45 && st.att >= 12 * s) capAt(1, 'he completed ' + st.compPct + ' percent, so two of every three went nowhere');
      if (st.sacked >= 4) combos.push('he was on the floor ' + st.sacked + ' times');
      if (st.passYds != null && st.passYds >= 250 * s && (st.ints || 0) >= 2) combos.push('the yards are real and they are also empty, because of the giveaways');
    }
    if (grp === 'HB') {
      if (st.ypc != null && st.ypc < 3 && st.carries >= 8 * s) capAt(1, st.carries + ' carries at ' + st.ypc + ' a go is a long afternoon for everybody');
      if (st.fumbles >= 1 && (st.rushYds || 0) < 80 * s) capAt(1, 'you cannot put it on the ground on a day you are not making yards');
    }
    if ((grp === 'WR' || grp === 'TE') && st.drops >= 2) capAt(1, st.drops + ' drops, and those are completions he took off his quarterback');
    if ((grp === 'LB' || grp === 'S' || grp === 'CB') && st.tackles >= 10 && !st.tfl && !st.sacks) {
      combos.push('double-digit tackles with nothing behind the line, which usually means he is making them five yards downfield');
    }
    if (grp === 'K' && st.fgMissed >= 2) capAt(0, st.fgMissed + ' misses is points left on the field in a game decided by a score');

    if (!levels.length && !minus.length && !combos.length) return null;
    levels.sort(function (a, b) { return b.lv - a.lv; });
    var top = levels[0] ? levels[0].lv : 1;
    var second = levels[1] ? levels[1].lv : top;
    var base = Math.round(top * 0.6 + second * 0.4);
    var overall = Math.max(0, Math.min(cap, Math.round(top * 0.6 + second * 0.4 + neg)));

    /* the honest description: the stat that carried it, and what held it back */
    var lv = {}; levels.forEach(function (x) { lv[x.k] = x.lv; });
    if (grp === 'QB') {
      if (st.passYds != null) facts.push(st.passYds + ' passing yards');
      if (st.passTd) facts.push(say(st.passTd, 'touchdown pass', 'touchdown passes'));
      if (st.passTd && lv.passTd > (lv.passYds == null ? 0 : lv.passYds)) plus.push(say(st.passTd, 'touchdown', 'touchdowns') + (st.passYds != null ? ' on only ' + st.passYds + ' yards' : ''));
      else if (lv.passYds >= 2) plus.push(st.passYds + ' yards through the air');
      if (lv.compPct >= 2) plus.push('hitting ' + st.compPct + ' percent of his throws');
      if (lv.rushYds >= 2) plus.push(st.rushYds + ' yards with his legs');
    } else if (grp === 'HB') {
      if (st.rushYds != null) facts.push(st.rushYds + ' rushing yards');
      if (lv.ypc >= 2) plus.push(st.ypc + ' yards a carry');
      if (lv.rushYds >= 2) plus.push(st.rushYds + ' yards on the ground');
      if (st.rushTd) plus.push(say(st.rushTd, 'touchdown', 'touchdowns'));
      if (lv.recYds >= 2) plus.push(st.recYds + ' more as a receiver');
    } else if (grp === 'WR' || grp === 'TE') {
      if (st.recYds != null) facts.push(st.recYds + ' receiving yards');
      if (lv.recYds >= 2) plus.push(st.recYds + ' yards' + (st.catches ? ' on ' + st.catches + ' catches' : ''));
      else if (st.ypr >= RATES.ypr[1]) plus.push(st.ypr + ' yards a catch');
      if (st.recTd) plus.push(say(st.recTd, 'touchdown', 'touchdowns'));
    } else if (grp === 'K') {
      if (st.fgAtt) facts.push(st.fgMade + ' of ' + st.fgAtt + ' on field goals');
      if (st.fgAtt && st.fgMade === st.fgAtt) plus.push('perfect on field goals');
      if (st.long >= 50) plus.push('a ' + st.long + '-yarder');
    } else {
      if (st.tackles != null) facts.push(say(st.tackles, 'tackle', 'tackles'));
      if (st.defInts) plus.push(st.defInts === 1 ? 'an interception' : st.defInts + ' interceptions');
      if (st.sacks) plus.push(st.sacks === 1 ? 'a sack' : st.sacks + ' sacks');
      if (st.tfl) plus.push(st.tfl + ' ' + (st.tfl === 1 ? 'tackle' : 'tackles') + ' for loss');
      if (st.pbu >= 2) plus.push(st.pbu + ' pass breakups');
      if (st.ff) plus.push(st.ff === 1 ? 'a forced fumble' : st.ff + ' forced fumbles');
      if (lv.tackles >= 2) plus.push(st.tackles + ' tackles');
    }
    return { st: st, group: grp, overall: overall, base: base, combos: combos, label: LEVEL_WORDS[overall], plus: plus, minus: minus, facts: facts };
  }

  /* Who else is in the stat line. Yards and touchdowns through the air mean
     somebody caught them; yards on the ground mean somebody blocked; a
     receiver's big day means the ball got to him. So credit goes around,
     and "he had no help" is only said when the numbers say it: a good line
     inside a lopsided loss, a quarterback who got sacked all day, a
     receiver who was the whole passing game. */
  function teamContext(p, G, g, perfAll, bx, s) {
    if (!G) return {};
    var st = G.st, grp = G.group;
    var others = perfAll.filter(function (x) { return x !== p && x.name; });
    var inGroup = function (list) {
      return others.filter(function (x) { return list.indexOf(groupOf(normalisePos(x.pos || '') || String(x.pos || '').toUpperCase())) >= 0; });
    };
    var names = function (list) { var n = list.map(function (x) { return String(x.name).replace(/\b([A-Z])\.(?=[A-Z][a-z])/g, '$1. '); }); return n.length > 1 ? n.slice(0, -1).join(', ') + ' and ' + n[n.length - 1] : n[0]; };
    var lostBig = g.result === 'L' && gameMargin(g) >= 14;
    var out = { credit: '', excuse: '', alone: false, onHim: false };
    var good = G.overall >= 2;

    if (grp === 'QB') {
      var catchers = inGroup(['WR', 'TE', 'HB']).filter(function (x) { return x.verdict !== 'struggled'; });
      if (good && (st.passTd || st.passYds)) {
        out.credit = (catchers.length ? names(catchers) + ' made plays for him' : 'his receivers got open and caught the ball') +
          (st.sacked === 0 ? ', and the line kept him clean' : '') +
          (bx.rushFor !== '' && bx.rushFor >= 150 * s ? ', and the run game kept the defense honest' : '') + '.';
        out.alone = (st.sacked >= 3) || lostBig;
        if (st.sacked >= 3) out.aloneWhy = 'he got sacked ' + st.sacked + ' times and still made those throws';
        else if (lostBig) out.aloneWhy = 'the rest of the team didn’t keep up with him';
      } else {
        var dropper = inGroup(['WR', 'TE']).filter(function (x) { return /drop/.test(spoken(x.line || '').toLowerCase()); });
        if (st.sacked >= 3) out.excuse = 'He got sacked ' + st.sacked + ' times. You can’t throw from your back.';
        else if (dropper.length) out.excuse = names(dropper) + ' dropped balls on him. Those are completions.';
        else if (bx.rushFor !== '' && bx.rushFor < 90 * s) out.excuse = 'There was no run game, so every defender knew he had to throw.';
        else out.onHim = true;
      }
    } else if (grp === 'HB') {
      if (good) {
        out.credit = 'the offensive line was opening holes' + (bx.passFor !== '' && bx.passFor >= 200 * s ? ', and the passing game kept the safeties from crowding the box' : '') + '.';
        out.alone = lostBig && G.overall >= 3;
        if (out.alone) out.aloneWhy = 'nobody else on that offense got going';
      } else if (lostBig) out.excuse = 'They were down big. You stop handing it off when you’re chasing points.';
      else if (bx.rushFor !== '' && bx.rushFor < 90 * s && G.st.ypc != null && G.st.ypc < 3.5) out.excuse = 'Nobody ran it well. When the whole run game is stuck, that starts with the blocking.';
      else out.onHim = true;
    } else if (grp === 'WR' || grp === 'TE') {
      var qb = inGroup(['QB'])[0];
      if (good) {
        out.credit = (qb ? qb.name : 'the quarterback') + ' kept putting it where he could get it' + (bx.rushFor !== '' && bx.rushFor >= 150 * s ? ', and the run game pulled the safeties up' : '') + '.';
        if (bx.passFor !== '' && st.recYds != null && bx.passFor > 0 && st.recYds >= bx.passFor * 0.6) { out.alone = true; out.aloneWhy = 'he was pretty much the whole passing game'; }
      } else if (st.drops) out.onHim = true;
      else if (qb && qb.verdict === 'struggled') out.excuse = qb.name + ' wasn’t giving him chances. You can’t catch what doesn’t get to you.';
      else if (bx.passFor !== '' && bx.passFor < 120 * s) out.excuse = 'The whole passing game was stuck. It wasn’t just him.';
      else out.onHim = true;
    } else if (grp === 'EDGE' || grp === 'DT' || grp === 'LB') {
      if (good && st.sacks) out.credit = 'the coverage held up long enough for him to get there.';
      else if (good) out.credit = 'the guys up front kept blockers off him.';
      else if (bx.rushAgainst !== '' && bx.rushAgainst >= 200 * s) out.excuse = 'The whole front got pushed around. That’s not one guy.';
      else out.onHim = true;
    } else if (grp === 'CB' || grp === 'S') {
      var rushers = inGroup(['EDGE', 'DT', 'LB']).filter(function (x) { return /sack|pressure|hurr/.test(spoken(x.line || '').toLowerCase()); });
      if (good && st.defInts) out.credit = (rushers.length ? 'the pressure from ' + names(rushers) + ' forced that throw' : 'he read the quarterback’s eyes and jumped it') + '.';
      else if (good) out.credit = 'the pass rush made the quarterback throw early.';
      else if (bx.passAgainst !== '' && bx.passAgainst >= 250 * s) out.excuse = 'The whole secondary got picked on. There was no pass rush to help.';
      else out.onHim = true;
    } else if (grp === 'K') {
      out.onHim = !good;
    }
    return out;
  }

  /* The cast. The two who argue do it from different sources of authority
     rather than at different volumes — Mabry from having been down there,
     Harlan from the evidence — which is what lets them clash over the same
     fact instead of simply disagreeing louder. Plain names on purpose: these
     have to sound like people on a Monday morning panel, not characters.

     Each chair is written to match the voice sitting in it. Change the
     ex-player's voice to a woman's and the default name, the background and
     every "I played guard" line change with it; before, a woman's voice was
     telling listeners she spent years on the offensive line. A name somebody
     typed is theirs and is never swapped. Surnames stay the same either way,
     so speaker labels and chosen voices keep lining up. */
  var CHAIRS = {
    host:    { M: 'Dale Whitcomb',  F: 'Dana Whitcomb',    voice: 'Algieba' },
    player:  { M: 'Terrance Mabry', F: 'Tasha Mabry',      voice: 'Fenrir' },
    analyst: { M: 'Kyle Harlan',    F: 'Kelsey Harlan',    voice: 'Kore' },
    insider: { M: 'Nate Ridenour',  F: 'Natalie Ridenour', voice: 'Sadaltager' }
  };
  var PERSONA = {
    host: {
      M: { bio: ['host. Called Group of Five games on regional TV for years before', 'taking the studio chair. Keeps time, sets the question, needles both', 'of them. Never takes a side.'],
           style: 'a smooth, quick-witted studio host in his fifties who keeps the show moving and enjoys stirring the pot' },
      F: { bio: ['host. Called Group of Five games on regional TV for years before', 'taking the studio chair. Keeps time, sets the question, needles both', 'of them. Never takes a side.'],
           style: 'a smooth, quick-witted studio host in her forties who keeps the show moving and enjoys stirring the pot' }
    },
    player: {
      M: { bio: ['former player. Three years starting at guard in the Mountain West,', 'two on NFL practice squads, then into broadcasting. Argues from having', 'been in the huddle: defends players, blames coaches and scheme, no time', 'for analytics. Loud, interrupts.'],
           style: 'a big, loud former college offensive guard with a booming laugh who talks over people and gets louder and faster when he disagrees',
           trenches: 'I played guard. When your team can’t run the football, I take that personally.',
           been: 'I’ve played in games like that.',
           huddle: 'I’ve been in that huddle.' },
      F: { bio: ['former player. Four years at point guard in the Mountain West, then', 'ten years as a college football sideline reporter before the studio.', 'Argues from the sideline and the locker room: defends players, blames', 'coaches and scheme, no time for analytics. Loud, interrupts.'],
           style: 'a loud, quick former college athlete and sideline reporter with a big laugh who talks over people and gets louder and faster when she disagrees',
           trenches: 'I stood on that sideline for ten years. When a team can’t run the football, you can see it on the linemen’s faces by the second quarter.',
           been: 'I’ve covered a hundred games like that.',
           huddle: 'I’ve been in that locker room after games like this.' }
    },
    analyst: {
      M: { bio: ['college football analyst. Spent a decade charting film for a', 'recruiting service before TV. Argues from evidence. Dry, precise, and', 'will defend a player everybody hates if the numbers say so.'],
           style: 'a dry, precise analyst, calm and cutting, with a deadpan sense of humor who lets the jokes land flat' },
      F: { bio: ['college football analyst. Spent a decade charting film for a', 'recruiting service before TV. Argues from evidence. Dry, precise, and', 'will defend a player everybody hates if the numbers say so.'],
           style: 'a dry, precise analyst, calm and cutting, with a deadpan sense of humor who lets the jokes land flat' }
    },
    insider: {
      M: { bio: ['former walk-on safety turned recruiting reporter. Speaks in hedged', 'certainties. Never reveals a source.'],
           style: 'a low-key, confident recruiting reporter who sounds like he knows more than he can say' },
      F: { bio: ['former college soccer player turned recruiting reporter. Speaks in', 'hedged certainties. Never reveals a source.'],
           style: 'a low-key, confident recruiting reporter who sounds like she knows more than she can say' }
    }
  };
  function showCfg() {
    var s = state.show || {};
    var voices = {};
    var genders = {};
    var cast = {
      title: s.title || 'HARD COUNT',
      useInsider: s.useInsider !== false,
      voices: voices,
      genders: genders,
      model: s.model || 'gemini-3.1-flash-tts-preview',
      /* the head coach is only ever heard in a clip, so he is a voice and
         nothing else -- no chair, no name, no personality to configure */
      coachVoice: (s.voices && s.voices.coach) || 'Algenib',
      /* empty means the built-in writer, which is the default */
      writeModel: s.writeModel || '',
      /* what this key actually offered, last time we asked */
      models: Array.isArray(s.models) ? s.models : [],
      /* 1 film room, 2 studio, 3 game day: how hard the panel sells it and
         how loud and fast the voices go */
      hype: int(s.hype == null ? 2 : s.hype, 1, 3),
      /* quick hit, standard, full show: which segments run and how many
         players and numbers each one gets through */
      length: ['quick', 'standard', 'full'].indexOf(s.length) >= 0 ? s.length : 'standard'
    };
    Object.keys(CHAIRS).forEach(function (role) {
      var c = CHAIRS[role];
      voices[role] = (s.voices && s.voices[role]) || c.voice;
      var gender = (window.WarRoomVoice && window.WarRoomVoice.genderOf(voices[role])) ||
        (window.WarRoomVoice && window.WarRoomVoice.genderOf(c.voice)) || (role === 'analyst' ? 'F' : 'M');
      genders[role] = gender;
      /* a default name follows its voice; a name somebody typed stays */
      var n = s[role];
      cast[role] = !n || n === c.M || n === c.F ? c[gender] : n;
    });
    return cast;
  }
  function personaOf(cast, role) { return PERSONA[role][cast.genders[role] || 'M']; }
  /* "Terrance Mabry" speaks as MABRY. */
  function speakerLabel(name) {
    var parts = String(name || '').replace(/"[^"]*"/g, ' ').trim().split(/\s+/);
    return (parts[parts.length - 1] || 'HOST').toUpperCase();
  }

  /* Nobody on television says "I am not going to" or "that is not". The
     script used to, all of it, and that alone is most of why the voices
     sounded like people reading. Emphasis written in capitals ("NOT") is
     left alone, and nothing is contracted at the end of a clause, where
     "that's." would be wrong. */
  function talk(s) {
    var next = '(?=\\s+[A-Za-z0-9“"‘])';
    return String(s)
      /* "that's not" is how it is said; "that isn't" reads like a correction */
      .replace(/\b([Tt]hat|[Ii]t|[Ww]hat|[Tt]here|[Hh]e|[Ss]he|[Ww]ho) is not\b/g, '$1’s not')
      .replace(/\b([Yy]ou|[Ww]e|[Tt]hey) are not\b/g, '$1’re not')
      .replace(/\bI am not\b/g, 'I’m not')
      .replace(/\b([Ww]ill) not\b/g, function (m, w) { return w.charAt(0) === 'W' ? 'Won’t' : 'won’t'; })
      .replace(/\b([Cc]an)not\b/g, '$1’t')
      .replace(/\b([Dd]o|[Dd]oes|[Dd]id|[Ii]s|[Aa]re|[Ww]as|[Ww]ere|[Hh]as|[Hh]ave|[Hh]ad|[Ww]ould|[Ss]hould|[Cc]ould) not\b/g, '$1n’t')
      .replace(new RegExp('\\bI am' + next, 'g'), 'I’m')
      .replace(new RegExp('\\b(I|[Yy]ou|[Ww]e|[Tt]hey) have' + next + '(?=\\s+(?:been|got|seen|watched|said|never|defended|played|covered|told|heard|had|done|called|stood|already|always))', 'g'), '$1’ve')
      .replace(new RegExp('\\b(I|[Yy]ou|[Ww]e|[Tt]hey|[Ii]t|[Tt]hat) will' + next, 'g'), '$1’ll')
      .replace(new RegExp('\\b(I|[Yy]ou|[Ww]e|[Tt]hey) would' + next, 'g'), '$1’d')
      .replace(new RegExp('\\b([Yy]ou|[Ww]e|[Tt]hey) are' + next, 'g'), '$1’re')
      .replace(new RegExp('\\b([Ii]t|[Tt]hat|[Ww]hat|[Tt]here|[Hh]ere|[Hh]e|[Ss]he|[Ww]ho|[Ww]here) is' + next, 'g'), '$1’s')
      .replace(/\b([Ll]et) us\b/g, '$1’s');
  }

  /* What the panel remembers. A show that follows a team talks about the
     streak, last week, the kid who was on the hot seat seven days ago, and
     what he said then; every one of those comes from games already logged
     this season, and only earlier weeks, so rewriting week 3 never quotes
     week 5. */
  function seasonContext(g) {
    var wk = int(g.week, 0, 99);
    var same = function (a, b) { return String(a || '').trim().toLowerCase() === String(b || '').trim().toLowerCase(); };
    var prior = state.games.filter(function (x) {
      return x !== g && x.id !== g.id && x.season === g.season && int(x.week, 0, 99) < wk;
    }).sort(function (a, b) { return int(a.week, 0, 99) - int(b.week, 0, 99); });
    var streak = function (list) {
      if (!list.length) return null;
      var r = list[list.length - 1].result, n = 0;
      for (var i = list.length - 1; i >= 0 && list[i].result === r; i--) n++;
      return { result: r, n: n };
    };
    var history = {};
    prior.forEach(function (x) {
      (x.performances || []).forEach(function (p) {
        if (!p.name) return;
        var k = p.name.trim().toLowerCase();
        (history[k] = history[k] || []).push({ week: x.week, verdict: p.verdict, opponent: x.opponent, result: x.result });
      });
    });
    var avg = {};
    var boxes = prior.map(boxOf);
    ['rushFor', 'rushAgainst', 'passFor', 'passAgainst'].forEach(function (k) {
      var v = boxes.map(function (b) { return b[k]; }).filter(function (x) { return x !== ''; });
      if (v.length >= 2) avg[k] = Math.round(v.reduce(function (a, c) { return a + c; }, 0) / v.length);
    });
    var made = 0, att = 0, n3 = 0;
    boxes.forEach(function (b) { if (b.thirdForAtt > 0) { made += int(b.thirdFor, 0, 99); att += b.thirdForAtt; n3++; } });
    if (n3 >= 2 && att) avg.thirdPct = Math.round(made / att * 100);
    if (prior.length >= 2) {
      avg.pointsFor = Math.round(prior.reduce(function (a, x) { return a + int(x.scoreFor, 0, 999); }, 0) / prior.length);
      avg.pointsAgainst = Math.round(prior.reduce(function (a, x) { return a + int(x.scoreAgainst, 0, 999); }, 0) / prior.length);
    }
    var lastYear = state.games.filter(function (x) { return x.season === g.season - 1 && same(x.opponent, g.opponent); })
      .sort(function (a, b) { return int(b.week, 0, 99) - int(a.week, 0, 99); })[0] || null;
    return {
      prior: prior,
      last: prior[prior.length - 1] || null,
      before: streak(prior),
      after: streak(prior.concat([g])),
      history: history,
      avg: avg,
      lastYear: lastYear
    };
  }

  var WORD_NUM = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'];
  function numWord(n) { return WORD_NUM[n] || String(n); }
  var ORDINAL_WORD = ['zeroth', 'first', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh', 'eighth', 'ninth', 'tenth'];
  /* ---------- rivalries ----------
     Some are declared: the trophy game everybody circles. Others are made,
     year after year, by two teams finishing in each other's way -- and the
     app can see that happening in the results it already has. A series earns
     the word when it has been played enough times, stayed close, and both
     sides have won some of it.

     `state.rivals` holds the declared ones. Everything else is read out of
     the games. */
  function sameTeam(a, b) { return String(a || '').trim().toLowerCase() === String(b || '').trim().toLowerCase(); }
  function declaredRival(name) {
    return state.rivals.some(function (r) { return sameTeam(r.name, name); });
  }
  /* every meeting with one opponent, newest last */
  function series(name) {
    if (!String(name || '').trim()) return [];
    return state.games.filter(function (g) { return sameTeam(g.opponent, name); })
      .sort(function (a, b) { return (a.season - b.season) || (int(a.week, 0, 99) - int(b.week, 0, 99)); });
  }
  function seriesFacts(name, upTo) {
    var all = series(name);
    if (upTo) {
      all = all.filter(function (g) {
        return g.season < upTo.season || (g.season === upTo.season && int(g.week, 0, 99) <= int(upTo.week, 0, 99));
      });
    }
    var w = 0, l = 0, t = 0, close = 0, seasons = {};
    all.forEach(function (g) {
      if (g.result === 'W') w++; else if (g.result === 'L') l++; else t++;
      if (gameMargin(g) <= 8) close++;
      seasons[g.season] = 1;
    });
    /* the current run in the series, from the most recent meeting back */
    var runBy = all.length ? all[all.length - 1].result : '';
    var run = 0;
    for (var i = all.length - 1; i >= 0 && all[i].result === runBy; i--) run++;
    var years = Object.keys(seasons).length;
    /* Three or more meetings across at least two seasons, mostly tight, and
       neither side running away with it. That is a rivalry whether or not
       anybody printed a trophy. */
    var earned = all.length >= 3 && years >= 2 && close >= Math.ceil(all.length / 2) && w > 0 && l > 0;
    return {
      games: all.length, years: years, w: w, l: l, t: t, close: close,
      runBy: runBy, run: run, earned: earned,
      declared: declaredRival(name),
      isRivalry: earned || declaredRival(name),
      record: w + '-' + l + (t ? '-' + t : '')
    };
  }

  /* ---------- the schedule ----------
     Knowing who is next, who was before and how far they have travelled is
     most of what a studio panel talks about. Entries are one per week, and a
     week can be a bye. A logged game finds its schedule row by week, so the
     opponent only gets typed once. */
  function scheduleFor(season) {
    return state.schedule.filter(function (x) { return x.season === season; })
      .sort(function (a, b) { return int(a.week, 0, 99) - int(b.week, 0, 99); });
  }
  function slotFor(season, week) {
    return scheduleFor(season).filter(function (x) { return int(x.week, 0, 99) === int(week, 0, 99); })[0] || null;
  }
  function scheduleCtx(g) {
    var wk = int(g.week, 0, 99);
    var all = scheduleFor(g.season);
    var here = slotFor(g.season, wk);
    var played = state.games.filter(function (x) { return x.season === g.season && int(x.week, 0, 99) <= wk; });
    var after = all.filter(function (x) { return int(x.week, 0, 99) > wk; });
    var next = after.filter(function (x) { return !x.bye; })[0] || null;
    var bye = after[0] && after[0].bye ? after[0] : null;
    /* how hard it has been lately: road trips in a row, and games in a row
       with no week off */
    var roadRun = 0;
    for (var i = all.length - 1; i >= 0; i--) {
      var x = all[i];
      if (int(x.week, 0, 99) > wk) continue;
      if (x.bye) break;
      if (x.home) break;
      roadRun++;
    }
    var left = after.filter(function (x) { return !x.bye; });
    var ranked = left.filter(function (x) { return rankOf(x.rank); });
    return {
      all: all, here: here, next: next, bye: bye,
      roadRun: roadRun,
      left: left.length,
      rankedLeft: ranked.length,
      nextRanked: next ? rankOf(next.rank) : '',
      rivalryNext: !!(next && (next.rivalry || seriesFacts(next.opponent).isRivalry)),
      rivalry: !!(here && here.rivalry),
      played: played.length,
      total: all.filter(function (x) { return !x.bye; }).length
    };
  }

  /* ---------- who these players are, across the season ----------
     A show that follows a team knows its players by role, not just by what
     they did on Saturday: the guy who has thrown for a dozen touchdowns is
     the engine of the offense, the back with 60 carries is the workhorse,
     the safety with three interceptions is the ball hawk. Built from every
     game logged this season up to and including this one. */
  var ROLE_MIN_GAMES = 2;
  function seasonPlayers(g) {
    var wk = int(g.week, 0, 99);
    var games = state.games.filter(function (x) {
      return x.season === g.season && (x === g || x.id === g.id || int(x.week, 0, 99) < wk);
    }).sort(function (a, b) { return int(a.week, 0, 99) - int(b.week, 0, 99); });
    if (!games.some(function (x) { return x === g || x.id === g.id; })) games.push(g);
    var by = {};
    var add = function (t, k, v) { if (v != null) t[k] = (t[k] || 0) + v; };
    games.forEach(function (x) {
      (x.performances || []).forEach(function (p) {
        if (!p.name) return;
        var key = p.name.trim().toLowerCase();
        var rec = by[key] || (by[key] = { name: p.name, key: key, games: 0, standouts: 0, roughs: 0, pos: p.pos, t: {} });
        rec.games++;
        if (p.verdict === 'standout') rec.standouts++;
        if (p.verdict === 'struggled') rec.roughs++;
        if (p.pos) rec.pos = p.pos;
        var st = statsOf(p.line, p.pos);
        rec.group = st.group;
        ['passYds', 'passTd', 'ints', 'rushYds', 'rushTd', 'carries', 'catches', 'recYds', 'recTd',
         'tackles', 'sacks', 'tfl', 'defInts', 'pbu', 'ff', 'fgMade', 'fgAtt'].forEach(function (k) { add(rec.t, k, st[k]); });
      });
    });
    var all = Object.keys(by).map(function (k) { return by[k]; });
    /* the leader in each thing that defines a role */
    var lead = function (pick) {
      var best = null;
      all.forEach(function (r) { var v = pick(r) || 0; if (v > 0 && (!best || v > (pick(best) || 0))) best = r; });
      return best;
    };
    var leaders = {
      passTd: lead(function (r) { return r.t.passTd; }),
      rushYds: lead(function (r) { return r.t.rushYds; }),
      recYds: lead(function (r) { return r.t.recYds; }),
      tackles: lead(function (r) { return r.t.tackles; }),
      sacks: lead(function (r) { return r.t.sacks; }),
      defInts: lead(function (r) { return r.t.defInts; })
    };
    return { list: all, byKey: by, leaders: leaders, games: games.length };
  }

  /* ---------- the record book ----------
     Every performance ever typed in is already here, filed under the game
     it happened in. Nobody has to keep a separate record of a career: it
     is the same lines, added up across seasons instead of within one. */

  /* Rough worth of an afternoon, for sorting one against another. A grade
     says how good it was for that position; this says how much of it there
     was, which is what breaks a tie between two fours. */
  function perfWeight(st) {
    if (!st) return 0;
    return (st.passYds || 0) * 0.6 + (st.rushYds || 0) + (st.recYds || 0) +
      ((st.passTd || 0) + (st.rushTd || 0) + (st.recTd || 0)) * 40 +
      (st.tackles || 0) * 8 + (st.sacks || 0) * 30 + (st.defInts || 0) * 40 +
      (st.tfl || 0) * 12 + (st.ff || 0) * 20 - (st.ints || 0) * 25;
  }

  function careerPlayers() {
    var by = {}, S = quarterScale();
    var add = function (t, k, v) { if (v != null) t[k] = (t[k] || 0) + v; };
    var games = state.games.slice().sort(function (a, b) {
      return (int(a.season, 0, 9999) - int(b.season, 0, 9999)) || (int(a.week, 0, 99) - int(b.week, 0, 99));
    });
    games.forEach(function (x) {
      (x.performances || []).forEach(function (p) {
        if (!p.name) return;
        var key = p.name.trim().toLowerCase();
        var rec = by[key] || (by[key] = {
          name: p.name.trim(), key: key, games: 0, standouts: 0, roughs: 0, pos: p.pos,
          t: {}, seasons: {}, best: null, first: x.season, last: x.season
        });
        rec.games++;
        rec.last = x.season;
        rec.seasons[x.season] = (rec.seasons[x.season] || 0) + 1;
        if (p.verdict === 'standout') rec.standouts++;
        if (p.verdict === 'struggled') rec.roughs++;
        if (p.pos) rec.pos = p.pos;
        var st = statsOf(p.line, p.pos);
        rec.group = st.group;
        ['passYds', 'passTd', 'ints', 'rushYds', 'rushTd', 'carries', 'catches', 'recYds', 'recTd',
         'tackles', 'sacks', 'tfl', 'defInts', 'pbu', 'ff', 'fgMade', 'fgAtt'].forEach(function (k) { add(rec.t, k, st[k]); });
        var G = gradeLine(p, S);
        var w = perfWeight(st);
        var day = { grade: G ? G.overall : 0, label: G ? G.label : '', weight: w, line: p.line,
          season: x.season, week: x.week, opponent: x.opponent, home: !!x.home, result: x.result,
          name: rec.name, pos: rec.pos };
        if (!rec.best || day.grade > rec.best.grade || (day.grade === rec.best.grade && day.weight > rec.best.weight)) rec.best = day;
      });
    });
    var all = Object.keys(by).map(function (k) { return by[k]; });
    all.forEach(function (r) { r.seasonCount = Object.keys(r.seasons).length; });
    return { list: all, byKey: by };
  }

  /* Season by season, from the games themselves. */
  function programSeasons() {
    var by = {};
    state.games.forEach(function (x) {
      var row = by[x.season] || (by[x.season] = { season: x.season, w: 0, l: 0, t: 0, games: [] });
      if (x.result === 'W') row.w++; else if (x.result === 'L') row.l++; else row.t++;
      row.games.push(x);
    });
    (state.history || []).forEach(function (hRow) {
      var row = by[hRow.season] || (by[hRow.season] = { season: hRow.season, w: 0, l: 0, t: 0, games: [] });
      row.history = hRow;
    });
    return Object.keys(by).map(function (k) { return by[k]; })
      .sort(function (a, b) { return int(b.season, 0, 9999) - int(a.season, 0, 9999); });
  }

  /* Everybody who has left, with what they actually did while they were
     here. A name and a reason is a leavers' list; this is an alumni list. */
  function alumni() {
    var careers = careerPlayers().byKey;
    var out = [];
    (state.history || []).forEach(function (hRow) {
      (hRow.departed || []).forEach(function (d) {
        if (!d.name) return;
        out.push({ name: d.name, pos: d.pos, ovr: d.ovr, reason: d.reason, season: hRow.season,
          career: careers[d.name.trim().toLowerCase()] || null });
      });
    });
    return out.sort(function (a, b) {
      return (int(b.season, 0, 9999) - int(a.season, 0, 9999)) ||
        ((b.career ? b.career.standouts : 0) - (a.career ? a.career.standouts : 0));
    });
  }

  /* What to call him on air, once there is enough of a season to say it. */
  function roleOf(rec, sp) {
    if (!rec || rec.games < ROLE_MIN_GAMES) return '';
    var is = function (k) { return sp.leaders[k] && sp.leaders[k].key === rec.key; };
    /* leading the team in something only means something with enough of it
       behind it, and what counts as enough scales with the game length */
    var S = quarterScale(), per = function (v, n) { return (v || 0) >= n * rec.games * S; };
    /* leading your team in touchdown passes while throwing more
       interceptions than touchdowns does not make you the engine of
       anything */
    if (rec.group === 'QB' && (rec.t.ints || 0) > (rec.t.passTd || 0) && rec.games >= ROLE_MIN_GAMES) return 'the quarterback they are living with';
    if (rec.group === 'QB' && is('passTd') && (rec.t.passTd || 0) >= 2) return 'the engine of this offense';
    if (rec.group === 'HB' && is('rushYds') && per(rec.t.rushYds, 60)) return per(rec.t.carries, 14) ? 'the workhorse' : 'their best runner';
    if ((rec.group === 'WR' || rec.group === 'TE') && is('recYds') && per(rec.t.recYds, 45)) return 'the number one target';
    if (is('sacks') && (rec.t.sacks || 0) >= 2) return 'their best pass rusher';
    if (is('defInts') && (rec.t.defInts || 0) >= 2) return 'the ball hawk back there';
    if (is('tackles') && per(rec.t.tackles, 6)) return 'the one who leads that defense in tackles';
    if (rec.standouts >= 3) return 'one of the most reliable players on this team';
    return '';
  }

  /* "12 touchdowns in four games" -- the season line for a player, in the
     one stat his position is measured by. */
  function seasonLine(rec) {
    if (!rec || rec.games < ROLE_MIN_GAMES) return '';
    var t = rec.t, n = rec.games, of = ' in ' + numWord(n) + ' games';
    var many = function (v, one, more) { return v + ' ' + (v === 1 ? one : more); };
    if (rec.group === 'QB' && (t.ints || 0) > (t.passTd || 0)) return many(t.ints, 'interception', 'interceptions') + of + ' against ' + many(t.passTd || 0, 'touchdown pass', 'touchdown passes') + ', which is the wrong way round';
    if (rec.group === 'QB' && t.passTd) return many(t.passTd, 'touchdown pass', 'touchdown passes') + of + (t.ints ? ' against ' + many(t.ints, 'interception', 'interceptions') : '');
    if (rec.group === 'QB' && t.passYds) return t.passYds + ' passing yards' + of;
    if (rec.group === 'HB' && t.rushYds) return t.rushYds + ' rushing yards' + of + (t.rushTd ? ' and ' + many(t.rushTd, 'score', 'scores') : '');
    if ((rec.group === 'WR' || rec.group === 'TE') && t.recYds) return t.recYds + ' receiving yards' + of + (t.recTd ? ' and ' + many(t.recTd, 'touchdown', 'touchdowns') : '');
    if (t.sacks) return many(t.sacks, 'sack', 'sacks') + of;
    if (t.defInts) return many(t.defInts, 'interception', 'interceptions') + of;
    if (t.tackles) return t.tackles + ' tackles' + of;
    return '';
  }

  /* ---------- what the coach said ----------
     A press-conference answer is its own language, and the job of a panel is
     to translate it and then check it against the tape. So each pattern here
     knows three things: what he said, what it usually means, and -- the part
     that makes it worth airing -- whether the numbers from this game back
     him up or make him look silly.

     Nothing is inferred about a coach who said nothing. No quote, no
     segment. */
  var COACH_SPEAK = [
    { kind: 'callout', strength: 4, re: /\b(has to|have to|needs? to|gotta|got to) (be better|play better|protect the ball|take care of the (ball|football))|\bhe (was|is) (not good enough|unacceptable|awful|terrible|bad)|\b(sucked|stunk|threw it to them|can’?t throw those|those can’?t happen|put us in a hole|cost us)\b|\bmore (interceptions|picks|turnovers) than\b/i,
      means: 'That is a coach going after one of his own, by name, at a podium. They do not do that lightly and they do not do it without telling the player first.',
      react: 'And every guy in that locker room heard it. That is a message with an audience of one.' },
    { kind: 'ownit', strength: 3, re: /\b(on me|my fault|my bad|i own (that|it)|put that on me|i have to be better|i gotta be better|i got to be better|i didn’t|i did not|i put (them|him)|coached? (them|him)? ?better|starts with me|that one’s mine|blame me)\b/i,
      means: 'He took it himself. Coaches do that for two reasons: because they mean it, or because it stops everybody asking about a nineteen-year-old.',
      react: 'That’s the right answer. Whether he believes it or not, every kid in that room heard their coach take the bullet.' },
    { kind: 'execute', strength: 2, re: /\b(execut\w+|fundamental\w*|details|assignment\w*|do(ing)? (our|their|your) job|one-?on-?ones?|gotta block|gotta tackle|missed (tackles|blocks|assignments)|catch the ball|hold onto the ball|do what we practice)\b/i,
      means: '“Execution” is how a coach says his players did not do it without naming one of them. It is the safest sentence in football.',
      react: 'Every coach I played for said that word. Every single one. It means somebody is getting coached hard on Tuesday.' },
    { kind: 'protect', strength: 3, re: /\b(he’?s (our|my|the) (guy|quarterback)|believe in (him|that kid)|our quarterback|not changing|ain’?t changing|sticking with|rolling with|riding with|backing him|stand behind|he’?ll be fine|i love that kid)\b/i,
      means: 'That is a public vote of confidence, which is a thing you only have to give when everybody is asking the question.',
      react: 'Good. You say that in front of a camera and that kid runs through a wall for you Saturday.' },
    { kind: 'credit', strength: 1, re: /\b(credit to|hats off|tip (my|your) (cap|hat)|props to|they’?re? a (good|hell of a|heck of a|damn good) (football )?team|give them credit|well coached|they beat us)\b/i,
      means: 'Credit to the opponent is the most popular exit from a hard question. It is also sometimes just true.',
      react: 'Sure, they’re good. That’s not the question he was asked, though, is it.' },
    { kind: 'tough', strength: 3, re: /\b(out-?toughed|physical\w*|out-?hit|whipped|whupped|ass kicked|tails? (whipped|kicked)|butts? kicked|punched (us )?in the mouth|manhandled|pushed around|wanted it more|out ?worked|effort|compete|didn’?t fight|didn’?t want it|soft|bullied)\b/i,
      means: 'When a coach questions toughness publicly, that is aimed at the locker room, not at us. He wants them to hear it on Monday.',
      react: 'And they will hear it. That’s a message, and it’s a loud one.' },
    { kind: 'process', strength: 0, re: /\b(look at the tape|watch (the )?(tape|film)|back to the drawing board|get back to work|one game at a time|on to the next|day at a time|take it one)\b/i,
      means: 'That is the non-answer. It is not dishonest, it is just nothing, and it usually means he does not want to say the real thing yet.',
      react: 'That’s a coach who’s already thinking about Tuesday’s practice and wants to get off this stage.' },
    { kind: 'changes', strength: 4, re: /\b(evaluate|everything (is|’s) on the table|changes?( are)? coming|look at everything|competition|position battle|open (up the|competition)|battle for|some(body|one|) ?(else )?(is |’s )?(gonna|going to) play|nothing(’s| is) guaranteed|new guys|different look|see the field)\b/i,
      means: 'And that is a signal. A coach does not start talking about competition in public unless somebody’s job is genuinely in play.',
      react: 'Somebody in that building just felt their stomach drop. That’s the point of saying it out loud.' },
    { kind: 'angry', strength: 3, re: /\b(unacceptable|embarrass\w*|not good enough|disappointed|angry|sick (to my stomach|of)|disgust\w*|pissed|piss ?poor|garbage|pathetic|horse ?crap|can’?t happen|has to change|fed up|had enough)\b/i,
      means: 'That is as close to anger as most of them get at a microphone. He has decided the team needs to hear it publicly.',
      react: 'He’s hot. And honestly? Good. I want to hear that after a game like that.' },
    { kind: 'proud', strength: 2, re: /\b(proud|fought|never quit|didn’?t quit|kept (battling|fighting|swinging)|hung in|resilien\w*|character|love (our|my) guys|these kids)\b/i,
      means: 'Pride in the effort is what a coach reaches for when the result will not give him anything.',
      react: 'There’s a version of that I’ll take and a version I won’t, and it depends entirely on whether they actually fought.' },
    { kind: 'young', re: /\b(young|freshm\w+|first-?year|babies|pups|inexperienc\w*|banged up|injur\w+|next man up|short-?handed|thin)\b/i,
      means: 'Youth and injuries are real, and they are also the most available excuse in the sport. Both things are true at once.',
      react: 'You’re young in August. By November you’re just your record.' },
    { kind: 'blunt', strength: 2, re: /\b(ass|butt|whupped|whipped us|flat out|plain and simple|simple as that|point blank|straight up|no excuse|sugar ?coat|horse ?crap|piss ?poor|garbage)\b/i,
      means: 'And he did not dress any of that up, which I like. You get a sentence that plain maybe twice a season from a man in that job.',
      react: 'THAT is a coach talking. No podium voice, no fifteen words where three will do. His players hear that and nod.' }
  ];

  /* ---------- what the coach knows that the box score does not ----------
     The panel only ever sees numbers. A coach saying "we were without two
     starters up front" or "we changed the plan at half time" is handing them
     the context the stats cannot carry, and once they have it they should
     use it on the rest of the show -- not just nod at it during the clip.

     Each fact says which part of the game it explains, so the numbers
     segment can reach for it when that stat comes up. */
  var COACH_FACTS = [
    { kind: 'injury', re: /\b(without|missing|out (for|with|of the lineup)|down to our|banged up|injur\w+|hurt|limped|dinged|didn’t dress|unavailable)\b/i,
      unit: null, lead: 'He told us they were patched together',
      says: 'That is the kind of thing a box score will never show you, and it changes how you read every number on that sheet.' },
    { kind: 'line', re: /\b(offensive line|o-?line|up front|protection|pass pro|five up front|interior)\b/i,
      unit: 'run', lead: 'He went out of his way to talk about the line',
      says: 'When a coach volunteers the offensive line, he is telling you where the game was lost.' },
    { kind: 'secondary', re: /\b(secondary|corners?|safet(y|ies)|back end|coverage)\b/i,
      unit: 'passD', lead: 'He brought up the back end himself',
      says: 'Coaches do not raise the secondary at a podium unless they have already decided it is a problem.' },
    { kind: 'plan', re: /\b(changed? (the )?(plan|game ?plan)|at half|halftime|second half|adjust\w*|went to|started (running|throwing))\b/i,
      unit: null, lead: 'And he said the plan changed',
      says: 'So the first half and the second half are two different games, and the totals we are looking at are an average of both.' },
    { kind: 'weather', re: /\b(wind|rain|snow|cold|wet|conditions|slick|field was)\b/i,
      unit: 'pass', lead: 'He mentioned the conditions',
      says: 'Weather is the one excuse I will take at face value, and it explains a passing number better than anything else on this sheet.' },
    { kind: 'crowd', re: /\b(crowd|environment|atmosphere|road|hostile|noise|loud)\b/i,
      unit: 'offense', lead: 'He talked about the environment',
      says: 'Crowd noise shows up as pre-snap penalties and a young quarterback hearing footsteps. You will not find it in a stat line.' },
    { kind: 'young', re: /\b(young|freshm\w+|first (start|game)|sophomores?|inexperienc\w*|learning)\b/i,
      unit: 'qb', lead: 'And he keeps coming back to how young they are',
      says: 'Which is real, and it is also the thing every coach says in October about a team that is not ready in September.' },
    { kind: 'effort', re: /\b(prepare\w*|practice|all week|meeting|film)\b/i,
      unit: null, lead: 'He pointed at the week, not the Saturday',
      says: 'That tells you he thinks this was lost on a Tuesday, and that is about as honest as these things get.' }
  ];

  /* Reading a quote is guesswork, and guesswork is wrong sometimes -- a
     position battle announced "next week" was once filed as a non-answer.
     So the guess can be overruled: tick what he was doing and the reader
     stops guessing about the tone. It still reads the quote for the facts
     a box score cannot carry. */
  var COACH_TAGS = [
    { id: 'ownit', label: 'Took the blame' },
    { id: 'callout', label: 'Called out a player' },
    { id: 'changes', label: 'Changes or a position battle' },
    { id: 'protect', label: 'Backed a player' },
    { id: 'angry', label: 'Angry' },
    { id: 'tough', label: 'Questioned toughness' },
    { id: 'credit', label: 'Credited the opponent' },
    { id: 'process', label: 'Said nothing much' }
  ];

  function coachFacts(quote) {
    var raw = String(quote || '');
    if (!raw.trim()) return [];
    return COACH_FACTS.filter(function (c) { return c.re.test(raw); });
  }
  /* any of your own named players he mentioned by name */
  function coachNamed(quote) {
    var raw = String(quote || '').toLowerCase();
    if (!raw) return [];
    return namedPlayers().filter(function (p) {
      var n = String(p.name || '').toLowerCase();
      var surname = n.replace(/^[a-z]\.\s*/, '').replace(/^\S+\s+/, '');
      return (n && raw.indexOf(n) >= 0) || (surname.length > 3 && raw.indexOf(surname) >= 0);
    });
  }

  function readCoach(g, bx, S, cCase, us, them, perfAll) {
    var raw = String(g.coachQuote || '').trim().replace(/^["“”']+|["“”']+$/g, '');
    if (!raw) return null;
    var won = g.result === 'W', tied = g.result === 'T';
    var picked = Array.isArray(g.coachTags) ? g.coachTags : [];
    var hits = picked.length
      ? COACH_SPEAK.filter(function (c) { return picked.indexOf(c.kind) >= 0; })
      : COACH_SPEAK.filter(function (c) { return c.re.test(raw); });
    hits = hits.slice().sort(function (a, b) { return (b.strength || 1) - (a.strength || 1); });
    /* the weak readings -- the non-answer, credit to the opponent -- are
       what a quote means when it means nothing else. If the man said
       something real, lead with that instead. */
    if (!picked.length && hits.some(function (h) { return (h.strength || 1) >= 3; })) {
      hits = hits.filter(function (h) { return (h.strength || 1) >= 2; });
    }
    var checks = [];
    var charge = function (k) { return cCase.filter(function (c) { return c.key === k; })[0]; };
    var kindOf = function (k) { return hits.some(function (h) { return h.kind === k; }); };

    /* the part that makes it worth airing: hold it up against the game */
    if (kindOf('execute') && (charge('playcall') || charge('balance'))) {
      checks.push('He said execution. ' + (bx.passAttFor !== '' && bx.passFor !== ''
        ? 'The sheet says ' + bx.passAttFor + ' drop-backs for ' + bx.passFor + ' yards. '
        : '') + 'At some point the calls are part of the execution.');
    }
    if (kindOf('execute') && charge('qb')) {
      checks.push('And it is hard to execute when you do not know who is playing quarterback in the second half.');
    }
    if (kindOf('ownit') && cCase.length) {
      var DECISIONS = ['qb', 'playcall', 'balance', 'redzone', 'rz-trips', 'call', 'clock', 'lead', 'flat', 'discipline'];
      var dec = cCase.filter(function (c) { return DECISIONS.indexOf(c.key) >= 0; })[0];
      checks.push(dec
        ? 'And he is right to. ' + dec.charge.split('. ')[0] + '. That one is his, and he just took it.'
        : 'And the sheet does back him up. ' + cCase[0].charge.split('. ')[0] + '.');
    }
    /* a coach going after a player, held against what the player actually
       did -- the panel should agree with him when the numbers do */
    if (kindOf('callout')) {
      var named0 = coachNamed(raw)[0];
      var line0 = named0 && (perfAll || []).filter(function (p) { return p.name && p.name.toLowerCase() === named0.name.toLowerCase(); })[0];
      var G0 = line0 ? gradeLine(line0, S) : null;
      if (G0 && G0.combos.length) {
        checks.push('And he is right. ' + cap1(G0.combos[0]) + '. There is no reading of that afternoon where the coach is being unfair.');
      } else if (G0 && G0.overall === 0) {
        checks.push('And the numbers are with him. ' + (G0.facts.length ? cap1(list2(G0.facts)) + '. ' : '') + 'That is not a coach being harsh, that is a coach describing it.');
      } else if (G0 && G0.overall >= 2) {
        checks.push('Which is harsh, actually. ' + (G0.plus.length ? cap1(G0.plus[0]) + '. ' : '') + 'There were worse afternoons out there than his.');
      } else {
        checks.push('And when a coach says it publicly, he has already said it privately and it did not take.');
      }
    }
    if (kindOf('callout') && kindOf('changes')) {
      checks.push('Criticism plus the word competition in the same answer is not a coincidence. That is a job being opened up.');
    }
    if (kindOf('protect') && charge('qb')) {
      checks.push('Except they played two quarterbacks. You cannot say he is the guy on Sunday and have a carousel on Saturday.');
    }
    if (kindOf('proud') && !won && !tied) {
      checks.push('Proud of what, though? ' + (bx.tdAgainst !== '' && int(bx.tdAgainst, 0, 99) === 0
        ? 'They did not let ' + them + ' into the end zone and still lost. There is something to be proud of in that, and something unforgivable in the rest of it.'
        : 'That is the sentence you use when the scoreboard will not help you.'));
    }
    if (kindOf('credit') && !won && rankOf(g.rankAgainst) === '' && rankOf(g.rankFor)) {
      checks.push('Credit to an unranked team that just beat a ranked one. He is not wrong, he is just not answering.');
    }
    if (kindOf('tough') && bx.rushAgainst !== '' && bx.rushAgainst >= 180 * S) {
      checks.push('And he has got a point. ' + bx.rushAgainst + ' rushing yards allowed is a toughness number as much as a scheme one.');
    }
    if (kindOf('changes') && charge('qb')) {
      checks.push('Read that one carefully. That is a quarterback competition being opened in public.');
    }
    if (kindOf('blunt')) {
      checks.push('And if he is saying it like that at a microphone, he has already said it twice as hard in the locker room.');
    }
    if (kindOf('young') && !won) {
      checks.push('Young is a reason in September. In ' + (int(g.week, 0, 99) >= 8 ? 'November' : 'October') + ' it starts sounding like a plan that is not working.');
    }
    var facts = coachFacts(raw);
    if (!hits.length && !facts.length) {
      checks.push('Honestly, there is not much in there. He said words, the words were polite, and nobody learned anything.');
    }
    return { quote: raw, hits: hits, checks: checks, facts: facts, named: coachNamed(raw) };
  }

  /* ---------- what went right ----------
     Everything the show could point at was a failure: the call that cost
     them, the quarterback who could not throw, the staff. Football does not
     work like that. A pick six is seven points nobody on the offense had to
     earn, a takeaway at the right moment is the whole game, and a kid
     stepping in for an injured starter is the story of the afternoon.

     So this is the other ledger. Same shape as the charges -- a take, an
     answer -- except it is about what helped. */
  function swings(b, g, S, perfAll, us, them) {
    var out = [];
    var won = g.result === 'W', tied = g.result === 'T', m = gameMargin(g);
    var has = function (k) { return b[k] !== ''; };
    var add = function (key, weight, analyst, player) { out.push({ key: key, weight: weight, analyst: analyst, player: player }); };
    var pts = function (n) { return n * 7; };

    /* points the offense never had to score */
    if (has('defTdFor') && b.defTdFor > 0) {
      var swung = won && pts(b.defTdFor) >= m;
      add('deftd', swung ? 10 : 8,
        (b.defTdFor === 1 ? 'A defensive touchdown' : b.defTdFor + ' defensive touchdowns') + '. ' +
          (swung ? 'That is the game right there. Take those points off the board and ' + us + ' loses this.'
                 : 'Seven points the offense never had to go and earn, and those are the cheapest points in football.') +
          (has('tdFor') && b.tdFor !== '' ? ' The offense accounted for ' + Math.max(0, int(b.tdFor, 0, 99) - b.defTdFor) + ' of the touchdowns.' : ''),
        (swung ? 'And I do not care that the offense was quiet. The DEFENSE won a football game. Put that on a poster.'
               : 'That is a defense playing with its hair on fire. You love to see it.'));
    }
    if (has('defTdAgainst') && b.defTdAgainst > 0 && !won) {
      add('deftd-against', 7,
        'And ' + (b.defTdAgainst === 1 ? 'one of their touchdowns' : b.defTdAgainst + ' of their touchdowns') + ' came off the defense or special teams. ' + us + ' did not just lose, they handed over points.',
        'A score like that is worth double. It takes seven off you and gives seven to them in one play.');
    }
    /* a user telling us what actually turned it */
    if (g.bigPlay) {
      add('bigplay', 9,
        'And then the play everybody will remember: ' + spoken(g.bigPlay) + '. Games turn on one snap more often than anybody with a spreadsheet wants to admit.',
        'THAT is the moment. Everybody in that stadium felt the thing change right there.');
    }
    /* takeaways that actually paid */
    if (won && has('toAgainst') && int(b.toAgainst, 0, 99) >= 2 && m <= 14) {
      add('takeaways', 6,
        'And they won the game on takeaways. ' + int(b.toAgainst, 0, 99) + ' of them in a ' + m + '-point win is not a coincidence, that is the margin.',
        'Somebody has been coaching ball disruption all week, and it showed up when they needed it.');
    }
    /* the kicker who was the offense */
    if (won && has('fgFor') && b.fgFor >= 3 && m <= 10) {
      add('kicker', 6,
        'Three field goals in a ' + m + '-point win. People will say they should have scored touchdowns, and they are right, but somebody still had to make those kicks.',
        'Kickers only get talked about when they miss. Not today. That man won a football game.');
    }
    return out.sort(function (a, c) { return c.weight - a.weight; });
  }

  /* Somebody went down and somebody else picked it up. The name comes from
     what was typed in; the man who replaced him comes from who actually
     played well at that position. */
  function nextManUp(g, voicedList, S) {
    var raw = String(g.injury || '').trim();
    if (!raw) return null;
    var low = raw.toLowerCase();
    var hurt = namedPlayers().filter(function (p) {
      var n = String(p.name || '').toLowerCase();
      var surname = n.replace(/^[a-z]\.\s*/, '').replace(/^\S+\s+/, '');
      return (n && low.indexOf(n) >= 0) || (surname.length > 3 && low.indexOf(surname) >= 0);
    })[0] || null;
    var grp = hurt ? groupOf(hurt.pos) : '';
    var stepped = null;
    if (grp) {
      stepped = voicedList.filter(function (v) {
        if (hurt && v.raw.name.toLowerCase() === hurt.name.toLowerCase()) return false;
        if (v.verdict === 'struggled') return false;
        return groupOf(normalisePos(v.raw.pos || '') || String(v.raw.pos || '').toUpperCase()) === grp;
      })[0] || null;
    }
    return { text: raw, hurt: hurt, stepped: stepped, group: grp };
  }

  /* ---------- the case against the staff ----------
     A panel that only ever grades players is half a show. Most of what makes
     people shout on a Monday is a decision: who played, what got called, what
     the clock did. Every item here comes from the box score or from the
     performances already typed in, so nobody is accusing a coach of anything
     the numbers do not show.

     Each one carries a `fix` -- what to actually do about it -- because
     "fire somebody" is not analysis. */
  function coachCase(b, g, S, perfAll, us, them) {
    var out = [];
    var won = g.result === 'W', tied = g.result === 'T', m = gameMargin(g);
    var has = function (k) { return b[k] !== ''; };
    var add = function (key, weight, charge, defence, fix) { out.push({ key: key, weight: weight, charge: charge, defence: defence, fix: fix }); };
    var said = perfAll.map(function (p) { return { p: p, st: statsOf(p.line, p.pos), grp: groupOf(normalisePos(p.pos || '') || String(p.pos || '').toUpperCase()) }; });
    var qbs = said.filter(function (x) { return x.grp === 'QB'; });
    var yearOf = function (name) {
      var hit = state.players.filter(function (pl) { return pl.name && pl.name.toLowerCase() === String(name || '').toLowerCase(); })[0];
      return hit ? hit.year : '';
    };

    /* the quarterback carousel */
    if (qbs.length >= 2 || g.qbChange) {
      var qbYds = qbs.reduce(function (a, x) { return a + (x.st.passYds || 0); }, 0);
      var qbInts = qbs.reduce(function (a, x) { return a + (x.st.ints || 0); }, 0);
      var fresh = qbs.filter(function (x) { return /^FR/.test(yearOf(x.p.name)); })[0];
      var names = qbs.map(function (x) { return x.p.name; });
      add('qb', 9,
        (qbs.length >= 2
          ? 'They played ' + (qbs.length === 2 ? 'two quarterbacks' : qbs.length + ' quarterbacks') + '. ' +
            (qbYds ? 'Between them: ' + qbYds + ' passing yards' + (qbInts ? ' and ' + (qbInts === 1 ? 'an interception' : qbInts + ' interceptions') : '') + '. ' : '') +
            (fresh ? 'And the one who finished the game is a freshman. ' : '') +
            'The quarterbacks are not really the problem here. The decision is.'
          : 'They changed quarterbacks. When a staff does that mid-game, it is telling you it does not know who its quarterback is.'),
        (fresh
          ? 'You cannot throw a freshman into that on the road in the third quarter and act surprised. That is the staff putting a kid in a burning building.'
          : 'A coach has to try something when it is going like that. I will not kill him for pulling the trigger.'),
        qbs.length >= 2
          ? 'Pick one. Name him on Monday, in front of everybody, and let him take every rep. The carousel is costing them more than either guy is.'
          : 'Name a starter for the rest of the season and stand behind him.');
    }

    /* throwing it into the ground forty times */
    if (has('passAttFor') && b.passAttFor >= 30 && has('passFor') && b.passFor < b.passAttFor * 4.5) {
      add('playcall', 8,
        'They dropped back ' + b.passAttFor + ' times for ' + b.passFor + ' yards. That is ' + (Math.round(b.passFor / b.passAttFor * 10) / 10) + ' yards a throw. Somebody upstairs has to look at that sheet and start crossing things off.',
        'And what do you want them to do, run it into a stacked box?',
        'Shorten it. Quick game, play action, get the ball out on rhythm, and stop asking a struggling quarterback to win it down the field.');
    }
    if (has('rushAttFor') && has('passAttFor') && b.rushAttFor >= 10 && b.passAttFor >= b.rushAttFor * 2 && has('rushFor') && has('passFor') &&
        b.rushFor / Math.max(1, b.rushAttFor) >= 4.2 && b.passFor / Math.max(1, b.passAttFor) < 6) {
      add('balance', 7,
        'They ran it ' + b.rushAttFor + ' times at ' + (Math.round(b.rushFor / b.rushAttFor * 10) / 10) + ' a carry and threw it ' + b.passAttFor + ' times at ' + (Math.round(b.passFor / b.passAttFor * 10) / 10) + '. They abandoned the thing that was working.',
        'THANK you. I have been shouting that since the second quarter.',
        'Hand it off until somebody stops it. Thirty carries, and let the pass game live off that.');
    }

    /* kicking instead of scoring */
    if (has('fgFor') && b.fgFor >= 3 && has('tdFor') && b.tdFor <= 1) {
      add('redzone', 8,
        b.fgFor + ' field goals and ' + (b.tdFor ? 'one touchdown' : 'no touchdowns') + '. Driving the ball is not the problem. Finishing is, and finishing is coaching.' +
          (has('rzForAtt') && b.rzForAtt ? ' ' + int(b.rzFor, 0, 99) + ' of ' + b.rzForAtt + ' in the red zone says it plainly.' : ''),
        'Points are points. I will take three over nothing every time.',
        'Build a red-zone package and practise it on Tuesdays. The field gets small down there and their offense clearly has not been told.');
    }

    if (has('rzForAtt') && b.rzForAtt >= 3 && int(b.rzFor, 0, 99) / b.rzForAtt <= 0.5) {
      add('rz-trips', 8,
        'They got inside the twenty ' + b.rzForAtt + ' times and came away with ' + (int(b.rzFor, 0, 99) === 1 ? 'one touchdown' : int(b.rzFor, 0, 99) + ' touchdowns') + '. Everything gets tighter inside the twenty and they have no answer down there. They have not all year, and this offense has no answer for it.',
        'That’s execution. You can draw up whatever you like, somebody still has to win a one-on-one at the goal line.',
        'Spend Tuesday on the red zone and nothing else. Fade, pick route, quarterback run — give them three things they can win with inside the ten.');
    }

    /* losing to a team that never reached the end zone */
    if (!won && has('tdAgainst') && int(b.tdAgainst, 0, 99) === 0 && has('fgAgainst') && b.fgAgainst >= 3) {
      add('nokick', 10,
        them + ' did not score a touchdown. Not one. ' + b.fgAgainst + ' field goals, and that was enough to beat ' + us + '. A defense can bend, fine. But that should never be enough to beat anybody, and it was, because the offense let ' + b.fgAgainst + ' field goals be enough.',
        'The defense did its job! ' + b.fgAgainst + ' kicks and no touchdowns, and they still lost? That is not on the defense, and everybody watching knows it.',
        'The defense held them out of the end zone all afternoon. Whoever is calling the offense has to give that group something to defend.');
    } else if (!won && has('tdAgainst') && int(b.tdAgainst, 0, 99) === 0) {
      add('nokick', 9,
        'They held ' + them + ' out of the end zone and lost anyway. Think about how rare that is, and how badly the other side of the ball has to play for it to happen.',
        'You hold anybody without a touchdown, you are supposed to win that game. Supposed to.',
        'Take the defense’s performance, put it on the wall, and ask the offense what it is going to do about it.');
    }

    /* flags and clock: the things nobody can blame on a player */
    if (has('penFor') && (b.penFor >= 9 * S || (has('penForYds') && b.penForYds >= 90 * S))) {
      add('discipline', 6,
        b.penFor + ' penalties' + (has('penForYds') ? ' for ' + b.penForYds + ' yards' : '') + '. A team that keeps beating itself is being allowed to.',
        'That is discipline, and discipline comes from one place. The head man.',
        'Run the hard practice. Flags are the one thing a staff can fix in a week.');
    }
    if (g.clockBlame) {
      add('clock', 8,
        'And the clock. They managed the end of that game like nobody had a plan for it, which means nobody practised it.',
        'I have been in those huddles. If the sideline is panicking, the huddle is panicking.',
        'Script the last four minutes the way you script the first fifteen plays.');
    }
    if (g.blownLead) {
      add('lead', 9,
        'They had the lead and gave it away. Teams do not lose leads by accident. They lose them by getting conservative and handing the other side the tempo.',
        'You can see it happen. The play calls get smaller, everybody starts playing not to lose, and then you lose.',
        'Keep calling it the way you called it when you built the lead. That is the whole fix.');
    }
    if (g.flat) {
      add('flat', 8,
        'And they came out flat' + (g.home ? ' at home' : '') + '. Readiness on a Saturday is a Thursday problem.',
        'That one is the staff. Players follow the energy in that building all week.',
        'Change the week. Different tempo in practice, different message, something.');
    }
    if (g.badCall) {
      add('call', 9,
        'And then there is the one everybody will remember: ' + spoken(g.badCall) + '.',
        'One call does not lose a football game. It just stays with you.',
        'Own it on Monday in front of the team. They all saw it too.');
    }

    /* a bad loss to somebody you should beat */
    if (!won && !tied && !rankOf(g.rankAgainst) && rankOf(g.rankFor)) {
      add('bad-loss', 6,
        'And this is a ranked team losing to an unranked one. That is a preparation question before it is a talent question.',
        'Everybody loses one. It is what you do the week after that tells me who they are.',
        'Nothing clever. Fundamentals, a short week of hard practice, and win the next one.');
    }

    return out.sort(function (a, c) { return c.weight - a.weight; });
  }

  /* ---------- what the other team gave away, and whether it was taken ----------
     A recap that only talks about your own team is half a recap. Every one
     of these comes from the "them" column, and each says whether the mistake
     was punished. */
  function opponentGifts(b, g, them, us, S, pick) {
    /* "twice", not "two times" */
    var times = function (n) { return n === 1 ? 'once' : n === 2 ? 'twice' : numWord(n) + ' times'; };
    var won = g.result === 'W', tied = g.result === 'T', m = gameMargin(g);
    var out = [];
    var has = function (k) { return b[k] !== ''; };
    var giveaways = has('toAgainst') ? int(b.toAgainst, 0, 99) : null;
    if (giveaways) {
      out.push({
        weight: 5,
        analyst: them + ' gave the ball away ' + times(giveaways) + '. ' +
          (won ? 'That is where this game was decided, and ' + us + ' did what you have to do with a gift: take it.'
               : 'And ' + us + ' still lost. You get handed ' + (giveaways === 1 ? 'a possession' : numWord(giveaways) + ' extra possessions') + ' and come away with nothing, that is the whole story.'),
        player: won ? 'Takeaways aren’t luck. Somebody punched that ball out and somebody else was there to get it.'
                    : 'That’s what I can’t forgive. They hand it to you and you hand it right back.'
      });
    } else if (has('toAgainst')) {
      out.push({
        weight: 2,
        analyst: them + ' didn’t turn it over once. They didn’t beat themselves, so ' + us + ' had to go win it outright' + (won ? ', and they did.' : ', and they couldn’t.'),
        player: 'Clean football from them. You hate to say it, but they earned their end of it.'
      });
    }
    if (has('penAgainst') && b.penAgainst >= 8 * S) {
      out.push({
        weight: 2,
        analyst: them + ' put ' + b.penAgainst + ' flags on the board' + (b.penAgainstYds !== '' ? ' for ' + b.penAgainstYds + ' yards' : '') + '. That is free field position, handed over.',
        player: won ? 'Take the gifts. Good teams take the gifts.' : 'They gave it away and we didn’t take it. That’s the game.'
      });
    }
    if (has('fourthAgainstAtt') && b.fourthAgainstAtt > 0 && int(b.fourthAgainst, 0, 20) < b.fourthAgainstAtt) {
      var missed = b.fourthAgainstAtt - int(b.fourthAgainst, 0, 20);
      out.push({
        weight: 3,
        analyst: them + ' went for it on fourth down and came up short ' + times(missed) + '. A stop on fourth down is about as good as a takeaway, field position and all.',
        player: 'THAT’S the defense I’ve been asking for. Fourth down, everybody in the stadium knows it, and they got off the field.'
      });
    }
    if (has('thirdAgainstAtt') && b.thirdAgainstAtt >= 4) {
      var tp = Math.round(int(b.thirdAgainst, 0, 99) / b.thirdAgainstAtt * 100);
      if (tp <= 33) out.push({
        weight: 3,
        analyst: them + ' converted ' + int(b.thirdAgainst, 0, 99) + ' of ' + b.thirdAgainstAtt + ' on third down. They could not stay on the field, and every one of those is a punt ' + us + ' got for free.',
        player: 'Get off the field and let your offense breathe. That’s how you win a game like this.'
      });
    }
    if (!won && !tied && giveaways && m <= 10) {
      out.push({
        weight: 4,
        analyst: 'The uncomfortable math: ' + them + ' handed over ' + (giveaways === 1 ? 'a possession' : numWord(giveaways) + ' possessions') + ' and still won by ' + m + '. That is a game ' + us + ' was given and did not take.',
        player: 'You get chances like that maybe twice a year. You have to cash one.'
      });
    }
    return out.sort(function (a, c) { return c.weight - a.weight; });
  }

  /* ---------- helmet stickers ----------
     The weekly ritual: offense, defense, special teams and one for the guys
     nobody mentions. Names come from the game's own performances; when a
     unit did it rather than a person, the unit gets it. */
  function helmetStickers(g, voicedList, b, S, sp) {
    var gr = function (p) { return gradeLine(p.raw, S); };
    var inGroups = function (list, want) {
      return voicedList.filter(function (v) {
        return v.verdict !== 'struggled' && want.indexOf(groupOf(normalisePos(v.raw.pos || '') || String(v.raw.pos || '').toUpperCase())) >= 0;
      }).sort(function (a, c) { var ga = gr(a), gc = gr(c); return ((gc && gc.overall) || 0) - ((ga && ga.overall) || 0); });
    };
    var best = function (want) { return inGroups(voicedList, want)[0]; };
    var out = [];
    var off = best(['QB', 'HB', 'WR', 'TE']);
    var def = best(['EDGE', 'DT', 'LB', 'CB', 'S']);
    var st = best(['K', 'P']);
    var line = function (p) { var G = gr(p); return G && G.plus.length ? G.plus[0] : (p.line || ''); };
    if (off) out.push({ unit: 'Offense', who: off.name, why: line(off) });
    else if (b.rushFor !== '' && b.rushFor >= 150 * S) out.push({ unit: 'Offense', who: 'the run game', why: b.rushFor + ' yards on the ground' });
    if (def) out.push({ unit: 'Defense', who: def.name, why: line(def) });
    else if (b.rushAgainst !== '' && b.rushAgainst < 90 * S) out.push({ unit: 'Defense', who: 'the front seven', why: 'holding them to ' + b.rushAgainst + ' on the ground' });
    else if (b.toAgainst !== '' && int(b.toAgainst, 0, 99) > 0) out.push({ unit: 'Defense', who: 'the secondary', why: int(b.toAgainst, 0, 99) === 1 ? 'a takeaway' : int(b.toAgainst, 0, 99) + ' takeaways' });
    if (st) out.push({ unit: 'Special teams', who: st.name, why: line(st) });
    /* the unsung one: the line nobody logs */
    if (b.rushFor !== '' && b.rushFor >= 120 * S) out.push({ unit: 'Unsung', who: 'the offensive line', why: b.rushFor + ' rushing yards does not happen by itself' });
    else if (b.penFor !== '' && b.penFor <= 3) out.push({ unit: 'Unsung', who: 'whoever coaches discipline', why: 'only ' + b.penFor + ' flags all afternoon' });
    else if (b.toFor !== '' && int(b.toFor, 0, 99) === 0) out.push({ unit: 'Unsung', who: 'ball security', why: 'nobody put it on the ground' });
    else if (b.toAgainst !== '' && int(b.toAgainst, 0, 99) > 0 && !out.some(function (x) { return x.unit === 'Defense' && /secondary|ball/.test(x.who); })) out.push({ unit: 'Unsung', who: 'whoever is coaching takeaways', why: 'the ball keeps finding this defense' });
    else if (int(g.scoreAgainst, 0, 999) <= 17) out.push({ unit: 'Unsung', who: 'the defense as a unit', why: 'holding anybody to ' + int(g.scoreAgainst, 0, 999) + ' travels' });
    else if (b.thirdAgainstAtt > 0 && int(b.thirdAgainst, 0, 99) / b.thirdAgainstAtt <= 0.35) out.push({ unit: 'Unsung', who: 'the third-down defense', why: 'getting off the field all afternoon' });
    else if (b.penFor !== '' && b.penForYds !== '' && b.penForYds <= 45) out.push({ unit: 'Unsung', who: 'discipline', why: 'only ' + b.penForYds + ' yards of flags' });
    return out;
  }

  /* ---------- calls, and the record they build ----------
     Each analyst makes one falsifiable call about the next game. Nothing is
     stored: a call is derived from the game it was made about, so the same
     game always produces the same call, and next week's script can work out
     what was said and whether it came true. That is the College GameDay
     mechanic -- the pick only matters because somebody keeps the record. */
  function callsFor(g, us, nextName) {
    var foe = nextName || 'next week’s opponent';
    var b = boxOf(g), S = quarterScale();
    var seed = picker(hashStr('call|' + g.id + '|' + g.opponent + '|' + g.scoreFor + '|' + g.week));
    var won = g.result === 'W';
    var rushed = b.rushFor === '' ? null : b.rushFor;
    var scored = int(g.scoreFor, 0, 999);
    var allowed = int(g.scoreAgainst, 0, 999);
    var analyst = [];
    if (rushed != null) analyst.push({
      text: us + ' does not get to ' + Math.round((rushed + 40 * S) / 5) * 5 + ' rushing yards next week.',
      test: function (n, nb) { return nb.rushFor === '' ? null : nb.rushFor < Math.round((rushed + 40 * S) / 5) * 5; }
    });
    analyst.push({
      text: 'They give up fewer than ' + (allowed + 7) + ' points next week.',
      test: function (n) { return int(n.scoreAgainst, 0, 999) < allowed + 7; }
    });
    analyst.push({
      text: won ? 'This isn’t a team that beats ' + foe + ' comfortably. Single digits again, or a loss.' : 'They bounce back and beat ' + foe + '.',
      test: function (n) { return won ? (n.result !== 'W' || gameMargin(n) <= 9) : n.result === 'W'; }
    });
    var player = [];
    player.push({
      text: won ? 'They beat ' + foe + '. Write it down.' : 'They beat ' + foe + '. I’m telling you now.',
      test: function (n) { return n.result === 'W'; }
    });
    player.push({
      text: us + ' scores more than ' + Math.max(17, scored - 3) + ' on ' + foe + '. This offense is coming.',
      test: function (n) { return int(n.scoreFor, 0, 999) > Math.max(17, scored - 3); }
    });
    if (rushed != null) player.push({
      text: 'They run it better next week. More than ' + Math.round((rushed + 20 * S) / 5) * 5 + ' on the ground.',
      test: function (n, nb) { return nb.rushFor === '' ? null : nb.rushFor > Math.round((rushed + 20 * S) / 5) * 5; }
    });
    return { analyst: seed(analyst), player: seed(player) };
  }

  /* Grade the calls made about this game, using the game itself. */
  function gradeCalls(prev, now, us) {
    /* the call was made about this game, so it names this game's opponent */
    var c = callsFor(prev, us, now.opponent || ''), nb = boxOf(now), out = {};
    ['analyst', 'player'].forEach(function (who) {
      var call = c[who];
      var hit = null;
      try { hit = call.test(now, nb); } catch (e) { hit = null; }
      out[who] = { text: call.text, hit: hit };
    });
    return out;
  }

  /* The season record, worked out from every pair of games in order. */
  function callRecord(g) {
    var wk = int(g.week, 0, 99);
    var played = state.games.filter(function (x) { return x.season === g.season && int(x.week, 0, 99) <= wk; })
      .sort(function (a, b) { return int(a.week, 0, 99) - int(b.week, 0, 99); });
    var rec = { analyst: { w: 0, l: 0 }, player: { w: 0, l: 0 } };
    for (var i = 0; i + 1 < played.length; i++) {
      var graded = gradeCalls(played[i], played[i + 1], state.school.name || 'the team');
      ['analyst', 'player'].forEach(function (who) {
        if (graded[who].hit === true) rec[who].w++;
        else if (graded[who].hit === false) rec[who].l++;
      });
    }
    return rec;
  }


  function buildScript(g) {
    var cast = showCfg();
    var HOST = speakerLabel(cast.host);
    var PLAYER = speakerLabel(cast.player);
    var ANALYST = speakerLabel(cast.analyst);
    var INSIDER = speakerLabel(cast.insider);
    var P = personaOf(cast, 'player');
    /* Speakers are labelled by surname but addressed by first name, because
       nobody on a panel says "MABRY, sixty seconds". */
    var firstOf = function (n) { return String(n || '').trim().split(' ')[0] || n; };
    var hostF = firstOf(cast.host), playerF = firstOf(cast.player), analystF = firstOf(cast.analyst);

    var pick = picker(hashStr(g.id + '|' + g.opponent + '|' + g.scoreFor));
    var school = state.school.name || '';
    var mascot = state.school.mascot || '';
    /* The show is about your team, so it says your team's name -- the
       school, and now and then the mascot -- rather than "they" all the way
       through while the opponent gets named every time. */
    var US = school || (mascot ? 'the ' + mascot : 'this team');
    var usAlt = function () { return mascot && school ? pick([school, 'the ' + mascot, school]) : US; };
    var them = g.opponent || 'the opponent';
    var ctx = seasonContext(g);
    var sch = scheduleCtx(g);
    var ser = seriesFacts(g.opponent, g);
    var nextSer = sch.next ? seriesFacts(sch.next.opponent) : null;
    var nextUp = sch.next ? (sch.next.home ? 'at home against ' : 'on the road at ') + (rankOf(sch.next.rank) ? 'No. ' + rankOf(sch.next.rank) + ' ' : '') + (sch.next.opponent || 'next week’s opponent') : '';
    var nextName = sch.next ? (sch.next.opponent || 'next week’s opponent') : '';
    var m = gameMargin(g);
    var won = g.result === 'W', tied = g.result === 'T';
    var blowout = m >= 21, comfortable = m >= 11 && m < 21, tight = m <= 10;
    var pf = int(g.scoreFor, 0, 999), pa = int(g.scoreAgainst, 0, 999);
    var score = pf + '-' + pa;
    var said = Math.max(pf, pa) + '-' + Math.min(pf, pa);     /* the way a score is spoken */
    var rec = recordThrough(g);
    var perf = (g.performances || []).filter(function (p) { return p.name; });
    /* what gets said out loud: "J. Carty, quarterback. 24 of 31, 3 touchdowns" */
    var voiced = perf.map(function (p) {
      return { name: p.name.replace(/\b([A-Z])\.(?=[A-Z][a-z])/g, '$1. '), key: p.name.trim().toLowerCase(), pos: sayPos(p.pos), line: spoken(p.line), verdict: p.verdict, raw: p };
    });
    var stars = voiced.filter(function (p) { return p.verdict === 'standout'; });
    var rough = voiced.filter(function (p) { return p.verdict === 'struggled'; });
    var L = [];
    var w = function (s) { L.push(s == null ? '' : s); };
    var S = quarterScale();
    var H = cast.hype;
    /* pick() is random-ish per game, which still let the same line land two
       weeks running. beat() walks one step through its list every week, so
       a beat that happens every episode never says the same thing twice in a
       row -- which is what made it feel written rather than talked. */
    var beat = function (key, arr) { return arr[(hashStr(key) + int(g.week, 0, 99) + int(g.season, 0, 9999)) % arr.length]; };
    /* Everybody has their tells. Used sparingly -- a catchphrase is a
       catchphrase until it is every other line. */
    var TIC = {
      player: ['I’ve been saying it since August.', 'Put some respect on it.', 'That’s a man’s game out there.', 'I don’t need a chart to tell me that.', 'I played in that league.'],
      analyst: ['The tape says otherwise.', 'That’s a sample, not a trend.', 'I can show you the clip.', 'I have the numbers in front of me.', 'One afternoon is one afternoon.'],
      host: ['Somebody has to keep time around here.', 'I’m staying out of this one.', 'We’ve got two minutes.', 'I just read the cards.']
    };
    var tic = function (role) { return beat('tic-' + role, TIC[role]); };
    var LEN = cast.length, quick = LEN === 'quick', full = LEN === 'full';
    var bx0 = boxOf(g);
    var histOf = function (p) { return ctx.history[p.key] || []; };

    var sp = seasonPlayers(g);
    var segNo = 0;
    var head = function (title) {
      segNo++;
      var line = '--- SEGMENT ' + segNo + ': ' + title + ' ';
      while (line.length < 57) line += '-';
      w(line);
      w('');
    };
    var hy = function (calmLine, normal, loud) { return H === 1 ? calmLine : H === 3 ? (loud || normal) : normal; };
    var insiderF = firstOf(cast.insider);
    /* Film room: nobody shouts. Capitals were written as emphasis, so they
       come down -- except in names, which are data (USC stays USC). */
    var keepCaps = {};
    [US, them, school, mascot, cast.title, cast.host, cast.player, cast.analyst, cast.insider]
      .concat(perf.map(function (p) { return p.name; })).join(' ')
      .split(/[^A-Za-z]+/).forEach(function (x) { if (x) keepCaps[x.toUpperCase()] = 1; });
    var tone = function (text) {
      if (H !== 1) return text;
      return text.replace(/\b[A-Z]{2,}\b/g, function (x) { return keepCaps[x] ? x : x.toLowerCase(); })
        .replace(/!+/g, '.')
        .replace(/(^|[.?]\s+|“)([a-z])/g, function (m, a, c) { return a + c.toUpperCase(); });
    };
    /* Nobody talks in finished sentences. Scripts written as a list of
       tidy lines read like a press release being performed, which is exactly
       what made these sound synthetic: every turn arrived polished, the same
       length, landing a point.

       So a share of the longer turns pick up the things people actually do
       -- starting with "Look", trailing into "you know?", repeating the
       number they just said. It is deliberately not every line: filler on
       everything is its own kind of robot. Short lines are left alone,
       because a three-word reaction is already human. */
    var FILLER = {
      player: ['Look, ', 'I mean, ', 'See, ', 'Okay, so ', 'Hey, ', 'Come on. ', 'Nah, see, ', 'Listen, '],
      analyst: ['I mean, ', 'Right, so ', 'Honestly, ', 'Look, ', 'Okay, ', 'So, '],
      host: ['Okay, ', 'Right, ', 'Alright, ', 'So, '],
      insider: ['Yeah, so ', 'Look, ', 'From what I hear, ', 'Honestly, ']
    };
    var TAG = {
      player: [' You know?', ' Right?', ' I’m telling you.', ' That’s all I’ve got.', ' Simple as that.'],
      analyst: [' I think.', ' That’s my read.', ' Could be wrong. I’m not.', ' For whatever that’s worth.'],
      host: [' Anyway.', ' Moving on.'],
      insider: [' That’s what I’m told.', ' Make of that what you will.']
    };
    /* A verbal tic is only human until it is the same tic twice. Each role
       remembers the last filler and tag it used and steps past it. */
    var lastFill = {}, lastTag = {};
    var fresh = function (store, role, list, idx) {
      var i = idx % list.length;
      if (store[role] === i) i = (i + 1) % list.length;
      store[role] = i;
      return list[i];
    };
    var ROLE_OF = {};
    ROLE_OF[HOST] = 'host'; ROLE_OF[PLAYER] = 'player'; ROLE_OF[ANALYST] = 'analyst'; ROLE_OF[INSIDER] = 'insider';
    var human = function (label, text) {
      var role = ROLE_OF[label];
      if (!role) return text;
      var words = text.split(' ').length;
      if (words < 9) return text;                       /* already a reaction */
      var n = hashStr(text) + int(g.week, 0, 99);
      /* one turn in three opens the way people open */
      if (n % 3 === 0 && !/^(Look|I mean|See|Okay|Right|Alright|So|Hey|Come on|Listen|Nah|Yeah|Honestly|And|But|Hold|Wait|No\b)/.test(text)) {
        var fill = fresh(lastFill, role, FILLER[role], n);
        var first = (text.split(' ')[0] || '').replace(/[^A-Za-z’']/g, '');
        var keep = /^I$|^I[’']/.test(first) || keepCaps[first.toUpperCase()] ||
          /^[A-Z]{2,}$/.test(first) || /^[A-Z].*[A-Z]/.test(first) || /[.!?]\s*$/.test(fill);
        text = fill + (keep ? text : text.charAt(0).toLowerCase() + text.slice(1));
      }
      /* one in five finishes the way people finish */
      if (role !== 'host' && n % 6 === 0 && /[.!]$/.test(text) && words < 45) text = text.replace(/[.!]$/, '') + '.' + fresh(lastTag, role, TAG[role], n);
      /* and now and then somebody says the number twice, because they
         cannot believe it either */
      if (n % 7 === 0 && H > 1 && role !== 'host') {
        text = text.replace(/(^|[^\d])(\d{1,3}) (yards|passing yards|rushing yards|points|tackles|carries)\.(?!\s*\2\b)/,
          function (m, pre, num, unit) { return pre + num + ' ' + unit + '. ' + num + '.'; });
      }
      return text;
    };
    /* With the host out of the middle of the arguments, two of somebody's
       lines can end up back to back where his question used to sit. Printed
       that way it reads like a transcript glitch, and spoken it puts a hard
       stop in the middle of a thought, so the second joins the first. */
    var say = function (label, text) {
      var said = tone(talk(human(label, text)));
      var at = L.length - 2;
      if (L[L.length - 1] === '' && at >= 0 && typeof L[at] === 'string' && L[at].indexOf(label + ': ') === 0) {
        L[at] = L[at].replace(/\s+$/, '') + ' ' + said.replace(/^\s+/, '');
        return;
      }
      L.push(label + ': ' + said);
      L.push('');
    };
    var rule = function () { w('============================================================'); };
    var streakAfter = ctx.after && ctx.after.n >= 2 ? ctx.after : null;
    var snapped = ctx.before && ctx.before.n >= 2 && ctx.before.result !== g.result ? ctx.before : null;
    var last = ctx.last;
    var rU = rankOf(g.rankFor), rT = rankOf(g.rankAgainst);
    var up = upsetOf(g);
    var US_R = rU ? 'No. ' + rU + ' ' + US : US;
    var THEM_R = rT ? 'No. ' + rT + ' ' + them : them;
    var themLow = rT ? THEM_R : 'unranked ' + them;

    rule();
    w('  ' + cast.title.toUpperCase().split('').join(' '));
    rule();
    w('  ' + (rU ? 'No. ' + rU + ' ' : '') + (mascot ? school + ' ' + mascot : US) + ' ' + (g.home ? 'vs' : 'at') + ' ' + THEM_R + (up ? '  ·  UPSET ' + (up.kind === 'win' ? 'WIN' : 'LOSS') : ''));
    w('  ' + g.season + ' · Week ' + (g.week || 1) + ' · ' + (won ? 'WIN' : tied ? 'TIE' : 'LOSS') + ' ' + score + ' · Now ' + rec);
    rule();
    w('');
    w('CAST — give each one its own voice.');
    w('');
    /* Backgrounds for a regional college football panel. Deliberately
       fictional -- the names are meant to sound like people you
       half-recognise from a conference network, not to put invented
       opinions in real mouths. */
    if (g.coachQuote) {
      w('  COACH — ' + US + '’s head coach, heard once, in a clip from the');
      w('    post-game press conference. Tired, careful, picking his words.');
      w('');
    }
    [['host', HOST], ['player', PLAYER], ['analyst', ANALYST]].concat(cast.useInsider ? [['insider', INSIDER]] : []).forEach(function (r, i) {
      var bio = personaOf(cast, r[0]).bio;
      if (i) w('');
      w('  ' + r[1] + ' (' + cast[r[0]] + ') — ' + bio[0]);
      bio.slice(1).forEach(function (l) { w('    ' + l); });
    });
    w('');
    w('');

    /* What there is to be hard about. The panel used to run out of material
       after the turnover margin; this is a list of real, specific complaints
       pulled from the box score, so the criticism has somewhere to go. */
    var cCase = coachCase(bx0, g, S, perf, US, them);
    /* what he said is read once, up here, because the rest of the show
       leans on it -- the numbers segment, stock up and the hot seat all
       reach for it later */
    var coachSaid = readCoach(g, bx0, S, cCase, US, them, perf);
    /* A unit can fail as a unit: two quarterbacks for 71 yards between them
       is not two bad days, it is a position that did not function. */
    var unitTotal = function (groups, key) {
      var n = 0, who = [];
      perf.forEach(function (p) {
        var grp = groupOf(normalisePos(p.pos || '') || String(p.pos || '').toUpperCase());
        if (groups.indexOf(grp) < 0) return;
        var st = statsOf(p.line, p.pos);
        if (st[key] != null) { n += st[key]; who.push(p.name); }
      });
      return { n: n, who: who };
    };
    var qbRoom = unitTotal(['QB'], 'passYds');
    var qbInts = unitTotal(['QB'], 'ints');
    var qbFailed = qbRoom.who.length >= 1 && qbRoom.n > 0 && qbRoom.n < 150 * S;

    var gripes = [];
    if (bx0.thirdForAtt > 0 && int(bx0.thirdFor, 0, 99) / bx0.thirdForAtt < 0.34) gripes.push('third down was a coin flip they kept losing');
    if (bx0.rushFor !== '' && bx0.rushFor < 90 * S) gripes.push('they couldn’t run it when everybody in the stadium knew they had to');
    if (bx0.penForYds !== '' && bx0.penForYds >= 70 * S) gripes.push('they gave away ' + bx0.penForYds + ' yards in flags, which is just lack of discipline');
    if (int(bx0.toFor, 0, 99) >= 2) gripes.push('they put the ball on the ground ' + numWord(int(bx0.toFor, 0, 99)) + ' times');
    if (bx0.fourthForAtt > 0 && int(bx0.fourthFor, 0, 99) < bx0.fourthForAtt) gripes.push('they went for it on fourth down and didn’t get it');
    if (bx0.rushAgainst !== '' && bx0.rushAgainst >= 200 * S) gripes.push('anybody who wanted to run on this defense did');
    if (bx0.passAgainst !== '' && bx0.passAgainst >= 250 * S) gripes.push('the secondary got thrown at and lost');
    if (won && m <= 7 && !rT) gripes.push('they needed the whole afternoon to beat a team they should handle');
    if (!won && !tied && bx0.yardsFor !== '' && bx0.yardsAgainst !== '' && bx0.yardsFor > bx0.yardsAgainst) gripes.push('they outgained them and still lost, which means points were left on the field');
    if (qbFailed) gripes.push('the quarterbacks — all ' + numWord(qbRoom.who.length) + ' of them — threw for ' + qbRoom.n + ' yards between them');
    if (bx0.tdFor !== '' && int(bx0.tdFor, 0, 99) === 0) gripes.push('they never got into the end zone');
    if (bx0.rzForAtt > 0 && int(bx0.rzFor, 0, 99) / bx0.rzForAtt <= 0.4) gripes.push('they got down there ' + bx0.rzForAtt + ' times and came away with ' + int(bx0.rzFor, 0, 99));
    var gripe = gripes.length ? beat('gripe', gripes) : '';

    /* ---- cold open ---- */
    var verb = won ? 'beat' : tied ? 'tied' : 'lost to';
    var where = g.home ? 'at home' : 'on the road';
    var context = [];
    if (streakAfter && won) context.push('That’s ' + numWord(streakAfter.n) + ' straight.');
    else if (streakAfter && !won && !tied) context.push('That’s ' + numWord(streakAfter.n) + ' losses in a row.');
    if (snapped) context.push(snapped.result === 'W' ? 'And just like that, the ' + numWord(snapped.n) + '-game win streak is over.' : 'And that snaps a ' + numWord(snapped.n) + '-game skid.');
    else if (last && !streakAfter) context.push('A week after ' + (last.result === 'W' ? 'beating ' : last.result === 'T' ? 'tying ' : 'losing to ') + (last.opponent || 'their last opponent') + '.');
    var isRiv = sch.rivalry || ser.isRivalry;
    if (isRiv) context.push(ser.declared || (sch.here && sch.here.rivalry)
      ? (won ? 'And they keep the trophy.' : 'And the trophy stays where it is.')
      : 'And whatever you want to call that series, it’s a rivalry now.');
    if (ser.games >= 2) context.push('That’s ' + ser.record + ' between these two' + (ser.years >= 2 ? ' over ' + numWord(ser.years) + ' seasons' : '') + '.');
    if (sch.roadRun >= 3) context.push('That’s ' + numWord(sch.roadRun) + ' straight away from home.');
    if (ctx.lastYear) context.push('Last year this one went ' + (ctx.lastYear.result === 'W' ? 'their way' : 'the other way') + ', ' + Math.max(int(ctx.lastYear.scoreFor, 0, 999), int(ctx.lastYear.scoreAgainst, 0, 999)) + '-' + Math.min(int(ctx.lastYear.scoreFor, 0, 999), int(ctx.lastYear.scoreAgainst, 0, 999)) + '.');
    var ctxLine = context.join(' ');

    /* The rundown, the way PTI puts the topics on screen before anybody
       argues: you can see what the show is about in one glance, and the
       host reads the top of it. */
    var topics = [];
    topics.push(up ? (up.kind === 'win' ? 'The upset' : 'The upset loss')
      : blowout ? (won ? 'The blowout' : 'The beating')
      : tight ? (won ? 'Surviving ' + them : 'Losing a one-score game')
      : (won ? 'Beating ' + them : 'Losing to ' + them));
    if (stars.length && !quick) topics.push(stars[0].name + '’s day');
    if (rough.length && !quick) topics.push('The hot seat: ' + rough[0].name);
    if (boxHasAny(bx0)) topics.push('The numbers');
    if (swings(bx0, g, S, perf, US, them).length || g.injury) topics.push('What swung it');
    if (g.coachQuote) topics.push('What the coach said');
    if (cCase.length && (!quick || cCase[0].weight >= 9)) topics.push('The staff');
    topics.push('What ' + them + ' gave away');
    topics.push('Helmet stickers');
    if (cast.useInsider && !quick) topics.push('The board');
    topics.push(sch.next ? 'Next up: ' + nextName : 'Calls for next week');
    /* the printed rundown is a list; the spoken one is a sentence */
    var spokenTopic = function (t) {
      t = t.replace(': ', ', ');
      var first = (t.split(' ')[0] || '').replace(/[^A-Za-z]/g, '');
      return keepCaps[first.toUpperCase()] ? t : t.charAt(0).toLowerCase() + t.slice(1);
    };
    w('--- RUNDOWN ---------------------------------------------');
    w('');
    topics.forEach(function (t, i) { w('   ' + (i + 1) + '. ' + t); });
    w('');
    w('');
    w('--- COLD OPEN -------------------------------------------');
    w('');
    say(HOST, (up && up.kind === 'win'
      ? 'Welcome in, this is ' + cast.title + ', and we have got an UPSET. ' + (rU ? US_R : 'Unranked ' + US) + ' ' + (g.home ? '' : 'went on the road and ') + 'took down ' + THEM_R + ', ' + said + '. ' + ctxLine + ' ' + playerF + ', I can see it on your face.'
      : up
        ? 'This is ' + cast.title + ', and it is not a good morning for ' + US + '. ' + US_R + ' lost to ' + themLow + ', ' + said + ' ' + where + '. ' + ctxLine + ' ' + playerF + ', go ahead.'
        : beat('open-host', [
          'Welcome in, this is ' + cast.title + '. ' + US_R + ' ' + verb + ' ' + THEM_R + ' ' + said + ' ' + where + ', and they’re ' + rec + '. ' + ctxLine + ' ' + playerF + ', you’ve been pacing since we sat down.',
          cast.title + '. It’s Monday. ' + US_R + ' ' + verb + ' ' + THEM_R + ', ' + said + '. ' + ctxLine + ' I’ve got two people here who watched the same game and somehow saw two different teams. ' + playerF + ', go.',
          'Good morning, this is ' + cast.title + '. ' + US_R + ' is ' + rec + ' after ' + (won ? 'beating ' : tied ? 'tying ' : 'losing to ') + THEM_R + ' ' + said + ' ' + where + '. ' + ctxLine + ' I’m just gonna sit back for this one.',
          'This is ' + cast.title + '. ' + said + ', ' + US_R + ' and ' + THEM_R + ', ' + where + '. ' + ctxLine + ' Two takes, one football game. ' + playerF + ', you first.',
          'You’re on ' + cast.title + '. ' + US_R + ' ' + verb + ' ' + THEM_R + ', ' + said + ', and nobody in this studio agrees about what it meant. ' + ctxLine + ' ' + playerF + '.',
          cast.title + ', and we’re already behind. ' + US_R + ' ' + verb + ' ' + THEM_R + ' ' + said + ' ' + where + '. ' + ctxLine + ' ' + tic('host') + ' ' + playerF + ', sixty seconds.',
          'Here we are. ' + cast.title + '. ' + US_R + ', ' + rec + ', after ' + said + ' ' + where + ' with ' + THEM_R + '. ' + ctxLine + ' ' + analystF + ' has notes. ' + playerF + ' has feelings. Go.'
        ])).replace(/ {2,}/g, ' ') +
      ' Here’s the rundown: ' + list2(topics.slice(0, 3).map(spokenTopic)) + '. ' + (quick ? 'We’ve got three minutes, so nobody gets a speech.' : 'Let’s go.'));

    var playerOpen;
    if (up && up.kind === 'win' && up.big && H === 1) playerOpen = 'That’s a signature win. Nobody gave them a chance against a ' + (rT <= 5 ? 'top-five' : 'top-ten') + ' team, and they earned every bit of it.';
    else if (up && up.kind === 'win' && up.big) playerOpen = 'STORM THE FIELD! I don’t care whose field it was, you STORM it. Nobody gave them a chance, ' + hostF + '. NOBODY. ' + (rT <= 5 ? 'That’s a top-five team!' : 'That’s a top-ten team!');
    else if (up && up.kind === 'win') playerOpen = 'The rankings are somebody’s guess, and ' + US + ' just corrected it. ' + THEM_R + ' found out the hard way.';
    else if (up) playerOpen = 'I don’t want to hear about the number next to ' + (rU <= 10 ? 'their name. You’re a top-ten team' : 'their name. You’re ranked') + ', and you lose to ' + (rT ? THEM_R : 'an unranked team') + '? The ranking didn’t block anybody. Come on.';
    else if (won && streakAfter && streakAfter.n >= 3) playerOpen = numWord(streakAfter.n).toUpperCase() + ' straight, ' + hostF + '! ' + numWord(streakAfter.n).charAt(0).toUpperCase() + numWord(streakAfter.n).slice(1) + '! And I’m supposed to sit here and act calm about it?';
    else if (won && snapped) playerOpen = 'See, THIS is what I was talking about. Everybody wanted to bury this team, and they come out and do that. Come on.';
    else if (won && blowout) playerOpen = 'That wasn’t a football game. That was a statement. You put ' + pf + ' on a grown man and I do not want to hear ONE word about how it looked.';
    else if (won) playerOpen = pick(['Hey. A win is a win. Good teams find a way, and they found a way. I don’t care how it looked.', 'Everybody in that building played angry. You could see it on the first series. That’s what I’ve been asking for.']);
    else if (tied) playerOpen = 'A tie. A TIE. Nobody gets to be happy and nobody gets to be honest about it.';
    else if (snapped) playerOpen = 'I’m not gonna lie to you. I thought this team was different. ' + numWord(snapped.n).charAt(0).toUpperCase() + numWord(snapped.n).slice(1) + ' straight wins, and they go lay THAT down?';
    else if (tight) playerOpen = 'No. No, ' + hostF + '. You don’t lose a game that close and then walk in here and tell me about progress.';
    else playerOpen = pick(['I’ve defended this football team on this show every single week. Not today. I’m not doing it today.', 'I watched that whole thing and I need a minute. Actually, no, I don’t need a minute. That was embarrassing.']);
    say(PLAYER, playerOpen);

    /* The callback and the needling open the argument instead of the show.
       Two voices to a segment: the cold open is the host and the man who
       played, and the analyst walks in when the question goes up. */
    var openArgument = function () {
    if (last && last.result === 'W' && !won) {
      say(ANALYST, playerF + ', last week you told everybody to write it down. Where’d you write it? Pencil?');
      say(PLAYER, 'Oh, here we go. It’s ONE game.');
      say(ANALYST, 'Funny, that’s what I said last week.');
    } else if (last && last.result !== 'W' && won) {
      say(ANALYST, 'Last week it was blow the whole thing up. Now it’s a parade. That’s a fast turnaround, even for you.');
      say(PLAYER, 'I’m allowed to change my mind when they change the tape!');
    } else {
      say(ANALYST, beat('needle', [
        'And we’re forty seconds in and nobody has said a single number.',
        playerF + ' is doing the thing again where one afternoon becomes a whole personality.',
        'Can I enter some evidence before we sentence anybody?',
        'I love this part, where we decide the whole season off three hours of football.',
        'Everything he just said could be true. None of it is checked.',
        'I’ll wait. I’ve got the charts and the patience.',
        tic('analyst') + ' Shall we look at it?',
        'That was a lot of volume for a game decided by ' + (m || 'a possession') + '.'
      ]));
      say(PLAYER, beat('groan', ['Here we go.', 'Oh, here comes the spreadsheet.', 'The charts. Every week, the charts.', 'Say the number. Go on, say it.', 'I can feel a percentage coming.', 'And there it is.']));
    }
    };
    /* last week's calls, graded, and the season record they add up to.
       A prediction nobody keeps score of is just noise. */
    if (last) {
      var graded = gradeCalls(last, g, US);
      var rec2 = callRecord(g);
      var verdict = function (x) { return x.hit === true ? 'Right.' : x.hit === false ? 'Wrong.' : 'No way to score that one.'; };
      say(HOST, 'Before anything else, the ledger. Last week ' + analystF + ' said: ' + graded.analyst.text + ' ' + verdict(graded.analyst) +
        ' ' + playerF + ' said: ' + graded.player.text + ' ' + verdict(graded.player) +
        ' On the season, ' + analystF + ' is ' + rec2.analyst.w + ' and ' + rec2.analyst.l + ', ' + playerF + ' is ' + rec2.player.w + ' and ' + rec2.player.l + '.');
      if (graded.player.hit === false && graded.analyst.hit === true) say(PLAYER, hy('Records are for the off-season.', 'Nobody remembers the calls. They remember the takes.', 'NOBODY remembers the calls!'));
      else if (graded.player.hit === true && graded.analyst.hit === false) say(PLAYER, hy('I’ll take it.', 'Put it on the board. That’s two in a row I’ve had right.', 'PUT IT ON THE BOARD!'));
      else if (graded.player.hit === true) say(PLAYER, 'We both got there. Different roads.');
    }
    var q;
    if (up && up.kind === 'win') q = 'An upset. Was it a fluke, or were the rankings just wrong about ' + US + '?';
    else if (up) q = 'How does ' + US_R + ' lose to ' + (rT ? THEM_R : 'an unranked ' + them) + '?';
    else if (won && rU && rT && !(streakAfter && streakAfter.n >= 3)) q = 'A ranked matchup, and the higher-ranked team won. So what did we actually learn about ' + US + '?';
    else if (won && streakAfter && streakAfter.n >= 3) q = numWord(streakAfter.n).charAt(0).toUpperCase() + numWord(streakAfter.n).slice(1) + ' straight. Is ' + US + ' for real?';
    else if (won) q = blowout ? 'Is ' + US + ' actually this good, or is ' + them + ' just that bad?' : 'They won. Should they have won by more?';
    else if (tied) q = 'What does a tie actually tell you about this team?';
    else if (snapped && snapped.result === 'W') q = 'Does one loss undo ' + numWord(snapped.n) + ' wins, or did we just meet the real ' + US + '?';
    else if (cCase.length && cCase[0].weight >= 9) q = 'Is this a roster problem or a coaching problem?';
    else q = tight ? 'Who loses this football game, the players or the plan?' : 'Bad day, or is this just who ' + US + ' is?';
    /* The host puts the question up as he hands over, which is what lets
       the next segment be two voices instead of three. */
    if (!quick) say(HOST, 'Question on the board. ' + q + ' ' + playerF + ', ' + analystF + ', it’s yours.');
    w('');

    /* ---- segment 1 ---- */
    if (!quick) {
    head('THE QUESTION');
    openArgument();
    if (isRiv && ser.games >= 2) {
      say(PLAYER, beat('riv', [
        'And before we start: this one counts double and everybody in both buildings knows it. ' + ser.record + ' in this series.',
        'You can throw the records out for this one. ' + (ser.run > 1 ? (ser.runBy === 'W' ? 'That’s ' + ser.run + ' straight for us now.' : 'That’s ' + ser.run + ' straight the other way.') : 'It’s been a coin flip every year.'),
        'These two don’t like each other, and it shows up on the tape. ' + ser.record + ' says it’s even.'
      ]));
      say(ANALYST, beat('riv-a', [
        'Rivalry games are their own category. Close, ugly, and the better team loses more often than anybody admits.',
        'Agreed, and that’s the one thing that makes me cautious about reading anything into it.',
        ser.close + ' of ' + ser.games + ' meetings decided by a score. Call it whatever you like, it travels like a rivalry.'
      ]));
    }

    say(PLAYER, up && up.kind === 'win'
      ? 'Wrong. They were WRONG about ' + US + '. You don’t beat ' + THEM_R + ' by accident. ' + P.huddle + ' That locker room knew they were better.'
      : won
      ? 'Look, I’m not gonna win a football game and then go hunting for something to cry about. That’s what analysts do. ' + (blowout ? 'They didn’t beat ' + them + ', they embarrassed them, and that matters in a locker room. ' + P.huddle : 'They’re ' + rec + '. Bank it. Move on.')
      : 'Both. But I’ll tell you where it starts. It starts up front. ' + (tight ? 'A game that close, somebody didn’t finish a block on a big down. I promise you that.' : 'You lose by ' + m + ', that’s not one guy. That’s a plan that didn’t survive the first punch.'));

    var avgLine = ctx.avg.pointsFor != null
      ? ' Coming in, ' + US + ' was scoring ' + ctx.avg.pointsFor + ' a game and giving up ' + ctx.avg.pointsAgainst + '. They scored ' + pf + ' and gave up ' + pa + '.'
      : '';
    var upsetTake = !up ? ''
      : up.kind === 'win'
        ? (up.big ? 'Beat a top-ten team as ' + (rU ? 'a team ranked that far below them' : 'an unranked team') + ' and you don’t just move up the poll. You change how every voter watches your next game. '
                  : 'Careful. An upset tells you the rankings were wrong about one of these two teams. It doesn’t tell you which one yet. ')
        : 'Voters forgive losing to good teams. They don’t forget losing to ' + (rT ? 'a team ranked below you' : 'an unranked team') + '. This one follows ' + US + ' around all year. ';
    if (upsetTake) {
      say(ANALYST, upsetTake.trim());
      say(PLAYER, pick(['Here we go.', 'Oh, come on.', 'It was NOT a fluke.']));
      upsetTake = 'Let me finish. ';
    }
    say(ANALYST, upsetTake + (won
      ? (blowout || comfortable ? 'A ' + m + '-point win hides a lot. I’d rather know how they got there than how it felt.' : 'A ' + m + '-point game is a coin flip that landed the right way. I wouldn’t build a whole theory on it. But closing out close games IS a skill, and they’ve got it.')
      : (tight ? 'They were one possession away. If you want to tell me this team is broken, you need more than one afternoon.' : 'I care less about whether it was ugly than whether it was predictable. And ' + (bx0.yardsAgainst !== '' ? 'giving up ' + bx0.yardsAgainst + ' yards wasn’t an accident.' : 'this one was coming.'))) + avgLine);
    if (won && gripe) {
      say(PLAYER, beat('won-gripe-p', [
        'And before ' + analystF + ' starts: yes, ' + gripe + '. I watched it too. They still won.',
        'I know what’s coming. ' + cap1(gripe) + '. Fine. The scoreboard doesn’t ask how.',
        analystF + ' is about to tell you ' + gripe + '. ' + cap1(tic('player'))
      ]));
      say(ANALYST, beat('won-gripe-a', [
        'I was, and I will. ' + cap1(gripe) + ', and that catches up with you in November.',
        'Saying it first doesn’t make it go away. ' + cap1(gripe) + '.',
        'Right, so we agree on the facts. ' + cap1(gripe) + '. We just disagree about whether it matters.'
      ]));
    } else if (won) {
      say(PLAYER, beat('won-enjoy', [
        analystF + '. Just once. Just ONCE, can we enjoy something?',
        'Can we have one Monday where nobody brings a chart?',
        'A win! A whole win! And we’re sat here frowning at it.'
      ]));
      say(ANALYST, beat('won-enjoy-a', ['I AM enjoying it. This is what it looks like.', 'This is my enjoying face.', 'I’m thrilled. I’m also still right.']));
    } else {
      say(PLAYER, beat('lost-push', [
        analystF + ', I watched the same game you did. They were getting pushed around out there.',
        gripe ? 'You want a number? Here’s one: ' + gripe + '. Forget scheme, that is a will problem.' : analystF + ', they got out-toughed. There’s no chart for that.',
        'I don’t need the sheet to tell me what that was. That was a team getting bullied.'
      ]));
      say(ANALYST, beat('lost-push-a', [
        'Pushed around by who? Name the snap.',
        'Bullied is a word, not a measurement. Give me a down.',
        'Everybody says toughness when they mean execution. ' + (gripe ? cap1(gripe) + '.' : '')
      ]));
      say(PLAYER, beat('lost-push-p2', ['“Name the snap.” Unbelievable.', 'Measurement. He wants a MEASUREMENT.', 'This is why nobody invites analysts to tailgates.']));
    }

    /* The full show gets another round, built from the season rather than
       from nothing: a longer episode has to be more football, not more
       opinions that would fit any Saturday. */
    if (full && ctx.prior.length) {
      var trend = ctx.avg.pointsFor != null
        ? (pf > ctx.avg.pointsFor ? 'above' : pf < ctx.avg.pointsFor ? 'below' : 'exactly at')
        : '';
      say(ANALYST, beat('full-q-a', [
        'Put it in the run of the season. ' + rec + ', and ' + (trend ? 'they scored ' + trend + ' their average in this one' : 'this is the ' + numWord(ctx.prior.length + 1) + ' game we have seen') + '. That is the sample now, not one afternoon.',
        'Widen it out. ' + cap1(rec) + ' through ' + numWord(ctx.prior.length + 1) + '. ' + (trend ? 'Points came in ' + trend + ' what they have been averaging.' : 'This one fits the pattern.'),
        'The season says ' + rec + '. ' + (trend ? 'And ' + pf + ' is ' + trend + ' their average.' : 'This is who they have been.')
      ]));
      say(PLAYER, beat('full-q-p', [
        'Averages. You know what an average does? It puts the team that got blown out and the team that won by one in the same column.',
        'A season is not an average, it is ' + numWord(ctx.prior.length + 1) + ' Saturdays, and they were all different.',
        'I will give you the record. I will not give you the idea that this game was like the others.'
      ]));
      say(ANALYST, beat('full-q-a2', [
        'That is what a sample is for. One afternoon lies. ' + numWord(ctx.prior.length + 1) + ' of them do not.',
        'Which is why I want more than one of them before I decide anything.',
        'Different Saturdays, same problems turning up on most of them.'
      ]));
    }
    w('');
    }

    /* ---- segment 2: stock up ----
       Graded, not just hyped. The line is read against what a normal game
       of this length looks like: a big day gets the big reaction, a good
       one is called good, and a modest line the user still marked "Balled
       out" gets the analyst pumping the brakes. Credit goes to whoever else
       is inside the numbers. */
    var rawPerf = perf;
    var turn = pick([0, 1, 2]);
    var perGame = quick ? 1 : full ? 6 : 2;
    var solid = voiced.filter(function (p) { return p.verdict === 'solid'; });
    if (!quick) {
    head('STOCK UP');
    if (stars.length) {
      stars.slice(0, perGame).forEach(function (p, i) {
        var G = gradeLine(p.raw, S);
        var T = teamContext(p.raw, G, g, rawPerf, bx0, S);
        var h = histOf(p);
        var bigBefore = h.filter(function (x) { return x.verdict === 'standout'; }).length;
        var lastH = h[h.length - 1];
        var bounce = lastH && lastH.verdict === 'struggled';
        var prof = sp.byKey[p.key];
        var coachOn = coachSaid && coachSaid.named.some(function (x) { return x.name.toLowerCase() === p.raw.name.toLowerCase(); });
        var role = roleOf(prof, sp);
        var season = seasonLine(prof);
        var note = bounce ? ' And remember, he was on the hot seat last time we talked about him.'
          : bigBefore >= 1 ? ' That’s his ' + (ORDINAL_WORD[bigBefore + 1] || (bigBefore + 1) + 'th') + ' good game this year.' : '';
        var opener = i === 0
          ? beat('stock-open', won
            ? ['Let’s hand out some credit. Stock up for ' + US + ', starting with', 'Stock up. First ' + US + ' name on my sheet is', 'Credit where it’s earned. Stock up, and we start with', 'Stock up. The one ' + US + ' fan who slept well is', 'Good news first. Stock up:']
            : ['Even in a loss, somebody on ' + US + ' showed up. Stock up, starting with', 'Stock up, and yes, ' + US + ' has one. It’s', 'There’s always somebody. Stock up:', 'A bright spot, then. Stock up:', 'Stock up, short list this week. It’s'])
          : beat('stock-next', ['Next.', 'Next name.', 'Then there’s', 'Keep going. There’s also', 'One more.', 'And after him,']);
        var disputed = G && G.overall === 0;
        /* Two voices to a segment, so the sheet and the argument share it:
           the analyst reads the name and the line, the man who played says
           what he thinks of it. */
        say(ANALYST, opener + ' ' + p.name + (p.pos ? ', ' + p.pos : '') + '. ' + sentence(p.line || 'Big afternoon') + note +
          (coachOn ? ' And his coach went out of his way to mention him afterwards.' : '') +
          (disputed ? ' ' + beat('disputed-h', [
            'Although I look at that line and I am not sure it belongs in this segment.',
            'And I will be honest, I had to read that line twice to work out why he is in stock up.',
            'Which is generous, on that stat line.'
          ]) : ''));

        var best = G && G.plus.length ? cap1(list2(G.plus.slice(0, 2))) + '.' : '';
        var lvl = G ? G.overall : null;
        var rot = function (arr) { return arr[(turn + i) % arr.length]; };
        if (disputed) {
          /* the ex-player defends the man without defending the afternoon */
          say(PLAYER, beat('disputed-p' + i, [
            'I’m not going to sit here and tell you that was a good game. It wasn’t. But he stood in there all afternoon and kept throwing.',
            'The line is bad. I know it’s bad. What I saw was a kid who never hid, and some of them do.',
            'You want me to bury him and I won’t. That was an ugly afternoon and he’ll be the first to say it.'
          ]));
          say(ANALYST, (G.combos.length ? cap1(G.combos[0]) + '. ' : '') + beat('disputed-a' + i, [
            'Standing in there is the bar now? That is not a stock-up game, that is a man surviving one.',
            'I can admire the toughness and still tell you the football was poor. Both can be true.',
            'He is not the only reason they lost. He is comfortably the biggest one.'
          ]));
          if (i === 0) {
            say(ANALYST, beat('disputed-h2', ['So where does he go? Stock up or hot seat?', 'Is that a stock up or a hot seat, then?']));
            say(PLAYER, 'Neither. He’s just a quarterback having a hard season, and we’re the ones who have to talk about it every Monday.');
          }
          return;
        }
        say(PLAYER, bounce
          ? hy('Last time a lot of people wanted him benched. He came back and answered. That says something about him.',
               'Last time, everybody wanted him benched. EVERYBODY. And he comes back and does that? That’s a grown man.',
               'Last time EVERYBODY wanted him benched! EVERYBODY! And he comes back and does THAT? That’s a grown man!')
          : lvl == null
            ? hy('Good for him. He showed up.', 'Put some respect on that young man. He showed up when they needed it.', 'Put some RESPECT on that young man! He showed UP!')
            : lvl >= 3
              ? hy(rot([best + ' That’s a really good game, and he was the best player out there.', 'That was the best game on the field. ' + best]),
                   rot(['Put some RESPECT on that young man. ' + best + ' That’s a big-time game.', best + ' Are you kidding me? That’s a grown man’s stat line.', 'That’s a star. ' + best + ' Say it with me. A STAR.']),
                   rot(['Put some RESPECT on that young man! ' + best + ' I’m standing up in this studio!', best + ' ARE YOU KIDDING ME? Somebody get this man a trophy!']))
              : lvl === 2
                ? hy(rot([best + ' That’s a winning performance.', 'Nice, efficient day. ' + best]),
                     rot(['I love it. ' + best + ' That’s how you win football games.', best + ' Give me that every week and I’ll never complain.', 'That’s a winner’s game. ' + best]),
                     rot(['Come ON! ' + best + ' That’s how you WIN football games!', best + ' Every week! Give me THAT every week!']))
                : hy('He did what they needed. That counts.', rot(['Hey, he showed up when it mattered. That counts for something.', 'He made the plays in front of him. That’s the job.', 'Nothing flashy. Did his job. I’ll take eleven of him.']), 'He showed UP when it mattered! That counts!'));

        var take, quoted = '“Not a great one.”';
        if (lvl == null) take = pick(['No argument. He earned it.', 'Fair. I’ll give him that one.']);
        else if (lvl >= 3) take = (bigBefore >= 1 ? 'This is just what he is now. It stopped being a streak a while back. ' : beat('stock-agree', ['No argument. ', 'For once, nothing to argue with. ', 'He’s right, and I’ll go further. ', 'Agreed, and the tape backs him up. '])) + cap1(G.label) + ' by any standard: ' + list2(G.plus.slice(0, 2)) + '. ' +
          (T.alone && T.aloneWhy ? 'And ' + T.aloneWhy + '.' : T.credit ? 'And credit where it’s due, ' + T.credit : '');
        else if (lvl === 2) quoted = rot(['“Not a great one.”', '“Solid.”', '“Not a historic one.”']), take = rot([
            'Good game. Not a great one, and that’s fine. What made it work was ' + (G.plus[0] || 'not making mistakes') + '.',
            'Solid, and I mean that as a compliment. ' + cap1(G.plus[0] || 'no mistakes') + ' is the part that mattered.',
            'That’s a good day, not a historic one. ' + cap1(G.plus[0] || 'staying clean') + ' is what swung it.'
          ]) + (G.minus.length ? ' Even with ' + G.minus[0] + '.' : '') + (T.credit ? ' ' + rot(['And ', 'Credit where it’s due, too: ', 'And don’t skip past this, ']) + T.credit : '');
        else take = 'I’m gonna pump the brakes a little. ' +
          (G.combos.length
            ? cap1(G.combos[0]) + '. You cannot call that a good game no matter what the yards say.'
            : (G.facts.length ? cap1(list2(G.facts)) + ' is a normal day in a game this length. ' : 'That line is a normal day. ') +
              (G.minus.length ? 'And there was ' + G.minus[0] + ' in there. ' : '') + 'He did his job. I just wouldn’t put him on a poster for it.');
        say(ANALYST, take.replace(/\s+$/, ''));
        /* who he has been all season, not just today */
        if (role || season) say(ANALYST, pick([
          'And remember who we’re talking about: ' + (role || 'a man with ' + season) + (role && season ? ', ' + season + '.' : '.'),
          'For the season, he’s ' + (role || 'up to ' + season) + (role && season ? ' with ' + season + '.' : '.'),
          'Context: ' + (role || season) + (role && season ? '. ' + cap1(season) + '.' : '.')
        ]));

        if (full) {
          say(PLAYER, beat('full-stock-p' + i, [
            'So what do they do with that? Because you can build a Saturday round ' + p.name + ' or you can keep hoping he turns up.',
            'Then give him the ball more. That is the whole note. Give ' + p.name + ' the ball more.',
            'And that is a player. Not a nice afternoon, a player. There is a difference and this staff needs to know it.'
          ]));
          say(ANALYST, beat('full-stock-a' + i, [
            bigBefore >= 1 ? 'They know. He has done it before this season, which is why he keeps getting it.' : 'One afternoon is how you find out. The next three are how you know.',
            coachOn ? 'His coach said his name out loud afterwards. That is the staff telling you the same thing you just did.' : 'Design it for him and the other ten get easier. That part is not complicated.',
            'No argument. The only question is whether anybody upstairs writes it down.'
          ]));
        }
        if (i === 0) {
          if (lvl != null && lvl <= 1) {
            say(PLAYER, won ? 'You’re gonna take a stock up away from a guy on a winning team?' : 'Somebody had to show up. He showed up.');
            say(ANALYST, 'I’m not taking it away. I’m sizing it right.');
          } else if (lvl === 2) {
            say(PLAYER, quoted + ' Unbelievable.');
            say(ANALYST, 'Good is a compliment, ' + playerF + '.');
          } else if (lvl != null) {
            say(PLAYER, 'Look at that. ' + (cast.genders.analyst === 'M' ? 'He' : 'She') + ' agrees with me. Somebody mark the date.');
            say(ANALYST, 'The numbers agree with you. That’s different.');
          }
        }
      });
    }
    if (solid.length) {
      say(ANALYST, (stars.length ? 'And a quick word for ' : 'Nobody jumped off the screen, but a word for ') + list2(solid.slice(0, 2).map(function (p) { return p.name; })) + ', who just did the job.');
      say(PLAYER, pick(['Those are the games nobody remembers and every coach loves.', 'That’s how a team stays out of trouble.']));
    }
    if (!stars.length && !solid.length) {
      say(ANALYST, 'Nobody on ' + US + ' got flagged as a standout this week. So who gets it?');
      say(PLAYER, 'That’s your story right there. ' + (won ? 'You won, and you can’t name one guy who won it for you.' : 'You lost, and not one guy stood up.'));
      say(ANALYST, 'Or eleven people did their jobs and nobody made a highlight. That’s allowed.');
    }
    w('');

    /* ---- segment 3: hot seat ----
       Same grading. A decent line on the hot seat is argued over instead of
       condemned, and the defense is only "nobody helped him" when the
       numbers show it: sacks, drops, no run game, a lopsided score. */
    }
    if (!quick) {
    head('THE HOT SEAT');
    var lastHot = null;
    if (rough.length) {
      rough.slice(0, perGame).forEach(function (p, i) {
        var G = gradeLine(p.raw, S);
        var T = teamContext(p.raw, G, g, rawPerf, bx0, S);
        var h = histOf(p);
        var lastH = h[h.length - 1];
        var again = lastH && lastH.verdict === 'struggled';
        /* "in a row" only when the rough one was the game right before */
        var inARow = again && last && String(lastH.week) === String(last.week);
        var fell = lastH && lastH.verdict === 'standout';
        var profH = sp.byKey[p.key];
        var coachOnH = coachSaid && coachSaid.named.some(function (x) { return x.name.toLowerCase() === p.raw.name.toLowerCase(); });
        var roleH = roleOf(profH, sp);
        var seasonH = seasonLine(profH);
        var opener = i === 0
          ? beat('hot-open', ['Okay, enough nice. The hot seat.', 'Now the part ' + playerF + ' hates. The hot seat.', 'Hot seat.', 'Right. Somebody has to sit in it. Hot seat.', 'The uncomfortable chair. Hot seat.', 'Enough flowers. Hot seat.'])
          : beat('hot-next', ['One more.', 'And one more.', 'Next one, and it’s not pretty.', 'One more name for the chair.']);
        say(ANALYST, opener + ' ' + p.name + (p.pos ? ' at ' + p.pos : '') + '. ' + sentence(p.line || 'It wasn’t his day') +
          (inARow ? ' And that’s two rough ones in a row.' : again ? ' And he was on the hot seat the last time we talked about him, too.' : fell ? ' And this is a guy we had in stock up last time.' : '') +
          (coachOnH ? ' And his coach brought his name up unprompted after the game, which tells you something.' : ''));

        /* the production was there and something else put him here */
        if (roleH) say(PLAYER, 'Hang on. This is ' + roleH + '. ' + (seasonH ? cap1(seasonH) + '. ' : '') + 'One bad afternoon doesn’t change that.');
        else if (seasonH && profH.games >= ROLE_MIN_GAMES) say(PLAYER, 'For the season he’s at ' + seasonH + ', so this is not the whole picture.');
        if (G && (G.overall >= 2 || (G.base >= 2 && G.minus.length))) {
          say(PLAYER, hy('I’m not sure he belongs here. ', 'Wait. Why is he on the hot seat? ', 'Wait, WAIT. Why is he on the hot seat? ') + (G.plus[0] ? cap1(G.plus[0]) + '. ' : '') + 'That’s a good line.');
          say(ANALYST, G.minus.length
            ? 'The line’s fine. It’s ' + G.minus[0] + ' that put him here. Those are the plays people remember.'
            : 'On paper, sure. It’s when those plays happened. The big moments went the other way.');
          say(PLAYER, 'So now we’re grading feelings.');
          say(ANALYST, 'We’re grading the fourth quarter.');
          return;
        }

        var dire = G && G.overall === 0 && !won;
        var grpOf = groupOf(normalisePos(p.raw.pos || '') || String(p.raw.pos || '').toUpperCase());
        /* Two men at the same position having the same afternoon is one
           story, not two. Saying it twice, in the same words, is what makes
           a script sound like a machine wrote it. */
        if (dire && lastHot && lastHot.dire && lastHot.grp === grpOf) {
          say(ANALYST, beat('dire-two' + i, [
            'And the other one was no better. ' + (G.facts.length ? cap1(list2(G.facts)) + '.' : '') + ' Same afternoon, different number on the back.',
            'Same story with ' + p.name + '. ' + (G.facts.length ? cap1(list2(G.facts)) + '.' : '') + ' I am not sure either of them helped the other.',
            p.name + ' comes in and it is the same film. ' + (G.facts.length ? cap1(list2(G.facts)) + '.' : '')
          ]));
          say(PLAYER, beat('dire-two-p' + i, [
            'Two of them. Two! At some point you look at the room, not the kid.',
            'When it is both of them, that is not the players.',
            'Same problem, different arm. That tells you something.'
          ]));
          lastHot = { dire: dire, grp: grpOf };
          return;
        }
        if (dire) {
          var why = G.combos.length ? cap1(G.combos[0]) + '. ' : '';
          say(ANALYST, why + beat('dire' + i + p.key, [
            'I’m not going to dress this one up. ' + (G.facts.length ? cap1(list2(G.facts)) + '. ' : '') + (G.minus.length ? cap1(list2(G.minus)) + '. ' : '') + 'At this level that is not good enough, and everybody in that building knows it.',
            'That is one of the worst afternoons I’ve charted this year. ' + (G.facts.length ? cap1(list2(G.facts)) + '. ' : '') + 'There is no angle that makes it acceptable.',
            (G.facts.length ? cap1(list2(G.facts)) + '. ' : '') + 'You cannot win a football game with that, and they didn’t.'
          ]));
          if (T.excuse) say(PLAYER, beat('dire-why' + i, [
            'I’m not defending the numbers. But look at why. ', 'The line is indefensible. The reason isn’t. ', 'Not arguing with the numbers. Arguing with the cause. '
          ]) + T.excuse);
          else if (T.onHim) say(PLAYER, hy(
            'I’ll defend a lot of guys. That one’s on him, and he knows it.',
            'I defend these kids every week. Not this one. That one’s on him, and he knows it.',
            'I defend these kids EVERY week. Not this one! That one’s on HIM, and he knows it.'));
          else say(PLAYER, beat('dire-p' + i + p.key, [
            'And I’m not defending it. I defend effort. That wasn’t an effort problem, that was a performance problem.',
            'No. Not today. That was not close to good enough and he knows it before we say it.',
            'I’ll back a kid through a bad day. That was past a bad day.'
          ]));
          say(PLAYER, beat('dire-h' + i, ['So what happens to him now?', 'Does he keep the job?', 'Monday morning. What does the staff do with him?', 'Where does he go from here?']));
          say(ANALYST, beat('dire-fix' + i + p.key, [
            'If there’s somebody behind him, this is the week you find out. If there isn’t, you build the game plan around protecting him.',
            'You don’t bench a man to punish him. You bench him if the other guy gives you a better chance. Otherwise you simplify everything around him.',
            'Shrink his job. Fewer reads, quicker throws, and let the run game carry it until he’s breathing again.'
          ]));
          lastHot = { dire: dire, grp: grpOf };
          return;
        }
        lastHot = { dire: dire, grp: grpOf };
        say(ANALYST, (G && G.combos.length && !again ? cap1(G.combos[0]) + '. ' : '') + (again
          ? 'Once is a bad day. Twice is a trend, and I’ve got the tape on both of them.'
          : G && G.minus.length
            ? 'I’ll start, because ' + playerF + ' is about to defend him. ' + cap1(list2(G.minus)) + '. ' + (/interception|fumble|drop|missed/.test(G.minus.join(' ')) ? 'Those are plays that hand the other team the ball, or points.' : 'That’s not enough to keep an offense on schedule.')
            : G && G.facts.length
              ? 'The production just wasn’t there. ' + cap1(G.facts[0]) + ' is ' + (G.overall === 0 ? 'a quiet day' : 'barely an ordinary day') + ', even in a game this length.'
              : beat('hot-analyst', [
                'I’ll start, because ' + playerF + ' is about to defend him and I want the facts out first.',
                'That one’s pretty simple. It wasn’t his day.',
                'No need to dress it up. That was a hard afternoon.',
                tic('analyst') + ' It was a rough one, and the film agrees.'
              ])));

        if (T.excuse) {
          say(PLAYER, 'Hold on. ' + T.excuse);
          say(ANALYST, pick(['That part’s fair. The rest is still his.', 'Fair. It explains some of it. Not all of it.']));
        } else if (T.onHim) {
          say(PLAYER, hy('I’ll defend a lot of guys. That one’s on him, and he knows it.',
                         'I defend these kids every week. Not this one. That one’s on him, and he knows it.',
                         'I defend these kids EVERY week. Not this one! That one’s on HIM, and he knows it.'));
          say(ANALYST, pick(['See? We can agree on things.', 'Write that down. We agree.']));
        } else {
          say(PLAYER, beat('hot-defence', [
            'And what’s your plan? Bench him? Who’s behind him? This is where the spreadsheet runs out of road.',
            'You’re talking about a kid. Twenty years old, ' + (g.home ? 'with the whole stadium watching' : 'on the road, in front of a hostile crowd') + '. You ever done that?',
            'Nobody in that building is harder on him this morning than he is. Nobody.',
            'He’ll be the first one in the facility tomorrow. I’d bet my cheque on it.',
            'You grade him on a Monday. He plays it on a Saturday. Different jobs.'
          ]));
          if (full) {
            say(PLAYER, beat('full-hot-p' + i, [
              'Then tell me what you want ' + p.name + ' to do differently on Saturday. Not in a meeting. On Saturday.',
              'Fine. What is the actual fix for him? Because “be better” is not one.',
              'So what does he change this week? Give me the thing he changes.'
            ]));
            say(ANALYST, beat('full-hot-a' + i, [
              again ? 'Less than you think, and that is the worrying part. It is the same week he had last time.' : 'Honestly? Less than people want. One bad afternoon does not need a rebuild.',
              'That is a coaching week, not a benching. Nobody is cutting a kid over one Saturday.',
              'Put him in the situations he is good at and keep him out of the other ones. That is most of it.'
            ]));
          }
          say(ANALYST, 'I’m not blaming him for ' + (won ? 'anything' : 'the loss') + '. I’m telling you what happened.');
          say(PLAYER, 'It sounds like blame.');
          if (i === 0) say(ANALYST, 'It is blame. I’m just not pretending otherwise.');
        }
      });
    } else {
      var argued = stars.filter(function (x) { var gg = gradeLine(x.raw, S); return gg && gg.overall === 0; })[0];
      say(ANALYST, (argued
        ? 'Nobody was flagged for the hot seat this week, which is its own story after the five minutes we just spent on ' + argued.name + '. '
        : 'Nobody on the hot seat this week. ') + 'Which means somebody didn’t watch the whole tape.');
      say(PLAYER, 'Or, and stay with me here, everybody just played fine.');
    }
    w('');
    }

    /* ---- segment 4: numbers ----
       Each typed stat becomes a point the analyst makes about what it did to
       the game and one the ex-player answers from the field. The biggest
       three or four get airtime; the rest stay in the table. The analyst
       never reads "7 of 14" at anybody without saying what 7 of 14 means. */
    var bx = boxOf(g);
    var nums = boxLines(bx);
    if (boxHasAny(bx)) {
      head('THE NUMBERS');
      nums.forEach(function (n) { w(n); });
      w('');
      var points = readBox(bx, g, pick, { us: US, them: them, P: P, ctx: ctx });
      var big = points.filter(function (p) { return p.weight >= 2; });
      /* three points, or four when four of them each moved the game */
      var cap = quick ? 2 : full ? 9 : 3;
      points = (big.length ? big : points).slice(0, cap);
      var hasTO = bx.toFor !== '' || bx.toAgainst !== '';
      /* pick up the thread from earlier in the show instead of starting cold */
      if (!won && !tied && !up) {
        say(ANALYST, 'You said it started up front. Let’s see whether the numbers back you up.');
        say(PLAYER, 'They will.');
      } else {
        /* the reply belongs to the cue */
        var cue = pick([
          ['This next part is mine, and I’d ask you not to interrupt.', 'No promises.'],
          ['Right. The numbers, which I have been sat on all show.', 'Here comes the spreadsheet.']
        ]);
        say(ANALYST, cue[0]);
        say(PLAYER, cue[1]);
      }
      /* when a stat belongs to somebody already talked about, say so */
      /* A team stat is tied to a player only when both point the same way:
         a dead run game and the back on the hot seat, takeaways and the
         defender who made one. Never takeaways to the quarterback. */
      var Qs = quarterScale();
      var goodOf = {
        to: function () { return int(bx.toAgainst, 0, 99) - int(bx.toFor, 0, 99) > 0; },
        rushFor: function () { return bx.rushFor >= 90 * Qs; },
        rushAgainst: function () { return bx.rushAgainst < 90 * Qs; },
        passFor: function () { return bx.passFor >= 150 * Qs; },
        passAgainst: function () { return bx.passAgainst < 150 * Qs; },
        thirdFor: function () { return bx.thirdForAtt > 0 && bx.thirdFor / bx.thirdForAtt >= 0.34; }
      };
      /* what the coach told us, filed by the stat it explains, so it can be
         picked up later in the show rather than forgotten after the clip */
      var FACT_FOR = { rushFor: 'run', rushAgainst: 'run', passFor: 'pass', passAgainst: 'passD', thirdFor: 'offense', to: 'qb' };
      var usedFact = {};
      var factFor = function (key) {
        if (!coachSaid || !coachSaid.facts.length) return '';
        var want = FACT_FOR[key];
        var hit = coachSaid.facts.filter(function (x) { return x.unit && x.unit === want && !usedFact[x.kind]; })[0];
        if (!hit) return '';
        usedFact[hit.kind] = 1;
        return ' ' + beat('fact-' + key, [
          'And remember what the coach just told us there.',
          'Which is exactly what he was getting at in that clip.',
          'That is the bit he was talking about, and now it has a number on it.'
        ]);
      };
      var UNIT = {
        rushFor: [['HB'], ['HB']], passFor: [['QB', 'WR', 'TE'], ['QB', 'WR', 'TE']], thirdFor: [['QB'], ['QB']],
        rushAgainst: [['LB', 'DT', 'EDGE'], ['LB', 'DT', 'EDGE']], passAgainst: [['CB', 'S'], ['CB', 'S']],
        to: [['CB', 'S', 'LB', 'EDGE', 'DT'], ['QB', 'HB', 'WR']]
      };
      var mentioned = {};
      var tieBack = function (key) {
        if (!UNIT[key] || !goodOf[key]) return '';
        var good = goodOf[key]();
        var units = UNIT[key][good ? 0 : 1];
        var who = voiced.filter(function (v) {
          return v.verdict === (good ? 'standout' : 'struggled') && !mentioned[v.key] &&
            units.indexOf(groupOf(normalisePos(v.raw.pos || '') || String(v.raw.pos || '').toUpperCase())) >= 0;
        })[0];
        if (!who) return '';
        mentioned[who.key] = 1;
        return ' ' + pick(good
          ? ['That’s ' + who.name + ' again.', 'You saw it with ' + who.name + ' earlier.', 'That’s what ' + who.name + ' was doing all game.']
          : ['That’s what we were just saying about ' + who.name + '.', 'You saw it with ' + who.name + ' on the hot seat.']);
      };
      points.forEach(function (p, i) {
        var nexts = [beat('nums-next', ['What else is on the sheet?', 'Give me the next one.', 'What else have you got?', 'Next number.']), beat('nums-next2', ['Keep going.', 'Carry on.', 'And?'])];
        /* The prompts between numbers go to the man being argued with,
           because two voices to a segment means nobody is refereeing it. */
        if (i > 0 && i === points.length - 1) say(PLAYER, beat('nums-last', ['Last one. Make it quick.', 'One more, then can we move on.', 'Give me one more and we’re out.', 'Last number, then stickers.']));
        else if (i > 0) say(PLAYER, nexts[i - 1] || 'Keep going.');
        /* Nothing typed for turnovers means no battle to call. Saying "even
           in turnovers" there was a fact the script made up. */
        var lead = i === 0 && !hasTO && points.length < 3 ? 'Nobody gave me turnovers, so I am not going to pretend I know who won that battle. ' : '';
        say(ANALYST, lead + p.analyst + factFor(p.key));
        /* The reply answers what was actually said: arguing with "the rate"
           when nobody quoted one reads like two scripts spliced together. */
        var opener = i === 0 ? pick(['', 'Hold on. ', 'Okay, but ']) : '';
        var reply = opener === 'Okay, but ' && !/^I[\s’']/.test(p.player) ? p.player.charAt(0).toLowerCase() + p.player.slice(1) : p.player;
        say(PLAYER, opener + reply + tieBack(p.key));
      });
      if (full) {
        say(PLAYER, beat('full-nums-p', [
          'Alright. Out of all of that, which one actually decided it?',
          'Pick one. If they fix one of those numbers, do they win the game?',
          'Give me the one that mattered most, not the longest list.'
        ]));
        say(ANALYST, beat('full-nums-a', [
          (points[0] ? cap1(points[0].analyst.split('. ')[0]) + '. ' : '') + 'That is the one that changes the afternoon. The rest follow it.',
          (points[0] ? points[0].analyst.split('. ')[0] + '. ' : '') + 'Fix that and most of the others stop happening.',
          (points[0] ? 'The first one. ' + points[0].analyst.split('. ')[0] + '.' : 'The first one on that list, and it is not close.')
        ]));
      }
      say(ANALYST, beat('nums-signoff', [
        'Those are compatible positions, which is why this is exhausting.',
        'For the record, we agree. You’re just louder about it.',
        'We’re saying the same thing. One of us is using numbers.',
        'Two roads, same destination. His has more shouting on it.',
        'I’ll put that down as violent agreement.'
      ]));
      w('');
    }

    /* ---- the swing ----
       The counterweight to the staff segment: the plays and the people that
       went the right way. It runs on the same rule -- only when there is
       something real to point at. */
    var swungBy = swings(bx0, g, S, perf, US, them);
    var nmu = nextManUp(g, voiced, S);
    if (swungBy.length || nmu) {
      head('THE SWING');
      say(ANALYST, beat('swing-open', [
        'Let’s talk about what went right, because something did.',
        'The other side of it now. Here is what swung this game.',
        'Before we bury anybody, here is what actually went ' + US + '’s way.',
        'Something went right out there, and this is it.'
      ]));
      swungBy.slice(0, quick ? 1 : full ? 6 : 2).forEach(function (x, i) {
        if (i) say(PLAYER, beat('swing-next' + i, ['What else?', 'And?', 'Keep going.']));
        say(ANALYST, x.analyst);
        say(PLAYER, x.player);
      });
      if (full && swungBy.length) {
        say(PLAYER, beat('full-swing-p', [
          'And that is the one you build the week around. You show that to the room on Monday.',
          'That is the clip. That is the one that goes up on the screen first.',
          'Hold that one up, because that is what they are capable of.'
        ]));
        say(ANALYST, beat('full-swing-a', [
          'It is. The problem is it was one of those and the game needed three.',
          'Agreed. One of those is a highlight. Three of those is a result.',
          'Show it twice. Then show them how long they waited for the second one.'
        ]));
      }
      if (nmu) {
        var who = nmu.hurt ? nmu.hurt.name : 'somebody';
        say(ANALYST, nmu.hurt
          ? who + ' went down. ' + sentence(spoken(nmu.text))
          : sentence(spoken(nmu.text)));
        if (nmu.stepped) {
          say(PLAYER, beat('nmu-p', [
            'And ' + nmu.stepped.name + ' walks in and does that? Next man up is a poster in every facility in America. That is what it actually looks like.',
            nmu.stepped.name + ' had about four minutes to get ready and then went and played like that. I love that kid already.',
            'You lose ' + who + ' and the season could go sideways right there. ' + nmu.stepped.name + ' did not let it.'
          ]));
          say(ANALYST, beat('nmu-a', [
            'Credit to whoever has been coaching him in practice, too. Backups do not play like that by accident.',
            'And that is the quiet thing a good program has: the second guy is ready.',
            'It also tells you something about how they practise, because he did not look lost out there.'
          ]));
        } else {
          say(ANALYST, beat('nmu-none', [
            'And they did not really replace him. You can see the shape of the game change after it.',
            'Losing him mattered. Nobody in that room took it over afterwards.',
            'That is the kind of thing that does not show up as a stat, it shows up as everything getting harder.'
          ]));
          say(PLAYER, 'Next man up is a nice thing to say. It is a lot harder on a Saturday.');
        }
      }
      w('');
    }

    /* ---- the other sideline ----
       Half of every result belongs to the other team: what they handed over
       and whether it got punished. */
    var gifts = opponentGifts(bx0, g, them, US, S, pick);
    if (gifts.length) {
      head('THE OTHER SIDELINE');
      say(ANALYST, beat('other-open', [
        'Flip it around. Here is what ' + them + ' gave away.',
        'The other sideline, then. What ' + them + ' handed over.',
        'Other sideline. What ' + them + ' handed ' + US + '.',
        'Half this game belongs to ' + them + ', so here is what they gave up.'
      ]));
      gifts.slice(0, quick ? 1 : full ? 5 : 2).forEach(function (x, i) {
        if (i) say(PLAYER, pick(['What else?', 'And?']));
        say(ANALYST, x.analyst);
        say(PLAYER, x.player);
      });
      if (full) {
        say(PLAYER, beat('full-other-p', [
          'And the next team will have watched all of it. None of that stays secret.',
          'Every one of those is on a cut-up somewhere by Tuesday.',
          'That is all on film now, and everybody on the schedule has the film.'
        ]));
        say(ANALYST, beat('full-other-a', [
          'Which is the argument for fixing it this week rather than hoping.',
          'Correct. It stops being an advantage the moment somebody else watches it.',
          'So they get one more week of it working, if they are lucky.'
        ]));
      }
      if (!quick) say(ANALYST, won
        ? beat('other-close-w', ['Good teams take what they’re given. Noted.', 'Take the gifts, win the game. Noted.', 'Duly noted, and duly cashed.'])
        : beat('other-close-l', ['And that’s the part that’ll sting on the bus.', 'That’s the one they’ll watch twice.', 'Handed chances, took none. Noted.']));
      w('');
    }

    /* ---- helmet stickers ----
       The weekly ritual. Four of them, offense, defense, special teams and
       the guys nobody mentions, each with a reason. */
    var stickers = helmetStickers(g, voiced, bx0, S, sp);
    if (stickers.length) {
      head('HELMET STICKERS');
      /* The ritual belongs to the two handing them out. */
      say(PLAYER, beat('stick-open', [
        'Helmet stickers. I’ve got these.',
        'Stickers on the helmet. Here’s who gets one.',
        'Sticker time. Let’s go.',
        'Helmet stickers, and I’ll be quick.'
      ]));
      stickers.slice(0, quick ? 2 : full ? 8 : 3).forEach(function (x, i) {
        var line = x.unit + ': ' + x.who + (x.why ? '. ' + cap1(sentence(x.why)) : '.');
        if (i % 2 === 0) say(PLAYER, (i === 0 ? '' : 'And ') + line);
        else say(ANALYST, line);
      });
      if (!quick) say(ANALYST, beat('stick-close', ['Stickers earned.', 'That’s the helmet sorted.', 'Stickers awarded. Appeals go to nobody.', 'Helmet’s full.']));
      w('');
    }

    /* ---- segment 5: the insider, wired to the actual board ---- */
    if (cast.useInsider && !quick) {
      var n = computeNeeds();
      var holes = n.rows.filter(function (r) { return r.need > 0; }).sort(function (a, b) { return b.need - a.need; });
      var board = state.recruits.filter(function (r) { return (r.type || 'hs') === 'hs' && r.status === 'board' && r.name; }).sort(byStars);
      var committed = state.recruits.filter(isIncoming).length;
      var out = state.players.filter(function (p) { return p.exit === 'portal'; });
      var risk = state.players.filter(function (p) { return p.risk && !isLeaving(p); });

      head('THE INSIDER');
      say(HOST, beat('ins-open', [
        cast.insider + ' is with us. What are you hearing out of ' + US + '?',
        'Let’s step away from Saturday for a second. ' + insiderF + ', what are you hearing?',
        insiderF + ' is on the line. What’s the word around that program?',
        'Recruiting. ' + insiderF + ', what do you know that we don’t?'
      ]));
      if (holes.length) {
        var hs = holes.slice(0, 3).map(function (r) { return r.need + ' at ' + r.group.name.toLowerCase(); });
        say(INSIDER, 'The number everybody inside that building knows is ' + n.totals.open + '. That’s how many scholarships are open, and honestly the shape of it matters more than the total. They need ' +
          hs.join(', ') + '. You don’t fix that in January.');
      } else {
        say(INSIDER, 'They’re in a rare spot, they don’t need much. ' + n.totals.open + ' open, and no hole I’d call urgent. That changes how they recruit. They get to be picky.');
      }
      if (board.length) {
        var b = board[0];
        var from = b.state ? ' out of ' + (STATE_NAMES[b.state] || b.state) : '';
        var stand = b.standing ? ' I’m told ' + US + ' is number ' + b.standing + ' on his list, and they know it.' : '';
        say(INSIDER, 'The name to watch is the ' + (b.stars || 3) + '-star ' + sayPos(b.pos) + from + '.' + stand +
          (b.dealbreaker ? ' With him, everything comes back to ' + b.dealbreaker + '.' : ''));

        if (board.length > 1) {
          say(INSIDER, 'Behind him there ' + (board.length - 1 === 1 ? 'is one more name' : 'are ' + (board.length - 1) + ' more names') + ' still live on that board, and ' + (committed === 1 ? 'one commitment' : committed + ' commitments') + ' already in the bag.');
        }
      } else if (committed) {
        say(INSIDER, committed + ' committed and nothing else live on the board right now, which is quiet for this time of year.');
      }
      if (up && board.length) say(INSIDER, up.kind === 'win'
        ? 'And don’t think that doesn’t travel. A win over ' + THEM_R + ' is on every recruit’s phone by Sunday morning.'
        : 'And other staffs will bring this one up in living rooms. Count on it.');
      if (out.length || risk.length) {
        say(INSIDER, 'And the part nobody enjoys. ' +
          (out.length ? (out.length === 1 ? 'One guy is already in the portal' : out.length + ' are already in the portal') + (out.length <= 3 ? ', ' + out.map(function (p) { return p.name; }).join(' and ') : '') : 'Nobody’s in the portal yet') +
          (risk.length ? ', and I’m told ' + (risk.length === 1 ? 'another one is thinking about it' : risk.length + ' more are thinking about it') + '. If they all go, that ' + n.totals.open + ' becomes ' + n.totals.openIfRisk + '.' : '.'));
      }
      w('');
    }

    /* ---- final take ---- */
    var gp = ctx.prior.length + 1;
    head('FINAL TAKE');
    /* The coda to the board, moved to where the two of them are already in
       the room together. */
    if (cast.useInsider && !quick) {
      say(PLAYER, 'Before we go. That recruiting stuff is the part people miss. You’re not building a roster, you’re plugging a hole while somebody drills a new one.');
      say(ANALYST, 'That’s the most reasonable thing you’ve said all morning.');
      say(PLAYER, 'I’m full of reasonable things.');
    }
    say(ANALYST, 'Ten seconds each, then. ' + (rU || rT ? 'Where does ' + US + ' land in the poll?' : 'Where does ' + US + ' finish?'));
    say(PLAYER, up && up.kind === 'win'
      ? 'They’re moving up. How far is up to the voters, but after beating ' + THEM_R + ', they’re moving.'
      : up
        ? 'They’re falling, and they earned the fall. ' + rec + ' is ' + rec + '.'
        : won
      ? 'They’re ' + rec + ' and they’re playing angry. I’m not apologizing for enjoying it. Write it down' + (streakAfter && streakAfter.n >= 3 ? ', and this time use a pen.' : '.')
      : 'Until I see somebody get physical in the fourth quarter, I’m out. ' + rec + ' is ' + rec + '.');
    say(ANALYST, gp >= 4
      ? rec + ' after ' + gp + ' games. That’s not a sample anymore, that’s a résumé. ' + (won ? 'And the résumé is starting to hold up.' : 'And the résumé has some holes in it.')
      : (won ? 'Good process, good result. Next week tells us which one it was.' : 'One data point. Ask me after the next two and I’ll give you a real answer.'));
    if (full) {
      say(PLAYER, beat('full-final-p', [
        'And one more thing, because we have the time. ' + (won ? 'This team is closer than the people shouting at them think.' : 'This team is not as far away as the people shouting at them think.') + ' ' + rec + ' with what they have had to put on the field.',
        'Since we have got the time: ' + rec + '. Judge them on that at the end, not on a Monday.',
        'Give me ten more seconds. ' + rec + ', and the season is not written yet. Neither is he.'
      ]));
      say(ANALYST, beat('full-final-a', [
        'Nobody is writing it yet. I am just reading what is on it so far.',
        'The season decides that, not us. I would only say the margin for error got smaller.',
        'Agreed, with one note: they are running out of weeks to be close.'
      ]));
    }
    if (g.notes) say(ANALYST, 'One more thing before we go. ' + sentence(spoken(g.notes)));

    /* ---- the clip ----
       Rolling tape on the coach and then arguing with it is most of what
       these shows do, and it was the one thing the panel could not react to
       because nobody had told it what he said. The quote is read in his own
       voice, the analyst translates it, the ex-player answers from inside a
       locker room, and then it gets held against the game itself. */
    if (coachSaid) {
      head('THE CLIP');
      say(HOST, beat('clip-in', [
        'Here’s what the head coach had to say about it afterwards.',
        'This is ' + US + '’s head coach, after the game.',
        'Let’s hear from the head coach.',
        'Here he is at the podium afterwards.',
        'The head coach, a few minutes after the final whistle.',
        'Listen to the coach here.'
      ]));
      L.push('COACH: ' + coachSaid.quote);
      L.push('');
      head('WHAT THE COACH SAID');
      say(ANALYST, beat('clip-ask', [
        'So. What he is telling us there.',
        'Right. What do we make of that.',
        'Here is my read on it.',
        'Thoughts, then.',
        'What he is actually telling us there is this.',
        'So what is that.'
      ]));
      if (coachSaid.hits.length) {
        say(ANALYST, coachSaid.hits.slice(0, 2).map(function (x) { return x.means; }).join(' '));
        say(PLAYER, beat('clip-react', [coachSaid.hits[0].react, coachSaid.hits[coachSaid.hits.length - 1].react]));
      } else if (coachSaid.facts.length) {
        /* no tone to read, but he still handed over something real */
        say(ANALYST, beat('clip-plain', [
          'Tonally? Nothing. He is not making a point, he is describing the afternoon.',
          'That is not coach-speak, that is just a man telling you what happened. Which is rarer than you would think.',
          'No angle in that at all. He is giving you facts and letting you do the rest.'
        ]));
        say(PLAYER, beat('clip-plain-p', [
          'And I’ll take that over a man dodging for ten minutes.',
          'Straight answer. Good. Now let’s go and look at what he gave us.',
          'That’s a coach who knows exactly what happened to his football team.'
        ]));
      } else {
        say(ANALYST, 'Not a great deal. That is a man saying true things in an order that commits him to nothing.');
        say(PLAYER, 'That’s the job. You’ve got twelve minutes to say nothing and get to the bus.');
      }
      if (coachSaid.facts.length) {
        say(PLAYER, beat('clip-learn', [
          'He gave us a bit there, didn’t he.',
          'There’s something in that.',
          'And he told us a couple of things.',
          'Hang on, go back to what he said about it.'
        ]));
        say(ANALYST, coachSaid.facts.slice(0, quick ? 1 : full ? 6 : 3).map(function (x) { return x.lead + '. ' + x.says; }).join(' '));
        say(PLAYER, beat('clip-learn-p', [
          'And that changes the whole thing. You don’t see any of that in a box score.',
          'See, that’s the part people miss when they’re looking at a stat line on their phone.',
          'Thank you. Now go back and watch it again knowing that.',
          'That’s why you listen to these things instead of reading the numbers and shouting.'
        ]));
      }
      if (coachSaid.named.length) {
        say(PLAYER, beat('clip-name-h', [
          'He mentioned ' + list2(coachSaid.named.slice(0, 2).map(function (p) { return p.name; })) + ' by name there.',
          'And he brought up ' + list2(coachSaid.named.slice(0, 2).map(function (p) { return p.name; })) + '.',
          'He said ' + list2(coachSaid.named.slice(0, 2).map(function (p) { return p.name; })) + ' out loud, which you noticed too.'
        ]));
        say(ANALYST, beat('clip-named', [
          'Coaches pick those names on purpose. Nobody gets mentioned at a podium by accident.',
          'That name was chosen before he walked out there. They always are.',
          'When a coach says a name out loud, somebody in that building asked him to.'
        ]));
      }
      if (full) {
        say(PLAYER, beat('full-clip-p', [
          'Play it again in your head. Did he actually commit to anything in there?',
          'What has he promised anybody there? Genuinely.',
          'Strip the politeness out of it. What did he say he is going to do?'
        ]));
        say(ANALYST, beat('full-clip-a', [
          (coachSaid.facts.length ? cap1(coachSaid.facts[0].says) + ' ' : '') + 'The rest of it is a man keeping his options open, which is his job on a Saturday night.',
          (coachSaid.facts.length ? cap1(coachSaid.facts[0].says) + ' ' : '') + 'Everything else in there he can walk back on Tuesday without anybody noticing.',
          (coachSaid.named.length ? 'He named ' + coachSaid.named[0].name + ', and that is the commitment. ' : '') + 'The rest is a podium answer.'
        ]));
      }
      if (coachSaid.checks.length) {
        say(PLAYER, beat('clip-check', ['Do you buy it?', 'Do we buy that?', 'Is he right, though?', 'And does that hold up?', 'Fair?']));
        say(ANALYST, coachSaid.checks.slice(0, quick ? 1 : full ? 4 : 2).join(' '));
        say(PLAYER, beat('clip-last', [
          'I’ll say this for him: he stood there and answered. Plenty don’t.',
          'He knows exactly what the problem is. He’s just not going to say it into a microphone.',
          'Whatever he said out there, the version in the team meeting tomorrow is a lot shorter.'
        ]));
      }
      w('');
    }

    /* ---- the staff ----
       The segment the show was missing. It only runs when the numbers
       actually support a charge, it argues both ways, and it ends with what
       to do rather than who to sack. */
    if (cCase.length && (!quick || cCase[0].weight >= 9)) {
      var charges = cCase.slice(0, quick ? 2 : full ? 10 : 4);
      head('THE STAFF');
      say(ANALYST, beat('staff-open', [
        'Right. The sideline, because not all of this is on nineteen-year-olds.',
        'Now the part nobody in that building wants to hear. Coaching.',
        'Somebody has to say it, so it may as well be this segment. The staff.',
        'Players play, coaches decide. Let’s do the deciding.'
      ]));
      charges.forEach(function (c, i) {
        if (i) say(PLAYER, beat('staff-next' + i, ['What else?', 'Keep going.', 'And the next one?', 'There’s more, isn’t there?']));
        say(ANALYST, c.charge);
        say(PLAYER, c.defence);
      });
      /* the way forward: the same evidence, pointed at next week */
      say(PLAYER, beat('staff-fix', [
        'Alright. One thing each, then. What does this staff actually do about it?',
        'So what’s the fix? Not the complaint. The fix.',
        'Give me the plan. If you’re in that meeting tomorrow morning, what do you say?'
      ]));
      var lower1 = function (x) { return x.charAt(0).toLowerCase() + x.slice(1); };
      say(ANALYST, 'Top of the list: ' + lower1(charges[0].fix) + (charges[1] ? ' After that, ' + lower1(charges[1].fix) : ''));
      say(PLAYER, beat('staff-fix-p', [
        'And it starts in the meeting room, not on the field. Tell them the truth, tell them the plan, and go to work.',
        'Simplify it. Fewer calls, called faster, so those kids can play instead of think.',
        'Own it in front of the team first. They respect that more than anything you put on a whiteboard.'
      ]) + (charges[0].key === 'qb' ? ' And name the quarterback. Today.' : ''));
      if (!quick) say(ANALYST, beat('staff-close', [
        'None of it is dramatic. It is just work, and they have got a week.',
        'That’s a week of work. Nobody needs to panic.',
        'Do those two things and this looks very different in a fortnight.'
      ]));
      w('');
    }

    /* ---- what is coming ----
       A recap that stops at Saturday is a box score read aloud. The schedule
       is what lets them point forward and at the thing that just went wrong
       at the same time. */
    if (sch.next || sch.bye) {
      var worst = readBox(bx0, g, pick, { us: US, them: them, P: P, ctx: ctx })
        .filter(function (p) { return p.weight >= 3; })[0];
      var sore = bx0.rushFor !== '' && bx0.rushFor < 90 * S ? 'the run game'
        : bx0.rushAgainst !== '' && bx0.rushAgainst >= 200 * S ? 'a defense that just got run on'
        : bx0.thirdForAtt > 0 && int(bx0.thirdFor, 0, 99) / bx0.thirdForAtt < 0.34 ? 'third down'
        : int(bx0.toFor, 0, 99) > 1 ? 'a team that keeps giving the ball away'
        : rough.length ? rough[0].name + ' still searching for it'
        : '';
      head('WHAT’S COMING');
      if (sch.bye && !sch.next) {
        say(PLAYER, 'And that’s the regular season. Nothing left on the schedule.');
        say(ANALYST, 'Then the only thing left to argue about is what it added up to.');
      } else if (sch.bye) {
        say(ANALYST, 'They’ve got a bye, and then ' + nextUp + '. Two weeks to fix things, ' + playerF + '.');
        say(PLAYER, 'Two weeks is a gift. ' + (sore ? 'If they come out of an open week and ' + sore + ' still looks like that, that’s on the staff.' : 'No excuses after an open week.'));
        say(ANALYST, 'Open weeks help the team that knows what its problem is. ' + (sore ? 'Theirs is ' + sore + ', and everybody in that building knows it.' : 'This staff seems to.'));
      } else {
        say(ANALYST, 'Next week: ' + nextUp + '.' +
          (sch.rivalryNext ? ' And that one’s a rivalry' + (nextSer && nextSer.games ? ', ' + nextSer.record + ' in the series' : '') + '.' : '') +
          ' So what has to change by Saturday?');
        say(PLAYER, (sore ? cap1(sore) + '. You can’t take that into ' + nextName + ' and expect a different ending. ' : 'Honestly? Nothing structural. ') +
          (sch.rivalryNext
            ? 'And in a rivalry game none of the records matter anyway. Throw them out.' + (nextSer && nextSer.run > 1 && nextSer.runBy === 'L' ? ' Especially when you’ve lost ' + nextSer.run + ' in a row in it.' : '')
            : 'Clean it up in practice and go win a football game.'));
        say(ANALYST, (sch.nextRanked
            ? nextName + ' is ranked, so ' + (sore ? sore + ' is about to get examined properly.' : 'this is the week we find out what this team is.')
            : sore ? 'The gap between ' + sore + ' and what ' + nextName + ' does well is the whole game next week.'
              : nextName + ' is the next test, and on this evidence they should be favoured.') +
          (sch.left ? ' ' + sch.left + ' left on the schedule' + (sch.rankedLeft ? ', ' + sch.rankedLeft + ' of them ranked.' : '.') : ''));
        if (sch.roadRun >= 2 && sch.next && !sch.next.home) say(PLAYER, 'And they’re on the road AGAIN. At some point that schedule becomes an excuse nobody wants to use.');
      }
      w('');
    }

    /* the calls that next week's show will grade */
    var calls = callsFor(g, US, nextName);
    var recNow = callRecord(g);
    /* Nobody has to read these back to them: they are the two who have to
       live with being wrong, and it keeps the segment to two voices. */
    say(ANALYST, 'Call for next week, on the record. ' + calls.analyst.text);
    say(PLAYER, 'Mine: ' + calls.player.text.charAt(0).toLowerCase() + calls.player.text.slice(1));
    if (recNow.analyst.w + recNow.analyst.l + recNow.player.w + recNow.player.l > 0) {
      say(ANALYST, 'Logged. That’s me ' + recNow.analyst.w + ' and ' + recNow.analyst.l + ' this season, you ' + recNow.player.w + ' and ' + recNow.player.l + '.');
    } else {
      say(ANALYST, 'Logged. We’ll find out next week.');
    }
    w('');

    /* ---- the big finish ----
       PTI's last thirty seconds: five to seven questions, answers of a few
       words. Every one of them comes from this game. */
    var bf = [];
    var starName = stars.length ? stars[0].name : (voiced[0] ? voiced[0].name : '');
    /* only ask about last week when there was one */
    bf.push(ctx.prior.length
      ? ['Better team than they were last week?', won ? (blowout ? 'Looks like it.' : 'A little.') : 'No. Same team, worse day.']
      : ['Real, or did we just learn nothing?', won ? (blowout ? 'That was real.' : 'Ask me next week.') : 'We learned something. Not what they wanted.']);
    if (starName) {
      var starRec = sp.byKey[(stars[0] || voiced[0]).key];
      bf.push([starName + ', star or hot streak?', starRec && starRec.standouts >= 3 ? 'Star. Stop asking.' : starRec && starRec.games >= 2 ? 'Ask me in two weeks.' : 'One good day.']);
    }
    if (bx0.rushFor !== '') bf.push(['Run game: fixed or broken?', bx0.rushFor >= 150 * S ? 'Fixed.' : bx0.rushFor < 90 * S ? 'Broken.' : 'Somewhere in between.']);
    if (bx0.thirdForAtt > 0) bf.push(['Third down: good enough?', int(bx0.thirdFor, 0, 99) / bx0.thirdForAtt >= 0.4 ? 'Good enough.' : 'Not close.']);
    bf.push([them + ' better than we thought?', up && up.kind === 'win' ? 'Not today they weren’t.' : won ? 'About what we thought.' : 'Yes. Give them credit.']);
    if (rough.length) {
      var hotG = gradeLine(rough[0].raw, S);
      var carousel = cCase.some(function (c) { return c.key === 'qb'; });
      bf.push(['Does ' + rough[0].name + ' start next week?',
        carousel ? 'Somebody has to. That’s the problem.'
          : hotG && hotG.overall === 0 && !won ? 'If there’s a better option, no.'
          : 'Yes, and he should.']);
    }
    bf.push(['Bowl team?', ctx.prior.length >= 3 ? (won ? 'On this pace, yes.' : 'Getting harder.') : 'Too early. Ask me at the bye.']);
    bf.push(['One thing to fix by Saturday?', bx0.rushFor !== '' && bx0.rushFor < 90 * S ? 'The run game.' : bx0.toFor !== '' && int(bx0.toFor, 0, 99) > 1 ? 'Ball security.' : bx0.thirdForAtt > 0 && int(bx0.thirdFor, 0, 99) / bx0.thirdForAtt < 0.34 ? 'Third down.' : 'Finishing drives.']);
    var bfCount = quick ? 2 : full ? 12 : 5;
    w('--- THE BIG FINISH --------------------------------------');
    w('');
    say(HOST, 'Big finish. Quick answers, nobody gets a sentence.');
    bf.slice(0, bfCount).forEach(function (x) {
      say(HOST, x[0]);
      say(PLAYER, x[1]);
    });
    say(HOST, 'That’s ' + cast.title + '. Same time next week.');
    w('');

    /* ---- facts ---- */
    rule();
    w('  PRODUCER NOTES — raw facts, not to be read aloud');
    rule();
    w('Show:        ' + cast.title);
    w('Team:        ' + (school + (mascot ? ' ' + mascot : '')));
    w('Opponent:    ' + them + (g.home ? ' (home)' : ' (away)'));
    w('Season/Week: ' + g.season + ' / ' + (g.week || 1));
    w('Result:      ' + (won ? 'WIN' : tied ? 'TIE' : 'LOSS') + ' ' + score + '  (margin ' + m + ')');
    w('Record:      ' + rec);
    if (rU || rT) w('Rankings:    ' + (rU ? 'No. ' + rU : 'unranked') + ' vs ' + (rT ? 'No. ' + rT : 'unranked') + (up ? '  (UPSET ' + (up.kind === 'win' ? 'WIN' : 'LOSS') + ')' : ''));
    w('Rundown:     ' + topics.join(' · '));
    w('Calls:       ' + analystF + ': ' + calls.analyst.text + '  |  ' + playerF + ': ' + calls.player.text);
    w('Call record: ' + analystF + ' ' + recNow.analyst.w + '-' + recNow.analyst.l + ', ' + playerF + ' ' + recNow.player.w + '-' + recNow.player.l);
    if (g.bigPlay) w('Swing play:  ' + g.bigPlay);
    if (g.injury) w('Injury:      ' + g.injury);
    if (g.coachQuote) w('Coach said:  ' + g.coachQuote);
    if (cCase.length) w('Staff case:  ' + cCase.slice(0, 4).map(function (c) { return c.key; }).join(', '));
    if (ser.games >= 2) w('Series:      ' + ser.record + ' vs ' + them + (ser.isRivalry ? ' (rivalry)' : ''));
    if (sch.next) w('Next up:     Wk ' + int(sch.next.week, 0, 99) + ' ' + (sch.next.home ? 'vs ' : 'at ') + (sch.next.opponent || '?') + (rankOf(sch.next.rank) ? ' (No. ' + rankOf(sch.next.rank) + ')' : '') + (sch.next.rivalry ? ' — rivalry' : ''));
    if (ctx.prior.length) w('Earlier:     ' + ctx.prior.map(function (x) { return 'Wk ' + (x.week || '?') + ' ' + x.result + ' ' + int(x.scoreFor, 0, 999) + '-' + int(x.scoreAgainst, 0, 999) + ' ' + (x.home ? 'vs ' : 'at ') + (x.opponent || '?'); }).join('; '));
    nums.forEach(function (n2) { w(n2); });
    if (perf.length) {
      w('');
      w('Players:');
      perf.forEach(function (p) {
        var v = VERDICTS.filter(function (x) { return x.id === p.verdict; })[0];
        w('  ' + p.name + (p.pos ? ' (' + p.pos + ')' : '') + ' — ' + (v ? v.label : '') + (p.line ? ' — ' + p.line : ''));
      });
    }
    if (g.notes) { w(''); w('Notes: ' + g.notes); }
    w('');
    return L.join('\n');
  }

  /* ---------- storylines ----------
     A dynasty is not a spreadsheet. Two or three recruits a season get a
     story attached, and every one of them is generated from the board you
     already have — the spot you are three short at, the kid who is third on
     his own list, the room that is already full.

     The rule this is built to: no new bookkeeping. You never open, update or
     close a storyline. Commit the player or lose him and it closes itself.
     High-school recruits only; the portal moves too fast to have a plot. */

  function firstName(n) { return String(n || '').trim().split(' ')[0] || 'He'; }
  function lastName(n) {
    var p = String(n || '').trim().split(' ');
    return p.length > 1 ? p[p.length - 1] : (p[0] || '');
  }
  function hashStr(s) {
    var h = 2166136261, i;
    for (i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = (h * 16777619) >>> 0; }
    return h >>> 0;
  }
  function seededRnd(seed) {
    var s = (seed >>> 0) || 1;
    return function () { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
  }
  /* Three kinds, and the mix per season is deliberate:

       situation — read off your own board (you are 3 short here, he has you
                   third on his list). Always one if anything fits.
       back      — who this kid actually is. The staple.
       drama     — something has gone wrong. Rationed, because a program where
                   somebody is arrested every single season is a comedy.

     fit() returns 0 for "does not apply" or a weight. phase limits a template
     to before or after he commits; most backstory works either way. */
  var STORY_TEMPLATES = [

    /* ---------- situation: straight off the board ---------- */
    {
      id: 'hometown', kind: 'situation', phase: 'chase',
      fit: function (c) { return c.school.state && c.r.state && c.r.state === c.school.state ? 9 : 0; },
      make: function (c) {
        return {
          title: 'The hometown kid',
          hook: c.first + ' grew up in ' + c.r.state + ' and has been coming to your games since he was small. His high school coach rings your staff without being asked. Everyone here assumes he signs.'
        };
      },
      won: function () { return 'He stayed home. The local paper put it on the front of the sports section.'; },
      lost: function () { return 'He left the state. This is the one people bring up years from now.'; }
    },
    {
      id: 'crowded', kind: 'situation', phase: 'chase',
      fit: function (c) { return c.row && c.row.need <= 0 ? 8 : 0; },
      make: function (c) {
        return {
          title: 'A crowded room',
          hook: 'You already project ' + c.row.projected + ' at ' + c.group.name.toLowerCase() + ' next season, which is ' + (c.row.need === 0 ? 'exactly your target' : Math.abs(c.row.need) + ' over it') + '. ' + c.first + ' knows it. His people have asked twice who is ahead of him.',
          choice: {
            question: 'What do you tell him?',
            options: [
              { id: 'promise', label: 'Promise him the job' },
              { id: 'compete', label: 'Tell him he has to earn it' }
            ]
          }
        };
      },
      won: function (c) {
        return c.chosen === 'promise'
          ? 'He signed on the promise. Somebody already on your roster is going to find out about it.'
          : 'He signed anyway, knowing he has to beat somebody out. That is the kind you want.';
      },
      lost: function (c) {
        return c.chosen === 'promise'
          ? 'He took a promise from someone else instead. They got there first.'
          : 'He went where the depth chart was thinner. Hard to blame him.';
      }
    },
    {
      id: 'needy', kind: 'situation', phase: 'chase',
      fit: function (c) { return c.row && c.row.need >= 3 ? 8 : 0; },
      make: function (c) {
        return {
          title: 'The one you cannot miss',
          hook: 'You are ' + c.row.need + ' short at ' + c.group.name.toLowerCase() + ' and ' + c.first + ' is the best one left on your board. Miss here and you are signing whoever is still available in February.'
        };
      },
      won: function (c) { return 'He is in. That is the hole at ' + c.group.id + ' closed, or most of it.'; },
      lost: function (c) { return 'Gone, and you are still ' + c.row.need + ' short at ' + c.group.id + '. Start calling.'; }
    },
    {
      id: 'longshot', kind: 'situation', phase: 'chase',
      fit: function (c) { return c.r.standing >= 3 ? 7 : 0; },
      make: function (c) {
        return {
          title: 'Third on the list',
          hook: 'You are number ' + c.r.standing + ' on his list and everybody involved knows it. Your staff think the visit is the whole shot. ' + c.first + ' has not returned a call in two weeks.'
        };
      },
      won: function () { return 'He picked you from the back of his own list. Somebody on your staff earned that one.'; },
      lost: function () { return 'He went where he was always going. Everybody on that staff knew it but you.'; }
    },
    {
      id: 'gem', kind: 'situation', phase: 'chase',
      fit: function (c) { return c.r.gem ? 7 : 0; },
      make: function (c) {
        return {
          title: 'Nobody else sees it',
          hook: (c.r.stars || 3) + ' stars' + (c.r.rank ? ', ranked ' + c.r.rank + ' nationally' : '') + ', and your area scout will not stop talking about him. He is certain ' + c.first + ' is the best ' + c.group.name.toLowerCase() + ' in the class and that everyone else is watching the wrong tape.'
        };
      },
      won: function () { return 'You got him cheap. Ask again in three years whether the scout was right.'; },
      lost: function () { return 'Somebody else took the flyer. Your scout has not said a word since.'; }
    },
    {
      id: 'dealbreaker', kind: 'situation', phase: 'chase',
      fit: function (c) { return c.r.dealbreaker ? 6 : 0; },
      make: function (c) {
        return {
          title: 'What he actually wants',
          hook: 'Every conversation comes back to the same thing: ' + c.r.dealbreaker + '. He is not being awkward about it. It is simply the only question he ever asks.'
        };
      },
      won: function (c) { return 'You gave him an answer he believed about ' + c.r.dealbreaker + '. Now you have to mean it.'; },
      lost: function (c) { return 'Somebody answered the ' + c.r.dealbreaker + ' question better than you did.'; }
    },
    {
      id: 'silent', kind: 'situation', phase: 'committed',
      fit: function (c) { return (c.r.stars || 0) >= 4 ? 7 : 4; },
      make: function (c) {
        return {
          title: 'Quiet for now',
          hook: c.first + ' is committed and will not say so in public. He wants a hat on a table on signing day. Until then every program in the country still believes he is available, and they are all still calling.'
        };
      },
      won: function () { return 'He kept it quiet and signed. Nobody got near him.'; },
      lost: function () { return 'Somebody got in the ear of a kid nobody knew was taken. Flipped.'; }
    },

    /* ---------- back: who he actually is ---------- */
    {
      id: 'smallschool', kind: 'back',
      fit: function (c) { return c.r.rank && c.r.rank > 250 ? 6 : 4; },
      make: function (c) {
        return {
          title: 'Four hundred kids in the school',
          hook: c.first + ' plays both ways and returns kicks because there is nobody else. Nobody on his tape is within a foot of him, which is the problem — your staff cannot tell from it how good he actually is.'
        };
      },
      won: function () { return 'He is on campus. First time in his life he has lifted next to people his own size.'; },
      lost: function () { return 'He stayed at the level he knew, close to home.'; }
    },
    {
      id: 'secondsport', kind: 'back',
      fit: function () { return 4; },
      make: function (c) {
        return {
          title: 'The other sport',
          hook: 'He is the best basketball player in his school and two programs want him for that instead. Nobody has been able to get him to say which one he actually loves.'
        };
      },
      won: function (c) { return 'He picked football. ' + c.first + ' still has not said why.'; },
      lost: function () { return 'He took the other offer. You will see him on a different channel in March.'; }
    },
    {
      id: 'latebloomer', kind: 'back',
      fit: function () { return 4; },
      make: function (c) {
        return {
          title: 'He grew five inches',
          hook: c.first + ' did not start a game until his junior year. He grew five inches between seasons and the recruiting services never caught up. Your staff think there are two more years of that coming.'
        };
      },
      won: function () { return 'You got him before the growth showed up in the rankings.'; },
      lost: function () { return 'By the end everybody had noticed. He was never really yours.'; }
    },
    {
      id: 'filmroom', kind: 'back',
      fit: function () { return 4; },
      make: function (c) {
        return {
          title: 'He sends his own tape back',
          hook: 'Unasked, ' + c.first + ' sends your position coach breakdowns of his own film with his mistakes circled. Your coach has started looking forward to them, which he will not admit out loud.'
        };
      },
      won: function () { return 'He turned up already knowing the install. Your coach is insufferable about it.'; },
      lost: function () { return 'Somebody else gets the emails now.'; }
    },
    {
      id: 'family', kind: 'back',
      fit: function () { return 4; },
      make: function (c) {
        return {
          title: 'Ninety minutes each way',
          hook: 'His grandfather drives him to every seven-on-seven, ninety minutes each way, and has not missed one in three years. When you visit the house it is the grandfather who asks the real questions.'
        };
      },
      won: function () { return 'The grandfather cried at the signing. So, reportedly, did your area recruiter.'; },
      lost: function () { return 'They chose closer to home. Ninety minutes is a long way at that age.'; }
    },
    {
      id: 'camp', kind: 'back',
      fit: function (c) { return (c.r.stars || 0) <= 3 ? 6 : 3; },
      make: function (c) {
        return {
          title: 'You saw him first',
          hook: 'You offered in June, off one camp, before anyone else had. Your staff still have the video of that morning and they still show it to each other. Everybody else showed up eight months late.'
        };
      },
      won: function () { return 'You were first and you stayed first. That is how this is supposed to work.'; },
      lost: function () { return 'You found him and somebody with a bigger stadium took him. It happens; it still stings.'; }
    },
    {
      id: 'quiet', kind: 'back',
      fit: function () { return 3; },
      make: function (c) {
        return {
          title: 'Forty words in a year',
          hook: c.first + ' has said maybe forty words to your staff in twelve months. Every coach who meets him reports the same thing: he is not shy, he is just finished talking about it.'
        };
      },
      won: function () { return 'He signed without a ceremony and went to training. Nobody found out for a day.'; },
      lost: function () { return 'He never said no either. You found out with everybody else.'; }
    },
    {
      id: 'legacy', kind: 'back',
      fit: function (c) { return lastName(c.r.name) ? 4 : 0; },
      make: function (c) {
        return {
          title: 'His father’s jersey',
          hook: 'A ' + lastName(c.r.name) + ' played here a long time ago, and the photograph is still in the hallway outside the team room. ' + c.first + ' has walked past it on every visit since he was small. Nobody in the family will say out loud that it matters.'
        };
      },
      won: function (c) { return 'Two ' + lastName(c.r.name) + 's in the same hallway now.'; },
      lost: function () { return 'He wanted to be his own thing somewhere else. You cannot argue with it.'; }
    },

    /* ---------- drama: rationed on purpose ---------- */
    {
      id: 'injury', kind: 'drama', phase: 'chase',
      fit: function () { return 6; },
      make: function (c) {
        return {
          title: 'The knee',
          hook: c.first + ' went down in the playoffs and the MRI came back the way everyone feared. He will not play a snap next season, and it is the second time on that side.',
          choice: {
            question: 'The offer is still on the table. Is it staying there?',
            options: [
              { id: 'keep', label: 'Keep the offer' },
              { id: 'pull', label: 'Pull it', status: 'lost', confirm: 'Pull the offer from ' }
            ]
          }
        };
      },
      won: function () { return 'You kept it. He will remember that a great deal longer than he remembers the injury.'; },
      lost: function (c) {
        return c.chosen === 'pull'
          ? 'You pulled it. He signed elsewhere and he has your name written down somewhere.'
          : 'You stayed in and he still went elsewhere. The knee frightened everybody.';
      }
    },
    {
      id: 'badnight', kind: 'drama', phase: 'chase',
      fit: function () { return 5; },
      make: function (c) {
        return {
          title: 'A bad night',
          hook: 'There was an incident at a party' + (c.r.state ? ' in ' + c.r.state : '') + '. No charges were filed, but there is a report with his name on it and your compliance office has now read it twice.',
          choice: {
            question: 'Two coaches want him off the board.',
            options: [
              { id: 'stand', label: 'Stand by him' },
              { id: 'drop', label: 'Take him off the board', status: 'lost', confirm: 'Drop ' }
            ]
          }
        };
      },
      won: function () { return 'You stood by him. If it happens again on your campus, that is now your problem too.'; },
      lost: function (c) {
        return c.chosen === 'drop'
          ? 'Off the board. Somebody else took him and nothing ever came of it.'
          : 'He went somewhere that never asked about the report.';
      }
    },
    {
      id: 'money', kind: 'drama', phase: 'chase',
      fit: function (c) { return (c.r.stars || 0) >= 4 ? 6 : 3; },
      make: function (c) {
        return {
          title: 'Somebody with a number',
          hook: 'There is a man around him with a figure in mind. Not a collective, a person, and nobody on your staff can work out who is actually paying. ' + c.first + ' has stopped answering questions about his timeline.'
        };
      },
      won: function () { return 'He came anyway. Whoever that was is still out there.'; },
      lost: function () { return 'The number won. You are not going to find out what it was.'; }
    },
    {
      id: 'flip', kind: 'drama', phase: 'committed',
      fit: function () { return 6; },
      make: function (c) {
        return {
          title: 'They have been in the living room',
          hook: 'A rival has been in his house twice in three weeks. ' + c.first + ' is still committed to you on paper. Everybody in your building knows how soft that is.'
        };
      },
      won: function () { return 'He held. Somebody wasted two trips and a lot of petrol.'; },
      lost: function () { return 'Flipped, nine days out. You saw it coming and could not stop it.'; }
    },
    {
      id: 'father', kind: 'drama', phase: 'chase',
      fit: function () { return 4; },
      make: function (c) {
        return {
          title: 'Who is actually running this',
          hook: 'His father is running the recruitment and he has a list of things he wants said out loud. Your compliance office has quietly ruled out about half of them.'
        };
      },
      won: function () { return 'Signed. You will be hearing from the father about playing time in roughly nine months.'; },
      lost: function () { return 'The list got longer. Somebody agreed to more of it than you would.'; }
    },
    {
      id: 'blowup', kind: 'drama', phase: 'chase',
      fit: function () { return 4; },
      make: function (c) {
        return {
          title: 'Week seven',
          hook: c.first + ' walked off his high school team in week seven and was back the following Friday. Nobody involved will say what it was about, including him, and his coach changes the subject.'
        };
      },
      won: function () { return 'He signed. Your staff have quietly agreed on who handles him when it goes wrong.'; },
      lost: function () { return 'You passed in the end, and so did most people. Somebody will get a bargain.'; }
    },
    {
      id: 'bust', kind: 'drama', phase: 'chase',
      fit: function (c) { return c.r.bust ? 8 : 0; },
      make: function (c) {
        return {
          title: 'The room is split',
          hook: 'Two of your coaches think he is the best player on the board. One thinks the tape is all bad competition and that ' + c.first + ' will never see the field here. The argument has stopped being polite.'
        };
      },
      won: function () { return 'He is yours. One of your coaches has gone very quiet about it.'; },
      lost: function () { return 'You let him go. Somebody in that room feels vindicated and somebody feels sick.'; }
    },
    {
      id: 'grades', kind: 'drama',
      fit: function () { return 4; },
      make: function (c) {
        return {
          title: 'The qualifying question',
          hook: 'The tape was never the problem. Compliance flagged ' + c.first + '’s transcript and he needs one clean semester to qualify. Your academic people say it is close, and they mean close.'
        };
      },
      won: function () { return 'He qualified. It went to the final week and it was never once comfortable.'; },
      lost: function () { return 'It did not come together. Somebody will take him out of junior college in two years.'; }
    }
  ];

  function templateById(id) {
    for (var i = 0; i < STORY_TEMPLATES.length; i++) if (STORY_TEMPLATES[i].id === id) return STORY_TEMPLATES[i];
    return null;
  }
  function storyContext(r, chosen) {
    var gid = groupOf(r.pos);
    var row = null;
    computeNeeds().rows.forEach(function (x) { if (x.group.id === gid) row = x; });
    return {
      r: r, row: row, group: groupInfo(gid), school: state.school,
      first: firstName(r.name), last: lastName(r.name), chosen: chosen || ''
    };
  }
  function storyRecruit(s) {
    for (var i = 0; i < state.recruits.length; i++) if (state.recruits[i].id === s.recruitId) return state.recruits[i];
    return null;
  }
  function currentStories() {
    return state.storylines.filter(function (s) {
      return s.season === state.season && storyRecruit(s);
    });
  }

  /* Generates at most three, one per recruit, best-fitting template first and
     never the same template twice in a season. Seeded on the season and the
     board so it does not reshuffle itself on every render. */
  function rollStorylines(nonce) {
    var pool = state.recruits.filter(function (r) {
      /* a signed recruit has nothing left to happen: any story on him would
         close the moment it opened */
      return (r.type || 'hs') === 'hs' && r.status !== 'lost' && r.status !== 'signed' && r.name;
    });
    /* Checked before clearing. A refused "New set" used to wipe the season's
       stories anyway, settled ones included, and nothing replaced them. */
    if (pool.length < 2) return 0;
    state.storylines = state.storylines.filter(function (s) { return s.season !== state.season; });

    var rnd = seededRnd(hashStr(state.season + '|' + (nonce || '') + '|' + pool.map(function (r) { return r.id; }).join(',')));
    /* Interesting first — stars, plus a jitter so it is not the same three
       every season. A live chase beats a done deal, so board status outweighs
       a star. */
    var live = function (r) { return r.status === 'board' ? 2.5 : 0; };
    pool = pool.slice().sort(function (a, b) {
      return ((b.stars || 0) + live(b) + rnd() * 1.5) - ((a.stars || 0) + live(a) + rnd() * 1.5);
    });

    /* The season's mix. Usually one situation and two backstories; about a
       third of seasons one of those becomes drama. Rationing it here rather
       than per recruit is what stops every year reading like a charge sheet. */
    var slots = ['situation', 'back', rnd() < 0.35 ? 'drama' : 'back'];

    var used = {}, made = 0;
    pool.forEach(function (r) {
      if (made >= slots.length) return;
      var c = storyContext(r);
      var committed = isIncoming(r);

      /* A template only applies at the right point in the recruitment.
         Backstory has no phase — who he is does not change when he commits. */
      var eligible = function (t) {
        if (used[t.id]) return false;
        if (t.phase === 'chase' && committed) return false;
        if (t.phase === 'committed' && !committed) return false;
        return true;
      };
      var pickOf = function (kind) {
        var b = null, bf = 0;
        STORY_TEMPLATES.forEach(function (t) {
          if (t.kind !== kind || !eligible(t)) return;
          var f = t.fit(c);
          if (f > bf) { bf = f; b = t; }
        });
        return b;
      };
      /* Take the kind this slot asked for; fall back rather than leave him
         without a story at all. */
      var want = slots[made];
      var best = pickOf(want) || pickOf('back') || pickOf('situation') || pickOf('drama');
      if (!best) return;
      used[best.id] = true;
      var built = best.make(c);
      state.storylines.push({
        id: uid(), season: state.season, recruitId: r.id, tpl: best.id,
        /* where he was when it began, which decides how it can end */
        phase: committed ? 'committed' : 'chase',
        title: built.title, hook: built.hook,
        choice: built.choice || null, chosen: '',
        state: 'open', outcome: ''
      });
      made++;
    });
    return made;
  }

  /* Called after anything that could change a recruit's status. Opens stories
     for a new season and closes the ones the board has already decided. */
  function syncStorylines() {
    var changed = false;
    state.storylines.forEach(function (s) {
      if (s.state !== 'open') return;
      var r = storyRecruit(s);
      if (!r) return;
      var t = templateById(s.tpl);
      if (!t) return;
      var done = null;
      if (t.phase === 'committed' || s.phase === 'committed') {
        /* These start from a recruit who has already said yes, so "he
           committed" cannot be the ending — signing day is. Decommitting back
           to the board is the story going wrong. That holds for backstory too:
           handed to somebody already committed, it used to close as landed on
           the very next save. */
        if (r.status === 'signed') done = 'won';
        else if (r.status === 'lost' || r.status === 'board') done = 'lost';
      } else {
        if (isIncoming(r)) done = 'won';
        else if (r.status === 'lost') done = 'lost';
      }
      if (!done) return;
      s.state = done;
      s.outcome = t[done](storyContext(r, s.chosen));
      changed = true;
    });
    if (!currentStories().length && state.recruits.some(function (r) { return (r.type || 'hs') === 'hs'; })) {
      if (rollStorylines()) changed = true;
    }
    return changed;
  }

  function chooseStory(storyId, optId, confirmed) {
    var s = null;
    state.storylines.forEach(function (x) { if (x.id === storyId) s = x; });
    if (!s || s.chosen || !s.choice) return;
    var opt = null;
    s.choice.options.forEach(function (o) { if (o.id === optId) opt = o; });
    if (!opt) return;
    var r = storyRecruit(s);

    /* Some of these actually end the recruitment, so they ask first. */
    if (opt.confirm && !confirmed) {
      openModal('<h2>' + esc(opt.confirm + (r ? r.name : 'him')) + '?</h2>' +
        '<p style="color:var(--ink-2);font-size:var(--t-small)">He goes down as lost and comes off your board. Whatever he was filling counts as open again.</p>' +
        '<div class="modal-actions"><span class="spacer"></span>' +
        '<button class="btn" data-action="close">Cancel</button>' +
        '<button class="btn danger" data-action="story-choice" data-id="' + s.id + '" data-opt="' + opt.id + '" data-confirmed="1">' + esc(opt.label) + '</button></div>');
      return;
    }

    s.chosen = optId;
    /* A decision that changes nothing is a quiz, not a story: these move the
       recruit for real. */
    if (opt.pos && r) r.pos = opt.pos;
    if (opt.status && r) r.status = opt.status;
    closeModal();
    save();
    render();
    toast(opt.status && r ? r.name + ' is off the board.' : 'Noted.');
  }

  /* Closes whatever the season did not, and hands back a summary for the
     history so old classes read as a story rather than a list of names. */
  function closeSeasonStories() {
    var out = [];
    state.storylines.filter(function (s) { return s.season === state.season; }).forEach(function (s) {
      var r = storyRecruit(s);
      var t = templateById(s.tpl);
      /* His recruit was deleted off the board. Filing it anyway put a nameless
         story, still marked open, into that class's history. */
      if (!r) return;
      if (s.state === 'open') {
        s.state = isIncoming(r) ? 'won' : 'lost';
        s.outcome = t ? t[s.state](storyContext(r, s.chosen)) : '';
      }
      out.push({
        title: s.title,
        name: r.name,
        pos: r.pos,
        state: s.state,
        outcome: s.outcome
      });
    });
    state.storylines = state.storylines.filter(function (s) { return s.season !== state.season; });
    return out;
  }

  function storyBadge(recruitId) {
    var s = null;
    currentStories().forEach(function (x) { if (x.recruitId === recruitId) s = x; });
    if (!s) return '';
    var cls = s.state === 'won' ? 'good' : s.state === 'lost' ? 'crit' : 'team';
    return '<span class="chip ' + cls + ' story-chip" title="' + esc(s.title) + '">' + icon('book', 'sm') + '</span>';
  }

  function renderStorylines() {
    var stories = currentStories();
    if (!stories.length) return '';
    var open = stories.filter(function (s) { return s.state === 'open'; }).length;

    var body = stories.map(function (s) {
      var r = storyRecruit(s);
      var c = storyContext(r, s.chosen);
      var cls = s.state === 'won' ? 'won' : s.state === 'lost' ? 'lost' : 'open';
      var chip = s.state === 'won' ? '<span class="chip good">Landed</span>'
        : s.state === 'lost' ? '<span class="chip crit">Missed</span>'
        : '<span class="chip outline">Open</span>';

      var choiceHtml = '';
      if (s.choice && s.state === 'open') {
        if (s.chosen) {
          var picked = s.choice.options.filter(function (o) { return o.id === s.chosen; })[0];
          choiceHtml = '<div class="story-choice done">' + icon('check', 'sm') + '<span>You told him: <b>' + esc(picked ? picked.label : s.chosen) + '</b></span></div>';
        } else {
          choiceHtml = '<div class="story-choice"><span class="story-q">' + esc(s.choice.question) + '</span>' +
            s.choice.options.map(function (o) {
              return '<button class="btn small' + (o.status ? ' danger' : '') + '" data-action="story-choice" data-id="' + s.id + '" data-opt="' + o.id + '">' + esc(o.label) + '</button>';
            }).join('') + '</div>';
        }
      }

      return '<div class="story ' + cls + '">' +
        '<div class="story-head">' +
          '<b>' + esc(s.title) + '</b>' + chip +
          '<button class="btn small ghost story-who" data-action="edit-recruit" data-id="' + r.id + '">' +
            '<span class="pos-badge">' + esc(r.pos) + '</span>' + esc(r.name) + ' ' + stars(r.stars || 0) +
          '</button>' +
        '</div>' +
        '<p class="story-hook">' + esc(s.hook) + '</p>' +
        choiceHtml +
        (s.outcome ? '<p class="story-outcome">' + icon('flag', 'sm') + '<span>' + esc(s.outcome) + '</span></p>' : '') +
      '</div>';
    }).join('');

    return '<div class="card story-card"><div class="card-head">' +
      '<h2>' + state.season + ' storylines</h2>' +
      '<span class="hint">' + (open ? open + ' still open. They close themselves when you commit or lose the player.' : 'All settled for this class.') + '</span>' +
      '<span class="spacer"></span>' +
      '<button class="btn small" data-action="reroll-stories" title="Swap these for a different set">New set</button>' +
    '</div>' + body + '</div>';
  }

  /* ---------- theme + team colour ---------- */

  function applyTheme() {
    var t = null;
    try { t = localStorage.getItem(THEME_KEY); } catch (e) {}
    if (t === 'dark' || t === 'light') document.documentElement.setAttribute('data-theme', t);
    else document.documentElement.removeAttribute('data-theme');
    var dark = t === 'dark' || (!t && window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches);
    var btn = $('#themeToggle');
    if (btn) btn.innerHTML = icon(dark ? 'sun' : 'moon');
  }
  function toggleTheme() {
    var cur = document.documentElement.getAttribute('data-theme');
    var dark = cur === 'dark' || (!cur && window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches);
    try { localStorage.setItem(THEME_KEY, dark ? 'light' : 'dark'); } catch (e) {}
    applyTheme();
  }
  function applyTeam() {
    var c = /^#[0-9a-f]{6}$/i.test(state.school.color || '') ? state.school.color : '#2a78d6';
    var r = parseInt(c.slice(1, 3), 16) / 255, g = parseInt(c.slice(3, 5), 16) / 255, b = parseInt(c.slice(5, 7), 16) / 255;
    var lin = function (x) { return x <= 0.03928 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4); };
    var L = 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
    document.documentElement.style.setProperty('--team', c);
    document.documentElement.style.setProperty('--team-ink', L > 0.4 ? '#0b0b0b' : '#ffffff');
    var name = state.school.name ? (state.school.name + (state.school.mascot ? ' ' + state.school.mascot : '')) : 'War Room';
    $('#brandSchool').textContent = name;
    $('#brandSeason').textContent = state.season + ' season' + (state.school.name ? ' · War Room' : '');
    document.title = (state.school.name ? state.school.name + ' — ' : '') + 'War Room';
  }

  /* ---------- toast + modal ---------- */

  var toastTimer = null;
  function toast(msg) {
    var el = $('#toast');
    el.textContent = msg;
    el.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.hidden = true; }, 2600);
  }
  function openModal(html) {
    var m = $('#modal');
    m.innerHTML = '<div class="modal" role="dialog" aria-modal="true">' + html + '</div>';
    m.hidden = false;
    var first = m.querySelector('input[type="text"], select, textarea');
    if (first) setTimeout(function () { first.focus(); }, 30);
  }
  function closeModal() {
    /* "Edit anything", the script dialog says, but only Copy and Save as PDF
       kept the edit: Close threw it away. Whichever way it closes -- Close,
       Escape, the backdrop, the nav -- keep what is in the box. */
    var box = $('#scriptBox');
    if (box) saveScriptBox(box.getAttribute('data-id'));
    var m = $('#modal'); m.hidden = true; m.innerHTML = '';
    /* Closing the dialog is cancelling the scan. Left running, it opened its
       review table later over whatever you had moved on to. */
    if (scanBusy) { scanBusy = false; scanRun++; }
    /* Closing it also stops a voicing, so nothing keeps calling Google for a
       dialog nobody is looking at. */
    cancelVoicing();
  }

  /* compact drops the spelled-out group name, which a narrow table column
     clips to "QB — Quarterb…" and so shows less than the bare code does.
     allowBlank keeps an empty choice selected when the recogniser could not
     read the cell -- without it a blank position silently becomes whatever
     option happens to be first, which is how a lineman ends up a quarterback. */
  function posSelect(id, value, compact, allowBlank) {
    var out = '<select id="' + id + '">';
    if (allowBlank || !value) out += '<option value=""' + (value ? '' : ' selected') + '>—</option>';
    POS_OPTIONS.forEach(function (o) {
      out += '<optgroup label="' + o.label + '">';
      o.list.forEach(function (p) {
        var label = p;
        if (!compact && POS_GROUP[p] === p && groupInfo(p).name !== p) label += ' — ' + groupInfo(p).name;
        out += '<option value="' + p + '"' + (p === value ? ' selected' : '') + '>' + label + '</option>';
      });
      out += '</optgroup>';
    });
    return out + '</select>';
  }
  function options(list, value, labelOf, valueOf) {
    return list.map(function (x) {
      var v = valueOf ? valueOf(x) : x, l = labelOf ? labelOf(x) : x;
      return '<option value="' + esc(v) + '"' + (v === value ? ' selected' : '') + '>' + esc(l) + '</option>';
    }).join('');
  }

  /* ---------- views ---------- */

  var view = 'home';
  var filters = {
    roster: { group: '', show: 'all' },
    /* One screen for both: a transfer and a high-school kid are the same
       decision about the same spot, and keeping them apart meant checking
       two places to see whether a hole was filled. 'src' narrows it when
       you do want one or the other. */
    board: { group: '', status: '', src: '' }
  };

  /* keepScroll: repainting the screen behind an open dialog should not throw
     the page back to the top underneath it. */
  function render(keepScroll) {
    applyTeam();
    $$('.nav-btn').forEach(function (b) { b.classList.toggle('active', b.getAttribute('data-view') === view); });
    $('#settingsBtn').classList.toggle('active', view === 'settings');
    var el = $('#view');
    var html = '';
    if (view === 'home') html = renderHome();
    else if (view === 'roster') html = renderRoster();
    else if (view === 'board') html = renderRecruiting();
    /* The portal had its own screen until the two were merged. The route
       still works and opens the merged screen narrowed to the portal. */
    else if (view === 'portal') html = renderRecruiting('portal');
    else if (view === 'class') html = renderClass();
    else if (view === 'program') html = renderProgram();
    else if (view === 'show') html = renderShow();
    else if (view === 'settings') html = renderSettings();
    el.innerHTML = html;
    if (!keepScroll) window.scrollTo(0, 0);
  }

  function needChip(need, extra) {
    var cls = need > 0 ? 'warn' : need < 0 ? 'crit' : 'good';
    var txt = need > 0 ? 'Need ' + need : need < 0 ? Math.abs(need) + ' over' : 'Set';
    return '<span class="chip ' + cls + (extra ? ' ' + extra : '') + '">' + txt + '</span>';
  }

  function renderHome() {
    var n = computeNeeds(), t = n.totals;
    if (!state.players.length && !state.recruits.length) {
      return '<div class="view-head"><h1>Nothing on the board yet</h1>' +
        '<p class="sub">Type in your roster and the count starts. The game may tell you a different number — this one comes from the players you actually have.</p></div>' +
        '<div class="card"><div class="empty"><b>Start with the roster</b>Paste it straight from the depth chart, one player per line, or load a sample program to see how it works.</div>' +
        '<div class="modal-actions" style="justify-content:center;margin-top:0">' +
        '<button class="btn primary" data-action="scan-roster">' + icon('camera') + 'Read a screenshot</button>' +
        '<button class="btn" data-action="paste-players">' + icon('paste') + 'Paste roster</button>' +
        '<button class="btn" data-action="load-sample">Load sample program</button>' +
        '<button class="btn" data-view="settings">Set my school</button>' +
        '</div></div>';
    }

    var open = t.open;
    var figureCls = open > 0 ? '' : open === 0 ? 'good' : 'crit';
    var label = open > 0 ? 'open ' + plural(open, 'scholarship') + ' next season'
              : open === 0 ? 'roster is full for next season'
              : plural(Math.abs(open), 'player') + ' over the limit';
    var verdict;
    if (open > 0) {
      verdict = 'You still need <b>' + open + '</b> more ' + plural(open, 'player') + ' to fill ' + state.cap + '. ' +
        (t.board ? t.board + ' on the board could cover it.' : 'Nobody is on the board yet.');
    } else if (open === 0) {
      verdict = 'Every scholarship is spoken for. Anyone else you commit puts you over.';
    } else {
      verdict = Math.abs(open) + ' ' + plural(Math.abs(open), 'player has', 'players have') + ' to go before next season — mark cuts on the roster to fix the count.';
    }
    if (t.ath) verdict += ' <span class="chip outline">' + t.ath + ' ATH not counted to a position</span>';
    if (t.atRisk) {
      verdict += ' ' + t.atRisk + ' ' + plural(t.atRisk, 'player says', 'players say') +
        ' they might transfer — if they all go it is <b>' + t.openIfRisk + '</b>.';
    }

    /* 85 cells: returning, incoming, leaving (dimmed), open */
    var cells = '';
    var i;
    for (i = 0; i < t.returning; i++) cells += '<i class="cell ret"></i>';
    for (i = 0; i < t.incoming; i++) cells += '<i class="cell in"></i>';
    var openCells = Math.max(0, state.cap - t.returning - t.incoming);
    var leaveShown = Math.min(t.leaving, openCells);
    for (i = 0; i < leaveShown; i++) cells += '<i class="cell out"></i>';
    for (i = 0; i < openCells - leaveShown; i++) cells += '<i class="cell open"></i>';

    var html = '<div class="hero">' +
      '<div class="hero-lead">' +
        '<div class="eyebrow">' + esc(state.school.name || 'Your program') + ' · ' + state.season + ' · Counted from your roster</div>' +
        '<div class="lead-figure ' + figureCls + '">' + Math.abs(open) + '<small>of ' + state.cap + '</small></div>' +
        '<div class="lead-label">' + label + '</div>' +
        '<p class="lead-verdict">' + verdict + '</p>' +
        '<div class="ledger" aria-hidden="true">' + cells + '</div>' +
        '<div class="legend"><span><i style="background:var(--team)"></i>Returning</span><span><i style="background:var(--team);opacity:.45"></i>Committed</span><span><i style="background:var(--critical);opacity:.55"></i>Leaving</span><span><i style="border:1.5px dashed var(--grid)"></i>Open</span></div>' +
      '</div>' +
      '<div class="tiles">' +
        tile('On roster now', t.on, '<small>/ ' + state.cap + '</small>', t.openNow > 0 ? t.openNow + ' open right now' : t.openNow === 0 ? 'full' : Math.abs(t.openNow) + ' over right now') +
        tile('Leaving', t.leaving, '', 'seniors, draft, portal, cuts') +
        tile('Coming in', t.incoming, '', 'committed or signed') +
        tile('Projected', t.projected, '<small>/ ' + state.cap + '</small>', 'next season, as of today') +
      '</div>' +
    '</div>';

    html += '<div class="card"><div class="card-head"><h2>Position board</h2><span class="hint">Returning players, then commits, against your target for each spot.</span><span class="spacer"></span><button class="btn small" data-view="settings">Edit targets</button></div>';
    SIDES.forEach(function (side) {
      html += '<div class="side-title">' + side + '</div>';
      n.rows.filter(function (r) { return r.group.side === side; }).forEach(function (r) {
        var slots = '';
        var total = Math.max(r.target, r.projected);
        for (var k = 0; k < total; k++) {
          var cls = k < r.returning ? 'ret' : k < r.projected ? 'in' : 'open';
          if (k >= r.target) cls = 'over';
          slots += '<i class="slot ' + cls + '"></i>';
        }
        html += '<div class="group-row" data-action="roster-group" data-group="' + r.group.id + '" role="button" tabindex="0">' +
          '<div class="group-name"><b>' + esc(r.group.name) + '</b><span>' + r.group.id + (r.board ? ' · ' + r.board + ' on board' : '') + '</span></div>' +
          '<div class="slot-wrap"><div class="slots">' + slots + '</div>' +
          '<div class="slot-nums">' + r.returning + ' back' + (r.leaving ? ' <em>(' + r.leaving + ' leaving)</em>' : '') + ' + ' + r.incoming + ' in <em>of ' + r.target + '</em></div></div>' +
          '<div class="need">' + needChip(r.need) + '</div>' +
        '</div>';
      });
    });
    html += '</div>';

    var leaving = state.players.filter(isLeaving).sort(byOvr);
    if (leaving.length) {
      html += '<div class="card"><div class="card-head"><h2>Walking out the door</h2><span class="hint">' + leaving.length + ' ' + plural(leaving.length, 'player') + ' who will not be here next season.</span></div><div class="list">';
      leaving.forEach(function (p) { html += playerRow(p); });
      html += '</div></div>';
    }
    return html;
  }
  function tile(label, value, suffix, note) {
    return '<div class="tile"><div class="tile-label">' + label + '</div><div class="tile-value">' + value + (suffix || '') + '</div>' + (note ? '<div class="tile-note">' + note + '</div>' : '') + '</div>';
  }

  function playerRow(p) {
    var ex = exitLabel(p);
    return '<button class="item' + (isLeaving(p) ? ' leaving' : '') + '" data-action="edit-player" data-id="' + p.id + '">' +
      '<span class="pos-badge">' + esc(p.pos) + '</span>' +
      '<span class="who"><b>' + esc(p.name || 'Unnamed') + '</b><span>' + yearLabel(p) + (p.redshirtNow ? ' · redshirting' : '') + (p.dev && p.dev !== 'Normal' ? ' · ' + esc(p.dev) : '') + (p.note ? ' · ' + esc(p.note) : '') + '</span></span>' +
      '<span class="meta">' +
        (ex ? '<span class="chip ' + (p.exit === 'cut' ? 'crit' : 'warn') + '">' + ex + '</span>' : '') +
        (!ex && p.risk ? '<span class="chip warn" title="Says he might transfer — still counts">Might go</span>' : '') +
        '<span class="ovr' + ((p.ovr || 0) >= 85 ? ' hot' : '') + '">' + (p.ovr ? p.ovr : '—') + '</span></span>' +
    '</button>';
  }

  /* The bodies without names, as four numbers. Tapping the number itself
     opens one of them, which is how a depth player gets a name. */
  /* Not "depth" -- a room. The offensive line and the edge rushers are not
     backups, they are positions a panel show never names, which is exactly
     why they get counted instead of typed out. */
  var ROOM = {
    QB: 'The quarterback room', HB: 'The backfield', WR: 'The receiver room', TE: 'The tight ends',
    OL: 'The offensive line', EDGE: 'The edge rushers', DT: 'The interior line', LB: 'The linebacker room',
    CB: 'The corners', S: 'The safeties', K: 'Kickers', P: 'Punters', ATH: 'Unassigned'
  };
  function depthRow(g, list) {
    var cells = YEARS.map(function (y) {
      var count = list.filter(function (p) { return p.year === y; }).length;
      return '<span class="depth-cell' + (count ? '' : ' empty') + '">' +
        '<button class="step" data-action="depth-less" data-group="' + g.id + '" data-year="' + y + '"' + (count ? '' : ' disabled') + ' aria-label="One fewer unnamed ' + y + ' at ' + esc(g.name) + '">−</button>' +
        '<button class="depth-n" data-action="depth-name" data-group="' + g.id + '" data-year="' + y + '"' + (count ? '' : ' disabled') + ' aria-label="' + count + ' unnamed ' + y + ' at ' + esc(g.name) + ', give one a name">' + y + '<b>' + count + '</b></button>' +
        '<button class="step" data-action="depth-more" data-group="' + g.id + '" data-year="' + y + '" aria-label="One more unnamed ' + y + ' at ' + esc(g.name) + '">+</button>' +
      '</span>';
    }).join('');
    return '<div class="depth-row"><span class="who"><b>' + esc(ROOM[g.id] || g.name) + '</b><span>' +
      (list.length ? list.length + ' counted, not named — tap a number to name one' : 'count them instead of naming them') +
      '</span></span><span class="depth-years">' + cells + '</span></div>';
  }

  function renderRoster() {
    var n = computeNeeds();
    var f = filters.roster;
    var list = state.players.slice();
    if (f.show === 'leaving') list = list.filter(isLeaving);
    if (f.show === 'returning') list = list.filter(function (p) { return !isLeaving(p); });
    var allGroups = GROUPS.slice();
    if (state.players.some(function (p) { return groupOf(p.pos) === 'ATH'; })) allGroups.push(ATH_GROUP);
    var groupsToShow = f.group ? allGroups.filter(function (g) { return g.id === f.group; }) : allGroups;

    var html = '<div class="view-head"><h1>Roster</h1>' +
      '<div class="actions"><button class="btn" data-action="scan-roster">' + icon('camera') + 'Screenshot</button><button class="btn" data-action="paste-players">' + icon('paste') + 'Paste</button><button class="btn primary" data-action="add-player">' + icon('plus') + 'Add player</button></div>' +
      '<p class="sub">' + state.players.length + ' of ' + state.cap + ' scholarships used' +
        (state.players.length ? ' · ' + namedPlayers().length + ' named, ' + (state.players.length - namedPlayers().length) + ' counted' : '') +
        '. Name the players the show talks about; count the rooms it never does.</p></div>';

    html += '<div class="filters">' +
      '<select data-filter="roster.group"><option value="">All positions</option>' + options(allGroups, f.group, function (g) { return g.name; }, function (g) { return g.id; }) + '</select>' +
      '<select data-filter="roster.show">' + options([['all', 'Everyone'], ['returning', 'Returning'], ['leaving', 'Leaving']], f.show, function (x) { return x[1]; }, function (x) { return x[0]; }) + '</select>' +
    '</div>';

    if (!state.players.length) {
      html += '<div class="card"><div class="empty"><b>No players yet</b>Name the ones the show will talk about, count the rest with the plus buttons below, or paste the whole depth chart in one go.</div></div>';
    }
    html += '<div class="card">';
    var any = false;
    /* With no filter on, every position shows even when it is empty: that is
       where the count for the bodies you never name gets typed in. */
    var showEmpty = f.show === 'all';
    groupsToShow.forEach(function (g) {
      var ps = list.filter(function (p) { return groupOf(p.pos) === g.id; }).sort(byOvr);
      var named = ps.filter(function (p) { return !isDepth(p); });
      var depth = ps.filter(isDepth);
      if (!ps.length && !showEmpty) return;
      any = true;
      var row = null;
      n.rows.forEach(function (r) { if (r.group.id === g.id) row = r; });
      html += '<div class="group-block"><div class="group-head"><h3>' + esc(g.name) + '</h3><span class="count">' + ps.length + (row ? ' · ' + row.returning + ' back of ' + row.target : '') + '</span>' + (row ? '<span class="need-chip">' + needChip(row.need) + '</span>' : '<span class="need-chip chip outline">Set a position</span>') + '</div><div class="list">';
      named.forEach(function (p) { html += playerRow(p); });
      if (showEmpty && g.id !== 'ATH') html += depthRow(g, depth);
      else depth.forEach(function (p) { html += playerRow(p); });
      html += '</div></div>';
    });
    if (!any) html += '<div class="empty">Nobody matches that filter.</div>';
    html += '</div>';
    return html;
  }

  function recruitRow(r) {
    var sub = [];
    /* With both kinds in one list, which kind it is has to be on the row:
       four stars and 84 OVR are not the same scale, and a transfer arrives
       ready to play. It goes on the description line rather than in the
       chips on the right, because a fourth chip there is wide enough on a
       phone to squeeze the name out of the row entirely. */
    if (r.type === 'portal') { sub.push('<b>Portal</b>'); sub.push(r.year ? yearLabel({ year: r.year, rs: r.rs }) : ''); if (r.from) sub.push('from ' + esc(r.from)); }
    if (r.state) sub.push(esc(r.state));
    if (r.rank) sub.push('#' + r.rank + ' natl');
    if (r.archetype) sub.push(esc(r.archetype));
    if (r.standing) sub.push('you are #' + r.standing + ' on the list');
    if (r.dealbreaker) sub.push('wants ' + esc(r.dealbreaker));
    if (r.note) sub.push(esc(r.note));
    var st = r.status;
    var stCls = st === 'signed' ? 'team' : st === 'committed' ? 'good' : st === 'lost' ? 'crit' : 'outline';
    var unnamed = !r.name;
    if (unnamed && !sub.length) sub.push('tap to name him');
    return '<button class="item' + (unnamed ? ' held' : '') + '" data-action="edit-recruit" data-id="' + r.id + '">' +
      '<span class="pos-badge">' + esc(r.pos) + '</span>' +
      '<span class="who"><b>' + (unnamed ? esc(r.pos) + ' spot' : esc(r.name)) + (r.gem ? ' <span class="chip good" title="Gem">Gem</span>' : '') + (r.bust ? ' <span class="chip crit" title="Bust">Bust</span>' : '') + storyBadge(r.id) + '</b><span>' + sub.filter(Boolean).join(' · ') + '</span></span>' +
      '<span class="meta"><span class="chip ' + stCls + '">' + statusLabel(st) + '</span>' + (r.type === 'portal' && r.ovr ? '<span class="ovr">' + r.ovr + '</span>' : '') + (unnamed ? '' : stars(r.stars || 0)) + '</span>' +
    '</button>';
  }

  /* ---------- players going the other way ----------
     The portal is two directions and only one of them was here. Marking a
     wave of departures one modal at a time is the sort of chore that stops
     people keeping the count honest, so this is a single tick-list. */

  function renderOutgoing() {
    var out = state.players.filter(function (p) { return p.exit === 'portal'; }).sort(byOvr);
    var risk = state.players.filter(function (p) { return p.risk && !isLeaving(p); }).sort(byOvr);
    var n = computeNeeds();

    var html = '<div class="card"><div class="card-head"><h2>Out of the portal</h2>' +
      '<span class="hint">' + (out.length ? out.length + ' gone, and the count already reflects it.' : 'Nobody has entered the portal yet.') + '</span>' +
      '<span class="spacer"></span>' +
      '<button class="btn small primary" data-action="portal-picker">' + icon('users') + 'Mark transfers</button></div>';

    if (!out.length && !risk.length) {
      html += '<div class="empty"><b>Nobody is leaving</b>When players enter the portal, tick them here and the number you need to recruit goes up to match.</div>';
    } else {
      if (out.length) {
        html += '<div class="list">';
        out.forEach(function (p) { html += playerRow(p); });
        html += '</div>';
      }
      if (risk.length) {
        html += '<div class="side-title">Might go</div>' +
          '<div class="banner" style="margin:0 0 8px">These ' + risk.length + ' still count as yours. If they all leave you would need <b>' + n.totals.openIfRisk + '</b> instead of ' + n.totals.open + '.</div>' +
          '<div class="list">';
        risk.forEach(function (p) { html += playerRow(p); });
        html += '</div>';
      }
    }
    return html + '</div>';
  }

  /* One screen, every player, two ticks each. */
  function portalPickerModal() {
    if (!state.players.length) {
      toast('Add your roster first.');
      return;
    }
    var body = '';
    GROUPS.concat([ATH_GROUP]).forEach(function (g) {
      var ps = state.players.filter(function (p) { return groupOf(p.pos) === g.id && !isDepth(p); }).sort(byOvr);
      if (!ps.length) return;
      body += '<div class="pick-group"><div class="pick-head">' + esc(g.name) + '</div>';
      ps.forEach(function (p) {
        var gone = p.exit === 'portal';
        var mayGo = !!p.risk;
        body += '<div class="pick-row' + (isSenior(p) ? ' is-senior' : '') + '">' +
          '<span class="pos-badge">' + esc(p.pos) + '</span>' +
          '<span class="pick-who"><b>' + esc(p.name) + '</b><span>' + yearLabel(p) + (p.ovr ? ' · ' + p.ovr + ' OVR' : '') + (isSenior(p) ? ' · graduating anyway' : '') + '</span></span>' +
          '<label class="pick-box" title="Entered the portal"><input type="checkbox" data-portal="out" data-id="' + p.id + '"' + (gone ? ' checked' : '') + (isSenior(p) ? ' disabled' : '') + '><span>Gone</span></label>' +
          '<label class="pick-box" title="Says he might leave"><input type="checkbox" data-portal="risk" data-id="' + p.id + '"' + (mayGo ? ' checked' : '') + (isSenior(p) ? ' disabled' : '') + '><span>Might</span></label>' +
        '</div>';
      });
      body += '</div>';
    });

    openModal('<h2>Who is leaving?</h2>' +
      '<p style="color:var(--ink-2);font-size:var(--t-small);margin-bottom:10px"><b>Gone</b> means he is in the portal — he stops counting and the spot opens. <b>Might</b> is just a warning; he still counts until you tick Gone. Seniors are already leaving, so they are not listed as options.</p>' +
      '<div class="pick-list">' + body + '</div>' +
      '<div class="modal-actions"><span class="spacer"></span><button class="btn primary" data-action="close">Done</button></div>');
  }

  /* ---------- the program ----------
     A dynasty is a long thing and the app only ever showed this week. Every
     game logged is still here, so the record book costs nothing to keep --
     it just had nowhere to be read. */
  function renderProgram() {
    var seasons = programSeasons();
    var careers = careerPlayers().list;
    var old = alumni();
    var played = careers.reduce(function (a, r) { return a + r.games; }, 0);

    var html = '<div class="view-head"><h1>Program</h1>' +
      '<p class="sub">' + (seasons.length
        ? numWord(seasons.length).charAt(0).toUpperCase() + numWord(seasons.length).slice(1) + ' ' + plural(seasons.length, 'season') + ' on record.'
        : 'Nothing on record yet.') + ' Everything here is built from the games you have logged.</p></div>';

    if (!seasons.length) {
      return html + '<div class="card"><div class="empty"><b>No games logged yet</b>Add a game on the Show screen and this fills itself in — season by season, the best afternoons anybody has had, and where they went afterwards.</div></div>';
    }

    /* --- season by season --- */
    var allW = 0, allL = 0, allT = 0;
    seasons.forEach(function (r) { allW += r.w; allL += r.l; allT += r.t; });
    html += '<div class="card"><div class="card-head"><h2>Season by season</h2>' +
      '<span class="hint">All time: <b>' + allW + '-' + allL + (allT ? '-' + allT : '') + '</b></span></div>' +
      '<div class="list">';
    seasons.forEach(function (r) {
      var best = r.games.filter(function (g) { return g.result === 'W'; })
        .sort(function (a, b) { return gameMargin(b) - gameMargin(a); })[0];
      var sub = [];
      if (best) sub.push('Best win: ' + esc(best.opponent) + ' ' + int(best.scoreFor, 0, 999) + '–' + int(best.scoreAgainst, 0, 999));
      if (r.history && (r.history.commits || []).length) sub.push((r.history.commits || []).length + ' signed');
      if (r.history && (r.history.departed || []).length) sub.push((r.history.departed || []).length + ' left');
      html += '<button class="item" data-action="season-games" data-id="' + esc(String(r.season)) + '">' +
        '<span class="pos-badge">' + esc(String(r.season)) + '</span>' +
        '<span class="who"><b>' + r.w + '-' + r.l + (r.t ? '-' + r.t : '') + '</b><span>' + sub.join(' · ') + '</span></span>' +
        '<span class="meta"><span class="chip outline">' + r.games.length + ' ' + plural(r.games.length, 'game') + '</span></span>' +
      '</button>';
    });
    html += '</div></div>';

    /* --- the best afternoons anybody has had --- */
    var days = careers.map(function (r) { return r.best; }).filter(Boolean)
      .sort(function (a, b) { return (b.grade - a.grade) || (b.weight - a.weight); }).slice(0, 10);
    if (days.length) {
      html += '<div class="card"><div class="card-head"><h2>Best afternoons</h2><span class="hint">Graded against a game of your quarter length, not against a stat sheet.</span></div><div class="list">';
      days.forEach(function (d, i) {
        html += '<div class="item">' +
          '<span class="pos-badge">' + esc(String(i + 1)) + '</span>' +
          '<span class="who"><b>' + esc(d.name) + (d.pos ? ' <span class="chip outline">' + esc(d.pos) + '</span>' : '') + '</b>' +
          '<span>' + esc(sentence(d.line || '')) + ' — ' + esc(d.season) + ', ' + (d.home ? 'vs ' : 'at ') + esc(d.opponent) + '</span></span>' +
          '<span class="meta">' + (d.label ? '<span class="chip ' + (d.grade >= 3 ? 'good' : 'outline') + '">' + esc(cap1(d.label)) + '</span>' : '') + '</span>' +
        '</div>';
      });
      html += '</div></div>';
    }

    /* --- careers, by what they did rather than by a rating --- */
    var long = careers.filter(function (r) { return r.games >= 2; })
      .sort(function (a, b) { return (b.standouts - a.standouts) || (b.games - a.games); }).slice(0, 10);
    if (long.length) {
      html += '<div class="card"><div class="card-head"><h2>Careers</h2><span class="hint">Everyone who has turned up more than once, by the afternoons they won.</span></div><div class="list">';
      long.forEach(function (r) {
        var span = r.first === r.last ? String(r.first) : r.first + '–' + r.last;
        var line = seasonLine(r);
        html += '<div class="item">' +
          '<span class="pos-badge">' + esc(r.pos || '—') + '</span>' +
          '<span class="who"><b>' + esc(r.name) + '</b><span>' + esc(span) + ' · ' + r.games + ' ' + plural(r.games, 'game') +
            (line ? ' · ' + esc(line) : '') + '</span></span>' +
          '<span class="meta">' + (r.standouts ? '<span class="chip good">' + r.standouts + ' big ' + plural(r.standouts, 'day') + '</span>' : '') +
            (r.roughs ? '<span class="chip crit">' + r.roughs + ' rough</span>' : '') + '</span>' +
        '</div>';
      });
      html += '</div></div>';
    }

    /* --- where they went --- */
    html += '<div class="card"><div class="card-head"><h2>Alumni</h2><span class="hint">Everybody who has left, and what they did while they were here.</span></div>';
    if (!old.length) {
      html += '<div class="empty"><b>Nobody has left yet</b>They start appearing here after your first rollover at the end of a season.</div>';
    } else {
      html += '<div class="list">';
      old.forEach(function (a) {
        var c = a.career;
        var line = c ? seasonLine(c) : '';
        var sub = [String(a.season)];
        if (c) sub.push(c.games + ' ' + plural(c.games, 'game'));
        if (line) sub.push(line);
        html += '<div class="item">' +
          '<span class="pos-badge">' + esc(a.pos || '—') + '</span>' +
          '<span class="who"><b>' + esc(a.name) + '</b><span>' + esc(sub.join(' · ')) + '</span></span>' +
          '<span class="meta"><span class="chip outline">' + esc(a.reason || 'Left') + '</span>' +
            (c && c.standouts ? '<span class="chip good">' + c.standouts + ' big ' + plural(c.standouts, 'day') + '</span>' : '') +
            (a.ovr ? '<span class="ovr">' + int(a.ovr, 0, 99) + '</span>' : '') + '</span>' +
        '</div>';
      });
      html += '</div>';
    }
    html += '</div>';

    html += '<p class="footer">' + played + ' ' + plural(played, 'performance') + ' logged across ' + seasons.length + ' ' + plural(seasons.length, 'season') + '.</p>';
    return html;
  }

  /* One season's results, for when a line in the table raises a question. */
  function seasonGamesModal(season) {
    var rows = state.games.filter(function (x) { return String(x.season) === String(season); })
      .sort(function (a, b) { return int(a.week, 0, 99) - int(b.week, 0, 99); });
    if (!rows.length) return;
    openModal('<h2>' + esc(String(season)) + '</h2><div class="list">' +
      rows.map(function (g) {
        var cls = g.result === 'W' ? 'good' : g.result === 'L' ? 'crit' : 'outline';
        return '<button class="item" data-action="script" data-id="' + esc(g.id) + '">' +
          '<span class="pos-badge">W' + int(g.week, 0, 99) + '</span>' +
          '<span class="who"><b>' + (g.home ? 'vs ' : 'at ') + esc(g.opponent) + '</b><span>' +
            esc((g.performances || []).filter(function (p) { return p.name; }).length + ' ' + plural((g.performances || []).filter(function (p) { return p.name; }).length, 'player') + ' logged') + '</span></span>' +
          '<span class="meta"><span class="chip ' + cls + '">' + int(g.scoreFor, 0, 999) + '–' + int(g.scoreAgainst, 0, 999) + '</span></span>' +
        '</button>';
      }).join('') +
      '</div><div class="modal-actions"><span class="spacer"></span><button class="btn primary" data-action="close">Done</button></div>');
  }

  function renderRecruiting(forced) {
    var f = filters.board;
    var src = forced || f.src || '';
    var all = state.recruits.filter(function (r) { return !src || (r.type || 'hs') === src; });
    var list = all.slice();
    if (f.group) list = list.filter(function (r) { return groupOf(r.pos) === f.group; });
    if (f.status) list = list.filter(function (r) { return r.status === f.status; });
    list.sort(function (a, b) {
      var order = { signed: 0, committed: 1, board: 2, lost: 3 };
      /* Held spots sink below the people you actually know the names of.
         A transfer is rated out of 99 and a recruit out of 5 stars, so the
         two are put on one scale rather than sorted into separate blocks:
         the point of one list is seeing them against each other. */
      var worth = function (r) { return r.type === 'portal' ? (r.ovr || 0) / 20 : (r.stars || 0); };
      return (order[a.status] - order[b.status]) ||
        ((a.name ? 0 : 1) - (b.name ? 0 : 1)) ||
        (worth(b) - worth(a)) || byStars(a, b);
    });
    var n = computeNeeds();
    var committed = all.filter(isIncoming).length;
    var onBoard = all.filter(function (r) { return r.status === 'board'; }).length;
    var transfers = all.filter(function (r) { return r.type === 'portal'; }).length;
    /* The tools on offer are the ones that make sense for what is showing:
       a board screenshot is no use when the portal is up, and the two paste
       formats are different. Narrowing the source is what asks for them. */
    var hs = src !== 'portal', pt = src !== 'hs';
    var html = '<div class="view-head"><h1>' + (src === 'portal' ? 'Transfer portal' : src === 'hs' ? 'Recruiting board' : 'Recruiting') + '</h1>' +
      '<div class="actions">' +
      (src === 'hs' ? '<button class="btn" data-action="scan-recruits">' + icon('camera') + 'Screenshot</button>' : '') +
      (src === 'hs' ? '<button class="btn" data-action="paste-recruits" data-type="hs">' + icon('paste') + 'Paste</button>' : '') +
      (src === 'portal' ? '<button class="btn" data-action="paste-recruits" data-type="portal">' + icon('paste') + 'Paste</button>' : '') +
      (hs ? '<button class="btn' + (pt ? '' : ' primary') + '" data-action="add-recruit" data-type="hs">' + icon('plus') + 'Add recruit</button>' : '') +
      (pt ? '<button class="btn primary" data-action="add-recruit" data-type="portal">' + icon('plus') + 'Add transfer</button>' : '') +
      '</div>' +
      '<p class="sub">' + (src === 'portal'
        ? 'Players in the portal you are chasing. They count against next season the moment you mark them committed.'
        : committed + ' committed or signed, ' + onBoard + ' still on the board, ' + n.totals.open + ' ' + plural(n.totals.open, 'spot') + ' open' +
          (src === 'hs' ? '. High-school recruits only.' : transfers ? ', and ' + transfers + ' of them ' + (transfers === 1 ? 'is a transfer' : 'are transfers') + '.' : '.')) + '</p></div>';

    html += '<div class="filters">' +
      (forced ? '' : '<select data-filter="board.src">' + options([['', 'Everyone'], ['hs', 'High school'], ['portal', 'Portal']], f.src, function (x) { return x[1]; }, function (x) { return x[0]; }) + '</select>') +
      '<select data-filter="board.group"><option value="">All positions</option>' + options(GROUPS.concat([ATH_GROUP]), f.group, function (g) { return g.name; }, function (g) { return g.id; }) + '</select>' +
      '<select data-filter="board.status"><option value="">Any status</option>' + options(STATUSES.filter(function (st) { return src !== 'portal' || st.id !== 'signed'; }), f.status, function (st) { return st.label; }, function (st) { return st.id; }) + '</select>' +
    '</div>';

    /* Where the holes are, so the board is read against the need. */
    var holes = n.rows.filter(function (r) { return r.need > 0; });
    if (holes.length) {
      html += '<div class="banner info">Still need: ' + holes.map(function (r) { return '<b>' + r.need + ' ' + r.group.id + '</b>'; }).join(', ') + '.</div>';
    }

    /* One tap holds a spot at a position. The board turns over constantly and
       most of what is on it is "I am chasing somebody here" long before it is
       a name, so that has to cost one tap rather than a form. */
    /* A held spot belongs to whichever source is showing; with both showing
       it is a recruit, which is what holding a spot in a class nearly
       always means. */
    var slotType = src === 'portal' ? 'portal' : 'hs';
    html += '<div class="card slot-adder"><div class="card-head"><h2>Hold a spot</h2>' +
      '<span class="hint">One tap adds an unnamed ' + (slotType === 'hs' ? 'recruit' : 'portal target') + ' at that position. Name him later, or never.</span></div>' +
      '<div class="slot-chips">' +
      GROUPS.map(function (g) {
        return '<button class="btn small" data-action="add-slot" data-pos="' + g.id + '" data-type="' + slotType + '" title="' + esc(g.name) + '">' + g.id + '</button>';
      }).join('') +
      '</div></div>';

    /* Storylines sit above the board: they are about these same players, and
       below the needs banner, because the count is still the point. */
    if (src !== 'portal') html += renderStorylines();
    /* Both directions on the one screen, because who is leaving is what
       decides how many you have to sign. */
    if (src !== 'hs') html += renderOutgoing();

    html += '<div class="card">';
    if (!list.length) {
      html += '<div class="empty"><b>' + (all.length ? 'Nobody matches that filter' : (src === 'portal' ? 'No portal targets yet' : 'Nobody on the board yet')) + '</b>' + (all.length ? '' : (src === 'portal' ? 'The portal opens after the season. Add anyone you plan to chase.' : 'Add the recruits and transfers you are chasing.')) + '</div>';
    } else {
      html += '<div class="list">';
      list.forEach(function (r) { html += recruitRow(r); });
      html += '</div>';
    }
    html += '</div>';
    return html;
  }

  function renderClass() {
    var n = computeNeeds();
    var commits = state.recruits.filter(isIncoming).sort(byStars);
    var hs = commits.filter(function (r) { return (r.type || 'hs') === 'hs'; });
    var portal = commits.filter(function (r) { return r.type === 'portal'; });
    var avg = hs.length ? (hs.reduce(function (a, r) { return a + (r.stars || 0); }, 0) / hs.length) : 0;
    var dist = [0, 0, 0, 0, 0, 0];
    hs.forEach(function (r) { dist[int(r.stars, 0, 5)]++; });

    var html = '<div class="view-head"><h1>Class of ' + state.season + '</h1>' +
      '<div class="actions"><button class="btn primary" data-action="advance">' + icon('forward') + 'Advance to ' + (state.season + 1) + '</button></div>' +
      '<p class="sub">Everyone committed or signed right now. Advancing the season graduates seniors, applies your exits, ages the roster, and enrolls this class.</p></div>';

    html += '<div class="card"><div class="stat-row">' +
      '<div class="stat"><b>' + commits.length + '</b><span>Commits</span></div>' +
      '<div class="stat"><b>' + (hs.length ? avg.toFixed(2) : '—') + '</b><span>Avg stars</span></div>' +
      '<div class="stat"><b>' + dist[5] + '</b><span>5-stars</span></div>' +
      '<div class="stat"><b>' + dist[4] + '</b><span>4-stars</span></div>' +
      '<div class="stat"><b>' + portal.length + '</b><span>From portal</span></div>' +
      '<div class="stat"><b>' + n.totals.open + '</b><span>Spots left</span></div>' +
    '</div>';
    if (!commits.length) {
      html += '<div class="empty"><b>No commits yet</b>Mark a recruit committed on the board and they show up here.</div></div>';
    } else {
      html += '<div class="table-wrap"><table class="plain"><thead><tr><th>Position</th><th class="num">Commits</th><th class="num">Need after</th><th>Who</th></tr></thead><tbody>';
      n.rows.concat([{ group: ATH_GROUP, need: 0, incoming: n.totals.ath }]).forEach(function (r) {
        var who = commits.filter(function (c) { return groupOf(c.pos) === r.group.id; });
        if (!who.length) return;
        html += '<tr><td><b>' + esc(r.group.name) + '</b></td><td class="num">' + who.length + '</td><td class="num">' + (r.group.id === 'ATH' ? '—' : needChip(r.need)) + '</td><td>' + who.map(function (c) { return esc(c.name || c.pos + ' spot') + ' <span style="color:var(--ink-muted)">' + (c.type === 'portal' ? (c.ovr ? c.ovr + ' OVR' : 'portal') : (c.stars || 0) + '★') + '</span>'; }).join(', ') + '</td></tr>';
      });
      html += '</tbody></table></div></div>';
    }

    if (state.history.length) {
      html += '<div class="card"><div class="card-head"><h2>Past classes</h2><span class="hint">What each season rolled into the next.</span></div>';
      state.history.slice().reverse().forEach(function (h) {
        var hsC = (h.commits || []).filter(function (c) { return (c.type || 'hs') === 'hs'; });
        var a = hsC.length ? (hsC.reduce(function (s, c) { return s + (c.stars || 0); }, 0) / hsC.length).toFixed(2) : '—';
        html += '<div class="history-item"><h3>Class of ' + h.season + '</h3><div class="sub">' + (h.commits || []).length + ' enrolled · ' + a + ' avg stars · ' + (h.departed || []).length + ' departed' + (h.dropped ? ' · ' + h.dropped + ' uncommitted dropped' : '') + '</div>' +
          '<div class="pill-list">' + (h.commits || []).map(function (c) { return '<span class="chip outline">' + esc(c.pos) + ' ' + esc(c.name) + (c.type === 'portal' ? ' (portal)' : ' ' + (c.stars || 0) + '★') + '</span>'; }).join('') + '</div>' +
          ((h.departed || []).length ? '<div class="pill-list">' + h.departed.map(function (d) { return '<span class="chip crit">' + esc(d.pos) + ' ' + esc(d.name) + ' · ' + esc(d.reason) + '</span>'; }).join('') + '</div>' : '') +
          ((h.stories || []).length ? '<div class="story-log">' + h.stories.map(function (s) {
            return '<div class="story-log-item ' + (s.state === 'won' ? 'won' : 'lost') + '">' +
              '<b>' + esc(s.title) + '</b>' +
              '<span>' + esc(s.name) + (s.pos ? ' · ' + esc(s.pos) : '') + ' — ' + esc(s.outcome || (s.state === 'won' ? 'Landed.' : 'Missed.')) + '</span></div>';
          }).join('') + '</div>' : '') +
        '</div>';
      });
      html += '</div>';
    }
    return html;
  }

  function rivalsCard() {
    var found = {};
    /* opponents the results have turned into rivals without anybody saying so */
    state.games.forEach(function (g) {
      var nm = String(g.opponent || '').trim();
      if (!nm || found[nm.toLowerCase()]) return;
      var f = seriesFacts(nm);
      if (f.earned && !f.declared) found[nm.toLowerCase()] = { name: nm, facts: f };
    });
    var emerging = Object.keys(found).map(function (k) { return found[k]; });
    var rows = state.rivals.map(function (r) {
      var f = seriesFacts(r.name);
      return '<div class="item"><span class="chip warn">Rivalry</span>' +
        '<span class="who"><b>' + esc(r.name) + '</b><span>' + (f.games ? 'series ' + f.record + (f.run > 1 ? ' · ' + (f.runBy === 'W' ? 'won' : 'lost') + ' ' + f.run + ' straight' : '') : 'no meetings logged yet') + (r.note ? ' · ' + esc(r.note) : '') + '</span></span>' +
        '<span class="meta"><button class="btn small" data-action="edit-rival" data-id="' + r.id + '">Edit</button></span></div>';
    }).join('');
    var sugg = emerging.map(function (e) {
      return '<div class="item"><span class="chip outline">Becoming one</span>' +
        '<span class="who"><b>' + esc(e.name) + '</b><span>' + e.facts.games + ' meetings, ' + e.facts.record + ', ' + e.facts.close + ' decided by a score</span></span>' +
        '<span class="meta"><button class="btn small primary" data-action="make-rival" data-name="' + esc(e.name) + '">Make it official</button></span></div>';
    }).join('');
    return '<div class="card"><div class="card-head"><h2>Rivalries</h2>' +
      '<span class="hint">Trophy games you declare, and the ones the results make for you. The panel treats both like it matters.</span></div>' +
      (rows || sugg ? '<div class="list">' + rows + sugg + '</div>' : '<div class="empty">None yet. Play somebody three times in close games and this fills itself in.</div>') +
      '<div class="modal-actions" style="margin-top:8px"><button class="btn" data-action="add-rival">' + icon('plus') + 'Add a rivalry</button></div></div>';
  }

  function rivalModal(r) {
    var isNew = !r;
    r = r || { id: '', name: '', note: '' };
    openModal('<h2>' + (isNew ? 'Add a rivalry' : 'Rivalry') + '</h2>' +
      '<div class="field"><label for="rv-name">Opponent</label><input type="text" id="rv-name" value="' + esc(r.name) + '" placeholder="Oregon State"></div>' +
      '<div class="field"><label for="rv-note">What it is</label><input type="text" id="rv-note" value="' + esc(r.note || '') + '" placeholder="Civil War, the trophy, conference title every year…"><div class="help">Every game against them is treated as a rivalry, whatever the schedule says.</div></div>' +
      '<div class="modal-actions">' +
        (isNew ? '' : '<button class="btn danger" data-action="delete-rival" data-id="' + r.id + '">' + icon('trash') + 'Remove</button>') +
        '<span class="spacer"></span>' +
        '<button class="btn" data-action="close">Cancel</button>' +
        '<button class="btn primary" data-action="save-rival" data-id="' + (r.id || '') + '">' + (isNew ? 'Add' : 'Save') + '</button>' +
      '</div>');
  }

  function scheduleCard() {
    var rows = scheduleFor(state.season);
    var logged = {};
    state.games.forEach(function (g) { if (g.season === state.season) logged[int(g.week, 0, 99)] = g; });
    var body = rows.map(function (x) {
      var wk = int(x.week, 0, 99);
      var g = logged[wk];
      var rk = rankOf(x.rank);
      var where = x.bye ? 'Bye week' : (x.home ? 'vs ' : 'at ') + (rk ? 'No. ' + rk + ' ' : '') + (x.opponent || '—');
      var tags = [];
      if (x.rivalry) tags.push('rivalry');
      if (x.note) tags.push(esc(x.note));
      if (g) tags.push(g.result + ' ' + int(g.scoreFor, 0, 999) + '–' + int(g.scoreAgainst, 0, 999));
      return '<div class="item sched-row' + (x.bye ? ' bye' : '') + '">' +
        '<span class="chip outline">Wk ' + wk + '</span>' +
        '<span class="who"><b>' + esc(where) + '</b><span>' + (tags.length ? tags.join(' · ') : (x.bye ? 'nobody to play' : 'not played yet')) + '</span></span>' +
        '<span class="meta">' +
          '<button class="btn small" data-action="edit-week" data-id="' + x.id + '">Edit</button>' +
          (x.bye ? '' : g
            ? '<button class="btn small" data-action="script" data-id="' + g.id + '">' + icon('mic') + 'Script</button>'
            : '<button class="btn small primary" data-action="log-week" data-id="' + x.id + '">Log result</button>') +
        '</span></div>';
    }).join('');
    return '<div class="card"><div class="card-head"><h2>Schedule</h2>' +
      '<span class="hint">' + state.season + ' · the panel talks about who is next, who you have just played and how far you have been travelling.</span></div>' +
      (rows.length ? '<div class="list">' + body + '</div>' : '<div class="empty">No schedule yet. Put the season in and every script knows what is coming.</div>') +
      '<div class="modal-actions" style="margin-top:8px"><button class="btn" data-action="add-week">' + icon('plus') + 'Add a week</button>' +
      (rows.length ? '<span class="spacer"></span><button class="btn" data-action="add-bye">Add a bye</button>' : '') +
      '</div></div>';
  }

  function weekModal(x) {
    var isNew = !x;
    var used = scheduleFor(state.season).map(function (w) { return int(w.week, 0, 99); });
    var nextFree = 1;
    while (used.indexOf(nextFree) >= 0 && nextFree < 25) nextFree++;
    x = x || { id: '', season: state.season, week: nextFree, opponent: '', home: true, rank: '', rivalry: false, bye: false, note: '' };
    openModal('<h2>' + (isNew ? 'Add a week' : 'Week ' + int(x.week, 1, 25)) + '</h2>' +
      '<div class="row">' +
        '<div class="field"><label for="w-week">Week</label><input type="number" id="w-week" value="' + int(x.week, 1, 25) + '" min="1" max="25"></div>' +
        '<div class="field"><label for="w-opp">Opponent</label><input type="text" id="w-opp" value="' + esc(x.opponent) + '" placeholder="Kansas State"></div>' +
        '<div class="field"><label for="w-where">Where</label><select id="w-where"><option value="1"' + (x.home ? ' selected' : '') + '>Home</option><option value="0"' + (x.home ? '' : ' selected') + '>Away</option></select></div>' +
        '<div class="field"><label for="w-rank">Their rank</label><input type="number" id="w-rank" value="' + esc(rankOf(x.rank)) + '" min="1" max="25" placeholder="Unranked"></div>' +
      '</div>' +
      '<label class="check"><input type="checkbox" id="w-riv"' + (x.rivalry ? ' checked' : '') + '> Rivalry game — the panel will treat it like one</label>' +
      '<label class="check"><input type="checkbox" id="w-bye"' + (x.bye ? ' checked' : '') + '> Bye week</label>' +
      '<div class="field"><label for="w-note">Note</label><input type="text" id="w-note" value="' + esc(x.note || '') + '" placeholder="Conference opener, homecoming…"></div>' +
      '<div class="modal-actions">' +
        (isNew ? '' : '<button class="btn danger" data-action="delete-week" data-id="' + x.id + '">' + icon('trash') + 'Remove</button>') +
        '<span class="spacer"></span>' +
        '<button class="btn" data-action="close">Cancel</button>' +
        '<button class="btn primary" data-action="save-week" data-id="' + (x.id || '') + '">' + (isNew ? 'Add' : 'Save') + '</button>' +
      '</div>');
  }
  function readWeekForm(id) {
    var x = id ? state.schedule.filter(function (w) { return w.id === id; })[0] : null;
    if (!x) { x = { id: uid(), season: state.season }; state.schedule.push(x); }
    x.week = int($('#w-week').value, 1, 25);
    x.opponent = $('#w-opp').value.trim();
    x.home = $('#w-where').value === '1';
    x.rank = rankOf($('#w-rank').value);
    x.rivalry = $('#w-riv').checked;
    x.bye = $('#w-bye').checked;
    x.note = $('#w-note').value.trim();
    return x;
  }

  function renderShow() {
    var games = state.games.slice().sort(function (a, b) {
      return (b.season - a.season) || (int(b.week, 0, 99) - int(a.week, 0, 99));
    });
    var html = '<div class="view-head"><h1>The show</h1>' +
      '<div class="actions"><button class="btn primary" data-action="add-game">' + icon('plus') + 'Add a game</button></div>' +
      '<p class="sub">Put in what happened and get a debate-show script out — a host, a hot take and a counter, arguing about your players. Edit it, then copy it into whatever makes your audio, or save it as a PDF.</p></div>';

    html += scheduleCard();
    html += rivalsCard();

    if (!games.length) {
      return html + '<div class="card"><div class="empty"><b>No games yet</b>Add one and the script writes itself from the score, the stats and who played well.</div>' +
        '<div class="modal-actions" style="justify-content:center;margin-top:0"><button class="btn primary" data-action="add-game">' + icon('plus') + 'Add a game</button></div></div>';
    }

    html += '<div class="card"><div class="list">';
    games.forEach(function (g) {
      var perf = (g.performances || []).filter(function (p) { return p.name; });
      var good = perf.filter(function (p) { return p.verdict === 'standout'; }).length;
      var bad = perf.filter(function (p) { return p.verdict === 'struggled'; }).length;
      var sub = ['Week ' + (g.week || 1)];
      if (good) sub.push(good + ' stood out');
      if (bad) sub.push(bad + ' struggled');
      var ups = upsetOf(g);
      if (ups) sub.push(ups.kind === 'win' ? 'upset win' : 'upset loss');
      if (scriptEdited(g)) sub.push('script edited');
      html += '<div class="item game-row">' +
        '<span class="chip ' + (g.result === 'W' ? 'good' : g.result === 'L' ? 'crit' : 'outline') + '">' + (g.result || 'W') + '</span>' +
        '<span class="who"><b>' + esc(gameLabel(g)) + '</b><span>' + esc(sub.join(' · ')) + '</span></span>' +
        '<span class="meta">' +
          '<button class="btn small" data-action="edit-game" data-id="' + g.id + '">Edit</button>' +
          '<button class="btn small primary" data-action="script" data-id="' + g.id + '">' + icon('mic') + 'Script</button>' +
        '</span>' +
      '</div>';
    });
    html += '</div></div>';
    return html;
  }

  /* A game can start from a schedule row, which is where the opponent, the
     venue and their ranking were already typed in once. */
  function gameModal(g, slot) {
    var isNew = !g;
    g = g || {
      id: '', season: state.season,
      week: slot ? int(slot.week, 1, 25) : (state.games.filter(function (x) { return x.season === state.season; }).length + 1),
      opponent: slot ? slot.opponent : '', home: slot ? !!slot.home : true,
      rankAgainst: slot ? rankOf(slot.rank) : '',
      result: 'W', scoreFor: '', scoreAgainst: '',
      yardsFor: '', yardsAgainst: '', toFor: '', toAgainst: '', thirdDown: '', penalties: '',
      performances: [], notes: '', script: ''
    };
    var perf = (g.performances || []).slice();
    while (perf.length < 3) perf.push({ name: '', pos: '', line: '', verdict: 'standout' });
    var bx = boxOf(g);

    var rosterNames = namedPlayers().sort(byOvr).map(function (p) { return p.name; });

    openModal('<h2>' + (isNew ? 'Add a game' : 'Edit the game') + '</h2>' +
      '<div class="row">' +
        '<div class="field"><label for="g-opp">Opponent</label><input type="text" id="g-opp" value="' + esc(g.opponent) + '" placeholder="Kansas State"></div>' +
        '<div class="field"><label for="g-where">Where</label><select id="g-where"><option value="1"' + (g.home ? ' selected' : '') + '>Home</option><option value="0"' + (g.home ? '' : ' selected') + '>Away</option></select></div>' +
        '<div class="field"><label for="g-week">Week</label><input type="number" id="g-week" value="' + int(g.week, 1, 25) + '" min="1" max="25"></div>' +
      '</div>' +
      '<div class="row">' +
        '<div class="field"><label for="g-result">Result</label><select id="g-result">' + options([['W', 'Win'], ['L', 'Loss'], ['T', 'Tie']], g.result, function (x) { return x[1]; }, function (x) { return x[0]; }) + '</select></div>' +
        '<div class="field"><label for="g-sf">Our points</label><input type="number" id="g-sf" value="' + (g.scoreFor === '' ? '' : int(g.scoreFor, 0, 999)) + '" min="0" max="999"></div>' +
        '<div class="field"><label for="g-sa">Their points</label><input type="number" id="g-sa" value="' + (g.scoreAgainst === '' ? '' : int(g.scoreAgainst, 0, 999)) + '" min="0" max="999"></div>' +
      '</div>' +
      '<div class="row">' +
        '<div class="field"><label for="g-rk">Our rank</label><input type="number" inputmode="numeric" id="g-rk" value="' + esc(rankOf(g.rankFor)) + '" min="1" max="25" placeholder="Unranked"></div>' +
        '<div class="field"><label for="g-rka">Their rank</label><input type="number" inputmode="numeric" id="g-rka" value="' + esc(rankOf(g.rankAgainst)) + '" min="1" max="25" placeholder="Unranked"><div class="help">Top 25 going into the game. Blank is unranked.</div></div>' +
      '</div>' +

      '<div class="side-title">Who to talk about</div>' +
      '<datalist id="rosterNames">' + rosterNames.map(function (n) { return '<option value="' + esc(n) + '">'; }).join('') + '</datalist>' +
      '<div id="perfRows">' + perf.map(function (p, i) { return perfRow(p, i); }).join('') + '</div>' +
      '<button class="btn small" data-action="add-perf" style="margin-top:6px">' + icon('plus') + 'Another player</button>' +

      '<details class="more"' + (boxHasAny(bx) ? ' open' : '') + '><summary>Team stats — optional, each one becomes part of the argument</summary>' +
        /* laid out like the game's own team-stats screen, so it can be
           copied straight across: one row per stat, us then them */
        '<div class="box-grid">' +
          '<span></span><span class="box-head">Us</span><span class="box-head">Them</span>' +
          boxRow('Rushing yards', boxNum('g-rf', bx.rushFor, 'Our rushing yards'), boxNum('g-ra', bx.rushAgainst, 'Their rushing yards')) +
          boxRow('Passing yards', boxNum('g-pf', bx.passFor, 'Our passing yards'), boxNum('g-pa', bx.passAgainst, 'Their passing yards')) +
          boxRow('Total yards', boxNum('g-yf', blankInt(g.yardsFor, -200, 1500), 'Our total yards', yardsHint(bx.rushFor, bx.passFor)),
                                boxNum('g-ya', blankInt(g.yardsAgainst, -200, 1500), 'Their total yards', yardsHint(bx.rushAgainst, bx.passAgainst))) +
          boxRow('Turnovers', boxNum('g-tof', bx.toFor, 'Turnovers we gave away'), boxNum('g-toa', bx.toAgainst, 'Turnovers they gave away')) +
          boxRow('Third downs', boxPair('g-3f', bx.thirdFor, 'g-3fa', bx.thirdForAtt, 'of', 'Our third downs'),
                                boxPair('g-3a', bx.thirdAgainst, 'g-3aa', bx.thirdAgainstAtt, 'of', 'Their third downs')) +
          boxRow('Fourth downs', boxPair('g-4f', bx.fourthFor, 'g-4fa', bx.fourthForAtt, 'of', 'Our fourth downs'),
                                 boxPair('g-4a', bx.fourthAgainst, 'g-4aa', bx.fourthAgainstAtt, 'of', 'Their fourth downs')) +
          boxRow('Penalties', boxPair('g-pnf', bx.penFor, 'g-pnfy', bx.penForYds, 'for', 'Our penalties'),
                              boxPair('g-pna', bx.penAgainst, 'g-pnay', bx.penAgainstYds, 'for', 'Their penalties')) +
          boxRow('Touchdowns', boxNum('g-tdf', bx.tdFor, 'Our touchdowns'), boxNum('g-tda', bx.tdAgainst, 'Their touchdowns')) +
          boxRow('Field goals', boxNum('g-fgf', bx.fgFor, 'Our field goals'), boxNum('g-fga', bx.fgAgainst, 'Their field goals')) +
          boxRow('Red zone', boxPair('g-rzf', bx.rzFor, 'g-rzfa', bx.rzForAtt, 'of', 'Our red zone'),
                             boxPair('g-rza', bx.rzAgainst, 'g-rzaa', bx.rzAgainstAtt, 'of', 'Their red zone')) +
          boxRow('Run / pass plays', boxNum('g-ratt', bx.rushAttFor, 'Our rushing attempts'), boxNum('g-patt', bx.passAttFor, 'Our pass attempts')) +
          boxRow('Defense / ST TDs', boxNum('g-dtf', bx.defTdFor, 'Our defensive or return touchdowns'), boxNum('g-dta', bx.defTdAgainst, 'Their defensive or return touchdowns')) +
        '</div>' +
        '<div class="box-help">Downs are converted of tried (7 of 14). Penalties are flags for yards (8 for 65). Total yards fills itself in from rushing and passing. Leave anything blank you do not have.</div>' +
        '<div class="field"><label for="g-notes">Anything else worth a mention</label><input type="text" id="g-notes" value="' + esc(g.notes) + '" placeholder="Injury, weather, a wild finish…"></div>' +
      '</details>' +

      /* The staff. None of this is in a box score, and all of it is what
         people actually argue about on a Monday. */
      '<details class="more"' + (g.bigPlay || g.injury ? ' open' : '') + '><summary>Moments — what swung it</summary>' +
        '<div class="field"><label for="g-big">The play that won it</label><input type="text" id="g-big" value="' + esc(g.bigPlay || '') + '" placeholder="Pick six on the first drive of the third quarter"><div class="help">A pick six, a stop on fourth and one, a returned kick — whatever actually turned the game.</div></div>' +
        '<div class="field"><label for="g-inj">Somebody went down</label><input type="text" id="g-inj" value="' + esc(g.injury || '') + '" placeholder="Carty went out in the second quarter"><div class="help">Name him and the panel works out who picked up the slack from who actually played well.</div></div>' +
      '</details>' +

      '<details class="more"' + (g.qbChange || g.blownLead || g.clockBlame || g.flat || g.badCall || g.coachQuote ? ' open' : '') + '><summary>The staff — what the sideline got wrong</summary>' +
        '<label class="check"><input type="checkbox" id="g-qbc"' + (g.qbChange ? ' checked' : '') + '> Changed quarterbacks</label>' +
        '<label class="check"><input type="checkbox" id="g-lead"' + (g.blownLead ? ' checked' : '') + '> Had the lead and lost it</label>' +
        '<label class="check"><input type="checkbox" id="g-clock"' + (g.clockBlame ? ' checked' : '') + '> Clock management hurt them</label>' +
        '<label class="check"><input type="checkbox" id="g-flat"' + (g.flat ? ' checked' : '') + '> Came out flat</label>' +
        '<div class="field"><label for="g-call">The call that cost them</label><input type="text" id="g-call" value="' + esc(g.badCall || '') + '" placeholder="Threw it on 3rd and 1 from the 8"><div class="help">The panel will bring it up, argue about it, and say what should happen next.</div></div>' +
        '<div class="field"><label for="g-quote">What the coach said afterwards</label>' +
          '<textarea id="g-quote" rows="2" placeholder="We have to execute better. That’s on me, I have to put them in better positions.">' + esc(g.coachQuote || '') + '</textarea>' +
          '<div class="help">Type the press-conference line, however he said it. The show plays it as a clip in his own voice and holds it up against the numbers.</div></div>' +
        '<div class="field"><label>What he was doing <span style="font-weight:400;color:var(--ink-muted)">— optional</span></label>' +
          '<div class="tag-row">' + COACH_TAGS.map(function (t) {
            var on = (g.coachTags || []).indexOf(t.id) >= 0;
            return '<label class="tag' + (on ? ' on' : '') + '"><input type="checkbox" data-ctag="' + t.id + '"' + (on ? ' checked' : '') + '>' + esc(t.label) + '</label>';
          }).join('') + '</div>' +
          '<div class="help">Tick any that apply and the show stops guessing at the tone. Leave them all off and it reads the quote itself.</div></div>' +
      '</details>' +

      '<div class="modal-actions">' +
        (isNew ? '' : '<button class="btn danger" data-action="delete-game" data-id="' + g.id + '">' + icon('trash') + 'Remove</button>') +
        '<span class="spacer"></span>' +
        '<button class="btn" data-action="close">Cancel</button>' +
        '<button class="btn primary" data-action="save-game" data-id="' + (g.id || '') + '">' + (isNew ? 'Add and write it' : 'Save') + '</button>' +
      '</div>');
  }

  function boxRow(label, us, them) {
    return '<span class="box-label">' + label + '</span>' + us + them;
  }
  function boxNum(id, v, aria, hint) {
    return '<input type="number" inputmode="numeric" id="' + id + '" value="' + esc(v) + '" aria-label="' + esc(aria) + '"' +
      (hint ? ' placeholder="' + esc(hint) + '"' : '') + '>';
  }
  function boxPair(id1, v1, id2, v2, word, aria) {
    return '<span class="box-pair">' + boxNum(id1, v1, aria + (word === 'of' ? ' converted' : '')) +
      '<span>' + word + '</span>' + boxNum(id2, v2, aria + (word === 'of' ? ' tried' : ' yards')) + '</span>';
  }
  function yardsHint(rush, pass) { return rush !== '' && pass !== '' ? String(rush + pass) : ''; }

  function perfRow(p, i) {
    return '<div class="perf-row">' +
      '<input type="text" list="rosterNames" data-perf="name" data-i="' + i + '" value="' + esc(p.name) + '" placeholder="Player">' +
      '<input type="text" data-perf="line" data-i="' + i + '" value="' + esc(p.line) + '" placeholder="24 of 31, 312 yards, 3 TD">' +
      '<select data-perf="verdict" data-i="' + i + '">' + options(VERDICTS, p.verdict || 'standout', function (v) { return v.label; }, function (v) { return v.id; }) + '</select>' +
    '</div>';
  }

  function readGameForm(id) {
    var g = id ? state.games.filter(function (x) { return x.id === id; })[0] : null;
    if (!g) { g = { id: uid(), season: state.season, script: '' }; state.games.push(g); }
    g.opponent = $('#g-opp').value.trim();
    g.home = $('#g-where').value === '1';
    g.week = int($('#g-week').value, 1, 25);
    g.result = $('#g-result').value;
    g.scoreFor = int($('#g-sf').value, 0, 999);
    g.scoreAgainst = int($('#g-sa').value, 0, 999);
    g.rankFor = rankOf($('#g-rk').value);
    g.rankAgainst = rankOf($('#g-rka').value);
    var ids = {
      defTdFor: 'g-dtf', defTdAgainst: 'g-dta',
      tdFor: 'g-tdf', tdAgainst: 'g-tda', fgFor: 'g-fgf', fgAgainst: 'g-fga',
      rzFor: 'g-rzf', rzForAtt: 'g-rzfa', rzAgainst: 'g-rza', rzAgainstAtt: 'g-rzaa',
      rushAttFor: 'g-ratt', passAttFor: 'g-patt',
      rushFor: 'g-rf', rushAgainst: 'g-ra', passFor: 'g-pf', passAgainst: 'g-pa', yardsFor: 'g-yf', yardsAgainst: 'g-ya',
      toFor: 'g-tof', toAgainst: 'g-toa', thirdFor: 'g-3f', thirdForAtt: 'g-3fa', thirdAgainst: 'g-3a', thirdAgainstAtt: 'g-3aa',
      fourthFor: 'g-4f', fourthForAtt: 'g-4fa', fourthAgainst: 'g-4a', fourthAgainstAtt: 'g-4aa',
      penFor: 'g-pnf', penForYds: 'g-pnfy', penAgainst: 'g-pna', penAgainstYds: 'g-pnay'
    };
    BOX.forEach(function (f) { g[f[0]] = blankInt($('#' + ids[f[0]]).value, f[1], f[2]); });
    /* the game's own total is rushing plus passing, so when both are there
       they win over a typo in the total */
    if (g.rushFor !== '' && g.passFor !== '') g.yardsFor = g.rushFor + g.passFor;
    if (g.rushAgainst !== '' && g.passAgainst !== '') g.yardsAgainst = g.rushAgainst + g.passAgainst;
    /* converted can never be more than tried */
    [['thirdFor', 'thirdForAtt'], ['thirdAgainst', 'thirdAgainstAtt'], ['fourthFor', 'fourthForAtt'], ['fourthAgainst', 'fourthAgainstAtt']].forEach(function (k) {
      if (g[k[0]] !== '' && g[k[1]] !== '' && g[k[1]] < g[k[0]]) g[k[1]] = g[k[0]];
    });
    /* the old free-text versions are now read into the boxes above, so they
       go, or a cleared box would come back from the text */
    g.thirdDown = '';
    g.penalties = '';
    g.notes = $('#g-notes').value.trim();
    g.qbChange = $('#g-qbc').checked;
    g.blownLead = $('#g-lead').checked;
    g.clockBlame = $('#g-clock').checked;
    g.flat = $('#g-flat').checked;
    g.badCall = $('#g-call').value.trim();
    g.coachQuote = $('#g-quote').value.trim();
    g.coachTags = Array.prototype.filter.call($$('[data-ctag]'), function (el) { return el.checked; })
      .map(function (el) { return el.getAttribute('data-ctag'); });
    g.bigPlay = $('#g-big').value.trim();
    g.injury = $('#g-inj').value.trim();

    var rows = {};
    $$('[data-perf]').forEach(function (el) {
      var i = el.getAttribute('data-i');
      rows[i] = rows[i] || { name: '', line: '', verdict: 'standout', pos: '' };
      rows[i][el.getAttribute('data-perf')] = el.value.trim();
    });
    g.performances = Object.keys(rows).map(function (k) { return rows[k]; })
      .filter(function (p) { return p.name; })
      .map(function (p) {
        /* fill the position in from the roster so the script can say
           "at quarterback" without anyone typing it twice */
        var hit = state.players.filter(function (x) { return x.name.toLowerCase() === p.name.toLowerCase(); })[0];
        if (hit) p.pos = hit.pos;
        return p;
      });
    return g;
  }

  /* ---------- the brief ----------
     Everything the built-in writer knows about a game, as facts rather than
     sentences: the grades, the combinations that cap them, the charges
     against the staff and their fixes, what swung it, what the coach said
     and what it means, the series, the schedule, last week's calls. The
     local writer turns this into dialogue from its own line banks. Handing
     the same thing to a model instead is the only way to get an episode
     that was actually written this week rather than assembled from mine.

     It is facts only. No dialogue, no adjectives it did not earn -- if a
     number is not in here, nobody can say it. */
  function showBrief(g) {
    var cast = showCfg();
    var S = quarterScale();
    var bx = boxOf(g);
    var ctx = seasonContext(g);
    var sch = scheduleCtx(g);
    var ser = seriesFacts(g.opponent, g);
    var sp = seasonPlayers(g);
    var perf = (g.performances || []).filter(function (p) { return p.name; });
    var cCase = coachCase(bx, g, S, perf, state.school.name || 'the team', g.opponent || 'the opponent');
    var said = readCoach(g, bx, S, cCase, state.school.name || 'the team', g.opponent || 'the opponent', perf);
    var sw = swings(bx, g, S, perf, state.school.name || 'the team', g.opponent || 'the opponent');
    var nmu = nextManUp(g, perf.map(function (p) { return { name: p.name, verdict: p.verdict, raw: p }; }), S);
    var n = computeNeeds();
    var rec = callRecord(g);
    var graded = ctx.last ? gradeCalls(ctx.last, g, state.school.name || 'the team') : null;
    var calls = callsFor(g, state.school.name || 'the team', sch.next ? sch.next.opponent : '');

    return {
      show: { title: cast.title, energy: ['', 'film room, calm and measured', 'studio, lively', 'game day, loud'][cast.hype], length: cast.length },
      cast: ['host', 'player', 'analyst', 'insider'].map(function (r) {
        return { role: r, label: speakerLabel(cast[r]), name: cast[r], is: personaOf(cast, r).style, background: personaOf(cast, r).bio.join(' ') };
      }).concat(g.coachQuote ? [{ role: 'coach', label: 'COACH', name: 'the head coach', is: 'the head coach, in a post-game clip only' }] : []),
      team: { name: state.school.name, mascot: state.school.mascot, record: recordThrough(g), rank: rankOf(g.rankFor) },
      game: {
        week: int(g.week, 0, 99), season: g.season, opponent: g.opponent, opponentRank: rankOf(g.rankAgainst),
        home: !!g.home, result: g.result, scoreFor: int(g.scoreFor, 0, 999), scoreAgainst: int(g.scoreAgainst, 0, 999),
        margin: gameMargin(g), upset: upsetOf(g), notes: g.notes || '', quarterLength: int(state.quarterLen == null ? 5 : state.quarterLen, 3, 15)
      },
      box: bx,
      boxTable: boxLines(bx),
      players: perf.map(function (p) {
        var G = gradeLine(p, S);
        var key = p.name.trim().toLowerCase();
        var prof = sp.byKey[key];
        return {
          name: p.name, position: sayPos(p.pos), line: p.line, yourVerdict: p.verdict,
          grade: G ? G.overall : null, gradeMeans: G ? G.label : '',
          whatHelped: G ? G.plus : [], whatHurt: G ? G.minus : [],
          combinationsThatCapIt: G ? G.combos : [],
          verdictDisputed: !!(G && G.overall === 0 && p.verdict === 'standout'),
          seasonRole: prof ? roleOf(prof, sp) : '', seasonLine: prof ? seasonLine(prof) : '',
          gamesThisSeason: prof ? prof.games : 0, standoutsThisSeason: prof ? prof.standouts : 0,
          coachNamedHim: !!(said && said.named.some(function (x) { return x.name.toLowerCase() === key; }))
        };
      }),
      staffCase: cCase.map(function (c) { return { what: c.key, charge: c.charge, theDefence: c.defence, theFix: c.fix }; }),
      whatSwungIt: sw.map(function (x) { return { what: x.key, point: x.analyst, answer: x.player }; }),
      injury: nmu ? { said: nmu.text, whoWentDown: nmu.hurt ? nmu.hurt.name : '', whoSteppedIn: nmu.stepped ? nmu.stepped.name : '' } : null,
      coach: said ? { quote: said.quote, meaning: said.hits.map(function (x) { return x.means; }), heldAgainstTheGame: said.checks, contextOnlyHeCanGive: said.facts.map(function (x) { return x.lead + '. ' + x.says; }) } : null,
      season: {
        earlier: ctx.prior.map(function (x) { return 'Week ' + x.week + ' ' + x.result + ' ' + int(x.scoreFor, 0, 999) + '-' + int(x.scoreAgainst, 0, 999) + ' ' + (x.home ? 'vs ' : 'at ') + x.opponent; }),
        streak: ctx.after, averages: ctx.avg, lastYearVsThem: ctx.lastYear ? ctx.lastYear.result + ' ' + int(ctx.lastYear.scoreFor, 0, 999) + '-' + int(ctx.lastYear.scoreAgainst, 0, 999) : ''
      },
      series: ser.games ? { record: ser.record, meetings: ser.games, closeOnes: ser.close, isRivalry: ser.isRivalry, currentRun: ser.run + ' ' + (ser.runBy === 'W' ? 'wins' : 'losses') } : null,
      schedule: sch.next ? { next: sch.next.opponent, nextIsHome: !!sch.next.home, nextRank: rankOf(sch.next.rank), nextIsRivalry: sch.rivalryNext, roadGamesInARow: sch.roadRun, gamesLeft: sch.left, rankedLeft: sch.rankedLeft, byeNext: !!sch.bye } : null,
      lastWeeksCalls: graded ? { analyst: graded.analyst, player: graded.player, seasonRecord: rec } : null,
      callsToMakeThisWeek: { analyst: calls.analyst.text, player: calls.player.text },
      recruiting: cast.useInsider ? {
        scholarshipsOpen: n.totals.open,
        biggestHoles: n.rows.filter(function (r) { return r.need > 0; }).sort(function (a, b) { return b.need - a.need; }).slice(0, 3).map(function (r) { return r.need + ' at ' + r.group.name.toLowerCase(); }),
        topTarget: (function () {
          var b = state.recruits.filter(function (r) { return (r.type || 'hs') === 'hs' && r.status === 'board' && r.name; }).sort(byStars)[0];
          return b ? { stars: b.stars, position: sayPos(b.pos), from: b.state ? (STATE_NAMES[b.state] || b.state) : '', yourStanding: b.standing || '' } : null;
        })(),
        inThePortal: state.players.filter(function (p) { return p.exit === 'portal'; }).map(function (p) { return p.name; }).filter(Boolean)
      } : null
    };
  }

  /* A script is edited only if it differs from the one generated for it.
     Before this was tracked, a generated script looked exactly like a
     reworded one: every game said "script edited", and changing the score
     reopened the old script. Games saved before carry no scriptAuto, so they
     count as edited and are never overwritten. */
  function scriptEdited(g) { return !!g.script && g.script !== g.scriptAuto; }
  function writeScript(g) { g.script = g.scriptAuto = buildScript(g); }

  function scriptModal(id) {
    var g = state.games.filter(function (x) { return x.id === id; })[0];
    if (!g) return;
    if (!g.script) writeScript(g);
    /* reopening or rewriting the script makes a voicing in flight stale */
    cancelVoicing();
    cancelWriting();
    openModal('<h2>' + esc(gameLabel(g)) + '</h2>' +
      '<p style="color:var(--ink-2);font-size:var(--t-small);margin-bottom:10px">Edit anything. <b>Voice it</b> reads it aloud with the whole cast. <b>Copy</b> gives you the plain text.</p>' +
      '<textarea id="scriptBox" class="script-box" spellcheck="false" data-id="' + g.id + '">' + esc(g.script) + '</textarea>' +
      hypeSlider(g) +
      '<div id="voiceArea" class="voice-area" data-id="' + g.id + '"></div>' +
      '<div class="modal-actions">' +
        '<button class="btn" data-action="fix-result" data-id="' + g.id + '">Fix the result</button>' +
        '<button class="btn" data-action="rewrite-script" data-id="' + g.id + '">Rewrite from the stats</button>' +
        (window.WarRoomVoice && showCfg().writeModel
          ? '<button class="btn" data-action="write-script" data-id="' + g.id + '">' + icon('spin') + 'Write it with Gemini</button>'
          : '') +
        '<span class="spacer"></span>' +
        '<button class="btn" data-action="close">Close</button>' +
        '<button class="btn" data-action="print-script" data-id="' + g.id + '">Save as PDF</button>' +
        '<button class="btn" data-action="copy-script" data-id="' + g.id + '">Copy</button>' +
        (window.WarRoomVoice ? '<button class="btn primary" data-action="voice-script" data-id="' + g.id + '">' + icon('mic') + 'Voice it</button>' : '') +
      '</div>');
    /* Audio already made this session for exactly this script and cast is
       shown again rather than paid for twice. */
    var hit = voiceCache[g.id];
    if (hit && hit.hash === voiceHash(g)) showVoiced(g, hit);
  }

  var HYPE_NAMES = ['', 'Film room', 'Studio', 'Game day'];
  var HYPE_HELP = ['', 'Calm and measured. Nobody shouts.', 'A lively studio debate.', 'Loud sports TV. Big reactions.'];
  var LENGTHS = [
    { id: 'quick', label: 'Quick hit', help: 'The result, the numbers and the stickers. Three or four minutes.' },
    { id: 'standard', label: 'Standard', help: 'The whole show, start to finish. Around ten minutes.' },
    { id: 'full', label: 'Full show', help: 'Every player you typed in, every number worth arguing about, and the arguments run on. Fifteen minutes on a filled-in stat line, and it grows with what you give it.' }
  ];
  function hypeSlider(g) {
    var c = showCfg(), h = c.hype;
    return '<div class="hype-row">' +
      '<label for="hype">Energy</label>' +
      '<input type="range" id="hype" min="1" max="3" step="1" value="' + h + '" data-id="' + g.id + '" aria-valuetext="' + HYPE_NAMES[h] + '">' +
      '<span class="hype-name"><b id="hypeName">' + HYPE_NAMES[h] + '</b> <span id="hypeHelp">' + HYPE_HELP[h] + '</span></span>' +
    '</div>' +
    '<div class="hype-row">' +
      '<label for="showlen">Length</label>' +
      '<select id="showlen" data-id="' + g.id + '">' + options(LENGTHS, c.length, function (x) { return x.label; }, function (x) { return x.id; }) + '</select>' +
      '<span class="hype-name" id="lenHelp">' + esc((LENGTHS.filter(function (x) { return x.id === c.length; })[0] || LENGTHS[1]).help) + '</span>' +
    '</div>';
  }
  /* The slider sets both halves of it: how the script sells a performance,
     and how the voices deliver it. A script nobody has edited is rewritten
     to match; an edited one is kept, and only the delivery changes. */
  /* Both controls do the same two things: change how the script is written,
     and change how it is voiced. */
  function setShowOpt(id, patch, note) {
    state.show = Object.assign({}, state.show || {}, patch);
    var g = state.games.filter(function (x) { return x.id === id; })[0];
    var box = $('#scriptBox');
    if (g && box) {
      if (box.value !== g.script) saveScriptBox(id);
      if (!scriptEdited(g)) { writeScript(g); box.value = g.script; toast(note + '. Script rewritten to match.'); }
      else toast(note + '. Your edited script stays; rewrite from the stats to use it.');
    }
    save();
  }

  /* Hands the facts to a model and puts what comes back in the box. The
     producer notes are re-attached locally afterwards, so the raw numbers
     are still there to check the episode against -- and so nothing anybody
     made up can quietly become a fact. */
  var writeJob = null;
  function writeWithGemini(id) {
    var g = saveScriptBox(id);
    var V = window.WarRoomVoice;
    var a = voiceArea(id);
    if (!g || !V || !a || writeJob) return;
    var c = showCfg();
    var key = V.getKey();
    if (!key) {
      a.innerHTML = '<div class="banner">Writing needs the same Gemini API key as the voices. Add one in Settings → The show.' +
        '<div style="margin-top:8px"><button class="btn small primary" data-view="settings">Add a key in Settings</button></div></div>';
      return;
    }
    var ctrl = new AbortController();
    var wroteShort = null;
    writeJob = { ctrl: ctrl, id: id };
    a.innerHTML = '<div class="voice-progress"><b>Writing the episode</b><div class="meter"><i style="width:40%"></i></div>' +
      '<button class="btn small" data-action="write-cancel">Stop</button></div>';
    V.writeShow({
      brief: showBrief(g), key: key, model: c.writeModel, signal: ctrl.signal,
      onProgress: function (p) {
        if (p.shortBy) { wroteShort = p; return; }
        var area = voiceArea(id);
        if (area && p.waiting) area.innerHTML = '<div class="voice-progress"><b>Google asked us to slow down — waiting ' + p.waiting + 's</b><div class="meter"><i style="width:40%"></i></div><button class="btn small" data-action="write-cancel">Stop</button></div>';
      }
    }).then(function (text) {
      var notes = (g.script || '').split('PRODUCER NOTES');
      var local = buildScript(g).split('============================================================');
      var tail = local.length > 1 ? '\n\n============================================================' + local.slice(-2).join('============================================================') : '';
      g.script = g.scriptAuto = text.trim() + tail;
      save();
      var box = $('#scriptBox');
      if (box && box.getAttribute('data-id') === String(id)) box.value = g.script;
      var area = voiceArea(id);
      if (area) area.innerHTML = '<p class="help">Written by ' + esc(c.writeModel) + '. Read it before you voice it — everything in it should be in the producer notes at the bottom.</p>' +
        (wroteShort ? '<p class="help">It came in at ' + wroteShort.shortBy + ' lines where the ' + esc((LENGTHS.filter(function (L) { return L.id === c.length; })[0] || LENGTHS[1]).label) + ' setting asks for about ' + wroteShort.wanted +
          '. It is a complete show, just a shorter one — writing it again often gets a longer one, or the built-in writer will always go the full distance.</p>' : '');
      toast('Written. Have a read before voicing.');
    }).catch(function (err) {
      var area = voiceArea(id);
      if (!area) return;
      if (err && err.name === 'AbortError') { area.innerHTML = '<p class="help">Stopped.</p>'; return; }
      /* A short script is a refusal you can act on: the same model will
         usually get it right second time, and what did come back is not
         worthless. Both are one tap rather than a retype. */
      if (err && err.shortScript) {
        shortScript = { id: String(id), text: err.shortScript };
        area.innerHTML = '<div class="banner crit">' + esc(err.message) + '</div>' +
          '<div style="margin-top:8px;display:flex;gap:8px;flex-wrap:wrap">' +
            '<button class="btn small primary" data-action="write-script" data-id="' + esc(String(id)) + '">Write it again</button>' +
            '<button class="btn small" data-action="use-short" data-id="' + esc(String(id)) + '">Keep what came back</button>' +
          '</div>';
        return;
      }
      area.innerHTML = '<div class="banner crit">' + esc((err && err.message) || 'Writing failed.') + '</div>';
    }).then(function () {
      if (writeJob && writeJob.ctrl === ctrl) writeJob = null;
    });
  }
  function cancelWriting() { if (writeJob) { writeJob.ctrl.abort(); writeJob = null; } }

  /* What the last short attempt produced, so "Keep what came back" has
     something to keep. One at a time; it is replaced by the next attempt. */
  var shortScript = null;
  function keepShortScript(id) {
    if (!shortScript || shortScript.id !== String(id)) return;
    var g = state.games.filter(function (x) { return x.id === id; })[0];
    if (!g) return;
    g.script = g.scriptAuto = shortScript.text.trim();
    shortScript = null;
    save();
    var box = $('#scriptBox');
    if (box && box.getAttribute('data-id') === String(id)) box.value = g.script;
    var area = voiceArea(id);
    if (area) area.innerHTML = '<p class="help">Kept. It is short — read it before you voice it.</p>';
  }

  /* ---------- Voice it ---------- */

  var voiceJob = null;     /* { ctrl, id } while a script is being voiced */
  var voiceCache = {};     /* game id -> the last audio made for it this session */

  function cancelVoicing() {
    if (voiceJob) { voiceJob.ctrl.abort(); voiceJob = null; }
  }

  function voiceHash(g) {
    var c = showCfg();
    return hashStr(g.script + '|' + JSON.stringify(c.voices) + '|' + c.model + '|' + c.host + c.player + c.analyst + c.insider + '|' + c.hype);
  }

  /* Only write into the dialog if it is still the dialog for this game. */
  function voiceArea(id) {
    var a = $('#voiceArea');
    return a && a.getAttribute('data-id') === id ? a : null;
  }

  function showVoiced(g, hit) {
    var a = voiceArea(g.id);
    if (!a) return;
    var mins = Math.floor(hit.seconds / 60), secs = Math.round(hit.seconds % 60);
    var file = (showCfg().title + '-week-' + (g.week || 1) + '-' + (g.opponent || 'game'))
      .toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') + '.' + (hit.ext || 'wav');
    a.innerHTML = '<div class="voice-done">' +
      '<audio controls preload="auto" src="' + hit.url + '"></audio>' +
      '<div class="voice-meta"><span class="num">' + mins + ':' + (secs < 10 ? '0' : '') + secs + '</span> · ' + hit.requests + ' ' + plural(hit.requests, 'part') + ' stitched</div>' +
      '<a class="btn small" href="' + hit.url + '" download="' + esc(file) + '">' + icon('download') + 'Save ' + (hit.ext === 'mp3' ? 'MP3' : 'audio') + '</a>' +
    '</div>';
  }

  function voiceIt(id) {
    var g = saveScriptBox(id);
    var V = window.WarRoomVoice;
    var a = voiceArea(id);
    if (!g || !V || !a) return;
    if (voiceJob) return;

    var key = V.getKey();
    if (!key) {
      a.innerHTML = '<div class="banner">Voicing needs a Gemini API key. It takes a minute to make one in Google AI Studio, and it stays in this browser.' +
        '<div style="margin-top:8px"><button class="btn small primary" data-view="settings">Add a key in Settings</button></div></div>';
      return;
    }

    var c = showCfg();
    var voices = {}, styles = {};
    var role = function (name, voice, style) { var L = speakerLabel(name); voices[L] = voice; styles[L] = style; };
    ['host', 'player', 'analyst', 'insider'].forEach(function (r) { role(c[r], c.voices[r], personaOf(c, r).style); });
    voices.COACH = c.coachVoice;
    styles.COACH = 'a head coach at a post-game press conference, tired, measured, picking his words carefully';

    var ctrl = new AbortController();
    voiceJob = { ctrl: ctrl, id: id };
    var progress = function (p) {
      var area = voiceArea(id);
      if (!area) return;
      var pct = p.total ? Math.round(p.done / p.total * 100) : 0;
      area.innerHTML = '<div class="voice-progress">' +
        '<b>' + (p.waiting ? 'Google asked us to slow down — waiting ' + p.waiting + 's' : p.done >= p.total ? 'Stitching it together' : 'Voicing part ' + (p.done + 1) + ' of ' + p.total) + '</b>' +
        (p.resumed ? '<div class="help">Picking up where it stopped — ' + p.resumed + ' ' + plural(p.resumed, 'part') + ' already voiced, and not paid for twice.</div>' : '') +
        '<div class="meter"><i style="width:' + pct + '%"></i></div>' +
        /* A free key is allowed a few requests a minute and a show is
           twenty-odd, so the wait is the normal case and worth saying out
           loud. People cancel a thing that looks stuck. */
        (p.waiting && p.status === 429
          ? '<div class="help">A free key only gets a few requests a minute. The rest of the show will go at that pace — leave it running.</div>'
          : p.total > 8 && p.done < p.total ? '<div class="help">' + p.total + ' parts to voice. Leave it running; it waits whenever Google asks it to.</div>' : '') +
        '<button class="btn small" data-action="voice-cancel">Stop</button>' +
      '</div>';
    };
    progress({ done: 0, total: 0 });

    V.voiceScript({
      script: g.script, key: key, model: c.model,
      voices: voices, styles: styles, fallbackVoice: c.voices.host, show: c.title, hype: c.hype,
      signal: ctrl.signal, onProgress: progress
    }).then(function (wav) {
      if (ctrl.signal.aborted) throw Object.assign(new Error('Cancelled.'), { name: 'AbortError' });
      var area = voiceArea(id);
      if (area) area.innerHTML = '<div class="voice-progress"><b>Making the MP3</b><div class="meter"><i style="width:100%"></i></div></div>';
      /* the MP3 is what gets saved and shared; the WAV stays as a fallback
         so a failed encode never costs the voicing that was paid for */
      return V.toMp3(wav).then(function (mp3) { return { audio: mp3, wav: wav, ext: 'mp3' }; },
                              function () { return { audio: wav, wav: wav, ext: 'wav' }; });
    }).then(function (res) {
      if (ctrl.signal.aborted) throw Object.assign(new Error('Cancelled.'), { name: 'AbortError' });
      var old = voiceCache[id];
      if (old) URL.revokeObjectURL(old.url);
      var hit = { hash: voiceHash(g), url: URL.createObjectURL(res.audio.blob), seconds: res.wav.seconds, requests: res.wav.requests, ext: res.ext };
      voiceCache[id] = hit;
      showVoiced(g, hit);
      toast('Voiced. Press play.');
    }).catch(function (err) {
      var area = voiceArea(id);
      if (!area) return;
      /* Whatever was finished is kept. Saying so is the difference between
         waiting out a rate limit and starting the whole show again. */
      var done = V.heldParts({ script: g.script, model: c.model, voices: voices, styles: styles, fallbackVoice: c.voices.host, show: c.title, hype: c.hype });
      var pickUp = done ? '<p class="help">' + done + ' ' + plural(done, 'part') + ' ' + (done === 1 ? 'is' : 'are') + ' already voiced. Press Voice it again and it carries on from there.</p>' : '';
      if (err && err.name === 'AbortError') { area.innerHTML = '<p class="help">Stopped.</p>' + pickUp; return; }
      area.innerHTML = '<div class="banner crit">' + esc((err && err.message) || 'Voicing failed.') + '</div>' + pickUp;
    }).then(function () {
      if (voiceJob && voiceJob.ctrl === ctrl) voiceJob = null;
    });
  }

  /* navigator.clipboard needs a secure origin and is not there on a plain
     http LAN address, so fall back to the old selection trick rather than
     silently doing nothing. */
  function copyScript(id) {
    var g = saveScriptBox(id);
    if (!g) return;
    var done = function () { toast('Script copied. Paste it into your AI.'); };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(g.script).then(done, function () { legacyCopy(g.script, done); });
    } else {
      legacyCopy(g.script, done);
    }
  }
  function legacyCopy(text, done) {
    var box = $('#scriptBox');
    if (box) {
      box.focus();
      box.select();
      try {
        if (document.execCommand('copy')) { done(); return; }
      } catch (e) {}
    }
    toast('Could not copy — select the text and copy it by hand.');
  }

  function printScript(id) {
    var g = saveScriptBox(id);
    if (!g) return;
    var area = $('#printArea');
    area.textContent = g.script;
    /* Chromium will not paint a print job for content added in the same tick */
    setTimeout(function () { window.print(); }, 60);
  }

  function saveScriptBox(id) {
    var box = $('#scriptBox');
    var g = state.games.filter(function (x) { return x.id === id; })[0];
    if (box && g) {
      g.script = box.value;
      save();
      /* the list says which scripts are edited, so it follows the box */
      if (view === 'show') render(true);
    }
    return g;
  }

  function renderSettings() {
    var html = '<div class="view-head"><h1>Settings</h1><p class="sub">Your school, the season, and how many bodies you want at every spot.</p></div>';

    html += '<div class="card"><div class="card-head"><h2>Program</h2></div><div class="row">' +
      '<div class="field"><label for="s-name">School</label><input type="text" id="s-name" value="' + esc(state.school.name) + '" placeholder="Texas"></div>' +
      '<div class="field"><label for="s-mascot">Mascot</label><input type="text" id="s-mascot" value="' + esc(state.school.mascot) + '" placeholder="Longhorns"></div>' +
      '<div class="field"><label for="s-state">State</label><select id="s-state"><option value="">—</option>' + options(STATES, state.school.state || '') + '</select><div class="help">Lets storylines tell an in-state kid from an out-of-state one.</div></div>' +
      '<div class="field"><label for="s-color">Team colour</label><input type="color" id="s-color" value="' + esc(/^#[0-9a-f]{6}$/i.test(state.school.color) ? state.school.color : '#2a78d6') + '"></div>' +
      '<div class="field"><label for="s-season">Season</label><input type="number" id="s-season" value="' + state.season + '" min="1900" max="2999"></div>' +
      '<div class="field"><label for="s-cap">Scholarship limit</label><input type="number" id="s-cap" value="' + state.cap + '" min="1" max="200"></div>' +
    '</div><div class="modal-actions"><button class="btn primary" data-action="save-program">Save program</button></div></div>';

    var sh = showCfg();
    html += '<div class="card"><div class="card-head"><h2>The show</h2><span class="hint">Who is on the panel. Change a name and the next script uses it.</span></div><div class="row">' +
      '<div class="field"><label for="sh-title">Show name</label><input type="text" id="sh-title" value="' + esc(sh.title) + '" placeholder="HARD COUNT"></div>' +
      '<div class="field"><label for="sh-host">Host</label><input type="text" id="sh-host" value="' + esc(sh.host) + '"><div class="help">Keeps time, sets the question</div></div>' +
      '<div class="field"><label for="sh-player">The ex-player</label><input type="text" id="sh-player" value="' + esc(sh.player) + '"><div class="help">Argues from having played</div></div>' +
      '<div class="field"><label for="sh-analyst">The analyst</label><input type="text" id="sh-analyst" value="' + esc(sh.analyst) + '"><div class="help">Argues from the evidence</div></div>' +
      '<div class="field"><label for="sh-insider">The insider</label><input type="text" id="sh-insider" value="' + esc(sh.insider) + '"><div class="help">Recruiting news</div></div>' +
    '</div>' +
    '<label class="check"><input type="checkbox" id="sh-useins"' + (sh.useInsider ? ' checked' : '') + '> Include the recruiting segment, built from your own board</label>' +
    '<div class="row"><div class="field"><label for="sh-qlen">Quarter length</label><select id="sh-qlen">' +
      [3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15].map(function (n) { return '<option value="' + n + '"' + (int(state.quarterLen == null ? 5 : state.quarterLen, 3, 15) === n ? ' selected' : '') + '>' + n + ' minutes</option>'; }).join('') +
      '</select><div class="help">What you play in your dynasty. Shorter quarters mean smaller totals, so the panel judges a stat line against a game this length.</div></div></div>' +

    '<div class="side-title">Voices</div>' +
    '<p class="box-help">Each chair is written for the voice in it. Put a woman’s voice on a chair and the default name and background change to match; a name you typed yourself stays.</p>' +
    (window.WarRoomVoice
      ? '<div class="row">' +
          '<div class="field" style="grid-column:1/-1"><label for="sh-key">Gemini API key</label>' +
            '<input type="password" id="sh-key" autocomplete="off" spellcheck="false" value="' + esc(window.WarRoomVoice.getKey()) + '" placeholder="Paste the key from Google AI Studio">' +
            '<div class="help">Create one at aistudio.google.com. It is kept in this browser only and is never put in a backup. In Google Cloud, restrict it to the Generative Language API and to rneholdings.github.io so a leaked copy is useless. Google bills per use — check their pricing.</div></div>' +
          (function () {
            /* the hard-coded lists are a starting guess; once the key has
               been asked, offer what it actually said */
            var found = sh.models || [];
            var voiceList = found.filter(function (m) { return m.speaks; });
            var writeList = found.filter(function (m) { return !m.speaks; });
            var vOpts = voiceList.length ? voiceList : window.WarRoomVoice.MODELS;
            var wOpts = [{ id: '', label: 'Off — use the built-in writer' }].concat(writeList.length ? writeList : window.WarRoomVoice.WRITE_MODELS.filter(function (m) { return m.id; }));
            /* keep a saved choice selectable even if it is not in the list */
            if (sh.model && !vOpts.some(function (m) { return m.id === sh.model; })) vOpts = vOpts.concat([{ id: sh.model, label: sh.model + ' — saved' }]);
            if (sh.writeModel && !wOpts.some(function (m) { return m.id === sh.writeModel; })) wOpts = wOpts.concat([{ id: sh.writeModel, label: sh.writeModel + ' — saved' }]);
            return '<div class="field"><label for="sh-model">Voice model</label><select id="sh-model">' +
                options(vOpts, sh.model, function (m) { return m.label; }, function (m) { return m.id; }) + '</select>' +
                '<div class="help"><button class="btn small" data-action="test-voice">Test the voice</button> ' +
                  '<span id="voiceTest"></span></div></div>' +
              '<div class="field" style="grid-column:1/-1"><label for="sh-write">Who writes the episode</label>' +
                '<select id="sh-write">' + options(wOpts, sh.writeModel, function (m) { return m.label; }, function (m) { return m.id; }) + '</select>' +
                '<div class="help"><button class="btn small" data-action="test-write">Test the writer</button> ' +
                  '<span id="writeTest"></span></div>' +
                '<div class="help">The built-in writer is free, works offline and always says the same thing for the same game. Switching this on sends the facts — the grades, the charges, the coach’s quote, the schedule — to Google and gets a fresh episode written round them, which costs a little per show and comes back different every time. Either way you can edit it before voicing.</div></div>' +
              '<div class="field" style="grid-column:1/-1">' +
                '<button class="btn small" data-action="find-models">' + icon('spin') + 'Check what my key can use</button>' +
                '<span id="modelNote" class="help" style="display:inline-block;margin-left:8px">' +
                  (found.length ? found.length + ' models found on your key. Both lists above are what it offered.' : 'Model names change and differ between keys. If one is rejected, tap this and pick from the list it finds.') +
                '</span></div>';
          })() +

          ['host', 'player', 'analyst', 'insider'].concat(['coach']).map(function (role) {
            var vLabel = role === 'coach' ? 'Your head coach (heard in clips)' : esc(sh[role]);
            var vNow = role === 'coach' ? sh.coachVoice : sh.voices[role];
            return '<div class="field"><label for="sh-v-' + role + '">' + vLabel + '</label><select id="sh-v-' + role + '">' +
              options(window.WarRoomVoice.VOICES, vNow, function (v) { return v.label; }, function (v) { return v.id; }) + '</select></div>';
          }).join('') +
        '</div>' +
        '<p class="help" style="margin:0 0 8px">Voicing sends the script — names, scores, notes — to Google. Everything else in War Room stays on this device.</p>'
      : '') +

    '<div class="modal-actions"><button class="btn primary" data-action="save-show">Save the cast</button></div></div>';

    html += '<div class="card"><div class="card-head"><h2>Targets by position</h2><span class="hint">How many you want on the roster at each spot. Sum: <b id="targetSum">' + sumTargets() + '</b> of ' + state.cap + '.</span></div><div class="targets-grid">';
    GROUPS.forEach(function (g) {
      html += '<div><label for="t-' + g.id + '">' + g.id + ' <span style="font-weight:400;color:var(--ink-muted)">' + esc(g.name) + '</span></label><input type="number" id="t-' + g.id + '" data-target="' + g.id + '" value="' + int(state.targets[g.id], 0, 99) + '" min="0" max="99"></div>';
    });
    html += '</div><div class="modal-actions"><button class="btn primary" data-action="save-targets">Save targets</button><button class="btn" data-action="reset-targets">Reset to defaults</button></div></div>';

    var lastExport = 0;
    try { lastExport = parseInt(localStorage.getItem('warroom.lastExport') || '0', 10) || 0; } catch (e) {}
    var snaps = snapshots();
    html += '<div class="card"><div class="card-head"><h2>Your data</h2><span class="hint">Lives only in this browser. Export before you clear anything.</span></div>' +
      '<p class="box-help">' + (lastExport ? 'Last exported ' + esc(snapLabel({ at: lastExport })) + '.' : 'Never exported.') +
        ' Updates never touch your data, but a browser can clear a site it has not seen in a while (Safari does after about a week), and only an exported file survives that.</p>' +
      '<p class="box-help">Running build <b>' + esc(APP_BUILD) + '</b>. If that is not the newest one, close the app completely and open it again.</p>' +
      (function () {
        /* A browser gives a site a few megabytes and says nothing until it
           runs out. Showing the number means "out of storage" is never the
           first anybody hears of it. */
        var u = storageUsed();
        if (!u.total) return '';
        var pct = Math.round(u.total / u.budget * 100);
        return '<p class="box-help">Using about <b>' + kb(u.total) + '</b> of the few megabytes this browser allows: ' +
          kb(u.live) + ' of program and scripts, ' + kb(u.copies) + ' in ' + u.count + ' ' + plural(u.count, 'automatic copy', 'automatic copies') + '.' +
          (pct >= 70 ? ' <b>That is ' + pct + '% of the room there is.</b> Export a backup, and drop the copies below if you need the space.' : '') + '</p>';
      })() +
      '<div class="side-title">Automatic copies</div>' +
      (snaps.length
        ? '<div class="snap-list">' + snaps.map(function (sn, i) {
            return '<div class="snap-row"><div><b>' + esc(sn.why || 'Copy') + '</b><span>' + esc(snapLabel(sn)) + ' · ' + esc(snapCounts(sn.counts)) + '</span></div>' +
              '<button class="btn small" data-action="restore-snap" data-i="' + i + '">Restore</button></div>';
          }).join('') + '</div>'
        : '<p class="box-help">None yet. One is made before every update, once a day, and before anything that replaces your data.</p>') +
      '<div class="modal-actions" style="margin-top:4px">' +
      '<button class="btn" data-action="export">' + icon('download') + 'Export backup</button>' +
      '<button class="btn" data-action="import">' + icon('upload') + 'Restore backup</button>' +
      '<input type="file" id="importFile" accept="application/json,.json" hidden>' +
      '<button class="btn" data-action="load-sample">Load sample program</button>' +
      '<span class="spacer"></span>' +
      '<button class="btn danger" data-action="wipe">' + icon('trash') + 'Start over</button>' +
    '</div></div>';
    return html;
  }
  function snapLabel(sn) {
    var d = new Date(sn.at || 0);
    var days = Math.floor((Date.now() - d.getTime()) / 86400000);
    var time = d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
    return days <= 0 && new Date().getDate() === d.getDate() ? 'today at ' + time
      : days <= 1 ? 'yesterday at ' + time
      : d.toLocaleDateString([], { month: 'short', day: 'numeric' }) + ' at ' + time;
  }
  function snapCounts(c) {
    c = c || {};
    var n = function (k, one, many) { var v = c[k] || 0; return v + ' ' + (v === 1 ? one : many); };
    return n('players', 'player', 'players') + ', ' + n('recruits', 'recruit', 'recruits') + ', ' + n('games', 'game', 'games');
  }
  function sumTargets() {
    var s = 0;
    GROUPS.forEach(function (g) { s += int(state.targets[g.id], 0, 99); });
    return s;
  }

  /* ---------- modals ---------- */

  function playerModal(p) {
    var isNew = !p;
    p = p || { name: '', pos: 'QB', year: 'FR', rs: false, redshirtNow: false, ovr: '', dev: 'Normal', exit: '', note: '' };
    openModal('<h2>' + (isNew ? 'Add player' : isDepth(p) ? 'Name this player' : 'Edit player') + '</h2>' +
      '<div class="field"><label for="p-name">Name <span style="font-weight:400;color:var(--ink-muted)">— optional</span></label>' +
        '<input type="text" id="p-name" value="' + esc(p.name) + '" placeholder="Leave blank and he is just counted">' +
        '<div class="help">' + (isNew ? 'No name means he counts at his position and never gets talked about.' : 'Clear the name to put him back in the room count.') + '</div></div>' +
      '<div class="row">' +
        '<div class="field"><label for="p-pos">Position</label>' + posSelect('p-pos', p.pos) + '</div>' +
        '<div class="field"><label for="p-year">Year</label><select id="p-year">' + options(YEARS, p.year) + '</select></div>' +
        '<div class="field"><label for="p-ovr">Overall</label><input type="number" id="p-ovr" value="' + (p.ovr || '') + '" min="0" max="99" placeholder="—"></div>' +
        '<div class="field"><label for="p-dev">Dev trait</label><select id="p-dev">' + options(DEVS, p.dev || 'Normal') + '</select></div>' +
      '</div>' +
      '<label class="check"><input type="checkbox" id="p-rs"' + (p.rs ? ' checked' : '') + '> Has used a redshirt (shows as RS)</label>' +
      '<label class="check"><input type="checkbox" id="p-rsnow"' + (p.redshirtNow ? ' checked' : '') + '> Redshirting this season (year does not advance)</label>' +
      '<label class="check"><input type="checkbox" id="p-risk"' + (p.risk ? ' checked' : '') + '> Says he might transfer (still counts until he goes)</label>' +

      '<div class="field"><label for="p-exit">Next season</label><select id="p-exit"' + (p.year === 'SR' ? ' disabled' : '') + '>' + options(EXITS, p.exit || '', function (e) { return e.label; }, function (e) { return e.id; }) + '</select>' + (p.year === 'SR' ? '<div class="help">Seniors graduate. Change the year if the game shows otherwise.</div>' : '<div class="help">Anything but “Returning” frees a scholarship in the count.</div>') + '</div>' +
      '<div class="field"><label for="p-note">Note</label><input type="text" id="p-note" value="' + esc(p.note || '') + '" placeholder="Starter, injured, wants out…"></div>' +
      '<div class="modal-actions">' +
        (isNew ? '' : '<button class="btn danger" data-action="delete-player" data-id="' + p.id + '">' + icon('trash') + 'Remove</button>') +
        '<span class="spacer"></span>' +
        '<button class="btn" data-action="close">Cancel</button>' +
        '<button class="btn primary" data-action="save-player" data-id="' + (p.id || '') + '">' + (isNew ? 'Add' : 'Save') + '</button>' +
      '</div>');
    /* year → exit lock, live */
    $('#p-year').addEventListener('change', function () {
      var sel = $('#p-exit');
      sel.disabled = this.value === 'SR';
      if (this.value === 'SR') sel.value = '';
    });
  }
  function readPlayerForm(id) {
    var p = id ? state.players.filter(function (x) { return x.id === id; })[0] : null;
    if (!p) { p = { id: uid() }; state.players.push(p); }
    p.name = $('#p-name').value.trim();
    p.pos = $('#p-pos').value;
    p.year = $('#p-year').value;
    p.ovr = int($('#p-ovr').value, 0, 99);
    p.dev = $('#p-dev').value;
    p.rs = $('#p-rs').checked;
    p.redshirtNow = $('#p-rsnow').checked;
    p.exit = p.year === 'SR' ? '' : $('#p-exit').value;
    /* "Might go" and "has gone" are different things, and only one of them
       changes the count. He cannot be both. */
    p.risk = $('#p-risk').checked && !p.exit;
    p.note = $('#p-note').value.trim();
    return p;
  }

  function recruitModal(r, type) {
    var isNew = !r;
    type = r ? (r.type || 'hs') : type;
    r = r || { name: '', pos: 'QB', stars: 3, gem: false, bust: false, rank: '', state: '', standing: 0, archetype: '', dealbreaker: '', ovr: '', year: 'SO', rs: false, from: '', status: 'board', note: '', dev: 'Normal' };
    var portal = type === 'portal';
    /* Position and status are the only two fields the count is built from.
       Everything else is colour, so it folds away: a board that turns over
       every week cannot be worth thirteen fields a head. The details are
       still there for the handful of recruits actually being chased. */
    var hasDetail = !!(r.state || r.rank || r.standing || r.archetype ||
      r.dealbreaker || r.gem || r.bust || r.note || r.from || r.rs || r.ovr);

    openModal('<h2>' + (isNew ? (portal ? 'Add portal target' : 'Add recruit') : (portal ? 'Portal target' : 'Recruit')) + '</h2>' +
      '<div class="row">' +
        '<div class="field"><label for="r-pos">Position</label>' + posSelect('r-pos', r.pos) + '</div>' +
        '<div class="field"><label for="r-status">Status</label><select id="r-status">' + options(STATUSES.filter(function (s) { return !portal || s.id !== 'signed'; }), r.status, function (s) { return s.label; }, function (s) { return s.id; }) + '</select></div>' +
        '<div class="field"><label for="r-stars">Stars</label><select id="r-stars">' + options([5, 4, 3, 2, 1], int(r.stars, 1, 5), function (s) { return s + '-star'; }) + '</select></div>' +
      '</div>' +
      '<div class="field"><label for="r-name">Name <span style="font-weight:400;color:var(--ink-muted)">— optional</span></label>' +
        '<input type="text" id="r-name" value="' + esc(r.name) + '" placeholder="Leave blank to hold the spot"></div>' +
      (portal
        ? '<div class="row">' +
          '<div class="field"><label for="r-year">Class next season</label><select id="r-year">' + options(YEARS, r.year || 'SO') + '</select></div>' +
          '<div class="field"><label for="r-ovr">Overall</label><input type="number" id="r-ovr" value="' + (r.ovr || '') + '" min="0" max="99" placeholder="—"></div>' +
          '</div>'
        : '') +

      '<details class="more"' + (hasDetail ? ' open' : '') + '><summary>More detail</summary>' +
        (portal
          ? '<div class="row">' +
            '<div class="field"><label for="r-from">Coming from</label><input type="text" id="r-from" value="' + esc(r.from || '') + '" placeholder="School"></div>' +
            '</div>' +
            '<label class="check"><input type="checkbox" id="r-rs"' + (r.rs ? ' checked' : '') + '> Has used a redshirt</label>'
          : '<div class="row">' +
            '<div class="field"><label for="r-state">State</label><select id="r-state"><option value="">—</option>' + options(STATES, r.state) + '</select></div>' +
            '<div class="field"><label for="r-rank">National rank</label><input type="number" id="r-rank" value="' + (r.rank || '') + '" min="1" max="9999" placeholder="—"></div>' +
            '<div class="field"><label for="r-standing">Your spot on his list</label><select id="r-standing"><option value="0">Unknown</option>' + options([1, 2, 3, 4, 5, 6, 7, 8], int(r.standing, 0, 8), function (n) { return '#' + n; }) + '</select></div>' +
            '</div>') +
        '<div class="row">' +
          '<div class="field"><label for="r-arch">Archetype</label><input type="text" id="r-arch" value="' + esc(r.archetype || '') + '" placeholder="Field General, Speedster…"></div>' +
          '<div class="field"><label for="r-deal">Dealbreaker</label><input type="text" id="r-deal" value="' + esc(r.dealbreaker || '') + '" placeholder="Playing time, proximity…"></div>' +
        '</div>' +
        '<div class="row"><label class="check"><input type="checkbox" id="r-gem"' + (r.gem ? ' checked' : '') + '> Gem</label><label class="check"><input type="checkbox" id="r-bust"' + (r.bust ? ' checked' : '') + '> Bust</label></div>' +
        '<div class="field"><label for="r-note">Note</label><input type="text" id="r-note" value="' + esc(r.note || '') + '" placeholder="Visit scheduled, leaning elsewhere…"></div>' +
      '</details>' +

      '<div class="modal-actions">' +
        (isNew ? '' : '<button class="btn danger" data-action="delete-recruit" data-id="' + r.id + '">' + icon('trash') + 'Remove</button>') +
        '<span class="spacer"></span>' +
        '<button class="btn" data-action="close">Cancel</button>' +
        '<button class="btn primary" data-action="save-recruit" data-id="' + (r.id || '') + '" data-type="' + type + '">' + (isNew ? 'Add' : 'Save') + '</button>' +
      '</div>');
  }
  function readRecruitForm(id, type) {
    var r = id ? state.recruits.filter(function (x) { return x.id === id; })[0] : null;
    if (!r) { r = { id: uid(), type: type }; state.recruits.push(r); }
    r.type = type;
    r.name = $('#r-name').value.trim();
    r.pos = $('#r-pos').value;
    r.stars = int($('#r-stars').value, 1, 5);
    r.status = $('#r-status').value;
    r.archetype = $('#r-arch').value.trim();
    r.dealbreaker = $('#r-deal').value.trim();
    r.gem = $('#r-gem').checked;
    r.bust = $('#r-bust').checked;
    r.note = $('#r-note').value.trim();
    if (type === 'portal') {
      r.year = $('#r-year').value;
      r.ovr = int($('#r-ovr').value, 0, 99);
      r.from = $('#r-from').value.trim();
      r.rs = $('#r-rs').checked;
    } else {
      r.state = $('#r-state').value;
      r.rank = int($('#r-rank').value, 0, 9999);
      r.standing = int($('#r-standing').value, 0, 8);
    }
    return r;
  }

  /* ---------- paste import ---------- */

  function tokens(line) {
    return line.replace(/[,\t|]+/g, ' ').replace(/\(RS\)/ig, ' RS ').trim().split(/\s+/).filter(Boolean);
  }
  function findPos(toks) {
    for (var i = 1; i < toks.length; i++) {
      if (normalisePos(toks[i])) return i;
    }
    return -1;
  }
  function parsePlayerLine(line) {
    var t = tokens(line);
    var i = findPos(t);
    if (i < 0) return null;
    var p = { id: uid(), name: t.slice(0, i).join(' '), pos: normalisePos(t[i]), year: 'FR', rs: false, redshirtNow: false, ovr: 0, dev: 'Normal', exit: '', note: '' };
    var rest = t.slice(i + 1), sawRS = false;
    rest.forEach(function (tok) {
      var m, u = tok.toUpperCase();
      if ((m = /^(RS)?(FR|SO|JR|SR)$/.exec(u))) { p.year = m[2]; if (m[1] || sawRS) p.rs = true; return; }
      if (u === 'RS' || u === 'REDSHIRT') { sawRS = true; p.rs = true; return; }
      if (/^\d{2}$/.test(u) && int(u) >= 40 && int(u) <= 99) { p.ovr = int(u); return; }
      if (DEVS.map(function (d) { return d.toUpperCase(); }).indexOf(u) >= 0) { p.dev = DEVS[DEVS.map(function (d) { return d.toUpperCase(); }).indexOf(u)]; return; }
    });
    return p;
  }
  function parseRecruitLine(line, type) {
    var t = tokens(line);
    var i = findPos(t);
    if (i < 0) return null;
    var r = { id: uid(), type: type, name: t.slice(0, i).join(' '), pos: normalisePos(t[i]), stars: 3, gem: false, bust: false, rank: 0, state: '', standing: 0, archetype: '', dealbreaker: '', ovr: 0, year: 'SO', rs: false, from: '', status: 'board', note: '', dev: 'Normal' };
    t.slice(i + 1).forEach(function (tok) {
      var m, u = tok.toUpperCase();
      if ((m = /^([1-5])(\*|★|S|STAR|STARS)$/.exec(u))) { r.stars = int(m[1]); return; }
      if ((m = /^#(\d+)$/.exec(u))) { r.rank = int(m[1]); return; }
      if ((m = /^(RS)?(FR|SO|JR|SR)$/.exec(u))) { r.year = m[2]; if (m[1]) r.rs = true; return; }
      if (u === 'GEM') { r.gem = true; return; }
      if (u === 'BUST') { r.bust = true; return; }
      if (u === 'COMMITTED' || u === 'COMMIT') { r.status = 'committed'; return; }
      if (u === 'SIGNED') { r.status = 'signed'; return; }
      if (u === 'LOST') { r.status = 'lost'; return; }
      if (/^\d+$/.test(u)) {
        var n = int(u);
        if (type === 'portal' && n >= 40 && n <= 99) r.ovr = n;
        else if (type === 'hs' && n >= 1 && n <= 5 && !r.rank) r.stars = n;
        else r.rank = n;
        return;
      }
      if (STATES.indexOf(u) >= 0 && !normalisePos(u)) { r.state = u; return; }
    });
    return r;
  }
  function pasteModal(kind, type) {
    var players = kind === 'players';
    var help = players
      ? 'One player per line: <b>name, position, year, overall, dev</b> in any order after the name. Redshirts as <span class="kbd">RS SO</span>.<br>' +
        '<span class="kbd">Arch Manning QB JR 92 Elite</span><br><span class="kbd">Trey Moore LEDG RS SR 88</span><br><span class="kbd">Colin Simmons EDGE SO 85 Star</span>'
      : type === 'portal'
        ? 'One per line: <b>name, position, class next season, overall</b>.<br><span class="kbd">Jaylen Reed S JR 84 4*</span>'
        : 'One per line: <b>name, position, stars, state, rank</b>. Add <span class="kbd">gem</span>, <span class="kbd">committed</span> or <span class="kbd">signed</span> where true.<br>' +
          '<span class="kbd">Keelon Russell QB 5* AL #3</span><br><span class="kbd">Dakorien Moore WR 5* LA #7 committed</span>';
    openModal('<h2>' + (players ? 'Paste roster' : type === 'portal' ? 'Paste portal targets' : 'Paste recruits') + '</h2>' +
      '<div class="field"><div class="help" style="margin:0 0 8px">' + help + '</div><textarea id="paste-box" placeholder="Paste here"></textarea></div>' +
      '<div class="modal-actions"><span class="spacer"></span><button class="btn" data-action="close">Cancel</button><button class="btn primary" data-action="do-paste" data-kind="' + kind + '" data-type="' + (type || '') + '">Import</button></div>');
  }
  function doPaste(kind, type) {
    var lines = $('#paste-box').value.split(/\r?\n/).map(function (l) { return l.trim(); }).filter(Boolean);
    var added = 0, skipped = 0;
    lines.forEach(function (l) {
      var x = kind === 'players' ? parsePlayerLine(l) : parseRecruitLine(l, type);
      if (!x || !x.name) { skipped++; return; }
      (kind === 'players' ? state.players : state.recruits).push(x);
      added++;
    });
    save();
    closeModal();
    render();
    toast('Added ' + added + (skipped ? ', skipped ' + skipped + ' ' + plural(skipped, 'line') + ' with no position' : '') + '.');
  }

  /* ---------- reading a roster off a screenshot ----------
     The engine gets most rows right and some wrong, so nothing it produces is
     imported without being shown first. Every field is editable in the review
     table, and a row missing a year blocks the import until it is filled in —
     guessing a year would quietly corrupt the one number this app exists to
     get right. */

  var scanRows = [];
  var scanBusy = false;
  var scanKind = 'players';   /* 'players' or 'recruits' */
  var scanIgnored = 0;        /* greyed depth-chart fill-ins left out */
  var scanRun = 0;            /* bumped to abandon a scan whose dialog was closed */

  function scanSupported() { return location.protocol.indexOf('http') === 0; }

  /* keep: "Another image" from the review table adds to the rows already read
     and fixed. It used to start over, silently dropping them. */
  function scanModal(kind, keep) {
    scanKind = kind === 'recruits' ? 'recruits' : 'players';
    if (!scanSupported()) {
      openModal('<h2>Reading screenshots needs the local server</h2>' +
        '<p style="color:var(--ink-2);font-size:var(--t-small)">The text recogniser runs as a WebAssembly worker, and browsers refuse to load those from a file opened directly off the disk. Everything else in War Room works this way, just not this.</p>' +
        '<div class="banner info" style="margin-top:12px">Start the server, then open <span class="kbd">http://localhost:8123/</span>:<br><span class="kbd">powershell -ExecutionPolicy Bypass -File serve.ps1</span></div>' +
        '<div class="modal-actions"><span class="spacer"></span><button class="btn primary" data-action="close">Got it</button></div>');
      return;
    }
    if (!keep) {
      scanRows = [];
      scanIgnored = 0;
    }
    var kept = scanRows.length;
    var recruits = scanKind === 'recruits';
    openModal('<h2>' + (recruits ? 'Read a recruiting board' : 'Read a roster screenshot') + '</h2>' +
      '<p style="color:var(--ink-2);font-size:var(--t-small);margin-bottom:12px">' +
        (recruits
          ? 'Screenshot your recruiting board and drop it here — it reads name, position, stars and home state. Send the roster and the board as <b>separate</b> images: they are different screens with different columns, and one picture of both reads worse than two of each.'
          : 'Take a screenshot of the roster or depth chart and drop it here. A photo of the TV works too. It is read on this machine and never uploaded, and you get to check every row before anything is added.') +
      '</p>' +
      (kept ? '<div class="banner info">' + kept + ' ' + plural(kept, 'row') + ' already read ' + plural(kept, 'is', 'are') + ' kept, with your changes. This image adds to them.</div>' : '') +
      '<div class="dropzone" id="dropzone" tabindex="0">' + icon('camera') +
        '<b>Drop images here</b><span>or click to choose · paste with Ctrl+V · several pages at once is fine</span>' +
      '</div>' +
      '<input type="file" id="scanFiles" accept="image/*" multiple hidden>' +
      '<div id="scanProgress"></div>' +
      '<div class="modal-actions"><span class="spacer"></span>' +
        (kept ? '<button class="btn" data-action="scan-review">Back to the table</button>' : '<button class="btn" data-action="close">Cancel</button>') +
      '</div>');
    wireDropzone();
  }

  function wireDropzone() {
    var dz = $('#dropzone');
    if (!dz) return;
    dz.addEventListener('click', function () { $('#scanFiles').click(); });
    dz.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); $('#scanFiles').click(); }
    });
    ['dragenter', 'dragover'].forEach(function (t) {
      dz.addEventListener(t, function (e) { e.preventDefault(); dz.classList.add('over'); });
    });
    ['dragleave', 'drop'].forEach(function (t) {
      dz.addEventListener(t, function (e) { e.preventDefault(); dz.classList.remove('over'); });
    });
    dz.addEventListener('drop', function (e) {
      var files = e.dataTransfer && e.dataTransfer.files;
      if (files && files.length) runScan(files);
    });
  }

  /* Ctrl+V anywhere while the picker is open. Console screenshots usually
     arrive on the clipboard, so this is the shortest path there is. */
  document.addEventListener('paste', function (e) {
    if ($('#modal').hidden || !$('#dropzone') || scanBusy) return;
    var items = (e.clipboardData && e.clipboardData.items) || [];
    var imgs = [];
    for (var i = 0; i < items.length; i++) {
      if (items[i].type && items[i].type.indexOf('image') === 0) {
        var f = items[i].getAsFile();
        if (f) imgs.push(f);
      }
    }
    if (imgs.length) { e.preventDefault(); runScan(imgs); }
  });

  function runScan(fileList) {
    if (scanBusy || !window.WarRoomOCR) {
      if (!window.WarRoomOCR) toast('The recogniser did not load.');
      return;
    }
    var files = Array.prototype.slice.call(fileList).filter(function (f) {
      return f && f.type && f.type.indexOf('image') === 0;
    });
    if (!files.length) { toast('That was not an image.'); return; }

    scanBusy = true;
    var run = ++scanRun;
    var before = scanRows.length;
    var prog = $('#scanProgress');
    var dz = $('#dropzone');
    if (dz) dz.style.display = 'none';
    var done = 0;

    var show = function (msg, pct) {
      if (!prog) return;
      prog.innerHTML = '<div class="scan-status"><b>' + esc(msg) + '</b>' +
        '<div class="meter"><i style="width:' + Math.round(pct * 100) + '%"></i></div>' +
        '<span>Image ' + Math.min(done + 1, files.length) + ' of ' + files.length + ' · the first run loads the recogniser, which takes a few seconds</span></div>';
    };
    show('Starting', 0);

    var step = function (i) {
      if (run !== scanRun) return;   /* cancelled */
      if (i >= files.length) {
        scanBusy = false;
        renderScanReview();
        if (before && scanRows.length === before) toast('No new rows in that image.');
        return;
      }
      window.WarRoomOCR.recognize(files[i], function (status, p) {
        if (run === scanRun) show(status.replace(/^\w/, function (c) { return c.toUpperCase(); }), p);
      }, scanKind).then(function (res) {
        if (run !== scanRun) return;
        scanIgnored += res.ignored || 0;
        res.rows.forEach(function (r) {
          /* Name alone. A lineman is numbered on more than one depth-chart
             page, and if his position cell read differently on two of them,
             matching on name-and-position would import him twice. */
          var dup = scanRows.some(function (x) {
            return x.name.toLowerCase() === r.name.toLowerCase();
          });
          if (!dup) scanRows.push(r);
        });
        done++;
        step(i + 1);
      }).catch(function (err) {
        if (run !== scanRun) return;
        scanBusy = false;
        /* "Try again" goes back to the scanner you were using -- it always
           opened the roster one -- and keeps any rows already read. */
        openModal('<h2>Could not read that</h2>' +
          '<p style="color:var(--ink-2);font-size:var(--t-small)">' + esc(String(err && err.message || err)) + '</p>' +
          '<div class="modal-actions"><span class="spacer"></span>' +
            (scanRows.length ? '<button class="btn" data-action="scan-review">Back to the table</button>' : '<button class="btn" data-action="close">Close</button>') +
            '<button class="btn primary" data-action="scan-more">Try again</button></div>');
      });
    };
    step(0);
  }

  function renderScanReview() {
    if (!scanRows.length) {
      openModal('<h2>Nothing readable in that image</h2>' +
        '<p style="color:var(--ink-2);font-size:var(--t-small)">No rows came back that looked like ' + (scanKind === 'recruits' ? 'recruits' : 'players') + '. A tighter crop of just the table, taken straight from the console rather than photographed at an angle, reads far better.</p>' +
        '<div class="modal-actions"><span class="spacer"></span><button class="btn" data-action="close">Close</button><button class="btn primary" data-action="scan-' + (scanKind === 'recruits' ? 'recruits' : 'roster') + '">Try another image</button></div>');
      return;
    }
    var recruits = scanKind === 'recruits';
    var rows = scanRows.map(function (r, i) {
      var needs = recruits ? !r.pos : (!r.year || !r.pos);
      var cells = '<td><input type="checkbox" data-scan="use" data-i="' + i + '" checked aria-label="Include ' + esc(r.name) + '"></td>' +
        '<td><input type="text" data-scan="name" data-i="' + i + '" value="' + esc(r.name) + '"' + (r.suspect ? ' title="This one looks misread — check it against the screen"' : '') + '></td>' +
        '<td class="' + (r.pos ? '' : 'stars-guess') + '">' + posSelect('scan-pos-' + i, r.pos, true, true).replace('<select', '<select data-scan="pos" data-i="' + i + '"') + '</td>';

      if (recruits) {
        cells += '<td class="' + (r.starsRead ? '' : 'stars-guess') + '"><select data-scan="stars" data-i="' + i + '"' + (r.starsRead ? '' : ' title="Not read from the image — this is a guess"') + '>' + options([5, 4, 3, 2, 1], int(r.stars, 1, 5), function (s) { return s + '★'; }) + '</select></td>' +
          '<td><select data-scan="state" data-i="' + i + '"><option value="">—</option>' + options(STATES, r.state || '') + '</select></td>' +
          '<td><select data-scan="status" data-i="' + i + '">' + options(STATUSES, r.status || 'board', function (s) { return s.label; }, function (s) { return s.id; }) + '</select></td>';
      } else {
        cells += '<td><select data-scan="year" data-i="' + i + '"><option value="">—</option>' + options(YEARS, r.year) + '</select></td>' +
          '<td style="text-align:center"><input type="checkbox" data-scan="rs" data-i="' + i + '"' + (r.rs ? ' checked' : '') + ' aria-label="Redshirt"></td>' +
          '<td><input type="number" data-scan="ovr" data-i="' + i + '" value="' + (r.ovr || '') + '" min="0" max="99" placeholder="—"></td>';
      }
      return '<tr class="' + (needs ? 'needs' : '') + (r.suspect ? ' suspect' : '') + '" data-scan-row="' + i + '" data-conf="' + (r.conf == null ? '' : r.conf) + '">' + cells + '</tr>';
    }).join('');

    var missing = recruits ? 0 : scanRows.filter(function (r) { return !r.year; }).length;
    var suspect = scanRows.filter(function (r) { return r.suspect; }).length;
    var guessedStars = recruits ? scanRows.filter(function (r) { return !r.starsRead; }).length : 0;
    var head = recruits
      ? '<tr><th></th><th>Name</th><th>Pos</th><th>Stars</th><th>State</th><th>Status</th></tr>'
      : '<tr><th></th><th>Name</th><th>Pos</th><th>Year</th><th>RS</th><th class="num">Ovr</th></tr>';

    openModal('<h2>Check what it read</h2>' +
      '<p style="color:var(--ink-2);font-size:var(--t-small);margin-bottom:10px">' + scanRows.length + ' ' + plural(scanRows.length, 'row') + ' found. Fix anything wrong here, untick anyone you do not want, then add them.' +
        '</p>' +
      (guessedStars ? '<div class="banner">The star column is icons, not text, so it does not survive a screenshot at all. ' + guessedStars + ' ' + plural(guessedStars, 'row', 'rows') + ' came in as 3 stars — the amber cells. Set the ones you care about; stars do not affect the scholarship count either way.</div>' : '') +
      (scanIgnored ? '<div class="banner info">' + scanIgnored + ' greyed ' + plural(scanIgnored, 'row', 'rows') + ' left out — the ones marked “-” who could fill in here but play somewhere else. They are counted on their own position’s page, which is where the duplicates were coming from.</div>' : '') +
      (suspect ? '<div class="banner">' + suspect + ' ' + plural(suspect, 'row is', 'rows are') + ' worth a second look — outlined below. Either the name came back odd or the position had to be guessed from the rest of the page.</div>' : '') +
      (missing ? '<div class="banner" id="scanWarn">' + missing + ' ' + plural(missing, 'row is', 'rows are') + ' missing a year or a position — the amber cells. Both feed the count, so they are asked for rather than guessed. Fill them in or untick the row.</div>' : '') +
      '<div class="table-wrap"><table class="plain scan-table"><thead>' + head + '</thead><tbody>' + rows + '</tbody></table></div>' +
      '<div class="modal-actions">' +
        '<button class="btn" data-action="scan-more">' + icon('camera') + 'Another image</button>' +
        '<span class="spacer"></span>' +
        '<button class="btn" data-action="close">Cancel</button>' +
        '<button class="btn primary" data-action="import-scan" id="scanAdd">Add</button>' +
      '</div>');
    updateScanAdd();
  }

  function readScanTable() {
    $$('[data-scan]').forEach(function (el) {
      var i = parseInt(el.getAttribute('data-i'), 10);
      var r = scanRows[i];
      if (!r) return;
      var k = el.getAttribute('data-scan');
      if (k === 'use') r.use = el.checked;
      else if (k === 'rs') r.rs = el.checked;
      else if (k === 'ovr') r.ovr = int(el.value, 0, 99);
      else if (k === 'stars') r.stars = int(el.value, 1, 5);
      else if (k === 'name') r.name = el.value.trim();
      else r[k] = el.value;
    });
  }
  function updateScanAdd() {
    readScanTable();
    var recruits = scanKind === 'recruits';
    var use = scanRows.filter(function (r) { return r.use !== false && r.name; });
    /* The year and the position are the two fields the scholarship count is
       built out of, so neither gets guessed on the reader's behalf. A recruit
       has no year to be missing. */
    var needYear = recruits ? 0 : use.filter(function (r) { return !r.year; }).length;
    var needPos = use.filter(function (r) { return !r.pos; }).length;
    var blocked = needYear + needPos;
    var btn = $('#scanAdd');
    if (!btn) return;
    btn.disabled = !use.length || blocked > 0;
    btn.textContent = blocked
      ? 'Fill in ' + blocked + ' ' + plural(blocked, 'blank')
      : 'Add ' + use.length + ' ' + plural(use.length, recruits ? 'recruit' : 'player');
    $$('[data-scan-row]').forEach(function (tr) {
      var r = scanRows[parseInt(tr.getAttribute('data-scan-row'), 10)];
      tr.classList.toggle('needs', !!r && r.use !== false && (!r.pos || (!recruits && !r.year)));
    });
  }
  function doImportScan() {
    readScanTable();
    var recruits = scanKind === 'recruits';
    var added = 0;
    scanRows.forEach(function (r) {
      /* the button is disabled while any of these are blank, so this is the
         belt to that braces */
      if (r.use === false || !r.name || !r.pos) return;
      if (recruits) {
        state.recruits.push({
          id: uid(), type: 'hs', name: r.name, pos: r.pos,
          stars: int(r.stars, 1, 5), gem: !!r.gem, bust: !!r.bust,
          rank: r.rank || 0, state: r.state || '', standing: 0,
          archetype: '', dealbreaker: '', ovr: 0, year: 'FR', rs: false, from: '',
          status: r.status || 'board', note: '', dev: 'Normal'
        });
      } else {
        if (!r.year) return;
        state.players.push({
          id: uid(), name: r.name, pos: r.pos, year: r.year, rs: !!r.rs,
          redshirtNow: false, ovr: r.ovr || 0, dev: r.dev || 'Normal', exit: '',
          note: ''
        });
      }
      added++;
    });
    scanRows = [];
    save();
    closeModal();
    view = recruits ? 'board' : 'roster';
    render();
    toast('Added ' + added + ' ' + plural(added, recruits ? 'recruit' : 'player') + ' from the screenshot.');
  }

  /* ---------- advance the season ---------- */

  function advanceModal() {
    var leaving = state.players.filter(isLeaving);
    var incoming = state.recruits.filter(isIncoming);
    var dropped = state.recruits.filter(function (r) { return !isIncoming(r); });
    var rsNow = state.players.filter(function (p) { return p.redshirtNow && !p.rs && !isLeaving(p); });
    var openStories = currentStories().filter(function (s) { return s.state === 'open'; }).length;
    var after = state.players.length - leaving.length + incoming.length;
    openModal('<h2>Advance to ' + (state.season + 1) + '?</h2>' +
      '<p style="color:var(--ink-2);font-size:var(--t-small);margin-bottom:12px">This is the offseason in one click. It cannot be undone, so export a backup first if you are unsure.</p>' +
      '<div class="list">' +
        '<div class="item" style="cursor:default"><span class="chip crit">Out</span><span class="who"><b>' + leaving.length + ' ' + plural(leaving.length, 'player') + ' leave</b><span>' + (leaving.length ? leaving.map(function (p) { return esc(p.name) + ' (' + exitLabel(p) + ')'; }).join(', ') : 'nobody') + '</span></span><span></span></div>' +
        '<div class="item" style="cursor:default"><span class="chip good">In</span><span class="who"><b>' + incoming.length + ' ' + plural(incoming.length, 'recruit') + ' enroll</b><span>' + (incoming.length ? incoming.map(function (r) { return esc(r.name || r.pos + ' spot'); }).join(', ') : 'nobody — the class is empty') + '</span></span><span></span></div>' +
        '<div class="item" style="cursor:default"><span class="chip">Age</span><span class="who"><b>Everyone else moves up a year</b><span>' + (rsNow.length ? rsNow.length + ' redshirting: ' + rsNow.map(function (p) { return esc(p.name); }).join(', ') : 'no redshirts this year') + '</span></span><span></span></div>' +
        '<div class="item" style="cursor:default"><span class="chip outline">Drop</span><span class="who"><b>' + dropped.length + ' uncommitted or lost ' + plural(dropped.length, 'recruit') + ' cleared</b><span>The board starts empty for the new class.</span></span><span></span></div>' +
        (openStories ? '<div class="item" style="cursor:default"><span class="chip team">Story</span><span class="who"><b>' + openStories + ' open ' + plural(openStories, 'storyline') + ' settles</b><span>Whoever has not committed by now counts as missed, and the whole season goes into the history.</span></span><span></span></div>' : '') +
      '</div>' +
      '<div class="banner ' + (after > state.cap ? 'crit' : 'info') + '" style="margin-top:12px">Roster after: <b>' + after + '</b> of ' + state.cap + (after > state.cap ? ' — over the limit. You will have to cut ' + (after - state.cap) + '.' : '.') + '</div>' +
      '<div class="modal-actions"><span class="spacer"></span><button class="btn" data-action="close">Not yet</button><button class="btn primary" data-action="do-advance">' + icon('forward') + 'Advance season</button></div>');
  }
  function doAdvance() {
    snapshotNow('Before advancing the season');
    var leaving = state.players.filter(isLeaving);
    var incoming = state.recruits.filter(isIncoming);
    var dropped = state.recruits.length - incoming.length;
    /* a held spot that signed still has to be somebody -- on the roster and in
       the history, where he used to be filed as a blank */
    var signee = function (r) { return r.name || (r.pos + ' signee'); };
    var stories = closeSeasonStories();
    state.history.push({
      season: state.season,
      commits: incoming.map(function (r) { return { name: signee(r), pos: r.pos, stars: r.stars, type: r.type || 'hs', ovr: r.ovr || 0 }; }),
      departed: leaving.map(function (p) { return { name: p.name, pos: p.pos, ovr: p.ovr || 0, reason: exitLabel(p) }; }),
      dropped: dropped,
      stories: stories
    });
    state.players = state.players.filter(function (p) { return !isLeaving(p); }).map(function (p) {
      if (p.redshirtNow && !p.rs) { p.rs = true; }
      else { p.year = nextYear(p.year); }
      p.redshirtNow = false;
      p.exit = '';
      p.risk = false;   /* last season's worry is not this season's */
      return p;
    });
    incoming.forEach(function (r) {
      state.players.push({
        /* a signee nobody named is depth, not a man called "WR signee" --
           the class history still files him under that name */
        id: uid(), name: r.name || '', pos: r.pos,
        year: r.type === 'portal' ? (r.year || 'SO') : 'FR',
        rs: r.type === 'portal' ? !!r.rs : false,
        redshirtNow: false,
        ovr: r.ovr || 0, dev: r.dev || 'Normal', exit: '',
        note: r.type === 'portal' ? (r.from ? 'via portal from ' + r.from : 'via portal') : (r.stars || 0) + '★ ' + state.season + ' class'
      });
    });
    state.recruits = [];
    state.season += 1;
    save();
    closeModal();
    view = 'home';
    render();
    toast('Welcome to ' + state.season + '. ' + incoming.length + ' enrolled, ' + leaving.length + ' gone.');
  }

  /* ---------- sample program ---------- */

  function loadSample() {
    snapshotNow('Before loading the sample');
    var seed = 27;
    var rnd = function () { seed = (seed * 1664525 + 1013904223) % 4294967296; return seed / 4294967296; };
    var pick = function (arr) { return arr[Math.floor(rnd() * arr.length)]; };
    var used = {};
    var person = function () {
      var n;
      do { n = pick(FIRST) + ' ' + pick(LAST); } while (used[n]);
      used[n] = true;
      return n;
    };
    var FIRST = 'Jaxon Deshawn Malik Trey Cade Isaiah Quinn Kobe Elijah Tavion Brody Zion Cam Andre Jalen Ryder Marcus Tyrese Dominic Nico Lamar Keon Trevor Bryce Xavier Devin Colt Amari Jordan Kai Cyrus Tate Micah Rashad Ezra Jace Darius Landon Omar Weston'.split(' ');
    var LAST = 'Battle Holloway Prescott Ramsey Okafor Delgado Whitfield Ngata Brooks Carver Lindqvist Fontaine Tillman Reyes Ashby Kimbrough Vance Oduya Strickland Pruitt Navarro Beasley Holt Ibarra Sutton Redmond Calloway Dorsey Greer Hastings Kessler Munoz Pettway Rowe Saldana Thibodeaux Ulmer Vaughn Wilkes Youngblood'.split(' ');
    var SPEC = { QB: ['QB'], HB: ['HB'], WR: ['WR'], TE: ['TE'], OL: ['LT', 'LG', 'C', 'RG', 'RT'], EDGE: ['LEDG', 'REDG'], DT: ['DT'], LB: ['SAM', 'MIKE', 'WILL'], CB: ['CB'], S: ['FS', 'SS'], K: ['K'], P: ['P'] };
    var players = [];
    GROUPS.forEach(function (g) {
      var count = Math.max(1, g.target - Math.floor(rnd() * 3));
      for (var i = 0; i < count; i++) {
        var year = pick(YEARS);
        var base = { FR: 62, SO: 68, JR: 74, SR: 78 }[year];
        var rs = year !== 'FR' && rnd() < 0.3;
        players.push({
          id: uid(), name: person(), pos: SPEC[g.id][i % SPEC[g.id].length],
          year: year, rs: rs, redshirtNow: year === 'FR' && rnd() < 0.35,
          ovr: Math.min(94, base + Math.floor(rnd() * 14)),
          dev: rnd() < 0.08 ? 'Elite' : rnd() < 0.2 ? 'Star' : rnd() < 0.4 ? 'Impact' : 'Normal',
          exit: year === 'JR' && rnd() < 0.15 ? 'draft' : year !== 'SR' && rnd() < 0.06 ? 'portal' : '',
          note: ''
        });
      }
    });
    var recruits = [];
    var boardPos = ['QB', 'WR', 'WR', 'LT', 'RG', 'LEDG', 'DT', 'MIKE', 'CB', 'CB', 'FS', 'HB', 'TE', 'ATH'];
    boardPos.forEach(function (pos, i) {
      var st = i < 4 ? 'committed' : i === 4 ? 'signed' : i === 12 ? 'lost' : 'board';
      recruits.push({
        id: uid(), type: 'hs', name: person(), pos: pos,
        stars: i < 2 ? 5 : i < 8 ? 4 : 3, gem: i === 6, bust: i === 9,
        rank: 20 + Math.floor(rnd() * 400), state: pick(['TX', 'TX', 'FL', 'GA', 'CA', 'LA', 'OH']),
        standing: st === 'board' ? 1 + Math.floor(rnd() * 5) : 1,
        archetype: '', dealbreaker: i === 3 ? 'playing time' : '', ovr: 0, year: 'FR', rs: false, from: '',
        status: st, note: '', dev: 'Normal'
      });
    });
    [['S', 'JR', 84], ['OL', 'SR', 81], ['WR', 'SO', 79]].forEach(function (x, i) {
      recruits.push({
        id: uid(), type: 'portal', name: person(), pos: x[0], stars: 4, gem: false, bust: false,
        rank: 0, state: '', standing: 0, archetype: '', dealbreaker: '', ovr: x[2], year: x[1], rs: false,
        from: pick(['Baylor', 'Houston', 'Utah', 'Cal', 'Memphis']), status: i === 0 ? 'committed' : 'board', note: '', dev: 'Normal'
      });
    });
    state.players = players;
    state.recruits = recruits;
    if (!state.school.name) state.school = { name: 'Texas', mascot: 'Longhorns', state: 'TX', color: '#bf5700' };
    save();
    view = 'home';
    render();
    toast('Sample program loaded. Replace it with yours whenever.');
  }

  /* ---------- backup ---------- */

  function exportBackup() {
    try { localStorage.setItem('warroom.lastExport', String(Date.now())); } catch (e) {}
    var blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'warroom-' + (state.school.name || 'dynasty').toLowerCase().replace(/[^a-z0-9]+/g, '-') + '-' + state.season + '.json';
    document.body.appendChild(a);
    a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 500);
  }
  /* A backup is a file from anywhere, but every render trusts the shape the app
     itself writes: ids, ratings and ranks go into the page as they are, so a
     restored file with markup in a number ran it. Coerce each field to that
     shape before it is stored. A file this app exported comes through
     unchanged. */
  function tidyBackup(b) {
    var objs = function (v) { return (Array.isArray(v) ? v : []).filter(function (x) { return x && typeof x === 'object'; }); };
    var num = function (o, k, lo, hi, blank) { if (k in o) o[k] = int(o[k], lo, hi) || (blank ? '' : 0); };
    var text = function (o, keys) { keys.forEach(function (k) { if (k in o) o[k] = o[k] == null ? '' : String(o[k]); }); };
    var oneOf = function (o, k, list, dflt) { if (k in o && list.indexOf(o[k]) < 0) o[k] = dflt; };
    var safe = function (v) { return /^[A-Za-z0-9_-]+$/.test(String(v)); };
    var ids = function (list) { return list.map(function (x) { return x.id; }); };
    var statuses = ids(STATUSES);

    if (b.school && typeof b.school === 'object') text(b.school, ['name', 'mascot', 'state', 'color']);
    else delete b.school;
    if (b.show && typeof b.show === 'object') {
      text(b.show, ['title', 'host', 'player', 'analyst', 'insider']);
      if ('useInsider' in b.show) b.show.useInsider = b.show.useInsider !== false;
    } else delete b.show;
    if (b.targets && typeof b.targets === 'object') GROUPS.forEach(function (g) { num(b.targets, g.id, 0, 99); });

    b.players = objs(b.players);
    b.players.forEach(function (p) {
      if (!safe(p.id)) p.id = uid();
      p.name = p.name == null ? '' : String(p.name);
      text(p, ['pos', 'note']);
      oneOf(p, 'year', YEARS, 'FR'); oneOf(p, 'dev', DEVS, 'Normal'); oneOf(p, 'exit', ids(EXITS), '');
      num(p, 'ovr', 0, 99);
    });
    b.recruits = objs(b.recruits);
    b.recruits.forEach(function (r) {
      if (!safe(r.id)) r.id = uid();
      r.name = r.name == null ? '' : String(r.name);
      if (statuses.indexOf(r.status) < 0) r.status = 'board';
      text(r, ['pos', 'state', 'from', 'archetype', 'dealbreaker', 'note']);
      oneOf(r, 'type', ['hs', 'portal'], 'hs'); oneOf(r, 'year', YEARS, 'SO'); oneOf(r, 'dev', DEVS, 'Normal');
      num(r, 'stars', 0, 5); num(r, 'rank', 0, 9999); num(r, 'standing', 0, 8); num(r, 'ovr', 0, 99);
    });
    b.rivals = objs(b.rivals);
    b.rivals.forEach(function (x) { if (!safe(x.id)) x.id = uid(); text(x, ['name', 'note']); });
    b.schedule = objs(b.schedule);
    b.schedule.forEach(function (x) {
      if (!safe(x.id)) x.id = uid();
      text(x, ['opponent', 'note']);
      num(x, 'season', 1900, 2999); num(x, 'week', 1, 25); num(x, 'rank', 0, 25, true);
      x.home = !!x.home; x.rivalry = !!x.rivalry; x.bye = !!x.bye;
    });
    if (b.show && 'models' in b.show) {
      b.show.models = objs(b.show.models).map(function (m) {
        return { id: String(m.id || ''), label: String(m.label || m.id || ''), speaks: !!m.speaks, writes: !!m.writes };
      }).filter(function (m) { return /^[A-Za-z0-9._\-]{1,80}$/.test(m.id); });
    }
    b.games = objs(b.games);
    b.games.forEach(function (g) {
      if (!safe(g.id)) g.id = uid();
      text(g, ['opponent', 'thirdDown', 'penalties', 'notes', 'script', 'scriptAuto', 'badCall', 'coachQuote', 'bigPlay', 'injury']);
      ['qbChange', 'blownLead', 'clockBlame', 'flat'].forEach(function (k) { if (k in g) g[k] = !!g[k]; });
      if ('coachTags' in g) {
        var okTags = COACH_TAGS.map(function (t) { return t.id; });
        g.coachTags = (Array.isArray(g.coachTags) ? g.coachTags : []).filter(function (x) { return okTags.indexOf(x) >= 0; });
      }
      oneOf(g, 'result', ['W', 'L', 'T'], 'W');
      num(g, 'season', 1900, 2999); num(g, 'week', 1, 25); num(g, 'scoreFor', 0, 999); num(g, 'scoreAgainst', 0, 999);
      /* box-score numbers keep a real 0 -- "no turnovers" is not "not typed" */
      BOX.forEach(function (f) { if (f[0] in g) g[f[0]] = blankInt(g[f[0]], f[1], f[2]); });
      ['rankFor', 'rankAgainst'].forEach(function (k) { if (k in g) g[k] = rankOf(g[k]); });
      if ('performances' in g) {
        g.performances = objs(g.performances);
        g.performances.forEach(function (p) { text(p, ['name', 'pos', 'line']); oneOf(p, 'verdict', ids(VERDICTS), 'standout'); });
      }
    });
    b.storylines = objs(b.storylines);
    b.storylines.forEach(function (s) {
      if (!safe(s.id)) s.id = uid();
      text(s, ['recruitId', 'tpl', 'title', 'hook', 'outcome', 'chosen']);
      num(s, 'season', 1900, 2999);
      oneOf(s, 'state', ['open', 'won', 'lost'], 'open'); oneOf(s, 'phase', ['chase', 'committed'], 'chase');
      if (s.choice) {
        var opts = typeof s.choice === 'object' ? objs(s.choice.options).filter(function (o) { return safe(o.id); }) : [];
        opts.forEach(function (o) {
          text(o, ['label', 'confirm']);
          if ('status' in o && statuses.indexOf(o.status) < 0) delete o.status;
          if ('pos' in o && !POS_GROUP[o.pos]) delete o.pos;
        });
        s.choice = opts.length ? { question: String(s.choice.question == null ? '' : s.choice.question), options: opts } : null;
      }
    });
    b.history = objs(b.history);
    b.history.forEach(function (h) {
      num(h, 'season', 1900, 2999); num(h, 'dropped', 0, 9999);
      ['commits', 'departed', 'stories'].forEach(function (k) { if (k in h) h[k] = objs(h[k]); });
      (h.commits || []).forEach(function (c) { text(c, ['name', 'pos']); oneOf(c, 'type', ['hs', 'portal'], 'hs'); num(c, 'stars', 0, 5); num(c, 'ovr', 0, 99); });
      (h.departed || []).forEach(function (d) { text(d, ['name', 'pos', 'reason']); num(d, 'ovr', 0, 99); });
      (h.stories || []).forEach(function (s) { text(s, ['title', 'name', 'pos', 'outcome']); oneOf(s, 'state', ['won', 'lost'], 'lost'); });
    });
    return b;
  }

  function importBackup(file) {
    var reader = new FileReader();
    reader.onload = function () {
      try {
        var parsed = JSON.parse(reader.result);
        if (!parsed || typeof parsed !== 'object' || !Array.isArray(parsed.players)) throw new Error('bad');
        snapshotNow('Before restoring a backup file');
        localStorage.setItem(STORE_KEY, JSON.stringify(tidyBackup(parsed)));
        state = load();
        view = 'home';
        render();
        toast('Backup restored.');
      } catch (e) { toast('That file is not a War Room backup.'); }
    };
    reader.readAsText(file);
  }

  /* ---------- events ---------- */

  function confirmModal(title, body, action, label) {
    openModal('<h2>' + title + '</h2><p style="color:var(--ink-2);font-size:var(--t-small)">' + body + '</p>' +
      '<div class="modal-actions"><span class="spacer"></span><button class="btn" data-action="close">Cancel</button><button class="btn danger" data-action="' + action + '">' + label + '</button></div>');
  }

  /* Selecting text in a field and letting go outside the dialog fires the
     click on the backdrop, which closed the dialog and threw the form away.
     Only a press that started on the backdrop closes it. */
  var pressedBackdrop = false;
  document.addEventListener('pointerdown', function (e) { pressedBackdrop = e.target === $('#modal'); });

  document.addEventListener('click', function (e) {
    var t = e.target.closest('[data-view], [data-action]');
    if (!t) {
      if (e.target === $('#modal') && pressedBackdrop) closeModal();
      return;
    }
    if (t.hasAttribute('data-view') && !t.hasAttribute('data-action')) {
      view = t.getAttribute('data-view');
      closeModal();
      render();
      return;
    }
    var a = t.getAttribute('data-action'), id = t.getAttribute('data-id'), type = t.getAttribute('data-type');
    var p, r;
    switch (a) {
      case 'close': closeModal(); break;
      case 'add-player': playerModal(null); break;
      case 'edit-player':
        p = state.players.filter(function (x) { return x.id === id; })[0];
        if (p) playerModal(p);
        break;
      case 'save-player':
        /* No name needed: a blank one is depth. The form is still only read
           on save, which is what keeps a cancelled Add from pushing a body
           and a cancelled edit from applying. */
        readPlayerForm(id);
        save(); closeModal(); render(); break;
      case 'depth-more':
        state.players.push({
          id: uid(), name: '', pos: t.getAttribute('data-group'), year: t.getAttribute('data-year'),
          rs: false, redshirtNow: false, ovr: 0, dev: 'Normal', exit: '', note: ''
        });
        save(); render(); break;
      case 'depth-less':
        /* take the one already on his way out first, so the minus button
           never deletes a body that was still counting */
        var pool = depthAt(t.getAttribute('data-group'), t.getAttribute('data-year'));
        var drop = pool.filter(isLeaving)[0] || pool[pool.length - 1];
        if (drop) { state.players = state.players.filter(function (x) { return x !== drop; }); save(); render(); }
        break;
      case 'depth-name':
        var one = depthAt(t.getAttribute('data-group'), t.getAttribute('data-year'))[0];
        if (one) playerModal(one);
        break;
      case 'delete-player':
        state.players = state.players.filter(function (x) { return x.id !== id; });
        save(); closeModal(); render(); toast('Removed.'); break;
      case 'add-recruit': recruitModal(null, type); break;
      case 'edit-recruit':
        r = state.recruits.filter(function (x) { return x.id === id; })[0];
        if (r) recruitModal(r);
        break;
      case 'save-recruit':
        /* No name required. A nameless entry is a held spot: it counts at its
           position like anyone else and gets a name if and when he earns one. */
        readRecruitForm(id, type);
        save(); closeModal(); render(); break;
      case 'add-slot':
        state.recruits.push({
          id: uid(), type: t.getAttribute('data-type') || 'hs', name: '',
          pos: t.getAttribute('data-pos'), stars: 3, gem: false, bust: false,
          rank: 0, state: '', standing: 0, archetype: '', dealbreaker: '',
          ovr: 0, year: 'SO', rs: false, from: '', status: 'board', note: '', dev: 'Normal'
        });
        save(); render(); break;
      case 'delete-recruit':
        state.recruits = state.recruits.filter(function (x) { return x.id !== id; });
        save(); closeModal(); render(); toast('Removed.'); break;
      case 'story-choice': chooseStory(id, t.getAttribute('data-opt'), t.getAttribute('data-confirmed')); break;
      case 'portal-picker': portalPickerModal(); break;
      case 'reroll-stories':
        if (rollStorylines(uid())) { save(); render(); toast('A different set of storylines.'); }
        else toast('Add a couple more recruits first.');
        break;
      case 'add-game': gameModal(null); break;
      case 'add-week': weekModal(null); break;
      case 'add-rival': rivalModal(null); break;
      case 'edit-rival':
        var er = state.rivals.filter(function (x) { return x.id === id; })[0];
        if (er) rivalModal(er);
        break;
      case 'save-rival':
        var rvName = $('#rv-name').value.trim();
        if (!rvName) { $('#rv-name').focus(); return; }
        var rv = state.rivals.filter(function (x) { return x.id === id; })[0];
        if (!rv) { rv = { id: uid() }; state.rivals.push(rv); }
        rv.name = rvName; rv.note = $('#rv-note').value.trim();
        save(); closeModal(); render(); break;
      case 'delete-rival':
        state.rivals = state.rivals.filter(function (x) { return x.id !== id; });
        save(); closeModal(); render(); toast('Removed.'); break;
      case 'make-rival':
        state.rivals.push({ id: uid(), name: t.getAttribute('data-name'), note: 'earned it the hard way' });
        save(); render(); toast('It’s a rivalry now.'); break;
      case 'add-bye':
        var byeUsed = scheduleFor(state.season).map(function (w) { return int(w.week, 0, 99); });
        var byeWeek = 1;
        while (byeUsed.indexOf(byeWeek) >= 0 && byeWeek < 25) byeWeek++;
        state.schedule.push({ id: uid(), season: state.season, week: byeWeek, opponent: '', home: true, rank: '', rivalry: false, bye: true, note: '' });
        save(); render(); break;
      case 'edit-week':
        var ew = state.schedule.filter(function (w) { return w.id === id; })[0];
        if (ew) weekModal(ew);
        break;
      case 'save-week':
        readWeekForm(id);
        save(); closeModal(); render(); break;
      case 'delete-week':
        state.schedule = state.schedule.filter(function (w) { return w.id !== id; });
        save(); closeModal(); render(); toast('Removed.'); break;
      case 'log-week':
        /* the opponent, where it is and their ranking are already typed in */
        var lw = state.schedule.filter(function (w) { return w.id === id; })[0];
        if (lw) gameModal(null, lw);
        break;
      /* Straight from the script to the stats behind it, and straight back
         to the script when it is saved -- which save-game already does. */
      case 'season-games': seasonGamesModal(id); break;
      case 'fix-result':
        var fg = state.games.filter(function (x) { return x.id === id; })[0];
        if (fg) { closeModal(); gameModal(fg); }
        break;
      case 'edit-game':
        var eg = state.games.filter(function (x) { return x.id === id; })[0];
        if (eg) gameModal(eg);
        break;
      case 'save-game':
        /* checked before reading, for the same reason as a player */
        if (!$('#g-opp').value.trim()) { $('#g-opp').focus(); return; }
        var sg = readGameForm(id);
        /* A script nobody has touched follows the stats. One the user has
           reworded is kept until they ask for a rewrite. */
        var keptScript = scriptEdited(sg);
        if (!keptScript) writeScript(sg);
        save(); closeModal(); view = 'show'; render(); scriptModal(sg.id);
        if (keptScript) toast('Kept your edited script. Rewrite from the stats to update it.');
        break;
      case 'delete-game':
        state.games = state.games.filter(function (x) { return x.id !== id; });
        save(); closeModal(); render(); toast('Removed.'); break;
      case 'add-perf':
        var rows = $('#perfRows');
        if (rows) {
          var n = rows.querySelectorAll('.perf-row').length;
          rows.insertAdjacentHTML('beforeend', perfRow({ name: '', line: '', verdict: 'standout' }, n));
        }
        break;
      case 'script': scriptModal(id); break;
      case 'write-script': writeWithGemini(id); break;
      case 'rewrite-script':
        var rg = state.games.filter(function (x) { return x.id === id; })[0];
        if (rg) { writeScript(rg); save(); scriptModal(id); toast('Rewritten from the stats.'); }
        break;
      case 'copy-script': copyScript(id); break;
      case 'print-script': printScript(id); break;
      case 'voice-script': voiceIt(id); break;
      case 'write-cancel': cancelWriting(); break;
      case 'use-short': keepShortScript(id); break;
      case 'voice-cancel': cancelVoicing(); break;
      case 'scan-roster': scanModal('players'); break;
      case 'scan-recruits': scanModal('recruits'); break;
      case 'scan-more':
        readScanTable();   /* keep the fixes made in the table so far */
        scanModal(scanKind, true);
        break;
      case 'scan-review':
        if (scanBusy) { scanBusy = false; scanRun++; }
        renderScanReview();
        break;
      case 'import-scan': doImportScan(); break;
      case 'paste-players': pasteModal('players'); break;
      case 'paste-recruits': pasteModal('recruits', type || 'hs'); break;
      case 'do-paste': doPaste(t.getAttribute('data-kind'), type || 'hs'); break;
      case 'roster-group':
        filters.roster.group = t.getAttribute('data-group');
        view = 'roster'; render(); break;
      case 'advance': advanceModal(); break;
      case 'do-advance': doAdvance(); break;
      case 'load-sample':
        if (state.players.length || state.recruits.length) confirmModal('Replace everything with the sample?', 'Your current roster and board will be overwritten. Export a backup first if you want them back.', 'do-sample', 'Replace');
        else loadSample();
        break;
      case 'do-sample': closeModal(); loadSample(); break;
      case 'save-program':
        state.school.name = $('#s-name').value.trim();
        state.school.mascot = $('#s-mascot').value.trim();
        state.school.state = $('#s-state').value;
        state.school.color = $('#s-color').value;
        state.season = int($('#s-season').value, 1900, 2999);
        state.cap = int($('#s-cap').value, 1, 200);
        save(); render(); toast('Saved.'); break;
      case 'do-update': location.reload(); break;
      case 'dismiss-update':
        var bar = $('.update-bar');
        if (bar) bar.remove();
        break;
      case 'test-voice':
      case 'test-write': {
        var kind = a === 'test-voice' ? 'voice' : 'write';
        var V2 = window.WarRoomVoice;
        var note2 = $(kind === 'voice' ? '#voiceTest' : '#writeTest');
        var key2 = (($('#sh-key') || {}).value || '').trim() || (V2 && V2.getKey());
        var pick = (($(kind === 'voice' ? '#sh-model' : '#sh-write') || {}).value || '').trim();
        if (!note2) break;
        if (!key2) { note2.textContent = 'Put your API key in the box above first.'; break; }
        if (!pick) { note2.textContent = kind === 'voice' ? 'Pick a voice model first.' : 'The writer is off, so there is nothing to test.'; break; }
        if (t) t.disabled = true;
        note2.textContent = 'Asking ' + pick + '…';
        V2.tryModel(kind, pick, key2, (($('#sh-v-host') || {}).value || 'Algieba')).then(function (how) {
          if (t) t.disabled = false;
          note2.textContent = pick + ' works — ' + how + '.';
        }).catch(function (err) {
          if (t) t.disabled = false;
          note2.textContent = (err && err.message) || 'Could not reach Google.';
        });
        break;
      }
      case 'find-models':
        (function (btn) {
          var V = window.WarRoomVoice;
          var note = $('#modelNote');
          var key = (($('#sh-key') || {}).value || '').trim() || (V && V.getKey());
          if (!key) { if (note) note.textContent = 'Put your API key in the box above first.'; return; }
          if (btn) btn.disabled = true;
          if (note) note.textContent = 'Asking Google what this key can use…';
          V.listModels(key).then(function (list) {
            state.show = Object.assign({}, state.show || {}, { models: list });
            /* a saved choice that no longer exists would only 404 again */
            /* Picking for somebody means picking the one most likely to
               work on their key: Flash is on the free tier where Pro often
               is not, and a model not marked preview is likelier to still be
               there next month. Reverse alphabetical put Pro first, which is
               how a key that cannot have Pro ended up pointed at it. */
            var best = function (arr) {
              return arr.slice().sort(function (a, b) {
                var s = function (m) {
                  return (/flash/i.test(m.id) ? -4 : 0) + (/preview|exp/i.test(m.id) ? 2 : 0) + (/pro/i.test(m.id) ? 1 : 0);
                };
                return s(a) - s(b) || (a.id < b.id ? 1 : a.id > b.id ? -1 : 0);
              })[0];
            };
            var speaks = list.filter(function (m) { return m.speaks; });
            var writes = list.filter(function (m) { return !m.speaks; });
            if (speaks.length && !speaks.some(function (m) { return m.id === showCfg().model; })) state.show.model = best(speaks).id;
            if (showCfg().writeModel && writes.length && !writes.some(function (m) { return m.id === showCfg().writeModel; })) state.show.writeModel = best(writes).id;
            save(); render();
            toast(list.length + ' models found. Pick the ones you want.');
          }).catch(function (err) {
            if (btn) btn.disabled = false;
            if (note) note.textContent = (err && err.message) || 'Could not reach Google.';
          });
        })(t);
        break;
      case 'save-show':
        state.show = {
          title: $('#sh-title').value.trim() || 'HARD COUNT',
          host: $('#sh-host').value.trim() || 'Dale Whitcomb',
          player: $('#sh-player').value.trim() || 'Terrance Mabry',
          analyst: $('#sh-analyst').value.trim() || 'Kelsey Harlan',
          insider: $('#sh-insider').value.trim() || 'Nate Ridenour',
          useInsider: $('#sh-useins').checked,
          voices: {
            coach: ($('#sh-v-coach') || {}).value || 'Algenib',
            host: ($('#sh-v-host') || {}).value || 'Algieba',
            player: ($('#sh-v-player') || {}).value || 'Fenrir',
            analyst: ($('#sh-v-analyst') || {}).value || 'Kore',
            insider: ($('#sh-v-insider') || {}).value || 'Sadaltager'
          },
          model: ($('#sh-model') || {}).value || 'gemini-3.1-flash-tts-preview',
          writeModel: ($('#sh-write') || {}).value || '',
          models: showCfg().models,
          hype: showCfg().hype,
          length: showCfg().length
        };
        /* the key is not part of the state, so it never rides along in a backup */
        if ($('#sh-qlen')) state.quarterLen = int($('#sh-qlen').value, 3, 15);
        if (window.WarRoomVoice && $('#sh-key')) window.WarRoomVoice.setKey($('#sh-key').value.trim());
        save(); render(); toast('Cast saved. Rewrite a script to hear them.'); break;
      case 'save-targets':
        $$('[data-target]').forEach(function (inp) { state.targets[inp.getAttribute('data-target')] = int(inp.value, 0, 99); });
        save(); render(); toast('Targets saved — ' + sumTargets() + ' of ' + state.cap + '.'); break;
      case 'reset-targets':
        state.targets = defaultTargets(); save(); render(); toast('Targets reset.'); break;
      case 'export': exportBackup(); break;
      case 'import': $('#importFile').click(); break;
      case 'wipe': confirmModal('Start over?', 'Every player, recruit and past class in this browser is deleted. There is no undo.', 'do-wipe', 'Delete everything'); break;
      case 'restore-snap':
        var sn = snapshots()[int(t.getAttribute('data-i'), 0, SNAP_MAX)];
        if (sn) confirmModal('Go back to this copy?', 'Your data returns to how it was ' + esc(snapLabel(sn)) + ': ' + esc(snapCounts(sn.counts)) + '. What you have now is kept as a copy first, so this can be undone.', 'do-restore-snap" data-i="' + int(t.getAttribute('data-i'), 0, SNAP_MAX), 'Restore it');
        break;
      case 'do-restore-snap':
        var rs = snapshots()[int(t.getAttribute('data-i'), 0, SNAP_MAX)];
        if (rs) {
          var cur = JSON.stringify(state);
          takeSnapshot(cur, 'Before going back to an older copy');
          localStorage.setItem(STORE_KEY, rs.raw);
          state = load(); closeModal(); view = 'home'; render(); toast('Restored.');
        }
        break;
      case 'do-wipe':
        snapshotNow('Before starting over');
        try { localStorage.removeItem(STORE_KEY); } catch (err) {}
        state = defaultState(); closeModal(); view = 'home'; render(); toast('Cleared.'); break;
    }
  });

  document.addEventListener('change', function (e) {
    var t = e.target;
    if (t.matches('#hype')) { setShowOpt(t.getAttribute('data-id'), { hype: int(t.value, 1, 3) }, HYPE_NAMES[int(t.value, 1, 3)]); return; }
    if (t.matches('#showlen')) {
      var L = LENGTHS.filter(function (x) { return x.id === t.value; })[0] || LENGTHS[1];
      if ($('#lenHelp')) $('#lenHelp').textContent = L.help;
      setShowOpt(t.getAttribute('data-id'), { length: L.id }, L.label);
      return;
    }
    if (t.matches('[data-filter]')) {
      var path = t.getAttribute('data-filter').split('.');
      filters[path[0]][path[1]] = t.value;
      render();
    } else if (t.id === 'importFile' && t.files && t.files[0]) {
      importBackup(t.files[0]);
      t.value = '';
    } else if (t.id === 'scanFiles' && t.files && t.files.length) {
      runScan(t.files);
      t.value = '';
    } else if (t.matches('[data-portal]')) {
      var pid = t.getAttribute('data-id'), pl = null;
      state.players.forEach(function (x) { if (x.id === pid) pl = x; });
      if (pl) {
        if (t.getAttribute('data-portal') === 'out') {
          pl.exit = t.checked ? 'portal' : '';
          /* In the portal is not "might leave" any more, it is leaving. */
          if (t.checked) {
            pl.risk = false;
            var mate = $('[data-portal="risk"][data-id="' + pid + '"]');
            if (mate) mate.checked = false;
          }
        } else {
          pl.risk = t.checked;
        }
        save();
        /* The screen behind the list is repainted now, since closing the list
           -- Done, Escape, the backdrop -- does not render, and the list of
           departures kept saying nobody had left. The list lives in the dialog, so
           the ticks are untouched. */
        render(true);
      }
    } else if (t.matches('[data-scan]')) {
      updateScanAdd();
    } else if (t.matches('[data-target]')) {
      var s = 0;
      $$('[data-target]').forEach(function (inp) { s += int(inp.value, 0, 99); });
      var el = $('#targetSum'); if (el) el.textContent = s;
    }
  });
  document.addEventListener('input', function (e) {
    if (e.target.matches('[data-scan]')) updateScanAdd();
    if (e.target.matches('#hype')) {
      var hv = int(e.target.value, 1, 3);
      if ($('#hypeName')) $('#hypeName').textContent = HYPE_NAMES[hv];
      if ($('#hypeHelp')) $('#hypeHelp').textContent = HYPE_HELP[hv];
      e.target.setAttribute('aria-valuetext', HYPE_NAMES[hv]);
    }
    /* total yards shows rushing plus passing as it is typed */
    if (e.target.matches('#g-rf, #g-pf, #g-ra, #g-pa')) {
      var v = function (id) { return blankInt($('#' + id).value, -200, 1000); };
      $('#g-yf').placeholder = yardsHint(v('g-rf'), v('g-pf'));
      $('#g-ya').placeholder = yardsHint(v('g-ra'), v('g-pa'));
    }
  });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && !$('#modal').hidden) closeModal();
    /* Not in the review table: you are 3 rows into fixing 14 and Enter would
       import the other 11 unchecked. */
    if (e.key === 'Enter' && !$('#modal').hidden && e.target.tagName === 'INPUT' && !e.target.matches('[data-scan]')) {
      var go = $('#modal .btn.primary');
      if (go) go.click();
    }
  });
  $('#themeToggle').addEventListener('click', toggleTheme);
  $('#settingsBtn').innerHTML = icon('sliders');

  /* group rows are divs so the whole row is one target; make them keyboard-clickable */
  document.addEventListener('keydown', function (e) {
    if ((e.key === 'Enter' || e.key === ' ') && e.target.matches('.group-row')) { e.preventDefault(); e.target.click(); }
  });

  applyTheme();
  if (syncStorylines()) save();   /* a board restored from storage may be due a season's stories */
  render();

  /* An update has downloaded but this page is still running the old copy.
     Offer the reload rather than doing it: somebody may be halfway through
     typing a game in. */
  var updatePending = false;
  function updateReady() {
    if (updatePending) return;
    updatePending = true;
    var bar = document.createElement('div');
    bar.className = 'update-bar';
    bar.innerHTML = '<span>A newer version of War Room is ready.</span>' +
      '<button class="btn small primary" data-action="do-update">Reload</button>' +
      '<button class="btn small" data-action="dismiss-update" aria-label="Not now">Later</button>';
    document.body.appendChild(bar);
  }

  /* exposed for the self-test page only */
  window.WarRoom = {
    updateReady: updateReady,
    state: function () { return state; },
    needs: computeNeeds,
    groupOf: groupOf,
    parsePlayerLine: parsePlayerLine,
    parseRecruitLine: parseRecruitLine,
    render: render,
    setView: function (v) { view = v; render(); },
    /* lets a screenshot harness show the review table without waiting on the
       recogniser */
    showScanReview: function (rows) { scanRows = rows; renderScanReview(); },
    buildScript: buildScript,
    showBrief: showBrief,
    showCfg: showCfg,
    talk: talk,
    seasonContext: seasonContext,
    snapshots: snapshots,
    takeSnapshot: takeSnapshot,
    save: save,
    storageUsed: storageUsed,
    spoken: spoken,
    boxOf: boxOf,
    coachCase: coachCase,
    swings: swings,
    nextManUp: nextManUp,
    readCoach: readCoach,
    coachFacts: coachFacts,
    coachNamed: coachNamed,
    seriesFacts: seriesFacts,
    declaredRival: declaredRival,
    scheduleFor: scheduleFor,
    slotFor: slotFor,
    scheduleCtx: scheduleCtx,
    isDepth: isDepth,
    namedPlayers: namedPlayers,
    gradeLine: gradeLine,
    statsOf: statsOf,
    careerPlayers: careerPlayers,
    programSeasons: programSeasons,
    alumni: alumni,
    teamContext: teamContext,
    quarterScale: quarterScale,
    seasonPlayers: seasonPlayers,
    roleOf: roleOf,
    seasonLine: seasonLine,
    callsFor: callsFor,
    gradeCalls: gradeCalls,
    callRecord: callRecord,
    helmetStickers: helmetStickers,
    opponentGifts: opponentGifts,
    upsetOf: upsetOf,
    saveScriptBox: saveScriptBox,
    stories: currentStories,
    rollStorylines: rollStorylines,
    syncStorylines: syncStorylines
  };
})();
