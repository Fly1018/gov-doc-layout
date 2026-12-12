"use strict";

const {
    Plugin,
    Setting,
    showMessage,
} = require("siyuan");

const STORAGE = "config.json";
const SAVE_DELAY = 300;

const DEFAULT_CONFIG = {
    enabled: false,
    font: "fangsong",
    scale: "100",
    paper: "a4",
    background: "white",
    shadow: true,
    hideBreadcrumb: true,
};

const FONTS = ["fangsong", "simsun", "kaiti"];
const SCALES = ["100", "125", "150"];
const PAPERS = ["a4", "full"];
const BACKGROUNDS = ["white", "parchment"];

// 公文排版：把编辑器页面呈现为 A4 公文纸（GB/T 9704 版心与字体），
// 仅改变页面观感与排版，不改变文档内容，也不做导出转换。
class GovDocLayout extends Plugin {
    constructor(options) {
        super(options);
        this.config = {...DEFAULT_CONFIG};
        this.saveTimer = null;
        this.tagTimer = null;
        this.observer = null;
    }

    async onload() {
        await this.loadConfig();

        this.setting = new Setting({
            confirmCallback: () => void this.persist(),
        });
        this.buildSettingItems();

        this.addCommand({
            langKey: "toggleGovLayout",
            execute: () => this.toggle(),
        });

        this.applyBodyState();
    }

    onLayoutReady() {
        this.observer = new MutationObserver(() => this.scheduleTag());
        this.observer.observe(document.body, {childList: true, subtree: true, characterData: true});
        this.tagBlocks();
    }

    onunload() {
        if (this.saveTimer) {
            clearTimeout(this.saveTimer);
            this.saveTimer = null;
        }
        if (this.tagTimer) {
            clearTimeout(this.tagTimer);
            this.tagTimer = null;
        }
        if (this.observer) {
            this.observer.disconnect();
            this.observer = null;
        }
        document.querySelectorAll("[data-gwy-level], [data-gwy-flush], [data-gwy-sign]").forEach((block) => {
            delete block.dataset.gwyLevel;
            delete block.dataset.gwyFlush;
            delete block.dataset.gwySign;
        });
        document.body.classList.remove("gwy-on", "gwy-font-fangsong", "gwy-font-simsun", "gwy-font-kaiti",
            "gwy-paper-a4", "gwy-paper-full", "gwy-bg-parchment",
            "gwy-shadow", "gwy-hide-breadcrumb");
        document.body.style.removeProperty("--gwy-scale");
    }

    t(key, fallback) {
        const value = this.i18n ? this.i18n[key] : "";
        return typeof value === "string" && value ? value : fallback;
    }

    // ---------------------------------------------------------------- 配置

