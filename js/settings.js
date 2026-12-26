// Pengaturan: suasana menu tersimpan di perangkat, kualitas grafis dikunci ke Ultra
(function () {
  var KEY = 'tli_settings_v1';
  var data = { quality: 'ultra', mood: 'siang' };
  try {
    var s = JSON.parse(localStorage.getItem(KEY));
    if (s && (s.mood === 'siang' || s.mood === 'senja' || s.mood === 'mendung')) {
      data.mood = s.mood;
    }
  } catch (e) {}
  var listeners = [];
  window.Settings = {
    data: data,
    set: function (k, v) {
      if (k === 'quality') v = 'ultra';
      data[k] = v;
      try { localStorage.setItem(KEY, JSON.stringify({ quality: 'ultra', mood: data.mood })); } catch (e) {}
      listeners.forEach(function (f) { f(k, v); });
    },
    onChange: function (f) { listeners.push(f); }
  };
})();
