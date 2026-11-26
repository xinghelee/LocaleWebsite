import { LANGUAGES, acceptLanguage } from './languages.js';

const RESOURCE_TYPES = [
  'main_frame', 'sub_frame', 'stylesheet', 'script', 'image', 'font', 'object',
  'xmlhttprequest', 'ping', 'csp_report', 'media', 'websocket', 'webtransport', 'webbundle', 'other',
];

const patterns = (domain) => [`*://${domain}/*`, `*://*.${domain}/*`];
const isSubdomainOf = (child, parent) => child.endsWith(`.${parent}`);

async function sync() {
  const { rules = {} } = await chrome.storage.local.get('rules');
  const entries = Object.entries(rules).filter(([, lang]) => LANGUAGES.includes(lang));
  const domains = entries.map(([d]) => d);
  // A more specific configured subdomain wins over its parent domain.
  const subdomainsOf = (domain) => domains.filter((d) => isSubdomainOf(d, domain));

  const oldRules = await chrome.declarativeNetRequest.getDynamicRules();
  const addRules = entries.flatMap(([domain, lang], i) => {
    const action = {
      type: 'modifyHeaders',
      requestHeaders: [{ header: 'accept-language', operation: 'set', value: acceptLanguage(lang) }],
    };
    const excluded = subdomainsOf(domain);
    return [
      // Requests to the site itself (page, API, assets on its subdomains).
      {
        id: i * 2 + 1,
        priority: 2,
        action,
        condition: {
          requestDomains: [domain],
          ...(excluded.length && { excludedRequestDomains: excluded }),
          resourceTypes: RESOURCE_TYPES,
        },
      },
      // Requests the site makes to other hosts (CDNs, third-party APIs).
      {
        id: i * 2 + 2,
        priority: 1,
        action,
        condition: {
          initiatorDomains: [domain],
          ...(excluded.length && { excludedInitiatorDomains: excluded }),
          resourceTypes: RESOURCE_TYPES,
        },
      },
    ];
  });
  await chrome.declarativeNetRequest.updateDynamicRules({
    removeRuleIds: oldRules.map((r) => r.id),
    addRules,
  });

  const oldScripts = await chrome.scripting.getRegisteredContentScripts();
  if (oldScripts.length) {
    await chrome.scripting.unregisterContentScripts({ ids: oldScripts.map((s) => s.id) });
  }
  if (entries.length) {
    await chrome.scripting.registerContentScripts(
      entries.map(([domain, lang], i) => {
        const excludeMatches = subdomainsOf(domain).flatMap(patterns);
        return {
          id: `site-${i}`,
          matches: patterns(domain),
          ...(excludeMatches.length && { excludeMatches }),
          js: [`src/langs/${lang}.js`, 'src/inject.js'],
          world: 'MAIN',
          runAt: 'document_start',
          allFrames: true,
          matchOriginAsFallback: true,
        };
      }),
    );
  }
}

let queue = Promise.resolve();
const scheduleSync = () => {
  queue = queue.then(sync).catch((e) => console.error('[LocaleWebsite] sync failed', e));
  return queue;
};

chrome.runtime.onInstalled.addListener(scheduleSync);
chrome.runtime.onStartup.addListener(scheduleSync);
chrome.storage.onChanged.addListener((changes, area) => {
  if (area === 'local' && changes.rules) scheduleSync();
});
chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
  if (msg?.type === 'sync') {
    scheduleSync().then(() => sendResponse(true));
    return true;
  }
});
