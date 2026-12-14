/*
 * Tests for the site's terminal. Every new feature or bug fix gets tests here.
 * Helpers (test, eq, ok, contains, run, type, key, KEY, line, ...) live in harness.js.
 */
"use strict";

// ------------------------------------------------------------------- boot

test("boot types emerson.txt and ends at an interactive prompt", () => {
    const text = consoleLines().join("\n");
    contains(text, "I am Emerson Mendes");
    contains(consoleLines().slice(-1)[0], "root@emersonmendes:~$");
    ok(w.Terminal.isActive, "terminal should be active after boot");
}, { reset: false });

// --------------------------------------------------------------- commands

test("help lists every command (and only commands)", () => {
    const out = run("help").join("\n");
    for (const c of ["cd", "pwd", "ls", "cat", "rm", "snake", "clear", "help"]) contains(out, c + " - ");
    ok(!out.includes("Tab"), "keyboard shortcuts are not listed in help");
});

test("unknown command", () => {
    eq(run("foo bar"), ["Command not found: foo bar", "Type 'help' for available commands."]);
});

test("empty Enter just prints a new prompt", () => {
    eq(run(""), []);
    eq(w.Terminal.history, []);
});

test("pwd prints the current directory", () => {
    eq(run("pwd"), ["/home/emerson"]);
    run("cd ..");
    eq(run("pwd"), ["/home"]);
    run("cd ..");
    eq(run("pwd"), ["/"]);
});

test("cd supports absolute, relative, .., ~, no argument and trailing slash", () => {
    run("cd /");
    eq(run("pwd"), ["/"]);
    run("cd home/emerson/");
    eq(run("pwd"), ["/home/emerson"]);
    run("cd ../..");
    eq(run("pwd"), ["/"]);
    run("cd ~");
    eq(run("pwd"), ["/home/emerson"]);
    run("cd /home/");
    eq(run("pwd"), ["/home"]);
    run("cd");
    eq(run("pwd"), ["/home/emerson"]);
});

test("cd into a missing directory errors and keeps the cwd", () => {
    eq(run("cd nope"), ["cd: nope: No such file or directory"]);
    eq(run("cd /home/emerson/emerson.txt"), ["cd: /home/emerson/emerson.txt: No such file or directory"]);
    eq(run("pwd"), ["/home/emerson"]);
});

test("prompt shows the cwd (~ for /home/emerson)", () => {
    run("cd /");
    contains(consoleLines().slice(-1)[0], "root@emersonmendes:/$");
    run("cd /home");
    contains(consoleLines().slice(-1)[0], "root@emersonmendes:/home$");
    run("cd emerson");
    contains(consoleLines().slice(-1)[0], "root@emersonmendes:~$");
});

test("ls lists the current directory", () => {
    eq(run("ls"), ["emerson.txt"]);
    run("cd ..");
    eq(run("ls"), ["emerson"]);
    run("cd /");
    eq(run("ls"), ["home"]);
    eq(run("ls home"), ["ls: too many arguments"]);
});

test("cat prints emerson.txt by relative and absolute path", () => {
    contains(run("cat emerson.txt").join("\n"), "I am Emerson Mendes");
    contains(run("cat ./emerson.txt").join("\n"), "I am Emerson Mendes");
    run("cd /");
    contains(run("cat /home/emerson/emerson.txt").join("\n"), "I am Emerson Mendes");
    contains(run("cat home/emerson/emerson.txt").join("\n"), "I am Emerson Mendes");
});

test("cat errors", () => {
    eq(run("cat"), ["cat: missing file operand"]);
    eq(run("cat nope.txt"), ["cat: nope.txt: No such file or directory"]);
    eq(run("cat /home"), ["cat: /home: Is a directory"]);
    run("cd /");
    eq(run("cat emerson.txt"), ["cat: emerson.txt: No such file or directory"]);
});

test("rm refuses to delete emerson.txt by any path", () => {
    for (const p of ["emerson.txt", "./emerson.txt", "/home/emerson/emerson.txt", "../emerson/emerson.txt"]) {
        eq(run("rm " + p), ["Nice try, but this file is unremovable."], "rm " + p);
    }
    eq(run("ls"), ["emerson.txt"]);
});

test("rm errors", () => {
    eq(run("rm"), ["rm: missing operand"]);
    eq(run("rm nope"), ["rm: cannot remove 'nope': No such file or directory"]);
    eq(run("rm .."), ["rm: cannot remove '..': Is a directory"]);
});

test("clear leaves only the prompt", () => {
    run("ls");
    run("clear");
    const lines = consoleLines();
    eq(lines.length, 1);
    contains(lines[0], "root@emersonmendes:~$");
});

test("there is exactly one input line on screen", () => {
    run("ls");
    run("pwd");
    type("abc");
    eq(w.document.querySelectorAll("#cmd-input").length, 1);
    eq(w.document.querySelectorAll("#cursor").length, 1);
    eq(w.document.querySelectorAll("#cmd-after").length, 1);
});

// ---------------------------------------------------------- tab completion

function tab(text) {
    clearLine();
    type(text);
    key(KEY.TAB);
    return line();
}

test("Tab completes file names (adds a trailing space)", () => {
    eq(tab("cat em"), "cat emerson.txt |");
    eq(tab("cat "), "cat emerson.txt |");
    eq(tab("rm ./em"), "rm ./emerson.txt |");
});

test("Tab completes directories (adds a trailing slash), one level per press", () => {
    eq(tab("cd /h"), "cd /home/|");
    key(KEY.TAB);
    eq(line(), "cd /home/emerson/|");
    eq(tab("cd ../"), "cd ../emerson/|");
    clearLine();
    run("cd /");
    eq(tab("cd h"), "cd home/|");
    eq(tab("cat home/emerson/e"), "cat home/emerson/emerson.txt |");
});

test("Tab after cd only offers directories", () => {
    eq(tab("cd "), "cd |");
    eq(tab("cd em"), "cd em|");
});

test("Tab does nothing without a match or on the command name", () => {
    eq(tab("cat xyz"), "cat xyz|");
    eq(tab("ca"), "ca|");
    eq(tab("pwd "), "pwd |");
});

