import { LANGUAGES } from './languages.js';

const $ = (id) => document.getElementById(id);
const displayNames = new Intl.DisplayNames([navigator.language], { type: 'language' });
const labelOf = (tag) => `${displayNames.of(tag)} (${tag})`;

function fillSelect(select, withDefault) {
  if (withDefault) select.add(new Option('跟随浏览器默认', ''));
  for (const tag of LANGUAGES) select.add(new Option(labelOf(tag), tag));
}

function normalizeDomain(input) {
  let s = input.trim().toLowerCase();
  if (!s) return '';
  if (!/^[a-z]+:\/\//.test(s)) s = `http://${s}`;
  try {
    return new URL(s).hostname.replace(/^www\./, '');
  } catch {
    return '';
  }
}

async function getRules() {
  const { rules = {} } = await chrome.storage.local.get('rules');
  return rules;
}

async function saveRules(rules) {
  await chrome.storage.local.set({ rules });
  await chrome.runtime.sendMessage({ type: 'sync' });
}

// The configured domain that applies to `host` (exact or the closest parent).
function matchDomain(rules, host) {
  return Object.keys(rules)
    .filter((d) => host === d || host.endsWith(`.${d}`))
    .sort((a, b) => b.length - a.length)[0];
}

let tab;
let host = '';

async function reloadIfAffected(domain) {
  if (tab && host && (host === domain || host.endsWith(`.${domain}`))) {
    await chrome.tabs.reload(tab.id);
  }
}

async function render() {
  const rules = await getRules();

  const matched = host && matchDomain(rules, host);
  $('current-lang').value = matched ? rules[matched] : '';
  $('hint').textContent = matched && matched !== host ? `继承自 ${matched} 的设置` : '';

  const list = $('rules');
  list.replaceChildren();
  const domains = Object.keys(rules).sort();
  for (const domain of domains) {
    const li = document.createElement('li');
    const name = Object.assign(document.createElement('span'), { className: 'domain', textContent: domain });
    const lang = Object.assign(document.createElement('span'), { className: 'lang', textContent: labelOf(rules[domain]) });
    const remove = Object.assign(document.createElement('button'), { className: 'remove', textContent: '×', title: '删除' });
    remove.addEventListener('click', async () => {
      const next = await getRules();
      delete next[domain];
      await saveRules(next);
      await reloadIfAffected(domain);
      render();
    });
    li.append(name, lang, remove);
    list.append(li);
  }
  $('count').textContent = domains.length ? `(${domains.length})` : '';
  $('empty').hidden = domains.length > 0;
}

async function init() {
  fillSelect($('current-lang'), true);
  fillSelect($('add-lang'), false);

  [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  try {
    const url = new URL(tab?.url ?? '');
    if (url.protocol === 'http:' || url.protocol === 'https:') host = url.hostname.replace(/^www\./, '');
  } catch {}

  if (host) {
    $('host').textContent = host;
    $('add-domain').value = host;
  } else {
    $('host').textContent = '当前页面不支持';
    $('current-lang').disabled = true;
  }

  $('current-lang').addEventListener('change', async (e) => {
    const rules = await getRules();
    // Editing an inherited setting changes the parent domain's rule; otherwise this host's.
    const domain = matchDomain(rules, host) ?? host;
    if (e.target.value) rules[domain] = e.target.value;
    else delete rules[domain];
    await saveRules(rules);
    await reloadIfAffected(domain);
    render();
  });

  $('add-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const domain = normalizeDomain($('add-domain').value);
    if (!domain) return;
    const rules = await getRules();
    rules[domain] = $('add-lang').value;
    await saveRules(rules);
    await reloadIfAffected(domain);
    render();
  });

  render();
}

init();
