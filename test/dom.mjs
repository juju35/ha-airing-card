// A small DOM for the tests of the in-place redraw (rcMorph): elements, text nodes, templates and a shadow root, an
// HTML parser enough for the cards' own markup (SVG, self-closing tags, a <style> block, the entities rcEsc writes),
// simple selectors (tag, .class, [attr], [attr="v"], :scope, descendant and child combinators, comma lists) and event
// listeners that honour an AbortSignal and are counted. No dependency, no browser.
const VOID = new Set(["area", "base", "br", "col", "embed", "hr", "img", "input", "link", "meta", "source", "track", "wbr"]);
const RAW = new Set(["style", "script"]);
const decode = (s) =>
  s.replace(/&(amp|lt|gt|quot|#39|nbsp);/g, (_, e) => ({ amp: "&", lt: "<", gt: ">", quot: '"', "#39": "'", nbsp: " " })[e]);

class Node {
  constructor(type, name) {
    this.nodeType = type;
    this.nodeName = name;
    this.parentNode = null;
    this._kids = [];
  }
  get childNodes() {
    return this._kids;
  }
  get firstChild() {
    return this._kids[0] ?? null;
  }
  get nextSibling() {
    const k = this.parentNode?._kids;
    return k ? (k[k.indexOf(this) + 1] ?? null) : null;
  }
  get children() {
    return this._kids.filter((n) => n.nodeType === 1);
  }
  get textContent() {
    return this.nodeType === 3 ? this.nodeValue : this._kids.map((n) => n.textContent).join("");
  }
  insertBefore(node, ref) {
    if (node.nodeType === 11) {
      for (const n of [...node._kids]) this.insertBefore(n, ref);
      return node;
    }
    node.parentNode?.removeChild(node);
    const i = ref ? this._kids.indexOf(ref) : -1;
    if (i < 0) this._kids.push(node);
    else this._kids.splice(i, 0, node);
    node.parentNode = this;
    return node;
  }
  appendChild(node) {
    return this.insertBefore(node, null);
  }
  removeChild(node) {
    const i = this._kids.indexOf(node);
    if (i >= 0) this._kids.splice(i, 1);
    node.parentNode = null;
    return node;
  }
  remove() {
    this.parentNode?.removeChild(this);
  }
  set innerHTML(html) {
    for (const n of [...this._kids]) this.removeChild(n);
    parse(html, this.nodeName === "TEMPLATE" ? this.content : this);
  }
  get innerHTML() {
    return this._kids.map(serialize).join("");
  }
  getRootNode() {
    let n = this;
    while (n.parentNode) n = n.parentNode;
    return n;
  }
  querySelectorAll(sel) {
    const out = [];
    const walk = (n) => {
      for (const k of n._kids) {
        if (k.nodeType !== 1) continue;
        if (matches(k, sel, this)) out.push(k);
        walk(k);
      }
    };
    walk(this);
    return out;
  }
  querySelector(sel) {
    return this.querySelectorAll(sel)[0] ?? null;
  }
  // Listeners by type, each one counted until its signal aborts (see `listenerCount`).
  addEventListener(type, fn, opts) {
    const signal = opts?.signal;
    if (signal?.aborted) return;
    this.listeners ||= {};
    const set = (this.listeners[type] ||= new Set());
    set.add(fn);
    signal?.addEventListener("abort", () => set.delete(fn));
  }
  removeEventListener(type, fn) {
    this.listeners?.[type]?.delete(fn);
  }
  listenerCount(type) {
    return this.listeners?.[type]?.size ?? 0;
  }
  dispatchEvent(ev) {
    ev.target ??= this;
    for (let n = this; n; n = n.parentNode ?? n.host) {
      for (const fn of [...(n.listeners?.[ev.type] || [])]) fn(ev);
      if (!ev.bubbles || ev._stopped) break;
    }
    return true;
  }
}

class Text extends Node {
  constructor(value) {
    super(3, "#text");
    this.nodeValue = value;
  }
}

class Element extends Node {
  constructor(tag) {
    super(1, tag.toUpperCase());
    this.localName = tag.toLowerCase();
    this._attrs = new Map();
    this.style = {};
    if (this.nodeName === "TEMPLATE") this.content = new Fragment();
  }
  get attributes() {
    return [...this._attrs].map(([name, value]) => ({ name, value }));
  }
  getAttribute(n) {
    return this._attrs.has(n) ? this._attrs.get(n) : null;
  }
  setAttribute(n, v) {
    this._attrs.set(n, String(v));
  }
  hasAttribute(n) {
    return this._attrs.has(n);
  }
  removeAttribute(n) {
    this._attrs.delete(n);
  }
  toggleAttribute(n, force) {
    const on = force ?? !this._attrs.has(n);
    if (on) this._attrs.set(n, "");
    else this._attrs.delete(n);
    return on;
  }
  get className() {
    return this.getAttribute("class") ?? "";
  }
  set className(v) {
    this.setAttribute("class", v);
  }
  get title() {
    return this.getAttribute("title") ?? "";
  }
  set title(v) {
    this.setAttribute("title", v);
  }
  get classList() {
    const list = () => this.className.split(/\s+/).filter(Boolean);
    const set = (l) => this.setAttribute("class", l.join(" "));
    return {
      contains: (c) => list().includes(c),
      add: (...c) => set([...new Set([...list(), ...c])]),
      remove: (...c) => set(list().filter((x) => !c.includes(x))),
      toggle: (c, force) => {
        const on = force ?? !list().includes(c);
        set(on ? [...new Set([...list(), c])] : list().filter((x) => x !== c));
        return on;
      },
    };
  }
  get dataset() {
    const out = {};
    for (const [n, v] of this._attrs) if (n.startsWith("data-")) out[n.slice(5).replace(/-([a-z])/g, (_, c) => c.toUpperCase())] = v;
    return out;
  }
  get parentElement() {
    return this.parentNode?.nodeType === 1 ? this.parentNode : null;
  }
  closest(sel) {
    for (let n = this; n?.nodeType === 1; n = n.parentNode) if (matches(n, sel, null)) return n;
    return null;
  }
  click() {
    this.dispatchEvent({ type: "click", bubbles: true, detail: 1, stopPropagation() { this._stopped = true; }, composedPath: () => [] });
  }
  focus() {
    const root = this.getRootNode();
    if (root.nodeType === 11) root.activeElement = this;
  }
}

class Fragment extends Node {
  constructor() {
    super(11, "#document-fragment");
    this.activeElement = null;
  }
}

// One combinator-free part of a selector: tag, classes, attributes, :scope.
const compound = (s) => {
  const out = { tag: null, classes: [], attrs: [], scope: false };
  const re = /(:scope)|\.([\w-]+)|\[([\w-]+)(?:="([^"]*)")?\]|([\w-]+|\*)/g;
  for (const m of s.matchAll(re)) {
    if (m[1]) out.scope = true;
    else if (m[2]) out.classes.push(m[2]);
    else if (m[3]) out.attrs.push([m[3], m[4]]);
    else if (m[5] && m[5] !== "*") out.tag = m[5].toUpperCase();
  }
  return out;
};
const fits = (el, c, scope) =>
  (!c.scope || el === scope) &&
  (!c.tag || el.nodeName === c.tag) &&
  c.classes.every((k) => el.classList.contains(k)) &&
  c.attrs.every(([n, v]) => el.hasAttribute(n) && (v === undefined || el.getAttribute(n) === v));
const matches = (el, sel, scope) =>
  sel.split(",").some((one) => {
    const parts = one.trim().replace(/\s*>\s*/g, " > ").split(/\s+/);
    const test = (node, i) => {
      if (!node || node.nodeType !== 1 || !fits(node, compound(parts[i]), scope)) return false;
      if (i === 0) return true;
      if (parts[i - 1] === ">") return i - 2 >= 0 && test(node.parentNode, i - 2);
      for (let p = node.parentNode; p && p.nodeType === 1; p = p.parentNode) if (test(p, i - 1)) return true;
      return false;
    };
    return test(el, parts.length - 1);
  });

// The markup into `into`: tags, self-closing tags, void elements, raw <style>, text with its entities decoded.
const parse = (html, into) => {
  let cur = into;
  const re = /<!--[^]*?-->|<\/([\w-]+)\s*>|<([\w-]+)((?:\s+[\w:-]+(?:\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+))?)*)\s*(\/?)>|([^<]+)/g;
  let m;
  while ((m = re.exec(html))) {
    if (m[1]) {
      for (let n = cur; n && n !== into; n = n.parentNode) {
        if (n.localName === m[1].toLowerCase()) {
          cur = n.parentNode;
          break;
        }
      }
    } else if (m[2]) {
      const el = new Element(m[2]);
      for (const a of m[3].matchAll(/([\w:-]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+)))?/g)) el.setAttribute(a[1], decode(a[2] ?? a[3] ?? a[4] ?? ""));
      cur.appendChild(el);
      if (RAW.has(el.localName)) {
        const end = html.indexOf(`</${el.localName}>`, re.lastIndex);
        el.appendChild(new Text(html.slice(re.lastIndex, end)));
        re.lastIndex = end + el.localName.length + 3;
      } else if (!m[4] && !VOID.has(el.localName)) {
        cur = el.nodeName === "TEMPLATE" ? el.content : el;
      }
    } else if (m[5] !== undefined) {
      cur.appendChild(new Text(decode(m[5])));
    }
  }
};

const serialize = (n) =>
  n.nodeType === 3
    ? n.nodeValue
    : `<${n.localName}${n.attributes.map((a) => ` ${a.name}="${a.value}"`).join("")}>${n._kids.map(serialize).join("")}</${n.localName}>`;

export const dom = {
  createElement: (tag) => new Element(tag),
  shadowRoot: (host) => Object.assign(new Fragment(), { host }),
};
