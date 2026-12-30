(function () {
  try {
    var theme = localStorage.getItem('tabnegar:theme');
    var meta = document.querySelector('meta[name="color-scheme"]');
    if (meta) {
      meta.setAttribute(
        'content',
        theme === 'light' || theme === 'dark' ? theme : 'light dark'
      );
    }
    var accent = localStorage.getItem('tabnegar:accent');
    if (
      accent === 'cobalt' ||
      accent === 'slate' ||
      accent === 'emerald' ||
      accent === 'amber' ||
      accent === 'rose'
    ) {
      document.documentElement.dataset.accent = accent;
    } else {
      document.documentElement.dataset.accent = 'cobalt';
    }
  } catch (_) {
    document.documentElement.dataset.accent = 'cobalt';
  }
})();
