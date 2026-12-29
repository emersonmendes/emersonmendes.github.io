/** UI language (en / pt / es). Commands, paths and technical words (root, home, snake...) are never translated. */
var I18n = {
    SUPPORTED: ["en", "pt", "es"],
    DEFAULT: "en",
    STORAGE_KEY: "lang",
    /** Value for <html lang>. */
    HTML_LANG: { en: "en", pt: "pt-BR", es: "es" },
    lang: "en",

    strings: {
        en: {
            "help.title": "Available commands:",
            "help.cd": "Change directory (try {example})",
            "help.pwd": "Print the current directory",
            "help.ls": "List directory contents",
            "help.cat": "Print a file (e.g. {example})",
            "help.rm": "Remove a file",
            "help.snake": "Start the classic snake game",
            "help.clear": "Clear the terminal screen",
            "help.help": "Show this help",
            "err.noSuchFile": "No such file or directory",
            "err.isDir": "Is a directory",
            "ls.tooMany": "ls: too many arguments",
            "cat.missing": "cat: missing file operand",
            "cat.notReady": "cat: emerson.txt: file not ready",
            "rm.missing": "rm: missing operand",
            "rm.cannot": "rm: cannot remove '{file}': {reason}",
            "rm.protected": "Nice try, but this file is unremovable.",
            "cmd.notFound": "Command not found: {cmd}",
            "cmd.hint": "Type 'help' for available commands.",
            "snake.score": "Score: {score}",
            "snake.controls": "Controls: Arrow Keys | ESC to exit",
            "snake.gameOver": "Game Over! Score: {score}",
            "ui.power": "Power monitor on/off",
            "ui.terminalInput": "Terminal input",
            "ui.language": "Language",
            "ui.view": "Monitor view",
            "ui.frontView": "Front view (centered)",
            "ui.freeView": "3D view",
            "ui.roomView": "Room view",
            "ui.viewHint": "Drag to rotate · Right-drag to move · Scroll to zoom · Double-click to focus",
            "ui.pcPower": "Power computer on/off",
            "ui.pcReset": "Reset computer",
            "screen.noSignal": "NO SIGNAL"
        },
        pt: {
            "help.title": "Comandos disponíveis:",
            "help.cd": "Muda de diretório (tente {example})",
            "help.pwd": "Mostra o diretório atual",
            "help.ls": "Lista o conteúdo do diretório",
            "help.cat": "Mostra um arquivo (ex.: {example})",
            "help.rm": "Remove um arquivo",
            "help.snake": "Inicia o clássico jogo snake",
            "help.clear": "Limpa a tela do terminal",
            "help.help": "Mostra esta ajuda",
            "err.noSuchFile": "Arquivo ou diretório inexistente",
            "err.isDir": "É um diretório",
            "ls.tooMany": "ls: argumentos demais",
            "cat.missing": "cat: falta o nome do arquivo",
            "cat.notReady": "cat: emerson.txt: arquivo ainda não carregado",
            "rm.missing": "rm: falta o operando",
            "rm.cannot": "rm: não foi possível remover '{file}': {reason}",
            "rm.protected": "Boa tentativa, mas este arquivo não pode ser removido.",
            "cmd.notFound": "Comando não encontrado: {cmd}",
            "cmd.hint": "Digite 'help' para ver os comandos disponíveis.",
            "snake.score": "Pontos: {score}",
            "snake.controls": "Controles: setas | ESC para sair",
            "snake.gameOver": "Fim de jogo! Pontos: {score}",
            "ui.power": "Ligar/desligar o monitor",
            "ui.terminalInput": "Entrada do terminal",
            "ui.language": "Idioma",
            "ui.view": "Vista do monitor",
            "ui.frontView": "Vista frontal (centralizar)",
            "ui.freeView": "Vista 3D",
            "ui.roomView": "Vista da sala",
            "ui.viewHint": "Arraste para girar · Botão direito para mover · Role para dar zoom · Duplo clique para focar",
            "ui.pcPower": "Ligar/desligar o computador",
            "ui.pcReset": "Reiniciar o computador",
            "screen.noSignal": "SEM SINAL"
        },
        es: {
            "help.title": "Comandos disponibles:",
            "help.cd": "Cambia de directorio (prueba {example})",
            "help.pwd": "Muestra el directorio actual",
            "help.ls": "Lista el contenido del directorio",
            "help.cat": "Muestra un archivo (p. ej. {example})",
            "help.rm": "Elimina un archivo",
            "help.snake": "Inicia el clásico juego snake",
            "help.clear": "Limpia la pantalla del terminal",
            "help.help": "Muestra esta ayuda",
            "err.noSuchFile": "No existe el archivo o el directorio",
            "err.isDir": "Es un directorio",
            "ls.tooMany": "ls: demasiados argumentos",
            "cat.missing": "cat: falta el nombre del archivo",
            "cat.notReady": "cat: emerson.txt: el archivo aún no está cargado",
            "rm.missing": "rm: falta un operando",
            "rm.cannot": "rm: no se puede borrar '{file}': {reason}",
            "rm.protected": "Buen intento, pero este archivo no se puede eliminar.",
            "cmd.notFound": "Comando no encontrado: {cmd}",
            "cmd.hint": "Escribe 'help' para ver los comandos disponibles.",
            "snake.score": "Puntos: {score}",
            "snake.controls": "Controles: flechas | ESC para salir",
            "snake.gameOver": "¡Fin del juego! Puntos: {score}",
            "ui.power": "Encender/apagar el monitor",
            "ui.terminalInput": "Entrada del terminal",
            "ui.language": "Idioma",
            "ui.view": "Vista del monitor",
            "ui.frontView": "Vista frontal (centrar)",
            "ui.freeView": "Vista 3D",
            "ui.roomView": "Vista de la habitación",
            "ui.viewHint": "Arrastra para girar · Botón derecho para mover · Desplaza para hacer zoom · Doble clic para enfocar",
            "ui.pcPower": "Encender/apagar el ordenador",
            "ui.pcReset": "Reiniciar el ordenador",
            "screen.noSignal": "SIN SEÑAL"
        }
    },

    isSupported: function (code) {
        return I18n.SUPPORTED.indexOf(code) !== -1;
    },

    /** First supported language among browser language tags (e.g. "pt-BR"); English if none. */
    detect: function (langs) {
        langs = langs || [];
        for (var i = 0; i < langs.length; i++) {
            var code = String(langs[i] || "").toLowerCase().split(/[-_]/)[0];
            if (I18n.isSupported(code)) return code;
        }
        return I18n.DEFAULT;
    },

    /** Starting language: ?lang= in the URL, then the saved choice, then the browser. */
    pick: function (search, stored, browserLangs) {
        var m = /[?&]lang=([^&#]*)/.exec(search || "");
        var fromUrl = m ? decodeURIComponent(m[1]).toLowerCase() : "";
        if (I18n.isSupported(fromUrl)) return fromUrl;
        if (I18n.isSupported(stored)) return stored;
        return I18n.detect(browserLangs);
    },

    browserLangs: function () {
        var n = window.navigator || {};
        if (n.languages && n.languages.length) return n.languages;
        return [n.language || n.userLanguage || ""];
    },

    readStored: function () {
        try {
            return window.localStorage.getItem(I18n.STORAGE_KEY);
        } catch (e) {
            return null;
        }
    },

    save: function (code) {
        try {
            window.localStorage.setItem(I18n.STORAGE_KEY, code);
        } catch (e) {}
    },

    /** Translated string; {name} placeholders are filled from vars. Falls back to English. */
    t: function (key, vars) {
        var s = I18n.strings[I18n.lang][key];
        if (s == null) s = I18n.strings[I18n.DEFAULT][key];
        if (s == null) return key;
        if (vars) {
            s = s.replace(/\{(\w+)\}/g, function (m, name) {
                return vars.hasOwnProperty(name) ? vars[name] : m;
            });
        }
        return s;
    },

    /** Updates the page chrome (html lang, aria labels, selector state) to the current language. */
    apply: function () {
        document.documentElement.setAttribute("lang", I18n.HTML_LANG[I18n.lang]);
        $("#power-btn").attr("aria-label", I18n.t("ui.power")).attr("title", I18n.t("ui.power"));
        $("#terminal-mobile-input").attr("aria-label", I18n.t("ui.terminalInput"));
        $("#lang-switch").attr("aria-label", I18n.t("ui.language"));
        $("#view-menu").attr("aria-label", I18n.t("ui.view"));
        $("#view-front").attr("aria-label", I18n.t("ui.frontView")).attr("title", I18n.t("ui.frontView"));
        $("#view-free").attr("aria-label", I18n.t("ui.freeView")).attr("title", I18n.t("ui.freeView"));
        $("#view-room").attr("aria-label", I18n.t("ui.roomView")).attr("title", I18n.t("ui.roomView"));
        $("#view-hint").text(I18n.t("ui.viewHint"));
        $("#pc-power").attr("aria-label", I18n.t("ui.pcPower")).attr("title", I18n.t("ui.pcPower"));
        $("#pc-reset").attr("aria-label", I18n.t("ui.pcReset")).attr("title", I18n.t("ui.pcReset"));
        $("#lang-switch .lang-btn").each(function () {
            var active = $(this).attr("data-lang") === I18n.lang;
            $(this).toggleClass("is-active", active).attr("aria-pressed", active ? "true" : "false");
        });
    },

    init: function () {
        I18n.lang = I18n.pick(window.location.search, I18n.readStored(), I18n.browserLangs());
        I18n.apply();
    },

    /** User picked a language: remember it and restart the screen in that language. The keys are the monitor's: with that off they do nothing. */
    change: function (code) {
        if (!I18n.isSupported(code) || !Power.isOn) return;
        I18n.save(code);
        if (code === I18n.lang) return;
        I18n.lang = code;
        I18n.apply();
        Typer.load();
        // While the monitor is still coming on just switch: the boot that follows uses the new language
        if (Power.busy) return;
        if (!Computer.isOn) {
            Computer.showNoSignal(); // nothing to reboot: only the monitor's message changes
            return;
        }
        Snake.stop();
        Terminal.isActive = false;
        $(document).unbind("keydown").unbind("keypress");
        MobileTerm.detach();
        MobileTerm.syncBodyClass();
        Boot.start();
    }
};

/** Captura de teclado virtual em viewports estreitos: input nativo + espelho em Terminal.input */
var MobileTerm = {
    crtTapBound: false,

    useMobileCapture: function () {
        try {
            return window.matchMedia && window.matchMedia("(max-width: 768px)").matches;
        } catch (e) {
            return false;
        }
    },

    el: function () {
        return document.getElementById("terminal-mobile-input");
    },

    clear: function () {
        var inp = MobileTerm.el();
        if (inp) inp.value = "";
    },

    syncBodyClass: function () {
        if (!document.body) return;
        if (MobileTerm.useMobileCapture() && Terminal.isActive && !Snake.isActive) {
            document.body.classList.add("mobile-term-active");
        } else {
            document.body.classList.remove("mobile-term-active");
        }
    },

    bindCrtTapToFocus: function () {
        if (MobileTerm.crtTapBound) return;
        MobileTerm.crtTapBound = true;
        var focusKb = function () {
            if (!MobileTerm.useMobileCapture() || !Terminal.isActive || Snake.isActive) return;
            var inp = MobileTerm.el();
            if (inp) inp.focus();
        };
        $("#crt-content").bind("click", focusKb).bind("touchend", focusKb);
    },

    attachInputHandlers: function () {
        var $inp = $("#terminal-mobile-input");
        $inp.unbind("input.mobileterm keydown.mobileterm keyup.mobileterm click.mobileterm");
        // The native input does the editing; mirror its value and caret into the terminal
        $inp.bind("input.mobileterm keyup.mobileterm click.mobileterm", function () {
            if (!Terminal.isActive) return;
            var el = $inp[0];
            Terminal.input = el.value || "";
            Terminal.cursorPos = typeof el.selectionStart === "number" ? el.selectionStart : Terminal.input.length;
            Terminal.updateInputDisplay();
        });
        $inp.bind("keydown.mobileterm", function (e) {
            if (!Terminal.isActive) return;
            var key = e.which || e.keyCode;
            if (key === 13) {
                e.preventDefault();
                Terminal.processCommand();
            } else if (key === 9) {
                e.preventDefault();
                Terminal.complete();
            } else if (key === 38) {
                e.preventDefault();
                Terminal.historyUp();
            } else if (key === 40) {
                e.preventDefault();
                Terminal.historyDown();
            }
        });
    },

    detach: function () {
        $("#terminal-mobile-input").unbind(".mobileterm");
        MobileTerm.clear();
    }
};

/** Syncs the on-screen scrollbar thumb with #crt-content and supports drag-to-scroll */
var CrtScroll = {
    dragging: false,
    dragStartY: 0,
    dragStartScroll: 0,

    el: function () {
        return document.getElementById("crt-content");
    },

    update: function () {
        var content = $("#crt-content");
        var track = $(".crt-scrollbar-track");
        var thumb = $("#crt-scrollbar-thumb");
        var wrap = $("#crt-scrollbar");
        if (!content.length || !track.length || !thumb.length) return;

        var el = content[0];
        var sh = el.scrollHeight;
        var ch = el.clientHeight;
        var trackH = track.height();
        if (trackH < 1) return;

        if (sh <= ch) {
            wrap.addClass("is-hidden");
            thumb.css({ top: 0, height: Math.max(trackH - 2, 24) });
            return;
        }
        wrap.removeClass("is-hidden");
        var ratio = ch / sh;
        var thumbH = Math.max(Math.floor(trackH * ratio), 24);
        var maxTop = Math.max(trackH - thumbH, 0);
        var maxScroll = sh - ch;
        var scrollRatio = maxScroll > 0 ? el.scrollTop / maxScroll : 0;
        var top = Math.round(scrollRatio * maxTop);
        thumb.css({ height: thumbH, top: top });
    },

    init: function () {
        var self = this;
        var $content = $("#crt-content");
        var $thumb = $("#crt-scrollbar-thumb");
        var $track = $(".crt-scrollbar-track");

        $content.bind("scroll", function () {
            self.update();
        });

        $(window).bind("resize", function () {
            self.update();
        });

        $thumb.bind("mousedown", function (e) {
            e.preventDefault();
            var el = self.el();
            if (!el || el.scrollHeight <= el.clientHeight) return;
            self.dragging = true;
            self.dragStartY = e.pageY;
            self.dragStartScroll = el.scrollTop;
            $(document).bind("mousemove.crtscr", function (ev) {
                if (!self.dragging) return;
                var c = self.el();
                var tr = $(".crt-scrollbar-track");
                if (!c || !tr.length) return;
                var trackH = tr.height();
                var th = $thumb.outerHeight() || 24;
                var maxTop = Math.max(trackH - th, 0);
                var maxScroll = c.scrollHeight - c.clientHeight;
                if (maxTop < 1 || maxScroll < 1) return;
                var dy = ev.pageY - self.dragStartY;
                var dScroll = (dy / maxTop) * maxScroll;
                c.scrollTop = self.dragStartScroll + dScroll;
            });
            $(document).bind("mouseup.crtscr", function () {
                self.dragging = false;
                $(document).unbind(".crtscr");
            });
        });

        $track.bind("click", function (e) {
            if ($(e.target).closest(".crt-scrollbar-thumb").length) return;
            var el = self.el();
            var tr = $track;
            if (!el || el.scrollHeight <= el.clientHeight) return;
            var offset = tr.offset();
            var y = e.pageY - offset.top;
            var trackH = tr.height();
            var th = $thumb.outerHeight() || 24;
            var maxTop = Math.max(trackH - th, 0);
            var maxScroll = el.scrollHeight - el.clientHeight;
            var targetTop = Math.max(0, Math.min(y - th / 2, maxTop));
            el.scrollTop = maxTop > 0 ? (targetTop / maxTop) * maxScroll : 0;
            self.update();
        });

        var consoleEl = document.getElementById("console");
        if (consoleEl && window.MutationObserver) {
            var obs = new MutationObserver(function () {
                self.update();
            });
            obs.observe(consoleEl, { childList: true, subtree: true, characterData: true });
        } else {
            setInterval(function () {
                self.update();
            }, 500);
        }

        setTimeout(function () {
            self.update();
        }, 0);
    }
};

var Typer = {
    text: null,
    accessCountimer: null,
    index: 0,
    speed: 2,
    /** emerson.txt per language (the terminal always calls it emerson.txt). */
    files: { en: "emerson.txt", pt: "emerson.pt.txt", es: "emerson.es.txt" },
    cache: {},

    /** Loads emerson.txt for the current language into Typer.text (null until it arrives). */
    load: function () {
        var lang = I18n.lang;
        if (Typer.cache.hasOwnProperty(lang)) {
            Typer.text = Typer.cache[lang];
            return;
        }
        Typer.text = null;
        $.get(Typer.files[lang], function (data) {
            Typer.cache[lang] = data.replace(/\r?\n$/, ""); // drop a trailing newline
            if (I18n.lang === lang) Typer.text = Typer.cache[lang];
        });
    },

    content: function () {
        return $("#console").html();
    },

    write: function (str) {
        $("#console").append(str);
        return false;
    },

    addText: function (key) {
        if (Typer.text) {
            var cont = Typer.content();
            if (cont.substring(cont.length - 1, cont.length) == "|")
                $("#console").html($("#console").html().substring(0, cont.length - 1));
            
            Typer.index += Typer.speed;
            var text = Typer.text.substring(0, Typer.index)
            var rtn = new RegExp("\n", "g");

            $("#console").html(text.replace(rtn, "<br/>"));
            var $screen = $("#crt-content");
            if ($screen.length > 0) {
                $screen.scrollTop($screen[0].scrollHeight);
                CrtScroll.update();
            } else {
                window.scrollBy(0, 50);
            }
        }
    },

    updLstChr: function () {
        var cont = this.content();
        if (cont.substring(cont.length - 1, cont.length) == "|")
            $("#console").html($("#console").html().substring(0, cont.length - 1));
        else
            this.write("|");
    }
};

var Terminal = {
    input: "",
    /** Virtual cwd; only /, /home, and /home/emerson exist. */
    path: ["home", "emerson"],
    isActive: false,
    history: [],
    /** Position while browsing history with arrows; -1 = editing a new line. */
    historyIndex: -1,
    /** What was typed before starting to browse history, restored by ArrowDown. */
    historyDraft: "",
    /** Cursor position inside `input` (0..input.length). */
    cursorPos: 0,
    cursorTimer: null,

    historyUp: function () {
        var h = Terminal.history;
        if (!h.length) return;
        if (Terminal.historyIndex === -1) {
            Terminal.historyDraft = Terminal.input;
            Terminal.historyIndex = h.length - 1;
        } else if (Terminal.historyIndex > 0) {
            Terminal.historyIndex--;
        }
        Terminal.setInput(h[Terminal.historyIndex]);
    },

    historyDown: function () {
        if (Terminal.historyIndex === -1) return;
        Terminal.historyIndex++;
        if (Terminal.historyIndex >= Terminal.history.length) {
            Terminal.historyIndex = -1;
            Terminal.setInput(Terminal.historyDraft);
        } else {
            Terminal.setInput(Terminal.history[Terminal.historyIndex]);
        }
    },

    getWdDisplay: function () {
        var p = Terminal.path;
        if (p.length === 2 && p[0] === "home" && p[1] === "emerson") return "~";
        if (p.length === 0) return "/";
        return "/" + p.join("/");
    },

    getPromptHtml: function () {
        return (
            "<span class='term-host'>root@emersonmendes</span>:<span class='term-wd'>" +
            Terminal.getWdDisplay() +
            "</span><span class='term-dollar'>$</span> "
        );
    },

    pathToSegments: function (absPath) {
        var s = absPath.replace(/\/+$/, "");
        if (!s || s === "/") return [];
        return s.split("/").filter(function (x) {
            return x.length > 0;
        });
    },

    normalizeSegments: function (segments) {
        var stack = [];
        for (var i = 0; i < segments.length; i++) {
            var part = segments[i];
            if (part === "..") {
                if (stack.length) stack.pop();
            } else if (part !== "." && part !== "") stack.push(part);
        }
        return stack;
    },

    isValidPath: function (segments) {
        if (segments.length === 0) return true;
        if (segments.length === 1 && segments[0] === "home") return true;
        if (segments.length === 2 && segments[0] === "home" && segments[1] === "emerson") return true;
        return false;
    },

    /** Entries of a directory in the virtual FS, or null if it doesn't exist. */
    listDirAt: function (segments) {
        if (segments.length === 0) return [{ name: "home", dir: true }];
        if (segments.length === 1 && segments[0] === "home") return [{ name: "emerson", dir: true }];
        if (segments.length === 2 && segments[0] === "home" && segments[1] === "emerson") return [{ name: "emerson.txt", dir: false }];
        return null;
    },

    listDir: function () {
        return (Terminal.listDirAt(Terminal.path) || []).map(function (e) {
            return e.name;
        });
    },

    /** Absolute or cwd-relative path string -> normalized segments. */
    resolvePath: function (arg) {
        if (arg.charAt(0) === "/") return Terminal.normalizeSegments(Terminal.pathToSegments(arg));
        return Terminal.normalizeSegments(Terminal.path.concat(arg.split("/")));
    },

    isEmersonFile: function (segments) {
        return segments.length === 3 && segments[0] === "home" && segments[1] === "emerson" && segments[2] === "emerson.txt";
    },

    /** Replaces the whole line and puts the cursor at its end. */
    setInput: function (value) {
        Terminal.input = value;
        Terminal.cursorPos = value.length;
        var inp = MobileTerm.el();
        if (inp && MobileTerm.useMobileCapture()) {
            inp.value = value;
            try {
                inp.setSelectionRange(value.length, value.length);
            } catch (e) {}
        }
        Terminal.updateInputDisplay();
    },

    insertText: function (str) {
        var p = Terminal.cursorPos;
        Terminal.input = Terminal.input.slice(0, p) + str + Terminal.input.slice(p);
        Terminal.cursorPos = p + str.length;
        Terminal.updateInputDisplay();
    },

    /** Backspace (dir = -1) or Delete (dir = 1) relative to the cursor. */
    deleteChar: function (dir) {
        var p = Terminal.cursorPos;
        if (dir < 0) {
            if (p === 0) return;
            Terminal.input = Terminal.input.slice(0, p - 1) + Terminal.input.slice(p);
            Terminal.cursorPos = p - 1;
        } else {
            if (p >= Terminal.input.length) return;
            Terminal.input = Terminal.input.slice(0, p) + Terminal.input.slice(p + 1);
        }
        Terminal.updateInputDisplay();
    },

    moveCursorTo: function (pos) {
        Terminal.cursorPos = Math.max(0, Math.min(pos, Terminal.input.length));
        Terminal.updateInputDisplay();
    },

    /** Markup of an empty, editable input line (text before cursor, cursor, text after). */
    inputLineHtml: function () {
        return "<span id='cmd-input'></span><span id='cursor'>|</span><span id='cmd-after'></span>";
    },

    removeInputLine: function () {
        $("#cmd-input").remove();
        $("#cursor").remove();
        $("#cmd-after").remove();
    },

    /** Tab completion of the last argument of cd/cat/rm against the virtual FS. */
    complete: function () {
        var input = Terminal.input;
        var start = input.search(/\S*$/);
        var head = input.slice(0, start);
        if (!head.trim()) return; // still typing the command name
        var cmd = head.trim().split(/\s+/)[0].toLowerCase();
        if (cmd !== "cd" && cmd !== "cat" && cmd !== "rm") return;

        var partial = input.slice(start);
        var slash = partial.lastIndexOf("/");
        var dirPart = partial.slice(0, slash + 1);
        var base = partial.slice(slash + 1);
        var entries = Terminal.listDirAt(dirPart ? Terminal.resolvePath(dirPart) : Terminal.path);
        if (!entries) return;

        var matches = entries.filter(function (e) {
            return e.name.indexOf(base) === 0 && (cmd !== "cd" || e.dir);
        });
        if (!matches.length) return;

        if (matches.length === 1) {
            var only = matches[0];
            Terminal.setInput(head + dirPart + only.name + (only.dir ? "/" : " "));
            return;
        }

        var names = matches.map(function (e) {
            return e.name;
        });
        var prefix = names.reduce(function (acc, n) {
            var i = 0;
            while (i < acc.length && acc.charAt(i) === n.charAt(i)) i++;
            return acc.slice(0, i);
        });
        if (prefix.length > base.length) {
            Terminal.setInput(head + dirPart + prefix);
            return;
        }

        // Ambiguous: list the candidates and redraw the prompt with the same input
        Terminal.removeInputLine();
        $("#console").append(
            $("<span/>").text(input).html() + "<br/>" + names.join("  ") + "<br/>" +
            Terminal.getPromptHtml() + Terminal.inputLineHtml()
        );
        Terminal.updateInputDisplay();
    },

    catEmersonContent: function () {
        if (!Typer.text) {
            $("#console").append(I18n.t("cat.notReady") + "<br/>");
            return;
        }
        var body = Typer.text.replace(/\n/g, "<br/>");
        $("#console").append(body + "<br/>");
    },

    isProtectedEmersonRm: function (arg) {
        return Terminal.isEmersonFile(Terminal.resolvePath(arg));
    },

    init: function () {
        Terminal.isActive = true;
        console.log("Terminal initialized, isActive:", Terminal.isActive);
        Terminal.input = "";
        Terminal.cursorPos = 0;
        $("#console").append("<br/>" + Terminal.getPromptHtml() + Terminal.inputLineHtml());
        MobileTerm.clear();
        MobileTerm.syncBodyClass();
        MobileTerm.bindCrtTapToFocus();
        Terminal.attachEvents();
        Terminal.scrollToBottom();
        if (Typer.accessCountimer) {
            clearInterval(Typer.accessCountimer); // Stop the old cursor blinker
        }
        if (Terminal.cursorTimer) {
            clearInterval(Terminal.cursorTimer);
        }
        Terminal.cursorTimer = setInterval(Terminal.blinkCursor, 500); // Start new cursor blinker
        CrtScroll.update();
        if (MobileTerm.useMobileCapture()) {
            setTimeout(function () {
                var inp = MobileTerm.el();
                if (inp && Terminal.isActive && !Snake.isActive) inp.focus();
            }, 400);
        }
    },

    attachEvents: function () {
        console.log("Attaching terminal events...");
        $(document).unbind("keydown").unbind("keypress");
        MobileTerm.detach();

        if (MobileTerm.useMobileCapture()) {
            MobileTerm.attachInputHandlers();
            return;
        }

        $(document).bind("keydown", function (e) {
            console.log("keydown event, isActive:", Terminal.isActive, "key:", e.which || e.keyCode);
            if (!Terminal.isActive) return;

            var key = e.which || e.keyCode;

            // (jQuery 1.4 copies ctrlKey into metaKey, so don't test metaKey here)
            if (e.ctrlKey && !e.altKey && (key == 65 || key == 69)) {
                // Ctrl+A / Ctrl+E: start / end of line, like bash
                e.preventDefault();
                Terminal.moveCursorTo(key == 65 ? 0 : Terminal.input.length);
            } else if (key == 13) {
                e.preventDefault();
                Terminal.processCommand();
            } else if (key == 8) {
                e.preventDefault();
                Terminal.deleteChar(-1);
            } else if (key == 46) {
                e.preventDefault();
                Terminal.deleteChar(1);
            } else if (key == 37) {
                e.preventDefault();
                Terminal.moveCursorTo(Terminal.cursorPos - 1);
            } else if (key == 39) {
                e.preventDefault();
                Terminal.moveCursorTo(Terminal.cursorPos + 1);
            } else if (key == 36) {
                e.preventDefault();
                Terminal.moveCursorTo(0);
            } else if (key == 35) {
                e.preventDefault();
                Terminal.moveCursorTo(Terminal.input.length);
            } else if (key == 9) {
                e.preventDefault();
                Terminal.complete();
            } else if (key == 38) {
                e.preventDefault();
                Terminal.historyUp();
            } else if (key == 40) {
                e.preventDefault();
                Terminal.historyDown();
            }
        });

        $(document).bind("keypress", function (e) {
            console.log("keypress event, isActive:", Terminal.isActive, "key:", e.which || e.keyCode);
            if (!Terminal.isActive) return;

            var key = e.which || e.keyCode;
            if (key >= 32) {
                Terminal.insertText(String.fromCharCode(key));
                e.preventDefault();
            }
        });
    },

    updateInputDisplay: function () {
        var p = Math.max(0, Math.min(Terminal.cursorPos, Terminal.input.length));
        Terminal.cursorPos = p;
        $("#cmd-input").text(Terminal.input.slice(0, p));
        $("#cmd-after").text(Terminal.input.slice(p));
        Terminal.scrollToBottom();
    },

    scrollToBottom: function() {
         var $screen = $("#crt-content");
         if ($screen.length > 0) {
             $screen.scrollTop($screen[0].scrollHeight);
             CrtScroll.update();
         }
    },

    blinkCursor: function() {
        var cursor = $("#cursor");
        if (cursor.css("visibility") === "visible") {
            cursor.css("visibility", "hidden");
        } else {
            cursor.css("visibility", "visible");
        }
    },

    processCommand: function () {
        var cmd = Terminal.input.trim();

        if (cmd && cmd !== Terminal.history[Terminal.history.length - 1]) {
            Terminal.history.push(cmd);
        }
        Terminal.historyIndex = -1;
        Terminal.historyDraft = "";

        Terminal.removeInputLine();

        $("#console").append(cmd + "<br/>");

        var tokens = cmd.length ? cmd.split(/\s+/) : [];
        var name = tokens.length ? tokens[0].toLowerCase() : "";

        if (cmd === "") {
        } else if (name === "help") {
            var green = function (s) {
                return "<span style='color: #0f0;'>" + s + "</span>";
            };
            var helpLine = function (c, example) {
                return green(c) + " - " + I18n.t("help." + c, { example: example && green(example) }) + "<br/>";
            };
            $("#console").append(
                "<br/><span style='color: #0bc;'>" + I18n.t("help.title") + "</span><br/><br/>" +
                helpLine("cd", "cd ..") +
                helpLine("pwd") +
                helpLine("ls") +
                helpLine("cat", "cat emerson.txt") +
                helpLine("rm") +
                helpLine("snake") +
                helpLine("clear") +
                helpLine("help") +
                "<br/>"
            );
        } else if (name === "cd") {
            var arg = (tokens.slice(1).join(" ") || "").replace(/^["']|["']$/g, "");
            if (!arg || arg === "~") {
                Terminal.path = ["home", "emerson"];
            } else if (arg === "..") {
                if (Terminal.path.length > 0) Terminal.path.pop();
            } else if (arg === ".") {
            } else {
                var target = Terminal.resolvePath(arg);
                if (Terminal.isValidPath(target)) {
                    Terminal.path = target;
                } else {
                    $("#console").append("cd: " + arg + ": " + I18n.t("err.noSuchFile") + "<br/>");
                }
            }
        } else if (name === "pwd") {
            $("#console").append("/" + Terminal.path.join("/") + "<br/>");
        } else if (name === "ls") {
            if (tokens.length > 1) {
                $("#console").append(I18n.t("ls.tooMany") + "<br/>");
            } else {
                var names = Terminal.listDir();
                $("#console").append(names.join("  ") + "<br/>");
            }
        } else if (name === "cat") {
            var file = tokens.slice(1).join(" ").replace(/^["']|["']$/g, "");
            if (!file) {
                $("#console").append(I18n.t("cat.missing") + "<br/>");
            } else {
                var fileSegs = Terminal.resolvePath(file);
                if (Terminal.isEmersonFile(fileSegs)) {
                    Terminal.catEmersonContent();
                } else if (Terminal.isValidPath(fileSegs)) {
                    $("#console").append("cat: " + file + ": " + I18n.t("err.isDir") + "<br/>");
                } else {
                    $("#console").append("cat: " + file + ": " + I18n.t("err.noSuchFile") + "<br/>");
                }
            }
        } else if (name === "rm") {
            var targetFile = tokens.slice(1).join(" ").replace(/^["']|["']$/g, "");
            if (!targetFile) {
                $("#console").append(I18n.t("rm.missing") + "<br/>");
            } else if (Terminal.isProtectedEmersonRm(targetFile)) {
                $("#console").append(I18n.t("rm.protected") + "<br/>");
            } else if (Terminal.isValidPath(Terminal.resolvePath(targetFile))) {
                $("#console").append(I18n.t("rm.cannot", { file: targetFile, reason: I18n.t("err.isDir") }) + "<br/>");
            } else {
                $("#console").append(I18n.t("rm.cannot", { file: targetFile, reason: I18n.t("err.noSuchFile") }) + "<br/>");
            }
        } else if (name === "snake") {
            Snake.start();
            Terminal.input = "";
            MobileTerm.clear();
            return;
        } else if (name === "clear") {
            $("#console").html("");
        } else {
            $("#console").append(I18n.t("cmd.notFound", { cmd: cmd }) + "<br/>");
            $("#console").append(I18n.t("cmd.hint") + "<br/>");
        }

        Terminal.input = "";
        Terminal.cursorPos = 0;
        MobileTerm.clear();
        $("#console").append(Terminal.getPromptHtml() + Terminal.inputLineHtml());
        Terminal.scrollToBottom();
    }
};

var Snake = {
    isActive: false,
    width: 25,
    height: 18,
    grid: [],
    snake: [],
    direction: "right",
    food: null,
    interval: null,
    score: 0,

    start: function () {
        Terminal.isActive = false; // Disable terminal input
        Snake.isActive = true;
        MobileTerm.detach();
        if (document.body) document.body.classList.add("mobile-snake");
        $(".crt-inner").addClass("crt-snake-mode");
        var $crt = $("#crt-content");
        if ($crt.length) {
            $crt[0].scrollTop = 0;
        }
        $("#console").html(""); // Clear console for game
        $("#console").append(
            "<div id='snake-game'></div><div id='snake-score'>" + I18n.t("snake.score", { score: 0 }) + "</div>" +
            "<div id='snake-controls'>" + I18n.t("snake.controls") + "</div>"
        );
        
        Snake.initGrid();
        Snake.snake = [{x: 5, y: 5}, {x: 4, y: 5}, {x: 3, y: 5}];
        Snake.direction = "right";
        Snake.score = 0;
        Snake.placeFood();
        
        Snake.render();
        Snake.interval = setInterval(Snake.loop, 150);
        
        $(document).unbind("keydown").unbind("keypress");
        $(document).bind("keydown", function(e) {
            Snake.handleInput(e);
        });
    },

    /** Stops the game without returning to the terminal (no-op if not running). */
    stop: function () {
        if (!Snake.isActive) return;
        clearInterval(Snake.interval);
        Snake.isActive = false;
        if (document.body) document.body.classList.remove("mobile-snake");
        $(".crt-inner").removeClass("crt-snake-mode");
    },

    end: function () {
        Snake.stop();
        $("#console").html(I18n.t("snake.gameOver", { score: Snake.score }) + "<br/><br/>");
        Terminal.init(); // Return to terminal
    },

    initGrid: function() {
        // We will render using ASCII or pre-blocks
        // Actually simple text based grid is easier to handle in this pre-existing structure
        // Let's try to make it visual with characters
    },

    placeFood: function() {
        var valid = false;
        while (!valid) {
            var x = Math.floor(Math.random() * Snake.width);
            var y = Math.floor(Math.random() * Snake.height);
            valid = true;
            for (var i = 0; i < Snake.snake.length; i++) {
                if (Snake.snake[i].x === x && Snake.snake[i].y === y) {
                    valid = false;
                    break;
                }
            }
            if (valid) {
                Snake.food = {x: x, y: y};
            }
        }
    },

    loop: function() {
        var head = {x: Snake.snake[0].x, y: Snake.snake[0].y};
        
        if (Snake.direction === "right") head.x++;
        else if (Snake.direction === "left") head.x--;
        else if (Snake.direction === "up") head.y--;
        else if (Snake.direction === "down") head.y++;

        // Check collision
        if (head.x < 0 || head.x >= Snake.width || head.y < 0 || head.y >= Snake.height || Snake.checkSelfCollision(head)) {
            Snake.end();
            return;
        }

        Snake.snake.unshift(head);

        if (head.x === Snake.food.x && head.y === Snake.food.y) {
            Snake.score++;
            $("#snake-score").text(I18n.t("snake.score", { score: Snake.score }));
            Snake.placeFood();
        } else {
            Snake.snake.pop();
        }

        Snake.render();
    },

    checkSelfCollision: function(head) {
        for (var i = 0; i < Snake.snake.length; i++) {
            if (Snake.snake[i].x === head.x && Snake.snake[i].y === head.y) {
                return true;
            }
        }
        return false;
    },

    handleInput: function(e) {
        if (!Snake.isActive) return;
        
        var key = e.which || e.keyCode;
        
        if (key === 27) { // ESC
            Snake.end();
            return;
        }
        
        if (key === 37 && Snake.direction !== "right") Snake.direction = "left";
        else if (key === 38 && Snake.direction !== "down") Snake.direction = "up";
        else if (key === 39 && Snake.direction !== "left") Snake.direction = "right";
        else if (key === 40 && Snake.direction !== "up") Snake.direction = "down";
    },

    render: function() {
        var output = "";
        // Top border
        output += "+";
        for(var i=0; i<Snake.width; i++) output += "--";
        output += "+<br/>";

        for (var y = 0; y < Snake.height; y++) {
            output += "|";
            for (var x = 0; x < Snake.width; x++) {
                var isSnake = false;
                for (var s = 0; s < Snake.snake.length; s++) {
                    if (Snake.snake[s].x === x && Snake.snake[s].y === y) {
                        isSnake = true;
                        break;
                    }
                }
                
                if (isSnake) output += "<span class='snake-body'>[]</span>";
                else if (Snake.food && Snake.food.x === x && Snake.food.y === y) output += "<span class='snake-food'>()</span>";
                else output += "&nbsp;&nbsp;"; // 2 spaces for aspect ratio
            }
            output += "|<br/>";
        }
        
        // Bottom border
        output += "+";
        for(var i=0; i<Snake.width; i++) output += "--";
        output += "+";

        $("#snake-game").html(output);
    }
};

/** Boot sequence: types emerson.txt then starts the terminal. Restartable by Power. */
var Boot = {
    timer: null,

    start: function () {
        Boot.stop();
        Typer.index = 0;
        Terminal.isActive = false;
        Terminal.input = "";
        Terminal.path = ["home", "emerson"];
        $("#console").html("");
        Typer.accessCountimer = setInterval(function () {
            Typer.updLstChr();
        }, 500);
        Boot.timer = setInterval(function () {
            Typer.addText();
            if (Typer.text && Typer.index > Typer.text.length) {
                clearInterval(Boot.timer);
                Boot.timer = null;
                Terminal.init(); // Start terminal after typing is done
            }
        }, 30);
    },

    stop: function () {
        if (Boot.timer) {
            clearInterval(Boot.timer);
            Boot.timer = null;
        }
        if (Typer.accessCountimer) {
            clearInterval(Typer.accessCountimer);
            Typer.accessCountimer = null;
        }
        if (Terminal.cursorTimer) {
            clearInterval(Terminal.cursorTimer);
            Terminal.cursorTimer = null;
        }
    }
};

/** Monitor power button: CRT turn-off effect; turning back on replays the boot. */
var Power = {
    isOn: true,
    busy: false,
    /** Whether its cord is in a socket (see Plugs), and whether it was on when that was pulled out. */
    plugged: true,
    wasOn: false,
    OFF_MS: 550,
    ON_MS: 650,
    /** The end of the animation that is on its way (a cord pulled out or put in cuts it short). */
    timer: null,

    /** Its cord was pulled out of the wall, or put in: it goes off whatever it was doing, and comes back as it was. */
    setPlugged: function (plugged) {
        if (plugged === Power.plugged) return;
        Power.plugged = plugged;
        $("#power-btn").toggleClass("is-unplugged", !plugged); // (no light at all, not even the standby one)
        if (!plugged) {
            Power.wasOn = Power.isOn;
            if (Power.isOn) Power.turnOff();
        } else if (Power.wasOn) Power.turnOn();
    },

    /** The language keys go with the monitor: dark and dead while it is off. */
    syncKeys: function () {
        $("#lang-switch").toggleClass("is-off", !Power.isOn);
        $("#lang-switch .lang-btn").attr("aria-disabled", Power.isOn ? "false" : "true");
    },

    toggle: function () {
        if (Power.busy || !Power.plugged) return;
        if (Power.isOn) Power.turnOff();
        else Power.turnOn();
    },

    turnOff: function () {
        Power.busy = true;
        Power.isOn = false;

        Snake.stop();
        Terminal.isActive = false;
        Boot.stop();
        $(document).unbind("keydown").unbind("keypress");
        MobileTerm.detach();
        MobileTerm.syncBodyClass();

        $("#power-btn").removeClass("is-on").attr("aria-pressed", "false");
        Power.syncKeys();
        var $screen = $(".crt-screen");
        $screen.removeClass("powering-on").addClass("powering-off");
        clearTimeout(Power.timer);
        Power.timer = setTimeout(function () {
            $screen.removeClass("powering-off").addClass("is-off");
            $("#console").html("");
            Power.busy = false;
        }, Power.OFF_MS);
    },

    turnOn: function () {
        Power.busy = true;
        Power.isOn = true;

        $("#power-btn").addClass("is-on").attr("aria-pressed", "true");
        Power.syncKeys();
        $("#console").html("");
        var $screen = $(".crt-screen");
        $screen.removeClass("is-off").removeClass("powering-off").addClass("powering-on");
        clearTimeout(Power.timer);
        Power.timer = setTimeout(function () {
            $screen.removeClass("powering-on");
            Power.busy = false;
            if (Computer.isOn) Boot.start();
            else Computer.showNoSignal();
        }, Power.ON_MS);
    }
};

/**
 * The PC the monitor is plugged into (the tower of the 3D scene): its power and
 * reset buttons. Off = nothing runs and the monitor, if on, shows "no signal".
 */
var Computer = {
    isOn: true,
    /** Whether its cord is in a socket (see Plugs), and whether it was on when that was pulled out. */
    plugged: true,
    wasOn: false,

    /** Its cord was pulled out of the wall, or put in: it goes off, and starts again if it was on (its button is of the kind that stays in). */
    setPlugged: function (plugged) {
        if (plugged === Computer.plugged) return;
        Computer.plugged = plugged;
        if (!plugged) {
            Computer.wasOn = Computer.isOn;
            if (Computer.isOn) Computer.turnOff();
        } else if (Computer.wasOn) Computer.turnOn();
    },

    /** The monitor is on and past its on/off animation, so the screen can be drawn on. */
    screenReady: function () {
        return Power.isOn && !Power.busy;
    },

    /** Stops whatever is running on the screen (boot, terminal, snake) and its keyboard handlers. */
    halt: function () {
        Snake.stop();
        Terminal.isActive = false;
        Boot.stop();
        $(document).unbind("keydown").unbind("keypress");
        MobileTerm.detach();
        MobileTerm.syncBodyClass();
    },

    showNoSignal: function () {
        $("#console").html("<div class='no-signal'>" + I18n.t("screen.noSignal") + "</div>");
    },

    syncButton: function () {
        $("#pc-power").toggleClass("is-on", Computer.isOn).attr("aria-pressed", Computer.isOn ? "true" : "false");
    },

    toggle: function () {
        if (!Computer.plugged) return;
        if (Computer.isOn) Computer.turnOff();
        else Computer.turnOn();
    },

    turnOff: function () {
        Computer.isOn = false;
        Computer.syncButton();
        Computer.halt();
        Keyboard.reset();
        Mouse.hide();
        // (a monitor that is off, or still animating, gets its picture from Power.turnOn)
        if (Computer.screenReady()) Computer.showNoSignal();
    },

    turnOn: function () {
        Computer.isOn = true;
        Computer.syncButton();
        Keyboard.reset();
        if (Computer.screenReady()) Boot.start();
    },

    /** Reset button: restarts a running computer from the boot sequence. */
    reset: function () {
        if (!Computer.isOn || !Computer.screenReady()) return;
        Computer.halt();
        Keyboard.reset();
        Mouse.hide();
        Boot.start();
    }
};

/**
 * The PC's CD-ROM drive (the 3D scene draws it in the top bay of the tower, see
 * monitor3d.js): its tray, which has a disc in it. A press on its button, or on
 * the tray itself, sends the tray out; another one takes it back in, from wherever
 * it is. The motor takes TRAVEL ms for the whole way. Shut on the disc, the drive
 * reads it for a moment, its light flickering. It is part of the computer: with
 * that off a press does nothing (a tray under way still gets where it was going)
 * and the light is dark. Nothing is drawn here: `onChange` tells whoever draws it.
 */
var Drive = {
    /** Whether the tray is out, or on its way out. */
    isOpen: false,
    /** How much of its way out the motor has taken it: 0 = shut, 1 = all the way out. */
    out: 0,
    /** How long the whole way takes (ms). */
    TRAVEL: 1300,
    /** For how long the drive reads the disc once the tray has shut on it (ms), and how long its light is on or off then. */
    READ: 2400,
    BLINK: 120,
    /** How much of that reading is still to come (ms). */
    reading: 0,
    /** Called after anything of the above changed. */
    onChange: null,

    changed: function () {
        if (Drive.onChange) Drive.onChange();
    },

    /** The button (or a push on the tray): out if it was in, in if it was out. Returns whether the drive took it. */
    toggle: function () {
        if (!Computer.isOn) return false;
        Drive.isOpen = !Drive.isOpen;
        Drive.reading = 0;
        Drive.changed();
        return true;
    },

    /** The tray is on its way. */
    moving: function () {
        return Drive.out !== (Drive.isOpen ? 1 : 0);
    },

    /** The drive is doing something: moving its tray, or reading the disc. */
    busy: function () {
        return Drive.moving() || Drive.reading > 0;
    },

    /** Where the tray is, as a share of its way out (0 to 1): the motor starts and stops it gently. */
    place: function () {
        return Drive.out * Drive.out * (3 - 2 * Drive.out);
    },

    /** Whether its light is on: while the tray moves, and on and off while the disc is read. Never without the computer. */
    lit: function () {
        if (!Computer.isOn) return false;
        return Drive.moving() || (Drive.reading > 0 && Math.floor(Drive.reading / Drive.BLINK) % 2 === 0);
    },

    /** Time goes by (ms): the tray gets on with its way, and after it has shut the disc is read. */
    pass: function (ms) {
        if (!(ms > 0) || !Drive.busy()) return;
        if (Drive.moving()) {
            var to = Drive.isOpen ? 1 : 0;
            var left = Math.abs(to - Drive.out) * Drive.TRAVEL;
            if (ms < left) {
                Drive.out += (to ? ms : -ms) / Drive.TRAVEL;
                ms = 0;
            } else {
                Drive.out = to;
                ms -= left;
                if (!to) Drive.reading = Drive.READ;
            }
        }
        Drive.reading = Math.max(0, Drive.reading - ms);
        Drive.changed();
    },

    /** Shut, at once, and idle. */
    reset: function () {
        Drive.isOpen = false;
        Drive.out = Drive.reading = 0;
        Drive.changed();
    }
};

/**
 * The PC's mouse (the 3D scene draws it on its pad, right of the keyboard, see
 * monitor3d.js, where it is dragged about with the pointer): where it is on the
 * pad, and the arrow on the screen that goes with it (`#mouse-pointer`). The pad
 * stands for the screen: the mouse in a corner of it is the arrow in that corner.
 * The arrow shows up the first time the mouse moves after the computer started,
 * and goes with the computer. The mouse itself is not drawn here: `onChange`
 * tells whoever draws it that it moved.
 */
var Mouse = {
    /** Where it is on its pad, from 0 to 1: x from the left edge to the right one, y from the far edge to the near one. */
    x: 0.5,
    y: 0.5,
    /** Whether the arrow is on the screen. */
    shown: false,
    /** What stays in sight of the arrow at the right and bottom edges of the screen (px). */
    EDGE: 4,
    /** Called after the mouse moved. */
    onChange: null,

    el: function () {
        return document.getElementById("mouse-pointer");
    },

    /** Puts the mouse at a place of its pad (it does not leave it). A running computer shows its arrow there. */
    moveTo: function (x, y) {
        Mouse.x = Math.min(Math.max(x, 0), 1);
        Mouse.y = Math.min(Math.max(y, 0), 1);
        if (Computer.isOn) Mouse.shown = true;
        Mouse.sync();
        if (Mouse.onChange) Mouse.onChange();
    },

    /** The computer stopped or restarted: no arrow until the mouse moves again. */
    hide: function () {
        Mouse.shown = false;
        Mouse.sync();
    },

    /** Back in the middle of the pad, untouched. */
    reset: function () {
        Mouse.x = Mouse.y = 0.5;
        Mouse.hide();
        if (Mouse.onChange) Mouse.onChange();
    },

    /** The arrow follows: its tip is at the same place of the screen as the mouse is of its pad. */
    sync: function () {
        var el = Mouse.el();
        if (!el) return;
        var at = function (share) {
            return "calc(" + (share * 100).toFixed(3) + "% - " + (share * Mouse.EDGE).toFixed(2) + "px)";
        };
        el.style.left = at(Mouse.x);
        el.style.top = at(Mouse.y);
        el.className = "mouse-pointer" + (Mouse.shown ? " is-on" : "");
    }
};

/**
 * The record player of the 3D scene (it stands on its own table by the left wall,
 * see monitor3d.js): whether it is switched on, where its arm is, and how far the
 * record has turned. The record turns while the player is on and the needle is
 * over it; it takes a moment to get up to speed and to stop. The record can also be
 * taken in the hand and turned, either way and as fast as the hand goes, whatever the
 * motor does (`grab` / `push` / `letGo`): let go, it goes on from the speed the hand
 * gave it. It has nothing to do with the computer. Nothing is drawn here: `onChange` tells whoever draws it.
 * Nothing sounds here either: it keeps how much of the record's side has gone
 * under the needle (`groove`), and Speaker makes that heard.
 */
var Turntable = {
    isOn: false,
    /**
     * Where the arm is, from 0 to 1: 0 on its rest, EDGE with the needle over the
     * first groove of the record, 1 over the last one, next to the label.
     */
    arm: 0,
    EDGE: 0.5,
    /** Whether the arm is in the hand: lifted, wherever it is. */
    held: false,
    RPM: 100 / 3,
    /** How long the platter takes to get most of the way to its speed, or to a stop (ms). */
    SPIN_UP: 600,
    /** How far the record has turned (rad, clockwise seen from above) and how fast it turns now (rad/ms; below 0 = backwards). */
    angle: 0,
    speed: 0,
    /**
     * Whether the record is in the hand, and how far the hand is ahead of it (rad,
     * clockwise): the record closes in on the hand, most of the way within HAND ms.
     */
    gripped: false,
    reach: 0,
    HAND: 25,
    /** The fastest a hand can throw it: so many times the speed it is driven at. */
    THROW: 10,
    /**
     * What is on the record's side, in ms of it at 33⅓ rpm: LEAD_IN of bare groove
     * (only the crackle of the vinyl), then the first EXCERPT of the song, the last
     * FADE of which fades out; after that the bare groove again, for as long as it turns.
     */
    LEAD_IN: 2500,
    EXCERPT: 45000,
    FADE: 6000,
    /**
     * How much of the side has gone under the needle since it came down (ms of the
     * record at its full speed: a record that turns slower gets on slower, and one that
     * turns backwards goes back, as far as the beginning of the side).
     */
    groove: 0,
    /** Whether the needle was on the record at the last change. */
    down: false,
    /** Called after anything of it changed. */
    onChange: null,

    changed: function () {
        var down = Turntable.needleDown(), landed = down && !Turntable.down;
        if (landed) Turntable.groove = 0; // put down, it is at the beginning of the side
        Turntable.down = down;
        Speaker.sync(landed);
        if (Turntable.onChange) Turntable.onChange();
    },

    /** The speed the platter is driven at (rad/ms). */
    fullSpeed: function () {
        return Turntable.RPM * 2 * Math.PI / 60000;
    },

    /** The needle is on the record: the arm is over it, and nobody holds it up. */
    needleDown: function () {
        return !Turntable.held && Turntable.arm >= Turntable.EDGE;
    },

    /** How loud the song is at a place of the side (ms), from 0 to 1: see LEAD_IN. */
    level: function (at) {
        var into = at - Turntable.LEAD_IN;
        if (!(into >= 0) || into >= Turntable.EXCERPT) return 0;
        return Math.min(1, (Turntable.EXCERPT - into) / Turntable.FADE);
    },

    /** The needle is over the record of a player that is on: the platter is driven. */
    playing: function () {
        return Turntable.isOn && Turntable.arm >= Turntable.EDGE;
    },

    /** The record is turning: driven, or still coming to a stop, or by the hand that has it. */
    turning: function () {
        return Turntable.speed !== 0 || (Turntable.gripped ? Turntable.reach !== 0 : Turntable.playing());
    },

    toggle: function () {
        Turntable.isOn = !Turntable.isOn;
        Turntable.changed();
    },

    /** The arm is taken in the hand: it comes up from wherever it lies. */
    take: function () {
        Turntable.held = true;
        Turntable.changed();
    },

    /** Swings the arm to a place of its travel (it does not go past its rest or the label). */
    moveArm: function (share) {
        Turntable.arm = Math.min(Math.max(share, 0), 1);
        if (!Turntable.held) Turntable.settle();
        Turntable.changed();
    },

    /** The arm is let go: down on the record if it is over it, otherwise back on its rest. */
    release: function () {
        Turntable.held = false;
        Turntable.settle();
        Turntable.changed();
    },

    /** An arm nobody holds lies on its rest or on the record, not in between. */
    settle: function () {
        if (Turntable.arm < Turntable.EDGE) Turntable.arm = 0;
    },

    /** The record is taken in the hand, which stops it: from now on it only goes where the hand does. */
    grab: function () {
        Turntable.gripped = true;
        Turntable.reach = 0;
        Turntable.changed();
    },

    /** The hand that has the record goes on by an angle (rad, clockwise; below 0 = backwards). The record follows as time goes by. */
    push: function (by) {
        if (Turntable.gripped && isFinite(by)) Turntable.reach += by;
    },

    /** The record is let go, at the speed the hand gave it: from there the motor has it again, or it comes to a stop. */
    letGo: function () {
        if (!Turntable.gripped) return;
        var most = Turntable.THROW * Turntable.fullSpeed();
        Turntable.gripped = false;
        Turntable.reach = 0;
        Turntable.speed = Math.min(Math.max(Turntable.speed, -most), most);
        Turntable.changed();
    },

    /** The record goes round by an angle, and as much of its side under the needle if that is down. */
    go: function (by) {
        Turntable.angle = (Turntable.angle + by) % (2 * Math.PI);
        if (Turntable.needleDown()) Turntable.groove = Math.max(0, Turntable.groove + by / Turntable.fullSpeed());
    },

    /** Time goes by (ms): the platter turns, gaining or losing speed as it has to, or following the hand. */
    turn: function (ms) {
        if (!(ms > 0) || !Turntable.turning()) return;
        if (Turntable.gripped) {
            // (the last hair's breadth at once: it does get there)
            var by = Turntable.reach * (Math.abs(Turntable.reach) < 1e-3 ? 1 : 1 - Math.exp(-ms / Turntable.HAND));
            Turntable.reach -= by;
            Turntable.speed = by / ms;
            Turntable.go(by);
            Turntable.changed();
            return;
        }
        var full = Turntable.playing() ? Turntable.fullSpeed() : 0;
        // the speed closes in on `full`, the faster the further from it
        var left = Math.exp(-ms / Turntable.SPIN_UP);
        var off = Turntable.speed - full;
        var gone = full * ms + off * Turntable.SPIN_UP * (1 - left);
        Turntable.go(gone);
        Turntable.speed = full + off * left;
        if (!full && Math.abs(Turntable.speed) < 1e-5) Turntable.speed = 0; // (it does stop)
        Turntable.changed();
    },

    /** Off, the arm on its rest, the record still, nothing of it in the hand. */
    reset: function () {
        Turntable.isOn = Turntable.held = Turntable.gripped = false;
        Turntable.arm = Turntable.angle = Turntable.speed = Turntable.groove = Turntable.reach = 0;
        Turntable.changed();
    }
};

/**
 * The loudspeaker of the record player: what the needle picks up from the record,
 * made with Web Audio. Turntable says what happens (`sync`, after every change of
 * it); here it is only made heard:
 * - the bare groove: the crackle of the vinyl, with a scratch that comes round at
 *   every turn (`surface`), and a thump as the needle lands (`landing`). Both are
 *   worked out here, sample by sample: there is no file for them;
 * - the song: FILE, of which only the beginning is put on the record's side, after
 *   the lead-in and fading out at its end (`cut`, by Turntable.level).
 * Everything sounds at the speed the record turns at: lower and softer while it
 * gets going or comes to a stop (the rate and the loudness close in on their
 * target as Turntable's speed does, on the audio clock: nothing is done per frame).
 * With the record in the hand (or thrown backwards, until the motor has turned it
 * round) they follow its speed from frame to frame instead (`steer`). A browser plays
 * no sound backwards, so a record that does is heard through copies of the sounds that
 * are the wrong way round (`reversed`), from the same place of the side (`turnRound`).
 * A browser only lets a page sound after the visitor did something on it: the
 * knob, the arm and the record are that. Where there is no Web Audio the player is silent.
 */
var Speaker = {
    /** The song on the record (any length: only Turntable.EXCERPT of it is used). */
    FILE: "record.mp3",
    /** How loud the song and the bare groove are (the two together stay under 1). */
    VOLUME: 0.7,
    NOISE: 0.9,
    /** The browser's AudioContext, if it has one. */
    Context: window.AudioContext || window.webkitAudioContext || null,
    ctx: null,
    /** Where everything goes out through. */
    out: null,
    /** Sounds, as AudioBuffers: the bare groove (a loop), the needle landing, the side with the song. */
    noise: null,
    thump: null,
    side: null,
    /** Whether FILE was asked for. */
    asked: false,
    /**
     * What sounds now, while the needle is down: { gain, sources, song, back, follows },
     * `back` = the sounds are those of a record that turns backwards, `follows` = what
     * their pitch and loudness go by: "hand" (see byHand) or whether the platter is driven.
     */
    voice: null,
    /** How long pitch and loudness take to follow the hand, and one sound to give way to the same one backwards (s). */
    STEER: 0.012,
    FLIP: 0.004,

    /**
     * The page's audio context, with its way out (`out`): made at the first call,
     * woken up if the browser holds it back. It is the page's only one, so whatever
     * else sounds (the guitar's strings) asks for it here too. False where there
     * is no Web Audio.
     */
    open: function () {
        if (!Speaker.ctx) {
            if (!Speaker.Context) return false;
            try {
                var ctx = new Speaker.Context();
                var out = ctx.createGain();
                out.gain.value = 1;
                out.connect(ctx.destination);
                Speaker.noise = Speaker.buffer(ctx, Speaker.surface(ctx.sampleRate));
                Speaker.thump = Speaker.buffer(ctx, Speaker.landing(ctx.sampleRate));
                Speaker.ctx = ctx;
                Speaker.out = out;
            } catch (err) {
                Speaker.Context = null;
                return false;
            }
        }
        if (Speaker.ctx.state === "suspended" && Speaker.ctx.resume) {
            var resumed = Speaker.ctx.resume();
            if (resumed && resumed.then) resumed.then(null, function () {});
        }
        return true;
    },

    /** Gets the record ready to sound: the audio context, and the song on its way. False where there is no Web Audio. */
    wake: function () {
        if (!Speaker.open()) return false;
        Speaker.load();
        return true;
    },

    /** Follows Turntable: called after every change of it (`landed`: the needle has just come down). */
    sync: function (landed) {
        var T = Turntable, voice = Speaker.voice;
        if (!T.needleDown()) {
            if (voice) Speaker.hush();
            // switched on: the song is fetched while the arm is still on its way
            if (T.isOn && !Speaker.asked) Speaker.wake();
            return;
        }
        if (!voice) {
            // (on a record that stands still there is nothing to hear, unless a hand is about to turn it)
            if (!(T.turning() || T.gripped) || !Speaker.wake()) return;
            voice = Speaker.start();
            if (landed && T.isOn) Speaker.land();
        }
        if (T.speed && voice.back !== T.speed < 0) Speaker.turnRound();
        else if (!voice.song) Speaker.playSong(); // (a record turned back may get into the song from after its end)
        if (Speaker.byHand()) Speaker.steer();
        else if (voice.follows !== T.playing()) Speaker.drive(T.playing());
    },

    /** The record goes as a hand has it, or had it: thrown backwards, until it turns forwards again. */
    byHand: function () {
        return Turntable.gripped || Turntable.speed < 0;
    },

    /** How fast the record goes under the needle, whichever way: 1 = as it should. */
    pace: function () {
        return Math.abs(Turntable.speed) / Turntable.fullSpeed();
    },

    /** A param (how fast a sound plays, how loud the record is) starts at a value, and goes where the platter goes. */
    begin: function (param, value) {
        var now = Speaker.ctx.currentTime;
        param.setValueAtTime(value, now);
        if (!Speaker.byHand()) param.setTargetAtTime(Turntable.playing() ? 1 : 0, now, Turntable.SPIN_UP / 1000);
    },

    /** The needle is on a turning record: the groove is heard, from where the needle is. */
    start: function () {
        var gain = Speaker.ctx.createGain();
        Speaker.begin(gain.gain, Math.min(Speaker.pace(), 1));
        gain.connect(Speaker.out);
        Speaker.voice = {
            gain: gain, sources: [], song: null, back: Turntable.speed < 0,
            follows: Speaker.byHand() ? "hand" : Turntable.playing()
        };
        Speaker.playNoise();
        Speaker.playSong();
        return Speaker.voice;
    },

    /**
     * The record now turns the other way: what sounded gives way to the same sounds the
     * other way round, from where the needle is. (The two meet at the same place of the
     * side, so one fades into the other without a click.)
     */
    turnRound: function () {
        var voice = Speaker.voice, now = Speaker.ctx.currentTime;
        for (var i = 0; i < voice.sources.length; i++) {
            voice.sources[i].level.gain.setTargetAtTime(0, now, Speaker.FLIP);
            voice.sources[i].stop(now + Speaker.FLIP * 8);
        }
        voice.sources = [];
        voice.song = null;
        voice.back = !voice.back;
        Speaker.playNoise(true);
        Speaker.playSong(true);
    },

    /** A sound the wrong way round: made at the first need, and kept with it. */
    reversed: function (buffer) {
        if (!buffer.wrongWay) {
            var back = Speaker.ctx.createBuffer(buffer.numberOfChannels, buffer.length, buffer.sampleRate);
            for (var c = 0; c < buffer.numberOfChannels; c++) {
                var to = back.getChannelData(c);
                to.set(buffer.getChannelData(c));
                to.reverse();
            }
            buffer.wrongWay = back;
        }
        return buffer.wrongWay;
    },

    /** The needle lands on the record with a thump (not a thing of the groove: whatever the record's speed). */
    land: function () {
        var thump = Speaker.ctx.createBufferSource();
        thump.buffer = Speaker.thump;
        thump.connect(Speaker.out);
        thump.start(0);
    },

    /** The bare groove sounds, round and round, its scratch where the needle comes by it (`fade`: see play). */
    playNoise: function (fade) {
        var at = Turntable.groove / 1000 % Speaker.noise.duration;
        Speaker.play(Speaker.noise, Speaker.NOISE, at, fade).loop = true;
    },

    /**
     * The song of the side joins what sounds, at the place of the side the needle is at
     * (if it is there yet, and not over, or, backwards, not at its beginning).
     */
    playSong: function (fade) {
        var voice = Speaker.voice, at = Turntable.groove / 1000;
        if (!voice || voice.song || !Speaker.side || at >= Speaker.side.duration || (voice.back && !at)) return;
        voice.song = Speaker.play(Speaker.side, Speaker.VOLUME, at, fade);
    },

    /**
     * A sound of the record starts at a place of it (s), the way round the record turns,
     * at the speed it has and going where it goes; with `fade`, coming up from nothing.
     */
    play: function (buffer, volume, at, fade) {
        var ctx = Speaker.ctx, voice = Speaker.voice;
        var source = ctx.createBufferSource();
        var level = ctx.createGain();
        source.buffer = voice.back ? Speaker.reversed(buffer) : buffer;
        level.gain.value = volume;
        if (fade) {
            level.gain.setValueAtTime(0, ctx.currentTime);
            level.gain.setTargetAtTime(volume, ctx.currentTime, Speaker.FLIP);
        }
        Speaker.begin(source.playbackRate, Speaker.pace());
        source.connect(level);
        level.connect(voice.gain);
        source.start(0, voice.back ? buffer.duration - at : at);
        source.level = level;
        voice.sources.push(source);
        return source;
    },

    /** Pitch and loudness close in on a pace (1 = the record's own) with a lag (s); a fast record is higher, not louder. */
    follow: function (pace, lag) {
        var voice = Speaker.voice, now = Speaker.ctx.currentTime;
        voice.gain.gain.setTargetAtTime(Math.min(pace, 1), now, lag);
        for (var i = 0; i < voice.sources.length; i++) voice.sources[i].playbackRate.setTargetAtTime(pace, now, lag);
    },

    /** The record is in the hand: pitch and loudness follow the speed that gives it. */
    steer: function () {
        Speaker.voice.follows = "hand";
        Speaker.follow(Speaker.pace(), Speaker.STEER);
    },

    /** The platter is driven, or no longer: pitch and loudness go the way of its speed. */
    drive: function (driven) {
        Speaker.voice.follows = driven;
        Speaker.follow(driven ? 1 : 0, Turntable.SPIN_UP / 1000);
    },

    /** The needle comes off the record: silence. */
    hush: function () {
        var voice = Speaker.voice, now = Speaker.ctx.currentTime;
        Speaker.voice = null;
        voice.gain.gain.cancelScheduledValues(now);
        voice.gain.gain.setTargetAtTime(0, now, 0.01); // (not at once: that would click)
        for (var i = 0; i < voice.sources.length; i++) voice.sources[i].stop(now + 0.1);
    },

    /** Fetches the song, once, and puts its beginning on the side; without it the groove stays bare. */
    load: function () {
        if (Speaker.asked) return;
        Speaker.asked = true;
        Speaker.get(Speaker.FILE, function (bytes) {
            var ctx = Speaker.ctx;
            var decoded = ctx.decodeAudioData(bytes, function (song) {
                Speaker.side = Speaker.cut(ctx, song);
                Speaker.playSong(); // (the needle may be down already)
            }, function () {});
            // (browsers that also answer with a promise would report its failure as nobody's)
            if (decoded && decoded.then) decoded.then(null, function () {});
        });
    },

    /** A file's bytes, for `done`; never called if it cannot be had. */
    get: function (url, done) {
        var request = new XMLHttpRequest();
        request.open("GET", url, true);
        request.responseType = "arraybuffer";
        request.onload = function () {
            if (request.status === 200 && request.response) done(request.response);
        };
        request.send();
    },

    /** The record's side as a sound: the lead-in's silence, then the beginning of the song, fading out as Turntable.level says. */
    cut: function (ctx, song) {
        var T = Turntable, rate = song.sampleRate;
        var lead = Math.round(T.LEAD_IN * rate / 1000);
        var length = Math.min(song.length, Math.round(T.EXCERPT * rate / 1000));
        var side = ctx.createBuffer(Math.min(song.numberOfChannels, 2), lead + length, rate);
        for (var c = 0; c < side.numberOfChannels; c++) {
            var from = song.getChannelData(c), to = side.getChannelData(c);
            for (var i = 0; i < length; i++) to[lead + i] = from[i] * T.level(T.LEAD_IN + i * 1000 / rate);
        }
        return side;
    },

    /** Samples as a (mono) AudioBuffer. */
    buffer: function (ctx, samples) {
        var buffer = ctx.createBuffer(1, samples.length, ctx.sampleRate);
        buffer.getChannelData(0).set(samples);
        return buffer;
    },

    /** Numbers from 0 to 1 that look random and are the same at every load. */
    dice: function (seed) {
        return function () {
            seed = (seed * 1664525 + 1013904223) % 4294967296;
            return seed / 4294967296;
        };
    },

    /** Adds a click to samples: a short ring that dies away (how loud, at what pitch in Hz, over how many s). */
    click: function (samples, rate, at, loud, pitch, lasts) {
        var length = Math.min(Math.ceil(lasts * 6 * rate), samples.length - at);
        for (var i = 0; i < length; i++) {
            var t = i / rate;
            samples[at + i] += loud * Math.exp(-t / lasts) * Math.cos(2 * Math.PI * pitch * t);
        }
    },

    /**
     * The bare groove: TURNS turns of the record, to be played round and round. A
     * faint hiss, dust (many tiny clicks, a few pops), and the scratch: two ticks
     * at the same place of every turn.
     */
    TURNS: 2,
    surface: function (rate) {
        var turn = Math.round(rate * 60 / Turntable.RPM);
        var samples = new Float32Array(turn * Speaker.TURNS);
        var dice = Speaker.dice(33), i, last = 0;
        for (i = 0; i < samples.length; i++) {
            last = 0.5 * last + 0.5 * (dice() * 2 - 1); // (a little duller than white noise)
            samples[i] = 0.012 * last;
        }
        var seconds = samples.length / rate;
        var room = samples.length - Math.ceil(0.02 * rate); // (none cut short where the loop starts again)
        for (i = 0; i < 40 * seconds; i++) {
            Speaker.click(samples, rate, Math.floor(dice() * room), 0.01 + 0.05 * dice() * dice(), 2000 + 5000 * dice(), 0.0002);
        }
        for (i = 0; i < 1.5 * seconds; i++) {
            Speaker.click(samples, rate, Math.floor(dice() * room), 0.08 + 0.1 * dice(), 900 + 1500 * dice(), 0.0008);
        }
        for (i = 0; i < Speaker.TURNS; i++) {
            var at = i * turn + Math.round(0.31 * turn);
            Speaker.click(samples, rate, at, 0.3, 1400, 0.001);
            Speaker.click(samples, rate, at + Math.round(0.012 * rate), 0.18, 2100, 0.0008);
        }
        return samples;
    },

    /** The needle landing on the record: a thump, and the rustle of it finding the groove. */
    landing: function (rate) {
        var samples = new Float32Array(Math.round(0.4 * rate));
        var dice = Speaker.dice(45), last = 0;
        for (var i = 0; i < samples.length; i++) {
            var t = i / rate;
            last = 0.8 * last + 0.2 * (dice() * 2 - 1);
            samples[i] = 0.45 * Math.exp(-t / 0.035) * Math.sin(2 * Math.PI * 95 * t) + 0.5 * Math.exp(-t / 0.06) * last;
        }
        Speaker.click(samples, rate, Math.round(0.004 * rate), 0.25, 1800, 0.0008);
        Speaker.click(samples, rate, Math.round(0.09 * rate), 0.12, 2400, 0.0006);
        return samples;
    }
};

/**
 * The guitar that hangs on the wall of the 3D scene (see monitor3d.js): its six
 * strings, each of which sounds when it is plucked, and swings for a moment.
 * Nothing is drawn here: `onChange` tells whoever draws it. The sound is worked
 * out here, sample by sample (`tone`): there is no file for it. It goes out
 * through the page's audio context, which Speaker keeps.
 */
var Guitar = {
    /**
     * The open strings, from the 6th (the lowest, on the left of a guitar seen from
     * the front, head up) to the 1st: their note, its pitch (Hz), and how fast the
     * string alone loses its sound (1/s: the plain nylon ones sooner than the wound).
     */
    STRINGS: [
        { note: "E2", hz: 82.41, loss: 1.3 },
        { note: "A2", hz: 110, loss: 1.4 },
        { note: "D3", hz: 146.83, loss: 1.6 },
        { note: "G3", hz: 196, loss: 1.9 },
        { note: "B3", hz: 246.94, loss: 2.2 },
        { note: "E4", hz: 329.63, loss: 2.5 }
    ],
    /** How loud a string is (six of them strummed stay under 1 together). */
    VOLUME: 0.3,
    /**
     * What a plucked string sounds like: where it is plucked (`at`: a share of its
     * length from the bridge, over the soundhole), the highest of its partials (Hz),
     * how much sharper than whole multiples they get (`stiff`), what the finger and
     * the body let through (`dull`: partials above it fade, `deep`: below it too),
     * how much sooner the higher ones die (`loss1`, `loss2`, per Hz and per Hz²),
     * the body's own two notes that the pluck knocks out of it (`knock`: Hz, how
     * loud, how long in s), and how long a tone is at most (s).
     */
    TONE: {
        at: 0.23, top: 5000, stiff: 2e-5, dull: 1500, deep: 80, loss1: 1.2e-3, loss2: 1e-6,
        knock: [[105, 0.1, 0.045], [205, 0.07, 0.03]], seconds: 4
    },
    /** How long a string that was plucked goes on swinging in sight (ms to a third), and what counts as still. */
    RING: 500,
    STILL: 0.03,
    /** How often each string is seen to swing (Hz: far slower than it sounds, or no frame would show it). */
    WOBBLE: [17, 19, 21, 23, 26, 29],
    /** How wide each string swings now, from 1 (just plucked) to 0 (still), and for how long it has (ms). */
    swing: [0, 0, 0, 0, 0, 0],
    age: [0, 0, 0, 0, 0, 0],
    /** The tones, as AudioBuffers, each made when its string is first plucked. */
    tones: [],
    /** What sounds of each string: { source, gain }. */
    voices: [],
    /** Called after a string was plucked, or went on swinging. */
    onChange: null,

    /**
     * A string is plucked: it sounds from the start, and swings. `after`: so many ms
     * from now (the strings that one stroke goes over are heard one after the other).
     */
    pluck: function (string, after) {
        if (!Guitar.STRINGS[string]) return;
        Guitar.swing[string] = 1;
        Guitar.age[string] = 0;
        Guitar.sound(string, after || 0);
        if (Guitar.onChange) Guitar.onChange();
    },

    /** Whether a string is still swinging. */
    ringing: function () {
        for (var i = 0; i < Guitar.swing.length; i++) if (Guitar.swing[i]) return true;
        return false;
    },

    /** Where a string is in its swing now, from -1 to 1 (0: where it lies when still). It is let go from one side. */
    sway: function (string) {
        return Guitar.swing[string] * Math.cos(2 * Math.PI * Guitar.WOBBLE[string] * Guitar.age[string] / 1000);
    },

    /** Time goes by (ms): the strings swing less and less, and come to rest. */
    pass: function (ms) {
        if (!(ms > 0) || !Guitar.ringing()) return;
        var left = Math.exp(-ms / Guitar.RING);
        for (var i = 0; i < Guitar.swing.length; i++) {
            if (!Guitar.swing[i]) continue;
            Guitar.age[i] += ms;
            Guitar.swing[i] *= left;
            if (Guitar.swing[i] < Guitar.STILL) Guitar.swing[i] = 0;
        }
        if (Guitar.onChange) Guitar.onChange();
    },

    /** Every string still and silent. */
    reset: function () {
        for (var i = 0; i < Guitar.STRINGS.length; i++) {
            Guitar.swing[i] = Guitar.age[i] = 0;
            Guitar.damp(i);
        }
        if (Guitar.onChange) Guitar.onChange();
    },

    /** The string's tone starts, `after` ms from now (where there is Web Audio); what was left of its last one stops then. */
    sound: function (string, after) {
        if (!Speaker.open()) return;
        var ctx = Speaker.ctx, when = ctx.currentTime + after / 1000;
        Guitar.damp(string, when);
        if (!Guitar.tones[string]) Guitar.tones[string] = Speaker.buffer(ctx, Guitar.tone(string, ctx.sampleRate));
        var source = ctx.createBufferSource();
        var gain = ctx.createGain();
        source.buffer = Guitar.tones[string];
        gain.gain.value = Guitar.VOLUME;
        source.connect(gain);
        gain.connect(Speaker.out);
        source.start(when);
        Guitar.voices[string] = { source: source, gain: gain };
    },

    /** What a string was sounding stops, as under a finger: now, or at a moment of the audio clock. */
    damp: function (string, when) {
        var voice = Guitar.voices[string];
        if (!voice) return;
        if (when === undefined) when = Speaker.ctx.currentTime;
        Guitar.voices[string] = null;
        voice.gain.gain.setTargetAtTime(0, when, 0.008); // (not at once: that would click)
        voice.source.stop(when + 0.1);
    },

    /**
     * The tone of a plucked string, as samples from -1 to 1: the partials of an
     * ideal string let go from where it was pulled aside (the further up, the
     * fainter, and none where the pluck is at one of its nodes), each dying away
     * by itself, the high ones much sooner, which is what makes a pluck bright at
     * first and round after. With it, the short knock of the guitar's body.
     */
    tone: function (string, rate) {
        var S = Guitar.STRINGS[string], T = Guitar.TONE;
        var loss = function (hz) {
            return S.loss + T.loss1 * hz + T.loss2 * hz * hz;
        };
        // (it lasts until its lowest partial is a thousandth of what it was)
        var seconds = Math.min(T.seconds, Math.log(1000) / loss(S.hz));
        var samples = new Float32Array(Math.round(seconds * rate));
        var top = Math.min(T.top, 0.45 * rate), i;
        for (var k = 1; k * S.hz < top; k++) {
            var hz = k * S.hz * Math.sqrt(1 + T.stiff * k * k);
            if (hz >= top) break;
            var heard = hz * hz / (hz * hz + T.deep * T.deep) / Math.sqrt(1 + hz * hz / (T.dull * T.dull));
            Guitar.partial(samples, rate, hz, Math.sin(k * Math.PI * T.at) / k * heard, loss(hz));
        }
        for (i = 0; i < T.knock.length; i++) Guitar.partial(samples, rate, T.knock[i][0], T.knock[i][1], 1 / T.knock[i][2]);
        var peak = 0;
        for (i = 0; i < samples.length; i++) peak = Math.max(peak, Math.abs(samples[i]));
        // as loud as it gets is 1, and its end is silence (no click where a long one is cut)
        var tail = Math.round(0.1 * samples.length);
        for (i = 0; i < samples.length; i++) samples[i] *= Math.min(1, (samples.length - 1 - i) / tail) / peak;
        return samples;
    },

    /**
     * Adds to samples a pure tone that dies away: a sine from nothing (so it starts
     * without a click), `loud` at first, losing `loss` of itself (1/s) all the time;
     * left out once it is a thousandth of that.
     */
    partial: function (samples, rate, hz, loud, loss) {
        var turn = 2 * Math.PI * hz / rate, left = Math.exp(-loss / rate);
        var a = left * Math.cos(turn), b = left * Math.sin(turn);
        var sin = 0, cos = loud;
        var length = Math.min(samples.length, Math.ceil(Math.log(1000) / loss * rate));
        for (var i = 0; i < length; i++) {
            samples[i] += sin;
            var next = a * sin + b * cos;
            cos = a * cos - b * sin;
            sin = next;
        }
    }
};

/**
 * The jiu-jitsu medal that hangs from its peg on the wall of the 3D scene (see
 * monitor3d.js). It can be taken and pulled aside, along the wall; let go, it
 * swings like the pendulum it is, less and less, and at every pass through the
 * middle it knocks on the wall: metal on plaster, the softer the slower it goes.
 * To the left it gets no further than the frame of the map beside it: it hits that,
 * swung or pulled, with a knock on wood, and bounces off. It never comes off its peg. Nothing is drawn here: `onChange` tells whoever
 * draws it. The knock is worked out here, sample by sample (`ring`): there is
 * no file for it. It goes out through the page's audio context, which Speaker keeps.
 */
var Medal = {
    /** From the peg to the medal's middle (m) and gravity (m/s²): what sets how fast it swings. */
    LENGTH: 0.215,
    GRAVITY: 9.81,
    /** How far it can be pulled aside (rad from hanging straight). */
    REACH: 1.2,
    /** Where its rim touches the side of the map's frame (rad): monitor3d.js works it out from where the two hang. */
    FRAME: -0.51,
    /** What it loses all the time, rubbing on the wall (1/s), and what is left of its speed after a knock. */
    LOSS: 0.8,
    BOUNCE: 0.88,
    /** What is left of its speed after it hit the frame. */
    REBOUND: 0.42,
    /** Pulled against the frame by the hand: a move this wide (rad) is as loud as it gets; and how far off it must come to hit it again. */
    SHOVE: 0.3,
    CLEAR: 0.03,
    /** Hanging this near to straight, and this slow (rad; the speed as the swing it would make), it is still. */
    STILL: 0.012,
    /** The slowest pass through the middle that is still heard (rad/s), and the one that is as loud as a knock gets. */
    FAINT: 0.3,
    LOUD: 6,
    VOLUME: 0.5,
    /**
     * What a knock is made of: the medal's own partials (Hz, how loud, how fast each
     * dies away, 1/s: it is held against the wall, so none rings for long) and the
     * thud of the wall; and how long the whole of it is (s).
     */
    RING: {
        metal: [[2350, 1, 26], [3890, 0.75, 34], [5610, 0.55, 46], [7930, 0.4, 60], [10400, 0.22, 80]],
        wall: [[170, 0.9, 70], [410, 0.35, 110]],
        seconds: 0.3
    },
    /** And of the one on the frame: hollow, dry wood, with hardly any of the metal. */
    WOOD: [[215, 0.8, 38], [468, 1, 48], [905, 0.62, 66], [1490, 0.34, 95], [2350, 0.1, 60]],
    /** The longest step its swing is worked out in (ms). */
    STEP: 4,
    /** Where it hangs (rad: 0 = straight down, more = to the right, seen from the room), how fast it goes (rad/s), whether it is in the hand. */
    angle: 0,
    speed: 0,
    held: false,
    /** How many times it has knocked on the wall, and how loud the last one was (0 to 1). */
    knocks: 0,
    loud: 0,
    /** How many times it has hit the frame, how loud the last one was (0 to 1), and whether it leans on it now. */
    hits: 0,
    thud: 0,
    leans: false,
    /** The two knocks, as AudioBuffers: made when they are first heard. */
    clink: null,
    clack: null,
    /** Called after anything of the above changed. */
    onChange: null,

    changed: function () {
        if (Medal.onChange) Medal.onChange();
    },

    /** It is taken in the hand, where it hangs. (That is also what lets the page sound.) */
    take: function () {
        Medal.held = true;
        Medal.speed = 0;
        Speaker.open();
        Medal.changed();
    },

    /** The hand takes it aside (rad), as far as its ribbon lets it go, or on the left the frame, which it then hits. */
    moveTo: function (angle) {
        if (!Medal.held) return;
        var from = Medal.angle;
        Medal.angle = Math.min(Math.max(angle, Medal.FRAME), Medal.REACH);
        if (Medal.angle > Medal.FRAME + Medal.CLEAR) Medal.leans = false;
        else if (Medal.angle === Medal.FRAME && !Medal.leans) Medal.hit(Math.max(0.12, Math.min(1, (from - Medal.angle) / Medal.SHOVE)));
        Medal.changed();
    },

    /** It is let go, from where it is. */
    release: function () {
        if (!Medal.held) return;
        Medal.held = false;
        Medal.changed();
    },

    /** Whether it is swinging by itself. */
    swinging: function () {
        return !Medal.held && (Medal.angle !== 0 || Medal.speed !== 0);
    },

    /** Time goes by (ms): it swings, knocks on the wall as it passes the middle, and comes to rest there. */
    pass: function (ms) {
        if (!(ms > 0) || !Medal.swinging()) return;
        var pull = Medal.GRAVITY / Medal.LENGTH;
        var steps = Math.ceil(ms / Medal.STEP), dt = ms / steps / 1000;
        for (var i = 0; i < steps; i++) {
            Medal.speed += (-pull * Math.sin(Medal.angle) - Medal.LOSS * Medal.speed) * dt;
            var before = Medal.angle;
            Medal.angle += Medal.speed * dt;
            if (Medal.angle > Medal.FRAME + Medal.CLEAR) Medal.leans = false;
            if (Medal.angle <= Medal.FRAME && Medal.speed < 0) {
                var fast = -Medal.speed;
                Medal.angle = Medal.FRAME;
                Medal.speed = fast * Medal.REBOUND;
                if (fast >= Medal.FAINT) Medal.hit(Math.min(1, fast / Medal.LOUD));
            }
            if (before * Medal.angle < 0 || (before !== 0 && Medal.angle === 0)) Medal.knock();
            var swing = Medal.speed * Medal.speed / pull + Medal.angle * Medal.angle;
            if (swing < Medal.STILL * Medal.STILL) {
                Medal.angle = Medal.speed = 0;
                break;
            }
        }
        Medal.changed();
    },

    /** It passes the middle, where it touches the wall: heard if it is fast enough, and it loses some of its speed. */
    knock: function () {
        var speed = Math.abs(Medal.speed);
        if (speed < Medal.FAINT) return;
        Medal.knocks++;
        Medal.loud = Math.min(1, speed / Medal.LOUD);
        Medal.speed *= Medal.BOUNCE;
        if (!Speaker.open()) return;
        if (!Medal.clink) Medal.clink = Speaker.buffer(Speaker.ctx, Medal.ring(Speaker.ctx.sampleRate));
        Medal.sound(Medal.clink, Medal.loud, Medal.knocks % 2 ? 1 : 0.94); // (from one side it sounds a little lower than from the other)
    },

    /** Its rim hits the side of the map's frame, so loud (0 to 1): the knock on wood is heard there and nowhere else. */
    hit: function (loud) {
        Medal.leans = true;
        Medal.hits++;
        Medal.thud = loud;
        if (!Speaker.open()) return;
        if (!Medal.clack) Medal.clack = Speaker.buffer(Speaker.ctx, Medal.ring(Speaker.ctx.sampleRate, Medal.WOOD));
        Medal.sound(Medal.clack, loud, 1);
    },

    /** Hanging straight and still, in nobody's hand. */
    reset: function () {
        Medal.angle = Medal.speed = Medal.knocks = Medal.loud = Medal.hits = Medal.thud = 0;
        Medal.held = Medal.leans = false;
        Medal.changed();
    },

    /** A knock goes out through the page's audio context (which is open): how loud (0 to 1) and at what pitch (1 = its own). */
    sound: function (knock, loud, pitch) {
        var ctx = Speaker.ctx;
        var source = ctx.createBufferSource();
        var gain = ctx.createGain();
        source.buffer = knock;
        source.playbackRate.value = pitch;
        gain.gain.value = Medal.VOLUME * loud;
        source.connect(gain);
        gain.connect(Speaker.out);
        source.start(0);
    },

    /** A knock, as samples from -1 to 1: its partials (as it comes, the medal's and the wall's thud), all dying away fast. */
    ring: function (rate, partials) {
        var R = Medal.RING, i;
        var samples = new Float32Array(Math.round(R.seconds * rate));
        (partials || R.metal.concat(R.wall)).forEach(function (part) {
            if (part[0] < 0.45 * rate) Guitar.partial(samples, rate, part[0], part[1], part[2]);
        });
        var peak = 0;
        for (i = 0; i < samples.length; i++) peak = Math.max(peak, Math.abs(samples[i]));
        var tail = Math.round(0.1 * samples.length);
        for (i = 0; i < samples.length; i++) samples[i] *= Math.min(1, (samples.length - 1 - i) / tail) / peak;
        return samples;
    }
};

/**
 * The two football pennants that hang on the door of the 3D scene (see
 * monitor3d.js), each by its cord from a hook: 0 = Guarani, the upper one, 1 =
 * Flamengo, the lower one. Either can be taken and pulled aside, along the door;
 * let go, it swings like the pendulum it is, less and less, until it hangs
 * straight. They are of cloth: no sound. Nothing is drawn here: `onChange` tells
 * whoever draws them.
 */
var Pennants = {
    /**
     * Each one: from its hook to where its weight is (m: what sets how fast it
     * swings), and how far it can be pulled aside (rad from hanging straight). The
     * lower one hangs beside the door's handle: further than this it would go through it.
     */
    EACH: [{ name: "guarani", length: 0.36, reach: 0.9 }, { name: "flamengo", length: 0.38, reach: 0.36 }],
    GRAVITY: 9.81,
    /** What one loses all the time, to the air and rubbing on the door (1/s). */
    LOSS: 0.75,
    /** Hanging this near to straight, and this slow (rad; the speed as the swing it would make), it is still. */
    STILL: 0.006,
    /** The longest step the swinging is worked out in (ms). */
    STEP: 4,
    /** Where each hangs (rad: 0 = straight down, more = to the right, seen from the room) and how fast it goes (rad/s). */
    angle: [0, 0],
    speed: [0, 0],
    /** Which one is in the hand (-1: none). */
    held: -1,
    /** Called after anything of the above changed. */
    onChange: null,

    changed: function () {
        if (Pennants.onChange) Pennants.onChange();
    },

    /** One is taken in the hand, where it is by now. */
    take: function (i) {
        Pennants.held = i;
        Pennants.speed[i] = 0;
        Pennants.changed();
    },

    /** The hand takes it aside (rad), as far as it may go. */
    moveTo: function (angle) {
        var i = Pennants.held;
        if (i < 0) return;
        var reach = Pennants.EACH[i].reach;
        Pennants.angle[i] = Math.min(Math.max(angle, -reach), reach);
        Pennants.changed();
    },

    /** It is let go, from where it is. */
    release: function () {
        if (Pennants.held < 0) return;
        Pennants.held = -1;
        Pennants.changed();
    },

    /** Whether one swings by itself; without a number, whether any does. */
    swinging: function (i) {
        if (i === undefined) return Pennants.swinging(0) || Pennants.swinging(1);
        return Pennants.held !== i && (Pennants.angle[i] !== 0 || Pennants.speed[i] !== 0);
    },

    /** Time goes by (ms): whichever was let go swings, and comes to rest hanging straight. */
    pass: function (ms) {
        if (!(ms > 0) || !Pennants.swinging()) return;
        var steps = Math.ceil(ms / Pennants.STEP), dt = ms / steps / 1000;
        Pennants.EACH.forEach(function (pennant, i) {
            var pull = Pennants.GRAVITY / pennant.length;
            for (var n = 0; n < steps && Pennants.swinging(i); n++) {
                Pennants.speed[i] += (-pull * Math.sin(Pennants.angle[i]) - Pennants.LOSS * Pennants.speed[i]) * dt;
                Pennants.angle[i] += Pennants.speed[i] * dt;
                var swing = Pennants.speed[i] * Pennants.speed[i] / pull + Pennants.angle[i] * Pennants.angle[i];
                if (swing < Pennants.STILL * Pennants.STILL) Pennants.angle[i] = Pennants.speed[i] = 0;
            }
        });
        Pennants.changed();
    },

    /** Both hanging straight and still, in nobody's hand. */
    reset: function () {
        Pennants.angle = [0, 0];
        Pennants.speed = [0, 0];
        Pennants.held = -1;
        Pennants.changed();
    }
};

/**
 * The two drawers of the desk of the 3D scene (see monitor3d.js): 0 = the upper
 * one, 1 = the lower one. A click opens one, or shuts it: it slides all the way
 * by itself (`toggle`). It can also be taken by the hand and pulled or pushed as
 * far as wanted (`take` / `moveTo` / `release`): let go, it stays where it is.
 * It never comes out of the desk. Nothing is drawn here: `onChange` tells
 * whoever draws them. They make no sound.
 */
var Drawers = {
    COUNT: 2,
    /** How long one takes to slide all the way by itself (ms); a shorter way takes less, but never less than SHORT of it. */
    SLIDE: 650,
    SHORT: 0.35,
    /** How far out each is: 0 = shut, 1 = as far as it comes. */
    open: [0, 0],
    /** The slide each is making by itself, if any: { from, to, ms: how long it takes, t: how long it has been at it }. */
    slides: [null, null],
    /** Which one is in the hand (-1: none). */
    held: -1,
    /** Called after anything of the above changed. */
    onChange: null,

    changed: function () {
        if (Drawers.onChange) Drawers.onChange();
    },

    has: function (drawer) {
        return drawer === Math.floor(drawer) && drawer >= 0 && drawer < Drawers.COUNT;
    },

    /** Where a drawer is going by itself (0 or 1), or null if it is not sliding. */
    goal: function (drawer) {
        var slide = Drawers.slides[drawer];
        return slide ? slide.to : null;
    },

    /** Whether any of them is sliding by itself. */
    sliding: function () {
        for (var i = 0; i < Drawers.COUNT; i++) if (Drawers.slides[i]) return true;
        return false;
    },

    /**
     * A click on a drawer: it slides open, or shut if it is more out than in.
     * One that was already sliding turns back.
     */
    toggle: function (drawer) {
        if (!Drawers.has(drawer) || Drawers.held === drawer) return;
        var going = Drawers.goal(drawer);
        var to = going !== null ? 1 - going : Drawers.open[drawer] > 0.5 ? 0 : 1;
        var from = Drawers.open[drawer];
        Drawers.slides[drawer] = from === to ? null :
            { from: from, to: to, ms: Drawers.SLIDE * Math.max(Math.abs(to - from), Drawers.SHORT), t: 0 };
        Drawers.changed();
    },

    /** A drawer is taken in the hand, where it is: it no longer slides by itself. */
    take: function (drawer) {
        if (!Drawers.has(drawer)) return;
        Drawers.held = drawer;
        Drawers.slides[drawer] = null;
        Drawers.changed();
    },

    /** The hand pulls or pushes the drawer it holds: as far out as said, between shut and its stop. */
    moveTo: function (drawer, share) {
        if (Drawers.held !== drawer || !Drawers.has(drawer) || isNaN(share)) return;
        Drawers.open[drawer] = Math.min(Math.max(share, 0), 1);
        Drawers.changed();
    },

    /** The drawer in the hand is let go: it stays where it is. */
    release: function () {
        if (Drawers.held < 0) return;
        Drawers.held = -1;
        Drawers.changed();
    },

    /** Time goes by (ms): the drawers that slide get on with it, gently off and gently to a stop. */
    pass: function (ms) {
        if (!(ms > 0) || !Drawers.sliding()) return;
        for (var i = 0; i < Drawers.COUNT; i++) {
            var slide = Drawers.slides[i];
            if (!slide) continue;
            slide.t += ms;
            if (slide.t >= slide.ms) {
                Drawers.open[i] = slide.to;
                Drawers.slides[i] = null;
                continue;
            }
            var t = slide.t / slide.ms;
            var k = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
            Drawers.open[i] = slide.from + (slide.to - slide.from) * k;
        }
        Drawers.changed();
    },

    /** Both shut and still, in nobody's hand. */
    reset: function () {
        for (var i = 0; i < Drawers.COUNT; i++) {
            Drawers.open[i] = 0;
            Drawers.slides[i] = null;
        }
        Drawers.held = -1;
        Drawers.changed();
    }
};

/**
 * What lies in the two drawers of the desk of the 3D scene (see monitor3d.js, which
 * draws it): disks, papers, folders, pens... Each thing can be taken and pushed about,
 * but never out of its drawer. They lie on one another: one that is taken comes out
 * on top, what lay on it settles down, and let go it comes to rest on whatever is
 * under it, aslant if that is only under a part of it. A pen (or the pencil) can also
 * be taken in the hand to write with (`pickUp`): on every paper, label and folder.
 * What is written stays on the thing (`marks`), wherever that is moved to.
 *
 * Lengths are the model's units (28 to the centimetre). Places are in the drawer's
 * tray: x from its middle to the right, z from its front end towards the room (so
 * always below 0), y from its floor up. A thing has its own x, y, z too, from the
 * middle of its underside, turned by its `yaw`. Nothing is drawn here: `onChange`.
 */
var Stuff = {
    /** The floor of a tray, across and from its front end to its back. */
    ROOM: { w: 800, d: 1194 },
    /** How high things may pile up in each drawer: it has to shut, under the desk top or under the other drawer. */
    HIGHEST: [204, 230],
    /**
     * The things, those of a drawer from the lowest to the topmost: which drawer, what it
     * is, how wide, high and deep, and where it lies at first. `paper` = the part of its
     * upper side that takes ink: its middle and its size. `ink` = it writes: the colour
     * and how wide a line. (Those are long and thin, with their tip at the +z end.)
     */
    THINGS: [
        { drawer: 0, kind: "sheet", w: 414, h: 1.2, d: 588, x: -160, z: -830, yaw: 0.07, paper: { x: 0, z: 0, w: 414, d: 588 }, lined: true },
        { drawer: 0, kind: "disk", w: 252, h: 10, d: 263, x: -240, z: -196, yaw: 0.12, color: 0x2b2d31, paper: { x: 0, z: 50, w: 196, d: 150 } },
        { drawer: 0, kind: "disk", w: 252, h: 10, d: 263, x: -226, z: -208, yaw: -0.1, color: 0x2f4f8f, paper: { x: 0, z: 50, w: 196, d: 150 } },
        { drawer: 0, kind: "disk", w: 252, h: 10, d: 263, x: -246, z: -190, yaw: 0.16, color: 0xc9c2ae, paper: { x: 0, z: 50, w: 196, d: 150 } },
        { drawer: 0, kind: "disk", w: 252, h: 10, d: 263, x: -230, z: -205, yaw: -0.05, color: 0x9a3030, paper: { x: 0, z: 50, w: 196, d: 150 } },
        { drawer: 0, kind: "disk", w: 252, h: 10, d: 263, x: -238, z: -198, yaw: 0.07, color: 0x2b2d31, paper: { x: 0, z: 50, w: 196, d: 150 } },
        { drawer: 0, kind: "notes", w: 213, h: 42, d: 213, x: 55, z: -165, yaw: 0.12, paper: { x: 0, z: 0, w: 213, d: 213 } },
        { drawer: 0, kind: "rubber", w: 120, h: 34, d: 56, x: 60, z: -400, yaw: -0.45 },
        { drawer: 0, kind: "pencil", w: 21, h: 21, d: 500, x: 264, z: -304, yaw: -0.07, ink: { color: "rgba(58, 58, 62, 0.8)", width: 3 } },
        { drawer: 0, kind: "pen", w: 23, h: 23, d: 420, x: 316, z: -305, yaw: 0.05, color: 0x2c56a8, cap: 0x1b3c7a, ink: { color: "#1c3f9e", width: 3.4 } },
        { drawer: 0, kind: "pen", w: 23, h: 23, d: 420, x: 368, z: -260, yaw: -0.02, color: 0xb23a3a, cap: 0x7e2323, ink: { color: "#c02222", width: 3.4 } },
        { drawer: 1, kind: "folder", w: 600, h: 26, d: 860, x: -85, z: -455, yaw: 0.01, color: 0x86ad80, tab: 0, paper: { x: -15, z: 0, w: 570, d: 860 } },
        { drawer: 1, kind: "folder", w: 600, h: 26, d: 860, x: -85, z: -461, yaw: -0.013, color: 0x7d9cc0, tab: 1, paper: { x: -15, z: 0, w: 570, d: 860 } },
        { drawer: 1, kind: "folder", w: 600, h: 26, d: 860, x: -85, z: -450, yaw: 0.006, color: 0xd7b46a, tab: 2, paper: { x: -15, z: 0, w: 570, d: 860 } },
        { drawer: 1, kind: "sheet", w: 414, h: 1.2, d: 588, x: -120, z: -560, yaw: -0.09, paper: { x: 0, z: 0, w: 414, d: 588 } },
        { drawer: 1, kind: "cable", w: 136, h: 46, d: 136, x: 328, z: -120, yaw: 0 },
        { drawer: 1, kind: "box", w: 126, h: 112, d: 280, x: 331, z: -395, yaw: 0, paper: { x: 0, z: 60, w: 96, d: 120 } },
        { drawer: 1, kind: "pen", w: 23, h: 23, d: 420, x: 70, z: -330, yaw: -0.5, color: 0x26282c, cap: 0x111214, ink: { color: "#17181c", width: 3.4 } }
    ],
    /** How high a thing in the hand is held over what is under it, and how fast one comes down on it (ms: most of the way). */
    LIFT: 24,
    FALL: 60,
    /** The steepest one thing leans on another. */
    STEEP: 0.6,
    /**
     * Where each thing is: { x, z, yaw } and how it lies, a plane: `y` = how high the middle
     * of its underside is, gx and gz = how much that rises to its own right and front. `rest`
     * is how it will lie once it has come down.
     */
    at: [],
    rest: [],
    /** The numbers of a drawer's things, from the lowest to the topmost. */
    order: [[], []],
    /** The thing in the hand (-1: none), and the place of it that it is held by. */
    held: -1,
    grip: null,
    /** How everything lay before one was taken: { drawer, order, at, i }. */
    before: null,
    /** The pen that is held to write with (-1: none), where its tip is, whether it is pressed down, and the line it is drawing. */
    pen: -1,
    tip: null,
    pressed: false,
    line: null,
    /** What is written on each thing: lines { color, width, points: [x, z, x, z...] }, places of its own. */
    marks: [],
    /** Called after anything of the above changed. */
    onChange: null,

    changed: function () {
        if (Stuff.onChange) Stuff.onChange();
    },

    /** The place in the tray of a thing's own (x, z), if that lay at `at`. */
    out: function (at, x, z) {
        var c = Math.cos(at.yaw), s = Math.sin(at.yaw);
        return [at.x + x * c + z * s, at.z - x * s + z * c];
    },

    /** And the other way: a place of the tray, as the thing's own. */
    own: function (at, x, z) {
        var c = Math.cos(at.yaw), s = Math.sin(at.yaw);
        return [(x - at.x) * c - (z - at.z) * s, (x - at.x) * s + (z - at.z) * c];
    },

    /** How far a thing turned by `yaw` reaches from its middle, across and along the tray. */
    spread: function (i, yaw) {
        var T = Stuff.THINGS[i], c = Math.abs(Math.cos(yaw)), s = Math.abs(Math.sin(yaw));
        return [(T.w * c + T.d * s) / 2, (T.w * s + T.d * c) / 2];
    },

    /** Keeps a thing inside its tray. */
    keepIn: function (i) {
        var at = Stuff.at[i], R = Stuff.ROOM, reach = Stuff.spread(i, at.yaw);
        at.x = Math.min(Math.max(at.x, reach[0] - R.w / 2), R.w / 2 - reach[0]);
        at.z = Math.min(Math.max(at.z, reach[1] - R.d), -reach[1]);
    },

    /** The corners of the part of thing `i` that is over thing `k`, as places of thing `i`: none if they are clear of each other. */
    shared: function (i, k) {
        var a = Stuff.at[i], b = Stuff.at[k], A = Stuff.THINGS[i], B = Stuff.THINGS[k];
        var pts = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(function (c) {
            var p = Stuff.out(b, c[0] * B.w / 2, c[1] * B.d / 2);
            return Stuff.own(a, p[0], p[1]);
        });
        [[0, 1, A.w / 2], [0, -1, A.w / 2], [1, 1, A.d / 2], [1, -1, A.d / 2]].forEach(function (side) {
            var cut = [];
            pts.forEach(function (p, n) {
                var q = pts[(n + 1) % pts.length];
                var dp = side[2] - side[1] * p[side[0]], dq = side[2] - side[1] * q[side[0]];
                if (dp >= 0) cut.push(p);
                if ((dp > 0 && dq < 0) || (dp < 0 && dq > 0)) {
                    var t = dp / (dp - dq);
                    cut.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]);
                }
            });
            pts = cut;
        });
        return pts;
    },

    /**
     * How a thing lies on `below` (numbers of things) and on the floor: as low as it can,
     * which is the plane over every spot that holds it up whose middle is the lowest.
     */
    lie: function (i, below) {
        var T = Stuff.THINGS[i], x = [], z = [], y = [];
        var hold = function (px, pz, py) {
            x.push(px);
            z.push(pz);
            y.push(py);
        };
        [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(function (c) {
            hold(c[0] * T.w / 2, c[1] * T.d / 2, 0);
        });
        below.forEach(function (k) {
            var under = Stuff.rest[k], high = Stuff.THINGS[k].h;
            Stuff.shared(i, k).forEach(function (p) {
                var there = Stuff.out(Stuff.at[i], p[0], p[1]);
                var q = Stuff.own(Stuff.at[k], there[0], there[1]);
                hold(p[0], p[1], under.y + high + under.gx * q[0] + under.gz * q[1]);
            });
        });
        var height = function (gx, gz) {
            var top = 0;
            for (var n = 0; n < x.length; n++) top = Math.max(top, y[n] - gx * x[n] - gz * z[n]);
            return top;
        };
        if (x.length === 4) return { y: 0, gx: 0, gz: 0 };
        /** The lowest of a function with one valley. (Where it is flat, the middle: a thing that can lie level does.) */
        var lowest = function (f) {
            var lo = -Stuff.STEEP, hi = Stuff.STEEP;
            for (var n = 0; n < 24; n++) {
                var a = lo + (hi - lo) / 3, b = hi - (hi - lo) / 3;
                if (f(a) < f(b)) hi = b;
                else lo = a;
            }
            return (lo + hi) / 2;
        };
        var level = function (gx, gz) { // (a slope costs a little)
            return height(gx, gz) + gx * gx + gz * gz;
        };
        var round = !!T.ink; // (a pen leans along its length only)
        var along = function (gx) {
            return lowest(function (gz) {
                return level(gx, gz);
            });
        };
        var gx = round ? 0 : lowest(function (g) {
            return level(g, along(g));
        });
        var gz = along(gx);
        return { y: height(gx, gz), gx: gx, gz: gz };
    },

    /** Works out how everything in a drawer comes to lie. A pen that is held to write with is not in it. */
    settle: function (drawer) {
        var below = [];
        Stuff.order[drawer].forEach(function (i) {
            if (i === Stuff.pen) return;
            Stuff.rest[i] = Stuff.lie(i, below);
            below.push(i);
        });
    },

    /** How high the highest thing in a drawer reaches, once all of them have come down. */
    tallest: function (drawer) {
        return Stuff.order[drawer].reduce(function (top, i) {
            var T = Stuff.THINGS[i], rest = Stuff.rest[i];
            return i === Stuff.pen ? top : Math.max(top, rest.y + T.h + Math.abs(rest.gx) * T.w / 2 + Math.abs(rest.gz) * T.d / 2);
        }, 0);
    },

    /** Keeps how thing `i` lies among the others, to put it back there. */
    remember: function (i) {
        var drawer = Stuff.THINGS[i].drawer, at = Stuff.at[i];
        Stuff.before = { i: i, drawer: drawer, order: Stuff.order[drawer].slice(), x: at.x, z: at.z, yaw: at.yaw };
    },

    /** Thing `i` was let go where the pile is too high for the drawer to shut: it goes back to where it was taken from. */
    fit: function (i) {
        var was = Stuff.before, drawer = Stuff.THINGS[i].drawer;
        Stuff.before = null;
        Stuff.settle(drawer);
        if (!was || was.i !== i || Stuff.tallest(drawer) <= Stuff.HIGHEST[drawer]) return;
        Stuff.order[drawer] = was.order;
        Stuff.at[i].x = was.x;
        Stuff.at[i].z = was.z;
        Stuff.at[i].yaw = was.yaw;
        Stuff.settle(drawer);
    },

    /** Where a thing is going: how it will lie, or, in the hand, a little over that. */
    goal: function (i) {
        var rest = Stuff.rest[i];
        return Stuff.held === i ? { y: rest.y + Stuff.LIFT, gx: rest.gx, gz: rest.gz } : rest;
    },

    /** Whether anything is on its way down (or up into the hand). */
    moving: function () {
        return Stuff.at.some(function (at, i) {
            if (i === Stuff.pen) return false;
            var to = Stuff.goal(i);
            return at.y !== to.y || at.gx !== to.gx || at.gz !== to.gz;
        });
    },

    /** Time goes by (ms): whatever is on its way down gets on with it. */
    pass: function (ms) {
        if (!(ms > 0) || !Stuff.moving()) return;
        var left = Math.exp(-ms / Stuff.FALL);
        Stuff.at.forEach(function (at, i) {
            if (i === Stuff.pen) return;
            var to = Stuff.goal(i);
            ["y", "gx", "gz"].forEach(function (key) {
                var off = (at[key] - to[key]) * left;
                at[key] = Math.abs(off) < (key === "y" ? 0.1 : 0.0005) ? to[key] : to[key] + off;
            });
        });
        Stuff.changed();
    },

    /** A thing comes out on top of the others of its drawer. */
    raise: function (i) {
        var order = Stuff.order[Stuff.THINGS[i].drawer];
        order.splice(order.indexOf(i), 1);
        order.push(i);
    },

    /** A thing is taken in the hand, by the spot of it that is at (x, z) of the tray. */
    take: function (i, x, z) {
        Stuff.remember(i);
        Stuff.held = i;
        Stuff.grip = Stuff.own(Stuff.at[i], x, z);
        Stuff.raise(i);
        Stuff.settle(Stuff.THINGS[i].drawer);
        Stuff.changed();
    },

    /**
     * The hand takes what it holds to (x, z), as far as the tray lets it. Held off its
     * middle a thing trails behind the hand, and so turns, the more the further off. It
     * does not go up on what is too high for the drawer to shut over the two of them.
     */
    moveTo: function (x, z) {
        var i = Stuff.held;
        if (i < 0 || isNaN(x) || isNaN(z)) return;
        var at = Stuff.at[i], T = Stuff.THINGS[i], R = Stuff.ROOM, grip = Stuff.grip;
        x = Math.min(Math.max(x, -R.w / 2), R.w / 2);
        z = Math.min(Math.max(z, -R.d), 0);
        var from = Stuff.out(at, grip[0], grip[1]);
        var arm = Math.sqrt(grip[0] * grip[0] + grip[1] * grip[1]);
        var trails = Math.min(1, arm / (0.4 * Math.max(T.w, T.d)));
        var steps = Math.max(1, Math.ceil(Math.sqrt(Math.pow(x - from[0], 2) + Math.pow(z - from[1], 2)) / 12));
        for (var n = 1; n <= steps; n++) {
            var x0 = at.x, z0 = at.z, yaw = at.yaw, tall = Stuff.tallest(T.drawer);
            var px = from[0] + (x - from[0]) * n / steps, pz = from[1] + (z - from[1]) * n / steps;
            if (arm > 1) {
                var was = Stuff.out(at, grip[0], grip[1]);
                var turn = Math.atan2(at.x - px, at.z - pz) - Math.atan2(at.x - was[0], at.z - was[1]);
                turn = Math.atan2(Math.sin(turn), Math.cos(turn)) * trails * trails;
                var reach = Stuff.spread(i, at.yaw + turn);
                if (reach[0] <= R.w / 2 && reach[1] <= R.d / 2) at.yaw += turn; // (a folder does not turn round in there)
            }
            var middle = Stuff.out({ x: px, z: pz, yaw: at.yaw }, -grip[0], -grip[1]);
            at.x = middle[0];
            at.z = middle[1];
            Stuff.keepIn(i);
            Stuff.settle(T.drawer);
            if (Stuff.tallest(T.drawer) <= Math.max(Stuff.HIGHEST[T.drawer], tall)) continue;
            at.x = x0;
            at.z = z0;
            at.yaw = yaw;
            Stuff.settle(T.drawer);
        }
        Stuff.changed();
    },

    /** What is in the hand is let go: it comes down where it is. */
    release: function () {
        var i = Stuff.held;
        if (i < 0) return;
        Stuff.held = -1;
        Stuff.grip = null;
        Stuff.fit(i);
        Stuff.changed();
    },

    /** A pen is taken up to write with. */
    pickUp: function (i) {
        if (!Stuff.THINGS[i].ink) return;
        Stuff.layDown();
        Stuff.release();
        Stuff.remember(i);
        Stuff.pen = i;
        var tip = Stuff.out(Stuff.at[i], 0, Stuff.THINGS[i].d / 2);
        Stuff.tip = { x: tip[0], y: Stuff.at[i].y, z: tip[1] };
        Stuff.settle(Stuff.THINGS[i].drawer);
        Stuff.changed();
    },

    /** Its tip goes to a place of the tray (never out of it), so high. */
    aim: function (x, y, z) {
        if (Stuff.pen < 0) return;
        var R = Stuff.ROOM;
        Stuff.tip = { x: Math.min(Math.max(x, 8 - R.w / 2), R.w / 2 - 8), y: Math.max(y, 0), z: Math.min(Math.max(z, 8 - R.d), -8) };
        Stuff.changed();
    },

    /** The pen is pressed down, and lifted: only in between it writes. */
    press: function () {
        if (Stuff.pen < 0) return;
        Stuff.pressed = true;
        Stuff.line = null;
        Stuff.changed();
    },

    lift: function () {
        Stuff.pressed = false;
        Stuff.line = null;
        Stuff.changed();
    },

    /** The pen's tip is on thing `i` (-1: on none), at that thing's own (x, z): it writes there if it is pressed on paper. Returns whether it did. */
    draw: function (i, x, z) {
        if (Stuff.pen < 0 || !Stuff.pressed) return false;
        var paper = i >= 0 && i !== Stuff.pen ? Stuff.THINGS[i].paper : null;
        if (!paper || Math.abs(x - paper.x) > paper.w / 2 || Math.abs(z - paper.z) > paper.d / 2) {
            Stuff.line = null;
            return false;
        }
        if (!Stuff.line || Stuff.line.on !== i) {
            var ink = Stuff.THINGS[Stuff.pen].ink;
            Stuff.line = { on: i, color: ink.color, width: ink.width, points: [] };
            Stuff.marks[i].push(Stuff.line);
        }
        Stuff.line.points.push(x, z);
        Stuff.changed();
        return true;
    },

    /** The pen is laid down in its drawer, where its tip is. */
    layDown: function () {
        var i = Stuff.pen;
        if (i < 0) return;
        var at = Stuff.at[i], tip = Stuff.tip;
        var middle = Stuff.out({ x: tip.x, z: tip.z, yaw: at.yaw }, 0, -Stuff.THINGS[i].d / 2);
        at.x = middle[0];
        at.z = middle[1];
        at.y = tip.y + Stuff.LIFT;
        at.gx = at.gz = 0;
        Stuff.keepIn(i);
        Stuff.pen = -1;
        Stuff.tip = Stuff.line = null;
        Stuff.pressed = false;
        Stuff.raise(i);
        Stuff.fit(i);
        Stuff.changed();
    },

    /** Everything as it lay at first, with nothing written on it. */
    reset: function () {
        Stuff.held = Stuff.pen = -1;
        Stuff.grip = Stuff.tip = Stuff.line = Stuff.before = null;
        Stuff.pressed = false;
        Stuff.order = [[], []];
        Stuff.at = Stuff.THINGS.map(function (T, i) {
            Stuff.order[T.drawer].push(i);
            return { x: T.x, z: T.z, yaw: T.yaw, y: 0, gx: 0, gz: 0 };
        });
        Stuff.marks = Stuff.THINGS.map(function () {
            return [];
        });
        Stuff.settle(0);
        Stuff.settle(1);
        Stuff.at.forEach(function (at, i) {
            at.y = Stuff.rest[i].y;
            at.gx = Stuff.rest[i].gx;
            at.gz = Stuff.rest[i].gz;
        });
        Stuff.changed();
    }
};
Stuff.reset();

/**
 * The power cords of the computer (0) and of the monitor (1) in the 3D scene, which
 * come down behind the desk to the outlet on the wall under it, a double one (see
 * monitor3d.js, which draws them). A plug can be taken by the hand, pulled out and put
 * into either of the two sockets, if that is free; let go anywhere else it falls to
 * the floor. A click does it by itself: out, or in. What is plugged into nothing has
 * no power (Computer.setPlugged, Power.setPlugged).
 *
 * The cords are real enough: chains of JOINTS points that fall, are kept so far apart,
 * and lie on the floor and against the wall. In centimetres from the middle of the
 * outlet: x to the right, y up, z away from the wall. Nothing is drawn here: `onChange`.
 */
var Plugs = {
    /** Each cord: where it comes over the back of the desk, and how long it is from there. */
    CORDS: [{ from: [-23.6, 45, 3.9], length: 97 }, { from: [17.5, 45, 3.9], length: 93 }],
    SOCKETS: [[-2.5, 0], [2.5, 0]],
    /** How high the outlet is over the floor; the skirting board: how high, how thick. */
    HEIGHT: 25,
    SKIRTING: { h: 8, d: 1.2 },
    /** Thickness of a cord, half; of a plug, from its middle. */
    CORD_R: 0.46,
    PLUG_R: 1.9,
    /** How far from the wall the middle of a plug is: in its socket, right in front of it, in the hand. */
    IN: 2,
    BEFORE: 5,
    HAND: 9,
    /** How near to a socket a plug in the hand finds it. */
    FIND: 2.4,
    /** As far as a plug can be taken: between the legs of the desk, and up to the panel under it. */
    REACH: { x0: -27, x1: 50, y1: 34 },
    /** How long a plug takes to go in when it is put in with a click, and when it is let go before a socket (ms). */
    WAY: 480,
    PUSH: 90,
    JOINTS: 30,
    GRAVITY: 981,
    STEP: 8,
    /** A cord nobody touched for so long lies still (ms). */
    REST: 4500,
    /** Which socket each plug is in (-1: none). */
    socket: [0, 1],
    /** Where the middle of each plug is, and how it is turned (rad: 0 = its cord leaves it downwards, more = to the right). */
    at: [],
    roll: [0, 0],
    /** The points of each cord, from the desk to the plug: [x, y, z, x, y, z...], and where they were a step ago. */
    cord: [],
    last: [],
    /** The plug in the hand (-1: none), where the hand is, and the free socket it is before (-1: none). */
    held: -1,
    hand: null,
    before: -1,
    /** The way each makes into a socket by itself: { to, from, ms, t }, or null. */
    ways: [null, null],
    /** For how long each cord has yet to come to rest (ms). */
    awake: [0, 0],
    onChange: null,

    changed: function () {
        if (Plugs.onChange) Plugs.onChange();
    },

    /** The computer and the monitor have power, or not. */
    power: function () {
        Computer.setPlugged(Plugs.socket[0] >= 0);
        Power.setPlugged(Plugs.socket[1] >= 0);
    },

    isFree: function (socket) {
        return Plugs.socket.indexOf(socket) < 0 && !Plugs.ways.some(function (way) {
            return way && way.to === socket;
        });
    },

    /** The free socket within `far` of a place on the wall, or -1. */
    socketAt: function (x, y, far) {
        var found = -1;
        Plugs.SOCKETS.forEach(function (at, s) {
            var d = Math.sqrt(Math.pow(at[0] - x, 2) + Math.pow(at[1] - y, 2));
            if (d < far && Plugs.isFree(s)) {
                found = s;
                far = d;
            }
        });
        return found;
    },

    /** A plug is taken in the hand: out of its socket, if it was in one. */
    take: function (i) {
        Plugs.release();
        Plugs.held = i;
        Plugs.ways[i] = null;
        Plugs.socket[i] = -1;
        Plugs.awake[i] = Plugs.REST;
        Plugs.moveTo(Plugs.at[i][0], Plugs.at[i][1]);
        Plugs.power();
    },

    /** The hand takes it to a place (x, y), as far as the cord and the desk let it. Before a free socket it finds it. */
    moveTo: function (x, y) {
        var i = Plugs.held, R = Plugs.REACH;
        if (i < 0 || isNaN(x) || isNaN(y)) return;
        var from = Plugs.CORDS[i].from, most = 0.95 * Plugs.CORDS[i].length;
        x = Math.min(Math.max(x, R.x0), R.x1);
        y = Math.min(Math.max(y, Plugs.PLUG_R - Plugs.HEIGHT), R.y1);
        var far = Math.sqrt(Math.pow(x - from[0], 2) + Math.pow(y - from[1], 2));
        if (far > most) {
            x = from[0] + (x - from[0]) * most / far;
            y = from[1] + (y - from[1]) * most / far;
        }
        Plugs.before = Plugs.socketAt(x, y, Plugs.FIND);
        var found = Plugs.SOCKETS[Plugs.before];
        Plugs.hand = found ? [found[0], found[1], Plugs.BEFORE] : [x, y, Plugs.HAND];
        Plugs.awake[i] = Plugs.REST;
        Plugs.changed();
    },

    /** It is let go: into the socket it is before, or down it falls. */
    release: function () {
        var i = Plugs.held;
        if (i < 0) return;
        Plugs.held = -1;
        if (Plugs.before >= 0) Plugs.send(i, Plugs.before, Plugs.PUSH);
        Plugs.hand = null;
        Plugs.before = -1;
        Plugs.awake[i] = Plugs.REST;
        Plugs.changed();
    },

    send: function (i, socket, ms) {
        Plugs.ways[i] = { to: socket, from: Plugs.at[i].slice(), ms: ms, t: 0 };
        Plugs.awake[i] = Plugs.REST;
    },

    /** A click on a plug: out of its socket (it falls), or, if it is out, into a free one, its own if it can. */
    toggle: function (i) {
        if (Plugs.held === i) return;
        if (Plugs.socket[i] >= 0) {
            Plugs.socket[i] = -1;
            Plugs.at[i][2] = Plugs.BEFORE;
            var n = 3 * Plugs.JOINTS;
            Plugs.cord[i][n + 2] = Plugs.BEFORE;
            Plugs.last[i][n + 2] = Plugs.BEFORE - 0.5; // (with a little pull into the room)
            Plugs.awake[i] = Plugs.REST;
            Plugs.power();
        } else if (Plugs.ways[i]) {
            Plugs.ways[i] = null;
            Plugs.awake[i] = Plugs.REST;
        } else {
            Plugs.send(i, Plugs.isFree(i) ? i : 1 - i, Plugs.WAY);
        }
        Plugs.changed();
    },

    moving: function () {
        return Plugs.awake[0] > 0 || Plugs.awake[1] > 0;
    },

    /** Time goes by (ms): plugs fall, or go in, and the cords follow. */
    pass: function (ms) {
        if (!(ms > 0) || !Plugs.moving()) return;
        var steps = Math.ceil(ms / Plugs.STEP), dt = ms / steps;
        for (var n = 0; n < steps; n++) {
            for (var i = 0; i < 2; i++) if (Plugs.awake[i] > 0) Plugs.step(i, dt);
        }
        Plugs.changed();
    },

    /** The plug on its way into a socket: up to right before it, then in. */
    travel: function (i, ms) {
        var way = Plugs.ways[i], to = Plugs.SOCKETS[way.to];
        way.t = Math.min(way.t + ms, way.ms);
        var k = way.t / way.ms, share = Math.min(k / 0.75, 1), at = Plugs.at[i];
        share = share * share * (3 - 2 * share);
        for (var c = 0; c < 3; c++) {
            var there = c === 2 ? Plugs.BEFORE : to[c];
            at[c] = way.from[c] + (there - way.from[c]) * share;
        }
        if (way.ms > Plugs.PUSH) at[2] += 5 * Math.sin(Math.PI * share);
        if (k > 0.75) at[2] = Plugs.BEFORE + (Plugs.IN - Plugs.BEFORE) * (k - 0.75) / 0.25;
        if (way.t < way.ms) return;
        Plugs.ways[i] = null;
        Plugs.socket[i] = way.to;
        Plugs.power();
    },

    step: function (i, ms) {
        var p = Plugs.cord[i], q = Plugs.last[i], N = Plugs.JOINTS, end = 3 * N, at = Plugs.at[i];
        var seg = Plugs.CORDS[i].length / N, s = ms / 1000, c, n, k;
        if (Plugs.held === i) {
            var near = 1 - Math.exp(-ms / 25);
            for (c = 0; c < 3; c++) at[c] += (Plugs.hand[c] - at[c]) * near;
        } else {
            Plugs.awake[i] = Math.max(0, Plugs.awake[i] - ms);
            if (Plugs.ways[i]) Plugs.travel(i, ms);
            else if (Plugs.socket[i] >= 0) {
                at[0] = Plugs.SOCKETS[Plugs.socket[i]][0];
                at[1] = Plugs.SOCKETS[Plugs.socket[i]][1];
                at[2] = Plugs.IN;
            }
        }
        var free = Plugs.held !== i && !Plugs.ways[i] && Plugs.socket[i] < 0;
        // (what still swings when it is time to lie still is slowed down ever more)
        var keep = Math.pow(Plugs.awake[i] > 0.4 * Plugs.REST ? 0.985 : 0.985 * Math.sqrt(Plugs.awake[i] / (0.4 * Plugs.REST)), ms / Plugs.STEP);
        var floor = Plugs.CORD_R - Plugs.HEIGHT, skirting = Plugs.SKIRTING;
        /** Out of the floor and the wall; on the floor things do not slide far. */
        var hold = function (n, rub) {
            var plug = free && n === end;
            var low = plug ? Plugs.PLUG_R - Plugs.HEIGHT : floor;
            if (p[n + 1] < low) {
                p[n + 1] = low;
                if (rub) {
                    q[n + 1] = low;
                    q[n] += (p[n] - q[n]) * 0.35;
                    q[n + 2] += (p[n + 2] - q[n + 2]) * 0.35;
                }
            }
            var off = (p[n + 1] < skirting.h - Plugs.HEIGHT + 0.5 ? skirting.d : 0) + (plug ? Plugs.PLUG_R + 1 : Plugs.CORD_R);
            if (p[n + 2] < off) p[n + 2] = off;
        };
        for (n = 3; n <= end; n += 3) {
            for (c = 0; c < 3; c++) {
                var v = (p[n + c] - q[n + c]) * keep;
                q[n + c] = p[n + c];
                p[n + c] += v - (c === 1 ? Plugs.GRAVITY * s * s : 0);
            }
            hold(n, true);
        }
        // held, or in its socket, the plug does not give way, nor the bit of cord that leaves it, straight
        var ends = function () {
            if (free) return;
            for (c = 0; c < 3; c++) p[end + c] = p[end - 3 + c] = at[c];
            p[end - 3] += Math.sin(Plugs.roll[i]) * seg;
            p[end - 2] -= Math.cos(Plugs.roll[i]) * seg;
        };
        /** Two points are brought to a distance (or only pushed apart to it), each by its share. */
        var tie = function (a, b, far, share, apart) {
            var dx = p[b] - p[a], dy = p[b + 1] - p[a + 1], dz = p[b + 2] - p[a + 2];
            var d = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1e-6;
            if (apart && d >= far) return;
            var f = (d - far) / d * share;
            var wa = a === 0 ? 0 : b === 0 ? 1 : b === end && free ? 0.85 : 0.5; // (the plug is heavier than the cord)
            var wb = a === 0 ? 1 : 1 - wa;
            p[a] += dx * f * wa;
            p[a + 1] += dy * f * wa;
            p[a + 2] += dz * f * wa;
            p[b] -= dx * f * wb;
            p[b + 1] -= dy * f * wb;
            p[b + 2] -= dz * f * wb;
        };
        for (k = 0; k < 24; k++) {
            ends();
            for (n = 0; n < end; n += 3) tie(n, n + 3, seg, 1, false);
            for (n = 0; n < end - 3; n += 3) tie(n, n + 6, 1.9 * seg, 0.3, true); // (it is stiff: no sharp bends)
            for (n = 3; n <= end; n += 3) hold(n, false);
        }
        ends();
        if (free) {
            // (two plugs on the floor lie beside each other, not in each other)
            var other = Plugs.at[1 - i], dx = p[end] - other[0], dz = p[end + 2] - other[2];
            var gap = Math.sqrt(dx * dx + dz * dz), room = 2.2 * Plugs.PLUG_R;
            if (Plugs.socket[1 - i] < 0 && Math.abs(p[end + 1] - other[1]) < Plugs.PLUG_R && gap < room) {
                p[end] += (gap ? dx / gap : 1) * (room - gap) * 0.3;
                p[end + 2] += (gap ? dz / gap : 0) * (room - gap) * 0.3;
                hold(end, false);
            }
            for (c = 0; c < 3; c++) at[c] = p[end + c];
        }
        // the plug hangs from its cord, or lies beside it
        var to = free ? Math.atan2(p[end - 6] - at[0], at[1] - p[end - 5]) : 0;
        var turn = Math.atan2(Math.sin(to - Plugs.roll[i]), Math.cos(to - Plugs.roll[i]));
        Plugs.roll[i] += turn * (1 - Math.exp(-ms / 60));
    },

    /** Both in their sockets, the cords hanging still (worked out once: `hung`). */
    hung: null,
    reset: function () {
        Plugs.held = Plugs.before = -1;
        Plugs.hand = null;
        Plugs.ways = [null, null];
        Plugs.socket = [0, 1];
        Plugs.roll = [0, 0];
        Plugs.at = Plugs.SOCKETS.map(function (s) {
            return [s[0], s[1], Plugs.IN];
        });
        if (!Plugs.hung) {
            Plugs.cord = Plugs.CORDS.map(function (cord, i) {
                // from the desk down, and back up to the plug
                var points = [], low = 5 - Plugs.HEIGHT;
                for (var n = 0; n <= Plugs.JOINTS; n++) {
                    var k = n / Plugs.JOINTS, share = Math.min(k / 0.7, 1), up = Math.max(0, (k - 0.7) / 0.3);
                    points.push(cord.from[0] + (Plugs.at[i][0] - cord.from[0]) * k,
                        cord.from[1] + (low - cord.from[1]) * share + (0 - low) * up, cord.from[2]);
                }
                return points;
            });
            Plugs.last = Plugs.cord.map(function (points) {
                return points.slice();
            });
            for (var i = 0; i < 2; i++) for (Plugs.awake[i] = Plugs.REST; Plugs.awake[i] > 0;) Plugs.step(i, Plugs.STEP);
            Plugs.hung = Plugs.cord.map(function (points) {
                return points.slice();
            });
        }
        Plugs.cord = Plugs.hung.map(function (points) {
            return points.slice();
        });
        Plugs.last = Plugs.hung.map(function (points) {
            return points.slice();
        });
        Plugs.awake = [0, 0];
        Plugs.power();
        Plugs.changed();
    }
};
Plugs.reset();

/**
 * The dust cover of the record player of the 3D scene (see monitor3d.js): the clear
 * lid hinged at its back. It is shut and opened by hand, not by a click: taken
 * (`take`), it goes down and up with the hand (`moveTo`), and let go (`release`) it
 * does not stay half way: it falls shut, or goes back up, whichever is nearer, by
 * itself. The page starts with it open. Shut, it covers the record and the arm,
 * which is all it does: the record plays on under it. Nothing is drawn here:
 * `onChange` tells whoever draws it. It makes no sound.
 */
var Lid = {
    /** Whether it is open, or on its way there by itself: what it was nearer to when it was let go. */
    isOpen: true,
    /** How much of its way up it is: 0 = shut, 1 = open (see place()). */
    up: 1,
    /** Whether it is in the hand. */
    held: false,
    /** How long the whole way takes it by itself (ms). */
    SWING: 700,
    /** Called after anything of the above changed. */
    onChange: null,

    changed: function () {
        if (Lid.onChange) Lid.onChange();
    },

    /** It is taken in the hand, where it is. Not while the arm or the record is in the hand. Returns whether it was. */
    take: function () {
        if (Turntable.held || Turntable.gripped) return false;
        Lid.held = true;
        Lid.changed();
        return true;
    },

    /** The hand takes it to a share of its way up (0 = shut, 1 = open: what place() then is), and no further than either. */
    moveTo: function (share) {
        if (!Lid.held || isNaN(share)) return;
        Lid.up = Blind.ungentle(Math.min(Math.max(share, 0), 1)); // (place() is as gentle as the blind's ways)
        Lid.changed();
    },

    /** It is let go: it goes the rest of the way by itself, shut or open, whichever it is nearer to. */
    release: function () {
        if (!Lid.held) return;
        Lid.held = false;
        Lid.isOpen = Lid.up > 0.5;
        Lid.changed();
    },

    /** It is on its way by itself. */
    moving: function () {
        return !Lid.held && Lid.up !== (Lid.isOpen ? 1 : 0);
    },

    /** Where it is, as a share of its way up (0 to 1): it sets off and arrives gently. */
    place: function () {
        return Lid.up * Lid.up * (3 - 2 * Lid.up);
    },

    /** Time goes by (ms): the lid gets on with its way. */
    pass: function (ms) {
        if (!(ms > 0) || !Lid.moving()) return;
        var to = Lid.isOpen ? 1 : 0;
        var step = ms / Lid.SWING;
        Lid.up = Math.abs(to - Lid.up) <= step ? to : Lid.up + (to ? step : -step);
        Lid.changed();
    },

    /** Open, at once, in nobody's hand: as the page starts. */
    reset: function () {
        Lid.isOpen = true;
        Lid.held = false;
        Lid.up = 1;
        Lid.changed();
    }
};

/**
 * The venetian blind in the window of the 3D scene (see monitor3d.js). Two things
 * can be done to it, each by itself: its cord pulls it up or lets it down, and its
 * wand turns the slats shut or open. A click on either (`pull`, `turn`) sends it all
 * the way, by itself, and one that was under way turns back where it is. Either can
 * also be taken in the hand (`take` / `moveTo` / `release`) and the blind put as far
 * down, or its slats as far shut, as wanted: let go, it stays there. The page starts
 * with it down and its slats open. `light()` is how much of the daylight gets into
 * the room past it. Nothing is drawn here: `onChange` tells whoever draws it. It
 * makes no sound.
 */
var Blind = {
    /**
     * Whether it is down (or on its way down), and whether its slats are shut (or
     * being turned shut). Left somewhere in between by the hand, it is what it is
     * nearer to: that is what the next click undoes.
     */
    isDown: true,
    isShut: false,
    /** How much of its way down the cord has let it (0 = pulled all the way up, 1 = down), and of their way shut the wand has turned the slats (0 = open, 1 = shut). */
    down: 1,
    shut: 0,
    /** Where each of those is going by itself (where it is, if it is not going anywhere). */
    aim: { down: 1, shut: 0 },
    /** What of it is in the hand: "cord", "wand", or null. */
    held: null,
    /** How long the whole way down or up takes, and turning the slats (ms). */
    DRAW: 1800,
    TURN: 600,
    /** How much of the daylight gets through between its slats when they are open. */
    GAPS: 0.4,
    /** Called after anything of the above changed. */
    onChange: null,

    changed: function () {
        if (Blind.onChange) Blind.onChange();
    },

    /** A click on the cord: all the way up if it was down, down if it was up. Not while the cord is in the hand. */
    pull: function () {
        if (Blind.held === "cord") return;
        Blind.isDown = !Blind.isDown;
        Blind.aim.down = Blind.isDown ? 1 : 0;
        Blind.changed();
    },

    /** A click on the wand: the slats shut if they were open, open if they were shut. Not while the wand is in the hand. */
    turn: function () {
        if (Blind.held === "wand") return;
        Blind.isShut = !Blind.isShut;
        Blind.aim.shut = Blind.isShut ? 1 : 0;
        Blind.changed();
    },

    /** It is going up or down, or its slats are being turned, by itself. */
    moving: function () {
        return Blind.down !== Blind.aim.down || Blind.shut !== Blind.aim.shut;
    },

    /** The share of a way (0 to 1) at which something that sets off and arrives gently is so far along it: what lowered() and turned() undo. */
    ungentle: function (share) {
        return share <= 0 ? 0 : share >= 1 ? 1 : 0.5 - Math.sin(Math.asin(1 - 2 * share) / 3);
    },

    /** The cord ("cord") or the wand ("wand") is taken in the hand: what it works stops where it is. */
    take: function (what) {
        if (what !== "cord" && what !== "wand") return;
        Blind.held = what;
        if (what === "cord") Blind.aim.down = Blind.down;
        else Blind.aim.shut = Blind.shut;
        Blind.changed();
    },

    /**
     * The hand works what it holds: the cord puts the blind as far down as said
     * (0 = all the way up, 1 = down: what lowered() then is), the wand the slats
     * as far shut (0 = open, 1 = shut: turned()).
     */
    moveTo: function (share) {
        if (!Blind.held || isNaN(share)) return;
        var at = Blind.ungentle(Math.min(Math.max(share, 0), 1));
        if (Blind.held === "cord") Blind.down = Blind.aim.down = at;
        else Blind.shut = Blind.aim.shut = at;
        Blind.changed();
    },

    /** What was in the hand is let go: the blind stays as it is. */
    release: function () {
        if (!Blind.held) return;
        if (Blind.held === "cord") Blind.isDown = Blind.down > 0.5;
        else Blind.isShut = Blind.shut > 0.5;
        Blind.held = null;
        Blind.changed();
    },

    /** How far down it hangs (0 to 1), and how far shut its slats are (0 to 1): both set off and arrive gently. */
    lowered: function () {
        return Blind.down * Blind.down * (3 - 2 * Blind.down);
    },

    turned: function () {
        return Blind.shut * Blind.shut * (3 - 2 * Blind.shut);
    },

    /**
     * How much of the daylight gets into the room (0 to 1): all of it through the
     * part of the window the blind has left, and through the rest what gets between
     * the slats, which is nothing once they are shut.
     */
    light: function () {
        var covered = Blind.lowered();
        return 1 - covered + covered * Blind.GAPS * (1 - Blind.turned());
    },

    /** Time goes by (ms): the blind and its slats get on with what they were doing. */
    pass: function (ms) {
        if (!(ms > 0) || !Blind.moving()) return;
        var on = function (at, to, whole) {
            var step = ms / whole;
            return Math.abs(to - at) <= step ? to : at + (to > at ? step : -step);
        };
        Blind.down = on(Blind.down, Blind.aim.down, Blind.DRAW);
        Blind.shut = on(Blind.shut, Blind.aim.shut, Blind.TURN);
        Blind.changed();
    },

    /** Down, with its slats open, at once, in nobody's hand: as the page starts. */
    reset: function () {
        Blind.isDown = true;
        Blind.isShut = false;
        Blind.down = Blind.aim.down = 1;
        Blind.shut = Blind.aim.shut = 0;
        Blind.held = null;
        Blind.changed();
    }
};

/**
 * The lamp that hangs from the ceiling of the room of the 3D scene (see
 * monitor3d.js), and the switch for it on the wall by the door: `toggle` is a
 * press on the switch. The page starts with it on. With it off the room has the
 * daylight the blind lets in (see Blind), and without that only the small lamps
 * that are always on. Nothing is drawn here: `onChange` tells whoever draws it.
 * It makes no sound.
 */
var Lamp = {
    isOn: true,
    /** Called after it was switched. */
    onChange: null,

    changed: function () {
        if (Lamp.onChange) Lamp.onChange();
    },

    /** The switch: off if it was on, on if it was off. */
    toggle: function () {
        Lamp.isOn = !Lamp.isOn;
        Lamp.changed();
    },

    /** On: as the page starts. */
    reset: function () {
        Lamp.isOn = true;
        Lamp.changed();
    }
};

/**
 * The PC's keyboard (the 3D scene draws it on the desk, see monitor3d.js): a
 * 101-key layout and the state of every key. It works both ways:
 * - a key of the model pressed with the mouse (`press` / `release`) sends the
 *   keydown / keypress / keyup a real keyboard would, to the document, so whatever
 *   has the keyboard (terminal, snake) gets it without knowing the difference;
 * - a key typed on the real keyboard goes down on the model too (`mirror`).
 * Nothing is drawn here: `onChange` tells whoever draws it that `down` or the
 * locks changed.
 */
var Keyboard = {
    /** Size of a 1u key (px in the layout = units of the 3D model). */
    UNIT: 50,
    /** Size of the whole layout, in key widths. */
    COLS: 23,
    ROWS: 6.5,
    /** Held key: time until it starts repeating, then between repeats. */
    REPEAT_DELAY_MS: 450,
    REPEAT_MS: 60,
    /** Shift, Ctrl and Alt stay down after a click, until the next key (one pointer cannot hold two keys). */
    STICKY: /^(Shift|Control|Alt)/,
    LOCK_DEFAULTS: { CapsLock: false, NumLock: true, ScrollLock: false },

    /** Every key: { code, keyCode, legend, chars, nav, dark, x, y, w, h } (x, y, w, h in px). */
    keys: [],
    byCode: {},
    /** Codes of the keys that are down right now, whoever pressed them. */
    down: {},
    /** Sticky keys waiting for the next key. */
    latched: {},
    locks: { CapsLock: false, NumLock: true, ScrollLock: false },
    /** Called after `down` or a lock changed. */
    onChange: null,
    /** True while one of our own events is being dispatched (so `mirror` ignores it). */
    sending: false,
    repeatTimer: null,

    /**
     * The layout, row by row from the top: `y` in key widths, then the keys from
     * the left; a number is a gap, in key widths.
     */
    layout: function () {
        /** A key that types nothing by itself. */
        var k = function (code, keyCode, legend, w, h) {
            return { code: code, keyCode: keyCode, legend: legend, w: w || 1, h: h || 1, dark: true };
        };
        /** A key that types chars[0], or chars[1] with Shift. */
        var c = function (code, keyCode, chars, w) {
            return { code: code, keyCode: keyCode, chars: chars, w: w || 1, h: 1 };
        };
        /** Numeric pad: types `ch` with Num Lock on, otherwise acts as the key `nav` (null = nothing). */
        var pad = function (code, keyCode, ch, nav, w, h) {
            return { code: code, keyCode: keyCode, chars: ch + ch, nav: nav, w: w || 1, h: h || 1 };
        };
        var letters = function (row) {
            return row.split("").map(function (ch) {
                return c("Key" + ch, ch.charCodeAt(0), ch.toLowerCase() + ch);
            });
        };
        var digits = "1!2@3#4$5%6^7&8*9(0)".match(/../g).map(function (chars) {
            return c("Digit" + chars.charAt(0), chars.charCodeAt(0), chars);
        });
        var fkeys = function (from, to) {
            var out = [];
            for (var n = from; n <= to; n++) out.push(k("F" + n, 111 + n, "F" + n));
            return out;
        };
        return [
            { y: 0, keys: [k("Escape", 27, "Esc"), 1].concat(fkeys(1, 4), 0.5, fkeys(5, 8), 0.5, fkeys(9, 12), 0.5,
                k("PrintScreen", 44, "PrtSc"), k("ScrollLock", 145, "ScrLk"), k("Pause", 19, "Pause")) },
            { y: 1.5, keys: [c("Backquote", 192, "`~")].concat(digits, c("Minus", 189, "-_"), c("Equal", 187, "=+"),
                k("Backspace", 8, "Backspace", 2), 0.5,
                k("Insert", 45, "Ins"), k("Home", 36, "Home"), k("PageUp", 33, "PgUp"), 0.5,
                k("NumLock", 144, "Num"), pad("NumpadDivide", 111, "/"), pad("NumpadMultiply", 106, "*"), pad("NumpadSubtract", 109, "-")) },
            { y: 2.5, keys: [k("Tab", 9, "Tab", 1.5)].concat(letters("QWERTYUIOP"),
                c("BracketLeft", 219, "[{"), c("BracketRight", 221, "]}"), c("Backslash", 220, "\\|", 1.5), 0.5,
                k("Delete", 46, "Del"), k("End", 35, "End"), k("PageDown", 34, "PgDn"), 0.5,
                pad("Numpad7", 103, "7", "Home"), pad("Numpad8", 104, "8", "ArrowUp"), pad("Numpad9", 105, "9", "PageUp"),
                pad("NumpadAdd", 107, "+", undefined, 1, 2)) },
            { y: 3.5, keys: [k("CapsLock", 20, "Caps", 1.75)].concat(letters("ASDFGHJKL"),
                c("Semicolon", 186, ";:"), c("Quote", 222, "'\""), k("Enter", 13, "Enter", 2.25), 4,
                pad("Numpad4", 100, "4", "ArrowLeft"), pad("Numpad5", 101, "5", null), pad("Numpad6", 102, "6", "ArrowRight")) },
            { y: 4.5, keys: [k("ShiftLeft", 16, "Shift", 2.25)].concat(letters("ZXCVBNM"),
                c("Comma", 188, ",<"), c("Period", 190, ".>"), c("Slash", 191, "/?"), k("ShiftRight", 16, "Shift", 2.75), 1.5,
                k("ArrowUp", 38, "↑"), 1.5,
                pad("Numpad1", 97, "1", "End"), pad("Numpad2", 98, "2", "ArrowDown"), pad("Numpad3", 99, "3", "PageDown"),
                k("NumpadEnter", 13, "Enter", 1, 2)) },
            { y: 5.5, keys: [k("ControlLeft", 17, "Ctrl", 1.5), 1, k("AltLeft", 18, "Alt", 1.5), c("Space", 32, "  ", 7),
                k("AltRight", 18, "Alt", 1.5), 1, k("ControlRight", 17, "Ctrl", 1.5), 0.5,
                k("ArrowLeft", 37, "←"), k("ArrowDown", 40, "↓"), k("ArrowRight", 39, "→"), 0.5,
                pad("Numpad0", 96, "0", "Insert", 2), pad("NumpadDecimal", 110, ".", "Delete")] }
        ];
    },

    init: function () {
        var U = Keyboard.UNIT;
        Keyboard.layout().forEach(function (row) {
            var x = 0;
            row.keys.forEach(function (key) {
                if (typeof key === "number") {
                    x += key;
                    return;
                }
                key.x = x * U;
                key.y = row.y * U;
                key.w *= U;
                key.h *= U;
                x += key.w / U;
                Keyboard.keys.push(key);
                Keyboard.byCode[key.code] = key;
            });
        });
        // (on window: the terminal and the snake unbind every key handler of the document)
        $(window).bind("keydown.keyboard keyup.keyboard", Keyboard.mirror).bind("blur.keyboard", Keyboard.releaseAll);
    },

    changed: function () {
        if (Keyboard.onChange) Keyboard.onChange();
    },

    isDown: function (code) {
        return Keyboard.down[code] === true;
    },

    setDown: function (code, down) {
        if (Keyboard.isDown(code) === down) return;
        if (down) Keyboard.down[code] = true;
        else delete Keyboard.down[code];
        Keyboard.changed();
    },

    /** Whether a lock's LED is lit: the keyboard gets its power from the computer. */
    led: function (code) {
        return Computer.isOn && Keyboard.locks[code] === true;
    },

    /** Caps / Num / Scroll Lock key went down. */
    toggleLock: function (code, on) {
        if (!Computer.isOn || !Keyboard.locks.hasOwnProperty(code)) return;
        Keyboard.locks[code] = on === undefined ? !Keyboard.locks[code] : on;
        Keyboard.changed();
    },

    /** As the computer starts (or stops): locks back to their defaults, nothing held. */
    reset: function () {
        for (var code in Keyboard.LOCK_DEFAULTS) Keyboard.locks[code] = Keyboard.LOCK_DEFAULTS[code];
        Keyboard.releaseAll();
        Keyboard.changed();
    },

    /** Lifts every key (a key released while the window was not looking never tells). */
    releaseAll: function () {
        clearTimeout(Keyboard.repeatTimer);
        Keyboard.latched = {};
        Keyboard.down = {};
        Keyboard.changed();
    },

    modifiers: function () {
        var d = Keyboard.down;
        return {
            shift: !!(d.ShiftLeft || d.ShiftRight),
            ctrl: !!(d.ControlLeft || d.ControlRight),
            alt: !!(d.AltLeft || d.AltRight)
        };
    },

    /** What a key types ("" = nothing), given Shift and Caps Lock. */
    charOf: function (key, shift) {
        if (!key.chars) return "";
        var lower = key.chars.charAt(0), upper = key.chars.charAt(1);
        var isLetter = lower !== upper && lower.toUpperCase() === upper;
        if (isLetter && Keyboard.locks.CapsLock) shift = !shift;
        return shift ? upper : lower;
    },

    /** `key` of the events of a key that types nothing: "Shift", "Enter", "ArrowUp"... */
    nameOf: function (key) {
        var sided = Keyboard.STICKY.exec(key.code);
        if (sided) return sided[1];
        return key.code === "NumpadEnter" ? "Enter" : key.code;
    },

    /** Dispatches a keyboard event like the browser's own (keyCode / which included) and returns it. */
    send: function (type, key, ch) {
        var m = Keyboard.modifiers();
        var keyCode = type === "keypress" ? ch.charCodeAt(0) : key.keyCode;
        var e = new KeyboardEvent(type, {
            bubbles: true, cancelable: true, key: ch || Keyboard.nameOf(key), code: key.code,
            shiftKey: m.shift, ctrlKey: m.ctrl, altKey: m.alt
        });
        var fixed = { keyCode: keyCode, which: keyCode, charCode: type === "keypress" ? keyCode : 0 };
        for (var name in fixed) {
            Object.defineProperty(e, name, { value: fixed[name] });
        }
        Keyboard.sending = true;
        try {
            document.dispatchEvent(e);
        } finally {
            Keyboard.sending = false;
        }
        return e;
    },

    /** The key that answers for `key` right now: the numeric pad follows Num Lock (null = none). */
    acting: function (key) {
        if (key.nav === undefined || Keyboard.locks.NumLock) return key;
        return key.nav ? Keyboard.byCode[key.nav] : null;
    },

    /** One stroke of a key: keydown, then keypress if it types something and nobody cancelled it. */
    strike: function (key) {
        var act = Keyboard.acting(key);
        if (!act) return;
        var m = Keyboard.modifiers();
        var ch = m.ctrl || m.alt ? "" : Keyboard.charOf(act, m.shift);
        var e = Keyboard.send("keydown", act, ch);
        if (ch && !e.defaultPrevented) Keyboard.send("keypress", act, ch);
    },

    /**
     * A key of the model is pressed (mouse or touch). Returns false if it could not
     * be: no such key, or the real keyboard is holding it down already.
     */
    press: function (code) {
        var key = Keyboard.byCode[code];
        if (!key || (Keyboard.isDown(code) && !Keyboard.latched[code])) return false;
        if (Keyboard.STICKY.test(code)) {
            // a second click lets it go
            if (Keyboard.latched[code]) {
                Keyboard.unlatch(code);
            } else {
                Keyboard.latched[code] = true;
                Keyboard.setDown(code, true);
                Keyboard.send("keydown", key, "");
            }
            return true;
        }
        Keyboard.setDown(code, true);
        Keyboard.toggleLock(code);
        Keyboard.strike(key);
        clearTimeout(Keyboard.repeatTimer);
        if (Keyboard.locks.hasOwnProperty(code)) return true;
        var repeat = function () {
            Keyboard.strike(key);
            Keyboard.repeatTimer = setTimeout(repeat, Keyboard.REPEAT_MS);
        };
        Keyboard.repeatTimer = setTimeout(repeat, Keyboard.REPEAT_DELAY_MS);
        return true;
    },

    /** ...and let go. The sticky keys that were waiting for it go up with it. */
    release: function (code) {
        var key = Keyboard.byCode[code];
        if (!key || !Keyboard.isDown(code) || Keyboard.STICKY.test(code)) return;
        clearTimeout(Keyboard.repeatTimer);
        Keyboard.setDown(code, false);
        var act = Keyboard.acting(key);
        if (act) Keyboard.send("keyup", act, "");
        for (var held in Keyboard.latched) Keyboard.unlatch(held);
    },

    unlatch: function (code) {
        delete Keyboard.latched[code];
        Keyboard.setDown(code, false);
        Keyboard.send("keyup", Keyboard.byCode[code], "");
    },

    /**
     * Key of the layout for an event of the real keyboard. What a key types wins
     * over where it is (on another layout "/" may sit elsewhere, and it is the "/"
     * key that should move); keys that type nothing, and the numeric pad, go by position.
     */
    find: function (e) {
        var byPlace = Keyboard.byCode[e.code];
        if (byPlace && (!byPlace.chars || byPlace.nav !== undefined || byPlace.code === "Space")) return byPlace;
        if (e.key && e.key.length === 1) {
            var ch = e.key.toLowerCase();
            for (var i = 0; i < Keyboard.keys.length; i++) {
                var key = Keyboard.keys[i];
                if (key.chars && key.nav === undefined && key.chars.indexOf(ch) !== -1) return key;
            }
        }
        if (byPlace) return byPlace;
        for (var j = 0; j < Keyboard.keys.length; j++) {
            if (e.keyCode && Keyboard.keys[j].keyCode === e.keyCode) return Keyboard.keys[j];
        }
        return null;
    },

    /** Real keyboard: the same key of the model goes down and up with it. */
    mirror: function (e) {
        if (Keyboard.sending) return;
        var o = e.originalEvent || e;
        var key = Keyboard.find(o);
        if (!key) return;
        var isDown = e.type === "keydown";
        if (key.code === "CapsLock" && /Mac/.test(navigator.platform)) {
            // macOS: keydown only as it locks, keyup only as it unlocks
            Keyboard.toggleLock(key.code, isDown);
        } else if (isDown && !Keyboard.isDown(key.code)) {
            Keyboard.toggleLock(key.code);
        }
        if (!isDown) delete Keyboard.latched[key.code];
        Keyboard.setDown(key.code, isDown);
    }
};

Typer.speed = 3;
I18n.init();
CrtScroll.init();
Keyboard.init();
Typer.load();
Boot.start();

$("#power-btn").bind("click", function (e) {
    e.stopPropagation();
    this.blur(); // keeping focus would make Enter in the terminal re-trigger the button
    Power.toggle();
});

$("#lang-switch .lang-btn").bind("click", function (e) {
    e.stopPropagation();
    this.blur(); // same as the power button: keep Enter going to the terminal
    I18n.change($(this).attr("data-lang"));
});

$("#pc-power").bind("click", function (e) {
    e.stopPropagation();
    this.blur();
    Computer.toggle();
});

$("#pc-reset").bind("click", function (e) {
    e.stopPropagation();
    this.blur();
    Computer.reset();
});

$(window).bind("resize", function () {
    MobileTerm.syncBodyClass();
    if (Terminal.isActive && !Snake.isActive) {
        Terminal.attachEvents();
    }
});