test("Tab is captured by the terminal (focus does not move)", () => {
    ok(key(KEY.TAB).defaultPrevented);
});

test("a Tab-completed path is accepted by the command", () => {
    tab("cd /h");
    key(KEY.TAB);
    key(KEY.ENTER);
    eq(run("pwd"), ["/home/emerson"]);
});

// ------------------------------------------------------------ history

test("ArrowUp with empty history does nothing", () => {
    key(KEY.UP);
    eq(line(), "|");
});

test("ArrowUp/ArrowDown browse history and restore the draft", () => {
    run("pwd");
    run("ls");
    run("ls"); // consecutive duplicate is stored once
    run("cd ..");
    run("   "); // blank lines are not stored
    type("ca"); // draft

    key(KEY.UP);
    eq(line(), "cd ..|");
    key(KEY.UP);
    eq(line(), "ls|");
    key(KEY.UP);
    eq(line(), "pwd|");
    key(KEY.UP);
    eq(line(), "pwd|", "stays at the oldest entry");

    key(KEY.DOWN);
    eq(line(), "ls|");
    key(KEY.DOWN);
    eq(line(), "cd ..|");
    key(KEY.DOWN);
    eq(line(), "ca|", "back to the draft");
    key(KEY.DOWN);
    eq(line(), "ca|");
});

test("a recalled command runs and goes back to the end of history", () => {
    run("pwd");
    run("cd ..");
    key(KEY.UP);
    key(KEY.UP);
    key(KEY.ENTER);
    contains(consoleLines().slice(-2)[0], "/home");
    key(KEY.UP);
    eq(line(), "pwd|");
});

test("arrow keys are captured by the terminal (no page scroll)", () => {
    ok(key(KEY.UP).defaultPrevented);
    ok(key(KEY.DOWN).defaultPrevented);
    ok(key(KEY.LEFT).defaultPrevented);
    ok(key(KEY.RIGHT).defaultPrevented);
});

// ----------------------------------------------------------- line editing

test("Left/Right move the cursor and typing inserts at it", () => {
    type("cat emersn.txt");
    for (let i = 0; i < 5; i++) key(KEY.LEFT);
    eq(line(), "cat emers|n.txt");
    type("o");
    eq(line(), "cat emerso|n.txt");
    key(KEY.RIGHT);
    eq(line(), "cat emerson|.txt");
});

test("an edited line runs the edited command", () => {
    type("cat emersn.txt");
    for (let i = 0; i < 5; i++) key(KEY.LEFT);
    type("o");
    key(KEY.ENTER);
    contains(consoleLines().join("\n"), "I am Emerson Mendes");
});

test("cursor stops at both ends of the line", () => {
    type("ab");
    key(KEY.RIGHT);
    eq(line(), "ab|");
    key(KEY.LEFT);
    key(KEY.LEFT);
    key(KEY.LEFT);
    eq(line(), "|ab");
});

test("Home/End and Ctrl+A/Ctrl+E jump to the start/end", () => {
    type("hello");
    key(KEY.HOME);
    eq(line(), "|hello");
    key(KEY.END);
    eq(line(), "hello|");
    key(KEY.A, { ctrl: true });
    eq(line(), "|hello");
    key(KEY.E, { ctrl: true });
    eq(line(), "hello|");
});

test("Backspace deletes before the cursor, Delete after it", () => {
    type("abcd");
    key(KEY.LEFT);
    key(KEY.LEFT);
    key(KEY.BACKSPACE);
    eq(line(), "a|cd");
    key(KEY.DELETE);
    eq(line(), "a|d");
    key(KEY.END);
    key(KEY.DELETE);
    eq(line(), "ad|", "Delete at the end is a no-op");
    key(KEY.HOME);
    key(KEY.BACKSPACE);
    eq(line(), "|ad", "Backspace at the start is a no-op");
});

test("a recalled command can be edited before running it", () => {
    run("cat emerson.txt");
    key(KEY.UP);
    key(KEY.HOME);
    key(KEY.DELETE);
    key(KEY.DELETE);
    key(KEY.DELETE);
    type("rm");
    eq(line(), "rm| emerson.txt");
    key(KEY.ENTER);
    contains(consoleLines().slice(-2)[0], "Nice try, but this file is unremovable.");
});

test("typed spaces are kept and the cursor does not push the text", () => {
    type("a  b");
    key(KEY.LEFT);
    eq(line(), "a  |b");
    const input = w.document.getElementById("cmd-input");
    eq(w.getComputedStyle(input).whiteSpace, "pre-wrap");
    // (layout width: on the 3D monitor the bounding rect is a projection, never exactly 0)
    eq(w.document.getElementById("cursor").offsetWidth, 0);
});

// ------------------------------------------------------------------ snake

test("snake: green body, yellow food, ESC returns to the terminal", () => {
    type("snake");
    key(KEY.ENTER);
    ok(w.Snake.isActive, "snake should be running");
    ok(!w.Terminal.isActive, "terminal input should be disabled");

    const game = w.document.getElementById("snake-game");
    eq(game.querySelectorAll(".snake-body").length, 3);
    eq(game.querySelectorAll(".snake-food").length, 1);
    eq(w.getComputedStyle(game.querySelector(".snake-body")).color, "rgb(0, 255, 0)");
    eq(w.getComputedStyle(game.querySelector(".snake-food")).color, "rgb(255, 255, 0)");

    key(KEY.ESC);
    ok(!w.Snake.isActive, "snake should stop");
    ok(w.Terminal.isActive, "terminal should be back");
    contains(consoleLines().join("\n"), "Game Over! Score: 0");
    eq(run("pwd"), ["/home/emerson"]);
});

// ------------------------------------------------------------------ power

