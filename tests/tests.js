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
/** Views of the floating menu, in its order, and the ones whose button is pressed. */
const menuViews = () => [...w.document.querySelectorAll("#view-menu .view-btn")].map((b) => b.getAttribute("data-view"));
const pressed = () => [...w.document.querySelectorAll("#view-menu .view-btn")].filter((b) => {
    eq(b.classList.contains("is-active"), b.getAttribute("aria-pressed") === "true", "looks pressed when it is");
    return b.getAttribute("aria-pressed") === "true";
}).map((b) => b.getAttribute("data-view"));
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
    eq(M.view, "free", "the tests run in the three-quarter view");
    ok(pose().theta < -0.2, "seen from the side");
});

test("3D monitor: the page starts in the front view, with the monitor centred and straight", () => {
    const M = w.Monitor3D;
    const stage = w.document.getElementById("stage3d");
    const screen = w.document.querySelector(".crt-screen");
    // (the harness moves the camera before each test: `start` is how the page loaded)
    eq(start.view, "front");
    eq(start.pressed, ["front"], "its button of the menu is the one down");
    const front = M.poseOf("front");
    near(start.pose.theta, 0, 1e-6, "no rotation");
    near(start.pose.phi, Math.PI / 2, 1e-6, "eye level");
    near(start.pose.radius, front.radius, 1e-3, "fitted to the window");
    near(start.pose.target.distanceTo(front.target), 0, 1e-6, "looking at the monitor");

    // and that is the monitor in the middle of the window, undistorted
    M.setView(start.view);
    const r = screen.getBoundingClientRect();
    near(r.left + r.width / 2, stage.clientWidth / 2, 1, "horizontally centred");
    near(r.width / r.height, 800 / 600, 0.005, "screen is an undistorted 4:3 rectangle");
    ok(r.top > 0 && r.bottom < stage.clientHeight, "the whole screen is inside the window");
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
    ok(towerAt.x > 0 && towerAt.x < stage.clientWidth && towerAt.y > 0 && towerAt.y < stage.clientHeight, "the three-quarter view shows the tower too");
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
    // the three-quarter view shows the whole photo: inside the window, with nothing but the frame's own glass in front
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
    eq(menuViews(), ["front", "free", "room"]);
    eq(pressed(), ["free"]);
    ok(!stage.contains(w.document.getElementById("view-menu")), "menu is outside the monitor");

    w.document.getElementById("view-front").click();
    eq(M.view, "front");
    eq(pressed(), ["front"]);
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
    eq(pressed(), ["free"]);
    const free = M.poseOf("free");
    near(pose().theta, free.theta, 1e-6, "back to the three-quarter angle");
    near(pose().radius, free.radius, 1e-3, "back to the three-quarter distance");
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

/** The eight corners of a box, given two opposite ones. */
const boxCorners = (min, max) => [min.x, max.x].flatMap((x) => [min.y, max.y].flatMap((y) => [min.z, max.z].map((z) => new w.Monitor3D.THREE.Vector3(x, y, z))));
/**
 * The models that have a view of their own: `shown` is what the view is about, and
 * `corners()` the points of the scene that have to fit in the window in it.
 */
const zoomItems = () => {
    const M = w.Monitor3D;
    M.scene.updateMatrixWorld();
    const around = (object) => () => {
        const b = new M.THREE.Box3().setFromObject(object);
        return boxCorners(b.min, b.max);
    };
    const deck = M.parts.keyboard.userData.deck; // (the keyboard's cable goes on to the tower)
    const frame = M.parts.frame;
    return [
        { view: "keyboard", part: M.parts.keyboard, shown: deck, corners: around(deck) },
        { view: "tower", part: M.parts.tower, shown: M.parts.tower, corners: around(M.parts.tower) },
        // the frame is turned and leans: its own corners, not those of a box around it (and not the easel behind)
        { view: "frame", part: frame, shown: frame, corners: () => {
            const body = frame.userData.photo.parent, size = frame.userData.size;
            return boxCorners({ x: -size.w / 2, y: 0, z: 0 }, { x: size.w / 2, y: size.h, z: 30 }).map((c) => body.localToWorld(c));
        } },
    ];
};
/** Where points of the scene are drawn, as the rectangle of the page around them. */
const drawnBox = (points) => {
    const pts = points.map((pt) => w.Monitor3D.toScreen(pt));
    const xs = pts.map((pt) => pt.x), ys = pts.map((pt) => pt.y);
    return { left: Math.min(...xs), right: Math.max(...xs), top: Math.min(...ys), bottom: Math.max(...ys) };
};
/** Name of the model the camera sees first when it looks at a point of the scene. */
const firstSeen = (point) => {
    const M = w.Monitor3D;
    const ray = new M.THREE.Raycaster();
    ray.set(M.camera.position, point.clone().sub(M.camera.position).normalize());
    let first = ray.intersectObjects(Object.keys(M.parts).map((name) => M.parts[name]), true)[0].object;
    while (first.parent && first.parent !== M.scene) first = first.parent;
    return first.name;
};
const dblclickAt = (pt) => {
    const el = w.document.elementFromPoint(pt.x, pt.y);
    ok(el, "point outside the window: " + JSON.stringify(pt));
    el.dispatchEvent(new w.MouseEvent("dblclick", { bubbles: true, cancelable: true, button: 0, clientX: pt.x, clientY: pt.y }));
};

test("3D monitor: the keyboard, the tower and the picture frame have a view each, which shows them whole", async () => {
    const M = w.Monitor3D;
    const stage = w.document.getElementById("stage3d");
    await waitFor(() => M.parts.frame.userData.loaded, 5000, "the photo to load");
    const size = (r) => Math.max(r.right - r.left, r.bottom - r.top);
    const check = (item, where) => {
        const r = drawnBox(item.corners());
        ok(r.left > 0 && r.right < stage.clientWidth && r.top > 0 && r.bottom < stage.clientHeight,
            item.view + where + ": all of it is in the window: " + JSON.stringify(r));
        ok(size(r) > 0.6 * Math.min(stage.clientWidth, stage.clientHeight), item.view + where + ": it fills the window: " + size(r));
        const box = new M.THREE.Box3().setFromObject(item.shown);
        ok(box.containsPoint(pose().target), item.view + where + ": the camera turns around it");
        eq(firstSeen(pose().target), item.view === "frame" ? "frame" : item.part.name, item.view + where + ": nothing stands in front of it");
    };

    for (const item of zoomItems()) {
        M.setView("free");
        const centre = new M.THREE.Box3().setFromObject(item.shown).getCenter(new M.THREE.Vector3());
        const before = M.camera.position.distanceTo(centre);
        ok(!w.document.getElementById("view-" + item.view), item.view + ": no button of the menu for it");
        M.setView(item.view);
        eq(M.view, item.view);
        eq(pressed(), [], item.view + ": none of the menu's");
        check(item, "");
        const after = M.camera.position.distanceTo(centre);
        ok(after < before, item.view + ": nearer to it than in the three-quarter view: " + after + " vs " + before);
    }
    // the photo is looked at straight on, the keys from above
    M.setView("frame");
    const facing = M.parts.frame.userData.photo.getWorldDirection(new M.THREE.Vector3());
    const toCamera = M.camera.position.clone().sub(pose().target).normalize();
    near(facing.dot(toCamera), 1, 1e-6, "camera right in front of the photo");
    M.setView("keyboard");
    ok(pose().phi < 1 && Math.abs(pose().theta) < 1e-6, "keyboard seen from the typist's side, from above");
    click("KeyL", "KeyS");
    eq(line(), "ls|", "its keys still type from up close");
    clearLine();

    // a named view is framed to the window: still whole in a narrower one
    try {
        for (const item of zoomItems()) {
            M.setView(item.view);
            await setViewport(800);
            eq(M.view, item.view);
            check(item, " (narrow window)");
            await setViewport(1000);
        }
    } finally {
        await setViewport(1000);
    }

    w.document.getElementById("view-free").click();
    const free = M.poseOf("free");
    near(pose().target.distanceTo(free.target), 0, 1e-6, "the three-quarter view looks at the monitor again");
    near(pose().radius, free.radius, 1e-3, "from the three-quarter distance");
});

test("3D monitor: around an item, the closest orbit keeps the camera out of it", () => {
    const M = w.Monitor3D;
    const stage = w.document.getElementById("stage3d");
    const free = M.poseOf("free");
    for (const item of zoomItems()) {
        M.setView(item.view);
        const start = pose();
        const target = start.target.clone();
        const min = M.poseOf(item.view).min;
        eq(M.controls.minDistance, min, item.view + ": the view sets how close the camera may orbit");
        ok(min < start.radius, item.view + ": room to come closer");
        // at that distance the camera is outside the item, whichever side it is on
        const box = new M.THREE.Box3().setFromObject(item.shown);
        for (let theta = -Math.PI; theta < Math.PI; theta += Math.PI / 8) {
            for (const phi of [M.controls.minPolarAngle, 0.8, 1.2, M.controls.maxPolarAngle]) {
                M.applyPose({ target, theta, phi, radius: min });
                ok(!box.containsPoint(M.camera.position), item.view + ": the camera stays out of it (theta " + theta.toFixed(2) + ", phi " + phi + ")");
            }
        }
        M.applyPose(start);
        M.render();

        drag(stage, 150, 0);
        ok(Math.abs(pose().theta - start.theta) > 0.05, item.view + ": dragging turns the camera");
        near(pose().target.distanceTo(target), 0, 1e-6, item.view + ": around the item");
    }
    M.setView("free");
    eq(M.controls.minDistance, free.min, "back at the monitor, its own limit");
    ok(M.poseOf("frame").min < free.min && M.poseOf("keyboard").min < free.min, "small items let the camera closer than the monitor does");
});

test("3D monitor: an eased move between views only tightens the zoom limit on arrival", () => {
    const M = w.Monitor3D;
    const stage = w.document.getElementById("stage3d");
    const frame = M.poseOf("frame"), free = M.poseOf("free");
    M.setView("frame");
    M.applyPose(Object.assign({}, frame, { radius: frame.min }));
    M.render();
    near(pose().radius, frame.min, 1e-3, "as close to the photo as its orbit gets");
    M.animate = true;
    try {
        M.setView("free");
        M.stepTween(M.tween.start + 1);
        M.render();
        ok(pose().radius < free.min, "still closer than the monitor allows, without a jump: " + pose().radius);
        M.stepTween(M.tween.start + M.MOVE_MS + 1);
        M.render();
        ok(!M.tween, "move finished");
        eq(M.controls.minDistance, free.min, "the three-quarter view's limit");
        near(pose().radius, free.radius, 1e-3, "at the three-quarter distance");

        // and the other way: the limit loosens as soon as the move starts
        M.setView("frame");
        M.stepTween(M.tween.start + M.MOVE_MS + 1);
        M.render();
        eq(M.controls.minDistance, frame.min);
        near(pose().radius, frame.radius, 1e-3, "at the photo");
    } finally {
        M.tween = null;
        M.animate = false;
    }
});

test("3D monitor: a double click on an item zooms in on it", async () => {
    const M = w.Monitor3D;
    const V = M.THREE.Vector3;
    const K = w.Keyboard;
    await waitFor(() => M.parts.frame.userData.loaded, 5000, "the photo to load");
    M.scene.updateMatrixWorld();
    const box = (part) => new M.THREE.Box3().setFromObject(part);
    const tower = box(M.parts.tower), monitor = box(M.parts.monitor), desk = box(M.parts.desk);
    // a point of each model, away from its buttons and keys
    const points = {
        frame: () => M.parts.frame.userData.photo.getWorldPosition(new V()),
        tower: () => new V((tower.min.x + tower.max.x) / 2, tower.min.y + 520, tower.max.z),
        monitor: () => new V(0, monitor.max.y - 35, 38),
        // the strip of the case behind the keys, where its brand is
        keyboard: () => M.parts.keyboard.userData.deck.localToWorld(new V(0, K.ROWS * K.UNIT / 2 + 25, 15)),
    };
    const views = { frame: "frame", tower: "tower", monitor: "front", keyboard: "keyboard" };
    for (const part of Object.keys(points)) {
        M.setView("free");
        const pt = M.toScreen(points[part]());
        eq(M.hitAt(pt.x, pt.y), { part, code: null }, part + " is what is drawn there");
        dblclickAt(pt);
        eq(M.view, views[part], "double click on the " + part);
        eq(pressed(), part === "monitor" ? ["front"] : [], "only the monitor's view has a button of the menu");
        near(pose().radius, M.poseOf(views[part]).radius, 1e-3, part + ": at its view's distance");
    }
    // from one item straight to the next: the frame is in sight in the tower's view
    M.setView("tower");
    const beside = M.toScreen(points.frame());
    eq(M.hitAt(beside.x, beside.y).part, "frame");
    dblclickAt(beside);
    eq(M.view, "frame", "from the tower to the frame");

    // not where a double click is two clicks, or selects text, or hits nothing with a view
    M.setView("free");
    const key = keyPoint("KeyG");
    eq(M.hitAt(key.x, key.y), { part: "keyboard", code: "KeyG" });
    dblclickAt(key);
    eq(M.view, "free", "a key typed twice does not move the camera");
    for (const el of [w.document.getElementById("crt-content"), w.document.getElementById("power-btn"), w.document.getElementById("pc-reset")]) {
        const r = el.getBoundingClientRect();
        const pt = { x: r.left + r.width / 2, y: r.top + r.height / 2 };
        ok(el.contains(w.document.elementFromPoint(pt.x, pt.y)), "the element is what is there");
        dblclickAt(pt);
        eq(M.view, "free", "double click on " + (el.id || el.className) + " is left alone");
    }
    ok(w.Power.isOn && w.Terminal.isActive, "nothing was switched");
    // (the desk top between the keyboard and the tower)
    const top = M.toScreen(new V((K.COLS * K.UNIT / 2 + tower.max.x) / 2, desk.max.y, M.parts.keyboard.position.z));
    eq(M.hitAt(top.x, top.y), { part: "desk", code: null });
    dblclickAt(top);
    eq(M.view, "free", "the desk has no view of its own");

    // no scene, nothing to hit
    await setViewport(400);
    try {
        eq(M.hitAt(key.x, key.y), null, "no models without the 3D scene");
    } finally {
        await setViewport(1000);
    }
});

/** A page point on whole pixels: that is all a wheel event carries. */
const whole = (pt) => ({ x: Math.round(pt.x), y: Math.round(pt.y) });
/** The camera's line of sight, and how deep along it a point of the scene is. */
const forward = () => pose().target.clone().sub(w.Monitor3D.camera.position).normalize();
const depthOf = (point) => point.clone().sub(w.Monitor3D.camera.position).dot(forward());

test("3D monitor: the mouse wheel zooms at the pointer: what is under it stays under it", async () => {
    const M = w.Monitor3D;
    const V = M.THREE.Vector3;
    const stage = w.document.getElementById("stage3d");
    await waitFor(() => M.parts.frame.userData.loaded, 5000, "the photo to load");
    M.scene.updateMatrixWorld();
    const tower = new M.THREE.Box3().setFromObject(M.parts.tower);
    const places = {
        "a key": () => keyPoint("KeyG"),
        "the photo": () => M.toScreen(M.parts.frame.userData.photo.getWorldPosition(new V())),
        "the tower": () => M.toScreen(new V((tower.min.x + tower.max.x) / 2, tower.min.y + 520, tower.max.z)),
    };
    for (const name of Object.keys(places)) {
        M.setView("free");
        const pt = whole(places[name]());
        const part = M.hitAt(pt.x, pt.y).part;
        const spot = M.cast(pt.x, pt.y).point.clone(); // what the scene shows under the pointer
        const from = pose(), camera = M.camera.position.clone();

        const e = wheel(stage, -100, pt);
        ok(e.defaultPrevented, "the page itself does not scroll");
        let drawn = M.toScreen(spot);
        near(drawn.x, pt.x, 0.01, name + ": still under the pointer (x)");
        near(drawn.y, pt.y, 0.01, name + ": still under the pointer (y)");
        near(M.camera.position.distanceTo(spot), camera.distanceTo(spot) * 0.95, 1e-6, name + ": a step closer to it");
        near(pose().theta, from.theta, 1e-9, name + ": zooming does not turn the camera");
        near(pose().phi, from.phi, 1e-9, name + ": nor tilt it");
        near(pose().radius, depthOf(spot), 1e-6, name + ": the orbit centre is now as deep as it, straight ahead");
        eq(M.view, "custom");
        eq(pressed(), [], "no named view once the camera was moved");
        ok(w.document.getElementById("view-hint").classList.contains("is-hidden"), "hint goes away after the first move");

        wheel(stage, 100, pt);
        near(M.camera.position.distanceTo(camera), 0, 1e-6, name + ": the wheel the other way, at the same place, undoes it");

        // all the way in: it stops short of the thing, which is still what the pointer is on
        for (let i = 0; i < 200; i++) wheel(stage, -100, pt);
        near(M.camera.position.distanceTo(spot), M.ZOOM_CLEAR, 1e-6, name + ": stops at the closest distance from it");
        drawn = M.toScreen(spot);
        near(drawn.x, pt.x, 0.01, name + ": under the pointer all the way (x)");
        near(drawn.y, pt.y, 0.01, name + ": under the pointer all the way (y)");
        eq(M.hitAt(pt.x, pt.y).part, part, name + ": nothing came in between");
        ok(camera.distanceTo(spot) > 4 * M.ZOOM_CLEAR, name + ": much closer than the view started");
        M.render();
        near(pose().radius, depthOf(spot), 1e-6, name + ": drawing does not push the camera back");
    }

    // that close, the keys still work, and a drag turns the camera around what was zoomed on
    M.setView("free");
    const key = whole(keyPoint("KeyG"));
    for (let i = 0; i < 200; i++) wheel(stage, -100, key);
    M.render();
    click("KeyG");
    eq(line(), "g|", "a key clicked from up close");
    clearLine();
    const centre = pose().target.clone();
    ok(new M.THREE.Box3().setFromObject(M.parts.keyboard.userData.deck).expandByScalar(60).containsPoint(centre), "the orbit centre is at the keyboard");
    drag(stage, 150, 0);
    ok(Math.abs(pose().theta - M.poseOf("free").theta) > 0.05, "dragging turns the camera");
    near(pose().target.distanceTo(centre), 0, 1e-6, "around that centre");

    // a named view puts everything back
    w.document.getElementById("view-free").click();
    const free = M.poseOf("free");
    near(M.camera.position.distanceTo(new V().setFromSphericalCoords(free.radius, free.phi, free.theta).add(free.target)), 0, 1e-6, "the three-quarter view again");
    eq(M.controls.minDistance, free.min);
});

test("3D monitor: the wheel zooms within limits, also with nothing under the pointer", () => {
    const M = w.Monitor3D;
    const stage = w.document.getElementById("stage3d");
    const free = M.poseOf("free");
    const inRoam = (msg) => ok(pose().target.distanceTo(M.roamCentre) <= M.ROAM_RADIUS + 1e-6, msg + ": the orbit centre stays around the desk");

    // out, from the middle of the window
    for (let i = 0; i < 200; i++) wheel(stage, 100);
    near(pose().radius, M.controls.maxDistance, 1e-3, "stops at the farthest distance");
    near(pose().theta, free.theta, 1e-9, "zooming does not turn the camera");
    near(pose().phi, free.phi, 1e-9, "nor tilt it");
    inRoam("far out");
    M.render();
    near(pose().radius, M.controls.maxDistance, 1e-3, "and stays there once drawn");

    // a bare wall, far behind everything: the camera goes towards the pointer all the same
    M.setView("free");
    const corner = { x: 3, y: 3 };
    eq(M.hitAt(corner.x, corner.y), { part: "room", code: null }, "the wall is what is in the corner of the window");
    const r = stage.getBoundingClientRect();
    /** Zooms in a step at a point of the page; the camera has to go along the pointer's line. */
    const towards = (pt, msg) => {
        const ray = new M.THREE.Raycaster();
        ray.setFromCamera(new M.THREE.Vector2((pt.x - r.left) / r.width * 2 - 1, 1 - (pt.y - r.top) / r.height * 2), M.camera);
        const camera = M.camera.position.clone(), theta = pose().theta;
        wheel(stage, -100, pt);
        const moved = M.camera.position.clone().sub(camera);
        ok(moved.length() > 50, msg + ": the camera moved: " + moved.length());
        near(moved.normalize().dot(ray.ray.direction), 1, 1e-9, msg + ": along the line of the pointer");
        near(pose().theta, theta, 1e-9, msg + ": without turning");
        eq(M.view, "custom");
    };
    towards(corner, "a wall");
    // and with nothing at all there: from under the floor, which is seen through from
    // below, the bottom of the window looks past the room
    const floorY = new M.THREE.Box3().setFromObject(M.parts.room).min.y;
    const under = M.roamCentre.clone().setY(floorY - 1200);
    M.applyPose({ target: under, theta: 0, phi: Math.PI / 2, radius: 3000 });
    M.render();
    near(pose().target.distanceTo(under), 0, 1e-6, "(that is within the orbit centre's reach)");
    const below = { x: 3, y: stage.clientHeight - 3 };
    eq(M.hitAt(below.x, below.y), null, "nothing of the scene there");
    towards(below, "the background");
    M.setView("free");
    wheel(stage, -100, corner);

    // zooming out at the edge of the window pushes the scene aside, but never out of reach
    for (let i = 0; i < 300; i++) {
        wheel(stage, 100, corner);
        inRoam("step " + i);
    }
    ok(pose().radius <= M.controls.maxDistance + 1e-6, "within the farthest distance: " + pose().radius);
    M.render();
    inRoam("once drawn");

    // the front view zooms at the pointer too: on the monitor's case, next to the screen
    M.setView("front");
    const front = M.poseOf("front");
    const screen = w.document.querySelector(".crt-screen").getBoundingClientRect();
    const pt = whole({ x: screen.right + 18, y: screen.top + screen.height / 2 });
    eq(M.hitAt(pt.x, pt.y).part, "monitor");
    const spot = M.cast(pt.x, pt.y).point.clone();
    for (let i = 0; i < 200; i++) wheel(stage, -100, pt);
    near(M.camera.position.distanceTo(spot), M.ZOOM_CLEAR, 1e-6, "as close as it gets to the case");
    const drawn = M.toScreen(spot);
    near(drawn.x, pt.x, 0.01, "under the pointer (x)");
    near(drawn.y, pt.y, 0.01, "under the pointer (y)");
    near(pose().theta, front.theta, 1e-9, "still straight on");
});

test("3D monitor: over the terminal the wheel zooms too, unless there is text to scroll", () => {
    const M = w.Monitor3D;
    const content = w.document.getElementById("crt-content");
    const away = () => M.camera.position.length(); // from the middle of the screen
    ok(content.scrollHeight <= content.clientHeight, "nothing to scroll yet");
    let before = away();
    const zoom = wheel(content, -100);
    ok(away() < before, "zooms");
    ok(zoom.defaultPrevented, "the page itself does not scroll");

    for (let i = 0; i < 4; i++) run("help");
    ok(content.scrollHeight > content.clientHeight, "terminal overflows");
    before = away();
    const e = wheel(content, -100);
    eq(away(), before, "the wheel is left to the terminal's own scrolling");
    ok(!e.defaultPrevented, "native scroll not cancelled");
});

test("3D monitor: dragging with the right button moves the scene across the window, any way", () => {
    const M = w.Monitor3D;
    const stage = w.document.getElementById("stage3d");
    const content = w.document.getElementById("crt-content");
    /** Lets the drag's inertia run out (nothing is drawn by itself here). */
    const settle = () => {
        for (let i = 0; i < 400; i++) M.controls.update();
        M.render();
    };
    const from = pose();
    const spot = from.target.clone(); // drawn in the middle of the window
    const mid = M.toScreen(spot);
    near(mid.x, stage.clientWidth / 2, 0.01);

    // diagonally: what was in the middle follows the pointer
    drag(stage, 120, 80, undefined, 2);
    settle();
    let drawn = M.toScreen(spot);
    near(drawn.x, mid.x + 120, 1, "moved right with the pointer");
    near(drawn.y, mid.y + 80, 1, "and down");
    near(pose().theta, from.theta, 1e-9, "the camera does not turn");
    near(pose().phi, from.phi, 1e-9, "nor tilt");
    near(pose().radius, from.radius, 1e-6, "nor come closer");
    eq(M.view, "custom");
    eq(pressed(), []);

    // straight up
    drag(stage, 0, -200, undefined, 2);
    settle();
    drawn = M.toScreen(spot);
    near(drawn.x, mid.x + 120, 1, "no sideways move");
    near(drawn.y, mid.y - 120, 1, "moved up");
    ok(pose().target.y < from.target.y, "the camera went down for it");

    // the left button still turns the camera, around the new centre
    const moved = pose().target.clone();
    drag(stage, 150, 0);
    settle();
    ok(pose().theta < from.theta, "left drag turns");
    near(pose().target.distanceTo(moved), 0, 1e-6, "without moving the scene");

    // only so far: the desk cannot be dragged out of reach
    for (let i = 0; i < 30; i++) drag(stage, 600, 0, undefined, 2);
    settle();
    near(pose().target.distanceTo(M.roamCentre), M.ROAM_RADIUS, 1e-3, "stops at the edge of the scene");

    // the terminal keeps its right button (its own menu), the keys of the keyboard do not
    M.setView("free");
    const menu = (el) => {
        const e = new w.MouseEvent("contextmenu", { bubbles: true, cancelable: true, button: 2 });
        el.dispatchEvent(e);
        return e.defaultPrevented;
    };
    ok(menu(stage), "no browser menu over the scene");
    ok(!menu(content), "the browser's menu over the terminal");
    drag(content, 120, 80, undefined, 2);
    settle();
    near(pose().target.distanceTo(M.poseOf("free").target), 0, 1e-9, "no move from a right drag on the terminal");
    eq(M.view, "free");
    const key = keyPoint("KeyG");
    drag(w.document.elementFromPoint(key.x, key.y), 120, 80, key, 2);
    settle();
    ok(pose().target.distanceTo(M.poseOf("free").target) > 50, "a right drag that starts on a key moves the scene");
    ok(!w.Keyboard.isDown("KeyG"), "and does not press the key");
    eq(line(), "|", "nothing typed");

    w.document.getElementById("view-free").click();
    near(pose().target.distanceTo(M.poseOf("free").target), 0, 1e-6, "a named view puts the scene back");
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
    eq(w.document.getElementById("view-hint").textContent, "Drag to rotate · Right-drag to move · Scroll to zoom · Double-click to focus");
    try {
        await switchLang("pt");
        eq(front.title, "Vista frontal (centralizar)");
        eq(front.getAttribute("aria-label"), "Vista frontal (centralizar)");
        eq(w.document.getElementById("view-free").title, "Vista 3D");
        eq(w.document.getElementById("view-room").title, "Vista da sala");
        eq(w.document.getElementById("view-room").getAttribute("aria-label"), "Vista da sala");
        eq(w.document.getElementById("view-menu").getAttribute("aria-label"), "Vista do monitor");
        eq(w.document.getElementById("view-hint").textContent, "Arraste para girar · Botão direito para mover · Role para dar zoom · Duplo clique para focar");
        await switchLang("es");
        eq(front.title, "Vista frontal (centrar)");
        eq(w.document.getElementById("view-room").title, "Vista de la habitación");
        eq(w.document.getElementById("view-hint").textContent, "Arrastra para girar · Botón derecho para mover · Desplaza para hacer zoom · Doble clic para enfocar");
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

// ---------------------------------------------------------------- scenery

/** The items of the scenery that have a view of their own. */
const SCENERY = ["shelf", "poster", "medal", "guitar", "plant"];
const boxOf = (part) => new w.Monitor3D.THREE.Box3().setFromObject(part);
const inWindow = (pt) => {
    const stage = w.document.getElementById("stage3d");
    return pt.x > 0 && pt.x < stage.clientWidth && pt.y > 0 && pt.y < stage.clientHeight;
};
/**
 * Where the room's surfaces are, found by looking at them from a spot in the middle
 * of the room: { left, right, back, front, floor, ceiling, spot }.
 */
const roomWalls = () => {
    const M = w.Monitor3D;
    const V = M.THREE.Vector3;
    M.scene.updateMatrixWorld();
    const desk = boxOf(M.parts.desk);
    // (beside the rug, further from the back wall than the shelves and the window are)
    const spot = new V(desk.min.x - 1700, desk.max.y + 1000, desk.max.z + 3400);
    const ray = new M.THREE.Raycaster();
    const look = (x, y, z) => {
        ray.set(spot, new V(x, y, z));
        const hit = ray.intersectObject(M.parts.room, true)[0];
        ok(hit, "a surface of the room towards " + [x, y, z]);
        return hit.point;
    };
    return {
        left: look(-1, 0, 0).x, right: look(1, 0, 0).x, back: look(0, 0, -1).z, front: look(0, 0, 1).z,
        floor: look(0, -1, 0).y, ceiling: look(0, 1, 0).y, spot,
    };
};
/** A point of the page where a model is what the scene shows: looked for all over the box it is drawn in. */
const pointOn = (name) => {
    const M = w.Monitor3D;
    const b = boxOf(M.parts[name]);
    const r = drawnBox(boxCorners(b.min, b.max));
    for (let i = 1; i < 14; i++) {
        for (let j = 1; j < 14; j++) {
            const pt = { x: Math.round(r.left + (r.right - r.left) * i / 14), y: Math.round(r.top + (r.bottom - r.top) * j / 14) };
            // (in the window, and not under the floating menu or the hint)
            if (!inWindow(pt) || !M.stage().contains(w.document.elementFromPoint(pt.x, pt.y))) continue;
            const hit = M.hitAt(pt.x, pt.y);
            if (hit && hit.part === name) return pt;
        }
    }
    return fail("the " + name + " is nowhere to be seen");
};

test("scenery: the desk stands in a room, against the back wall; from outside, the walls are seen through", () => {
    const M = w.Monitor3D;
    const V = M.THREE.Vector3;
    const stage = w.document.getElementById("stage3d");
    const walls = roomWalls();
    const desk = boxOf(M.parts.desk);
    let rooms = 0;
    M.scene.traverse((o) => { if (o.name === "room") rooms++; });
    eq(rooms, 1, "a single room");

    near(desk.min.y, walls.floor, 20, "the desk's feet are on the floor");
    const gap = desk.min.z - walls.back;
    ok(gap > 0 && gap < 300, "the desk is against the back wall, gap " + gap);
    ok(walls.ceiling - walls.floor > 3 * (desk.max.y - desk.min.y), "the ceiling is well above the desk");
    ok(walls.right - walls.left > 3 * (desk.max.x - desk.min.x), "the room is much wider than the desk");
    for (const name of Object.keys(M.parts)) {
        if (name === "room") continue;
        const b = boxOf(M.parts[name]);
        // (what hangs on the back wall touches it, what stands on the floor touches that)
        ok(b.min.x > walls.left && b.max.x < walls.right && b.min.z > walls.back - 1 && b.max.z < walls.front &&
            b.min.y > walls.floor - 1 && b.max.y < walls.ceiling, "the " + name + " is inside the room");
    }
    // in the views the page offers, the room is all there is behind the desk
    for (const view of ["free", "front", "room"]) {
        M.setView(view);
        eq(M.hitAt(3, 3), { part: "room", code: null }, view + ": a wall in the corner of the window");
    }

    // every surface faces inwards only: looking in from outside, the first one met is the far one
    const ray = new M.THREE.Raycaster();
    const through = (x, y, z) => {
        const dir = new V(x, y, z);
        ray.set(walls.spot.clone().addScaledVector(dir, -30000), dir);
        return ray.intersectObject(M.parts.room, true)[0].point;
    };
    near(through(1, 0, 0).x, walls.right, 1, "through the left wall");
    near(through(-1, 0, 0).x, walls.left, 1, "through the right wall");
    near(through(0, 0, 1).z, walls.front, 1, "through the back wall");
    near(through(0, 0, -1).z, walls.back, 1, "through the front wall");
    near(through(0, -1, 0).y, walls.floor, 20, "through the ceiling");
    near(through(0, 1, 0).y, walls.ceiling, 1, "through the floor");
    // so a camera that backs out of the room still sees the monitor: here from behind the back wall
    const monitor = boxOf(M.parts.monitor);
    const behind = monitor.getCenter(new V());
    M.applyPose({ target: behind, theta: Math.PI, phi: 1.3, radius: 3000 });
    M.render();
    ok(M.camera.position.z < walls.back, "the camera is behind the back wall");
    eq(M.hitAt(stage.clientWidth / 2, stage.clientHeight / 2), { part: "monitor", code: null }, "and looks at the monitor's back");

    // the right wall has a window: a blind hangs in it, and between its slats the garden is seen
    const hits = [];
    for (let z = walls.back + 100; z < walls.front; z += 150) {
        for (let y = walls.floor + 3000; y < walls.floor + 5800; y += 37) {
            ray.set(new V(walls.spot.x, y, z), new V(1, 0, 0));
            hits.push(ray.intersectObject(M.parts.room, true)[0].point.x);
        }
    }
    const open = hits.filter((x) => Math.abs(x - walls.right) > 1);
    ok(open.length > 50 && open.length < hits.length / 2, "an opening in part of the right wall: " + open.length + " of " + hits.length);
    ok(open.filter((x) => x < walls.right).length > 20, "slats of a blind in front of it");
    ok(open.filter((x) => x > walls.right + 100).length > 20, "and the garden beyond, between the slats");
});

test("scenery: shelves, a poster, a guitar and a plant along the back wall", async () => {
    const M = w.Monitor3D;
    const V = M.THREE.Vector3;
    const walls = roomWalls();
    await waitFor(() => M.parts.frame.userData.loaded, 5000, "the photo to load");
    const desk = boxOf(M.parts.desk), tower = boxOf(M.parts.tower);
    const shelf = boxOf(M.parts.shelf), poster = boxOf(M.parts.poster), guitar = boxOf(M.parts.guitar), plant = boxOf(M.parts.plant);
    for (const name of SCENERY) {
        let found = 0;
        M.scene.traverse((o) => { if (o.name === name) found++; });
        eq(found, 1, "a single " + name);
    }

    // shelves: on the floor, left of the desk, taller than it
    near(shelf.min.y, walls.floor, 2, "the shelves stand on the floor");
    ok(shelf.min.z - walls.back < 100, "against the back wall");
    ok(shelf.max.x < desk.min.x, "left of the desk");
    ok(shelf.max.y > desk.max.y + 1500, "taller than the desk");

    // poster: on the wall over the desk, above the tower, lit by its own lamp
    ok(poster.min.z - walls.back < 10, "the poster hangs on the back wall");
    const middle = (poster.min.x + poster.max.x) / 2;
    ok(middle > desk.min.x && middle < desk.max.x, "over the desk");
    ok(poster.min.y > tower.max.y, "above the tower: " + poster.min.y + " vs " + tower.max.y);
    const print = M.parts.poster.userData.print, lamp = M.parts.poster.userData.lamp;
    const picture = print.material.map.image;
    const pixel = (x, y) => [...picture.getContext("2d").getImageData(Math.round(picture.width * x), Math.round(picture.height * y), 1, 1).data];
    const belly = pixel(0.5, 0.65), foot = pixel(0.3, 0.88), ground = pixel(0.06, 0.06);
    ok(belly[0] > 200 && belly[1] > 200 && belly[2] > 180, "the print is a penguin: white belly " + belly);
    ok(foot[0] > 200 && foot[1] > 140 && foot[2] < 80, "yellow feet " + foot);
    ok(ground[0] < 60 && ground[1] < 60 && ground[2] < 60, "on a dark ground " + ground);
    ok(lamp.isSpotLight && lamp.visible, "a lamp");
    const lampAt = lamp.getWorldPosition(new V()), aimedAt = lamp.target.getWorldPosition(new V());
    ok(lampAt.y > boxOf(print).max.y && aimedAt.y < lampAt.y - 500, "above the print, pointing down at it");
    near(lampAt.x, middle, 2, "in the middle");

    // guitar: hanging on the wall right of the desk, head up
    ok(guitar.min.z - walls.back < 60 && guitar.max.z - walls.back < 500, "the guitar hangs flat on the back wall");
    ok(guitar.min.x > desk.max.x, "right of the desk");
    ok(guitar.min.y > desk.max.y, "above the desk top's height, off the floor");
    ok(guitar.max.y - guitar.min.y > 2.5 * (guitar.max.x - guitar.min.x), "upright");

    // plant: on the floor in the corner, between the guitar and the window's wall
    near(plant.min.y, walls.floor, 2, "the plant stands on the floor");
    ok((plant.min.x + plant.max.x) / 2 > guitar.max.x, "right of the guitar");
    ok(walls.right - plant.max.x < 600 && plant.min.z - walls.back < 600, "in the corner");
    ok(plant.max.y < guitar.max.y, "lower than the guitar");

    // nothing of it gets in the way of what the page is about
    const photo = M.parts.frame.userData.photo.getWorldPosition(new V());
    const bezel = new V(0, boxOf(M.parts.monitor).max.y - 35, 38); // (the monitor's case, over the screen)
    for (const view of ["free", "front"]) {
        M.setView(view);
        eq(firstSeen(photo), "frame", view + ": the photo");
        eq(firstSeen(bezel), "monitor", view + ": the monitor");
        // all over the terminal, the monitor's screen is what the scene shows
        for (const c of [[-1, -1], [1, -1], [1, 1], [-1, 1], [0, 0]]) {
            const at = M.toScreen(new V(c[0] * 380, c[1] * 280, 0));
            eq(M.hitAt(at.x, at.y), { part: "monitor", code: null }, view + ": the terminal");
        }
    }
});

test("scenery: the mug on the shelves is a white one with the Java cup printed on its front", async () => {
    const M = w.Monitor3D;
    const V = M.THREE.Vector3;
    const CM = 28; // (model units to the centimetre)
    M.scene.updateMatrixWorld();
    const mug = M.parts.shelf.userData.mug;
    ok(mug && mug.isMesh, "the mug's printed wall");
    const box = boxOf(mug), size = box.getSize(new V()), centre = box.getCenter(new V());
    near(size.x, 8 * CM, 3, "8 cm across");
    near(size.z, 8 * CM, 3, "round");
    ok(size.y > 8.5 * CM && size.y < 9.5 * CM, "about 9 cm tall: " + size.y / CM);
    ok(boxOf(M.parts.shelf).containsBox(box), "among the shelves");

    // the print: white all round, and in the middle red steam over a blue cup and its saucer, and the name in red
    const picture = mug.material.map.image;
    const ctx = picture.getContext("2d");
    const pixel = (x, y) => [...ctx.getImageData(Math.round(picture.width * x), Math.round(picture.height * y), 1, 1).data];
    const white = (c) => c[0] > 230 && c[1] > 230 && c[2] > 225;
    const red = (c) => c[0] > 180 && c[1] < 90 && c[2] < 90;
    const blue = (c) => c[2] > 150 && c[0] < 80 && c[1] > 80;
    for (const at of [[0.1, 0.5], [0.9, 0.5], [0.3, 0.1], [0.7, 0.9], [0.5, 0.04]]) ok(white(pixel(at[0], at[1])), "white at " + at + ": " + pixel(at[0], at[1]));
    ok(red(pixel(0.513, 0.3)), "steam: " + pixel(0.513, 0.3));
    ok(blue(pixel(0.5, 0.445)), "the cup's rim: " + pixel(0.5, 0.445));
    ok(blue(pixel(0.5, 0.69)), "the saucer: " + pixel(0.5, 0.69));
    ok(white(pixel(0.5, 0.55)), "white between two lines of the cup: " + pixel(0.5, 0.55));
    // (the letters depend on the font: count what is red in their band, and nothing blue there)
    const band = ctx.getImageData(0, Math.round(picture.height * 0.76), picture.width, Math.round(picture.height * 0.14)).data;
    let letters = 0, stray = 0;
    for (let i = 0; i < band.length; i += 4) {
        const c = [band[i], band[i + 1], band[i + 2]];
        if (red(c)) letters++;
        if (blue(c)) stray++;
    }
    ok(letters > 800, "\"Java\" under the cup: " + letters + " red pixels");
    eq(stray, 0, "the name is all red");

    // the middle of the print is the mug's front: it faces the room, a little towards the desk
    const uv = mug.geometry.attributes.uv, normals = mug.geometry.attributes.normal;
    let middle = 0;
    for (let i = 1; i < uv.count; i++) if (Math.abs(uv.getX(i) - 0.5) < Math.abs(uv.getX(middle) - 0.5)) middle = i;
    near(uv.getX(middle), 0.5, 1e-6, "a column of the wall carries the print's middle");
    const front = new V().fromBufferAttribute(normals, middle).transformDirection(mug.matrixWorld);
    ok(front.z > 0.9 && front.x > 0.1 && Math.abs(front.y) < 1e-6, "the print faces the room: " + front.toArray());

    // it stands on a board, and its handle is on the left of the print, as in the picture it was copied from
    const ray = new M.THREE.Raycaster();
    const left = new V(-front.z, 0, front.x);
    const first = (from, dir) => {
        ray.set(from, dir);
        return ray.intersectObject(M.parts.shelf, true)[0];
    };
    const board = first(centre.clone().addScaledVector(left, -6 * CM), new V(0, -1, 0));
    ok(board && box.min.y - board.point.y >= 0 && box.min.y - board.point.y < 12, "on a board: " + (board && box.min.y - board.point.y));
    const handle = first(centre.clone().addScaledVector(left, 11 * CM), left.clone().negate());
    const bare = first(centre.clone().addScaledVector(left, -11 * CM), left);
    ok(11 * CM - handle.distance > 6.5 * CM, "a handle on the left: " + (11 * CM - handle.distance) / CM + " cm from the middle");
    near(11 * CM - bare.distance, 4 * CM, 2, "none on the right");
    ok(bare.object === mug, "(the wall itself there)");

    // and the print is what the scene shows there, from the shelves' view and from the room's
    const spot = centre.clone().addScaledVector(front, 4 * CM);
    for (const view of ["shelf", "room"]) {
        M.setView(view);
        ok(inWindow(M.toScreen(spot)), view + ": the print is in the window");
        ray.set(M.camera.position, spot.clone().sub(M.camera.position).normalize());
        ok(ray.intersectObjects(Object.keys(M.parts).map((name) => M.parts[name]), true)[0].object === mug, view + ": nothing stands in front of the print");
        const at = M.toScreen(spot);
        eq(M.hitAt(at.x, at.y).part, "shelf", view + ": it belongs to the shelves");
    }
});

test("scenery: a jiu-jitsu medal hangs by a black ribbon from a peg on the back wall, between the poster and the guitar", () => {
    const M = w.Monitor3D;
    const V = M.THREE.Vector3;
    const CM = 28; // (model units to the centimetre)
    const walls = roomWalls();
    M.scene.updateMatrixWorld();
    const { plate, face, ribbon, peg } = M.parts.medal.userData;
    ok(plate && plate.isMesh && face && face.isMesh && ribbon && peg && peg.isMesh, "a plate with its panel's picture, a ribbon and a peg");
    const all = boxOf(M.parts.medal), metal = boxOf(plate), cloth = boxOf(ribbon), knob = boxOf(peg);
    const poster = boxOf(M.parts.poster), guitar = boxOf(M.parts.guitar), desk = boxOf(M.parts.desk);

    // on the wall, in the gap between the poster and the guitar, the peg about as high as someone's eyes
    ok(all.min.z >= walls.back - 1e-6 && all.max.z - walls.back < 3 * CM, "flat on the back wall: " + (all.max.z - walls.back) / CM + " cm");
    ok(all.min.x > poster.max.x + 10 * CM && all.max.x < guitar.min.x - 10 * CM, "between the poster and the guitar, clear of both");
    ok(all.min.y > desk.max.y + 30 * CM && all.max.y < poster.max.y, "well above the desk, below the poster's top");
    const pegHeight = (knob.getCenter(new V()).y - walls.floor) / CM;
    ok(pegHeight > 150 && pegHeight < 190, "the peg at eye level: " + pegHeight + " cm");

    // the medal: a thin round plate of gold, 10 cm across, with a lug on top for the ribbon
    const size = metal.getSize(new V()), R = size.x / 2;
    near(size.x, 10 * CM, 2, "10 cm across");
    ok(size.y > 1.02 * size.x && size.y < 1.1 * size.x, "round, but for the lug on top: " + size.y / size.x);
    ok(size.z < 0.6 * CM, "thin: " + size.z / CM + " cm");
    const colour = plate.geometry.attributes.color;
    ok(colour.getX(0) > 0.5 && colour.getX(0) > 1.5 * colour.getY(0) && colour.getY(0) > 3 * colour.getZ(0), "of gold: " + [colour.getX(0), colour.getY(0), colour.getZ(0)]);
    ok(plate.material.metalness > 0.5, "metal");

    // it hangs: the peg at the top, the ribbon from it down into the medal's lug, the medal at the bottom
    const centre = new V((metal.min.x + metal.max.x) / 2, metal.min.y + R, metal.max.z); // (of the circle, on its face)
    near(knob.getCenter(new V()).x, centre.x, 1, "straight under its peg");
    ok(knob.min.y > metal.max.y + 10 * CM, "the peg is well above the medal");
    near(all.min.y, metal.min.y, 1e-6, "the medal is the lowest of it");
    ok(cloth.max.y > knob.getCenter(new V()).y && cloth.min.y < metal.max.y && cloth.min.y > centre.y + 0.8 * R, "the ribbon runs from the peg to the top of the medal");
    ok(cloth.max.x - cloth.min.x < 0.4 * size.x, "and is narrower than the medal");
    ok(cloth.min.z < metal.min.z && cloth.max.z > metal.max.z, "it goes round the bar of the lug: behind the medal and in front of it");
    const weave = ribbon.children[0].material.map.image;
    const thread = [...weave.getContext("2d").getImageData(0, 0, weave.width, weave.height).data].filter((v, i) => i % 4 < 3);
    ok(Math.max(...thread) < 60, "the ribbon is black: " + Math.max(...thread));
    ok(peg.geometry.attributes.color.getX(0) < 0.02, "and so is the peg");

    // openwork: across the middle, from the centre out, the panel, two rings and the rim, the wall showing between them
    const ray = new M.THREE.Raycaster();
    const struck = (x, y) => {
        ray.set(new V(centre.x + x * R, centre.y + y * R, centre.z + 500), new V(0, 0, -1));
        const hit = ray.intersectObject(M.parts.medal, true)[0];
        return hit ? hit.object : null;
    };
    for (const side of [-1, 1]) {
        const runs = [];
        for (let i = 0; i <= 220; i++) {
            const solid = !!struck(side * i / 200, 0);
            if (!runs.length || runs[runs.length - 1] !== solid) runs.push(solid);
        }
        eq(runs, [true, false, true, false, true, false, true, false], "panel, ring, ring, rim and nothing beyond, to the " + (side < 0 ? "left" : "right"));
    }
    ok(struck(0, 0) === face, "the panel's picture in the middle");
    ok(struck(0.96, 0) === plate && struck(0, -0.96) === plate, "the rim around it");
    ok(struck(0.4, 0.8) === plate && struck(-0.4, 0.8) === plate, "solid under the slot");
    eq(struck(0.41, 0.905), null, "the slot is wider than the ribbon: the wall shows through its ends");
    ok(ribbon.children.includes(struck(0, 1)), "the ribbon in front of the lug's bar");
    ok(struck(0.52, 1) === plate, "the bar beside it");

    // the panel's picture: fighters and lettering in gold on a dark ground, and the same as a relief
    const picture = face.material.map.image, relief = face.material.bumpMap.image;
    ok(relief.width === picture.width && relief.height === picture.height, "a relief of the picture's size");
    // (a point of the picture, from the medal's centre in shares of its radius, y down)
    const top = boxOf(face).max.y, bottom = boxOf(face).min.y, halfW = (boxOf(face).max.x - boxOf(face).min.x) / 2;
    const pixel = (canvas, x, y) => [...canvas.getContext("2d").getImageData(
        Math.round(canvas.width * (x * R + halfW) / (2 * halfW)), Math.round(canvas.height * (top - centre.y + y * R) / (top - bottom)), 1, 1).data];
    const isGold = (c) => c[0] > 190 && c[1] > 130 && c[1] < 215 && c[2] < 130;
    const isDark = (c) => c[0] < 90 && c[1] < 70 && c[2] < 50;
    const trunk = pixel(picture, -0.08, 0.17), ground = pixel(picture, -0.2, -0.58);
    ok(isGold(trunk), "a fighter in gold: " + trunk);
    ok(isDark(ground), "on a dark ground: " + ground);
    ok(pixel(relief, -0.08, 0.17)[0] > pixel(relief, -0.2, -0.58)[0] + 80, "the fighter stands out of the ground");
    ok(isGold(pixel(picture, 0.25, -0.44)) && isGold(pixel(picture, -0.33, -0.05)), "the other fighter over him: a leg in the air, the head down");
    // (the lettering: whatever the font, a good part of the band under the fighters is gold)
    const band = picture.getContext("2d").getImageData(0, Math.round(picture.height * 0.79), picture.width, Math.round(picture.height * 0.16)).data;
    let lettering = 0;
    for (let i = 0; i < band.length; i += 4) if (isGold([band[i], band[i + 1], band[i + 2]])) lettering++;
    const share = lettering / (band.length / 4);
    ok(share > 0.2 && share < 0.7, "lettering under them: " + share);

    // and it is seen: from the room's view and from its own, the picture is what the scene shows there
    const middle = face.getWorldPosition(new V());
    for (const view of ["room", "medal"]) {
        M.setView(view);
        const at = M.toScreen(middle);
        ok(inWindow(at), view + ": the medal is in the window");
        ray.set(M.camera.position, middle.clone().sub(M.camera.position).normalize());
        ok(ray.intersectObjects(Object.keys(M.parts).map((name) => M.parts[name]), true)[0].object === face, view + ": nothing stands in front of it");
        eq(M.hitAt(at.x, at.y), { part: "medal", code: null }, view + ": it is a model of its own");
    }
    ok(M.poseOf("medal").radius < M.poseOf("poster").radius, "its view comes closer than the poster's");
});

test("scenery: the room view stands back to show it all: from the menu, or a double click on a wall or the floor", async () => {
    const M = w.Monitor3D;
    const V = M.THREE.Vector3;
    const stage = w.document.getElementById("stage3d");
    const walls = roomWalls();
    const free = M.poseOf("free");
    const button = w.document.getElementById("view-room");
    eq(button.title, "Room view");

    button.click();
    eq(M.view, "room");
    eq(pressed(), ["room"]);
    near(pose().theta, 0, 1e-6, "straight at the back wall");
    ok(pose().radius > 2 * free.radius, "from much further than the three-quarter view: " + pose().radius);
    ok(pose().radius <= M.controls.maxDistance, "within the farthest distance");
    // everything is in the picture, and seen
    for (const name of ["monitor", "tower", "desk", "keyboard"].concat(SCENERY)) {
        const centre = M.toScreen(boxOf(M.parts[name]).getCenter(new V()));
        ok(inWindow(centre), "the " + name + " is in the window: " + JSON.stringify(centre));
        pointOn(name);
    }
    // the back wall from side to side, down to the floor
    for (const x of [walls.left + 50, walls.right - 50]) {
        const foot = M.toScreen(new V(x, walls.floor, walls.back));
        ok(inWindow(foot), "the foot of the back wall at x = " + x + ": " + JSON.stringify(foot));
    }
    // and the whole poster, with nothing in front of it
    const print = M.parts.poster.userData.print, size = print.geometry.parameters;
    for (const c of [[-1, -1], [1, -1], [1, 1], [-1, 1], [0, 0]]) {
        const corner = print.localToWorld(new V(c[0] * size.width * 0.48, c[1] * size.height * 0.48, 0));
        ok(inWindow(M.toScreen(corner)), "the print is in the window");
        eq(firstSeen(corner), "poster", "nothing stands in front of the print");
    }
    ok(w.document.activeElement !== button, "button does not keep focus");
    eq(run("pwd"), ["/home/emerson"], "typing still goes to the terminal");

    // a double click on a bare wall, or on the floor
    M.setView("free");
    eq(M.hitAt(3, 3), { part: "room", code: null });
    dblclickAt({ x: 3, y: 3 });
    eq(M.view, "room", "double click on a wall");
    near(pose().radius, M.poseOf("room").radius, 1e-3);
    M.setView("free");
    const desk = boxOf(M.parts.desk);
    // (looking down at the floorboards beside the desk)
    M.applyPose({ target: new V(desk.max.x + 1200, walls.floor, desk.max.z), theta: 0, phi: 0.8, radius: 3000 });
    M.render();
    const floor = { x: Math.round(stage.clientWidth / 2), y: Math.round(stage.clientHeight / 2) };
    eq(M.hitAt(floor.x, floor.y), { part: "room", code: null });
    near(M.cast(floor.x, floor.y).point.y, walls.floor, 1, "the floor is what is in the middle of the window");
    dblclickAt(floor);
    eq(M.view, "room", "double click on the floor");

    // a narrow window cannot take the room in from inside it: the camera backs out, as far as it may go
    try {
        await setViewport(800);
        eq(M.view, "room");
        ok(pose().radius <= M.controls.maxDistance + 1e-6, "no further than the farthest distance: " + pose().radius);
        ok(inWindow(M.toScreen(print)), "the poster is still in the window");
    } finally {
        await setViewport(1000);
    }
});

test("scenery: a double click on the shelves, the poster, the medal, the guitar or the plant zooms in on it", () => {
    const M = w.Monitor3D;
    const stage = w.document.getElementById("stage3d");
    const size = (r) => Math.max(r.right - r.left, r.bottom - r.top);
    for (const name of SCENERY) {
        const part = M.parts[name];
        const box = boxOf(part);
        const centre = box.getCenter(new M.THREE.Vector3());
        M.setView("room");
        const before = M.camera.position.distanceTo(centre);
        ok(!w.document.getElementById("view-" + name), name + ": no button of the menu for it");
        dblclickAt(pointOn(name));
        eq(M.view, name, "double click on the " + name);
        eq(pressed(), [], name + ": none of the menu's");
        const view = M.poseOf(name);
        near(pose().radius, view.radius, 1e-3, name + ": at its view's distance");
        ok(M.camera.position.distanceTo(centre) < before, name + ": nearer than in the room view");

        // all of it, filling the window, with nothing but the wall behind it on the line of sight
        const r = drawnBox(boxCorners(box.min, box.max));
        ok(r.left > 0 && r.right < stage.clientWidth && r.top > 0 && r.bottom < stage.clientHeight, name + ": all of it is in the window: " + JSON.stringify(r));
        ok(size(r) > 0.6 * Math.min(stage.clientWidth, stage.clientHeight), name + ": it fills the window: " + size(r));
        ok(box.containsPoint(pose().target), name + ": the camera turns around it");
        ok([name, "room"].includes(firstSeen(pose().target)), name + ": nothing stands in front of it: " + firstSeen(pose().target));
        pointOn(name);

        // the wheel may come closer, but the orbit stays out of the item
        eq(M.controls.minDistance, view.min, name + ": the view sets how close the camera may orbit");
        ok(view.min < view.radius, name + ": room to come closer");
        for (let theta = -Math.PI; theta < Math.PI; theta += Math.PI / 4) {
            M.applyPose({ target: view.target, theta, phi: 1.2, radius: view.min });
            ok(!box.containsPoint(M.camera.position), name + ": the camera stays out of it (theta " + theta.toFixed(2) + ")");
        }
    }
    // the poster is looked at straight on, the others a little from the side
    M.setView("poster");
    near(pose().theta, 0, 1e-6, "poster: from right in front");
    near(pose().phi, Math.PI / 2, 1e-6, "poster: at its own height");
    M.setView("shelf");
    ok(pose().theta > 0.1, "shelves: from the desk's side");
    // and from one item to the next, as with the ones on the desk
    M.setView("guitar");
    dblclickAt(pointOn("poster"));
    eq(M.view, "poster", "from the guitar to the poster beside it");

    w.document.getElementById("view-free").click();
    eq(M.controls.minDistance, M.poseOf("free").min, "a named view puts the limit back");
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

// --------------------------------------------------------------- keyboard

/** Where the top of a key of the 3D keyboard is drawn. */
const keyPoint = (code) => {
    const M = w.Monitor3D;
    M.scene.updateMatrixWorld();
    return M.toScreen(M.keys[code].localToWorld(new M.THREE.Vector3(0, 2, 30)));
};
/** Mouse event on whatever is under a point of the page, like the browser's own. */
const pointerAt = (type, pt) => w.document.elementFromPoint(pt.x, pt.y).dispatchEvent(new w.PointerEvent(type, {
    bubbles: true, cancelable: true, pointerId: 1, pointerType: "mouse", isPrimary: true,
    button: 0, buttons: type === "pointerdown" ? 1 : 0, clientX: pt.x, clientY: pt.y,
}));
const keyDown = (code) => pointerAt("pointerdown", keyPoint(code));
const keyUp = (code) => pointerAt("pointerup", keyPoint(code));
/** Clicks keys of the 3D keyboard, one after the other. */
const click = (...codes) => codes.forEach((code) => { keyDown(code); keyUp(code); });
/** A key event of the real keyboard, as browsers send it (what the terminal reads, keyCode, is not needed here). */
const realKey = (type, code, key) => w.document.dispatchEvent(new w.KeyboardEvent(type, { bubbles: true, cancelable: true, code, key }));
const lockLit = (code) => w.Monitor3D.leds[code].userData.halo.visible;

test("keyboard: a 101-key keyboard in the monitor's beige lies on the desk, in front of the monitor", () => {
    const M = w.Monitor3D;
    // (precise: the board is a wedge lying tilted, its corners are not those of a box)
    const box = (part) => new M.THREE.Box3().setFromObject(part, true);
    let boards = 0;
    M.scene.traverse((o) => { if (o.name === "keyboard") boards++; });
    eq(boards, 1, "a single keyboard");
    eq(w.Keyboard.keys.length, 101);
    eq(Object.keys(M.keys).sort(), w.Keyboard.keys.map((k) => k.code).sort(), "one cap per key of the layout");

    // on the desk top, between the monitor and the front edge, tilted towards the user
    const board = box(M.parts.keyboard.userData.deck), monitor = box(M.parts.monitor), desk = box(M.parts.desk);
    near(board.min.y, desk.max.y, 1, "lies on the desk top");
    ok(board.min.z > monitor.max.z, "in front of the monitor");
    ok(board.max.z < desk.max.z && board.min.x > desk.min.x && board.max.x < desk.max.x, "within the desk top");
    ok(board.max.x < box(M.parts.tower).max.x && board.max.x - board.min.x > 1000, "a full-size board");
    const height = (code) => M.keys[code].getWorldPosition(new M.THREE.Vector3()).y;
    ok(height("F1") > height("Space") + 20, "the back rows stand higher than the front ones");
    near(box(M.parts.keyboard).min.y, desk.max.y, 1, "its cable lies on the desk too");

    // same plastic as the monitor: bezel colour on top, housing colour underneath
    const colours = (part) => {
        const set = new Set();
        part.traverse((o) => { if (o.isMesh && o.material.color && !o.material.map) set.add(o.material.color.getHex()); });
        return set;
    };
    const mine = colours(M.parts.keyboard.userData.deck), theirs = colours(M.parts.monitor);
    const bezel = M.parts.monitor.children[0].material.color.getHex();
    ok(mine.has(bezel), "case in the bezel's colour");
    ok([...mine].filter((c) => theirs.has(c)).length >= 2, "and the housing's: " + [...mine].map((c) => c.toString(16)));

    // every key has its legend's place on the shared texture, and the letters are printed there
    const legends = M.keys.KeyA.material.map.image;
    const ink = (code) => {
        const k = w.Keyboard.byCode[code], s = legends.width / (w.Keyboard.COLS * w.Keyboard.UNIT);
        const d = legends.getContext("2d").getImageData(k.x * s, k.y * s, k.w * s, k.h * s).data;
        let dark = 0;
        for (let i = 0; i < d.length; i += 4) if (d[i] < 140) dark++;
        return dark;
    };
    for (const code of ["KeyA", "Digit1", "Enter", "ArrowUp", "Numpad7", "NumpadAdd"]) ok(ink(code) > 50, code + " has its legend: " + ink(code));
    eq(ink("Space"), 0, "nothing on the space bar");

    // the three-quarter view shows all of it, and each key is hit where it is drawn
    const stage = w.document.getElementById("stage3d");
    for (const k of w.Keyboard.keys) {
        const pt = keyPoint(k.code);
        ok(pt.x > 0 && pt.x < stage.clientWidth && pt.y > 0 && pt.y < stage.clientHeight, k.code + " inside the window: " + JSON.stringify(pt));
        eq(M.keyAt(pt.x, pt.y), k.code, "key under its own picture");
    }
    eq(M.keyAt(5, 5), null, "no key elsewhere");
    const screen = w.document.querySelector(".crt-screen").getBoundingClientRect();
    eq(M.keyAt(screen.left + screen.width / 2, screen.top + screen.height / 2), null, "nor on the terminal");
});

test("keyboard: clicking the keys of the model types in the terminal", () => {
    const M = w.Monitor3D;
    const start = pose();
    keyDown("KeyP");
    ok(w.Keyboard.isDown("KeyP"), "key held");
    ok(M.keys.KeyP.position.z < -5, "its cap goes down: " + M.keys.KeyP.position.z);
    eq(M.keys.KeyO.position.z, 0, "the others stay up");
    eq(line(), "p|", "typed as it goes down");
    keyUp("KeyP");
    ok(!w.Keyboard.isDown("KeyP"));
    eq(M.keys.KeyP.position.z, 0, "and comes back up");

    click("KeyW", "KeyD");
    eq(line(), "pwd|");
    const before = consoleLines().length;
    click("Enter");
    eq(consoleLines().slice(before, -1), ["/home/emerson"], "Enter runs the command");

    // editing keys
    click("KeyA", "KeyB", "Space", "KeyC", "Digit1", "Minus", "Period", "Slash");
    eq(line(), "ab c1-./|");
    click("Backspace", "Backspace", "ArrowLeft", "ArrowLeft");
    eq(line(), "ab c|1-");
    click("Delete", "Home");
    eq(line(), "|ab c-");
    click("ArrowRight", "End", "Backspace");
    eq(line(), "ab c|");
    clearLine();

    // history and completion
    click("ArrowUp");
    eq(line(), "pwd|", "ArrowUp recalls the last command");
    click("ArrowDown");
    eq(line(), "|");
    type("cat em");
    click("Tab");
    eq(line(), "cat emerson.txt |", "Tab completes");

    // pressing a key is not a drag: the camera stays put, and the page keeps its focus
    const pt = keyPoint("KeyG");
    drag(w.document.elementFromPoint(pt.x, pt.y), 120, 40, pt);
    near(pose().theta, start.theta, 1e-9, "no rotation from a drag that starts on a key");
    eq(M.view, "free");
    ok(!w.Keyboard.isDown("KeyG"), "released at the end of the drag");
    drag(w.document.getElementById("stage3d"), 120, 0);
    ok(pose().theta < start.theta, "a drag beside the keyboard still rotates");
});

test("keyboard: a key slid off or held down behaves like a real one", async () => {
    // sliding off a key lets it go
    keyDown("KeyQ");
    pointerAt("pointermove", keyPoint("KeyE"));
    ok(!w.Keyboard.isDown("KeyQ"), "released when the pointer leaves it");
    ok(!w.Keyboard.isDown("KeyE"), "the key it moved onto is not pressed");
    keyUp("KeyE");
    eq(line(), "q|");
    ok(w.document.getElementById("stage3d").classList.contains("is-over-key"), "pointer cursor over a key");
    pointerAt("pointermove", { x: 5, y: 5 });
    ok(!w.document.getElementById("stage3d").classList.contains("is-over-key"), "not elsewhere");
    clearLine();

    // a held key repeats after a moment, until it is let go
    keyDown("KeyX");
    eq(line(), "x|");
    await sleep(w.Keyboard.REPEAT_DELAY_MS + w.Keyboard.REPEAT_MS * 2.5);
    keyUp("KeyX");
    const typed = line();
    ok(/^x{3,}\|$/.test(typed), "repeated while held: " + typed);
    await sleep(w.Keyboard.REPEAT_DELAY_MS * 2);
    eq(line(), typed, "stops with the key");
});

test("keyboard: Shift and Ctrl stay down for the next key; Caps Lock has its LED", () => {
    const M = w.Monitor3D;
    click("ShiftLeft");
    ok(w.Keyboard.isDown("ShiftLeft"), "Shift stays down after the click");
    ok(M.keys.ShiftLeft.position.z < 0 && M.keys.ShiftRight.position.z === 0, "only the one clicked");
    click("KeyA");
    ok(!w.Keyboard.isDown("ShiftLeft"), "and goes up with the next key");
    click("KeyA", "ShiftRight", "Digit1", "ShiftRight", "Slash", "Digit1");
    eq(line(), "Aa!?1|");
    click("ShiftLeft", "ShiftLeft", "KeyB");
    eq(line(), "Aa!?1b|", "a second click lets Shift go");

    // Ctrl+A / Ctrl+E, like bash
    click("ControlLeft", "KeyA");
    eq(line(), "|Aa!?1b", "Ctrl+A: start of line, and no 'a' typed");
    click("ControlRight", "KeyE");
    eq(line(), "Aa!?1b|");
    click("AltLeft", "KeyZ");
    eq(line(), "Aa!?1b|", "Alt+key types nothing");
    clearLine();

    ok(!lockLit("CapsLock"), "Caps Lock off to begin with");
    click("CapsLock");
    ok(lockLit("CapsLock"), "LED on");
    ok(!w.Keyboard.isDown("CapsLock"), "the key itself comes back up");
    click("KeyA", "Digit2", "ShiftLeft", "KeyB", "Semicolon");
    eq(line(), "A2b;|", "capitals (Shift undoes it); digits and symbols as they are");
    click("CapsLock");
    ok(!lockLit("CapsLock"), "LED off");
    click("KeyC");
    eq(line(), "A2b;c|");
    click("ScrollLock");
    ok(lockLit("ScrollLock"), "Scroll Lock has one too");
});

test("keyboard: the numeric pad follows Num Lock", () => {
    ok(lockLit("NumLock"), "Num Lock on to begin with");
    click("Numpad7", "Numpad0", "NumpadDecimal", "Numpad5", "NumpadAdd", "NumpadSubtract", "NumpadMultiply", "NumpadDivide");
    eq(line(), "70.5+-*/|");
    click("NumLock");
    ok(!lockLit("NumLock"), "LED off");
    click("Numpad4", "Numpad4", "Numpad5");
    eq(line(), "70.5+-|*/", "4 is the left arrow now, 5 nothing");
    click("Numpad7", "NumpadDecimal", "Numpad6");
    eq(line(), "0|.5+-*/", "7 = Home, . = Del, 6 = right arrow");
    click("Numpad1", "NumpadAdd");
    eq(line(), "0.5+-*/+|", "1 = End; the operators still type");
    clearLine();
    type("pwd");
    click("Numpad8");
    eq(line(), "pwd|", "8 = up arrow: nothing in the history yet");
    const before = consoleLines().length;
    click("NumpadEnter");
    eq(consoleLines().slice(before, -1), ["/home/emerson"], "its Enter runs the command either way");
    click("Numpad8");
    eq(line(), "pwd|", "and now the up arrow finds it");
    click("NumLock");
    ok(lockLit("NumLock"));
    click("Numpad8");
    eq(line(), "pwd8|");
});

test("keyboard: keys typed on the real keyboard go down on the model", () => {
    const M = w.Monitor3D;
    const down = () => Object.keys(w.Keyboard.down).sort();
    realKey("keydown", "KeyA", "a");
    eq(down(), ["KeyA"]);
    ok(M.keys.KeyA.position.z < -5, "cap down");
    realKey("keydown", "KeyA", "a"); // auto-repeat
    eq(line(), "|", "the model only shows it: the browser's own event did the typing (none here)");
    realKey("keyup", "KeyA", "a");
    eq(down(), []);
    eq(M.keys.KeyA.position.z, 0);

    // left and right, pad and row are told apart by position
    realKey("keydown", "ShiftRight", "Shift");
    realKey("keydown", "Numpad1", "1");
    realKey("keydown", "NumpadEnter", "Enter");
    realKey("keydown", "Space", " ");
    eq(down(), ["Numpad1", "NumpadEnter", "ShiftRight", "Space"]);
    // what a key types wins over where it is: on another layout the key in the "/" position types ";"
    realKey("keydown", "Slash", ";");
    realKey("keydown", "KeyQ", "A"); // (and capitals are the same key)
    ok(w.Keyboard.isDown("Semicolon") && !w.Keyboard.isDown("Slash"), "the ; key moves");
    ok(w.Keyboard.isDown("KeyA") && !w.Keyboard.isDown("KeyQ"), "the A key moves");
    // a character the board does not have falls back to the position
    realKey("keydown", "Quote", "ç");
    ok(w.Keyboard.isDown("Quote"));
    realKey("keydown", "IntlBackslash", "ª");
    eq(down().length, 7, "an unknown key moves nothing");

    // keys released while the window was elsewhere do not stay down
    w.dispatchEvent(new w.Event("blur"));
    eq(down(), []);
    eq(M.keys.ShiftRight.position.z, 0);

    // the real Caps Lock lights the LED too, once per press
    realKey("keydown", "CapsLock", "CapsLock");
    realKey("keydown", "CapsLock", "CapsLock");
    ok(lockLit("CapsLock"));
    realKey("keyup", "CapsLock", "CapsLock");
    click("KeyA");
    eq(line(), "A|", "and the model's keys follow it");
    realKey("keydown", "CapsLock", "CapsLock");
    realKey("keyup", "CapsLock", "CapsLock");
    ok(!lockLit("CapsLock"));

    // holding the real Shift while clicking a key of the model
    realKey("keydown", "ShiftLeft", "Shift");
    click("KeyB");
    ok(w.Keyboard.isDown("ShiftLeft"), "still held: it is not the model's to release");
    realKey("keyup", "ShiftLeft", "Shift");
    click("KeyB");
    eq(line(), "ABb|");
    // a key the real keyboard holds cannot be pressed again on the model
    realKey("keydown", "KeyC", "c");
    click("KeyC");
    eq(line(), "ABb|");
    ok(w.Keyboard.isDown("KeyC"), "nor released by it");
    realKey("keyup", "KeyC", "c");
});

test("keyboard: the model's keys play snake too", () => {
    type("snake");
    click("Enter");
    ok(w.Snake.isActive, "started with the model's Enter");
    try {
        eq(w.Snake.direction, "right");
        click("ArrowDown");
        eq(w.Snake.direction, "down");
        click("ArrowLeft");
        eq(w.Snake.direction, "left");
        click("NumLock", "Numpad8"); // the pad's arrows as well
        eq(w.Snake.direction, "up");
    } finally {
        click("Escape");
    }
    ok(!w.Snake.isActive && w.Terminal.isActive, "Esc leaves the game");
    click("KeyL", "KeyS", "Enter");
    eq(consoleLines().slice(-2, -1), ["emerson.txt"], "back in the terminal");
});

test("keyboard: with the computer off the keys move but type nothing, and the LEDs are dark", async () => {
    click("CapsLock", "ShiftLeft");
    ok(lockLit("CapsLock") && lockLit("NumLock") && w.Keyboard.isDown("ShiftLeft"));
    try {
        pcPower().click();
        ok(!lockLit("NumLock") && !lockLit("CapsLock"), "no power, no LEDs");
        ok(!w.Keyboard.isDown("ShiftLeft"), "nothing left held");
        keyDown("KeyA");
        ok(w.Monitor3D.keys.KeyA.position.z < -5, "the key still goes down");
        keyUp("KeyA");
        click("CapsLock", "Enter");
        ok(!lockLit("CapsLock"), "Caps Lock does nothing");
        eq(screenText(), "NO SIGNAL");

        pcPower().click();
        ok(lockLit("NumLock"), "Num Lock comes on with the computer");
        ok(!lockLit("CapsLock") && !w.Keyboard.locks.CapsLock, "Caps Lock starts off again");
        await waitFor(() => w.Terminal.isActive, 20000, "boot");
        click("KeyL", "KeyS", "Enter");
        eq(consoleLines().slice(-2, -1), ["emerson.txt"]);

        // reset: locks back to their defaults as well
        click("CapsLock", "NumLock");
        pcReset().click();
        ok(lockLit("NumLock") && !lockLit("CapsLock"), "locks as at start after a reset");
    } finally {
        await computerBackOn();
    }
});

test("keyboard: keys hidden behind the monitor are not pressed, and only exist in the 3D scene", async () => {
    const M = w.Monitor3D;
    // from behind and low, the monitor stands between the camera and part of the keyboard
    const behind = M.poseOf("free");
    behind.theta = Math.PI;
    behind.phi = 1.5;
    M.applyPose(behind);
    M.render();
    const codes = w.Keyboard.keys.map((k) => k.code);
    const hidden = codes.filter((code) => { const pt = keyPoint(code); return M.keyAt(pt.x, pt.y) !== code; });
    ok(hidden.includes("KeyG"), "the monitor hides the middle of the board: " + hidden.length + " keys");
    keyDown("KeyG");
    ok(!w.Keyboard.isDown("KeyG"), "a hidden key is not pressed");
    keyUp("KeyG");
    eq(line(), "|");
    const pt = keyPoint("KeyG");
    drag(w.document.elementFromPoint(pt.x, pt.y), 150, 0, pt);
    ok(Math.abs(pose().theta - Math.PI) > 0.05, "the drag turns the monitor instead: " + pose().theta);

    // no keyboard on the CSS monitor: nothing to hit, and typing works as ever
    M.setView("free");
    const at = keyPoint("KeyG");
    await setViewport(400);
    try {
        eq(M.keyAt(at.x, at.y), null, "no keys without the 3D scene");
    } finally {
        await setViewport(1000);
    }
    click("KeyG");
    eq(line(), "g|", "back with the 3D scene");
});

test("3D monitor: shadows are kept between frames, and worked out again when a key or a button moves", () => {
    const M = w.Monitor3D;
    const stage = w.document.getElementById("stage3d");
    const shadows = M.webgl.shadowMap;
    ok(!shadows.autoUpdate, "not redone on every frame");
    M.render();
    ok(!shadows.needsUpdate, "up to date once drawn");
    drag(stage, 150, 0);
    wheel(stage, -100);
    ok(!shadows.needsUpdate, "moving the camera does not change them");
    M.setView("free");

    keyDown("KeyA");
    ok(shadows.needsUpdate, "a key went down");
    M.render();
    ok(!shadows.needsUpdate);
    keyUp("KeyA");
    ok(shadows.needsUpdate, "and came up");
    M.render();
    clearLine();
    realKey("keydown", "KeyB", "b");
    ok(shadows.needsUpdate, "a key of the real keyboard moves its key of the model");
    realKey("keyup", "KeyB", "b");
    M.render();
    clearLine();

    const reset = w.document.getElementById("pc-reset");
    const fire = (type) => reset.dispatchEvent(new w.PointerEvent(type, { bubbles: true, cancelable: true, pointerId: 1, button: 0 }));
    fire("pointerdown");
    ok(shadows.needsUpdate, "a button of the tower pushed in");
    M.render();
    fire("pointerup");
    ok(shadows.needsUpdate, "and let go");
    M.render();
    ok(!shadows.needsUpdate);
});
