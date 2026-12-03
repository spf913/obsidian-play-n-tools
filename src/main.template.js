/* Play n Tools for Obsidian.
   Plain JavaScript, no dependencies, no network requests, no tracking.
   The list of games and tools ships inside this file; picking an item opens the page
   in your web browser, or inserts a Markdown link to it into the note you are editing. */
'use strict';

var obsidian = require('obsidian');

var RAW = /*@DATA@*/;
var VIEW_TYPE = 'play-n-tools-view';

function buildData() {
  var names = {};
  RAW.categories.forEach(function (c) { names[c[0]] = c[1]; });
  var items = RAW.products.map(function (p) {
    return { slug: p[0], title: p[1], kind: p[2], path: p[3], summary: p[4], cat: p[5], num: p[6] };
  });
  return { site: RAW.site.replace(/\/+$/, ''), categories: RAW.categories, names: names, items: items };
}
var DATA = buildData();

function urlOf(item) { return DATA.site + item.path; }
function openItem(item) { if (item) { window.open(urlOf(item), '_blank'); } }
function linkOf(item) { return '[' + item.title.replace(/([\[\]])/g, '\\$1') + '](' + urlOf(item) + ')'; }
function randomOf(kind) {
  var pool = DATA.items.filter(function (it) { return it.kind === kind; });
  return pool[Math.floor(Math.random() * pool.length)];
}
function newest(n) { return DATA.items.slice().sort(function (a, b) { return b.num - a.num; }).slice(0, n); }
function matches(item, words) {
  var text = (item.title + ' ' + item.summary + ' ' + (DATA.names[item.cat] || '')).toLowerCase();
  return words.every(function (w) { return text.indexOf(w) >= 0; });
}

/* ---- search window (fuzzy search over titles, categories and summaries) ---- */
class ItemModal extends obsidian.FuzzySuggestModal {
  constructor(app, placeholder, onPick, list) {
    super(app);
    this.onPick = onPick;
    this.list = list || DATA.items;
    this.setPlaceholder(placeholder);
  }
  getItems() { return this.list; }
  getItemText(item) { return item.title + ' ' + (DATA.names[item.cat] || '') + ' ' + item.summary; }
  renderSuggestion(match, el) {
    var item = match.item;
    el.addClass('pnt-suggestion');
    var top = el.createDiv({ cls: 'pnt-suggestion-title' });
    top.createSpan({ text: item.title });
    top.createSpan({ cls: 'pnt-badge', text: (item.kind === 'game' ? 'Game' : 'Tool') + ' · ' + (DATA.names[item.cat] || '') });
    el.createDiv({ cls: 'pnt-suggestion-note', text: item.summary });
  }
  onChooseItem(item) { this.onPick(item); }
}

class CategoryModal extends obsidian.FuzzySuggestModal {
  constructor(app, onPick) { super(app); this.onPick = onPick; this.setPlaceholder('Choose a category'); }
  getItems() { return DATA.categories.filter(function (c) { return DATA.items.some(function (it) { return it.cat === c[0]; }); }); }
  getItemText(c) { return c[1]; }
  onChooseItem(c) { this.onPick(c); }
}