test("power button turns the screen off and reboots into the terminal", async () => {
    const btn = w.document.getElementById("power-btn");
    const screen = w.document.querySelector(".crt-screen");
    btn.click();
    ok(!w.Terminal.isActive, "input disabled while off");
    await waitFor(() => screen.classList.contains("is-off"), 3000, "screen off");
    eq(consoleLines().join(""), "");

    btn.click();
    await waitFor(() => w.Terminal.isActive, 20000, "reboot");
    contains(consoleLines().join("\n"), "I am Emerson Mendes");
    eq(run("pwd"), ["/home/emerson"]);
});

test("power button shows ⏻, its LED is green when on and amber in standby, aria-pressed follows", async () => {
    const btn = w.document.getElementById("power-btn");
    const led = w.document.querySelector(".power-led");
    const ledColor = () => w.getComputedStyle(led).backgroundColor;
    ok(btn.querySelector("svg.power-icon"), "power icon");
    // the whole button is clickable, including the part below the case's edge
    const r = btn.getBoundingClientRect();
    for (const y of [r.top + 3, r.top + r.height / 2, r.bottom - 3]) {
        const hit = w.document.elementFromPoint(r.left + r.width / 2, y);
        ok(hit === btn, "hit-test at y=" + y.toFixed(1) + " got " + (hit && (hit.className || hit.tagName)));
    }
    eq(btn.getAttribute("aria-pressed"), "true");
    eq(ledColor(), "rgb(0, 255, 0)");

    btn.click();
    eq(btn.getAttribute("aria-pressed"), "false");
    eq(ledColor(), "rgb(255, 160, 0)");
    await waitFor(() => !w.Power.busy, 3000, "power off");

    btn.click();
    eq(btn.getAttribute("aria-pressed"), "true");
    eq(ledColor(), "rgb(0, 255, 0)");
    await waitFor(() => w.Terminal.isActive, 20000, "reboot");
});

// ----------------------------------------------------------------- mobile

test("mobile: the native input is mirrored into the terminal and runs commands", async () => {
    await setViewport(400);
    try {
        ok(w.MobileTerm.useMobileCapture(), "should be in mobile mode");
        const inp = w.document.getElementById("terminal-mobile-input");
        const fire = (type) => inp.dispatchEvent(new w.Event(type, { bubbles: true }));

        inp.value = "pw";
        inp.setSelectionRange(2, 2);
        fire("input");
        eq(line(), "pw|");

        inp.setSelectionRange(1, 1);
        fire("keyup");
        eq(line(), "p|w", "caret position is mirrored");

        inp.value = "pwd";
        inp.setSelectionRange(3, 3);
        fire("input");
        key(KEY.ENTER, { target: inp });
        contains(consoleLines().slice(-2)[0], "/home/emerson");
        eq(inp.value, "");

        key(KEY.UP, { target: inp });
        eq(inp.value, "pwd", "history fills the native input");
        eq(line(), "pwd|");
    } finally {
        await setViewport(1000);
    }
});

// --------------------------------------------------------------- language

test("language detection: pt, es and en from the browser, English otherwise", () => {
    const d = w.I18n.detect;
    eq(d(["pt-BR"]), "pt");
    eq(d(["pt-PT", "en"]), "pt");
    eq(d(["es-MX"]), "es");
    eq(d(["ES"]), "es");
    eq(d(["en-US"]), "en");
    eq(d(["fr-FR"]), "en");
    eq(d(["de", "es-AR", "pt"]), "es", "first supported language in the list wins");
    eq(d(["zh_CN"]), "en");
    eq(d([]), "en");
    eq(d([""]), "en");
    eq(d(undefined), "en");
});

test("language precedence: ?lang= beats the saved choice, which beats the browser", () => {
    const p = w.I18n.pick;
    eq(p("?lang=es", "pt", ["en-US"]), "es");
    eq(p("?x=1&lang=PT", null, ["en"]), "pt");
    eq(p("", "pt", ["es-ES"]), "pt");
    eq(p("?lang=fr", "es", ["pt-BR"]), "es", "unsupported ?lang= is ignored");
    eq(p("", "xx", ["pt-BR"]), "pt", "unsupported saved value is ignored");
    eq(p("", null, ["it-IT"]), "en");
});

test("language selector shows EN/PT/ES with the current one pressed", () => {
    const btns = [...w.document.querySelectorAll("#lang-switch .lang-btn")];
    eq(btns.map((b) => b.textContent), ["EN", "PT", "ES"]);
    eq(btns.map((b) => b.getAttribute("aria-pressed")), ["true", "false", "false"]);
    ok(btns[0].classList.contains("is-active"));
    eq(w.document.documentElement.lang, "en");
    eq(w.getComputedStyle(btns[0]).color, "rgb(0, 255, 0)", "active key is lit");
    // clickable even though .monitor-case has pointer-events: none
    const r = btns[1].getBoundingClientRect();
    ok(w.document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2) === btns[1], "PT key is hit-testable");
});

test("Portuguese: reboots translated; commands, paths and technical words stay", async () => {
    try {
        await switchLang("pt");
        const btn = w.document.querySelector("#lang-switch [data-lang='pt']");
        ok(w.document.activeElement !== btn, "button gives focus back (Enter goes to the terminal)");
        eq(btn.getAttribute("aria-pressed"), "true");
        eq(w.document.documentElement.lang, "pt-BR");
        eq(w.localStorage.getItem("lang"), "pt", "choice is saved");
        eq(w.document.getElementById("power-btn").getAttribute("aria-label"), "Ligar/desligar o monitor");

        const boot = consoleLines().join("\n");
        contains(boot, "Meu nome é Emerson Mendes");
        contains(boot, "Abraços!");
        contains(boot, "root@emersonmendes:~$ cat emerson.txt");
        ok(!boot.includes("I am Emerson Mendes"), "English text is gone");

        const help = run("help").join("\n");
        contains(help, "Comandos disponíveis:");
        for (const c of ["cd", "pwd", "ls", "cat", "rm", "snake", "clear", "help"]) contains(help, c + " - ");
        contains(help, "cd - Muda de diretório (tente cd ..)");
        contains(help, "snake - Inicia o clássico jogo snake");

        eq(run("ls"), ["emerson.txt"]);
        contains(run("cat emerson.txt").join("\n"), "Meu nome é Emerson Mendes");
        eq(run("cd nope"), ["cd: nope: Arquivo ou diretório inexistente"]);
        eq(run("cat /home"), ["cat: /home: É um diretório"]);
        eq(run("rm emerson.txt"), ["Boa tentativa, mas este arquivo não pode ser removido."]);
        eq(run("rm .."), ["rm: não foi possível remover '..': É um diretório"]);
        eq(run("foo"), ["Comando não encontrado: foo", "Digite 'help' para ver os comandos disponíveis."]);
        eq(run("pwd"), ["/home/emerson"]);
    } finally {
        await switchLang("en");
    }
    contains(consoleLines().join("\n"), "I am Emerson Mendes");
    eq(run("cd nope"), ["cd: nope: No such file or directory"]);
    eq(w.localStorage.getItem("lang"), "en");
});

