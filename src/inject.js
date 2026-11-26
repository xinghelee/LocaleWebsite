// Runs in the page's MAIN world at document_start, right after src/langs/<tag>.js.
(() => {
  const langs = self.__localeWebsiteLangs__;
  delete self.__localeWebsiteLangs__;
  if (!Array.isArray(langs) || !langs.length) return;

  const frozen = Object.freeze([...langs]);
  const getters = {
    get language() { return frozen[0]; },
    get languages() { return frozen; },
  };
  for (const name of ['language', 'languages']) {
    const get = Object.getOwnPropertyDescriptor(getters, name).get;
    Object.defineProperty(Navigator.prototype, name, { get, configurable: true, enumerable: true });
  }

  // Intl defaults to the browser UI locale; point the no-argument case at the chosen language.
  for (const name of ['DateTimeFormat', 'NumberFormat', 'Collator', 'PluralRules', 'RelativeTimeFormat', 'ListFormat']) {
    const Orig = Intl[name];
    if (typeof Orig !== 'function') continue;
    const Wrapped = new Proxy(Orig, {
      construct(target, args, newTarget) {
        if (args[0] === undefined) args = [frozen[0], ...args.slice(1)];
        return Reflect.construct(target, args, newTarget === Wrapped ? target : newTarget);
      },
      apply(target, thisArg, args) {
        if (args[0] === undefined) args = [frozen[0], ...args.slice(1)];
        return Reflect.apply(target, thisArg, args);
      },
    });
    Intl[name] = Wrapped;
  }

  // Next.js Pages Router sites with built-in i18n pick the language from the URL
  // (/zh/..., default locale unprefixed) and ignore Accept-Language, so redirect.
  if (window.top !== window) return;
  document.addEventListener('DOMContentLoaded', () => {
    let data;
    try {
      data = JSON.parse(document.getElementById('__NEXT_DATA__')?.textContent ?? '');
    } catch {
      return;
    }
    const { locale, locales, defaultLocale } = data ?? {};
    if (!locale || !Array.isArray(locales) || !defaultLocale) return;

    const byLower = new Map(locales.map((l) => [l.toLowerCase(), l]));
    const target = frozen.map((l) => byLower.get(l.toLowerCase())).find(Boolean);
    if (!target || target === locale) return;

    let rest = location.pathname;
    if (locale !== defaultLocale) {
      const prefix = `/${locale}`;
      if (rest === prefix) rest = '/';
      else if (rest.startsWith(`${prefix}/`)) rest = rest.slice(prefix.length);
      else return;
    }
    if (!/^[A-Za-z0-9-]+$/.test(target)) return;
    // Collapse leading slashes so a path like /zh//evil.com can't become a protocol-relative URL.
    rest = `/${rest.replace(/^\/+/, '')}`;
    const path = target === defaultLocale ? rest : `/${target}${rest === '/' ? '' : rest}`;
    const url = new URL(path + location.search + location.hash, location.origin);
    if (url.origin !== location.origin) return;
    location.replace(url.href);
  }, { once: true });
})();