/* ---- side panel ---- */
class PlayNToolsView extends obsidian.ItemView {
  constructor(leaf, plugin) { super(leaf); this.plugin = plugin; this.query = ''; this.cat = 'newest'; }
  getViewType() { return VIEW_TYPE; }
  getDisplayText() { return 'Play n Tools'; }
  getIcon() { return 'gamepad-2'; }
  async onOpen() {
    var root = this.contentEl;
    root.empty();
    root.addClass('pnt-view');
    var self = this;
    var input = root.createEl('input', { type: 'search', cls: 'pnt-search', attr: { placeholder: 'Search ' + DATA.items.length + ' games and tools', 'aria-label': 'Search games and tools' } });
    var select = root.createEl('select', { cls: 'dropdown pnt-select', attr: { 'aria-label': 'Category' } });
    select.createEl('option', { value: 'newest', text: 'Newest' });
    DATA.categories.forEach(function (c) { select.createEl('option', { value: c[0], text: c[1] }); });
    this.listEl = root.createDiv({ cls: 'pnt-list' });
    input.addEventListener('input', function () { self.query = input.value; self.renderList(); });
    select.addEventListener('change', function () { self.cat = select.value; self.renderList(); });
    this.renderList();
  }
  renderList() {
    var self = this;
    var words = this.query.toLowerCase().split(/\s+/).filter(function (w) { return w; });
    var list;
    if (words.length) { list = DATA.items.filter(function (it) { return matches(it, words) && (self.cat === 'newest' || it.cat === self.cat); }).slice(0, 100); }
    else if (this.cat === 'newest') { list = newest(30); }
    else { list = DATA.items.filter(function (it) { return it.cat === self.cat; }); }
    this.listEl.empty();
    if (!list.length) { this.listEl.createDiv({ cls: 'pnt-empty', text: 'Nothing found.' }); return; }
    list.forEach(function (item) {
      var row = self.listEl.createDiv({ cls: 'pnt-row' });
      var main = row.createEl('button', { cls: 'pnt-open', attr: { 'aria-label': 'Open ' + item.title + ' in your browser' } });
      main.createDiv({ cls: 'pnt-row-title', text: item.title });
      main.createDiv({ cls: 'pnt-row-note', text: item.summary });
      main.addEventListener('click', function () { openItem(item); });
      var add = row.createEl('button', { cls: 'pnt-link clickable-icon', attr: { 'aria-label': 'Insert a link to ' + item.title + ' in the current note' } });
      obsidian.setIcon(add, 'link');
      add.addEventListener('click', function () { self.plugin.insertLink(item); });
    });
  }
  async onClose() { this.contentEl.empty(); }
}

/* ---- the plugin ---- */
class PlayNToolsPlugin extends obsidian.Plugin {
  async onload() {
    var self = this;
    this.registerView(VIEW_TYPE, function (leaf) { return new PlayNToolsView(leaf, self); });
    this.addRibbonIcon('gamepad-2', 'Search Play n Tools', function () { self.search(); });
    this.addCommand({ id: 'search', name: 'Search games and tools', callback: function () { self.search(); } });
    this.addCommand({ id: 'browse-category', name: 'Browse by category', callback: function () {
      new CategoryModal(self.app, function (c) {
        new ItemModal(self.app, 'Search ' + c[1], openItem, DATA.items.filter(function (it) { return it.cat === c[0]; })).open();
      }).open();
    } });
    this.addCommand({ id: 'insert-link', name: 'Insert a link to a game or tool', editorCallback: function (editor) {
      new ItemModal(self.app, 'Pick a game or tool to link to', function (item) { editor.replaceSelection(linkOf(item)); }).open();
    } });
    this.addCommand({ id: 'random-game', name: 'Open a random game', callback: function () { openItem(randomOf('game')); } });
    this.addCommand({ id: 'random-tool', name: 'Open a random tool', callback: function () { openItem(randomOf('tool')); } });
    this.addCommand({ id: 'open-panel', name: 'Open the side panel', callback: function () { self.activateView(); } });
    this.addCommand({ id: 'open-website', name: 'Open the website', callback: function () { window.open(DATA.site + '/', '_blank'); } });
  }
  search() { new ItemModal(this.app, 'Search ' + DATA.items.length + ' games and tools, then press Enter to open', openItem).open(); }
  insertLink(item) {
    var view = this.app.workspace.getActiveViewOfType(obsidian.MarkdownView);
    if (!view) { new obsidian.Notice('Open a note first, then insert the link.'); return; }
    view.editor.replaceSelection(linkOf(item));
    new obsidian.Notice('Link to ' + item.title + ' inserted.');
  }
  async activateView() {
    var ws = this.app.workspace;
    var leaves = ws.getLeavesOfType(VIEW_TYPE);
    var leaf = leaves.length ? leaves[0] : ws.getRightLeaf(false);
    if (!leaf) { return; }
    if (!leaves.length) { await leaf.setViewState({ type: VIEW_TYPE, active: true }); }
    ws.revealLeaf(leaf);
  }
}

module.exports = PlayNToolsPlugin;