test("Spanish: snake texts are translated", async () => {
    try {
        await switchLang("es");
        contains(consoleLines().join("\n"), "Soy Emerson Mendes");
        eq(run("cat"), ["cat: falta el nombre del archivo"]);
        type("snake");
        key(KEY.ENTER);
        eq(w.document.getElementById("snake-score").textContent, "Puntos: 0");
        eq(w.document.getElementById("snake-controls").textContent, "Controles: flechas | ESC para salir");
        key(KEY.ESC);
        contains(consoleLines().join("\n"), "¡Fin del juego! Puntos: 0");
    } finally {
        await switchLang("en");
    }
});

test("switching language during snake stops the game and reboots", async () => {
    type("snake");
    key(KEY.ENTER);
    ok(w.Snake.isActive);
    try {
        await switchLang("pt");
        ok(!w.Snake.isActive, "snake stopped");
        ok(!w.document.querySelector(".crt-inner").classList.contains("crt-snake-mode"));
        ok(!w.document.getElementById("snake-game"), "game board is gone");
        contains(consoleLines().join("\n"), "Meu nome é Emerson Mendes");
        eq(run("pwd"), ["/home/emerson"]);
    } finally {
        await switchLang("en");
    }
});

test("switching language while the monitor is off keeps it off; next boot uses it", async () => {
    const power = w.document.getElementById("power-btn");
    power.click();
    await waitFor(() => !w.Power.busy, 3000, "power off");
    try {
        w.document.querySelector("#lang-switch [data-lang='es']").click();
        eq(w.I18n.lang, "es");
        await sleep(200);
        ok(!w.Power.isOn && !w.Terminal.isActive, "still off");
        eq(consoleLines().join(""), "");

        power.click();
        await waitFor(() => w.Terminal.isActive, 20000, "reboot");
        contains(consoleLines().join("\n"), "Soy Emerson Mendes");
    } finally {
        await switchLang("en");
    }
});

// ------------------------------------------------------------- 3D monitor

const near = (a, b, tol, msg) => ok(Math.abs(a - b) <= tol, (msg || "value") + ": expected ~" + b + ", got " + a);
const pressed = () => [...w.document.querySelectorAll("#view-menu .view-btn")].map((b) => b.getAttribute("data-view") + "=" + b.getAttribute("aria-pressed"));
/** Element under the point where a part of the 3D model is drawn. */
const elementAt = (part) => {
    const p = w.Monitor3D.toScreen(part);
    return w.document.elementFromPoint(p.x, p.y);
};

test("3D monitor: on desktop the real terminal sits on the screen of a WebGL model", () => {
    const M = w.Monitor3D;
    const stage = w.document.getElementById("stage3d");
    ok(M.enabled, "3D mode on");
    ok(w.document.body.classList.contains("is-3d"));
    ok(stage.querySelector("canvas"), "WebGL canvas");
    eq(w.getComputedStyle(stage.querySelector("canvas")).pointerEvents, "none", "the canvas lets the mouse through");
    eq(w.getComputedStyle(w.document.querySelector(".scene")).display, "none", "CSS monitor hidden");

    const screen = w.document.querySelector(".crt-screen");
    ok(stage.contains(screen), "the screen element lives in the 3D stage");
    ok(stage.contains(w.document.getElementById("console")));
    eq([screen.offsetWidth, screen.offsetHeight], [800, 600], "screen size in model units");
    // drawn exactly where WebGL draws the model's screen (800×600 around the origin)
    const r = screen.getBoundingClientRect();
    const corners = [[-400, -300], [400, -300], [400, 300], [-400, 300]].map((c) => M.toScreen(new M.THREE.Vector3(c[0], c[1], 0)));
    const xs = corners.map((c) => c.x), ys = corners.map((c) => c.y);
    near(r.left, Math.min(...xs), 1, "left edge");
    near(r.right, Math.max(...xs), 1, "right edge");
    near(r.top, Math.min(...ys), 1, "top edge");
    near(r.bottom, Math.max(...ys), 1, "bottom edge");
    const origin = M.toScreen(new M.THREE.Vector3(0, 0, 0));
    ok(r.width > 250 && r.left > 0 && r.right < stage.clientWidth, "screen is visible inside the window");
    ok(w.document.elementFromPoint(origin.x, origin.y).closest(".crt-screen") === screen, "the terminal gets the mouse");

    // the same terminal as ever
    eq(run("pwd"), ["/home/emerson"]);
    eq(M.view, "free", "starts in the three-quarter view");
    ok(pose().theta < -0.2, "seen from the side");
});

