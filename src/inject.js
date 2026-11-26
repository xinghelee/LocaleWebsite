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
})();
