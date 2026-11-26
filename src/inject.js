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

  // Many sites pick the language from the URL and ignore Accept-Language, so send the
  // top frame to the page for the chosen language. Each finder returns a URL to go to,
  // null when the page is already right, or undefined when it doesn't apply.
  if (window.top !== window) return;

  const lower = (s) => s.toLowerCase();
  const base = (s) => lower(s).split('-')[0];
  // Exact tag (case-insensitive) first, then same base language (zh-CN -> zh, zh -> zh-CN).
  const pick = (available) =>
    frozen.map((l) => available.find((a) => lower(a) === lower(l))).find(Boolean) ??
    available.find((a) => base(a) === base(frozen[0]));

  // Next.js Pages Router i18n: /zh/..., default locale unprefixed.
  function nextJsTarget() {
    let data;
    try {
      data = JSON.parse(document.getElementById('__NEXT_DATA__')?.textContent ?? '');
    } catch {
      return undefined;
    }
    const { locale, locales, defaultLocale } = data ?? {};
    if (!locale || !Array.isArray(locales) || !defaultLocale) return undefined;

    const target = pick(locales);
    if (!target) return undefined;
    if (target === locale) return null;
    if (!/^[A-Za-z0-9-]+$/.test(target)) return undefined;

    let rest = location.pathname;
    if (locale !== defaultLocale) {
      const prefix = `/${locale}`;
      if (rest === prefix) rest = '/';
      else if (rest.startsWith(`${prefix}/`)) rest = rest.slice(prefix.length);
      else return undefined;
    }
    // Collapse leading slashes so a path like /zh//evil.com can't become a protocol-relative URL.
    rest = `/${rest.replace(/^\/+/, '')}`;
    const path = target === defaultLocale ? rest : `/${target}${rest === '/' ? '' : rest}`;
    return new URL(path + location.search + location.hash, location.origin);
  }

  // <link rel="alternate" hreflang="zh-CN" href="..."> (static sites, most CMSes).
  function hreflangTarget() {
    const alternates = new Map();
    for (const link of document.querySelectorAll('link[rel~="alternate"][hreflang][href]')) {
      const tag = link.hreflang;
      if (lower(tag) !== 'x-default' && !alternates.has(tag)) alternates.set(tag, link.href);
    }
    const target = pick([...alternates.keys()]);
    if (!target) return undefined;
    const pageLang = document.documentElement.lang;
    if (pageLang && pick([pageLang])) return null;
    const url = new URL(alternates.get(target), location.href);
    const strip = (u) => u.origin + u.pathname.replace(/\/(index\.html?)?$/, '');
    if (strip(url) === strip(new URL(location.href))) return null;
    url.hash = location.hash;
    return url;
  }

  document.addEventListener('DOMContentLoaded', () => {
    let url = nextJsTarget();
    if (url === undefined) url = hreflangTarget();
    if (!url || url.origin !== location.origin || url.href === location.href) return;
    location.replace(url.href);
  }, { once: true });
})();