test("3D monitor: one PC tower stands beside the monitor, both on an office desk", () => {
    const M = w.Monitor3D;
    const box = (part) => new M.THREE.Box3().setFromObject(part);
    const monitor = box(M.parts.monitor), tower = box(M.parts.tower), desk = box(M.parts.desk);

    let towers = 0;
    M.scene.traverse((o) => { if (o.name === "tower") towers++; });
    eq(towers, 1, "a single tower");

    // side by side: a small gap, no overlap, fronts roughly level
    const gap = tower.min.x - monitor.max.x;
    ok(gap > 0 && gap < 300, "tower right next to the monitor, gap " + gap);
    near(tower.max.z, monitor.max.z, 60, "tower front level with the monitor's");
    ok(tower.max.y > monitor.max.y, "tower is taller than the monitor");

    // both stand on the desk top, which reaches past them on every side
    near(monitor.min.y, desk.max.y, 2, "monitor on the desk top");
    near(tower.min.y, desk.max.y, 2, "tower on the desk top");
    ok(desk.min.x < monitor.min.x && desk.max.x > tower.max.x, "desk is wider than both");
    ok(desk.min.z < Math.min(monitor.min.z, tower.min.z) && desk.max.z > Math.max(monitor.max.z, tower.max.z), "desk is deeper than both");
    ok(desk.max.y - desk.min.y > 1500, "the desk stands on legs");

    // the tower never covers the terminal in the two named views: the near edge of
    // its front is drawn to the right of the screen (the rest of it is further back)
    const edge = [tower.min.y, tower.max.y].map((y) => new M.THREE.Vector3(tower.min.x, y, tower.max.z));
    for (const view of ["free", "front"]) {
        M.setView(view);
        const left = Math.min(...edge.map((c) => M.toScreen(c).x));
        const screen = w.document.querySelector(".crt-screen").getBoundingClientRect();
        ok(left > screen.right, view + ": tower (from x=" + left.toFixed(0) + ") is to the right of the screen (" + screen.right.toFixed(0) + ")");
    }
    M.setView("free");
    const towerAt = M.toScreen(new M.THREE.Vector3((tower.min.x + tower.max.x) / 2, (tower.min.y + tower.max.y) / 2, tower.max.z));
    const stage = w.document.getElementById("stage3d");
    ok(towerAt.x > 0 && towerAt.x < stage.clientWidth && towerAt.y > 0 && towerAt.y < stage.clientHeight, "the starting view shows the tower too");
});

test("3D monitor: a picture frame with the photo stands on the desk, right of the tower", async () => {
    const M = w.Monitor3D;
    const V = M.THREE.Vector3;
    const box = (part) => new M.THREE.Box3().setFromObject(part);
    const frame = M.parts.frame;
    let frames = 0;
    M.scene.traverse((o) => { if (o.name === "frame") frames++; });
    eq(frames, 1, "a single frame");

    // the photo is the site's own picture, in the picture's proportions
    await waitFor(() => frame.userData.loaded, 5000, "the photo to load");
    const photo = frame.userData.photo;
    const img = photo.material.map.image;
    contains(img.src, "/portrait.jpg");
    ok(img.naturalWidth > 0 && img.naturalHeight > 0, "picture loaded");
    const size = photo.geometry.parameters;
    near(size.width / size.height, img.naturalWidth / img.naturalHeight, 0.01, "photo keeps its proportions");
    ok(frame.userData.size.w > size.width + 100 && frame.userData.size.h > size.height + 100, "mat and moulding around the photo");

    // on the desk top beside the tower, smaller than it, without touching it
    const f = box(frame), tower = box(M.parts.tower), desk = box(M.parts.desk);
    near(f.min.y, desk.max.y, 2, "frame on the desk top");
    ok(f.min.x > tower.max.x, "right of the tower: " + f.min.x + " vs " + tower.max.x);
    ok(f.max.x < desk.max.x && f.min.z > desk.min.z && f.max.z < desk.max.z, "within the desk top");
    ok(f.max.y < tower.max.y, "lower than the tower");
    // leaning back on its easel and turned towards the middle of the desk
    const facing = photo.getWorldDirection(new V());
    ok(facing.z > 0.5 && facing.x < -0.2 && facing.y > 0.05, "faces the front, the monitor's side and a little up: " + JSON.stringify(facing));

    const stage = w.document.getElementById("stage3d");
    const corners = [[-1, -1], [1, -1], [1, 1], [-1, 1], [0, 0]].map((c) =>
        photo.localToWorld(new V(c[0] * size.width * 0.46, c[1] * size.height * 0.46, 0)));
    const solids = [M.parts.monitor, M.parts.tower, M.parts.desk, frame];
    const ray = new M.THREE.Raycaster();
    for (const view of ["free", "front"]) {
        M.setView(view);
        // never over the terminal
        const left = Math.min(...[f.min.x, f.max.x].flatMap((x) => [f.min.y, f.max.y].flatMap((y) => [f.min.z, f.max.z].map((z) => M.toScreen(new V(x, y, z)).x))));
        const screen = w.document.querySelector(".crt-screen").getBoundingClientRect();
        ok(left > screen.right, view + ": frame (from x=" + left.toFixed(0) + ") is to the right of the screen (" + screen.right.toFixed(0) + ")");
    }
    // the starting view shows the whole photo: inside the window, with nothing but the frame's own glass in front
    M.setView("free");
    for (const corner of corners) {
        const pt = M.toScreen(corner);
        ok(pt.x > 0 && pt.x < stage.clientWidth && pt.y > 0 && pt.y < stage.clientHeight, "photo inside the window: " + JSON.stringify(pt));
        ray.set(M.camera.position, corner.clone().sub(M.camera.position).normalize());
        let first = ray.intersectObjects(solids, true)[0].object;
        while (first.parent && first !== frame) first = first.parent;
        ok(first === frame, "nothing stands between the camera and the photo");
    }
});