    normalizeConfig(raw) {
        const config = {...DEFAULT_CONFIG};
        if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
            return config;
        }
        if (typeof raw.enabled === "boolean") {
            config.enabled = raw.enabled;
        }
        if (FONTS.includes(raw.font)) {
            config.font = raw.font;
        }
        if (SCALES.includes(raw.scale)) {
            config.scale = raw.scale;
        }        if (PAPERS.includes(raw.paper)) {
            config.paper = raw.paper;
        }
        if (BACKGROUNDS.includes(raw.background)) {
            config.background = raw.background;
        }
        if (typeof raw.shadow === "boolean") {
            config.shadow = raw.shadow;
        }
        if (typeof raw.hideBreadcrumb === "boolean") {
            config.hideBreadcrumb = raw.hideBreadcrumb;
        }
        return config;
    }

    async loadConfig() {
        try {
            const raw = await this.loadData(STORAGE);
            this.config = this.normalizeConfig(raw);
        } catch (error) {
            console.warn("[gov-doc-layout] load config failed", error);
        }
    }

    scheduleSave() {
        if (this.saveTimer) {
            clearTimeout(this.saveTimer);
        }
        this.saveTimer = setTimeout(() => {
            this.saveTimer = null;
            void this.persist();
        }, SAVE_DELAY);
    }

    async persist() {
        if (this.saveTimer) {
            clearTimeout(this.saveTimer);
            this.saveTimer = null;
        }
        try {
            const response = await this.saveData(STORAGE, this.config);
            if (response && response.code !== 0) {
                throw {msg: response.msg || this.t("saveFailed", "Failed to save settings")};
            }
        } catch (error) {
            showMessage((error && error.msg) || this.t("saveFailed", "Failed to save settings"), 6000, "error");
        }
    }

    // ---------------------------------------------------------------- 设置面板

    buildSettingItems() {
        this.setting.addItem({
            title: this.t("enabledTitle", "Enable government document layout"),
            description: this.t("enabledDesc", "Turn the editor page into an A4 official document sheet"),
            createActionElement: () => {
                const checkbox = document.createElement("input");
                checkbox.type = "checkbox";
                checkbox.className = "b3-switch fn__flex-center";
                checkbox.checked = this.config.enabled;
                checkbox.addEventListener("change", () => {
                    this.config.enabled = checkbox.checked;
                    this.applyBodyState();
                    this.scheduleSave();
                });
                return checkbox;
            },
        });

        this.setting.addItem({
            title: this.t("fontTitle", "Body font"),
            description: this.t("fontDesc", "Font used for body text"),
            createActionElement: () => this.createSelect(
                FONTS.map((value) => [value, this.t(`font_${value}`, value)]),
                this.config.font,
                (value) => {
                    this.config.font = FONTS.includes(value) ? value : "fangsong";
                    this.applyBodyState();
                    this.scheduleSave();
                },
            ),
        });

        this.setting.addItem({
            title: this.t("scaleTitle", "Size scale"),
            description: this.t("scaleDesc", "Enlarge the page and text proportionally, keeping the official layout"),
            createActionElement: () => this.createSelect(
                SCALES.map((value) => [value, this.t(`scale_${value}`, `${value}%`)]),
                this.config.scale,
                (value) => {
                    this.config.scale = SCALES.includes(value) ? value : "100";
                    this.applyBodyState();
                    this.scheduleSave();
                },
            ),
        });

        this.setting.addItem({
            title: this.t("paperTitle", "Paper"),
            description: this.t("paperDesc", "A4 sheet with official margins, or full width"),
            createActionElement: () => this.createSelect(
                PAPERS.map((value) => [value, this.t(`paper_${value}`, value)]),
                this.config.paper,
                (value) => {
                    this.config.paper = PAPERS.includes(value) ? value : "a4";
                    this.applyBodyState();
                    this.scheduleSave();
                },
            ),
        });

        this.setting.addItem({
            title: this.t("bgTitle", "Paper background"),
            description: this.t("bgDesc", "White or parchment texture"),
            createActionElement: () => this.createSelect(
                BACKGROUNDS.map((value) => [value, this.t(`bg_${value}`, value)]),
                this.config.background,
                (value) => {
                    this.config.background = BACKGROUNDS.includes(value) ? value : "white";
                    this.applyBodyState();
                    this.scheduleSave();
                },
            ),
        });

        this.setting.addItem({
            title: this.t("shadowTitle", "Paper shadow"),
            description: this.t("shadowDesc", "Show a shadow around the sheet"),
            createActionElement: () => {
                const checkbox = document.createElement("input");
                checkbox.type = "checkbox";
                checkbox.className = "b3-switch fn__flex-center";
                checkbox.checked = this.config.shadow;
                checkbox.addEventListener("change", () => {
                    this.config.shadow = checkbox.checked;
                    this.applyBodyState();
                    this.scheduleSave();
                });
                return checkbox;
            },
        });

        this.setting.addItem({
            title: this.t("breadcrumbTitle", "Hide breadcrumb"),
            description: this.t("breadcrumbDesc", "Hide the breadcrumb bar for a cleaner sheet"),
            createActionElement: () => {
                const checkbox = document.createElement("input");
                checkbox.type = "checkbox";
                checkbox.className = "b3-switch fn__flex-center";
                checkbox.checked = this.config.hideBreadcrumb;
                checkbox.addEventListener("change", () => {
                    this.config.hideBreadcrumb = checkbox.checked;
                    this.applyBodyState();
                    this.scheduleSave();
                });
                return checkbox;
            },
        });
    }

    createSelect(options, value, onChange) {
        const select = document.createElement("select");
        select.className = "b3-select fn__size200";
        options.forEach(([optionValue, label]) => {
            const option = document.createElement("option");
            option.value = optionValue;
            option.textContent = label;
            option.selected = optionValue === value;
            select.append(option);
        });
        select.addEventListener("change", () => onChange(select.value));
        return select;
    }

    toggle() {
        this.config.enabled = !this.config.enabled;
        this.applyBodyState();
        this.scheduleSave();
        showMessage(
            this.config.enabled ? this.t("layoutOn", "Government document layout: on") : this.t("layoutOff", "Government document layout: off"),
            2000,
        );
    }

    // ---------------------------------------------------------------- 应用

    scheduleTag() {
        if (!this.config.enabled || this.tagTimer) {
            return;
        }
        this.tagTimer = setTimeout(() => {
            this.tagTimer = null;
            this.tagBlocks();
        }, 400);
    }

    // 按正文层次序数标记标题：一、→黑体；（一）→楷体；1.→仿宋加粗；
    // 首个非空段落若以冒号结尾，视为主送机关，顶格排版。
    tagBlocks() {
        document.querySelectorAll(".protyle.fn__flex-1 > .protyle-content > .protyle-wysiwyg").forEach((editor) => {
            let firstParagraph = false;
            const paragraphs = [];
            Array.from(editor.children).forEach((block) => {
                if (!(block instanceof HTMLElement)) {
                    return;
                }
                const type = block.dataset.type;
                const text = (block.textContent || "").replace(/\u200b/g, "").trim();
                if (type === "NodeHeading") {
                    let level = "";
                    if (/^[一二三四五六七八九十百]+、/.test(text)) {
                        level = "1";
                    } else if (/^（[一二三四五六七八九十百]+）/.test(text)) {
                        level = "2";
                    } else if (/^\d+[.、]/.test(text)) {
                        level = "3";
                    }
                    if (level) {
                        block.dataset.gwyLevel = level;
                    } else if (block.dataset.gwyLevel) {
                        delete block.dataset.gwyLevel;
                    }
                }
                if (block.dataset.gwyFlush) {
                    delete block.dataset.gwyFlush;
                }
                if (block.dataset.gwySign) {
                    delete block.dataset.gwySign;
                }
                if (!firstParagraph && type === "NodeParagraph" && text) {
                    firstParagraph = true;
                    if (/[：:]$/.test(text)) {
                        block.dataset.gwyFlush = "1";
                    }
                }
                if (type === "NodeParagraph" && text) {
                    paragraphs.push({block, text});
                }
            });

            const last = paragraphs[paragraphs.length - 1];
            if (last && /^\d{4}\s*年\s*\d{1,2}\s*月\s*\d{1,2}\s*日$/.test(last.text)) {
                last.block.dataset.gwySign = "date";
                const signature = paragraphs[paragraphs.length - 2];
                if (signature) {
                    signature.block.dataset.gwySign = "name";
                }
            }
        });
    }

    applyBodyState() {
        const body = document.body;
        body.classList.toggle("gwy-on", this.config.enabled);
        FONTS.forEach((font) => {
            body.classList.toggle(`gwy-font-${font}`, this.config.font === font);
        });
        PAPERS.forEach((paper) => {
            body.classList.toggle(`gwy-paper-${paper}`, this.config.paper === paper);
        });
        body.classList.toggle("gwy-shadow", this.config.shadow);
        body.classList.toggle("gwy-hide-breadcrumb", this.config.hideBreadcrumb);
        body.classList.toggle("gwy-bg-parchment", this.config.background === "parchment");
        body.style.setProperty("--gwy-scale", String(Number(this.config.scale) / 100));
        if (this.config.enabled) {
            this.scheduleTag();
        }
    }
}

module.exports = GovDocLayout;
