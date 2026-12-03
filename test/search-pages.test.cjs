const assert = require("node:assert/strict");
const path = require("node:path");
const test = require("node:test");
const loadTs = require("./load-ts.cjs");

const root = path.resolve("test-vault");
const wiki = { name: "wiki", repoPath: "repo", wikiRoot: "repo/wiki" };
const rows = Array.from({ length: 10 }, (_, index) => ({
	file: path.join(root, "repo", "wiki", `page-${index}.md`),
	title: `Page ${index}`,
	snippet: "Excerpt",
}));

class TFile {
	constructor(filePath) {
		this.path = filePath;
		this.basename = path.basename(filePath, ".md");
		this.extension = "md";
	}
}

class Modal {
	constructor(app) { this.app = app; this.contentEl = {}; }
	close() {}
}

class Setting {
	static rows = [];
	constructor() {
		this.nameEl = { createSpan: (badge) => { this.badge = badge; } };
		Setting.rows.push(this);
	}
	setName(name) { this.name = name; return this; }
	setDesc(description) { this.description = description; return this; }
	addButton(callback) {
		const button = { setButtonText: () => button, setDisabled: () => button, onClick: () => button };
		callback(button);
		return this;
	}
}

class Menu {
	static titles = [];
	addItem(callback) {
		const item = { setTitle: (title) => { Menu.titles.push(title); return item; }, onClick: () => item };
		callback(item);
		return this;
	}
	showAtPosition() {}
}

class Notice { hide() {} }

const app = {
	vault: { getAbstractFileByPath: (filePath) => new TFile(filePath) },
	workspace: { getActiveViewOfType: () => null },
};
const newPage = { loadWikis: () => [wiki], wikiForAbsPath: () => wiki };

test("ten search rows use one qmd response and carry no count badges", async () => {
	let calls = 0;
	Setting.rows = [];
	const search = loadTs("search-pages.ts", {
		obsidian: { Modal, Setting, TFile, Notice },
		"./new-page": newPage,
		"./paniolo": { runPaniolo: async () => { calls++; return { code: 0, stdout: JSON.stringify({ results: rows }) }; } },
	});
	const modal = new search.SearchPagesModal({ app, configRoot: root, vaultRoot: root, binary: "paniolo", sourceView: null });
	modal.queryInput = { value: "page" };
	modal.resultsEl = { empty() {}, setText() {} };
	await modal.search();
	assert.equal(calls, 1);
	assert.equal(Setting.rows.length, 10);
	assert.equal(Setting.rows[3].name, "Page 3 · wiki");
	assert.equal(Setting.rows.some((row) => row.badge), false);
});

test("five related and selection results come from one qmd call", async () => {
	let calls = 0;
	Menu.titles = [];
	const previousWindow = global.window;
	global.window = { innerWidth: 800, innerHeight: 600 };
	try {
		const related = loadTs("related-pages.ts", {
			obsidian: { Menu, Notice, TFile, MarkdownView: class {} },
			"./new-page": newPage,
			"./paniolo": { runPaniolo: async () => { calls++; return { code: 0, stdout: JSON.stringify({ results: rows }) }; } },
		});
		await related.searchRelatedPages({ app, file: new TFile("repo/wiki/current.md"), configRoot: root, vaultRoot: root, binary: "paniolo", selectedText: "selected text" });
		assert.equal(calls, 1);
		assert.equal(Menu.titles.length, 5);
		assert.equal(Menu.titles[3], "Page 3 · wiki");
	} finally {
		global.window = previousWindow;
	}
});