test("3D monitor: the floating menu's front view centres the monitor and shows it straight", () => {
    const M = w.Monitor3D;
    const stage = w.document.getElementById("stage3d");
    const screen = w.document.querySelector(".crt-screen");
    const tilted = screen.getBoundingClientRect();
    eq(pressed(), ["front=false", "free=true"]);
    ok(!stage.contains(w.document.getElementById("view-menu")), "menu is outside the monitor");

    w.document.getElementById("view-front").click();
    eq(M.view, "front");
    eq(pressed(), ["front=true", "free=false"]);
    const p = pose();
    near(p.theta, 0, 1e-6, "no rotation");
    near(p.phi, Math.PI / 2, 1e-6, "eye level");

    const r = screen.getBoundingClientRect();
    near(r.width / r.height, 800 / 600, 0.005, "screen is an undistorted 4:3 rectangle");
    near(r.left + r.width / 2, stage.clientWidth / 2, 1, "horizontally centred");
    ok(r.width > tilted.width * 1.1, "zoomed in: " + r.width + " vs " + tilted.width);
    // the whole front of the monitor (bezel and buttons) still fits in the window
    for (const part of [M.buttons.power, M.buttons.en]) {
        const pt = M.toScreen(part);
        ok(pt.x > 0 && pt.x < stage.clientWidth && pt.y > 0 && pt.y < stage.clientHeight, "button on screen");
    }
    ok(w.document.activeElement !== w.document.getElementById("view-front"), "button does not keep focus");
    eq(run("pwd"), ["/home/emerson"], "typing still goes to the terminal");

    w.document.getElementById("view-free").click();
    eq(M.view, "free");
    eq(pressed(), ["front=false", "free=true"]);
    const free = M.poseOf("free");
    near(pose().theta, free.theta, 1e-6, "back to the starting angle");
    near(pose().radius, free.radius, 1e-3, "back to the starting distance");
});

test("3D monitor: view changes ease the camera to the target", () => {
    const M = w.Monitor3D;
    const from = pose();
    M.animate = true;
    try {
        w.document.getElementById("view-front").click();
        ok(M.tween, "a camera move is in progress");
        near(pose().theta, from.theta, 1e-6, "nothing moved yet");
        M.stepTween(M.tween.start + M.MOVE_MS / 2);
        ok(pose().theta > from.theta && pose().theta < 0, "half way: " + pose().theta);
        M.stepTween(M.tween.start + M.MOVE_MS + 1);
        ok(!M.tween, "move finished");
        near(pose().theta, 0, 1e-6, "arrived");
        near(pose().radius, M.poseOf("front").radius, 1e-3, "at the front-view distance");
    } finally {
        M.animate = false;
    }
});

test("3D monitor: the mouse wheel zooms, within limits", () => {
    const M = w.Monitor3D;
    const stage = w.document.getElementById("stage3d");
    const start = pose().radius;

    const e = wheel(stage, -100);
    ok(e.defaultPrevented, "the page itself does not scroll");
    const closer = pose().radius;
    ok(closer < start, "wheel up zooms in: " + closer + " < " + start);
    eq(M.view, "custom");
    eq(pressed(), ["front=false", "free=false"], "no named view once the camera was moved");
    ok(w.document.getElementById("view-hint").classList.contains("is-hidden"), "hint goes away after the first move");

    wheel(stage, 100);
    ok(pose().radius > closer, "wheel down zooms out");

    for (let i = 0; i < 80; i++) wheel(stage, -100);
    near(pose().radius, M.controls.minDistance, 1e-3, "stops at the closest distance");
    for (let i = 0; i < 80; i++) wheel(stage, 100);
    near(pose().radius, M.controls.maxDistance, 1e-3, "stops at the farthest distance");
    near(pose().theta, M.poseOf("free").theta, 1e-6, "zooming does not rotate");
});

test("3D monitor: over the terminal the wheel zooms too, unless there is text to scroll", () => {
    const content = w.document.getElementById("crt-content");
    ok(content.scrollHeight <= content.clientHeight, "nothing to scroll yet");
    let before = pose().radius;
    wheel(content, -100);
    ok(pose().radius < before, "zooms");

    for (let i = 0; i < 4; i++) run("help");
    ok(content.scrollHeight > content.clientHeight, "terminal overflows");
    before = pose().radius;
    const e = wheel(content, -100);
    eq(pose().radius, before, "the wheel is left to the terminal's own scrolling");
    ok(!e.defaultPrevented, "native scroll not cancelled");
});

test("3D monitor: dragging around the screen rotates it; dragging on the screen does not", () => {
    const M = w.Monitor3D;
    const stage = w.document.getElementById("stage3d");
    const start = pose();

    drag(stage, 150, 0);
    ok(pose().theta < start.theta, "dragging right turns the monitor: " + pose().theta);
    near(pose().radius, start.radius, 1e-3, "same distance");
    eq(M.view, "custom");

    drag(stage, 0, 120);
    ok(pose().phi < start.phi, "dragging down looks from above: " + pose().phi);

    // the screen keeps the mouse for selecting text, the scrollbar and links
    M.setView("free");
    drag(w.document.getElementById("crt-content"), 150, 60);
    near(pose().theta, start.theta, 1e-9, "no rotation from a drag on the terminal");
    eq(M.view, "free");
    drag(w.document.getElementById("power-btn"), 150, 60);
    near(pose().theta, start.theta, 1e-9, "no rotation from a drag on a button");
});

test("3D monitor: the model's power button and language keys are the real buttons", async () => {
    const M = w.Monitor3D;
    const power = w.document.getElementById("power-btn");
    const lang = (code) => w.document.querySelector("#lang-switch [data-lang='" + code + "']");
    const ledColor = (name) => M.leds[name].material.color.getHex();
    const GREEN = 0x1cff3e, AMBER = 0xffa000;

    for (const view of ["free", "front"]) {
        M.setView(view);
        ok(elementAt(M.buttons.power) === power, view + ": power button under its 3D button");
        for (const code of ["en", "pt", "es"]) {
            ok(elementAt(M.buttons[code]) === lang(code), view + ": " + code + " key under its 3D key");
        }
    }

    // LEDs follow the buttons' state
    eq(ledColor("power"), GREEN);
    eq(["en", "pt", "es"].map((c) => M.leds[c].userData.halo.visible), [true, false, false], "EN key lit");
    power.click();
    await sleep(0);
    eq(ledColor("power"), AMBER, "standby");
    await waitFor(() => !w.Power.busy, 3000, "power off");
    power.click();
    await waitFor(() => w.Terminal.isActive, 20000, "reboot");
    eq(ledColor("power"), GREEN);

    // from behind there is nothing to click: the buttons face away
    const back = M.poseOf("free");
    back.theta = Math.PI;
    M.applyPose(back);
    M.render();
    ok(elementAt(M.buttons.power) !== power, "power button is not clickable through the back");
    ok(!elementAt(new M.THREE.Vector3(0, 0, 0)).closest(".crt-screen"), "nor is the screen");
});

