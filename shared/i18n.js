/* MiniGames i18n: EL / EN / TR.
 * Language comes from ?lang=, then localStorage, then the browser.
 * Games are written in English; this file swaps visible text (DOM text,
 * aria-label/title/placeholder, and canvas fillText) through a dictionary,
 * so a game only has to load this script and its own dictionary file.
 */
(function () {
  'use strict';
  var LANGS = ['el', 'en', 'tr', 'ru'];
  var KEY = 'mg_lang';
  function pick() {
    try {
      var q = new URLSearchParams(location.search).get('lang');
      if (q && LANGS.indexOf(q) >= 0) { localStorage.setItem(KEY, q); return q; }
      var s = localStorage.getItem(KEY);
      if (s && LANGS.indexOf(s) >= 0) return s;
    } catch (e) {}
    var n = (navigator.language || 'en').slice(0, 2).toLowerCase();
    return LANGS.indexOf(n) >= 0 ? n : 'en';
  }
  var lang = pick();
  var DEBUG = /[?&]i18n_debug=1/.test(location.search), MISSING = window.__i18nMissing = {};
  document.documentElement.lang = lang;

  var COMMON = {"Settings":{"el":"Ρυθμίσεις","tr":"Ayarlar","ru":"Настройки"},"Leaderboard":{"el":"Κατάταξη","tr":"Sıralama","ru":"Таблица лидеров"},"How to play":{"el":"Πώς παίζεται","tr":"Nasıl oynanır","ru":"Как играть"},"Credits":{"el":"Συντελεστές","tr":"Emeği geçenler","ru":"Авторы"},"Achievements":{"el":"Επιτεύγματα","tr":"Başarımlar","ru":"Достижения"},"Achievement":{"el":"Επίτευγμα","tr":"Başarım","ru":"Достижение"},"Play":{"el":"Παίξε","tr":"Oyna","ru":"Играть"},"Play again":{"el":"Παίξε ξανά","tr":"Tekrar oyna","ru":"Играть снова"},"Menu":{"el":"Μενού","tr":"Menü","ru":"Меню"},"Main menu":{"el":"Κύριο μενού","tr":"Ana menü","ru":"Главное меню"},"Back to menu":{"el":"Πίσω στο μενού","tr":"Menüye dön","ru":"В меню"},"Quit to menu":{"el":"Έξοδος στο μενού","tr":"Menüye çık","ru":"Выйти в меню"},"Back":{"el":"Πίσω","tr":"Geri","ru":"Назад"},"‹ Back":{"el":"‹ Πίσω","tr":"‹ Geri","ru":"‹ Назад"},"Resume":{"el":"Συνέχεια","tr":"Devam","ru":"Продолжить"},"Paused":{"el":"Παύση","tr":"Duraklatıldı","ru":"Пауза"},"Pause":{"el":"Παύση","tr":"Duraklat","ru":"Пауза"},"Quit":{"el":"Έξοδος","tr":"Çık","ru":"Выход"},"Restart":{"el":"Από την αρχή","tr":"Yeniden başlat","ru":"Заново"},"Retry":{"el":"Ξανά","tr":"Tekrar dene","ru":"Повторить"},"Try again!":{"el":"Ξαναπροσπάθησε!","tr":"Tekrar dene!","ru":"Попробуй ещё раз!"},"Next":{"el":"Επόμενο","tr":"Sonraki","ru":"Далее"},"Continue":{"el":"Συνέχεια","tr":"Devam","ru":"Продолжить"},"Game over":{"el":"Τέλος παιχνιδιού","tr":"Oyun bitti","ru":"Игра окончена"},"Score":{"el":"Σκορ","tr":"Skor","ru":"Счёт"},"Final score":{"el":"Τελικό σκορ","tr":"Son skor","ru":"Итоговый счёт"},"Best":{"el":"Ρεκόρ","tr":"En iyi","ru":"Рекорд"},"High score":{"el":"Ρεκόρ","tr":"Rekor","ru":"Рекорд"},"New high score":{"el":"Νέο ρεκόρ","tr":"Yeni rekor","ru":"Новый рекорд"},"New record!":{"el":"Νέο ρεκόρ!","tr":"Yeni rekor!","ru":"Новый рекорд!"},"New best!":{"el":"Νέο ρεκόρ!","tr":"Yeni rekor!","ru":"Новый рекорд!"},"Level":{"el":"Επίπεδο","tr":"Seviye","ru":"Уровень"},"Levels":{"el":"Επίπεδα","tr":"Seviyeler","ru":"Уровни"},"Lives":{"el":"Ζωές","tr":"Can","ru":"Жизни"},"Coins":{"el":"Νομίσματα","tr":"Jeton","ru":"Монеты"},"Time":{"el":"Χρόνος","tr":"Süre","ru":"Время"},"Distance":{"el":"Απόσταση","tr":"Mesafe","ru":"Дистанция"},"Speed":{"el":"Ταχύτητα","tr":"Hız","ru":"Скорость"},"Combo":{"el":"Σερί","tr":"Kombo","ru":"Комбо"},"Daily":{"el":"Ημερήσιο","tr":"Günlük","ru":"Ежедневное"},"Daily challenge":{"el":"Ημερήσια πρόκληση","tr":"Günlük meydan okuma","ru":"Испытание дня"},"Shop":{"el":"Κατάστημα","tr":"Mağaza","ru":"Магазин"},"Share":{"el":"Κοινοποίηση","tr":"Paylaş","ru":"Поделиться"},"Save":{"el":"Αποθήκευση","tr":"Kaydet","ru":"Сохранить"},"Copy":{"el":"Αντιγραφή","tr":"Kopyala","ru":"Копировать"},"Suggest":{"el":"Πρόταση","tr":"Öner","ru":"Предложить"},"Owned":{"el":"Το έχεις","tr":"Sahipsin","ru":"Куплено"},"Equipped":{"el":"Σε χρήση","tr":"Kuşanıldı","ru":"Выбрано"},"Selected":{"el":"Επιλεγμένο","tr":"Seçili","ru":"Выбрано"},"Unlocked":{"el":"Ξεκλείδωτο","tr":"Kilidi açıldı","ru":"Открыто"},"Locked":{"el":"Κλειδωμένο","tr":"Kilitli","ru":"Закрыто"},"Need":{"el":"Χρειάζεσαι","tr":"Gerekli","ru":"Нужно"},"Max":{"el":"Μέγιστο","tr":"Maks","ru":"Макс."},"On":{"el":"Ναι","tr":"Açık","ru":"Вкл."},"Off":{"el":"Όχι","tr":"Kapalı","ru":"Выкл."},"Auto":{"el":"Αυτόματο","tr":"Otomatik","ru":"Авто"},"Theme":{"el":"Θέμα","tr":"Tema","ru":"Тема"},"Light":{"el":"Φωτεινό","tr":"Açık","ru":"Светлая"},"Dark":{"el":"Σκούρο","tr":"Koyu","ru":"Тёмная"},"Haptics":{"el":"Δόνηση","tr":"Titreşim","ru":"Вибрация"},"Sound":{"el":"Ήχος","tr":"Ses","ru":"Звук"},"Sound on":{"el":"Ήχος: ναι","tr":"Ses açık","ru":"Звук: вкл."},"Sound off":{"el":"Ήχος: όχι","tr":"Ses kapalı","ru":"Звук: выкл."},"Toggle sound":{"el":"Ήχος ναι/όχι","tr":"Sesi aç/kapat","ru":"Вкл./выкл. звук"},"SFX volume":{"el":"Ένταση εφέ","tr":"Efekt sesi","ru":"Громкость эффектов"},"Music volume":{"el":"Ένταση μουσικής","tr":"Müzik sesi","ru":"Громкость музыки"},"Ambience volume":{"el":"Ένταση ατμόσφαιρας","tr":"Ortam sesi","ru":"Громкость окружения"},"Reduced motion":{"el":"Λιγότερη κίνηση","tr":"Azaltılmış hareket","ru":"Меньше анимации"},"Colorblind mode":{"el":"Λειτουργία αχρωματοψίας","tr":"Renk körlüğü modu","ru":"Режим для дальтоников"},"Color-blind mode":{"el":"Λειτουργία αχρωματοψίας","tr":"Renk körlüğü modu","ru":"Режим для дальтоников"},"Colorblind palette":{"el":"Παλέτα αχρωματοψίας","tr":"Renk körü paleti","ru":"Палитра для дальтоников"},"Language":{"el":"Γλώσσα","tr":"Dil","ru":"Язык"},"Difficulty":{"el":"Δυσκολία","tr":"Zorluk","ru":"Сложность"},"Easy":{"el":"Εύκολο","tr":"Kolay","ru":"Лёгкая"},"Normal":{"el":"Κανονικό","tr":"Normal","ru":"Обычная"},"Hard":{"el":"Δύσκολο","tr":"Zor","ru":"Сложная"},"Slow":{"el":"Αργά","tr":"Yavaş","ru":"Медленно"},"Fast":{"el":"Γρήγορα","tr":"Hızlı","ru":"Быстро"},"Turbo":{"el":"Τούρμπο","tr":"Turbo","ru":"Турбо"},"Classic":{"el":"Κλασικό","tr":"Klasik","ru":"Классика"},"Local":{"el":"Τοπικά","tr":"Yerel","ru":"Локальные"},"Global":{"el":"Παγκόσμια","tr":"Küresel","ru":"Мировые"},"You":{"el":"Εσύ","tr":"Sen","ru":"Вы"},"Anonymous":{"el":"Ανώνυμος","tr":"Anonim","ru":"Аноним"},"Your name":{"el":"Το όνομά σου","tr":"Adın","ru":"Ваше имя"},"Player":{"el":"Παίκτης","tr":"Oyuncu","ru":"Игрок"},"Player name":{"el":"Όνομα παίκτη","tr":"Oyuncu adı","ru":"Имя игрока"},"Player ID":{"el":"Κωδικός παίκτη","tr":"Oyuncu kimliği","ru":"ID игрока"},"Player ID copied":{"el":"Ο κωδικός αντιγράφηκε","tr":"Kimlik kopyalandı","ru":"ID игрока скопирован"},"Suggest a name":{"el":"Πρότεινε όνομα","tr":"Bir ad öner","ru":"Случайное имя"},"3-letter name":{"el":"Όνομα 3 γραμμάτων","tr":"3 harfli ad","ru":"Имя из 3 букв"},"3 letter name":{"el":"Όνομα 3 γραμμάτων","tr":"3 harfli ad","ru":"Имя из 3 букв"},"Loading…":{"el":"Φόρτωση…","tr":"Yükleniyor…","ru":"Загрузка…"},"Reset progress":{"el":"Μηδενισμός προόδου","tr":"İlerlemeyi sıfırla","ru":"Сбросить прогресс"},"Reset all data":{"el":"Διαγραφή όλων","tr":"Tüm verileri sıfırla","ru":"Удалить все данные"},"Progress reset.":{"el":"Η πρόοδος μηδενίστηκε.","tr":"İlerleme sıfırlandı.","ru":"Прогресс сброшен."},"Reset.":{"el":"Μηδενίστηκε.","tr":"Sıfırlandı.","ru":"Сброшено."},"Sharing unavailable":{"el":"Η κοινοποίηση δεν είναι διαθέσιμη","tr":"Paylaşım kullanılamıyor","ru":"Невозможно поделиться"},"No scores yet.":{"el":"Δεν υπάρχουν σκορ ακόμα.","tr":"Henüz skor yok.","ru":"Рекордов пока нет."},"No scores yet":{"el":"Δεν υπάρχουν σκορ ακόμα","tr":"Henüz skor yok","ru":"Рекордов пока нет"},"No global scores":{"el":"Κανένα παγκόσμιο σκορ","tr":"Küresel skor yok","ru":"Мировых рекордов нет"},"No global scores yet.":{"el":"Κανένα παγκόσμιο σκορ ακόμα.","tr":"Henüz küresel skor yok.","ru":"Мировых рекордов пока нет."},"No scores yet. Be the first.":{"el":"Κανένα σκορ ακόμα. Γίνε ο πρώτος.","tr":"Henüz skor yok. İlk sen ol.","ru":"Рекордов пока нет. Стань первым!"},"Today":{"el":"Σήμερα","tr":"Bugün","ru":"Сегодня"},"Hello":{"el":"Γεια","tr":"Merhaba","ru":"Привет"},"Mono":{"el":"Μονόχρωμο","tr":"Tek renk","ru":"Моно"},"Neon":{"el":"Νέον","tr":"Neon","ru":"Неон"},"Pastel":{"el":"Παστέλ","tr":"Pastel","ru":"Пастель"},"Gold":{"el":"Χρυσό","tr":"Altın","ru":"Золото"},"Marathon":{"el":"Μαραθώνιος","tr":"Maraton","ru":"Марафон"},"Keyboard":{"el":"Πληκτρολόγιο","tr":"Klavye","ru":"Клавиатура"},"Mouse":{"el":"Ποντίκι","tr":"Fare","ru":"Мышь"},"Touch":{"el":"Αφή","tr":"Dokunma","ru":"Касание"},"Game":{"el":"Παιχνίδι","tr":"Oyun","ru":"Игра"},"Games":{"el":"Παιχνίδια","tr":"Oyunlar","ru":"Игры"},"‹ Games":{"el":"‹ Παιχνίδια","tr":"‹ Oyunlar","ru":"‹ Игры"},"Back to games":{"el":"Πίσω στα παιχνίδια","tr":"Oyunlara dön","ru":"К играм"},"← Back to the arcade":{"el":"← Πίσω στα παιχνίδια","tr":"← Oyunlara dön","ru":"← К играм"},"Perfect":{"el":"Τέλειο","tr":"Mükemmel","ru":"Идеально"},"Perfect!":{"el":"Τέλειο!","tr":"Mükemmel!","ru":"Идеально!"},"Great":{"el":"Πολύ καλό","tr":"Harika","ru":"Отлично"},"Great!":{"el":"Πολύ καλό!","tr":"Harika!","ru":"Отлично!"},"Good":{"el":"Καλό","tr":"İyi","ru":"Хорошо"},"Good!":{"el":"Καλό!","tr":"İyi!","ru":"Хорошо!"},"Okay":{"el":"Οκ","tr":"Tamam","ru":"Норм"},"Okay!":{"el":"Οκ!","tr":"Tamam!","ru":"Норм!"},"OK":{"el":"Οκ","tr":"Tamam","ru":"ОК"},"Miss":{"el":"Άστοχο","tr":"Iska","ru":"Мимо"},"Miss!":{"el":"Άστοχο!","tr":"Iska!","ru":"Мимо!"},"Missed":{"el":"Χάθηκε","tr":"Kaçtı","ru":"Промах"},"Late":{"el":"Αργά","tr":"Geç","ru":"Поздно"},"Nice":{"el":"Ωραία","tr":"Güzel","ru":"Неплохо"},"Time up":{"el":"Τέλος χρόνου","tr":"Süre doldu","ru":"Время вышло"}};
  // dict: { "English text": { el: "...", tr: "..." } }, case-insensitive fallback
  var dict = Object.create(null);
  var lower = Object.create(null);
  var RULES = [
    [/^Level (\d+) locked$/i, { el: 'Επίπεδο $1, κλειδωμένο', tr: 'Seviye $1 kilitli', ru: 'Уровень $1 закрыт' }],
    [/^Level (\d+) \((\d+) stars?\)$/i, { el: 'Επίπεδο $1 ($2 αστέρια)', tr: 'Seviye $1 ($2 yıldız)', ru: 'Уровень $1 ($2 зв.)' }],
    [/^Locked — clear level (\d+) first\.$/, { el: 'Κλειδωμένο — πέρασε πρώτα το επίπεδο $1.', tr: 'Kilitli — önce $1. seviyeyi geç.', ru: 'Закрыто — сначала пройдите уровень $1.' }],
    [/^Need ([\d.,]+) total score$/i, { el: 'Χρειάζεσαι συνολικό σκορ $1', tr: 'Toplam $1 skor gerekli', ru: 'Нужно $1 общих очков' }],
    [/^(.+) costs ([\d.,]+) coins$/, { el: '$1: $2 νομίσματα', tr: '$1: $2 jeton', ru: '$1: $2 монет' }],
    [/^([\d.,]+[KMBT]?) lifetime grit$/i, { el: '$1 συνολική άμμος', tr: '$1 toplam kum', ru: '$1 песка за всё время' }],
    [/^NEED ([\d.,]+[KMBT]?) LIFETIME GRIT$/, { el: 'ΧΡΕΙΑΖΕΣΑΙ $1 ΣΥΝΟΛΙΚΗ ΑΜΜΟ', tr: '$1 TOPLAM KUM GEREKLİ', ru: 'НУЖНО $1 ПЕСКА ЗА ВСЁ ВРЕМЯ' }],
    [/^lvl (\d+)\/(\d+)$/, { el: 'επ. $1/$2', tr: 'sv. $1/$2', ru: 'ур. $1/$2' }],
    [/^Preview (.+)$/, { el: 'Προεπισκόπηση: $1', tr: 'Önizleme: $1', ru: 'Предпросмотр: $1' }],
    [/^(\d+) BPM · (.+)$/, { el: '$1 BPM · $2', tr: '$1 BPM · $2', ru: '$1 BPM · $2' }],
  ];
  function add(d) {
    for (var k in d) { dict[k] = d[k]; lower[k.toLowerCase()] = d[k]; }
  }
  function isUpper(s) { return /[A-Z]/.test(s) && s === s.toUpperCase(); }
  function up(s) { return lang === 'tr' ? s.toLocaleUpperCase('tr') : s.toLocaleUpperCase(lang); }
  function lookup(s) {
    var e = dict[s];
    if (e && e[lang] != null) return e[lang];
    e = lower[s.toLowerCase()];
    if (e && e[lang] != null) return isUpper(s) ? up(e[lang]) : e[lang];
    return null;
  }
  // "Score: 12", "BEST 40", "Level 3", "12 grit" style strings.
  var NUM = /^(.*?)([\s:·]*)([-+]?[\d.,]+\s*(?:m|s|x|%|ms)?)$/;
  var LEAD = /^([-+]?[\d.,]+\s*)(.+)$/;
  function t(s) {
    if (lang === 'en' || s == null) return s;
    var str = String(s);
    var m = str.match(/^(\s*)([\s\S]*?)(\s*)$/);
    var core = m[2];
    if (!core || !/[A-Za-z]/.test(core)) return str;
    var r = lookup(core);
    if (r == null) for (var ri = 0; ri < RULES.length; ri++) {
      var mm = core.match(RULES[ri][0]);
      if (mm && RULES[ri][1][lang] != null) {
        r = RULES[ri][1][lang].replace(/\$(\d)/g, function (_, n) { var v = mm[+n] || ''; var tv = lookup(v); return tv == null ? v : tv; });
        break;
      }
    }
    if (r == null) {
      var a = core.match(NUM);
      if (a && a[1] && /[A-Za-z]/.test(a[1])) {
        var lab = lookup(a[1].trim());
        if (lab != null) r = lab + a[2] + a[3];
      }
    }
    if (r == null) {
      var b = core.match(LEAD);
      if (b) { var tail = lookup(b[2].trim()); if (tail != null) r = b[1] + tail; }
    }
    if (r == null) {
      // trailing punctuation / emoji kept as is
      var c = core.match(/^([^A-Za-z]*)(.*?[A-Za-z.!?])([^A-Za-z]*)$/);
      if (c && (c[1] || c[3])) { var mid = lookup(c[2]); if (mid != null) r = c[1] + mid + c[3]; }
    }
    if (r == null && DEBUG) MISSING[core] = 1;
    return r == null ? str : m[1] + r + m[3];
  }

  var ATTRS = ['aria-label', 'title', 'placeholder', 'alt'];
  var done = new WeakMap();
  function tNode(n) {
    var v = n.nodeValue;
    if (done.get(n) === v) return;
    var r = t(v);
    if (r !== v) n.nodeValue = r;
    done.set(n, n.nodeValue);
  }
  function tEl(el) {
    if (!el || el.nodeType !== 1) return;
    var tag = el.tagName;
    if (tag === 'SCRIPT' || tag === 'STYLE' || el.hasAttribute('data-no-i18n')) return;
    for (var i = 0; i < ATTRS.length; i++) {
      var a = el.getAttribute(ATTRS[i]);
      if (a) { var r = t(a); if (r !== a) el.setAttribute(ATTRS[i], r); }
    }
    if ((tag === 'INPUT') && (el.type === 'button' || el.type === 'submit') && el.value) {
      var rv = t(el.value); if (rv !== el.value) el.value = rv;
    }
    var w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT, null);
    var n;
    while ((n = w.nextNode())) {
      if (n.nodeType === 3) {
        var p = n.parentNode;
        if (p && (p.tagName === 'SCRIPT' || p.tagName === 'STYLE' || (p.closest && p.closest('[data-no-i18n]')))) continue;
        tNode(n);
      } else {
        for (var j = 0; j < ATTRS.length; j++) {
          var av = n.getAttribute(ATTRS[j]);
          if (av) { var ar = t(av); if (ar !== av) n.setAttribute(ATTRS[j], ar); }
        }
      }
    }
  }
  function run() {
    if (lang === 'en') return;
    tEl(document.body);
    if (document.title) document.title = t(document.title);
    new MutationObserver(function (list) {
      for (var i = 0; i < list.length; i++) {
        var m = list[i];
        if (m.type === 'characterData') tNode(m.target);
        else if (m.type === 'attributes') tEl(m.target);
        else for (var k = 0; k < m.addedNodes.length; k++) {
          var a = m.addedNodes[k];
          if (a.nodeType === 3) tNode(a); else tEl(a);
        }
      }
    }).observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ATTRS });
  }

  // Canvas text
  if (window.CanvasRenderingContext2D) {
    var P = CanvasRenderingContext2D.prototype;
    ['fillText', 'strokeText', 'measureText'].forEach(function (fn) {
      var orig = P[fn];
      P[fn] = function (text) {
        var args = Array.prototype.slice.call(arguments);
        if (lang !== 'en' && typeof text === 'string') args[0] = t(text);
        return orig.apply(this, args);
      };
    });
  }

  // Native dialogs used by some games
  ['alert', 'confirm', 'prompt'].forEach(function (fn) {
    var o = window[fn];
    if (!o) return;
    window[fn] = function (msg) {
      var args = Array.prototype.slice.call(arguments);
      if (typeof msg === 'string') args[0] = t(msg);
      return o.apply(window, args);
    };
  });

  function setLang(l) {
    if (LANGS.indexOf(l) < 0) return;
    try { localStorage.setItem(KEY, l); } catch (e) {}
    var u = new URL(location.href);
    u.searchParams.set('lang', l);
    location.replace(u.toString());
  }

  window.MGI18n = { lang: lang, langs: LANGS, t: t, add: add, setLang: setLang, apply: function (el) { tEl(el || document.body); } };
  add(COMMON);
  if (window.MG_DICT) add(window.MG_DICT);
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', run);
  else run();
})();