test("3D monitor: view menu and hint are translated", async () => {
    const front = w.document.getElementById("view-front");
    eq(front.title, "Front view (centered)");
    try {
        await switchLang("pt");
        eq(front.title, "Vista frontal (centralizar)");
        eq(front.getAttribute("aria-label"), "Vista frontal (centralizar)");
        eq(w.document.getElementById("view-free").title, "Vista 3D");
        eq(w.document.getElementById("view-menu").getAttribute("aria-label"), "Vista do monitor");
        eq(w.document.getElementById("view-hint").textContent, "Arraste para girar · Role para dar zoom");
        await switchLang("es");
        eq(front.title, "Vista frontal (centrar)");
        eq(w.document.getElementById("view-hint").textContent, "Arrastra para girar · Desplaza para hacer zoom");
    } finally {
        await switchLang("en");
    }
});

test("3D monitor: narrow (mobile) windows get the CSS monitor back, wide ones the 3D again", async () => {
    const M = w.Monitor3D;
    const screen = w.document.querySelector(".crt-screen");
    const power = w.document.getElementById("power-btn");
    run("pwd");
    await setViewport(400);
    try {
        ok(!M.enabled, "3D off");
        ok(!w.document.body.classList.contains("is-3d"));
        // everything is back where the CSS monitor expects it
        ok(screen.parentNode === w.document.querySelector(".monitor-bezel"), "screen back in the bezel");
        ok(power.parentNode === w.document.querySelector(".monitor-case"), "power button back on the case");
        ok(power.nextElementSibling === w.document.querySelector(".power-led"), "LED right after the button");
        ok(w.document.getElementById("lang-switch").parentNode === w.document.querySelector(".monitor-case"));
        eq(screen.getAttribute("style") || "", "", "no 3D transform left behind");
        eq(w.getComputedStyle(w.document.getElementById("view-menu")).display, "none", "no view menu");
        contains(consoleLines().join("\n"), "/home/emerson", "screen contents kept");
        const r = screen.getBoundingClientRect();
        ok(r.width > 300 && r.width <= 400, "screen fills the phone: " + r.width);
    } finally {
        await setViewport(1000);
    }
    ok(M.enabled, "3D on again");
    ok(w.document.getElementById("stage3d").contains(screen));
    eq(M.view, "free");
    eq(run("pwd"), ["/home/emerson"]);
});

test("3D monitor: on GPUs that draw 3D HTML wrong, the screen shows a picture of the terminal instead", async () => {
    const M = w.Monitor3D;
    const stage = w.document.getElementById("stage3d");
    const screen = w.document.querySelector(".crt-screen");
    const uniforms = M.screenMesh.material.uniforms;
    const tex = M.screenTexture;
    /** Share of the picture's pixels that are lit (text), in a band of it. */
    const lit = (y0, y1) => {
        const c = tex.canvas, h = Math.round((y1 - y0) * c.height);
        const d = c.getContext("2d").getImageData(0, Math.round(y0 * c.height), c.width, h).data;
        let n = 0;
        for (let i = 0; i < d.length; i += 4) if (d[i] + d[i + 1] + d[i + 2] > 300) n++;
        return n / (c.width * h);
    };

    // which GPUs: the nouveau driver, by the name WebGL reports
    ok(M.hasBrokenPerspective("Google Inc. (Mesa) ANGLE (Mesa, NV174, OpenGL 4.3)"), "nouveau through ANGLE");
    ok(M.hasBrokenPerspective("nouveau NVE4"), "nouveau by name");
    ok(!M.hasBrokenPerspective("Google Inc. (NVIDIA Corporation) ANGLE (NVIDIA Corporation, NVIDIA GeForce RTX 3060/PCIe/SSE2, OpenGL 4.5.0)"), "NVIDIA's own driver");
    ok(!M.hasBrokenPerspective("Google Inc. (Mesa) ANGLE (Mesa, llvmpipe (LLVM 19.1.7 256 bits), OpenGL ES 3.2)"), "Mesa software");
    ok(!M.hasBrokenPerspective("Google Inc. (Intel) ANGLE (Intel, Mesa Intel(R) UHD Graphics 620 (KBL GT2), OpenGL 4.6)"), "Mesa Intel");
    ok(!M.hasBrokenPerspective(""), "unknown GPU");

    // a healthy GPU: the real element shows through the glass at any angle
    ok(!M.brokenPerspective, "the test browser's GPU is fine");
    eq(uniforms.uUseMap.value, 0);
    eq(w.getComputedStyle(screen).opacity, "1");

    M.brokenPerspective = true;
    try {
        run("pwd");
        M.render();
        eq(uniforms.uUseMap.value, 1, "WebGL draws the picture");
        ok(stage.classList.contains("is-picture"));
        eq(w.getComputedStyle(screen).opacity, "0", "the real screen is hidden…");
        const origin = M.toScreen(new M.THREE.Vector3(0, 0, 0));
        ok(w.document.elementFromPoint(origin.x, origin.y).closest(".crt-screen") === screen, "…but still takes the mouse");

        await waitFor(() => tex.version > 0, 5000, "first picture");
        ok(uniforms.uMap.value === tex.texture, "the screen mesh uses it");
        ok(lit(0, 0.2) > 0.002, "the picture has the terminal's text: " + lit(0, 0.2));
        ok(lit(0.6, 1) < 0.0005, "and nothing below it yet: " + lit(0.6, 1));

        // it follows the terminal
        const before = tex.version;
        for (let i = 0; i < 3; i++) run("help");
        await waitFor(() => tex.version > before && lit(0.6, 1) > 0.002, 5000, "picture of the new output");

        // the picture is used from every angle, the front view included
        M.setView("front");
        eq(uniforms.uUseMap.value, 1);
        eq(w.getComputedStyle(screen).opacity, "0");
        eq(run("pwd"), ["/home/emerson"], "the terminal underneath keeps working");
    } finally {
        M.brokenPerspective = false;
        M.render();
    }
    eq(uniforms.uUseMap.value, 0);
    eq(w.getComputedStyle(screen).opacity, "1");
});

// --------------------------------------------------------------- computer

const pcPower = () => w.document.getElementById("pc-power");
const pcReset = () => w.document.getElementById("pc-reset");
const screenText = () => w.document.getElementById("console").textContent;
/** Leaves the computer (and the monitor) on with the terminal booted, whatever a test did. */
async function computerBackOn() {
    await waitFor(() => !w.Power.busy, 3000, "monitor animation");
    if (!w.Power.isOn) w.document.getElementById("power-btn").click();
    if (!w.Computer.isOn) pcPower().click();
    await waitFor(() => w.Terminal.isActive, 20000, "boot");
}

test("computer: the tower's power button switches it off (no signal) and on again (boots)", async () => {
    const M = w.Monitor3D;
    const ledLit = () => M.leds.pc.userData.halo.visible;
    ok(elementAt(M.buttons.pcPower) === pcPower(), "power button under the tower's round button");
    ok(elementAt(M.buttons.pcReset) === pcReset(), "reset button under the tower's small button");
    ok(w.Computer.isOn);
    eq(pcPower().getAttribute("aria-pressed"), "true");
    ok(ledLit(), "LED on");
    eq(M.leds.pc.material.color.getHex(), 0x1cff3e, "LED is green");
    run("cd /");
    try {
        pcPower().click();
        ok(!w.Computer.isOn, "computer off");
        ok(!w.Terminal.isActive, "terminal stopped");
        eq(pcPower().getAttribute("aria-pressed"), "false");
        eq(screenText(), "NO SIGNAL", "the monitor stays on, with nothing to show");
        ok(w.Power.isOn, "monitor still on");
        ok(w.document.activeElement !== pcPower(), "button does not keep focus");
        await sleep(0);
        ok(!ledLit(), "LED off");
        type("pwd");
        key(KEY.ENTER);
        eq(screenText(), "NO SIGNAL", "keyboard does nothing");
        await sleep(600);
        eq(screenText(), "NO SIGNAL", "nothing left running (no cursor blinking in)");

        pcPower().click();
        ok(w.Computer.isOn);
        eq(pcPower().getAttribute("aria-pressed"), "true");
        await waitFor(() => w.Terminal.isActive, 20000, "boot");
        contains(screenText(), "I am Emerson Mendes");
        contains(consoleLines().slice(-1)[0], "root@emersonmendes:~$", "boots into the home directory");
        await sleep(0);
        ok(ledLit(), "LED on again");
        eq(run("pwd"), ["/home/emerson"]);
    } finally {
        await computerBackOn();
    }
});

test("computer: reset restarts it from the boot sequence", async () => {
    run("cd /");
    run("help");
    pcReset().click();
    ok(!w.Terminal.isActive, "rebooting");
    ok(w.Computer.isOn, "still on");
    await waitFor(() => w.Terminal.isActive, 20000, "boot");
    const text = consoleLines().join("\n");
    contains(text, "I am Emerson Mendes");
    ok(!text.includes("Available commands"), "old screen contents are gone");
    contains(consoleLines().slice(-1)[0], "root@emersonmendes:~$");
    eq(w.document.querySelectorAll("#cursor").length, 1, "one input line");
    eq(run("pwd"), ["/home/emerson"]);

    // also out of the snake game
    type("snake");
    key(KEY.ENTER);
    ok(w.Snake.isActive);
    pcReset().click();
    ok(!w.Snake.isActive, "snake stopped");
    await waitFor(() => w.Terminal.isActive, 20000, "boot");
    eq(run("pwd"), ["/home/emerson"]);
});

test("computer off: reset, the monitor's power button and the language keys leave it at no signal", async () => {
    const monitorBtn = w.document.getElementById("power-btn");
    try {
        pcPower().click();
        pcReset().click();
        ok(!w.Computer.isOn && !w.Terminal.isActive, "reset does nothing while off");
        eq(screenText(), "NO SIGNAL");

        // monitor off and on again: still nothing to show
        monitorBtn.click();
        await waitFor(() => !w.Power.busy, 3000, "monitor off");
        eq(screenText(), "");
        monitorBtn.click();
        await waitFor(() => !w.Power.busy, 3000, "monitor on");
        eq(screenText(), "NO SIGNAL");
        ok(!w.Terminal.isActive, "no boot without the computer");

        // the message is the monitor's, so it follows the language
        w.document.querySelector("#lang-switch [data-lang='pt']").click();
        eq(screenText(), "SEM SINAL");
        eq(pcPower().title, "Ligar/desligar o computador");
        eq(pcReset().getAttribute("aria-label"), "Reiniciar o computador");
        w.document.querySelector("#lang-switch [data-lang='es']").click();
        eq(screenText(), "SIN SEÑAL");
        ok(!w.Terminal.isActive);

        // computer switched on while the monitor is off: it boots when the monitor comes back
        monitorBtn.click();
        await waitFor(() => !w.Power.busy, 3000, "monitor off");
        pcPower().click();
        ok(w.Computer.isOn && !w.Terminal.isActive);
        eq(screenText(), "", "monitor is off");
        monitorBtn.click();
        await waitFor(() => w.Terminal.isActive, 20000, "boot");
        contains(screenText(), "Soy Emerson Mendes");
    } finally {
        await computerBackOn();
        await switchLang("en");
    }
});

test("computer: without the tower (CSS monitor) it is switched back on", async () => {
    try {
        pcPower().click();
        eq(screenText(), "NO SIGNAL");
        await setViewport(400);
        ok(w.Computer.isOn, "on again: the mobile layout has no tower buttons");
        eq(w.getComputedStyle(pcPower()).display, "none");
        await waitFor(() => w.Terminal.isActive, 20000, "boot");
        contains(screenText(), "I am Emerson Mendes");
    } finally {
        await setViewport(1000);
        await computerBackOn();
    }
    ok(w.Monitor3D.enabled);
    ok(elementAt(w.Monitor3D.buttons.pcPower) === pcPower(), "tower buttons are back with the 3D monitor");
});
