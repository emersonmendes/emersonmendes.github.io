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

test("the language keys are dead and dark while the monitor is off or unplugged, and work again when it is back on", async () => {
    const power = w.document.getElementById("power-btn");
    power.click();
    await waitFor(() => !w.Power.busy, 3000, "power off");
    try {
        const es = w.document.querySelector("#lang-switch [data-lang='es']");
        const led = (code) => w.Monitor3D.leds[code].userData.halo.visible;
        const dead = async (what) => {
            es.click();
            await sleep(200);
            eq([w.I18n.lang, w.document.documentElement.lang], ["en", "en"], what + ": the language stays");
            eq(es.getAttribute("aria-disabled"), "true", what);
            ok(!led("en") && !led("es"), what + ": no light on the keys");
            ok(!w.Power.isOn && !w.Terminal.isActive, what + ": still off");
            eq(consoleLines().join(""), "");
        };
        await dead("switched off");
        power.click();
        await waitFor(() => w.Terminal.isActive, 20000, "reboot");
        contains(consoleLines().join("\n"), "I am Emerson Mendes");
        ok(led("en"), "lit again");

        w.Plugs.toggle(1);
        await waitFor(() => !w.Power.busy, 3000, "power off");
        await dead("unplugged");
        w.Plugs.reset();
        await waitFor(() => w.Terminal.isActive, 20000, "reboot");
        eq(es.getAttribute("aria-disabled"), "false");
        await switchLang("es");
        contains(consoleLines().join("\n"), "Soy Emerson Mendes");
        ok(led("es") && !led("en"));
    } finally {
        w.Plugs.reset();
        if (!w.Power.isOn) power.click();
        await waitFor(() => !w.Power.busy, 3000, "power on");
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

    // side by side, the tower on the left: a small gap, no overlap, fronts roughly level
    const gap = monitor.min.x - tower.max.x;
    ok(gap > 0 && gap < 300, "tower right next to the monitor, on its left, gap " + gap);
    near(tower.max.z, monitor.max.z, 60, "tower front level with the monitor's");
    ok(tower.max.y > monitor.max.y, "tower is taller than the monitor");

    // both stand on the desk top, which reaches past them on every side
    near(monitor.min.y, desk.max.y, 2, "monitor on the desk top");
    near(tower.min.y, desk.max.y, 2, "tower on the desk top");
    ok(desk.min.x < tower.min.x && desk.max.x > monitor.max.x, "desk is wider than both");
    ok(desk.min.z < Math.min(monitor.min.z, tower.min.z) && desk.max.z > Math.max(monitor.max.z, tower.max.z), "desk is deeper than both");
    ok(desk.max.y - desk.min.y > 1500, "the desk stands on legs");

    // the tower never covers the terminal in the two named views: the near edge of
    // its front is drawn to the left of the screen (the rest of it is further back)
    const edge = [tower.min.y, tower.max.y].map((y) => new M.THREE.Vector3(tower.max.x, y, tower.max.z));
    for (const view of ["free", "front"]) {
        M.setView(view);
        const right = Math.max(...edge.map((c) => M.toScreen(c).x));
        const screen = w.document.querySelector(".crt-screen").getBoundingClientRect();
        ok(right < screen.left, view + ": tower (up to x=" + right.toFixed(0) + ") is to the left of the screen (" + screen.left.toFixed(0) + ")");
    }
    M.setView("free");
    const towerAt = M.toScreen(new M.THREE.Vector3((tower.min.x + tower.max.x) / 2, (tower.min.y + tower.max.y) / 2, tower.max.z));
    const stage = w.document.getElementById("stage3d");
    ok(towerAt.x > 0 && towerAt.x < stage.clientWidth && towerAt.y > 0 && towerAt.y < stage.clientHeight, "the three-quarter view shows the tower too");
});

test("3D monitor: a picture frame with the photo stands at the right end of the desk, behind the mouse pad", async () => {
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

    // on the desk top, on the other side of the monitor from the tower and smaller than it;
    // a little further back than the monitor's front, clear of the mouse pad before it
    const f = box(frame), tower = box(M.parts.tower), desk = box(M.parts.desk), monitor = box(M.parts.monitor);
    const pad = box(M.parts.mouse.userData.pad);
    near(f.min.y, desk.max.y, 2, "frame on the desk top");
    ok(f.min.x > monitor.max.x + 500, "right of the monitor, away from it: " + f.min.x + " vs " + monitor.max.x);
    ok(f.max.x < desk.max.x && f.min.z > desk.min.z && f.max.z < desk.max.z, "within the desk top");
    ok(f.max.y < tower.max.y, "lower than the tower");
    const stands = frame.getWorldPosition(new V());
    ok(stands.z < monitor.max.z - 100 && stands.z > monitor.max.z - 400, "a little behind the monitor's front: " + stands.z + " vs " + monitor.max.z);
    ok(stands.x > pad.max.x && stands.z < pad.min.z, "beyond the mouse pad, behind its far edge: " + JSON.stringify(stands) + " vs " + JSON.stringify(pad));
    // leaning back on its easel and turned towards the middle of the desk
    const facing = photo.getWorldDirection(new V());
    ok(facing.z > 0.5 && facing.x < -0.2 && facing.y > 0.05, "faces the front, the monitor's side and a little up: " + JSON.stringify(facing));

    const stage = w.document.getElementById("stage3d");
    const corners = [[-1, -1], [1, -1], [1, 1], [-1, 1], [0, 0]].map((c) =>
        photo.localToWorld(new V(c[0] * size.width * 0.46, c[1] * size.height * 0.46, 0)));
    const solids = [M.parts.monitor, M.parts.tower, M.parts.desk, M.parts.keyboard, M.parts.mouse, frame];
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
    const deck = M.parts.keyboard.userData.deck; // (the keyboard's cable goes on to the tower,
    const set = M.parts.mouse.userData.set;      // and so does the mouse's, from its pad)
    const frame = M.parts.frame;
    return [
        { view: "keyboard", part: M.parts.keyboard, shown: deck, corners: around(deck) },
        { view: "mouse", part: M.parts.mouse, shown: set, corners: around(set) },
        { view: "tower", part: M.parts.tower, shown: M.parts.tower, corners: around(M.parts.tower) },
        // (the mug with the steam over it)
        { view: "mug", part: M.parts.mug, shown: M.parts.mug, corners: around(M.parts.mug) },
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

test("3D monitor: the keyboard, the mouse, the tower, the mug and the picture frame have a view each, which shows them whole", async () => {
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
        // (the side of the mug that is turned to the camera, half way up)
        mug: () => M.parts.mug.localToWorld(new V(-1.5, 4.5, 3.6)),
        monitor: () => new V(0, monitor.max.y - 35, 38),
        // the strip of the case behind the keys, where its brand is
        keyboard: () => M.parts.keyboard.userData.deck.localToWorld(new V(0, K.ROWS * K.UNIT / 2 + 25, 15)),
        // a corner of the pad, and the mouse itself
        mouse: () => padPoint(0.06, 0.94),
        "the mouse": () => mouseSpot(),
    };
    const views = { frame: "frame", tower: "tower", mug: "mug", monitor: "front", keyboard: "keyboard", mouse: "mouse", "the mouse": "mouse" };
    for (const part of Object.keys(points)) {
        M.setView("free");
        const pt = M.toScreen(points[part]());
        eq(M.hitAt(pt.x, pt.y), { part: part.replace("the ", ""), code: null }, part + " is what is drawn there");
        dblclickAt(pt);
        eq(M.view, views[part], "double click on the " + part);
        eq(pressed(), part === "monitor" ? ["front"] : [], "only the monitor's view has a button of the menu");
        near(pose().radius, M.poseOf(views[part]).radius, 1e-3, part + ": at its view's distance");
    }
    // from one item straight to the next: the keyboard is in sight in the mouse's view
    M.setView("mouse");
    // (the edge of its case, beside the numeric pad)
    const beside = M.toScreen(M.parts.keyboard.userData.deck.localToWorld(new V(K.COLS * K.UNIT / 2 + 20, 0, 15)));
    eq(M.hitAt(beside.x, beside.y), { part: "keyboard", code: null });
    dblclickAt(beside);
    eq(M.view, "keyboard", "from the mouse to the keyboard");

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
    // (the desk top in front of the tower, left of the keyboard)
    const top = M.toScreen(new V((desk.min.x - K.COLS * K.UNIT / 2) / 2, desk.max.y, M.parts.keyboard.position.z));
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

        // the mouse's arrow is part of the picture
        ok(lit(0.45, 0.58) < 0.0001, "no arrow before the mouse moves: " + lit(0.45, 0.58));
        const taken = tex.version;
        w.Mouse.moveTo(0.9, 0.5);
        await waitFor(() => tex.version > taken && lit(0.45, 0.58) > 0.0001, 5000, "picture with the arrow");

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
    // (over the monitor: the tower reaches the top of the window, in its corner; and a
    // little aside: in the room's view the ceiling lamp hangs into the middle of the top)
    for (const view of ["free", "front", "room"]) {
        M.setView(view);
        eq(M.hitAt(stage.clientWidth / 2 + 200, 3), { part: "room", code: null }, view + ": a wall at the top of the window");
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
            hits.push(ray.intersectObjects([M.parts.room, M.parts.blind], true)[0].point.x);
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

test("scenery: the picture over the desk is a map of the world, golden but for the countries visited", async () => {
    const M = w.Monitor3D;
    const poster = M.parts.poster;
    await waitFor(() => poster.userData.loaded, 5000, "the map to load");
    // (the list grows with every country visited: these are the ones it began with)
    const VISITED = poster.userData.world.visited.slice();
    for (const code of ["br", "nz", "py", "pt", "de", "ma", "es", "ch", "ie", "fr", "gb-eng", "gb-wls", "be", "nl", "uy", "ar", "cl"]) ok(VISITED.includes(code), code + " is visited");
    const print = poster.userData.print, canvas = print.material.map.image;
    const size = print.geometry.parameters;
    near(size.width / size.height, 650 / 450, 0.02, "as wide for its height as the map");
    near(canvas.width / canvas.height, 650 / 450, 0.01, "and so is its picture");

    // the countries of the file, each with a name and a place of its own
    const holder = w.document.createElement("div");
    holder.innerHTML = await (await w.fetch("world.svg")).text();
    w.document.body.appendChild(holder);
    try {
        const countries = [...holder.querySelectorAll("#countries path")];
        const codes = countries.map((c) => c.id);
        eq(new Set(codes).size, codes.length, "no code twice");
        ok(codes.length > 160, "the countries of the world: " + codes.length);
        for (const c of countries) ok(c.querySelector("title").textContent, c.id + " has a name");
        for (const code of VISITED) ok(codes.includes(code), code + " is on the map");

        // England has its name written on it, and Wales, too small for one, a number beside it, and its line in the key
        const ink = (id, x, y, width, height) => {
            const shape = new w.Path2D(holder.querySelector(id).getAttribute("d")), pen = canvas.getContext("2d");
            let inked = 0;
            pen.save();
            pen.setTransform(1, 0, 0, 1, 0, 0);
            for (let i = 0; i < 60; i++) for (let j = 0; j < 30; j++) {
                if (pen.isPointInPath(shape, x + width * i / 60, y + height * j / 30)) inked++;
            }
            pen.restore();
            return inked / 1800;
        };
        ok(ink("#names", 306, 202, 6.6, 1.5) > 0.15, "England's name");
        ok(ink("#notes", 298.2, 204.3, 2.4, 2) > 0.15, "Wales's number");
        ok(ink("#notes", 111, 426.3, 14, 2.5) > 0.1, "Wales in the key to the numbers");
        // the islands of the Caribbean: each has its name by it
        ok(ink("#notes", 173.2, 277.4, 9, 2) > 0.15, "Jamaica, under its island");
        ok(ink("#notes", 184.8, 277.4, 5, 2) > 0.15, "Haiti, under its side of the island");
        ok(ink("#notes", 189.6, 266, 12.4, 2) > 0.15 && ink("#notes", 189.6, 269.4, 9.8, 2) > 0.15, "Dominican Republic, over its side");
        ok(ink("#notes", 199.5, 274.3, 12.7, 2) > 0.15, "Puerto Rico, right of its island");
        eq(ink("#notes", 202.2, 269.4, 2, 2.6), 0, "and no longer over it");
        const fillOf = (code) => countries.find((c) => c.id === code).getAttribute("fill");
        eq(new Set(["ie", "gb-eng", "gb-wls"].map(fillOf)).size, 3, "Ireland, Wales and England are told apart by their colours");

        // the colours of the print at points all over a country: which share of it is golden, which in its own colour
        const ctx = canvas.getContext("2d"), scale = canvas.width / 650;
        const shares = (country, image) => {
            const box = country.getBBox(), shape = new w.Path2D(country.getAttribute("d"));
            const own = country.getAttribute("fill").match(/[0-9a-f]{2}/g).map((h) => parseInt(h, 16));
            let all = 0, gold = 0, colour = 0;
            const N = 40;
            ctx.save();
            ctx.setTransform(1, 0, 0, 1, 0, 0);
            for (let i = 0; i < N * N; i++) {
                const x = box.x + box.width * ((i % N) + 0.5) / N, y = box.y + box.height * (Math.floor(i / N) + 0.5) / N;
                if (!ctx.isPointInPath(shape, x, y)) continue;
                const at = 4 * (Math.floor(y * scale) * image.width + Math.floor(x * scale));
                const [r, g, b] = image.data.slice(at, at + 3);
                all++;
                if (r > 180 && g > 125 && b < 115 && r - g > 15 && r - g < 75) gold++;
                if (Math.abs(r - own[0]) + Math.abs(g - own[1]) + Math.abs(b - own[2]) < 12) colour++;
            }
            ctx.restore();
            return { gold: gold / all, colour: colour / all };
        };
        const look = () => ctx.getImageData(0, 0, canvas.width, canvas.height);
        const check = (visited) => {
            const image = look();
            for (const country of countries) {
                const of = shares(country, image), text = country.id + " " + JSON.stringify(of);
                if (visited.includes(country.id)) {
                    ok(of.colour > 0.4 && of.gold < 0.05, "visited, in its colour: " + text);
                } else {
                    // (of the smallest ones, borders and numbers leave little)
                    const box = country.getBBox();
                    ok(of.colour < 0.05, "not visited, not in its colour: " + text);
                    if (box.width * box.height > 60) ok(of.gold > 0.4, "not visited, golden: " + text);
                }
            }
            return image;
        };
        eq(VISITED.length + poster.userData.world.locked.length, codes.length, "all others locked");
        const image = check(VISITED);

        // no title: where it stood there is only sea
        for (let x = 238; x < 414; x += 0.7) {
            for (let y = 405; y < 432; y += 0.7) {
                const at = 4 * (Math.floor(y * scale) * image.width + Math.floor(x * scale));
                const [r, g, b] = image.data.slice(at, at + 3);
                ok(r > 180 && g > 220 && b > 220, "only sea at " + [x, y] + ": " + [r, g, b]);
            }
        }

        // one more country visited: it, and only it, gets its colour
        const next = ["jp", "in", "au", "ca"].find((code) => !VISITED.includes(code));
        poster.userData.paint(VISITED.concat(next));
        ok(poster.userData.world.visited.includes(next) && !poster.userData.world.locked.includes(next), next + " unlocked");
        check(VISITED.concat(next));
    } finally {
        holder.remove();
        poster.userData.paint(VISITED);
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

test("scenery: the shelves' books are a boxed set on the top board and a row of programming books lower down", async () => {
    const M = w.Monitor3D;
    const CM = 28; // (model units to the centimetre)
    const shelf = M.parts.shelf, u = shelf.userData;
    const books = u.books;
    ok(books && books.isMesh && books.parent === shelf, "the books' prints are one mesh of the shelves");

    // one picture for all of them
    await waitFor(() => u.loaded, 5000, "the books' picture to load");
    const picture = books.material.map.image;
    ok(/\/books\.jpg$/.test(picture.src), "the picture is books.jpg: " + picture.src);
    ok(picture.naturalWidth > 800 && picture.naturalHeight > 800, "big enough to read the spines: " + picture.naturalWidth + " x " + picture.naturalHeight);

    // every print: where it is in the scene, and which piece of the picture it shows
    const at = books.geometry.attributes.position, uv = books.geometry.attributes.uv;
    eq(at.count, u.prints.length * 6, "a plane per print");
    const prints = u.prints.map((p, i) => {
        const corners = [];
        for (let k = i * 6; k < i * 6 + 6; k++) corners.push({ u: uv.getX(k), v: uv.getY(k), at: books.localToWorld(vec(at.getX(k), at.getY(k), at.getZ(k))) });
        const us = corners.map((c) => c.u), vs = corners.map((c) => c.v);
        const cut = { u0: Math.min(...us), u1: Math.max(...us), v0: Math.min(...vs), v1: Math.max(...vs) };
        const corner = (cu, cv) => corners.find((c) => c.u === cu && c.v === cv).at;
        return {
            name: p.name, w: p.w, h: p.h, cut,
            at: shelf.localToWorld(p.at.clone()),
            facing: p.facing,
            tl: corner(cut.u0, cut.v1), tr: corner(cut.u1, cut.v1), bl: corner(cut.u0, cut.v0), br: corner(cut.u1, cut.v0)
        };
    });
    const named = (name) => prints.filter((p) => p.name === name);
    const one = (name) => {
        eq(named(name).length, 1, "one " + name);
        return named(name)[0];
    };
    prints.forEach((p) => {
        ok(p.cut.u0 > 0 && p.cut.u1 < 1 && p.cut.v0 > 0 && p.cut.v1 < 1 && p.cut.u1 > p.cut.u0 && p.cut.v1 > p.cut.v0, p.name + ": a piece of the picture");
        // upright and not mirrored: seen from where it faces, the picture's top is up and its right on the right
        near(p.tl.distanceTo(p.tr), p.w, 0.01, p.name + ": as wide as its print");
        near(p.tl.distanceTo(p.bl), p.h, 0.01, p.name + ": and as high");
        ok(p.tl.y > p.bl.y + p.h * 0.99, p.name + ": upright");
        const normal = p.tr.clone().sub(p.tl).cross(p.tl.clone().sub(p.bl)).normalize();
        near(normal.dot(p.facing), 1, 1e-6, p.name + ": not mirrored");
    });
    prints.forEach((a, i) => prints.slice(i + 1).forEach((b) => {
        if (a.name === b.name) return eq(a.cut, b.cut, a.name + ": the same piece both times");
        ok(a.cut.u1 <= b.cut.u0 || b.cut.u1 <= a.cut.u0 || a.cut.v1 <= b.cut.v0 || b.cut.v1 <= a.cut.v0, a.name + " and " + b.name + " are different pieces");
    }));
    // (the pieces are what they should be: the Perl book's spine is light blue, the last one of the set dark red)
    const canvas = document.createElement("canvas");
    canvas.width = picture.naturalWidth;
    canvas.height = picture.naturalHeight;
    canvas.getContext("2d").drawImage(picture, 0, 0);
    const px = (p, x, y) => [...canvas.getContext("2d").getImageData(
        Math.floor(canvas.width * (p.cut.u0 + (p.cut.u1 - p.cut.u0) * x)), Math.floor(canvas.height * (1 - p.cut.v1 + (p.cut.v1 - p.cut.v0) * y)), 1, 1).data];
    const blue = px(one("perl"), 0.5, 0.9), red = px(one("crows"), 0.08, 0.38), white = px(one("headfirst"), 0.85, 0.5);
    ok(blue[2] > 150 && blue[2] > blue[0] + 80, "the Perl book's spine is blue: " + blue);
    ok(red[0] > 80 && red[0] > red[1] + 40 && red[0] > red[2] + 40, "the set's last spine is red: " + red);
    ok(white[0] > 150 && white[1] > 150 && white[2] > 130, "the last book of the row has a white spine: " + white);

    // lower down: fourteen programming books in a row, spines to the front
    const ROW = ["c", "cpp", "dylan", "java", "mler", "ml", "miranda", "perl", "python", "modula", "scheme", "squeak", "pi", "headfirst"];
    const SET = ["thrones", "kings", "swords1", "swords2", "crows"];
    eq(prints.map((p) => p.name).sort(), ROW.concat(SET, ["headcover", "cback", "box", "box"]).sort(), "the prints");
    const row = ROW.map(one), set = SET.map(one), sides = named("box");
    const box = boxOf(shelf);
    const floorOf = (p) => p.at.y - p.h / 2;
    const rowFloor = floorOf(row[0]);
    row.forEach((p, i, all) => {
        near(floorOf(p), rowFloor, 0.01, p.name + ": stands on the same board as the others");
        near(p.facing.z, 1, 1e-6, p.name + ": faces the front of the room");
        ok(p.at.x - p.w / 2 > box.min.x && p.at.x + p.w / 2 < box.max.x, p.name + ": between the posts");
        if (i) ok(p.at.x - p.w / 2 >= all[i - 1].at.x + all[i - 1].w / 2, p.name + ": right of " + all[i - 1].name);
    });
    row.forEach((p, i) => {
        ok(p.h > 20 * CM && p.h < 25 * CM, p.name + ": as high as a book: " + p.h / CM);
        ok(p.w > 1 * CM && p.w < 5 * CM, p.name + ": a spine's width: " + p.w / CM);
        near(p.w / p.h, (p.cut.u1 - p.cut.u0) * picture.naturalWidth / ((p.cut.v1 - p.cut.v0) * picture.naturalHeight), 0.005, p.name + ": its print is not stretched");
        if (i) ok(p.at.x - p.w / 2 - (row[i - 1].at.x + row[i - 1].w / 2) < 0.3 * CM, p.name + ": next to " + row[i - 1].name);
    });
    ok(new Set(row.map((p) => Math.round(p.h))).size > 6, "not all of one height");
    // the last one's right side is in sight, and its front cover is on it
    const last = row[13], cover = one("headcover");
    near(cover.facing.x, 1, 1e-6, "the cover of the last book faces right, where no book stands");
    near(cover.h, last.h, 0.01, "as high as the book");
    near(floorOf(cover), rowFloor, 0.01, "on the same board");
    ok(cover.at.x > last.at.x + last.w / 2 && cover.at.x < last.at.x + last.w / 2 + 0.1 * CM, "on the book's right side");
    near(cover.at.z + cover.w / 2, last.at.z, 0.1 * CM, "from its spine back");
    near(cover.w / cover.h, 294 / 340, 0.005, "in the proportions of its picture: " + cover.w / CM + " cm deep");
    ok(cover.at.z - cover.w / 2 > box.min.z + 2 * CM, "the book is not deeper than the board");
    const title = px(cover, 0.06, 0.04);
    ok(title[2] > title[1] + 40 && title[2] > 100, "the cover's top band is purple: " + title);
    M.applyPose({ target: cover.at, theta: 1.0, phi: 1.45, radius: 1500 });
    M.markView("custom");
    M.render();
    const look = new M.THREE.Raycaster(M.camera.position, cover.at.clone().sub(M.camera.position).normalize());
    ok(look.intersectObjects(Object.keys(M.parts).map((name) => M.parts[name]), true)[0].object === books, "seen from the desk's side, the cover is what is there");
    // and so is the first one's left side, which has its back cover
    const first = row[0], back = one("cback");
    near(back.facing.x, -1, 1e-6, "the back cover of the first book faces left, where no book stands");
    near(back.h, first.h, 0.01, "as high as the book");
    near(floorOf(back), rowFloor, 0.01, "on the same board");
    ok(back.at.x < first.at.x - first.w / 2 && back.at.x > first.at.x - first.w / 2 - 0.1 * CM, "on the book's left side");
    near(back.at.z + back.w / 2, first.at.z, 0.1 * CM, "from its spine back");
    near(back.w / back.h, 330 / 436, 0.005, "in the proportions of its picture: " + back.w / CM + " cm deep");
    ok(back.at.z - back.w / 2 > box.min.z + 2 * CM, "the book is not deeper than the board");
    ok(back.at.x - 2 * CM > box.min.x, "clear of the shelves' post");
    const paper = px(back, 0.1, 0.5);
    // (its lettering is thin: the bluest of a line across the title)
    let name = paper;
    for (let x = 0.3; x < 0.7; x += 0.005) {
        const dot = px(back, x, 0.085);
        if (dot[2] - dot[0] > name[2] - name[0]) name = dot;
    }
    ok(paper[0] > 215 && paper[1] > 210 && paper[2] > 190, "the back cover is off-white: " + paper);
    ok(name[2] > name[0] + 60, "with the book's name in blue at its top: " + name);
    ok(row[13].at.x + row[13].w / 2 < boxOf(shelf).getCenter(vec(0, 0, 0)).x, "the row ends short of the middle of the board, clear of the plant on it");

    // top board: the set in its slipcase
    const setFloor = floorOf(set[0]);
    ok(setFloor > rowFloor + 70 * CM, "two boards further up: " + (setFloor - rowFloor) / CM);
    ok(set[0].at.y + set[0].h / 2 < box.max.y - 10 * CM, "under the top of the shelves");
    set.forEach((p, i) => {
        near(floorOf(p), setFloor, 0.01, p.name + ": on the same board");
        near(p.h, set[0].h, 0.01, p.name + ": as high as the others of the set");
        near(p.facing.z, 1, 1e-6, p.name + ": its spine faces the front of the room");
        if (i) near(p.at.x - p.w / 2, set[i - 1].at.x + set[i - 1].w / 2, 0.1 * CM, p.name + ": against " + set[i - 1].name);
    });
    sides.sort((a, b) => a.at.x - b.at.x);
    eq(sides.map((p) => Math.round(p.facing.x)), [-1, 1], "the slipcase has its cover on both sides, each facing out");
    ok(sides[0].at.x < set[0].at.x - set[0].w / 2 && sides[0].at.x > set[0].at.x - set[0].w / 2 - 0.5 * CM, "the left one just outside the first book");
    ok(sides[1].at.x > set[4].at.x + set[4].w / 2 && sides[1].at.x < set[4].at.x + set[4].w / 2 + 0.5 * CM, "the right one just outside the last");
    sides.forEach((p) => {
        ok(p.h > set[0].h && p.h < set[0].h + 1 * CM, "the slipcase is just higher than its books");
        ok(p.at.z + p.w / 2 >= set[0].at.z, "and they stand inside it");
        ok(floorOf(p) < setFloor && floorOf(p) > setFloor - 0.5 * CM, "on its bottom");
    });

    // seen from in front of the shelves: the prints are what is there
    const ray = new M.THREE.Raycaster();
    [row[13], set[2], row[7], row[10]].forEach((p) => {
        M.applyPose({ target: p.at, theta: 0.2, phi: 1.45, radius: 1500 });
        M.markView("custom");
        M.render();
        ok(inWindow(M.toScreen(p.at)), p.name + ": in the window");
        ray.set(M.camera.position, p.at.clone().sub(M.camera.position).normalize());
        const first = ray.intersectObjects(Object.keys(M.parts).map((name) => M.parts[name]), true)[0];
        ok(first.object === books, p.name + ": its print is what is seen there");
        near(first.point.distanceTo(p.at), 0, 1, p.name + ": at its middle");
        eq(M.hitAt(M.toScreen(p.at).x, M.toScreen(p.at).y), { part: "shelf", code: null }, p.name + ": part of the shelves");
    });
    // the slipcase's right side, from the desk's side
    M.applyPose({ target: sides[1].at, theta: 0.6, phi: 1.45, radius: 1500 });
    M.render();
    ray.set(M.camera.position, sides[1].at.clone().sub(M.camera.position).normalize());
    ok(ray.intersectObjects([shelf], true)[0].object === books, "the set's cover is seen on the side of its slipcase");
});

test("scenery: the Sky Tower of Auckland stands in metal on the top board, left of the boxed set", async () => {
    const M = w.Monitor3D;
    const CM = 28; // (model units to the centimetre)
    const shelf = M.parts.shelf, u = shelf.userData, tower = u.skyTower;
    ok(tower && tower.parent === shelf, "it is one of the things on the shelves");
    const { body, frame, plaque, text } = tower.userData;
    const all = boxOf(tower), foot = boxOf(plaque), shelves = boxOf(shelf), name = boxOf(text);

    // where: on the board the set stands on, between the hanging plant and the set
    const place = (p) => shelf.localToWorld(p.at.clone());
    const sides = u.prints.filter((p) => p.name === "box").sort((a, b) => a.at.x - b.at.x);
    const box = place(sides[0]), boxFloor = box.y - sides[0].h / 2;
    near(all.min.y, boxFloor, 0.1, "on the same board as the Game of Thrones books");
    near(foot.min.y, all.min.y, 0.01, "standing on its plaque");
    ok(all.max.x < box.x - 1 * CM, "left of the books, clear of them: " + (box.x - all.max.x) / CM);
    ok(all.max.x > box.x - 8 * CM, "right beside them");
    ok(all.min.z > shelves.min.z + 2 * CM, "clear of the wall");
    ok(all.max.z <= box.z + sides[0].w / 2 + 0.01, "no further out than the books");
    const leaves = u.leaves.geometry.attributes.position, vine = vec(0, 0, 0);
    let right = -Infinity;
    for (let i = 0; i < leaves.count; i++) {
        u.leaves.localToWorld(vine.fromBufferAttribute(leaves, i));
        if (vine.y > boxFloor) right = Math.max(right, vine.x);
    }
    ok(right > shelves.min.x && right < all.min.x, "clear of the hanging plant: " + (all.min.x - right) / CM);

    // what it is like: a slender tower, higher than the books, under the top of the shelves
    near(all.max.y - all.min.y, 29 * CM, 0.1 * CM, "its height");
    ok(all.max.y > box.y + sides[0].h / 2 + 5 * CM && all.max.y < shelves.max.y - 2 * CM, "higher than the books, under the top rail");
    near(foot.max.x - foot.min.x, 11.3 * CM, 0.1 * CM, "the plaque's width");
    const round = boxOf(body);
    ok(round.max.x - round.min.x < (foot.max.x - foot.min.x) / 2, "the tower is much narrower than its plaque");
    near(round.max.x + round.min.x, foot.max.x + foot.min.x, 0.1, "and stands in the middle of it");
    const at = body.geometry.attributes.position;
    const widest = (y0, y1) => {
        let r = 0;
        for (let i = 0; i < at.count; i++) if (at.getY(i) >= y0 && at.getY(i) <= y1) r = Math.max(r, Math.hypot(at.getX(i), at.getZ(i)));
        return r;
    };
    ok(widest(900, 960) > 2 * widest(400, 700), "its decks are far wider than its shaft");
    ok(widest(1300, 1478) < widest(400, 700) / 3, "and its mast is far thinner");
    [body, frame, plaque].forEach((mesh) => {
        ok(mesh.material.metalness > 0.7, "metal");
        ok(mesh.castShadow, "with a shadow");
        const pos = mesh.geometry.attributes.position.array, normal = mesh.geometry.attributes.normal.array;
        ok(pos.every(isFinite) && normal.every(isFinite), "a sound geometry");
    });

    // its name: on the plaque's front, facing the room
    ok(name.min.x >= foot.min.x && name.max.x <= foot.max.x && name.min.y > foot.min.y && name.max.y < foot.max.y, "the name is on the plaque");
    const facing = vec(0, 0, 1).transformDirection(text.matrixWorld);
    ok(facing.z > 0.95 && facing.y > 0, "facing the room, leaning back a little");
    const canvas = text.material.map.image, ctx = canvas.getContext("2d");
    const ink = ctx.getImageData(canvas.width * 0.1, canvas.height * 0.3, canvas.width * 0.8, canvas.height * 0.4).data;
    let inked = 0;
    for (let i = 3; i < ink.length; i += 4) if (ink[i] > 128) inked++;
    ok(inked / (ink.length / 4) > 0.08, "something is written there: " + inked / (ink.length / 4));

    // seen from the room, it is what is there, and it belongs to the shelves
    const middle = name.getCenter(vec(0, 0, 0));
    M.applyPose({ target: middle, theta: 0.2, phi: 1.4, radius: 900 });
    M.markView("custom");
    M.render();
    const ray = new M.THREE.Raycaster(M.camera.position, middle.clone().sub(M.camera.position).normalize());
    const hit = ray.intersectObjects(Object.keys(M.parts).map((part) => M.parts[part]), true)[0];
    ok(hit.object === text || hit.object === plaque, "the plaque is in sight");
    const pt = M.toScreen(middle);
    eq(M.hitAt(pt.x, pt.y), { part: "shelf", code: null }, "part of the shelves");
});

test("scenery: the Barcelos rooster stands left of the Sky Tower, with \"Portugal\" on its base", async () => {
    const M = w.Monitor3D;
    const CM = 28; // (model units to the centimetre)
    const shelf = M.parts.shelf, u = shelf.userData, rooster = u.rooster;
    ok(rooster && rooster.parent === shelf, "it is one of the things on the shelves");
    const { body, tail, plain, base } = rooster.userData;
    const all = boxOf(rooster), foot = boxOf(base), tower = boxOf(u.skyTower), shelves = boxOf(shelf);

    // where: on the tower's board, between it and the hanging plant
    near(all.min.y, tower.min.y, 0.1, "on the same board as the tower");
    near(foot.min.y, all.min.y, 0.01, "standing on its base");
    ok(all.max.x < tower.min.x - 1 * CM, "left of the tower, clear of it: " + (tower.min.x - all.max.x) / CM);
    ok(all.max.x > tower.min.x - 8 * CM, "right beside it");
    ok(all.min.z > shelves.min.z + 2 * CM, "clear of the wall");
    ok(all.max.z <= tower.max.z + 1 * CM, "as far out as the tower");
    const leaves = u.leaves.geometry.attributes.position, vine = vec(0, 0, 0);
    let right = -Infinity;
    for (let i = 0; i < leaves.count; i++) {
        u.leaves.localToWorld(vine.fromBufferAttribute(leaves, i));
        if (vine.y > all.min.y) right = Math.max(right, vine.x);
    }
    ok(right > shelves.min.x && right < all.min.x - 1 * CM, "clear of the hanging plant: " + (all.min.x - right) / CM);

    // what it is like
    near(all.max.y - all.min.y, 24 * CM, 0.3 * CM, "its height");
    ok(all.max.y < tower.max.y, "lower than the tower");
    const bodyBox = boxOf(body), tailBox = boxOf(tail);
    ok(tailBox.min.x < bodyBox.min.x - 4 * CM && tailBox.max.x < bodyBox.max.x, "its tail is on the left, so it looks at the tower");
    ok(bodyBox.max.z - bodyBox.min.z > 1.3 * (tailBox.max.z - tailBox.min.z), "its body is round, its tail flat");
    ok(bodyBox.min.y < foot.max.y + 1 * CM && bodyBox.min.y > foot.min.y + 3 * CM, "the body is on top of the base");
    [body, tail, plain, base].forEach((mesh) => {
        ok(mesh.castShadow, "with a shadow");
        const pos = mesh.geometry.attributes.position.array, normal = mesh.geometry.attributes.normal.array;
        ok(pos.every(isFinite) && normal.every(isFinite), "a sound geometry");
    });
    // (a skin turned inside out would show the far side of it)
    [body, tail, plain].forEach((mesh) => {
        const at = mesh.geometry.attributes.position, a = vec(0, 0, 0), b = vec(0, 0, 0), c = vec(0, 0, 0);
        let volume = 0;
        for (let i = 0; i < at.count; i += 3) {
            a.fromBufferAttribute(at, i);
            volume += a.dot(b.fromBufferAttribute(at, i + 1).cross(c.fromBufferAttribute(at, i + 2))) / 6;
        }
        ok(volume > 0, "its faces face outwards");
    });

    // its paint: all the colours of the dots, on black
    const COLORS = { black: [21, 19, 19], white: [227, 231, 238], clay: [203, 74, 44], yellow: [239, 180, 0], blue: [61, 150, 216], pink: [239, 163, 195], red: [220, 28, 30] };
    const art = body.material.map.image, dots = art.getContext("2d").getImageData(0, 0, art.width, art.height).data;
    const seen = {};
    for (let i = 0; i < dots.length; i += 4) {
        for (const name in COLORS) if (COLORS[name].every((v, k) => Math.abs(v - dots[i + k]) < 4)) seen[name] = (seen[name] || 0) + 1;
    }
    Object.keys(COLORS).forEach((name) => ok(seen[name] / (dots.length / 4) > 0.005, name + " is on it: " + seen[name]));
    ok(tail.material === body.material, "the tail has the same paint");

    // the country's name: written in the middle of the base's skin, which is its front
    const canvas = base.material.map.image, W = canvas.width, H = canvas.height;
    const inked = (x0, x1) => {
        const px = canvas.getContext("2d").getImageData(W * x0, H * 0.4, W * (x1 - x0), H * 0.35).data;
        let n = 0;
        for (let i = 0; i < px.length; i += 4) if (px[i] > 240 && px[i + 1] > 240 && px[i + 2] > 240) n++;
        return n / (px.length / 4);
    };
    ok(inked(0.36, 0.64) > 0.1, "something is written on the front: " + inked(0.36, 0.64));
    eq([inked(0, 0.3), inked(0.7, 1)], [0, 0], "and nowhere else");
    // (the word itself: the same one written afresh, in the same letters, covers the same spots)
    const matches = (word) => {
        const copy = w.document.createElement("canvas"), ctx = copy.getContext("2d");
        copy.width = W;
        copy.height = H;
        const own = canvas.getContext("2d");
        ctx.setTransform(own.getTransform());
        ctx.font = own.font;
        ctx.textAlign = "center";
        ctx.fillStyle = "#ffffff";
        ctx.fillText(word, 57.5 * Math.PI, 76, 112);
        const a = ctx.getImageData(0, 0, W, H).data, b = own.getImageData(0, 0, W, H).data;
        let both = 0, either = 0;
        for (let i = 0; i < a.length; i += 4) {
            const there = a[i + 3] > 128, here = b[i] > 150;
            if (there && here) both++;
            if (there || (here && b[i + 2] > 150)) either++;
        }
        return both / either;
    };
    ok(matches("Portugal") > 0.95, "it says Portugal: " + matches("Portugal"));
    ok(matches("Barcelos") < 0.8, "and no other word: " + matches("Barcelos"));

    // seen from the room, the name is what is there, and it belongs to the shelves
    const middle = rooster.localToWorld(vec(0, 45, 57));
    M.applyPose({ target: middle, theta: 0.2, phi: 1.4, radius: 900 });
    M.markView("custom");
    M.render();
    const ray = new M.THREE.Raycaster(M.camera.position, middle.clone().sub(M.camera.position).normalize());
    const hit = ray.intersectObjects(Object.keys(M.parts).map((part) => M.parts[part]), true)[0];
    ok(hit.object === base, "the base is in sight");
    near(hit.uv.x, 0.5, 0.05, "with the middle of the name to the front");
    ok(hit.uv.y > 0.3 && hit.uv.y < 0.6, "at its height: " + hit.uv.y);
    const pt = M.toScreen(middle);
    eq(M.hitAt(pt.x, pt.y), { part: "shelf", code: null }, "part of the shelves");
});


// ---------------------------------------------------------------------- medal

/** A move of the pointer with its button down, wherever it is (what a held thing follows). */
const heldMove = (pt) => w.document.dispatchEvent(new w.PointerEvent("pointermove", {
    bubbles: true, cancelable: true, pointerId: 1, pointerType: "mouse", isPrimary: true, button: -1, buttons: 1, clientX: pt.x, clientY: pt.y,
}));

test("medal: pulled aside it swings from its peg, knocks on the wall at every pass, and comes to rest still hanging", async () => {
    const M = w.Monitor3D, D = w.Medal, S = w.Speaker;
    const CM = 28; // (model units to the centimetre)
    const stage = w.document.getElementById("stage3d");
    const shadows = M.webgl.shadowMap;
    const u = M.parts.medal.userData;
    M.setView("medal");
    M.render();
    const peg = M.parts.medal.getWorldPosition(vec(0, 0, 0));
    const middle = () => {
        M.scene.updateMatrixWorld();
        return u.plate.getWorldPosition(vec(0, 0, 0));
    };
    const front = () => {
        M.scene.updateMatrixWorld();
        return u.face.getWorldPosition(vec(0, 0, 0));
    };
    const rest = middle(), LENGTH = peg.y - rest.y;
    near(LENGTH / CM, 21.5, 0.01, "it hangs 21.5 cm under its peg");
    near(D.LENGTH * 100, LENGTH / CM, 0.01, "which is the pendulum Medal works out");
    near(rest.x, peg.x, 1e-6, "straight down");
    eq([D.angle, D.speed, D.held, D.swinging()], [0, 0, false, false], "still");
    const pegBox = boxOf(u.peg);
    /** Where the pointer has to be for the medal to hang at an angle (it is held by the middle of its face). */
    const z = front().z;
    const where = (angle) => M.toScreen(vec(peg.x + LENGTH * Math.sin(angle), peg.y - LENGTH * Math.cos(angle), z));
    /** It still hangs: as far from its peg as ever, the ribbon still on the peg, the peg where it was. */
    const hangs = (what) => {
        const at = middle();
        near(Math.hypot(at.x - peg.x, at.y - peg.y) / CM, 21.5, 0.01, what + ": as far under its peg as ever");
        near(at.z, rest.z, 1e-6, what + ": as near to the wall");
        near(Math.atan2(at.x - peg.x, peg.y - at.y), D.angle, 1e-6, what + ": at the angle Medal says");
        near(u.hang.rotation.z, D.angle, 1e-9, what + ": (turned around the peg)");
        const cloth = boxOf(u.ribbon);
        ok(cloth.min.x < peg.x + 0.5 * CM && cloth.max.x > peg.x - 0.5 * CM && cloth.max.y > peg.y - 0.5 * CM && cloth.max.y < peg.y + 3 * CM, what + ": the ribbon is on the peg");
        eq(boxOf(u.peg), pegBox, what + ": the peg has not moved");
    };

    // the pointer shows that it can be taken
    const pt = M.toScreen(front());
    eq(M.hitAt(pt.x, pt.y), { part: "medal", code: null });
    pointerAt("pointermove", pt);
    ok(stage.classList.contains("is-over-medal"), "over the medal");
    const ribbonAt = M.toScreen(vec(peg.x, peg.y - 8 * CM, z));
    pointerAt("pointermove", ribbonAt);
    ok(stage.classList.contains("is-over-medal"), "over its ribbon");
    pointerAt("pointermove", M.toScreen(vec(peg.x + 12 * CM, peg.y - 8 * CM, rest.z)));
    ok(!stage.classList.contains("is-over-medal"), "not over the wall beside it");

    // taken by its face, and pulled to the right
    pointerAt("pointerdown", pt);
    eq([D.held, D.angle], [true, 0], "in the hand, where it hung");
    ok(stage.classList.contains("is-holding-medal"), "held");
    eq(sound.made.length, 1, "taking it is what lets the page sound");
    const ctx = sound.made[0];
    eq(ctx.sources.length, 0, "but nothing is heard yet");
    shadows.needsUpdate = false;
    M.needsRender = false;
    heldMove(where(0.7));
    near(D.angle, 0.7, 0.01, "pulled aside as far as the pointer went around the peg");
    ok(middle().x > rest.x + 12 * CM && middle().y > rest.y + 4 * CM, "to the right, and so a little up");
    hangs("pulled to the right");
    ok(M.needsRender && shadows.needsUpdate, "the scene is drawn again, with its shadow");
    const camera = pose();
    heldMove(where(0.3));
    near(D.angle, 0.3, 0.01, "it follows the pointer back");
    eq(pose(), camera, "and the camera stays where it is");
    heldMove(where(-0.4));
    near(D.angle, -0.4, 0.01, "to the left");
    hangs("pulled to the left");
    heldMove(where(1.5));
    eq(D.angle, D.REACH, "no further than its ribbon lets it");
    heldMove(M.toScreen(vec(peg.x + 3 * CM, peg.y + 15 * CM, z)));
    eq(D.angle, D.REACH, "nor over its peg");
    hangs("at the end of its reach");
    heldMove(where(0.48));
    D.pass(500);
    near(D.angle, 0.48, 0.01, "in the hand it does not swing");
    eq([D.speed, D.knocks, ctx.sources.length], [0, 0, 0], "nor knock");

    // let go: it swings, to both sides, less and less
    pointerAt("pointerup", where(0.48));
    eq([D.held, D.swinging()], [false, true], "let go");
    ok(!stage.classList.contains("is-holding-medal"));
    const from = D.angle;
    const turns = []; // how far aside it was each time it turned back
    const heard = []; // when each knock came (ms)
    let last = D.angle, rising = false, ms = 0;
    for (; ms < 30000 && D.swinging(); ms += 5) {
        const knocks = D.knocks;
        D.pass(5);
        if (D.knocks > knocks) {
            heard.push(ms);
            ok(Math.abs(D.angle) < 0.05, "it knocks as it passes the middle: " + D.angle);
        }
        if ((D.angle > last) !== rising) {
            turns.push(last);
            rising = !rising;
        }
        last = D.angle;
        if (ms % 250 === 0) hangs("swinging, after " + ms + " ms");
    }
    eq(D.hits, 0, "a swing this wide does not get as far as the map's frame");
    ok(turns.length > 8, "it goes to and fro many times: " + turns.length);
    turns.forEach((turn, i) => {
        if (!i) return;
        ok(turn * turns[i - 1] < 0, "from one side to the other (" + i + ")");
        ok(Math.abs(turn) < Math.abs(turns[i - 1]), "less far each time (" + i + "): " + turn);
    });
    ok(Math.abs(turns[0]) < Math.abs(from) && Math.abs(turns[0]) > 0.4 * Math.abs(from), "the first swing gets most of the way up the other side: " + turns[0]);
    // as fast as a pendulum of that length: 0.93 s there and back for small swings, a little more for wide ones
    const small = 2 * Math.PI * Math.sqrt(D.LENGTH / D.GRAVITY) * 1000;
    near(small, 930, 5, "(the pendulum's own time)");
    ok(heard[0] > small / 4 && heard[0] < small / 4 * 1.4, "the first pass through the middle comes after a good quarter of that: " + heard[0]);
    const gap = heard[heard.length - 1] - heard[heard.length - 2];
    near(gap, small / 2, 25, "and the last ones, small, half of it apart: " + gap);
    // and at rest, hanging straight as before
    ok(ms > 3000 && ms < 15000, "it takes some seconds to come to rest: " + ms);
    eq([D.angle, D.speed, D.swinging()], [0, 0, false], "still again");
    near(middle().distanceTo(rest), 0, 1e-6, "where it hung before");
    hangs("at rest");

    // the knocks: one for every pass, softer and softer, with nothing fetched for them
    eq(sound.asked.length, 0, "no file is asked for");
    eq(sound.made.length, 1, "one audio context");
    ok(D.knocks > 6 && D.knocks === heard.length, "a knock at every pass that is fast enough: " + D.knocks);
    eq(ctx.sources.length, D.knocks, "each of them heard");
    const louds = ctx.sources.map((source) => source.to[0].gain.value);
    ctx.sources.forEach((source, i) => {
        ok(source.buffer === D.clink && !source.loop, "the medal's knock, once (" + i + ")");
        eq(source.started, { when: 0, offset: 0 }, "at once");
        ok(source.to[0].to[0] === S.out && S.out.to[0] === ctx.destination, "out through the page's audio context");
        ok(louds[i] > 0 && louds[i] <= D.VOLUME, "no louder than a knock gets: " + louds[i]);
        if (i) ok(louds[i] < louds[i - 1], "softer than the one before (" + i + ")");
        eq(source.playbackRate.value, i % 2 ? 0.94 : 1, "a little lower from one side than from the other");
    });
    ok(louds[0] > 0.4 * D.VOLUME && louds[louds.length - 1] < 0.1 * D.VOLUME, "from a loud one down to a faint one: " + louds[0] + " … " + louds[louds.length - 1]);
    // (the slowest passes, at the end, were not heard at all)
    ok(ms - heard[heard.length - 1] > small, "the last swings are silent");

    // the knock itself: short, worked out here, as loud as 1 at most and silent at its end
    const samples = D.ring(44100);
    eq(samples.length, Math.round(D.RING.seconds * 44100));
    let peak = 0, early = 0, late = 0;
    samples.forEach((v, i) => {
        peak = Math.max(peak, Math.abs(v));
        if (i < 0.02 * 44100) early = Math.max(early, Math.abs(v));
        if (i > 0.15 * 44100) late = Math.max(late, Math.abs(v));
    });
    near(peak, 1, 1e-6, "as loud as it gets is 1");
    near(early, 1, 1e-6, "at once");
    ok(late < 0.05, "and it is over in a moment: " + late);
    eq(samples[samples.length - 1], 0, "ending in silence");
    eq(ctx.sources[0].buffer.getChannelData(0).length, D.ring(ctx.sampleRate).length, "(made for the context it sounds in)");

    // the loop is what makes time go by
    pointerAt("pointerdown", pt);
    heldMove(where(0.5));
    M.dangle(5000);
    near(D.angle, 0.5, 0.01, "(in the hand no frame moves it)");
    pointerAt("pointerup", where(0.5));
    M.needsRender = shadows.needsUpdate = false;
    M.dangle(5016);
    ok(D.angle < 0.5 && D.angle > 0.45 && D.speed < 0, "a frame later it is on its way down: " + D.angle);
    hangs("in the loop");
    ok(M.needsRender && shadows.needsUpdate, "and the scene is drawn again");
    M.dangle(65016);
    ok(D.swinging() && Math.abs(D.angle) < 0.5, "a frame that took too long counts as a short one");

    // a double click on it still zooms in on it, and taking it twice has moved nothing
    D.reset();
    M.setView("room");
    dblclickAt(pointOn("medal"));
    eq(M.view, "medal");
    eq([D.angle, D.held], [0, false]);

    // the CSS monitor has no medal: one left swinging is put to rest
    pointerAt("pointerdown", M.toScreen(front()));
    heldMove(where(0.6));
    pointerAt("pointerup", where(0.6));
    ok(D.swinging());
    try {
        await setViewport(600);
        eq([D.angle, D.speed, D.swinging()], [0, 0, false], "at rest without the 3D scene");
    } finally {
        await setViewport(1000);
    }
});

// -------------------------------------------------------------------- drawers

/** The desk's drawers: the groups that slide (0 = the upper one), each with `userData.front`, `.inside` and `.room`. */
const drawers = () => w.Monitor3D.parts.desk.userData.drawers;
/** Looks at the drawers from in front of the desk and from above, near enough to see into an open one. */
const overDrawers = () => {
    const M = w.Monitor3D;
    M.scene.updateMatrixWorld();
    const front = boxOf(drawers()[0].userData.front), low = boxOf(drawers()[1].userData.front);
    M.applyPose({ target: vec((front.min.x + front.max.x) / 2, low.min.y, front.max.z + 500), theta: 0.35, phi: 0.75, radius: 2600 });
    M.render();
};
/** A scene point on the face of a drawer's front, beside its handle (`out` = so far in front of where it is now). */
const drawerSpot = (drawer, out) => {
    w.Monitor3D.scene.updateMatrixWorld();
    const b = boxOf(drawers()[drawer].userData.front);
    return vec(b.max.x - 70, (b.min.y + b.max.y) / 2, b.max.z + (out || 0));
};
const drawerPoint = (drawer, out) => w.Monitor3D.toScreen(drawerSpot(drawer, out));
/** A click on a drawer, where its front is now. */
const clickDrawer = (drawer) => {
    const pt = drawerPoint(drawer);
    eq(w.Monitor3D.drawerAt(pt.x, pt.y), drawer, "drawer " + drawer + " is what is drawn there");
    pointerAt("pointerdown", pt);
    pointerAt("pointerup", pt);
    return pt;
};

test("drawers: the unit under the desk has two drawers, shut, each a front with its handle and a tray with things in it", () => {
    const M = w.Monitor3D, D = w.Drawers;
    M.scene.updateMatrixWorld();
    const desk = boxOf(M.parts.desk);
    const two = drawers();
    eq([two.length, D.COUNT], [2, 2]);
    eq([D.open, D.held, D.sliding()], [[0, 0], -1, false], "both shut and still");
    eq(two.map((drawer) => [drawer.userData.index, drawer.position.z]), [[0, 0], [1, 0]]);
    const fronts = two.map((drawer) => boxOf(drawer.userData.front));
    const whole = two.map((drawer) => boxOf(drawer));
    const trays = two.map((drawer) => boxOf(drawer.userData.inside));

    // one over the other, under the right half of the desk top, behind its front edge
    ok(fronts[0].min.y > fronts[1].max.y, "the upper one is over the lower one");
    near(fronts[0].min.x, fronts[1].min.x, 1e-6);
    near(fronts[0].max.x, fronts[1].max.x, 1e-6);
    ok(fronts[0].max.y < desk.max.y - 60 && fronts[0].max.y > desk.max.y - 120, "right under the desk top");
    ok(fronts[0].min.x > (desk.min.x + desk.max.x) / 2 && fronts[0].max.x < desk.max.x, "under its right half");
    two.forEach((drawer, i) => {
        const front = fronts[i], tray = trays[i], room = drawer.userData.room;
        ok(whole[i].max.z < desk.max.z, i + ": shut, even its handle is under the desk top");
        ok(whole[i].max.z > front.max.z + 30, i + ": the handle stands out from the front");
        // the tray: behind the front, as wide as it nearly, much deeper than high, inside the desk
        ok(tray.max.z <= front.min.z + 1e-6 && tray.max.z > front.min.z - 5, i + ": the tray starts at the back of the front");
        ok(tray.min.x > front.min.x && tray.max.x < front.max.x, i + ": and is narrower than it");
        ok(tray.max.x - tray.min.x > 0.9 * (front.max.x - front.min.x), i + ": a little");
        ok(tray.max.z - tray.min.z > 1000 && tray.min.z > desk.min.z, i + ": it goes far back under the desk");
        ok(tray.min.y >= front.min.y && tray.max.y <= front.max.y, i + ": no higher than its front");
        ok(M.DRAWER_TRAVEL < 0.75 * (tray.max.z - tray.min.z), i + ": it comes out less far than it is deep, so it stays in the desk");
        ok(room.w > 700 && room.d > 1000 && room.floor > tray.min.y && room.floor < tray.min.y + 20, i + ": the room in it");
        // every mesh of it says which drawer it is
        let meshes = 0;
        drawer.traverse((o) => {
            if (!o.isMesh) return;
            meshes++;
            eq(o.userData.drawer, i, i + ": a mesh of this drawer");
            ok(o.castShadow, i + ": it casts a shadow: " + (o.parent.name || o.name));
        });
        ok(meshes >= 6, i + ": front, bar, bow, two posts, tray: " + meshes);
    });
    ok(trays[1].max.y < trays[0].min.y, "what is in the lower one stays under the upper one's tray");
    let others = 0;
    M.parts.desk.traverse((o) => {
        if (o.isMesh && o.userData.drawer === undefined) others++;
    });
    ok(others > 10, "the rest of the desk is no drawer: " + others);

    // things lie in them: looking straight down into each, some of its floor is bare and
    // on some of it there is something, all of it of the drawer and none higher than its front
    const ray = new M.THREE.Raycaster();
    two.forEach((drawer, i) => {
        const room = drawer.userData.room, front = fronts[i];
        const x0 = (front.min.x + front.max.x) / 2 - room.w / 2, z1 = front.min.z;
        let bare = 0, laden = 0, highest = 0;
        for (let a = 0.5; a < 20; a++) {
            for (let b = 0.5; b < 20; b++) {
                ray.set(vec(x0 + room.w * a / 20, front.max.y - 1, z1 - 700 * b / 20), vec(0, -1, 0));
                const hit = ray.intersectObject(drawer, true)[0];
                ok(hit && (hit.object === drawer.userData.inside || w.Stuff.THINGS[hit.object.userData.thing].drawer === i), i + ": the tray or a thing in it is under every place of it");
                const up = hit.point.y - room.floor;
                ok(up > -1e-6, i + ": nothing under its floor: " + up);
                highest = Math.max(highest, up);
                if (up < 0.5) bare++;
                else laden++;
            }
        }
        ok(laden > 50 && bare > 20, i + ": things lie in it, with room to spare: " + laden + " / " + bare);
        ok(highest > 30 && room.floor + highest < front.max.y, i + ": the highest of them under the top of its front: " + highest);
        // of several colours (the tray's own grey is one)
        const colors = new Set();
        drawer.userData.tray.children.forEach((thing) => {
            const color = thing.userData.body.geometry.attributes.color;
            for (let v = 0; v < color.count; v += 3) colors.add([color.getX(v), color.getY(v), color.getZ(v)].map((c) => c.toFixed(3)).join());
        });
        ok(colors.size >= 6, i + ": of several colours: " + colors.size);
    });
});

test("drawers: a click on a drawer slides it open, another one slides it shut", () => {
    const M = w.Monitor3D, D = w.Drawers;
    const stage = w.document.getElementById("stage3d");
    const shadows = M.webgl.shadowMap;
    const TRAVEL = M.DRAWER_TRAVEL;
    overDrawers();
    const desk = boxOf(M.parts.desk);
    const [upper, lower] = drawers();
    const shut = [upper, lower].map((drawer) => ({ front: boxOf(drawer.userData.front), tray: boxOf(drawer.userData.inside) }));
    /** Both are where Drawers says: so far out of the desk, all of each as one piece. */
    const follows = (what) => [upper, lower].forEach((drawer, i) => {
        M.scene.updateMatrixWorld();
        near(drawer.position.z, TRAVEL * D.open[i], 1e-9, what + ": drawer " + i + " is as far out as Drawers says");
        near(boxOf(drawer.userData.front).max.z - shut[i].front.max.z, TRAVEL * D.open[i], 1e-6, what + ": its front");
        near(boxOf(drawer.userData.inside).min.z - shut[i].tray.min.z, TRAVEL * D.open[i], 1e-6, what + ": and its tray with it");
        eq([drawer.position.x, drawer.position.y], [0, 0], what + ": straight out");
    });

    // the pointer shows that it can be opened
    const pt = drawerPoint(0);
    eq(M.hitAt(pt.x, pt.y), { part: "desk", code: null }, "it is of the desk");
    eq([M.drawerAt(pt.x, pt.y), M.drawerAt(drawerPoint(1).x, drawerPoint(1).y)], [0, 1]);
    pointerAt("pointermove", pt);
    ok(stage.classList.contains("is-over-drawer"), "over the drawer");
    // (what shows the cursor is whatever of the stage lies under the pointer)
    const cursor = () => w.getComputedStyle(w.document.elementFromPoint(pt.x, pt.y)).cursor;
    eq(cursor(), "pointer");
    const top = M.toScreen(vec(shut[0].front.max.x - 200, desk.max.y, desk.max.z - 60));
    ok(M.hitAt(top.x, top.y), "(something of the scene is there)");
    eq(M.drawerAt(top.x, top.y), null, "what is on the desk top is no drawer");
    pointerAt("pointermove", top);
    ok(!stage.classList.contains("is-over-drawer"), "not over the desk top");
    ok(cursor() !== "pointer", "the cursor is the camera's again: " + cursor());

    // a click: the press does nothing yet, letting go sends it out
    const camera = pose();
    pointerAt("pointerdown", pt);
    eq([D.open, D.sliding(), D.held], [[0, 0], false, -1], "pressed: nothing yet");
    ok(stage.classList.contains("is-holding-drawer"));
    eq(cursor(), "grabbing");
    pointerAt("pointerup", pt);
    ok(!stage.classList.contains("is-holding-drawer"));
    ok(cursor() !== "grabbing");
    eq([D.goal(0), D.goal(1), D.sliding(), D.held], [1, null, true, -1], "clicked: the upper one is on its way out");
    eq(D.open, [0, 0], "which takes time");
    eq(pose(), camera, "the camera stays where it is");

    // it slides: gently off, fast in the middle, gently to a stop, in SLIDE ms
    const way = [];
    for (let ms = 0; ms < D.SLIDE; ms += 10) {
        shadows.needsUpdate = M.needsRender = false;
        D.pass(10);
        ok(D.open[0] > (way.length ? way[way.length - 1] : 0), "further out at every step: " + D.open[0]);
        ok(M.needsRender && shadows.needsUpdate, "the scene is drawn again, with its shadows");
        way.push(D.open[0]);
        if (way.length % 10 === 0) follows("after " + (ms + 10) + " ms");
    }
    eq(way.length, D.SLIDE / 10);
    eq([D.open, D.sliding(), D.goal(0)], [[1, 0], false, null], "all the way out after SLIDE ms, and still");
    const speeds = way.map((at, i) => at - (i ? way[i - 1] : 0));
    const fastest = Math.max(...speeds);
    ok(speeds[0] < 0.1 * fastest && speeds[speeds.length - 1] < 0.1 * fastest, "slow at both ends: " + speeds[0] + ", " + speeds[speeds.length - 1] + " of " + fastest);
    near(speeds.indexOf(fastest), speeds.length / 2, 2, "fastest half way");
    near(way[Math.round(way.length / 2) - 1], 0.5, 0.03, "half way out at half time");
    follows("open");
    D.pass(5000);
    eq([D.open, D.sliding()], [[1, 0], false], "it stays open");
    // out of the desk, and still held by it
    M.scene.updateMatrixWorld();
    const out = boxOf(upper.userData.front), tray = boxOf(upper.userData.inside);
    near(out.max.z - shut[0].front.max.z, TRAVEL, 1e-6, "its front came out by DRAWER_TRAVEL");
    ok(TRAVEL > 25 * 28, "more than 25 cm");
    ok(out.min.z > desk.max.z + 400, "well beyond the edge of the desk top: what is in it can be seen from above");
    ok(tray.min.z < shut[0].front.min.z - 300, "its back end is still deep in the desk");
    eq(boxOf(lower.userData.front), shut[1].front, "the lower one has not moved");

    // its bare floor is the drawer too: seen from above, and a click on it shuts the drawer
    const room = upper.userData.room;
    const inside = M.toScreen(vec((out.min.x + out.max.x) / 2 + room.w * 0.2, room.floor, out.min.z - 300));
    eq(M.drawerAt(inside.x, inside.y), 0, "the inside of the open drawer is in sight");
    pointerAt("pointermove", inside);
    ok(stage.classList.contains("is-over-drawer"));
    pointerAt("pointerdown", inside);
    pointerAt("pointerup", inside);
    eq([D.goal(0), D.sliding()], [0, true], "clicked again: on its way in");
    D.pass(D.SLIDE / 2);
    near(D.open[0], 0.5, 1e-9, "half way in at half time");
    follows("going in");
    D.pass(D.SLIDE / 2);
    eq([D.open, D.sliding()], [[0, 0], false], "shut again");
    follows("shut");
    eq(boxOf(upper.userData.front), shut[0].front, "exactly where it was");

    // in one step or in many, it comes to the same
    clickDrawer(0);
    D.pass(137);
    const once = D.open[0];
    D.reset();
    clickDrawer(0);
    for (let i = 0; i < 137; i++) D.pass(1);
    near(D.open[0], once, 1e-9, "137 ms at once or one by one");
    ok(once > 0 && once < 0.2, "(just on its way)");

    // a click on one that is sliding sends it back, from where it is, in less time
    clickDrawer(0);
    eq(D.goal(0), 0, "it turns back");
    const from = D.open[0];
    D.pass(D.SLIDE * D.SHORT - 10);
    ok(D.sliding() && D.open[0] < from, "on its way back: " + D.open[0]);
    D.pass(11);
    eq([D.open, D.sliding()], [[0, 0], false], "shut after SHORT of SLIDE: a short way takes no less");
    // and one that is more out than in is shut by a click, a little out is opened
    D.take(0);
    D.moveTo(0, 0.8);
    D.release();
    clickDrawer(0);
    eq(D.goal(0), 0, "more out than in: shut");
    D.pass(D.SLIDE * 0.8 - 5);
    ok(D.sliding(), "the shorter way takes less time, in proportion");
    D.pass(6);
    eq([D.open, D.sliding()], [[0, 0], false]);
    D.take(0);
    D.moveTo(0, 0.3);
    D.release();
    clickDrawer(0);
    eq(D.goal(0), 1, "more in than out: opened");
    D.reset();

    // the lower one opens by itself, under the upper one; both can be open
    clickDrawer(1);
    eq([D.goal(0), D.goal(1)], [null, 1]);
    D.pass(D.SLIDE);
    eq(D.open, [0, 1]);
    follows("the lower one open");
    clickDrawer(0);
    D.pass(D.SLIDE / 2);
    near(D.open[0], 0.5, 1e-9);
    eq(D.open[1], 1, "the lower one stays open meanwhile");
    clickDrawer(1);
    D.pass(D.SLIDE);
    eq(D.open, [1, 0], "one out, the other in, at the same time");
    follows("the upper one open");

    // the right button is the camera's: it opens nothing
    D.reset();
    drag(stage, 0, 0, drawerPoint(1), 2);
    eq([D.open, D.sliding()], [[0, 0], false], "the right button opens nothing");
    ok(!stage.classList.contains("is-holding-drawer"));

    // the loop is what makes time go by
    clickDrawer(0);
    M.roll(7000);
    eq(D.open[0], 0, "(the first frame only starts the clock)");
    shadows.needsUpdate = M.needsRender = false;
    M.roll(7016);
    ok(D.open[0] > 0 && D.open[0] < 0.01, "a frame later it is on its way: " + D.open[0]);
    follows("in the loop");
    ok(M.needsRender && shadows.needsUpdate, "and the scene is drawn again");
    M.roll(67016);
    ok(D.sliding() && D.open[0] < 0.1, "a frame that took too long counts as a short one: " + D.open[0]);
    for (let now = 67032; D.sliding() && now < 70000; now += 16) M.roll(now);
    eq([D.open, D.sliding()], [[1, 0], false], "and frame by frame it gets there");
    // once it is still, nothing more is drawn
    shadows.needsUpdate = M.needsRender = false;
    M.roll(80000);
    ok(!M.needsRender && !shadows.needsUpdate, "a still drawer asks for no frame");
});

test("drawers: a drawer can be pulled out and pushed in by hand, and stays where it is let go", () => {
    const M = w.Monitor3D, D = w.Drawers;
    const stage = w.document.getElementById("stage3d");
    const shadows = M.webgl.shadowMap;
    const TRAVEL = M.DRAWER_TRAVEL;
    overDrawers();
    const [upper, lower] = drawers();
    const rest = boxOf(upper.userData.front);
    const frontAt = () => {
        M.scene.updateMatrixWorld();
        return boxOf(upper.userData.front).max.z - rest.max.z;
    };
    // it is taken by a spot of its front; `where(out)` = the pointer over the place that spot is at, so far out
    const spot = drawerSpot(0);
    const where = (out) => M.toScreen(vec(spot.x, spot.y, spot.z + out));
    const pt = where(0);
    const far = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
    ok(far(where(40), pt) > 2 * M.DRAWER_SLACK, "(40 units are well over the slack on the page)");

    // pressed, and the pointer hardly moved: still a click in the making
    const camera = pose();
    pointerAt("pointerdown", pt);
    heldMove({ x: pt.x + 2, y: pt.y + 1 });
    eq([D.held, D.open], [-1, [0, 0]], "within the slack nothing is pulled");
    // moved for good: taken where it is, and from then on it goes with the pointer
    shadows.needsUpdate = M.needsRender = false;
    heldMove(where(40));
    eq([D.held, D.open, D.sliding()], [0, [0, 0], false], "taken, where it was");
    ok(stage.classList.contains("is-holding-drawer"), "held");
    heldMove(where(40 + 300));
    near(D.open[0], 300 / TRAVEL, 1e-6, "pulled as far as the pointer went over it");
    near(frontAt(), 300, 1e-3, "its front came out that far: the spot it was taken by stays under the pointer");
    near(upper.position.z, 300, 1e-3);
    ok(M.needsRender && shadows.needsUpdate, "the scene is drawn again, with its shadows");
    eq(D.open[1], 0, "the other one stays");
    eq(lower.position.z, 0);
    heldMove(where(40 + 120));
    near(D.open[0], 120 / TRAVEL, 1e-6, "pushed back in");
    heldMove(where(40 + 610));
    near(frontAt(), 610, 1e-3, "and out again");
    D.pass(3000);
    near(D.open[0], 610 / TRAVEL, 1e-6, "in the hand it does not slide");
    // no further than its stop, and no further in than shut
    heldMove(where(40 + 2000));
    eq(D.open[0], 1, "it does not come out of the desk");
    near(frontAt(), TRAVEL, 1e-6);
    heldMove(where(40 - 700));
    eq(D.open[0], 0, "nor go into it further than shut");
    near(frontAt(), 0, 1e-9);
    heldMove(where(40 + 500));
    near(D.open[0], 500 / TRAVEL, 1e-6);
    eq(pose(), camera, "the camera has stayed where it is all along");

    // let go: it stays where it is, and letting go is no click
    pointerAt("pointerup", where(40 + 500));
    eq([D.held, D.sliding()], [-1, false], "let go");
    ok(!stage.classList.contains("is-holding-drawer"));
    near(D.open[0], 500 / TRAVEL, 1e-6, "where it was left");
    D.pass(3000);
    near(D.open[0], 500 / TRAVEL, 1e-6, "and there it stays");
    heldMove(where(40));
    near(D.open[0], 500 / TRAVEL, 1e-6, "the pointer moves it no more");

    // a click on it still does what a click does: more out than in, so it goes in
    clickDrawer(0);
    eq(D.goal(0), 0);
    // and one that is sliding can be caught: it stops in the hand, where it is
    D.pass(100);
    const caught = D.open[0];
    ok(caught > 0.3 && caught < 500 / TRAVEL, "on its way in: " + caught);
    const at = drawerPoint(0), level = drawerSpot(0);
    pointerAt("pointerdown", at);
    D.pass(50);
    ok(D.sliding() && D.open[0] < caught, "a press alone does not stop it");
    const then = D.open[0];
    // (the pointer goes 60 units further out over the level it pressed at)
    heldMove(M.toScreen(vec(level.x, level.y, level.z + 60)));
    eq([D.held, D.sliding()], [0, false], "caught");
    near(D.open[0], then, 1e-9, "where it was by then");
    heldMove(M.toScreen(vec(level.x, level.y, level.z + 160)));
    near(D.open[0], then + 100 / TRAVEL, 1e-6, "and from there it goes with the pointer");
    pointerAt("pointerup", M.toScreen(vec(level.x, level.y, level.z + 160)));
    eq([D.held, D.sliding()], [-1, false]);

    // a press that moved but was let go out of the page's sight (no button down any more) is no click either
    D.reset();
    pointerAt("pointerdown", pt);
    heldMove(where(40));
    heldMove(where(200));
    near(D.open[0], 160 / TRAVEL, 1e-6);
    w.document.dispatchEvent(new w.PointerEvent("pointermove", {
        bubbles: true, cancelable: true, pointerId: 1, pointerType: "mouse", isPrimary: true, button: -1, buttons: 0, clientX: pt.x, clientY: pt.y,
    }));
    eq([D.held, D.sliding()], [-1, false], "let go");
    near(D.open[0], 160 / TRAVEL, 1e-6, "where it was");
    ok(!stage.classList.contains("is-holding-drawer"));

    // Drawers by itself: what is no drawer, or not in the hand, is not moved
    D.reset();
    D.moveTo(0, 0.5);
    eq(D.open, [0, 0], "not in the hand: not moved");
    D.take(1);
    D.moveTo(0, 0.5);
    eq(D.open, [0, 0], "nor is the one that is not held");
    D.moveTo(1, NaN);
    D.moveTo(1, 0.25);
    eq(D.open, [0, 0.25]);
    D.toggle(1);
    eq(D.sliding(), false, "the one in the hand does not slide");
    D.release();
    for (const none of [2, -1, 0.5, undefined]) {
        D.toggle(none);
        D.take(none);
    }
    eq([D.open, D.held, D.sliding()], [[0, 0.25], -1, false], "there are only two");
    D.toggle(1);
    D.reset();
    eq([D.open, D.held, D.sliding(), D.slides], [[0, 0], -1, false, [null, null]], "reset: both shut and still");
    eq([upper.position.z, lower.position.z], [0, 0]);
});

test("drawers: a double click on a drawer is two clicks, not a change of view; and they stay as they are without the 3D scene", async () => {
    const M = w.Monitor3D, D = w.Drawers;
    // from the far end of the room, a little nearer than its view, with the lower drawer open:
    // its front is nearer than when shut, so its lower edge is drawn where, shut, the floor is seen
    D.take(1);
    D.moveTo(1, 1);
    D.release();
    const room = M.poseOf("room");
    M.applyPose({ target: room.target, theta: 0, phi: room.phi, radius: room.radius * 0.8 });
    M.markView("custom");
    M.render();
    M.scene.updateMatrixWorld();
    const front = boxOf(drawers()[1].userData.front);
    const pt = M.toScreen(vec((front.min.x + front.max.x) / 2, front.min.y + 4, front.max.z));
    pt.x = Math.round(pt.x);
    pt.y = Math.round(pt.y) - 1;
    eq(M.drawerAt(pt.x, pt.y), 1, "the open drawer's front");
    // two clicks there: in, and out again
    pointerAt("pointerdown", pt);
    pointerAt("pointerup", pt);
    eq(D.goal(1), 0, "the first click sends it in");
    D.pass(D.SLIDE);
    eq(D.open, [0, 0]);
    eq(M.hitAt(pt.x, pt.y), { part: "room", code: null }, "where its front was, the floor is seen now");
    // (had the drawer still been there at the second click:)
    D.take(1);
    D.moveTo(1, 1);
    D.release();
    pointerAt("pointerdown", pt);
    pointerAt("pointerup", pt);
    D.pass(D.SLIDE);
    eq(D.open, [0, 0], "the second click on it sent it in");
    eq(M.hitAt(pt.x, pt.y).part, "room");
    dblclickAt(pt);
    eq(M.view, "custom", "the double click that those two clicks make moves no camera, though the room is what is there now");
    // a double click elsewhere is as before
    dblclickAt(pointOn("poster"));
    eq(M.view, "poster");
    // and so is one where a drawer was clicked, once something else was pressed since
    M.applyPose({ target: room.target, theta: 0, phi: room.phi, radius: room.radius * 0.8 });
    M.markView("custom");
    M.render();
    eq(M.hitAt(pt.x, pt.y).part, "room");
    drag(M.stage(), 0, 0, pt); // (a click there: on the floor)
    dblclickAt(pt);
    eq(M.view, "room", "a double click on the floor goes to the room's view");

    // the CSS monitor has no desk: drawers are left as they are, and are the same when the scene is back
    D.take(0);
    D.moveTo(0, 0.6);
    D.release();
    D.toggle(1);
    D.pass(100);
    const open = D.open.slice();
    try {
        await setViewport(600);
        ok(!M.enabled);
        eq([D.open, D.sliding()], [open, true], "as they were");
    } finally {
        await setViewport(1000);
    }
    ok(M.enabled);
    eq(drawers().map((drawer) => drawer.position.z), open.map((share) => share * M.DRAWER_TRAVEL), "and drawn so again");
    M.roll(1000);
    M.roll(1000 + 2 * D.SLIDE); // (too long a frame)
    for (let now = 3000; D.sliding() && now < 6000; now += 16) M.roll(now);
    near(D.open[0], 0.6, 1e-9);
    eq([D.open[1], D.sliding()], [1, false], "the one that was sliding gets there once frames come again");
});

// --------------------------------------------------------------------- plants

/**
 * A leaf that is in sight: { k, pt, vertex } = a unit of the plant's foliage (see
 * foliage() in monitor3d.js) that `wanted` accepts, and a page point where the scene
 * shows it, with the vertex that is drawn there.
 */
const leafInSight = (mesh, wanted) => {
    const M = w.Monitor3D, sway = mesh.userData.sway;
    const at = mesh.geometry.attributes.position;
    M.scene.updateMatrixWorld();
    for (let k = 0; k < sway.units.length; k++) {
        const u = sway.units[k];
        if (!u.verts.length || sway.unitsOf(u.verts[0])[0] !== k || !wanted(k, sway.unitsOf(u.verts[0]))) continue;
        // (the middle of one of its faces, half way along it)
        const v = u.verts[Math.floor(u.verts.length / 2 / 3) * 3];
        if (sway.unitsOf(v)[0] !== k) continue;
        const centre = vec(0, 0, 0);
        for (let i = 0; i < 3; i++) centre.add(vec(at.getX(v + i), at.getY(v + i), at.getZ(v + i)));
        const pt = M.toScreen(mesh.localToWorld(centre.multiplyScalar(1 / 3)));
        pt.x = Math.round(pt.x);
        pt.y = Math.round(pt.y);
        if (!inWindow(pt) || !inWindow({ x: pt.x - 30, y: pt.y })) continue;
        const hit = M.cast(pt.x, pt.y);
        if (hit && hit.object === mesh && sway.unitsOf(hit.face.a)[0] === k) return { k, pt, vertex: hit.face.a };
    }
    throw new Error("no such leaf in sight");
};

test("plants: a leaf gives way to the pointer that goes over it, swings back and forth, and comes to rest where it grew", () => {
    const M = w.Monitor3D;
    const shadows = M.webgl.shadowMap;
    const V = M.THREE.Vector3;
    eq(M.foliage.length, 2, "the plant on the floor and the two on the shelves");
    ok(M.foliage[0] === M.parts.shelf.userData.leaves && M.foliage[1] === M.parts.plant.userData.leaves);
    const right = () => new V().setFromMatrixColumn(M.camera.matrixWorld, 0);

    for (const [view, mesh, wanted, what] of [
        ["plant", M.parts.plant.userData.leaves, () => true, "floor plant"],
        ["shelf", M.parts.shelf.userData.leaves, (k, units) => units.length === 2, "hanging plant"],
    ]) {
        const sway = mesh.userData.sway;
        const at = mesh.geometry.attributes.position;
        /** Whether every vertex is exactly where it grew. */
        const grown = () => at.array.every((value, i) => value === sway.base[i]);
        M.setView(view);
        M.render();
        ok(mesh.isMesh && M.partOf(mesh) === M.parts[view === "plant" ? "plant" : "shelf"], what + ": its green is one mesh");
        ok(sway.units.length > 10, what + ": of many things that bend: " + sway.units.length);
        ok(grown(), what + ": everything where it grew");
        ok(!sway.moving());
        const { k, pt, vertex } = leafInSight(mesh, wanted);
        const units = sway.unitsOf(vertex), u = sway.units[k];
        const grows = units.length > 1 ? sway.units[units[1]] : null;

        // the pointer arrives beside it, and then goes over it, to the right
        let now = 1000;
        pointerAt("pointermove", { x: pt.x - 30, y: pt.y });
        M.calm(); // (whatever it brushed on arriving)
        M.rustle(now); // (the loop's clock starts here)
        M.needsRender = shadows.needsUpdate = false;
        pointerAt("pointermove", pt);
        ok(sway.moving(), what + ": the leaf was pushed");
        ok(M.needsRender && !shadows.needsUpdate, what + ": the scene is drawn again, with the shadows it had");
        ok(u.speed.length() > 0, what + ": it got going");
        ok(u.speed.clone().normalize().dot(right()) > 0.3, what + ": the way the pointer went: " + u.speed.toArray());
        near(u.speed.dot(u.dir), 0, 1e-6 * u.speed.length(), what + ": across itself: a leaf does not get longer");
        sway.units.forEach((other, i) => {
            if (units.indexOf(i) < 0) ok(!other.speed.lengthSq() && !other.off.lengthSq(), what + ": the others are left alone (" + i + ")");
        });
        if (grows) {
            ok(grows.speed.length() > 0, what + ": the strand it grows on is pushed too");
            ok(grows.speed.length() / grows.hz < 0.6 * u.speed.length() / u.hz, what + ": less than the leaf itself");
            near(grows.dir.y, -1, 1e-9, what + ": (it hangs straight down");
            ok(grows.hz < 0.5 * u.hz, what + ": and swings far slower than a leaf: " + grows.hz + " Hz)");
        }
        ok(grown(), what + ": nothing has moved before time goes by");

        // time goes by, a frame at a time: it bends over, the more the further along, held where it grows
        M.needsRender = false;
        for (let i = 0; i < 4; i++) M.rustle(now += 16);
        ok(M.needsRender && !shadows.needsUpdate, what + ": drawn again as it moves");
        ok(u.off.length() > 0.01 && u.off.dot(right()) > 0, what + ": bent the way it was pushed: " + u.off.length());
        const moved = (v) => new V(at.getX(v) - sway.base[v * 3], at.getY(v) - sway.base[v * 3 + 1], at.getZ(v) - sway.base[v * 3 + 2]);
        let furthest = 0, tip = -1;
        u.verts.forEach((v, i) => {
            const off = moved(v), own = u.off.clone().multiplyScalar(u.weights[i]);
            if (grows) {
                const j = Array.from(grows.verts).indexOf(v);
                if (j >= 0) own.add(grows.off.clone().multiplyScalar(grows.weights[j]));
            }
            near(off.distanceTo(own), 0, 1e-3, what + ": vertex " + v + " is where its bending puts it");
            if (u.weights[i] > furthest) {
                furthest = u.weights[i];
                tip = v;
            }
        });
        ok(furthest > 0.9 * u.length && furthest < 1.6 * u.length, what + ": its tip moves most");
        ok(moved(tip).length() > 0.005 * u.length, what + ": in sight: " + moved(tip).length());
        // (what is at or behind its foot does not move with it)
        const owned = new Set(u.verts);
        let feet = 0;
        for (let v = 0; v < at.count; v++) {
            if (sway.unitsOf(v)[0] !== k || owned.has(v)) continue;
            feet++;
            near(moved(v).length(), grows && Array.from(grows.verts).indexOf(v) >= 0 ? moved(v).length() : 0, 1e-9, what + ": its foot stays");
        }
        if (grows) {
            // the strand: what hangs under the board's edge goes with it, what lies on the board does not
            ok(grows.verts.length > 100, what + ": the strand and its leaves bend together");
            Array.from(grows.verts).forEach((v) => {
                ok(sway.base[v * 3 + 1] < grows.pivot.y, what + ": only what is under the board's edge");
            });
            let above = 0;
            for (let v = 0; v < at.count; v++) {
                if (sway.unitsOf(v).length === 1 && sway.unitsOf(v)[0] === units[1] && sway.base[v * 3 + 1] > grows.pivot.y) {
                    above++;
                    eq(moved(v).length(), 0, what + ": the strand on the board lies still");
                }
            }
            ok(above > 20, what + ": (some of it does lie there: " + above + ")");
        }
        // everything that is not of them is where it was
        const mine = new Set(units);
        let others = 0;
        for (let v = 0; v < at.count; v += 7) {
            if (sway.unitsOf(v).some((i) => mine.has(i))) continue;
            others++;
            eq(moved(v).length(), 0, what + ": vertex " + v + " of another leaf has not moved");
        }
        ok(others > 50);

        // it swings back past where it grew, less and less, and comes to rest exactly there
        let back = false, widest = u.off.length(), frames = 0;
        for (; frames < 2000 && sway.moving(); frames++) {
            M.rustle(now += 16);
            if (u.off.dot(right()) < -0.002) back = true;
            ok(u.off.length() <= 0.34 + 1e-9, what + ": never bent further than a leaf bends");
            widest = Math.max(widest, u.off.length());
        }
        ok(back, what + ": it swung back past where it grew");
        ok(widest > 0.03 && widest < 0.3, what + ": a stroke bends it in sight, not double: " + widest);
        ok(frames > 30 && frames < 1500, what + ": it comes to rest in a while: " + frames * 16 + " ms");
        ok(!sway.moving());
        ok(grown(), what + ": exactly where it grew");
        M.needsRender = false;
        M.rustle(now += 16);
        ok(!M.needsRender, what + ": and nothing is drawn for leaves at rest");

        // the pointer with its button down (the camera being turned) pushes nothing
        pointerAt("pointermove", { x: pt.x - 30, y: pt.y });
        M.calm();
        w.document.elementFromPoint(pt.x, pt.y).dispatchEvent(new w.PointerEvent("pointermove", {
            bubbles: true, cancelable: true, pointerId: 1, pointerType: "mouse", isPrimary: true, button: -1, buttons: 1, clientX: pt.x, clientY: pt.y,
        }));
        ok(!sway.moving(), what + ": not with a button down");
        // a slow stroke pushes less than a fast one, and many strokes no further than the hardest
        pointerAt("pointermove", { x: pt.x - 2, y: pt.y });
        M.calm();
        pointerAt("pointermove", pt);
        const slow = u.speed.length();
        M.calm();
        pointerAt("pointermove", { x: pt.x - 30, y: pt.y });
        M.calm();
        pointerAt("pointermove", pt);
        const fast = u.speed.length();
        ok(slow > 0 && slow < 0.5 * fast, what + ": a slow stroke pushes less: " + slow + " < " + fast);
        for (let i = 0; i < 6; i++) sway.push(vertex, right(), 1);
        const most = 0.22 * 2 * Math.PI * u.hz; // (what bends it by 0.22 of its length)
        ok(fast <= most * (1 + 1e-6), what + ": the hardest stroke of all would bend it by a fifth of its length");
        near(u.speed.length(), most, 1e-6 * most, what + ": however often it is stroked, it goes no faster than from that one");
        M.calm();
        ok(grown());
    }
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

// ------------------------------------------------- the medal and the map's frame

test("medal: to the left it stops at the frame of the map, with a knock on wood that is heard only there", () => {
    const M = w.Monitor3D, D = w.Medal;
    const CM = 28;
    M.setView("medal");
    const u = M.parts.medal.userData;
    const frame = boxOf(M.parts.poster).max.x, frameDeep = boxOf(M.parts.poster.children[0]);
    const rim = () => new M.THREE.Box3().setFromObject(u.plate, true).min.x; // (turned: vertex by vertex)
    const peg = M.parts.medal.getWorldPosition(vec(0, 0, 0));
    const z = u.face.getWorldPosition(vec(0, 0, 0)).z;
    const where = (angle) => M.toScreen(vec(peg.x + 21.5 * CM * Math.sin(angle), peg.y - 21.5 * CM * Math.cos(angle), z));
    const wood = () => sound.made[0].sources.filter((s) => s.buffer === D.clack);
    ok(D.FRAME < -0.3 && D.FRAME > -D.REACH, "the frame is within its reach: " + D.FRAME);
    ok(boxOf(u.plate).max.z < frameDeep.max.z, "the frame stands out further than the medal: it is in the way");

    // by hand: no further than the frame, whatever the pointer does, and one knock
    pointerAt("pointerdown", where(0));
    heldMove(where(-0.3));
    eq(D.hits, 0, "not there yet");
    heldMove(where(-1));
    eq([D.angle, D.hits], [D.FRAME, 1], "it hits the frame");
    M.scene.updateMatrixWorld();
    near(rim(), frame, 1.5, "its rim touches the side of the frame, and does not go into it");
    eq(wood().length, 1, "a knock on wood is heard");
    eq(sound.made[0].sources.length, 1, "and nothing else");
    ok(D.clack !== D.clink, "which is not the one on the wall");
    heldMove(where(-1.2));
    heldMove(where(-0.8));
    eq(D.hits, 1, "leaning on it is no other knock");
    heldMove(where(-0.2));
    heldMove(where(-0.9));
    eq(D.hits, 2, "coming back to it is");
    pointerAt("pointerup", where(-0.4));
    D.reset();

    // swinging: let go from far to the right it goes against the frame and bounces off
    const before = sound.made[0].sources.length;
    pointerAt("pointerdown", where(0));
    heldMove(where(1.1));
    pointerAt("pointerup", where(1.1));
    let least = 1, atHit = null;
    for (let ms = 0; ms < 30000 && D.swinging(); ms += 5) {
        const hits = D.hits;
        D.pass(5);
        least = Math.min(least, D.angle);
        if (D.hits > hits) {
            near(D.angle, D.FRAME, 0.04, "the knock on wood comes at the frame");
            atHit = atHit || { speed: D.speed, loud: D.thud };
        }
    }
    eq(least, D.FRAME, "never beyond it");
    ok(D.hits >= 1, "it hit it: " + D.hits);
    ok(atHit.speed > 0 && atHit.loud > 0.3, "hard, and it bounced off: " + JSON.stringify(atHit));
    eq(D.angle, 0, "and it comes to rest hanging straight");
    const all = sound.made[0].sources.slice(before);
    eq(all.filter((s) => s.buffer === D.clack).length, D.hits, "one sound of wood for each time");
    eq(all.filter((s) => s.buffer === D.clink).length, D.knocks, "the others are the wall's");
    const samples = D.ring(44100, D.WOOD);
    near(samples.reduce((top, v) => Math.max(top, Math.abs(v)), 0), 1, 1e-6);
    eq(samples[samples.length - 1], 0, "ending in silence");
});

// ------------------------------------------------------------------------ cords

/** The outlet under the desk: { plate, plugs, cords, leads, hang }. */
const outlet = () => w.Monitor3D.parts.outlet.userData;
const plugPoint = (i) => {
    w.Monitor3D.scene.updateMatrixWorld();
    return w.Monitor3D.toScreen(outlet().plugs[i].localToWorld(vec(0, 0, 1.3)));
};
/** Page point where the hand has to be to have a plug at (x, y) cm from the middle of the outlet (taken at plugPoint while in its socket). */
const handAt = (x, y) => w.Monitor3D.toScreen(outlet().hang.localToWorld(vec(x, y, w.Plugs.IN + 1.42)));

test("cords: the monitor has a cord to the back of the tower, and both have a power cord to the outlet under the desk", () => {
    const M = w.Monitor3D, P = w.Plugs;
    const CM = 28;
    const tower = boxOf(M.parts.tower), monitor = boxOf(M.parts.monitor), desk = boxOf(M.parts.desk);
    const video = boxOf(M.parts.video.userData.cord), plug = boxOf(M.parts.video.userData.plug);
    ok(video.max.z < monitor.min.z + 10 && video.max.z > monitor.min.z - 5, "it leaves the monitor at its back");
    ok(plug.max.z > tower.min.z - 4 && plug.max.z < tower.min.z + 4, "its plug is in the back of the tower");
    ok(plug.min.x > tower.min.x && plug.max.x < tower.max.x && plug.max.y < tower.max.y, "in its back plate");
    ok(video.min.y > desk.max.y - 1, "it does not go into the desk top: " + (video.min.y - desk.max.y));

    const plate = boxOf(outlet().plate), walls = roomWalls();
    near(plate.min.z, walls.back, 1, "the outlet is on the back wall");
    ok(plate.max.y < desk.max.y - 1000 && plate.min.y > walls.floor + 300, "under the desk");
    ok(plate.min.x > desk.min.x && plate.max.x < desk.max.x);
    eq([P.socket, P.moving()], [[0, 1], false], "both in, the cords hanging still");
    [0, 1].forEach((i) => {
        const lead = boxOf(outlet().leads[i]), cord = boxOf(outlet().cords[i]);
        const back = i ? monitor : tower;
        ok(lead.max.z < back.min.z + 1 && lead.max.z > back.min.z - 60, i + ": it comes out of its back");
        near(lead.min.y, cord.max.y, 0.6 * CM, i + ": and goes on under the edge of the desk");
        ok(cord.min.y > walls.floor - 1 && cord.min.z > walls.back - 1, i + ": above the floor, before the wall");
        ok(cord.max.z < desk.min.z + 200, i + ": behind the desk");
        eq(outlet().plugs[i].userData.pins.visible, false, i + ": its pins are in the wall");
    });
    M.setView("outlet");
    [0, 1].forEach((i) => eq(M.plugAt(plugPoint(i).x, plugPoint(i).y), i, "plug " + i + " is in sight in the outlet's view"));
    M.setView("room");
    const spot = M.toScreen(vec((plate.min.x + plate.max.x) / 2, plate.max.y - 20, plate.max.z));
    eq(M.hitAt(spot.x, spot.y), { part: "outlet", code: null });
    dblclickAt(spot);
    eq(M.view, "outlet", "a double click on the outlet zooms in on it");
});

test("cords: a click pulls a plug out, which falls to the floor and cuts the power; another puts it back in", async () => {
    const M = w.Monitor3D, P = w.Plugs;
    const stage = w.document.getElementById("stage3d");
    const power = w.document.getElementById("power-btn");
    M.setView("outlet");
    try {
        // the computer's
        pointerAt("pointermove", plugPoint(0));
        ok(stage.classList.contains("is-over-plug"));
        const camera = pose();
        pressAt(plugPoint(0));
        eq(P.socket, [-1, 1], "out");
        ok(!w.Computer.isOn && w.Power.isOn, "the computer is off, the monitor is not");
        eq(screenText(), "NO SIGNAL");
        eq(pose(), camera, "the camera stays");
        pcPower().click();
        ok(!w.Computer.isOn, "without power its button does nothing");
        P.pass(1500);
        near(P.at[0][1], P.PLUG_R - P.HEIGHT, 0.01, "the plug lies on the floor");
        ok(outlet().plugs[0].userData.pins.visible, "its pins are seen");
        P.pass(6000);
        ok(!P.moving(), "and lies still");
        M.needsRender = false;
        M.tug(9000);
        M.tug(9016);
        ok(!M.needsRender, "then nothing more is drawn");
        // the monitor's too
        pressAt(plugPoint(1));
        ok(!w.Power.isOn, "the monitor is off");
        await sleep(0);
        ok(!M.leds.power.userData.halo.visible, "without even its standby light");
        power.click();
        ok(!w.Power.isOn, "nor does its button do anything");
        P.pass(7000);
        const gap = Math.hypot(P.at[0][0] - P.at[1][0], P.at[0][2] - P.at[1][2]);
        ok(gap > 1.9 * P.PLUG_R, "the two lie beside each other: " + gap);
        // and back, each into its own socket: both come on again as they were
        pressAt(plugPoint(0));
        eq(P.socket[0], -1, "on its way");
        P.pass(P.WAY + 20);
        eq(P.socket[0], 0, "in");
        ok(w.Computer.isOn, "the computer starts again");
        pressAt(plugPoint(1));
        P.pass(P.WAY + 20);
        eq(P.socket, [0, 1]);
        ok(w.Power.isOn);
        await waitFor(() => w.Terminal.isActive, 20000, "boot");
        contains(screenText(), "I am Emerson Mendes");
        await sleep(0);
        ok(M.leds.power.userData.halo.visible);
        // what was off when it lost its power stays off
        pcPower().click();
        P.toggle(0);
        P.toggle(0);
        P.pass(P.WAY + 20);
        eq([P.socket[0], w.Computer.isOn], [0, false]);
    } finally {
        P.reset();
        await computerBackOn();
    }
});

test("cords: a plug in the hand goes with the pointer, into either socket, or falls; and the CSS monitor has power", async () => {
    const M = w.Monitor3D, P = w.Plugs;
    const stage = w.document.getElementById("stage3d");
    const lengthOf = (i) => {
        let sum = 0;
        for (let n = 3; n < P.cord[i].length; n += 3) sum += Math.hypot(...[0, 1, 2].map((c) => P.cord[i][n + c] - P.cord[i][n + c - 3]));
        return sum;
    };
    M.setView("outlet");
    try {
        const start = plugPoint(0);
        pointerAt("pointerdown", start);
        ok(stage.classList.contains("is-holding-plug"));
        eq(P.socket, [0, 1], "only pressed: still in");
        heldMove(handAt(10, 12));
        eq([P.held, P.socket[0], w.Computer.isOn], [0, -1, false], "pulled out");
        P.pass(400);
        near(P.at[0][0], 10, 1, "it is where the pointer is");
        near(P.at[0][1], 12, 1);
        near(lengthOf(0), P.CORDS[0].length, 3, "its cord follows, no longer than it was");
        heldMove({ x: 5000, y: -5000 });
        const far = P.hand;
        ok(far[0] <= P.REACH.x1 && far[1] <= P.REACH.y1 && Math.hypot(far[0] - P.CORDS[0].from[0], far[1] - P.CORDS[0].from[1]) < P.CORDS[0].length, "no further than the cord and the desk let it");
        // the monitor's socket is taken
        heldMove(handAt(3, 0));
        eq(P.before, -1, "a socket with a plug in it takes no other");
        // let go in the air it falls
        heldMove(handAt(-12, 10));
        P.pass(300);
        pointerAt("pointerup", handAt(-12, 10));
        ok(!stage.classList.contains("is-holding-plug"));
        P.pass(7000);
        near(P.at[0][1], P.PLUG_R - P.HEIGHT, 0.01, "down on the floor");
        for (let n = 0; n < P.cord[0].length; n += 3) ok(P.cord[0][n + 1] >= P.CORD_R - P.HEIGHT - 1e-6 && P.cord[0][n + 2] > 0, "no point of the cord under the floor or in the wall");

        // the two are changed over: each works in either socket
        P.take(1);
        P.moveTo(20, 5);
        P.release();
        P.take(0);
        P.moveTo(3.2, 0.8);
        eq([P.before, P.hand.slice(0, 2)], [1, P.SOCKETS[1]], "near a free socket it finds it");
        P.pass(300);
        P.release();
        P.pass(300);
        eq([P.socket, w.Computer.isOn, w.Power.isOn], [[1, -1], true, false], "the computer's in the other socket");
        P.toggle(1);
        P.pass(P.WAY + 20);
        eq([P.socket, w.Power.isOn], [[1, 0], true], "and the monitor's in the one that is left");

        P.toggle(0);
        P.toggle(1);
        await setViewport(600);
        eq([P.socket, w.Computer.isOn, w.Power.isOn], [[0, 1], true, true], "the CSS monitor has no outlet: all is on");
    } finally {
        await setViewport(1000);
        P.reset();
        await computerBackOn();
    }
});

// ------------------------------------------------------------------------ stuff

const things = () => w.Monitor3D.parts.desk.userData.things;
const thingOf = (drawer, kind) => w.Stuff.THINGS.findIndex((T) => T.drawer === drawer && T.kind === kind);
/** Page point of a thing's own (x, z), on its upper side. */
const thingPoint = (i, x, z) => {
    w.Monitor3D.scene.updateMatrixWorld();
    return w.Monitor3D.toScreen(things()[i].localToWorld(vec(x, w.Stuff.THINGS[i].h, z)));
};
/** Opens one drawer all the way, and looks into it from above. */
const lookInto = (drawer) => {
    const M = w.Monitor3D;
    w.Drawers.open = [0, 0].map((_, i) => (i === drawer ? 1 : 0));
    w.Drawers.changed();
    M.scene.updateMatrixWorld();
    const front = boxOf(drawers()[drawer].userData.front);
    M.applyPose({ target: vec((front.min.x + front.max.x) / 2, front.min.y, front.max.z - 300), theta: 0, phi: 0.4, radius: 1900 });
    M.render();
};
/** All of a drawer's things are in its tray: not through its walls, nor its floor, nor so high that it would not shut. */
const insideTray = (drawer, what) => {
    const S = w.Stuff;
    S.THINGS.forEach((T, i) => {
        if (T.drawer !== drawer) return;
        const at = S.at[i], reach = S.spread(i, at.yaw);
        ok(Math.abs(at.x) + reach[0] <= S.ROOM.w / 2 + 1e-6 && at.z + reach[1] <= 1e-6 && at.z - reach[1] >= -S.ROOM.d - 1e-6, what + ": the " + T.kind + " is in the tray");
        ok(S.rest[i].y >= 0, what + ": on its floor or over it");
    });
    ok(S.tallest(drawer) <= S.HIGHEST[drawer], what + ": and the drawer still shuts: " + S.tallest(drawer));
};

test("drawer things: they can be taken and pushed about, on one another, but never out of their drawer", () => {
    const M = w.Monitor3D, S = w.Stuff;
    const stage = w.document.getElementById("stage3d");
    drawers().forEach((drawer, i) => {
        const room = drawer.userData.room;
        near(room.w, S.ROOM.w, 1e-6, "Stuff knows how wide the tray is");
        near(room.d, S.ROOM.d, 1e-6, "and how deep");
        insideTray(i, "at first");
    });
    lookInto(0);
    const disk = S.order[0].filter((i) => S.THINGS[i].kind === "disk").pop(), notes = thingOf(0, "notes");
    near(S.at[disk].y, 40, 0.1, "the topmost disk lies on four others");
    const from = thingPoint(disk, 0, 0), to = { x: from.x + 90, y: from.y - 70 };
    pointerAt("pointermove", from);
    ok(stage.classList.contains("is-over-thing"));
    const camera = pose();
    pointerAt("pointerdown", from);
    eq(S.held, -1, "pressed: not taken yet");
    heldMove(to);
    eq(S.held, disk);
    ok(stage.classList.contains("is-holding-thing"));
    S.pass(1000);
    near(thingPoint(disk, 0, 0).x, to.x, 8, "it goes with the pointer");
    near(thingPoint(disk, 0, 0).y, to.y, 12);
    ok(S.at[disk].y > S.rest[disk].y + S.LIFT - 1, "held a little over what is under it");
    pointerAt("pointerup", to);
    ok(S.moving(), "let go, it comes down");
    S.pass(2000);
    eq([S.moving(), S.held], [false, -1]);
    near(S.at[disk].y, S.rest[disk].y, 1e-9);
    eq(pose(), camera, "the camera stays");
    eq(w.Drawers.open, [1, 0], "and so does the drawer");
    insideTray(0, "after a drag");

    // far out of the drawer: it stops at the sides
    const pt = thingPoint(notes, 0, 0);
    pointerAt("pointerdown", pt);
    heldMove({ x: pt.x + 2000, y: pt.y + 1500 });
    insideTray(0, "dragged out at a corner");
    near(S.at[notes].x + S.spread(notes, S.at[notes].yaw)[0], S.ROOM.w / 2, 1e-6, "against its side");
    pointerAt("pointerup", pt);

    // a click on one that does not write does nothing, not even to the drawer
    pressAt(thingPoint(notes, 0, 0));
    eq([S.pen, S.held, w.Drawers.sliding()], [-1, -1, false]);

    // half on another it lies aslant, over neither the one nor the floor
    S.reset();
    const rubber = thingOf(0, "rubber"), sheet = thingOf(0, "disk");
    S.at[rubber] = { x: 250, z: -900, yaw: 0, y: 0, gx: 0, gz: 0 };
    S.at[sheet] = { x: 150, z: -900, yaw: 0, y: 0, gx: 0, gz: 0 };
    S.raise(sheet);
    S.settle(0);
    ok(S.rest[sheet].gx > 0.05, "it rises to the side of what holds it up: " + JSON.stringify(S.rest[sheet]));
    near(S.rest[sheet].y - S.rest[sheet].gx * 126, 0, 1.5, "its other edge is on the floor (or on the sheet of paper there)");

    // whatever is done with them they stay in, and the drawers shut
    S.reset();
    let seed = 7;
    const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
    for (let n = 0; n < 60; n++) {
        const i = Math.floor(rnd() * S.THINGS.length), T = S.THINGS[i];
        const spot = S.out(S.at[i], (rnd() - 0.5) * T.w, (rnd() - 0.5) * T.d);
        S.take(i, spot[0], spot[1]);
        S.moveTo((rnd() - 0.5) * 1000, -rnd() * 1300);
        S.release();
        insideTray(T.drawer, "after " + n + " moves");
    }
});

test("drawer things: a pen taken up with a click writes on paper, labels and folders, and what is written stays on them", async () => {
    const M = w.Monitor3D, S = w.Stuff;
    const stage = w.document.getElementById("stage3d");
    /** How many px of what is written on a thing are inked. */
    const inked = (i) => {
        const sheet = things()[i].userData.sheet;
        if (!sheet) return 0;
        const c = sheet.material.map.image;
        const data = c.getContext("2d").getImageData(0, 0, c.width, c.height).data;
        let n = 0;
        for (let k = 3; k < data.length; k += 4) if (data[k] > 60) n++;
        return n;
    };
    lookInto(0);
    const pen = thingOf(0, "pen"), notes = thingOf(0, "notes");
    const disk = S.order[0].filter((i) => S.THINGS[i].kind === "disk").pop();
    pressAt(thingPoint(pen, 0, 0));
    eq(S.pen, pen, "in the hand");
    pointerAt("pointermove", thingPoint(notes, -50, 0));
    ok(stage.classList.contains("is-over-paper"));
    eq(S.marks[notes].length, 0, "over the paper it does not write yet");
    M.scene.updateMatrixWorld();
    const tip = M.toScreen(things()[pen].localToWorld(vec(0, 11.5, 210))), at = thingPoint(notes, -50, 0);
    ok(Math.hypot(tip.x - at.x, tip.y - at.y) < 15, "its tip is where the pointer is");

    const camera = pose();
    const line = (i, x0, x1, z) => {
        pointerAt("pointerdown", thingPoint(i, x0, z));
        for (let k = 1; k <= 5; k++) heldMove(thingPoint(i, x0 + (x1 - x0) * k / 5, z));
        pointerAt("pointerup", thingPoint(i, x1, z));
    };
    line(notes, -50, 50, 0);
    eq(S.marks[notes].length, 1, "a line");
    const p = S.marks[notes][0].points;
    near(p[0], -50, 2, "from where the button went down");
    near(p[p.length - 2], 50, 2, "to where it was let go");
    eq(S.marks[notes][0].color, S.THINGS[pen].ink.color, "in the pen's colour");
    const ink = inked(notes);
    ok(ink > 300, "it is seen: " + ink);
    eq([S.pen, pose()], [pen, camera], "still in the hand; the camera stays");
    line(disk, -40, 40, 50);
    eq(S.marks[disk].length, 1, "on the label of a disk");
    ok(inked(disk) > 200);
    line(disk, -100, 100, -30);
    eq(S.marks[disk].length, 1, "not on its plastic");
    ok(S.pen === pen, "(and a line drawn there does not lay it down)");

    // what is written goes with the thing, and stays when the pen is laid down
    pressAt(thingPoint(disk, 60, -60));
    eq(S.pen, -1, "a click beside the paper lays it down");
    S.pass(2000);
    insideTray(0, "the pen laid down");
    S.take(notes, S.at[notes].x, S.at[notes].z);
    S.moveTo(100, -600);
    S.release();
    eq(inked(notes), ink, "the notes keep what is written on them");
    ok(things()[notes].userData.sheet.parent === things()[notes], "wherever they are moved to");
    // without a pen a drag on paper moves it
    eq(S.marks[notes].length, 1);

    // the other drawer has a pen of its own, which writes on the folder and the sheet
    lookInto(1);
    const black = thingOf(1, "pen"), folder = S.order[1].filter((i) => S.THINGS[i].kind === "folder").pop(), page = thingOf(1, "sheet");
    pressAt(thingPoint(black, 0, 60));
    eq(S.pen, black);
    line(page, -100, 60, 120);
    line(folder, -200, 0, 300);
    eq([S.marks[page].length, S.marks[folder].length], [1, 1]);
    ok(inked(page) > 200 && inked(folder) > 200, "seen on both");
    // a press off the drawer lays it down, and is a press on what is there
    pressAt(drawerPoint(1));
    eq([S.pen, w.Drawers.goal(1)], [-1, 0], "laid down, and the drawer shuts");
    w.Drawers.pass(1000);
    insideTray(1, "after it was laid down");

    // the CSS monitor has no hand to hold it
    S.pickUp(black);
    try {
        await setViewport(600);
        eq(S.pen, -1);
        eq(S.marks[page].length, 1, "what was written is kept");
    } finally {
        await setViewport(1000);
    }
    S.reset();
    eq(inked(page), 0, "(wiped for the next test)");
});

// ------------------------------------------------------------------ drive

/** The pieces of the tower's CD-ROM drive (see buildDrive in monitor3d.js): `userData` of the tower. */
const drive = () => {
    w.Monitor3D.scene.updateMatrixWorld();
    return w.Monitor3D.parts.tower.userData;
};
/** Page points of the middle of the tray's door, of the drive's button, and of a spot on the disc in the tray. */
const doorPoint = () => w.Monitor3D.toScreen(drive().door.localToWorld(vec(0, 0, 3)));
const ejectPoint = () => w.Monitor3D.toScreen(drive().eject.localToWorld(vec(0, 0, 3)));
const discPoint = () => w.Monitor3D.toScreen(drive().disc.localToWorld(vec(95, 3.5, 20)));
/** The pointer's button pressed and let go at a page point. */
const pressAt = (pt) => {
    pointerAt("pointerdown", pt);
    pointerAt("pointerup", pt);
};
const driveLit = () => w.Monitor3D.leds.drive.userData.halo.visible;
/** How far out of the tower the tray is (model units). */
const trayOut = () => drive().tray.position.z - trayHome;
let trayHome = 0;

test("drive: the tower has a CD-ROM drive in its top bay: the tray shut behind its door, a button and a light", () => {
    const M = w.Monitor3D, D = w.Drive, u = drive();
    const stage = w.document.getElementById("stage3d");
    trayHome = u.tray.position.z;
    eq([D.isOpen, D.out, D.place(), D.busy(), D.lit()], [false, 0, 0, false, false], "shut and idle");
    ok(!driveLit(), "its light is dark");

    // the door: across most of the tower's front, near its top
    const tower = boxOf(M.parts.tower), door = boxOf(u.door), button = boxOf(u.eject);
    const width = tower.max.x - tower.min.x, height = tower.max.y - tower.min.y;
    ok(door.max.x - door.min.x > 0.7 * width && door.max.x - door.min.x < 0.85 * width, "the door is nearly as wide as the front");
    near((door.min.x + door.max.x) / 2, (tower.min.x + tower.max.x) / 2, 1, "in the middle of it");
    ok(door.min.y > tower.min.y + 0.85 * height && door.max.y < tower.max.y, "in the top bay");
    ok(door.max.y - door.min.y < 0.2 * (door.max.x - door.min.x), "a low, wide door");
    // the button under it, at the right; the light beside the button
    ok(button.max.y < door.min.y && button.min.y > door.min.y - 80, "the button is right under the door");
    ok(button.min.x > (door.min.x + door.max.x) / 2 && button.max.x < door.max.x, "towards the right");
    const led = M.leds.drive.getWorldPosition(vec());
    ok(led.x < button.min.x && led.x > button.min.x - 100 && led.y > button.min.y && led.y < button.max.y, "the light is left of the button");

    // shut, nothing of the tray shows but its door, which stands just proud of the front
    ok(!u.slab.visible && !u.disc.visible, "the tray and the disc are inside");
    for (const view of ["free", "tower"]) {
        M.setView(view);
        const at = doorPoint(), press = ejectPoint();
        ok(inWindow(at) && inWindow(press), view + ": the drive is in the window: " + JSON.stringify(at));
        eq(M.hitAt(at.x, at.y), { part: "tower", code: null }, view + ": it is part of the tower");
        ok(M.cast(at.x, at.y).object === u.door, view + ": the door is what the scene shows there");
        ok(M.driveAt(at.x, at.y) && M.driveAt(press.x, press.y), view + ": door and button work the drive");
        ok(M.cast(press.x, press.y).object === u.eject, view + ": the button under its own picture");
        // (the bay under the drive's is a blank cover)
        const below = M.toScreen(M.parts.tower.localToWorld(vec(0, M.parts.tower.worldToLocal(door.min.clone()).y - 150, 23)));
        eq(M.hitAt(below.x, below.y), { part: "tower", code: null });
        ok(!M.driveAt(below.x, below.y), view + ": the rest of the tower does not");
        const proud = M.cast(at.x, at.y).point.z - M.cast(below.x, below.y).point.z;
        ok(proud > 1 && proud < 6, view + ": the door stands a little proud of the front: " + proud);

        pointerAt("pointermove", at);
        ok(stage.classList.contains("is-over-drive"), view + ": the pointer shows it can be pressed");
        eq(w.getComputedStyle(w.document.elementFromPoint(at.x, at.y)).cursor, "pointer");
        pointerAt("pointermove", below);
        ok(!stage.classList.contains("is-over-drive"), view + ": not beside it");
        pointerAt("pointermove", press);
        ok(stage.classList.contains("is-over-drive"), view + ": over the button too");
        pointerAt("pointermove", below);
    }
    eq([D.isOpen, D.out], [false, 0], "going over it does nothing");
});

test("drive: a press on it sends the tray out with a CD in it, and another takes it back in", () => {
    const M = w.Monitor3D, D = w.Drive, u = drive();
    const shadows = M.webgl.shadowMap;
    trayHome = u.tray.position.z;
    const front = u.tray.getWorldPosition(vec()).z; // (shut, the tray's origin is on the tower's front)
    M.setView("tower");
    M.render();
    const start = pose();

    pressAt(doorPoint());
    eq([D.isOpen, D.moving(), D.out], [true, true, 0], "on its way out");
    ok(driveLit(), "the light is on while the tray moves");
    eq(trayOut(), 0, "(no time has gone by yet)");
    ok(u.slab.visible === false, "still inside");

    // the motor takes its time, starting and stopping gently
    D.pass(D.TRAVEL / 10);
    near(D.out, 0.1, 1e-9);
    const first = trayOut();
    ok(first > 0, "it comes out");
    ok(u.slab.visible && u.disc.visible, "and what is in it with it");
    ok(shadows.needsUpdate, "its shadow goes with it");
    M.render();
    ok(!shadows.needsUpdate);
    D.pass(D.TRAVEL * 4 / 10);
    near(D.out, 0.5, 1e-9);
    const half = trayOut();
    // a frame of the loop: the time since the last one
    M.glidAt = 0;
    M.glide(7000);
    eq(trayOut(), half, "(the first frame only starts the clock)");
    M.glide(7000 + D.TRAVEL * 4 / 10);
    near(D.out, 0.9, 1e-9, "the loop takes it on");
    const late = trayOut();
    ok(M.needsRender, "and asks for the frame");
    D.pass(D.TRAVEL); // (more than it needs)
    eq([D.out, D.place(), D.moving(), D.busy(), D.isOpen], [1, 1, false, false, true], "all the way out, and at rest");
    const whole = trayOut();
    near(half, whole / 2, 1e-6, "half way at half time");
    ok(first < 0.05 * whole && whole - late < 0.05 * whole && half < late, "slow at both ends: " + [first, half, late, whole]);
    ok(!driveLit(), "the light goes out");
    M.render();
    D.pass(5000);
    ok(!M.needsRender && !shadows.needsUpdate && trayOut() === whole, "it stays out, and nothing more is drawn");

    // the disc: a CD, 12 cm across and thin, lying flat in the tray's well, all of it out of the tower
    // (the disc lies turned in the tray: the box around its own points, not around its box)
    const disc = new M.THREE.Box3().setFromObject(u.disc, true), slab = boxOf(u.slab), door = boxOf(u.door);
    near(disc.max.x - disc.min.x, 12 * TT_CM, 2, "12 cm across");
    near(disc.max.z - disc.min.z, 12 * TT_CM, 2, "round");
    ok(disc.max.y - disc.min.y < 0.2 * TT_CM, "thin: " + (disc.max.y - disc.min.y));
    ok(disc.min.z > front + 5, "its back edge is clear of the tower's front: " + (disc.min.z - front));
    ok(disc.max.z < door.min.z && disc.min.x > slab.min.x && disc.max.x < slab.max.x, "it lies within the tray, behind the door");
    ok(disc.min.y > slab.min.y && disc.max.y <= slab.max.y + 1e-6, "in its well, not on top of it");
    ok(slab.min.z < front - 20, "the tray's own back end is still held by the drive");
    ok(whole < 16 * TT_CM, "it comes out no further than it has to: " + whole);
    near(door.max.z - front, whole, 6, "its door went with it");
    // seen from the tower's view: the label side up, with something written on it
    near(pose().theta, start.theta, 1e-9, "the camera stayed where it was");
    eq(M.view, "tower");
    const at = discPoint();
    ok(inWindow(at), "the disc is in the window: " + JSON.stringify(at));
    ok(M.cast(at.x, at.y).object === u.label, "the tower's view looks into the tray: the disc's label is what shows there");
    const picture = u.label.material.map.image;
    const px = picture.getContext("2d").getImageData(0, 0, picture.width, picture.height).data;
    let ink = 0, blue = 0;
    for (let i = 0; i < px.length; i += 4) {
        if (px[i] + px[i + 1] + px[i + 2] < 180) ink++;
        else if (px[i + 2] > px[i] + 12) blue++;
    }
    ok(ink > 0.004 * px.length / 4 && ink < 0.1 * px.length / 4, "something is written on it: " + ink);
    ok(blue > 0.4 * px.length / 4, "on a pale blue top: " + blue);
    eq(line(), "|", "nothing was typed");

    // a press on the disc (or anywhere on the tray) takes it back in
    ok(M.driveAt(at.x, at.y));
    pressAt(at);
    eq([D.isOpen, D.moving()], [false, true], "on its way in");
    ok(driveLit());
    D.pass(D.TRAVEL / 4);
    near(D.out, 0.75, 1e-9);
    ok(trayOut() < whole && trayOut() > half, "it goes in");
    D.pass(D.TRAVEL); // a quarter of that more than it needs
    eq([D.out, D.moving(), trayOut()], [0, false, 0], "shut");
    ok(!u.slab.visible && !u.disc.visible, "tray and disc are inside again");
    // shut on the disc, the drive reads it for a moment: its light flickers
    near(D.reading, D.READ - D.TRAVEL / 4, 1e-6, "the time left over went into reading the disc");
    ok(D.busy(), "busy reading");
    M.render();
    const seen = new Set();
    for (let t = 0; t < D.READ; t += D.BLINK / 2) {
        D.pass(D.BLINK / 2);
        seen.add(driveLit());
        eq(driveLit(), D.lit(), "the model's light is the drive's");
        if (D.busy()) ok(M.needsRender && !shadows.needsUpdate, "frames for the light, but the shadows stay");
        M.render();
    }
    eq([...seen].sort(), [false, true], "on and off");
    eq([D.reading, D.busy(), D.lit(), driveLit()], [0, false, false, false], "then it is idle, its light dark");
    D.pass(5000);
    ok(!M.needsRender, "an idle drive asks for no frame");

    // the button does the same
    pressAt(ejectPoint());
    ok(D.isOpen, "the button sends it out");
    D.pass(D.TRAVEL);
    near(trayOut(), whole, 1e-9);
    eq(D.reading, 0, "(nothing to read with the tray out)");
    pressAt(ejectPoint());
    D.pass(D.TRAVEL + D.READ);
    eq([D.isOpen, D.out, D.busy()], [false, 0, false], "and back in");
    near(pose().theta, start.theta, 1e-9);
    near(pose().radius, start.radius, 1e-9, "none of that moved the camera");
});

test("drive: a press while the tray is on its way turns it round, and pressing is neither a drag nor a double click", () => {
    const M = w.Monitor3D, D = w.Drive, u = drive();
    const stage = w.document.getElementById("stage3d");
    trayHome = u.tray.position.z;
    M.setView("tower");
    const start = pose();

    pressAt(doorPoint());
    D.pass(D.TRAVEL * 0.4);
    near(D.out, 0.4, 1e-9);
    const there = trayOut();
    const at = doorPoint(); // (where the door is by now)
    ok(M.cast(at.x, at.y).object === u.door, "the door on its way");
    pressAt(at);
    eq([D.isOpen, D.moving()], [false, true], "it turns round where it is");
    eq(trayOut(), there, "(not jumping anywhere)");
    D.pass(D.TRAVEL * 0.1);
    near(D.out, 0.3, 1e-9);
    ok(trayOut() < there, "and goes back in from there");
    pressAt(doorPoint());
    ok(D.isOpen, "and out again");
    D.pass(D.TRAVEL * 0.7);
    eq([D.out, D.moving(), D.reading], [1, false, 0], "the rest of the way, with nothing read on the way");

    // a press that drags on turns no camera, and counts once
    drag(stage, 160, 40, doorPoint());
    for (let i = 0; i < 300; i++) M.controls.update();
    near(pose().theta, start.theta, 1e-9, "the camera did not turn");
    near(pose().phi, start.phi, 1e-9);
    eq(M.view, "tower");
    eq(D.isOpen, false, "one press: on its way in");
    D.pass(D.TRAVEL + D.READ);
    // the right button is the camera's
    const right = doorPoint();
    w.document.elementFromPoint(right.x, right.y).dispatchEvent(new w.PointerEvent("pointerdown", {
        bubbles: true, cancelable: true, pointerId: 1, pointerType: "mouse", isPrimary: true, button: 2, buttons: 2, clientX: right.x, clientY: right.y,
    }));
    pointerAt("pointerup", right);
    eq([D.isOpen, D.busy()], [false, false], "the right button does not work it");
    for (let i = 0; i < 300; i++) M.controls.update();

    // two presses are two presses: out and in, no zooming in on the tower
    M.setView("free");
    const door = doorPoint();
    pressAt(door);
    pressAt(door);
    dblclickAt(door);
    eq(M.view, "free", "a double click on the drive leaves the camera where it is");
    eq([D.isOpen, D.out], [false, 0]);
    const beside = M.toScreen(M.parts.tower.localToWorld(vec(0, 800, 23)));
    eq(M.hitAt(beside.x, beside.y), { part: "tower", code: null });
    dblclickAt(beside);
    eq(M.view, "tower", "anywhere else on the tower it zooms in on it");
    eq(D.isOpen, false);
});

test("drive: it is part of the computer (off, it takes no press and its light is dark), and of the 3D scene only", async () => {
    const M = w.Monitor3D, D = w.Drive, u = drive();
    trayHome = u.tray.position.z;
    M.setView("tower");
    try {
        pressAt(doorPoint());
        D.pass(D.TRAVEL / 2);
        ok(driveLit());
        pcPower().click();
        ok(!w.Computer.isOn, "computer off");
        ok(!D.lit(), "no light without the computer");
        M.glidAt = 0;
        M.glide(100);
        M.glide(150);
        ok(!driveLit(), "the model's goes out with the next frame");
        // (a tray under way still gets where it was going)
        D.pass(D.TRAVEL);
        eq([D.isOpen, D.out], [true, 1]);
        const out = trayOut();
        ok(out > 300, "out: " + out);
        const at = doorPoint();
        ok(M.driveAt(at.x, at.y));
        pressAt(at);
        eq([D.isOpen, D.moving()], [true, false], "off, a press does nothing");
        eq(D.toggle(), false, "(the drive says so)");
        eq(screenText(), "NO SIGNAL", "and the computer stays off");

        pcPower().click();
        await waitFor(() => w.Terminal.isActive, 20000, "boot");
        eq([D.isOpen, D.out], [true, 1], "switching it on again leaves the tray where it was");
        pressAt(doorPoint());
        eq([D.isOpen, D.moving()], [false, true], "on, it works again");
        ok(driveLit());
        D.pass(D.TRAVEL + D.READ);
        eq([D.out, D.busy()], [0, false]);

        // the CSS monitor has no tower: a tray left out there could not be sent back in
        pressAt(doorPoint());
        D.pass(D.TRAVEL / 2);
        const there = doorPoint();
        ok(M.driveAt(there.x, there.y) && D.busy());
        await setViewport(400);
        eq([D.isOpen, D.out, D.busy()], [false, 0, false], "shut at once");
        ok(!M.driveAt(there.x, there.y), "no drive on the CSS monitor");
        D.pass(1000);
        eq(D.out, 0);
    } finally {
        await setViewport(1000);
        await computerBackOn();
    }
    ok(M.enabled);
    eq([trayOut(), u.slab.visible, driveLit()], [0, false, false], "back in the 3D scene, the drive is shut and idle");
    pressAt(doorPoint());
    ok(D.isOpen, "and works");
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
    ok(board.max.x - board.min.x > 1000, "a full-size board");
    ok(board.min.x > box(M.parts.tower).max.x && board.max.x < box(M.parts.mouse.userData.pad).min.x, "between the tower and the mouse pad");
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

// ------------------------------------------------------------------ mouse

/** A point of the scene on the mouse pad: u from its left edge to the right one, v from the far edge to the near one. */
const padPoint = (u, v) => {
    const M = w.Monitor3D;
    M.scene.updateMatrixWorld();
    const b = boxOf(M.parts.mouse.userData.pad);
    return new M.THREE.Vector3(b.min.x + (b.max.x - b.min.x) * u, b.max.y, b.min.z + (b.max.z - b.min.z) * v);
};
/** A point of the scene on the mouse's back (the top of it, under the palm). */
const mouseSpot = () => {
    const M = w.Monitor3D;
    M.scene.updateMatrixWorld();
    const b = boxOf(M.parts.mouse.userData.body);
    return new M.THREE.Vector3((b.min.x + b.max.x) / 2, b.max.y, (b.min.z + b.max.z) / 2 + 34);
};
/** Where the mouse stands on the desk (its centre). */
const mouseAt = () => w.Monitor3D.parts.mouse.userData.body.getWorldPosition(new w.Monitor3D.THREE.Vector3());
/**
 * Drags the mouse of the 3D scene with the pointer, held by its back: to where that
 * spot would be (dx, dz) further over the desk (x to the right, z towards the user).
 */
const dragMouse = (dx, dz) => {
    const M = w.Monitor3D;
    const spot = mouseSpot();
    const from = M.toScreen(spot), to = M.toScreen(spot.clone().add(new M.THREE.Vector3(dx, 0, dz)));
    ok(M.mouseAt(from.x, from.y), "the mouse is what the scene shows at " + JSON.stringify(from));
    drag(w.document.elementFromPoint(from.x, from.y), to.x - from.x, to.y - from.y, from);
};
const arrow = () => w.document.getElementById("mouse-pointer");
const arrowShown = () => {
    eq(arrow().classList.contains("is-on"), w.Mouse.shown, "the arrow's class follows Mouse.shown");
    const style = w.getComputedStyle(arrow());
    return style.display !== "none" && style.visibility !== "hidden";
};
/** Where the arrow's tip is on the screen, in the screen's own pixels (800 × 600). */
const arrowTip = () => ({ x: arrow().offsetLeft + 1, y: arrow().offsetTop + 1 });

test("mouse: a beige mouse lies on a black pad on the desk, right of the keyboard", () => {
    const M = w.Monitor3D;
    const stage = w.document.getElementById("stage3d");
    const mouse = M.parts.mouse;
    let found = 0;
    M.scene.traverse((o) => { if (o.name === "mouse") found++; });
    eq(found, 1, "a single mouse");

    // the pad: flat on the desk top, between the keyboard and the desk's right end, black
    const pad = boxOf(mouse.userData.pad), desk = boxOf(M.parts.desk);
    const board = new M.THREE.Box3().setFromObject(M.parts.keyboard.userData.deck, true);
    near(pad.min.y, desk.max.y, 1, "the pad lies on the desk top");
    ok(pad.max.y - pad.min.y < 15, "a thin one");
    ok(pad.min.x > board.max.x && pad.min.x - board.max.x < 150, "right of the keyboard, next to it: " + pad.min.x + " vs " + board.max.x);
    ok(pad.max.x < desk.max.x && pad.min.z > desk.min.z && pad.max.z < desk.max.z, "within the desk top");
    ok(pad.min.z > 0 && Math.abs((pad.min.z + pad.max.z) / 2 - (board.min.z + board.max.z) / 2) < 100, "beside the keyboard, in front of the monitor");
    const black = mouse.userData.pad.material.color;
    ok(black.r < 0.05 && black.g < 0.05 && black.b < 0.05, "a black pad: " + black.getHexString());
    ok(boxOf(M.parts.tower).max.x < boxOf(M.parts.monitor).min.x, "(the tower made room for it: it is on the monitor's left)");

    // the mouse: on the pad, in the middle of it, in the monitor's two beiges
    const body = boxOf(mouse.userData.body);
    near(body.min.y, pad.max.y, 1, "the mouse lies on the pad");
    ok(body.max.y - body.min.y > 60 && body.max.z - body.min.z > 1.4 * (body.max.x - body.min.x), "a mouse's shape, pointing away from the user");
    near(mouseAt().x, (pad.min.x + pad.max.x) / 2, 1, "in the middle of the pad (x)");
    near(mouseAt().z, (pad.min.z + pad.max.z) / 2, 1, "in the middle of the pad (z)");
    const bezel = M.parts.monitor.children[0].material.color.getHex();
    const meshes = mouse.userData.body.children;
    const back = meshes[0].material.map.image;
    const px = back.getContext("2d").getImageData(3, back.height - 3, 1, 1).data;
    eq((px[0] << 16) | (px[1] << 8) | px[2], bezel, "its back in the bezel's colour");
    const theirs = new Set();
    M.parts.monitor.traverse((o) => { if (o.isMesh && o.material.color && !o.material.map) theirs.add(o.material.color.getHex()); });
    ok(theirs.has(meshes[1].material.color.getHex()) && meshes[1].material.color.getHex() !== bezel, "its bottom shell in the housing's");
    // two buttons: the gaps around them are drawn on its back
    const dark = (x, y) => { const d = back.getContext("2d").getImageData(Math.round(back.width * x), Math.round(back.height * y), 1, 1).data; return d[0] < 150; };
    ok(dark(0.5, 0.2) && !dark(0.25, 0.2) && !dark(0.75, 0.2), "a gap between the two buttons");
    ok(!dark(0.5, 0.6), "and none down the palm rest");

    // its cable goes to the back of the tower, lying on the desk
    const all = boxOf(mouse), tower = boxOf(M.parts.tower);
    ok(all.min.x < tower.max.x && all.min.z < tower.min.z + 5, "the cable reaches the tower's back");
    near(all.min.y, desk.max.y, 1, "and lies on the desk");

    // the three-quarter view shows all of the pad, and the mouse is taken where it is drawn
    for (const c of [[0, 0], [1, 0], [1, 1], [0, 1]]) {
        const pt = M.toScreen(padPoint(c[0], c[1]));
        ok(pt.x > 0 && pt.x < stage.clientWidth && pt.y > 0 && pt.y < stage.clientHeight, "pad inside the window: " + JSON.stringify(pt));
    }
    const on = M.toScreen(mouseSpot());
    eq(M.hitAt(on.x, on.y), { part: "mouse", code: null });
    ok(M.mouseAt(on.x, on.y), "the mouse under its own picture");
    near(M.mouseAt(on.x, on.y).distanceTo(mouseSpot()), 0, 3, "at the point of it that is drawn there");
    const beside = M.toScreen(padPoint(0.06, 0.94));
    eq(M.hitAt(beside.x, beside.y), { part: "mouse", code: null }, "the pad belongs to it");
    eq(M.mouseAt(beside.x, beside.y), null, "but is not the mouse");
    const key = keyPoint("KeyG");
    eq(M.mouseAt(key.x, key.y), null, "nor is a key");
    const screen = w.document.querySelector(".crt-screen").getBoundingClientRect();
    eq(M.mouseAt(screen.left + screen.width / 2, screen.top + screen.height / 2), null, "nor the terminal");

    // no arrow on the screen until it moves
    eq([w.Mouse.x, w.Mouse.y, w.Mouse.shown], [0.5, 0.5, false]);
    ok(w.document.querySelector(".crt-screen").contains(arrow()), "the arrow is part of the screen");
    ok(!arrowShown(), "not shown yet");
});

test("mouse: dragging it over the pad moves the arrow on the screen", () => {
    const M = w.Monitor3D;
    const stage = w.document.getElementById("stage3d");
    const inner = w.document.querySelector(".crt-inner");
    const start = pose(), was = mouseAt();
    const pad = boxOf(M.parts.mouse.userData.pad), body = boxOf(M.parts.mouse.userData.body);
    // how far its centre can go: the pad less the mouse itself and a margin
    const travel = { x: pad.max.x - pad.min.x - (body.max.x - body.min.x), z: pad.max.z - pad.min.z - (body.max.z - body.min.z) };

    // over it the pointer shows that it can be taken
    const spot = M.toScreen(mouseSpot());
    pointerAt("pointermove", spot);
    ok(stage.classList.contains("is-over-mouse"), "pointer over the mouse");
    pointerAt("pointermove", keyPoint("KeyG"));
    ok(!stage.classList.contains("is-over-mouse") && stage.classList.contains("is-over-key"), "and no longer on a key");

    // held and moved: to the left and away from the user
    pointerAt("pointerdown", spot);
    ok(stage.classList.contains("is-holding-mouse"), "held");
    eq([w.Mouse.x, w.Mouse.y, w.Mouse.shown], [0.5, 0.5, false], "taking it does not move it");
    const to = M.toScreen(mouseSpot().add(new M.THREE.Vector3(-100, 0, -60)));
    w.document.dispatchEvent(new w.PointerEvent("pointermove", { bubbles: true, pointerId: 1, clientX: to.x, clientY: to.y, buttons: 1 }));
    near(mouseAt().x, was.x - 100, 1.5, "the mouse went with the pointer (x)");
    near(mouseAt().z, was.z - 60, 1.5, "the mouse went with the pointer (z)");
    near(mouseAt().y, was.y, 1e-6, "flat on the pad");
    const held = M.toScreen(mouseSpot());
    near(held.x, to.x, 1, "the spot it is held by stays under the pointer (x)");
    near(held.y, to.y, 1, "the spot it is held by stays under the pointer (y)");
    w.document.dispatchEvent(new w.PointerEvent("pointerup", { bubbles: true, pointerId: 1, clientX: to.x, clientY: to.y }));
    ok(!stage.classList.contains("is-holding-mouse"), "let go");
    w.document.dispatchEvent(new w.PointerEvent("pointermove", { bubbles: true, pointerId: 1, clientX: to.x + 80, clientY: to.y }));
    near(mouseAt().x, was.x - 100, 1.5, "and it stays where it was left");

    // the arrow is where the mouse is: the pad stands for the screen
    ok(w.Mouse.shown && arrowShown(), "the arrow appeared");
    ok(w.Mouse.x < 0.5 && w.Mouse.y < 0.5, "left of the middle and above it: " + w.Mouse.x + ", " + w.Mouse.y);
    near(w.Mouse.x, 0.5 - 100 / travel.x, 0.05, "as far across the pad…");
    near(w.Mouse.y, 0.5 - 60 / travel.z, 0.05, "…and along it");
    near(arrowTip().x, w.Mouse.x * (inner.clientWidth - w.Mouse.EDGE), 1, "…as the arrow is across the screen");
    near(arrowTip().y, w.Mouse.y * (inner.clientHeight - w.Mouse.EDGE), 1, "…and down it");
    // (the same push moves the arrow as far one way as the other: the travel has the screen's proportions)
    near(travel.x / travel.z, 800 / 600, 0.15, "pad travel in the screen's proportions: " + JSON.stringify(travel));
    near((0.5 - w.Mouse.x) * 800 / 100, (0.5 - w.Mouse.y) * 600 / 60, 0.1, "the arrow's pixels per unit of the desk, both ways");
    // it is drawn on the model's screen, over the terminal's text, and takes no clicks
    const r = arrow().getBoundingClientRect(), screen = w.document.querySelector(".crt-screen").getBoundingClientRect();
    ok(r.left > screen.left && r.right < screen.right && r.top > screen.top && r.bottom < screen.bottom, "inside the screen of the model");
    eq(w.getComputedStyle(arrow()).pointerEvents, "none");
    ok(!w.document.getElementById("console").contains(arrow()), "not part of what the terminal prints");
    run("clear");
    ok(arrowShown(), "it stays when the terminal clears the screen");

    // dragging on: right and towards the user = right and down on the screen
    const before = arrowTip();
    dragMouse(150, 90);
    near(mouseAt().x, was.x + 50, 2, "to the right");
    near(mouseAt().z, was.z + 30, 2, "towards the user");
    ok(arrowTip().x > before.x + 200 && arrowTip().y > before.y + 100, "the arrow went right and down: " + JSON.stringify(arrowTip()));

    // none of it is a drag of the scene, or anything typed
    near(pose().theta, start.theta, 1e-9, "the camera did not turn");
    near(pose().target.distanceTo(start.target), 0, 1e-9, "nor move");
    eq(M.view, "free");
    eq(line(), "|");
    drag(stage, 120, 0);
    ok(pose().theta < start.theta, "a drag beside it still rotates");
});

test("mouse: it stays on its pad, and the arrow on the screen", () => {
    const M = w.Monitor3D;
    const inner = w.document.querySelector(".crt-inner");
    const pad = boxOf(M.parts.mouse.userData.pad);
    const onPad = (where) => {
        const b = boxOf(M.parts.mouse.userData.body);
        ok(b.min.x > pad.min.x && b.max.x < pad.max.x && b.min.z > pad.min.z && b.max.z < pad.max.z,
            where + ": all of the mouse is on the pad: " + JSON.stringify(b) + " in " + JSON.stringify(pad));
    };
    // pushed well past the near right corner
    dragMouse(900, 700);
    eq([w.Mouse.x, w.Mouse.y], [1, 1], "at the end of its travel");
    onPad("near right corner");
    const corner = mouseAt();
    ok(arrowShown());
    ok(arrowTip().x < inner.clientWidth && arrowTip().x > inner.clientWidth - 8, "arrow at the right edge, still in sight: " + arrowTip().x);
    ok(arrowTip().y < inner.clientHeight && arrowTip().y > inner.clientHeight - 8, "and at the bottom edge: " + arrowTip().y);
    // and past the far left one
    dragMouse(-1500, -1200);
    eq([w.Mouse.x, w.Mouse.y], [0, 0]);
    onPad("far left corner");
    eq(arrowTip(), { x: 0, y: 0 }, "arrow in the top left corner of the screen");
    ok(corner.x - mouseAt().x > 300 && corner.z - mouseAt().z > 200, "it went all the way across the pad");
    // the cable follows it without leaving the desk
    near(boxOf(M.parts.mouse).min.y, boxOf(M.parts.desk).max.y, 1, "the cable still lies on the desk");

    // a pointer over the horizon points at no place of the desk: the mouse waits
    const low = M.poseOf("free");
    low.phi = 1.56;
    M.applyPose(low);
    M.render();
    w.Mouse.moveTo(0.5, 0.5);
    const spot = M.toScreen(mouseSpot());
    ok(M.mouseAt(spot.x, spot.y), "the mouse is in sight from down here");
    pointerAt("pointerdown", spot);
    w.document.dispatchEvent(new w.PointerEvent("pointermove", { bubbles: true, pointerId: 1, clientX: spot.x, clientY: 2, buttons: 1 }));
    eq([w.Mouse.x, w.Mouse.y], [0.5, 0.5], "not moved by a pointer in the sky");
    w.document.dispatchEvent(new w.PointerEvent("pointermove", { bubbles: true, pointerId: 1, clientX: spot.x + 30, clientY: spot.y, buttons: 1 }));
    ok(w.Mouse.x > 0.5, "and it goes on when the pointer comes back down");
    w.document.dispatchEvent(new w.PointerEvent("pointerup", { bubbles: true, pointerId: 1, clientX: spot.x, clientY: spot.y }));

    // only the left button takes it
    M.setView("free");
    w.Mouse.moveTo(0.5, 0.5);
    const from = M.toScreen(mouseSpot());
    drag(w.document.elementFromPoint(from.x, from.y), 60, 0, from, 2);
    eq([w.Mouse.x, w.Mouse.y], [0.5, 0.5], "the right button drags the scene, as anywhere");
});

test("mouse: its arrow goes with the computer, and with the monitor's picture", async () => {
    const M = w.Monitor3D;
    try {
        dragMouse(-80, 40);
        const at = [w.Mouse.x, w.Mouse.y], stands = mouseAt();
        ok(arrowShown(), "arrow on the screen");

        // reset: the computer starts again without an arrow, until the mouse moves
        w.document.getElementById("pc-reset").click();
        ok(!arrowShown(), "no arrow while it restarts");
        eq([w.Mouse.x, w.Mouse.y], at, "the mouse itself stays where it is");
        await waitFor(() => w.Terminal.isActive, 20000, "boot");
        ok(!arrowShown(), "nor after it, untouched");
        dragMouse(30, 0);
        ok(arrowShown(), "back with the first move");
        ok(w.Mouse.x > at[0], "where the mouse now is");

        // off: the mouse moves, nothing on the screen
        pcPower().click();
        eq(screenText(), "NO SIGNAL");
        ok(!arrowShown(), "no arrow without the computer");
        dragMouse(60, 30);
        ok(mouseAt().x > stands.x + 60, "the mouse still moves on its pad");
        ok(!arrowShown(), "but no arrow comes of it");
        pcPower().click();
        await waitFor(() => w.Terminal.isActive, 20000, "boot");
        ok(!arrowShown(), "on again: none until it moves");
        dragMouse(-20, 0);
        ok(arrowShown());

        // monitor off: the arrow goes dark with the rest of the picture, and comes back with it
        const power = w.document.getElementById("power-btn");
        power.click();
        await waitFor(() => !w.Power.busy, 5000, "monitor off");
        ok(w.Mouse.shown && !arrowShown(), "not seen on a dark screen");
        power.click();
        await waitFor(() => w.Terminal.isActive, 20000, "reboot");
        ok(arrowShown(), "seen again");
    } finally {
        await computerBackOn();
    }
});

test("mouse: it exists in the 3D scene only", async () => {
    const M = w.Monitor3D;
    dragMouse(-80, 40);
    const at = [w.Mouse.x, w.Mouse.y];
    const spot = M.toScreen(mouseSpot());
    ok(arrowShown());
    await setViewport(400);
    try {
        ok(!arrowShown(), "no arrow on the CSS monitor: there is no mouse to move it");
        eq(M.mouseAt(spot.x, spot.y), null, "no mouse without the 3D scene");
    } finally {
        await setViewport(1000);
    }
    eq([w.Mouse.x, w.Mouse.y], at, "back in the 3D scene, the mouse is where it was");
    near(mouseAt().x, boxOf(M.parts.mouse.userData.pad).getCenter(new M.THREE.Vector3()).x - 80, 2);
    ok(!arrowShown(), "and its arrow waits for the next move");
    dragMouse(20, 0);
    ok(arrowShown());

    // hidden behind the picture frame, it is not taken: the drag turns the scene instead
    const behind = M.poseOf("free");
    behind.theta = 2.1;
    behind.phi = 1.5;
    M.applyPose(behind);
    M.render();
    const hidden = M.toScreen(mouseSpot());
    eq(M.mouseAt(hidden.x, hidden.y), null, "something stands in front of it: " + JSON.stringify(M.hitAt(hidden.x, hidden.y)));
    const was = [w.Mouse.x, w.Mouse.y];
    drag(w.document.elementFromPoint(hidden.x, hidden.y), 150, 0, hidden);
    eq([w.Mouse.x, w.Mouse.y], was, "a hidden mouse is not moved");
    ok(Math.abs(pose().theta - 2.1) > 0.05, "the drag turns the scene instead: " + pose().theta);
});

test("3D monitor: shadows are kept between frames, and worked out again when a key, a button or the mouse moves", () => {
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

    dragMouse(-60, 40);
    ok(shadows.needsUpdate, "the mouse moved over its pad");
    M.render();
    ok(!shadows.needsUpdate);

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

// -------------------------------------------------------------------- mug

/** The pieces of the mug on the desk (see buildMug in monitor3d.js). */
const mugParts = () => {
    w.Monitor3D.scene.updateMatrixWorld();
    return w.Monitor3D.parts.mug.userData;
};
/** The puffs of its steam as they are now: where (scene point), how big across (model units) and how opaque. */
const puffs = () => {
    const steam = mugParts().steam, V = w.Monitor3D.THREE.Vector3;
    const centre = steam.geometry.attributes.position, puff = steam.geometry.attributes.puff;
    const all = [];
    for (let i = 0; i < centre.count; i += 4) {
        all.push({ at: steam.localToWorld(new V().fromBufferAttribute(centre, i)), size: puff.getX(i) * w.Monitor3D.parts.mug.scale.x, alpha: puff.getY(i) });
    }
    return all;
};
/** The steam as it is `t` seconds on. */
const steamAt = (t) => {
    mugParts().steam.userData.at(t);
    return puffs();
};

test("mug: the white Java mug stands on the desk right beside the monitor, no longer on the shelves", () => {
    const M = w.Monitor3D;
    const V = M.THREE.Vector3;
    const CM = 28; // (model units to the centimetre)
    const { cup, print } = mugParts();
    let mugs = 0, prints = 0;
    M.scene.traverse((o) => {
        if (o.name === "mug") mugs++;
        if (o.isMesh && o.material.map && o.material.map === print.material.map) prints++;
    });
    eq([mugs, prints], [1, 1], "a single mug");
    ok(!M.parts.shelf.userData.mug, "none on the shelves");
    const wall = boxOf(print), size = wall.getSize(new V()), centre = wall.getCenter(new V());
    near(size.x, 8 * CM, 3, "8 cm across");
    near(size.z, 8 * CM, 3, "round");
    ok(size.y > 8.5 * CM && size.y < 9.5 * CM, "about 9 cm tall: " + size.y / CM);

    // on the desk top, right of the monitor and close to it, behind its front and the mouse pad
    const box = boxOf(cup), desk = boxOf(M.parts.desk), monitor = boxOf(M.parts.monitor);
    const pad = boxOf(M.parts.mouse.userData.pad), frame = boxOf(M.parts.frame);
    near(box.min.y, desk.max.y, 1, "on the desk top");
    ok(box.min.x > monitor.max.x, "right of the monitor, handle and all: " + box.min.x + " vs " + monitor.max.x);
    ok(centre.x - monitor.max.x < 15 * CM, "close beside it: " + (centre.x - monitor.max.x) / CM + " cm");
    ok(box.max.z < monitor.max.z && box.min.z > monitor.min.z, "beside it, not in front of it or behind");
    ok(box.max.z < pad.min.z, "behind the far edge of the mouse pad");
    ok(!box.intersectsBox(frame) && box.max.x < frame.min.x, "clear of the picture frame, on its left");
    ok(box.min.x > desk.min.x && box.max.x < desk.max.x && box.min.z > desk.min.z && box.max.z < desk.max.z, "within the desk top");
    // the mouse's cable goes round it, wherever the mouse is on its pad
    for (const place of [[0.5, 0.5], [0, 0], [1, 0], [0, 1], [1, 1], [0.25, 0]]) {
        w.Mouse.moveTo(place[0], place[1]);
        M.scene.updateMatrixWorld();
        let nearest = Infinity;
        M.parts.mouse.traverse((o) => {
            if (!o.isMesh) return;
            const at = o.geometry.attributes.position;
            for (let i = 0; i < at.count; i++) {
                const pt = o.localToWorld(new V().fromBufferAttribute(at, i));
                if (pt.y < box.max.y) nearest = Math.min(nearest, Math.hypot(pt.x - centre.x, pt.z - centre.z));
            }
        });
        ok(nearest > 4.5 * CM, "mouse at " + place + ": it and its cable keep off the mug: " + nearest / CM + " cm from its middle");
    }
    w.Mouse.reset();

    // the print: white all round, and in the middle red steam over a blue cup and its saucer, and the name in red
    const picture = print.material.map.image;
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

    // the middle of the print is the mug's front: it faces whoever sits at the desk
    const uv = print.geometry.attributes.uv, normals = print.geometry.attributes.normal;
    let middle = 0;
    for (let i = 1; i < uv.count; i++) if (Math.abs(uv.getX(i) - 0.5) < Math.abs(uv.getX(middle) - 0.5)) middle = i;
    near(uv.getX(middle), 0.5, 1e-6, "a column of the wall carries the print's middle");
    const front = new V().fromBufferAttribute(normals, middle).transformDirection(print.matrixWorld);
    ok(front.z > 0.85 && front.x < -0.2 && Math.abs(front.y) < 1e-6, "the print faces the front, turned to the monitor's side: " + front.toArray());

    // its handle is on the left of the print, as in the picture it was copied from
    const ray = new M.THREE.Raycaster();
    const left = new V(-front.z, 0, front.x);
    const first = (from, dir) => {
        ray.set(from, dir);
        return ray.intersectObject(M.parts.mug, true)[0];
    };
    const handle = first(centre.clone().addScaledVector(left, 11 * CM), left.clone().negate());
    const bare = first(centre.clone().addScaledVector(left, -11 * CM), left);
    ok(11 * CM - handle.distance > 6.5 * CM, "a handle on the left: " + (11 * CM - handle.distance) / CM + " cm from the middle");
    near(11 * CM - bare.distance, 4 * CM, 2, "none on the right");
    ok(bare.object === print, "(the wall itself there)");

    // the print is what the scene shows there, from the three-quarter view and from the room's;
    // and the mug, steam and all, is never over the terminal
    const spot = centre.clone().addScaledVector(front, 4 * CM);
    for (const view of ["free", "room"]) {
        M.setView(view);
        const at = M.toScreen(spot);
        ok(inWindow(at), view + ": the print is in the window");
        ray.set(M.camera.position, spot.clone().sub(M.camera.position).normalize());
        ok(ray.intersectObjects(Object.keys(M.parts).map((name) => M.parts[name]), true)[0].object === print, view + ": nothing stands in front of the print");
        eq(M.hitAt(at.x, at.y), { part: "mug", code: null }, view + ": the mug is what is drawn there");
    }
    const all = boxOf(M.parts.mug);
    for (const view of ["free", "front"]) {
        M.setView(view);
        const screen = w.document.querySelector(".crt-screen").getBoundingClientRect();
        const drawn = drawnBox(boxCorners(all.min, all.max));
        ok(drawn.left > screen.right, view + ": the mug (from x=" + drawn.left.toFixed(0) + ") is to the right of the screen (" + screen.right.toFixed(0) + ")");
    }
});

test("mug: steam rises from the hot coffee, and only keeps the scene drawing while it is in sight", () => {
    const M = w.Monitor3D;
    const V = M.THREE.Vector3;
    const CM = 28; // (model units to the centimetre)
    const stage = w.document.getElementById("stage3d");
    const shadows = M.webgl.shadowMap;
    const { cup, print, steam } = mugParts();
    ok(steam && steam.isMesh, "the steam");
    ok(!steam.castShadow && !steam.receiveShadow, "it casts no shadow");

    // the coffee: what is in the mug, seen from above (the steam lets the look through)
    const box = boxOf(cup), middle = boxOf(print).getCenter(new V());
    const ray = new M.THREE.Raycaster();
    ray.set(new V(middle.x, box.max.y + 30 * CM, middle.z), new V(0, -1, 0));
    eq(ray.intersectObject(steam, true).length, 0, "the steam is nothing a ray meets");
    const coffee = ray.intersectObject(M.parts.mug, true)[0];
    const below = box.max.y - coffee.point.y;
    ok(below > 0.5 * CM && below < 2.5 * CM, "the mug is full to a little below its rim: " + below / CM + " cm");
    const colour = new M.THREE.Color().fromBufferAttribute(coffee.object.geometry.attributes.color, coffee.face.a);
    ok(colour.r < 0.2 && colour.r > colour.b, "of something dark brown: " + colour.getHexString());

    // whatever the moment: the puffs are over the coffee, in a column no wider than the
    // mug, bigger the higher they are, and unseen where they start and where they end
    const height = (p) => p.at.y - coffee.point.y;
    const off = (p) => Math.hypot(p.at.x - middle.x, p.at.z - middle.z);
    for (const t of [0, 1.3, 7.77, 60.5, 3600.2]) {
        const all = steamAt(t);
        ok(all.length >= 30, "puffs: " + all.length);
        let thickest = 0, seen = 0;
        for (const p of all) {
            ok(height(p) > -1e-6 && height(p) < 16 * CM, t + " s: over the coffee, not far up: " + height(p) / CM);
            ok(off(p) < 4 * CM, t + " s: over the mug: " + off(p) / CM);
            if (height(p) < below) ok(off(p) + p.size / 2 < 3.6 * CM, t + " s: inside the mug while below its rim");
            ok(p.alpha >= 0 && p.alpha < 0.3, t + " s: thin: " + p.alpha);
            if (height(p) < 0.2 * CM || height(p) > 12.5 * CM) ok(p.alpha < 0.02, t + " s: unseen at its start and at its end: " + p.alpha + " at " + height(p) / CM);
            thickest = Math.max(thickest, p.alpha);
            seen += p.alpha;
        }
        ok(thickest > 0.08 && seen > 2, t + " s: there is steam to see: " + thickest + ", " + seen);
        const up = all.slice().sort((a, b) => height(a) - height(b));
        for (let i = 1; i < up.length; i++) ok(up[i].size >= up[i - 1].size, t + " s: a puff grows as it goes up");
        ok(up[up.length - 1].size > 2 * up[0].size, t + " s: to more than twice what it was");
        ok(height(up[up.length - 1]) > 10 * CM, t + " s: as high over the mug as the mug is tall: " + height(up[up.length - 1]) / CM);
    }
    // it rises: a moment later every puff is a little higher, or was gone at the top and starts again at the coffee
    const before = steamAt(10), after = steamAt(10.2);
    let again = 0;
    before.forEach((p, i) => {
        const q = after[i];
        if (q.at.y > p.at.y) return ok(q.at.y - p.at.y < 1.5 * CM, "slowly: " + (q.at.y - p.at.y) / CM + " cm in 0.2 s");
        again++;
        ok(p.alpha < 0.02, "gone before it starts again: " + p.alpha);
        ok(height(q) < 1.5 * CM, "from the coffee: " + height(q) / CM);
    });
    ok(again < before.length / 8, "few of them at a time: " + again);
    // and it sways: the same puffs are elsewhere over the mug a few seconds on
    const sideways = steamAt(10).map((p, i) => Math.hypot(p.at.x - steamAt(13)[i].at.x, p.at.z - steamAt(13)[i].at.z));
    ok(Math.max(...sideways) > 1 * CM, "sideways too: " + Math.max(...sideways) / CM);

    // it is drawn: where it is thickest before the wall, the picture is lighter with it than without
    M.setView("mug");
    const thick = steamAt(2).filter((p) => height(p) > 5 * CM).sort((a, b) => b.alpha - a.alpha)[0];
    const at = M.toScreen(thick.at);
    ok(inWindow(at), "the steam is in the window");
    ok(M.hitAt(Math.round(at.x), Math.round(at.y)).part !== "mug", "what is behind it is what a click there gets");
    const gl = M.webgl.getContext();
    const light = () => {
        M.render();
        const r = stage.getBoundingClientRect(), k = gl.drawingBufferWidth / r.width;
        const px = new Uint8Array(4);
        gl.readPixels(Math.round((at.x - r.left) * k), Math.round(gl.drawingBufferHeight - (at.y - r.top) * k), 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
        return px[0] + px[1] + px[2];
    };
    const withSteam = light();
    steam.visible = false;
    const without = light();
    steam.visible = true;
    ok(withSteam > without + 30, "lighter with the steam: " + withSteam + " vs " + without);

    // it moves by itself where there is a GPU to draw it and motion is welcome: not
    // with a program in the place of the GPU, as in the test browser
    ok(M.isSoftwareRenderer("Google Inc. (Google) ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero) (0x0000C0DE)), SwiftShader driver)"), "SwiftShader");
    ok(M.isSoftwareRenderer("Mesa/X.org llvmpipe (LLVM 15.0.7, 256 bits)"), "llvmpipe");
    ok(M.isSoftwareRenderer("Google Inc. (Microsoft) ANGLE (Microsoft, Microsoft Basic Render Driver Direct3D11 vs_5_0 ps_5_0)"), "Windows without a driver");
    ok(!M.isSoftwareRenderer("Google Inc. (NVIDIA) ANGLE (NVIDIA, NVIDIA GeForce GTX 1050/PCIe/SSE2, OpenGL 4.5.0)"), "a GeForce");
    ok(!M.isSoftwareRenderer("Mesa ANGLE (Mesa, NV174, OpenGL 4.3)") && !M.isSoftwareRenderer("Intel Inc. Intel(R) Iris(TM) Plus Graphics 640") && !M.isSoftwareRenderer(""), "other GPUs, or one that does not say");
    const still = w.matchMedia("(prefers-reduced-motion: reduce)").matches;
    eq(start.steams, !still && !M.isSoftwareRenderer(M.gpu), "how the page loaded here (" + M.gpu + ")");

    // the loop: each frame takes the steam on to that moment and asks for the next one,
    // without touching the shadows; no more than some 30 times a second
    const steams = M.steams;
    M.steams = true;
    try {
        M.render();
        M.waftedAt = -Infinity;
        ok(M.sees(steam), "the steam is in sight");
        M.waft(20000);
        near(steam.userData.time, 20, 1e-9, "the steam is where it is at that moment");
        ok(M.needsRender, "steam in sight asks for a frame");
        ok(!shadows.needsUpdate, "its shadows stay: it has none");
        const first = puffs()[0].at.clone();
        M.render();
        M.waft(20010);
        ok(!M.needsRender && steam.userData.time === 20, "not again 10 ms later");
        M.waft(20034);
        ok(M.needsRender, "but 34 ms later");
        ok(puffs()[0].at.distanceTo(first) > 0, "and it has moved");

        // out of the window, it stands still and asks for nothing: the scene is only drawn on demand again
        M.setView("turntable");
        M.render();
        ok(!M.sees(steam), "not in sight from the record player's view");
        ok(!M.needsRender, "(the camera has come to rest)");
        const time = steam.userData.time;
        M.waft(21000);
        ok(!M.needsRender && steam.userData.time === time, "out of sight, nothing is drawn for it");
        M.setView("free");
        M.render();
        ok(M.sees(steam), "in sight again in the three-quarter view");
        ok(!M.needsRender, "(the camera has come to rest)");
        M.waft(22000);
        ok(M.needsRender && steam.userData.time === 22, "and it goes on from the moment it is");

        // where nothing should move by itself (prefers-reduced-motion), it stands still
        M.render();
        M.steams = false;
        M.waft(23000);
        ok(!M.needsRender && steam.userData.time === 22, "no motion: the steam is there, still");
    } finally {
        M.steams = steams;
    }
});

// -------------------------------------------------------------- turntable

/** The pieces of the record player (see buildTurntable in monitor3d.js). */
const player = () => {
    w.Monitor3D.scene.updateMatrixWorld();
    return w.Monitor3D.parts.turntable.userData;
};
const TT_CM = 28; // (model units to the centimetre)
const vec = (x, y, z) => new w.Monitor3D.THREE.Vector3(x, y, z);
/** Page point of the knob on the player's front. */
const knobPoint = () => w.Monitor3D.toScreen(player().knob.localToWorld(vec(0, 0, 1.7)));
/** A spot on the tube of the player's arm (scene point), 9 cm from its pivot. */
const armSpot = () => player().arm.localToWorld(vec(0, 0.3, 9));
/** The tip of the needle (scene point), and how far it is from the middle of the record (cm). */
const needleAt = () => player().needle.getWorldPosition(vec());
const needleRadius = () => {
    const n = needleAt(), c = player().platter.getWorldPosition(vec());
    return Math.hypot(n.x - c.x, n.z - c.z) / TT_CM;
};
/** Where a spot of the arm (scene point) will be with the arm at another share of its travel. */
const swung = (spot, share) => {
    const u = player();
    const pivot = u.arm.parent.parent.position;
    const turn = u.angle(w.Turntable.arm) - u.angle(share);
    return u.deck.localToWorld(u.deck.worldToLocal(spot.clone()).sub(pivot).applyAxisAngle(vec(0, 1, 0), turn).add(pivot));
};
/** The pointer, with its button down, goes to a page point (as while dragging), or lets go there. */
const pointerTo = (pt, type) => w.document.dispatchEvent(new w.PointerEvent(type || "pointermove", {
    bubbles: true, pointerId: 1, clientX: pt.x, clientY: pt.y, buttons: type === "pointerup" ? 0 : 1,
}));
/** Takes the arm by its tube and puts it down at a share of its travel. */
const dragArm = (share) => {
    const M = w.Monitor3D;
    const spot = armSpot(), from = M.toScreen(spot);
    const at = M.turntableAt(from.x, from.y);
    ok(at && at.control === "arm", "the arm is what the scene shows at " + JSON.stringify(from));
    const to = M.toScreen(swung(spot, share));
    pointerAt("pointerdown", from);
    pointerTo(to);
    pointerTo(to, "pointerup");
};
const fullSpeed = () => w.Turntable.RPM * 2 * Math.PI / 60000;
/** How far the record went round between two angles (rad, 0 to 2π). */
const turned = (from, to) => ((to - from) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI);

test("turntable: a record player stands on its table against the left wall, with the records under it", async () => {
    const M = w.Monitor3D, T = w.Turntable;
    const u = player();
    const walls = roomWalls();
    let found = 0;
    M.scene.traverse((o) => { if (o.name === "turntable") found++; });
    eq(found, 1, "a single record player");

    // the table: on the floor, against the left wall, clear of the shelves, turned to the room
    const table = boxOf(u.table), shelf = boxOf(M.parts.shelf), desk = boxOf(M.parts.desk);
    near(table.min.y, walls.floor, 2, "the table stands on the floor");
    ok(table.min.x > walls.left && table.min.x - walls.left < 60, "against the left wall: " + (table.min.x - walls.left));
    ok(table.min.z > shelf.max.z + 20 * TT_CM, "clear of the shelves: " + (table.min.z - shelf.max.z));
    ok(table.max.x < shelf.max.x && table.max.x < desk.min.x, "left of the desk");
    near((table.max.z - table.min.z) / TT_CM, 52, 1, "about half a metre wide");
    near((table.max.y - table.min.y) / TT_CM, 80, 1, "and 80 cm high");
    const platter = u.platter.getWorldPosition(vec());
    ok(u.knob.getWorldPosition(vec()).x > platter.x + 10 * TT_CM, "the player's front faces the room");

    // the records: LPs in their sleeves, standing in the table under the player
    const sleeves = boxOf(u.sleeves), record = boxOf(u.record), deck = boxOf(u.deck);
    near((sleeves.max.y - sleeves.min.y) / TT_CM, 31.5, 0.5, "LP sleeves, standing");
    ok(u.sleeves.geometry.attributes.position.count / 36 > 25, "a few dozen of them: " + u.sleeves.geometry.attributes.position.count / 36);
    ok(sleeves.min.x > table.min.x && sleeves.max.x < table.max.x && sleeves.min.z > table.min.z && sleeves.max.z < table.max.z, "inside the table");
    ok(sleeves.max.y < deck.min.y, "under the player");
    ok(sleeves.min.y > table.min.y + 10 * TT_CM, "on a board of the table, off the floor");

    // the player: on the table, between its sides, a 12-inch record on its platter
    ok(deck.min.z > table.min.z && deck.max.z < table.max.z && deck.min.x > table.min.x && deck.max.x < table.max.x, "the player stands within the table");
    near((record.max.x - record.min.x) / TT_CM, 30.2, 0.3, "a 12-inch record");
    near((record.max.z - record.min.z) / TT_CM, 30.2, 0.3, "round");
    ok(record.max.y - record.min.y < 0.5 * TT_CM, "lying flat");
    ok(record.min.y > deck.min.y + 8 * TT_CM, "on top of the player");
    ok(u.record.parent === u.platter && u.label.parent === u.platter, "record and label are on the platter");
    // its dust cover stands open behind it, and is clear
    const lid = boxOf(u.lid);
    ok(lid.max.y > record.max.y + 20 * TT_CM, "the dust cover stands open");
    ok(lid.max.x < platter.x, "behind the record");
    ok(u.lid.material.transparent && u.lid.material.opacity < 0.5, "see-through");

    // the label: the picture, in the middle of the record
    await waitFor(() => M.parts.turntable.userData.loaded, 5000, "the label's picture to load");
    const picture = u.label.material.map.image;
    ok(/\/record\.jpg$/.test(picture.src), "the picture is record.jpg: " + picture.src);
    const label = boxOf(u.label);
    near((label.min.x + label.max.x) / 2, platter.x, 1, "in the middle of the record (x)");
    near((label.min.z + label.max.z) / 2, platter.z, 1, "in the middle of the record (z)");
    const across = (label.max.x - label.min.x) / TT_CM;
    ok(across > 9 && across < 12, "a label's size, not the whole record: " + across);
    ok(label.min.y >= record.max.y && label.min.y - record.max.y < 2, "lying on it");
    // (a picture disc with its hole in the middle: light there, the face around it)
    const canvas = document.createElement("canvas");
    canvas.width = picture.naturalWidth;
    canvas.height = picture.naturalHeight;
    canvas.getContext("2d").drawImage(picture, 0, 0);
    const px = (x, y) => [...canvas.getContext("2d").getImageData(Math.floor(canvas.width * x), Math.floor(canvas.height * y), 1, 1).data];
    const hole = px(0.498, 0.498), skin = px(0.645, 0.39);
    near(canvas.width, canvas.height, 2, "a square picture, for a round label");
    ok(hole[0] > 200 && hole[1] > 200 && hole[2] > 190, "the hole in the middle of the picture: " + hole);
    ok(skin[0] > 110 && skin[0] > skin[2] + 40, "a face beside it: " + skin);

    // to begin with it is off, the arm on its rest beside the record, nothing turning
    eq([T.isOn, T.arm, T.held, T.playing(), T.turning()], [false, 0, false, false, false]);
    ok(!M.leds.turntable.userData.halo.visible, "its light is off");
    ok(needleRadius() > 15.1 + 2, "the needle is off the record: " + needleRadius());
    ok(needleAt().y > record.max.y + 0.5 * TT_CM, "held up by the rest");
    T.turn(3000);
    eq([T.angle, T.speed, u.platter.rotation.y], [0, 0, 0], "the record stands still");
});

test("turntable: the knob switches it on and off; on its own that turns nothing", async () => {
    const M = w.Monitor3D, T = w.Turntable;
    const stage = w.document.getElementById("stage3d");
    const u = player();
    M.setView("turntable");
    const start = pose();
    const knob = knobPoint();
    ok(inWindow(knob), "the knob is in the window: " + JSON.stringify(knob));
    eq(M.turntableAt(knob.x, knob.y).control, "knob", "the knob under its own picture");
    eq(M.hitAt(knob.x, knob.y), { part: "turntable", code: null });
    pointerAt("pointermove", knob);
    ok(stage.classList.contains("is-over-knob"), "the pointer shows it can be pressed");
    const centre = M.toScreen(u.platter.localToWorld(vec(8, 1.5, 0)));
    eq(M.turntableAt(centre.x, centre.y).control, "record", "the record is neither knob nor arm");
    pointerAt("pointermove", centre);
    ok(!stage.classList.contains("is-over-knob"), "not over the record");

    const off = u.knob.rotation.z;
    pointerAt("pointerdown", knob);
    pointerAt("pointerup", knob);
    ok(T.isOn, "on");
    ok(M.leds.turntable.userData.halo.visible, "its light comes on");
    ok(Math.abs(u.knob.rotation.z - off) > 0.5, "the knob is turned: " + u.knob.rotation.z);
    T.turn(3000);
    eq([T.playing(), T.turning(), T.angle], [false, false, 0], "with the arm on its rest the record stands still");
    pointerAt("pointerdown", knob);
    pointerAt("pointerup", knob);
    ok(!T.isOn && !M.leds.turntable.userData.halo.visible, "off again");
    eq(u.knob.rotation.z, off);

    // pressing it is not a drag of the scene, nor anything typed, and it leaves the computer alone
    near(pose().theta, start.theta, 1e-9, "the camera did not turn");
    eq(M.view, "turntable");
    eq(line(), "|");
    ok(w.Computer.isOn && w.Terminal.isActive, "the computer goes on as it was");
    // two clicks on it are two clicks: no zooming
    wheel(stage, -200, knob);
    eq(M.view, "custom");
    const at = knobPoint();
    eq(M.turntableAt(at.x, at.y).control, "knob");
    dblclickAt(at);
    eq(M.view, "custom", "a double click on the knob leaves the camera where it is");

    // it only exists in the 3D scene
    M.setView("turntable");
    const there = knobPoint();
    await setViewport(400);
    try {
        eq(M.turntableAt(there.x, there.y), null, "no record player on the CSS monitor");
    } finally {
        await setViewport(1000);
    }
});

test("turntable: with the player on, dragging the arm onto the record makes it turn", () => {
    const M = w.Monitor3D, T = w.Turntable;
    const stage = w.document.getElementById("stage3d");
    const shadows = M.webgl.shadowMap;
    const u = player();
    M.setView("turntable");
    const start = pose();
    const rest = needleAt(), record = boxOf(u.record);
    pointerAt("pointerdown", knobPoint());
    ok(T.isOn && !T.turning(), "on, and still");

    // over the arm the pointer shows that it can be taken
    const spot = armSpot(), from = M.toScreen(spot);
    ok(inWindow(from), "the arm is in the window");
    eq(M.turntableAt(from.x, from.y).control, "arm", "the arm under its own picture");
    near(M.turntableAt(from.x, from.y).point.distanceTo(spot), 0, 3, "at the point of it that is drawn there");
    pointerAt("pointermove", from);
    ok(stage.classList.contains("is-over-arm"), "pointer over the arm");

    // taken: it comes up, and stays where it is
    M.render();
    pointerAt("pointerdown", from);
    ok(T.held && stage.classList.contains("is-holding-arm"), "held");
    eq(T.arm, 0, "taking it does not swing it");
    ok(needleAt().y > rest.y + 0.4 * TT_CM, "it comes up in the hand");
    ok(shadows.needsUpdate, "(its shadow goes with it)");
    // swung in: the spot it is held by goes with the pointer, around the pivot
    const to = M.toScreen(swung(spot, 0.75));
    pointerTo(to);
    near(T.arm, 0.75, 0.01, "the arm went with the pointer");
    const held = M.toScreen(armSpot());
    near(held.x, to.x, 4, "the spot it is held by stays under the pointer (x)");
    near(held.y, to.y, 4, "the spot it is held by stays under the pointer (y)");
    ok(needleRadius() < 14.6 && needleRadius() > 6, "the needle is over the grooves: " + needleRadius());
    ok(needleAt().y > record.max.y + 1 * TT_CM, "still up");
    ok(T.playing(), "over the record of a player that is on: the platter starts");
    // put down
    pointerTo(to, "pointerup");
    ok(!T.held && !stage.classList.contains("is-holding-arm"), "let go");
    near(T.arm, 0.75, 0.01, "it stays where it was put down");
    near(needleAt().y, record.max.y, 0.05 * TT_CM, "with the needle on the record");
    pointerTo({ x: to.x + 60, y: to.y });
    near(T.arm, 0.75, 0.01, "and no longer follows the pointer");

    // the record turns: it gets up to 33⅓ turns a minute, clockwise, label and all
    eq([T.angle, T.speed], [0, 0], "from a standstill");
    T.turn(100);
    ok(T.speed > 0 && T.speed < fullSpeed() / 2 && T.angle > 0, "it takes a moment to get going: " + T.speed / fullSpeed());
    T.turn(6000);
    near(T.speed, fullSpeed(), fullSpeed() / 1000, "then turns at 33⅓ rpm");
    const before = T.angle;
    T.turn(900);
    near(turned(before, T.angle), Math.PI, 0.01, "half a turn in 0.9 s");
    near(u.platter.rotation.y, -T.angle, 1e-9, "the platter is where the player says, clockwise");
    // each frame turns it for as long as the last one took; no shadow changes by it
    M.render();
    M.spunAt = 0;
    M.spin(5000);
    const then = T.angle;
    ok(!M.needsRender, "(the first frame only starts the clock)");
    M.spin(5450);
    near(turned(then, T.angle), Math.PI / 2, 0.01, "a quarter turn in a frame of 0.45 s");
    ok(M.needsRender, "a turning record asks for the next frame");
    ok(!shadows.needsUpdate, "but its shadow stays as it is");

    // switched off, it slows down to a stop; the arm stays on the record
    pointerAt("pointerdown", knobPoint());
    ok(!T.isOn && !T.playing() && T.turning(), "off: no longer driven, still turning");
    T.turn(300);
    ok(T.speed > 0 && T.speed < fullSpeed(), "slowing down");
    T.turn(10000);
    eq([T.speed, T.turning()], [0, false], "stopped");
    const stopped = T.angle;
    T.turn(1000);
    eq(T.angle, stopped, "and stays so");
    near(T.arm, 0.75, 0.01);
    // on again with the needle already there: it turns again
    pointerAt("pointerdown", knobPoint());
    ok(T.playing(), "on again");
    T.turn(500);
    ok(T.angle !== stopped && T.speed > 0);

    // the arm taken back, let go short of its rest: it goes there by itself, and the record stops
    const again = armSpot(), at = M.toScreen(again);
    pointerAt("pointerdown", at);
    pointerTo(M.toScreen(swung(again, 0.2)));
    near(T.arm, 0.2, 0.01, "half way back");
    ok(!T.playing(), "off the record, the platter is not driven");
    pointerTo(M.toScreen(swung(again, 0.2)), "pointerup");
    eq([T.arm, T.held], [0, false], "let go beside the record, it is back on its rest");
    near(needleAt().distanceTo(rest), 0, 1e-6, "where it was");
    T.turn(10000);
    ok(!T.turning(), "the record stops");

    // none of it is a drag of the scene, or anything typed
    near(pose().theta, start.theta, 1e-9, "the camera did not turn");
    near(pose().target.distanceTo(start.target), 0, 1e-9, "nor move");
    eq(M.view, "turntable");
    eq(line(), "|");
});

test("turntable: the arm stays between its rest and the label, and off, the record does not turn under it", () => {
    const M = w.Monitor3D, T = w.Turntable;
    const u = player();
    M.setView("turntable");
    const start = pose();

    // off: the needle goes down on a record that stands still
    dragArm(0.6);
    near(T.arm, 0.6, 0.01, "on the record");
    eq([T.isOn, T.playing(), T.turning()], [false, false, false]);
    T.turn(2000);
    eq(T.angle, 0, "off, nothing turns");
    pointerAt("pointerdown", knobPoint());
    ok(T.playing(), "switched on with the needle on it: it starts");
    T.turn(2000);
    ok(T.angle !== 0);

    // pushed past the label: it stops over the last groove
    const spot = armSpot(), from = M.toScreen(spot);
    pointerAt("pointerdown", from);
    pointerTo(M.toScreen(u.platter.getWorldPosition(vec()).setY(spot.y)));
    eq(T.arm, 1, "as far in as it goes");
    near(needleRadius(), 6, 0.2, "over the last groove, next to the label");
    // and pulled out past its rest: it stops there
    const out = u.deck.localToWorld(u.deck.worldToLocal(armSpot()).add(vec(30, 0, 0)));
    pointerTo(M.toScreen(out));
    eq(T.arm, 0, "no further out than its rest");
    pointerTo(M.toScreen(out), "pointerup");
    eq([T.arm, T.held, T.playing()], [0, false, false]);

    // the first groove is where the record's edge is: just inside it the needle plays
    T.moveArm(T.EDGE);
    ok(T.playing());
    near(needleRadius(), 14.6, 0.1, "the first groove, just inside the edge of the record");
    T.moveArm(T.EDGE - 0.01);
    eq(T.arm, 0, "an arm nobody holds does not hang beside the record");

    // only the left button takes it
    const again = M.toScreen(armSpot());
    drag(w.document.elementFromPoint(again.x, again.y), 60, 0, again, 2);
    eq([T.arm, T.held], [0, false], "the right button drags the scene, as anywhere");
    ok(pose().target.distanceTo(start.target) > 1, "the scene went with it");
});

/** Puts the needle down at a share of the arm's travel, as a hand does: taken, swung, let go. */
const needleTo = (share) => {
    w.Turntable.take();
    w.Turntable.moveArm(share);
    w.Turntable.release();
};
/** A song for the fake audio context to "decode": so many seconds of a steady 1, in stereo. */
const steadySong = (ctx, seconds) => {
    const song = ctx.createBuffer(2, seconds * ctx.sampleRate, ctx.sampleRate);
    song.getChannelData(0).fill(1);
    song.getChannelData(1).fill(1);
    return song;
};
/** The file the loudspeaker asked for arrives, and is decoded as that song. */
const songArrives = (ctx, song) => {
    sound.asked[0].done(new ArrayBuffer(8));
    eq(ctx.decodes.length, 1, "the file is given to the browser to decode");
    ctx.decodes[0].done(song);
};
/** The last thing scheduled on a param of the fake audio context. */
const lastEvent = (param) => param.events[param.events.length - 1];

test("turntable: the needle on the turning record is heard: the crackle of the vinyl, then the beginning of the song", () => {
    const M = w.Monitor3D, T = w.Turntable, S = w.Speaker;
    M.setView("turntable");
    eq([sound.made.length, sound.asked.length], [0, 0], "nothing sounds, or is fetched, before the player is touched");
    eq([T.LEAD_IN, T.EXCERPT, T.FADE], [2500, 45000, 6000], "what is on the side: a lead-in, then the beginning of the song");

    // the knob: the visitor's click is what lets the page sound, and the song is on its way while the arm is not there yet
    pointerAt("pointerdown", knobPoint());
    ok(T.isOn, "on");
    eq(sound.made.length, 1, "the audio context is made");
    const ctx = sound.made[0];
    ok(S.ctx === ctx && S.out.to[0] === ctx.destination, "with a way out");
    eq(sound.asked.map((a) => a.url), ["record.mp3"], "and the song is asked for");
    eq([ctx.sources.length, S.voice], [0, null], "but with the arm on its rest there is nothing to hear");
    songArrives(ctx, steadySong(ctx, 60));

    // only its beginning is put on the side, after the lead-in, and it fades out
    const side = S.side, rate = ctx.sampleRate, left = side.getChannelData(0), right = side.getChannelData(1);
    eq(side.duration, (T.LEAD_IN + T.EXCERPT) / 1000, "the side is the lead-in and the excerpt, not the whole song");
    const at = (ms) => left[Math.round(ms * rate / 1000)];
    eq([at(0), at(1000), at(T.LEAD_IN - 1)], [0, 0, 0], "silence in the lead-in");
    eq([at(T.LEAD_IN), at(20000), at(T.LEAD_IN + T.EXCERPT - T.FADE)], [1, 1, 1], "then the song as it is");
    near(at(T.LEAD_IN + T.EXCERPT - T.FADE / 2), 0.5, 0.001, "fading out");
    near(left[left.length - 1], 0, 0.001, "to nothing at its end");
    eq(right[Math.round(20 * rate)], 1, "on both channels");
    eq([T.level(0), T.level(T.LEAD_IN), T.level(47000), T.level(T.LEAD_IN + T.EXCERPT), T.level(60000)], [0, 1, 0.5 / 6, 0, 0], "(as the player says)");

    // the arm put down on the record, with the mouse
    ctx.currentTime = 4;
    pointerAt("pointerdown", M.toScreen(armSpot()));
    pointerTo(M.toScreen(swung(armSpot(), 0.75)));
    ok(T.held && T.playing() && !T.needleDown(), "over the record, still in the hand: the platter starts");
    T.turn(5000);
    eq([T.groove, ctx.sources.length], [0, 0], "and nothing is heard of a record the needle is not on");
    pointerTo(M.toScreen(swung(armSpot(), 0.75)), "pointerup");
    ok(T.needleDown(), "put down");
    eq(T.groove, 0, "at the beginning of the side");
    eq(ctx.sources.length, 3, "three sounds start");
    const [noise, song, thump] = ctx.sources;
    const voice = S.voice;
    ok(noise.buffer === S.noise && noise.loop, "the bare groove, round and round");
    ok(song.buffer === S.side && !song.loop, "the side with the song, once");
    eq([noise.started, song.started], [{ when: 0, offset: 0 }, { when: 0, offset: 0 }], "both from the start, now");
    ok(noise.to[0].to[0] === voice.gain && song.to[0].to[0] === voice.gain && voice.gain.to[0] === S.out, "through the record's own loudness");
    eq([noise.to[0].gain.value, song.to[0].gain.value], [S.NOISE, S.VOLUME], "each as loud as it should be");
    ok(S.NOISE * 0.31 + S.VOLUME <= 1, "(the two together do not clip)");
    ok(thump.buffer === S.thump && thump.to[0] === S.out && thump.started, "and the thump of the needle landing, straight out");
    // at the speed the record turns at (full by now)
    near(T.speed, T.fullSpeed(), T.fullSpeed() / 1000);
    for (const param of [noise.playbackRate, song.playbackRate, voice.gain.gain]) {
        near(param.events[0][1], 1, 0.001, "at full speed");
        eq(param.events[0][2], 4, "from now");
    }
    eq(lastEvent(song.playbackRate), ["target", 1, 4, T.SPIN_UP / 1000], "and staying there");

    // the side goes by under the needle, a second of it every second at 33⅓ rpm
    T.turn(1000);
    near(T.groove, 1000, 1, "a second in");
    ok(T.groove < T.LEAD_IN && T.level(T.groove) === 0, "still the crackle alone");
    T.turn(9000);
    near(T.groove, 10000, 10);
    eq(T.level(T.groove), 1, "then the song");
    T.turn(40000);
    eq(T.level(T.groove), 0, "which is over after its beginning: the bare groove again");
    eq(ctx.sources.length, 3, "none of it starts anything new");
    ok(S.voice === voice && noise.stopped === null, "and the crackle goes on for as long as the record turns");

    // the arm lifted: silence at once
    ctx.currentTime = 60;
    pointerAt("pointerdown", M.toScreen(armSpot()));
    ok(T.held && !T.needleDown(), "lifted");
    eq(S.voice, null, "nothing sounds");
    ok(noise.stopped > 60 && noise.stopped < 60.5 && song.stopped === noise.stopped, "the sounds are stopped");
    eq(lastEvent(voice.gain.gain).slice(0, 3), ["target", 0, 60], "faded quickly rather than cut (no click)");
    const lifted = T.groove;
    T.turn(2000);
    eq(T.groove, lifted, "and the side does not go by under a needle in the air");
    // put down again: from the beginning
    ctx.currentTime = 63;
    pointerTo(M.toScreen(armSpot()), "pointerup");
    ok(T.needleDown());
    eq(T.groove, 0, "the side starts again");
    eq(ctx.sources.length, 6, "three new sounds");
    eq(ctx.sources.slice(3).map((s) => s.started.offset), [0, 0, 0], "from their start");
    ok(ctx.sources[3].buffer === S.noise && ctx.sources[4].buffer === S.side && ctx.sources[5].buffer === S.thump);
    eq([sound.made.length, sound.asked.length, ctx.decodes.length], [1, 1, 1], "(with the same context and the same song: nothing is fetched twice)");

    // back on its rest: silence, and the record stops
    T.take();
    T.moveArm(0);
    T.release();
    eq([S.voice, T.groove], [null, 0]);
    ok(ctx.sources.every((s) => s === thump || s === ctx.sources[5] || s.stopped !== null), "every sound of the record is stopped");
});

test("turntable: switched off with the needle down, the song slows to a stop, and goes on from there when on again", () => {
    const T = w.Turntable, S = w.Speaker;
    const lag = T.SPIN_UP / 1000;
    T.toggle();
    const ctx = sound.made[0];
    songArrives(ctx, steadySong(ctx, 60));
    needleTo(0.7);
    // put down the moment the platter starts: the sound comes up with it, low and soft at first
    eq(T.speed, 0);
    const [noise, song, thump] = ctx.sources;
    const voice = S.voice;
    ok(voice && thump, "sounding");
    for (const param of [noise.playbackRate, song.playbackRate, voice.gain.gain]) {
        eq(param.events, [["set", 0, 0], ["target", 1, 0, lag]], "from a standstill up to speed, as the platter does");
    }
    T.turn(600);
    near(T.groove, 600 - 600 * (1 - Math.exp(-1)), 1, "the side gets on slower while the record does");
    T.turn(9400);
    near(T.groove, 10000 - 600, 2, "then at its own pace");
    ok(T.level(T.groove) === 1, "the song is on");

    // off: the platter runs down, and so do pitch and loudness
    ctx.currentTime = 10;
    T.toggle();
    ok(!T.isOn && T.needleDown() && T.turning(), "off, the needle still on the turning record");
    ok(S.voice === voice && song.stopped === null, "it still sounds");
    for (const param of [noise.playbackRate, song.playbackRate, voice.gain.gain]) {
        eq(lastEvent(param), ["target", 0, 10, lag], "running down with the platter");
    }
    const before = T.groove;
    T.turn(300);
    ok(T.groove > before + 100 && T.groove < before + 300, "the side still gets on, slower: " + (T.groove - before));
    T.turn(20000);
    ok(!T.turning(), "stopped");
    near(T.groove, before + 600, 1, "some more of the side went by on the way");
    const stopped = T.groove;
    T.turn(5000);
    eq(T.groove, stopped, "and no more of it once it stands still");
    ok(S.voice === voice && song.stopped === null, "the needle is where it was, in the groove");
    eq(noise.playbackRate.events.length, 3, "(nothing is scheduled while nothing changes)");

    // on again: it picks up from there, without the needle landing again
    ctx.currentTime = 40;
    T.toggle();
    for (const param of [noise.playbackRate, song.playbackRate, voice.gain.gain]) {
        eq(lastEvent(param), ["target", 1, 40, lag], "back up to speed");
    }
    eq(ctx.sources.length, 3, "the same sounds go on: nothing starts again, no thump");
    T.turn(5000);
    near(T.groove, stopped + 5000 - 600, 2, "the side goes on from where it stopped");

    // a needle laid on the record of a player that is off: silent until it is switched on, and then no thump
    T.reset();
    eq(S.voice, null);
    const sofar = ctx.sources.length;
    needleTo(0.6);
    ok(T.needleDown() && !T.turning(), "on a record that stands still");
    eq([ctx.sources.length, S.voice], [sofar, null], "nothing to hear");
    T.toggle();
    eq(ctx.sources.length, sofar + 2, "switched on: the groove and the song");
    ok(ctx.sources[sofar].buffer === S.noise && ctx.sources[sofar + 1].buffer === S.side, "and no landing");
    eq(ctx.sources[sofar + 1].started.offset, 0, "from the beginning of the side");
});

/** Scene point on the record, so many cm from its middle, at an angle (rad) that grows clockwise seen from above. */
const recordSpot = (r, angle) => {
    const u = player();
    const c = u.deck.worldToLocal(u.label.getWorldPosition(vec()));
    return u.deck.localToWorld(vec(c.x + r * Math.cos(angle), c.y, c.z + r * Math.sin(angle)));
};
const recordPoint = (r, angle) => w.Monitor3D.toScreen(recordSpot(r, angle));

test("turntable: the record is turned by hand, either way, whether the player is on or not", () => {
    const M = w.Monitor3D, T = w.Turntable;
    const stage = w.document.getElementById("stage3d");
    M.setView("turntable");
    const start = pose(), shadows = M.webgl.shadowMap;
    const from = recordPoint(11, 0.6);
    const cursor = () => w.getComputedStyle(w.document.elementFromPoint(from.x, from.y)).cursor;
    const hit = M.turntableAt(from.x, from.y);
    eq(hit.control, "record", "the record under its own picture");
    near(hit.point.distanceTo(recordSpot(11, 0.6)), 0, 3, "at the point of it that is drawn there");
    for (const r of [0.1, 3, 14.8]) {
        const pt = recordPoint(r, 2.5);
        eq(M.turntableAt(pt.x, pt.y).control, "record", "all of it, label and spindle too: " + r);
    }
    pointerAt("pointermove", from);
    ok(stage.classList.contains("is-over-record"), "the pointer shows it can be taken");
    eq(cursor(), "move");

    // taken, with the player off: it goes round with the pointer, clockwise
    M.render();
    pointerAt("pointerdown", from);
    ok(T.gripped && stage.classList.contains("is-holding-record"), "in the hand");
    eq(cursor(), "grabbing");
    ok(!T.held, "(the arm is not)");
    T.turn(500);
    eq([T.angle, T.speed, T.turning()], [0, 0, false], "taking it does not turn it");
    pointerTo(recordPoint(11, 1.1));
    eq(T.angle, 0, "it follows as time goes by,");
    ok(T.turning());
    T.turn(16);
    ok(T.angle > 0.15 && T.angle < 0.5, "at once, if not in no time: " + T.angle);
    ok(T.speed > 0);
    T.turn(300);
    near(T.angle, 0.5, 0.01, "as far as the pointer went");
    near(player().platter.rotation.y, -T.angle, 1e-9, "label and all");
    ok(M.needsRender && !shadows.needsUpdate, "drawn, with the shadow it had");
    T.turn(300);
    T.turn(300);
    eq([T.speed, T.turning()], [0, false], "held still it stands still");

    // and back, further than it came; from nearer to the middle it is the same angle
    pointerTo(recordPoint(11, 0.3));
    pointerTo(recordPoint(7, -0.4));
    T.turn(50);
    ok(T.speed < 0, "backwards");
    T.turn(1000);
    near(T.angle, -1, 0.01, "as far as the pointer went back");
    // all the way round and on, the short way from each place to the next, also beside the record
    const before = T.angle;
    for (let a = -0.4; a < -0.4 + 2 * Math.PI + 0.5; a += 0.5) {
        pointerTo(recordPoint(a > 2 ? 17 : 9, a + 0.5));
        T.turn(1000);
    }
    near(turned(before, T.angle), 14 * 0.5 - 2 * Math.PI, 0.02, "once round, and a little more");
    // over the spindle there is no hold of it: what the pointer does there turns nothing
    pointerTo(recordPoint(9, 0.1));
    T.turn(1000);
    const held = T.angle;
    for (const a of [0.1, 1.7, 3.2, 5]) pointerTo(recordPoint(0.8, a));
    pointerTo(recordPoint(9, 3));
    T.turn(1000);
    eq(T.angle, held, "through the middle and out on the other side");
    pointerTo(recordPoint(9, 3.2));
    T.turn(1000);
    near(turned(held, T.angle), 0.2, 0.01, "and from there it is held again");

    // thrown: it goes on by itself, slower and slower
    pointerTo(recordPoint(9, 3.6));
    T.turn(20);
    const thrown = T.speed, at = T.angle;
    ok(thrown > 0);
    pointerTo(recordPoint(9, 3.6), "pointerup");
    ok(!T.gripped && !stage.classList.contains("is-holding-record"), "let go");
    eq(T.speed, thrown, "at the speed it had");
    T.turn(300);
    ok(T.speed > 0 && T.speed < thrown && T.angle !== at, "turning on, slower");
    T.turn(20000);
    eq([T.speed, T.turning()], [0, false], "and off, it comes to a stop");
    const stopped = T.angle;
    pointerTo(recordPoint(9, 5));
    T.turn(1000);
    eq(T.angle, stopped, "no longer after the pointer");

    // a button let go where the page could not see it lets go of the record too
    pointerAt("pointerdown", from);
    ok(T.gripped);
    pointerAt("pointermove", from);
    ok(!T.gripped && !stage.classList.contains("is-holding-record"), "let go");

    // none of it is a drag of the scene; and the right button is the scene's
    near(pose().theta, start.theta, 1e-9, "the camera did not turn");
    near(pose().target.distanceTo(start.target), 0, 1e-9, "nor move");
    eq([M.view, line()], ["turntable", "|"]);
    drag(w.document.elementFromPoint(from.x, from.y), 60, 0, from, 2);
    ok(!T.gripped && T.angle === stopped, "the right button does not take it");
    ok(pose().target.distanceTo(start.target) > 1, "it drags the scene, as anywhere");

    // under the shut dust cover it is out of reach, and the cover does not come down on the hand
    M.setView("turntable");
    T.grab();
    eq([w.Lid.take(), w.Lid.held], [false, false], "the cover stays up while the record is in the hand");
    T.letGo();
    w.Lid.take();
    w.Lid.moveTo(0);
    w.Lid.release();
    pointerAt("pointerdown", from);
    ok(!T.gripped && w.Lid.held, "shut, it is the cover that is taken");
    pointerTo(from, "pointerup");
});

test("turntable: the hand on a playing record stops the motor's hold of it; let go, it is back at its speed", () => {
    const T = w.Turntable;
    T.toggle();
    needleTo(0.7);
    T.turn(10000);
    near(T.speed, fullSpeed(), fullSpeed() / 1000);
    const groove = T.groove;
    T.grab();
    T.turn(16);
    eq([T.speed, T.turning(), T.playing()], [0, false, true], "stopped by the hand, with the motor on");
    T.turn(5000);
    eq(T.groove, groove, "the side stands still under the needle");

    // the side goes by as the record does: forwards, faster than it should...
    for (let i = 0; i < 20; i++) { T.push(fullSpeed() * 16 * 3); T.turn(16); }
    near(T.speed / fullSpeed(), 3, 0.01, "three times as fast");
    T.turn(1000);
    near(T.groove, groove + 20 * 16 * 3, 1, "and three times as much of the side");
    // ...and backwards
    for (let i = 0; i < 20; i++) { T.push(-fullSpeed() * 16 * 2); T.turn(16); }
    near(T.speed / fullSpeed(), -2, 0.01, "backwards, twice as fast");
    T.turn(1000);
    near(T.groove, groove + 20 * 16, 1, "the side goes back");
    // the beginning of the side is as far back as it goes; the record turns on
    T.push(-200);
    const angle = T.angle;
    T.turn(40);
    T.turn(5000);
    eq(T.groove, 0, "not before its beginning");
    ok(T.angle !== angle);
    T.push(fullSpeed() * 1000);
    T.turn(5000);
    near(T.groove, 1000, 1, "and forwards from there");
    // a push that is no angle, or of a record nobody holds, is none
    T.push(NaN);
    T.turn(16);
    T.turn(16);
    eq([T.reach, T.speed], [0, 0]);

    // thrown backwards: it slows down, turns round, and gets back to its speed
    T.push(1000);
    T.turn(1000);
    T.push(-fullSpeed() * 16 * 4);
    T.turn(16);
    T.letGo();
    const back = T.speed, then = T.groove;
    ok(back < 0);
    T.push(5);
    eq(T.reach, 0, "(let go, it is pushed no more)");
    T.turn(100);
    ok(T.speed > back && T.speed < 0 && T.groove < then, "still backwards, slower");
    T.turn(6000);
    near(T.speed, fullSpeed(), fullSpeed() / 1000, "then at 33⅓ rpm again");
    ok(T.groove > then, "and on with the side");

    // there is an end to how fast it can be thrown
    T.grab();
    T.push(-500);
    T.turn(16);
    T.letGo();
    near(T.speed / fullSpeed(), -T.THROW, 1e-9);
    // with the needle up the side stays where it is
    T.take();
    const up = T.groove;
    T.grab();
    T.push(3);
    T.turn(1000);
    eq(T.groove, up);
    T.reset();
    eq([T.gripped, T.reach, T.speed], [false, 0, 0], "reset lets go of it");
});

test("turntable: turned by hand the song is heard faster, slower, or backwards", () => {
    const T = w.Turntable, S = w.Speaker;
    const push = (pace) => { T.push(fullSpeed() * 16 * pace); T.turn(16); };
    T.toggle();
    const ctx = sound.made[0];
    // (a song that says where it is: each sample its own place)
    const tune = steadySong(ctx, 60);
    tune.getChannelData(0).forEach((v, i, a) => { a[i] = i / a.length; });
    songArrives(ctx, tune);
    needleTo(0.7);
    T.turn(20000);
    const voice = S.voice, [noise, song] = ctx.sources;
    eq(ctx.sources.length, 3);

    // the hand stops it: pitch and loudness go to nothing at once, not as slowly as the platter would
    ctx.currentTime = 20;
    T.grab();
    T.turn(16);
    for (const param of [noise.playbackRate, song.playbackRate, voice.gain.gain]) {
        eq(lastEvent(param), ["target", 0, 20, S.STEER], "stopped");
    }
    ok(S.STEER < 0.05 && S.voice === voice && song.stopped === null, "the sounds wait");

    // forwards: higher with the speed, but no louder than the record is
    for (let i = 0; i < 40; i++) push(2.5);
    near(lastEvent(song.playbackRate)[1], 2.5, 0.01, "two and a half times as fast");
    near(lastEvent(noise.playbackRate)[1], 2.5, 0.01, "crackle and all");
    eq(lastEvent(voice.gain.gain)[1], 1, "as loud as ever");
    for (let i = 0; i < 40; i++) push(0.5);
    near(lastEvent(song.playbackRate)[1], 0.5, 0.01, "slower: lower");
    near(lastEvent(voice.gain.gain)[1], 0.5, 0.01, "and softer");
    eq(ctx.sources.length, 3, "the same sounds all the while");

    // backwards: a browser cannot play that, so the same sounds start the wrong way round, from where the needle is
    ctx.currentTime = 22;
    push(-6);
    ok(T.speed < 0);
    eq(ctx.sources.length, 5, "two new sounds, and no thump");
    const [noiseBack, songBack] = ctx.sources.slice(3);
    ok(noiseBack.loop && !songBack.loop);
    eq([noiseBack.buffer.length, songBack.buffer.length], [S.noise.length, S.side.length]);
    const there = S.side.getChannelData(0), back = songBack.buffer.getChannelData(0), n = there.length;
    for (const i of [0, 1, 30000, 200000, n - 1]) ok(back[i] === there[n - 1 - i], "the side the wrong way round, at " + i);
    eq(songBack.buffer.numberOfChannels, 2);
    ok(there[200000] > there[100000], "(the side itself is as it was)");
    near(songBack.started.offset, S.side.duration - T.groove / 1000, 1e-9, "from the needle's place of the side");
    near(noiseBack.started.offset, S.noise.duration - T.groove / 1000 % S.noise.duration, 1e-9, "the scratch at its place of the record too");
    near(songBack.playbackRate.events[0][1], S.pace(), 1e-9, "at the speed it has,");
    ok(songBack.playbackRate.events.every((e) => e[1] >= 0), "which is no negative number");
    ok(song.stopped > 22 && song.stopped < 22.1 && noise.stopped === song.stopped, "the others stop");
    eq(lastEvent(song.to[0].gain), ["target", 0, 22, S.FLIP], "fading out");
    eq(songBack.to[0].gain.events, [["set", 0, 22], ["target", S.VOLUME, 22, S.FLIP]], "as these fade in");
    ok(songBack.to[0].to[0] === voice.gain && S.voice === voice && voice.song === songBack);
    for (let i = 0; i < 40; i++) push(-1.5);
    near(lastEvent(songBack.playbackRate)[1], 1.5, 0.01, "half as fast again, backwards");
    eq(ctx.sources.length, 5);

    // forwards again, and back: each time from where the needle is, with the copies already made
    push(8);
    eq(ctx.sources.length, 7);
    ok(ctx.sources[6].buffer === S.side && ctx.sources[5].buffer === S.noise, "the right way round");
    near(ctx.sources[6].started.offset, T.groove / 1000, 1e-9);
    push(-12);
    eq(ctx.sources.length, 9);
    ok(ctx.sources[8].buffer === songBack.buffer, "nothing is turned round twice");

    // thrown backwards: heard so until the motor has it turning forwards, then up to speed as ever
    for (let i = 0; i < 10; i++) push(-3);
    ctx.currentTime = 30;
    T.letGo();
    T.turn(16);
    ok(T.speed < 0);
    near(lastEvent(ctx.sources[8].playbackRate)[1], S.pace(), 1e-9, "slowing down with the record");
    eq(lastEvent(ctx.sources[8].playbackRate)[3], S.STEER);
    while (T.speed < 0) T.turn(16);
    eq(ctx.sources.length, 11, "round it goes");
    const last = ctx.sources[10];
    ok(last.buffer === S.side && ctx.sources[8].stopped !== null);
    near(last.started.offset, T.groove / 1000, 1e-9);
    eq([lastEvent(last.playbackRate), lastEvent(voice.gain.gain)], [["target", 1, 30, T.SPIN_UP / 1000], ["target", 1, 30, T.SPIN_UP / 1000]], "back up to speed with the platter");
    const scheduled = last.playbackRate.events.length;
    T.turn(16);
    T.turn(5000);
    eq([ctx.sources.length, last.playbackRate.events.length], [11, scheduled], "and nothing more to do");

    // let go while it turns forwards: the same sounds go on
    T.grab();
    for (let i = 0; i < 10; i++) push(2);
    T.letGo();
    eq(ctx.sources.length, 11);
    eq(lastEvent(last.playbackRate), ["target", 1, 30, T.SPIN_UP / 1000]);

    // the arm lifted: silence, whatever the hand does
    T.take();
    eq(S.voice, null);
    T.grab();
    push(-3);
    push(3);
    eq([S.voice, ctx.sources.length], [null, 11], "nothing to hear of it");
});

test("turntable: turned by hand past the ends of the song, or with the player off, it sounds as it should", () => {
    const T = w.Turntable, S = w.Speaker;
    const push = (ms) => { T.push(fullSpeed() * ms); T.turn(2000); };
    // off, the needle on a record that stands still: silent until a hand takes the record
    needleTo(0.7);
    eq(sound.made.length, 0);
    T.grab();
    eq(sound.made.length, 1, "the hand is what lets the page sound");
    const ctx = sound.made[0];
    eq(ctx.sources.length, 1, "the groove, and no thump");
    eq(ctx.sources[0].playbackRate.events[0], ["set", 0, 0], "still standing");
    push(-500);
    eq(T.groove, 0);
    ok(S.voice.back && S.voice.song === null, "backwards from the beginning: the bare groove");
    // the song arrives with the record turned back to its beginning: it has nothing to say there
    songArrives(ctx, steadySong(ctx, 60));
    eq(S.voice.song, null);
    push(5000);
    ok(S.voice.song && !S.voice.back && S.voice.song.buffer === S.side, "forwards, there it is");
    ok(lastEvent(S.voice.song.playbackRate)[1] > 0, "at the hand's speed, with the player off");

    // past the end there is no song, also backwards, until the needle is back in it
    push(60000);
    const sofar = ctx.sources.length;
    push(-1000);
    eq([ctx.sources.length, S.voice.song], [sofar + 1, null], "after the end: only the groove turns back");
    push(-20000);
    const song = S.voice.song;
    ok(song && ctx.sources.length === sofar + 2, "back in it, it is heard");
    near(song.started.offset, S.side.duration - T.groove / 1000, 1e-9, "from there");

    // thrown with the player off: it runs down to silence
    T.push(fullSpeed() * 40);
    T.turn(16);
    T.letGo();
    eq(lastEvent(S.voice.gain.gain), ["target", 0, 0, T.SPIN_UP / 1000], "as when switched off");
    T.turn(20000);
    ok(!T.turning());

    // no Web Audio: it turns in silence
    T.reset();
    Object.assign(S, { ctx: null, out: null, noise: null, thump: null, side: null, voice: null, asked: false, Context: null });
    T.toggle();
    needleTo(0.7);
    T.grab();
    push(3000);
    push(-1000);
    near(T.groove, 2000, 1);
    eq(S.voice, null);
});

test("turntable: the song may come late or not at all, and a browser without sound breaks nothing", () => {
    const T = w.Turntable, S = w.Speaker;
    T.toggle();
    const ctx = sound.made[0];
    needleTo(0.7);
    // no song yet: the bare groove alone
    eq(ctx.sources.map((s) => s.buffer === S.noise || s.buffer === S.thump), [true, true], "only the crackle and the thump");
    T.turn(4000);
    near(T.groove, 3400, 2);
    // it arrives with the needle already in the song: it joins at that place of the side, at the record's speed
    ctx.currentTime = 4;
    songArrives(ctx, steadySong(ctx, 50));
    eq(ctx.sources.length, 3, "the song joins");
    const song = ctx.sources[2];
    ok(song.buffer === S.side && S.voice.song === song);
    near(song.started.offset, T.groove / 1000, 1e-9, "where the needle is");
    near(song.playbackRate.events[0][1], T.speed / T.fullSpeed(), 1e-9, "at the speed the record has");
    ok(song.to[0].to[0] === S.voice.gain, "through the same loudness as the groove");
    // and stops with the rest
    T.take();
    ok(song.stopped !== null && S.voice === null);
    // a needle put down after the excerpt would be over (a song decoded late): no song to start
    T.release();
    T.turn(50000);
    const sofar = ctx.sources.length;
    S.voice.song = null;
    S.playSong();
    eq(ctx.sources.length, sofar, "nothing of the song past its end");

    // a song shorter than the excerpt: the side ends with it
    eq(S.cut(ctx, steadySong(ctx, 10)).duration, T.LEAD_IN / 1000 + 10);
    // one channel stays one
    const mono = ctx.createBuffer(1, 8000, 8000);
    eq(S.cut(ctx, mono).numberOfChannels, 1);

    // the file never arrives, or cannot be decoded: the record crackles on
    T.reset();
    Object.assign(S, { side: null, asked: false });
    sound.asked.length = 0;
    T.toggle();
    eq(sound.asked.length, 1, "asked again");
    sound.asked[0].done(new ArrayBuffer(8));
    ctx.decodes[1].fail(new Error("not a sound"));
    needleTo(0.7);
    T.turn(10000);
    eq(S.side, null);
    ok(S.voice && S.voice.song === null && S.voice.sources.length === 1, "the bare groove alone");
    eq(sound.asked.length, 1, "and the file is not asked for again and again");

    // a browser that holds the sound back is asked to let it through
    T.reset();
    let resumed = 0;
    ctx.state = "suspended";
    ctx.resume = () => { resumed++; return Promise.reject(new Error("not allowed")); };
    T.toggle();
    needleTo(0.7);
    ok(resumed > 0, "the context is woken up");
    ok(S.voice, "and the player goes on as if it sounded");

    // no Web Audio at all, or one that fails: a silent record player, which still works
    for (const Context of [null, function () { throw new Error("no audio device"); }]) {
        T.reset();
        Object.assign(S, { ctx: null, out: null, noise: null, thump: null, side: null, voice: null, asked: false, Context });
        T.toggle();
        needleTo(0.7);
        T.turn(3000);
        ok(T.needleDown() && T.playing() && T.groove > 2000, "the record turns under the needle");
        eq([S.ctx, S.voice, S.Context], [null, null, null], "in silence");
        T.take();
        T.moveArm(0);
        T.release();
        T.toggle();
    }
});

test("turntable: the bare groove crackles, with a scratch at every turn; the needle lands with a thump", () => {
    const T = w.Turntable, S = w.Speaker;
    const rate = 44100;
    const peak = (a, from, to) => a.subarray(from, to).reduce((m, v) => Math.max(m, Math.abs(v)), 0);
    const loudest = (a, from, to) => a.subarray(from, to).reduce((best, v, i) => (Math.abs(v) > Math.abs(a[from + best]) ? i : best), 0);

    const groove = S.surface(rate);
    const turn = rate * 60 / T.RPM;
    eq(groove.length, 2 * turn, "two turns of the record (1.8 s each), to go round and round");
    eq(Array.from(S.surface(rate).subarray(0, 2000)), Array.from(groove.subarray(0, 2000)), "the same at every load");
    ok(groove.every((v) => isFinite(v)), "all of it is sound");
    // the scratch: the loudest thing of each turn, at the same place of it
    const first = loudest(groove, 0, turn), second = loudest(groove, turn, 2 * turn);
    eq(first, second, "the scratch comes round once a turn");
    near(first / turn, 0.31, 0.001, "at its place of the record");
    near(peak(groove, 0, groove.length), 0.3, 0.05, "clearly heard, far from clipping");
    // dust: clicks all over, well under the scratch, over a faint hiss that never stops
    const quiet = 0.03;
    let clicks = 0, hissing = true;
    for (let from = 0; from + 441 <= groove.length; from += 441) {
        const p = peak(groove, from, from + 441);
        if (p > quiet) clicks++;
        if (!(p > 0.002)) hissing = false;
    }
    ok(hissing, "the hiss is there in every 10 ms of it");
    ok(clicks > 20 && clicks < 180, "some of every 10 ms have a click, most have not: " + clicks + " of 360");
    const rms = Math.sqrt(groove.reduce((m, v) => m + v * v, 0) / groove.length);
    ok(rms > 0.003 && rms < 0.02, "it is a faint sound: " + rms);
    // the loop closes without a click of its own: nothing rings on at its end
    ok(peak(groove, groove.length - 220, groove.length) < quiet, "quiet where it starts again");
    // any sample rate
    eq(S.surface(8000).length, 2 * 8000 * 1.8);

    const thump = S.landing(rate);
    eq(thump.length, 0.4 * rate, "the landing is short");
    ok(thump.every((v) => isFinite(v)));
    const top = peak(thump, 0, thump.length);
    ok(top > 0.3 && top < 0.9, "a thump, not a bang: " + top);
    ok(loudest(thump, 0, thump.length) < 0.03 * rate, "loudest as it lands");
    ok(peak(thump, 0.3 * rate, thump.length) < 0.01, "and gone by its end");
    ok(S.NOISE * peak(groove, 0, groove.length) + top <= 1, "(with the crackle it does not clip)");
});

test("turntable: the record's file is only the beginning of the song", async () => {
    const T = w.Turntable, S = w.Speaker;
    eq(S.FILE, "record.mp3");
    let bytes = null;
    sound.get(S.FILE, (got) => { bytes = got; });
    await waitFor(() => bytes, 10000, "the record's song to load");
    ok(bytes instanceof w.ArrayBuffer, "its bytes");
    const head = new Uint8Array(bytes, 0, 2);
    ok(head[0] === 0xff && (head[1] & 0xe0) === 0xe0, "an MP3, with no tags in front");
    // a whole song would be some megabytes: this is the excerpt, and little more
    ok(bytes.byteLength > 200e3 && bytes.byteLength < 900e3, "about " + T.EXCERPT / 1000 + " s of it: " + bytes.byteLength + " bytes");
    ok(T.EXCERPT <= 45000 && T.FADE > 0 && T.FADE < T.EXCERPT, "and no more than that is played");
    // a file that is not there calls nobody back, and breaks nothing
    let called = false;
    sound.get("no-such-record.mp3", () => { called = true; });
    await sleep(500);
    ok(!called, "no file, no song");
});

test("turntable: a record left playing stops when the page goes to the CSS monitor", async () => {
    const T = w.Turntable, S = w.Speaker;
    T.toggle();
    const ctx = sound.made[0];
    songArrives(ctx, steadySong(ctx, 50));
    needleTo(0.7);
    T.turn(5000);
    ok(S.voice && T.turning(), "playing");
    await setViewport(400);
    try {
        // no frames turn it there, and there is no knob to stop it with
        eq([T.isOn, T.arm, T.speed, T.groove], [false, 0, 0, 0], "the player is off, its arm on its rest");
        eq(S.voice, null, "and silent");
        ok(ctx.sources.filter((s) => s.buffer !== S.thump).every((s) => s.stopped !== null), "every sound of the record is stopped");
    } finally {
        await setViewport(1000);
    }
    ok(!T.isOn && !T.turning() && S.voice === null, "back in 3D it stays so until someone switches it on");
    // nor does a record stay in a hand that is gone
    T.grab();
    await setViewport(400);
    try {
        ok(!T.gripped, "let go");
    } finally {
        await setViewport(1000);
    }
});

test("turntable: the last record of the row under the player shows its cover to the room", async () => {
    const M = w.Monitor3D;
    const u = player();
    const cover = u.cover;
    ok(cover && cover.isMesh, "the cover is a piece of its own");
    let part = cover;
    while (part.parent && part.parent !== M.scene) part = part.parent;
    eq(part.name, "turntable", "of the record player");

    // the picture
    await waitFor(() => M.parts.turntable.userData.loaded, 5000, "the pictures to load");
    const picture = cover.material.map.image;
    ok(/\/cover\.jpg$/.test(picture.src), "the picture is cover.jpg: " + picture.src);
    near(picture.naturalWidth, picture.naturalHeight, 2, "a square picture, as an LP's cover is");
    ok(/\/record\.jpg$/.test(u.label.material.map.image.src), "the label of the record on the platter is still its own");
    const canvas = document.createElement("canvas");
    canvas.width = picture.naturalWidth;
    canvas.height = picture.naturalHeight;
    canvas.getContext("2d").drawImage(picture, 0, 0);
    const px = (x, y) => [...canvas.getContext("2d").getImageData(Math.floor(canvas.width * x), Math.floor(canvas.height * y), 1, 1).data];
    const band = px(0.04, 0.04), name = px(0.14, 0.12);
    ok(band[0] > 130 && band[0] > band[1] + 80 && band[0] > band[2] + 60, "red at the top of the picture: " + band);
    ok(name[0] > 190 && name[1] > 170 && name[2] < name[0] - 40, "with the band's name in yellow on it: " + name);

    // where it is: the corners of the picture (top left, top right, bottom left, bottom right)
    const at = cover.geometry.attributes.position, uv = cover.geometry.attributes.uv;
    const corner = (x, y) => {
        for (let i = 0; i < at.count; i++) {
            if (uv.getX(i) === x && uv.getY(i) === y) return cover.localToWorld(vec(at.getX(i), at.getY(i), at.getZ(i)));
        }
        throw new Error("no corner of the cover at " + x + ", " + y);
    };
    const tl = corner(0, 1), tr = corner(1, 1), bl = corner(0, 0), br = corner(1, 0);
    near(tl.distanceTo(tr) / TT_CM, 31.5, 0.1, "as wide as a sleeve");
    near(tl.distanceTo(bl) / TT_CM, 31.5, 0.1, "and as high");
    // on the last sleeve of the row: the one nearest to the room's front, leaning on the others
    const sleeves = boxOf(u.sleeves), table = boxOf(u.table);
    near(bl.y, sleeves.min.y, 0.3 * TT_CM, "it stands on the board the records stand on");
    near(bl.z, sleeves.max.z, 0.2 * TT_CM, "on the side of the row's last record");
    ok(tl.z < bl.z - 5 * TT_CM, "which leans on the others: " + (bl.z - tl.z) / TT_CM);
    ok(tl.y > bl.y + 28 * TT_CM, "not lying down: " + (tl.y - bl.y) / TT_CM);
    ok(bl.z < table.max.z - 5 * TT_CM, "clear of the table's side: " + (table.max.z - bl.z) / TT_CM);
    // it faces the front of the room (where the views look from), upright and not mirrored
    const normal = tr.clone().sub(tl).cross(tl.clone().sub(bl)).normalize();
    ok(normal.z > 0.9 && normal.y > 0, "the picture faces the room's front, and a little up: " + normal.toArray());
    near(tl.y, tr.y, 0.1, "level");
    ok(tr.x > tl.x + 30 * TT_CM, "its right side is on the right, seen from there");

    // seen from the room: nothing stands in front of it, not even the records it leans on
    M.applyPose({ target: tl.clone().lerp(br, 0.5), theta: 1.0, phi: 1.2, radius: 2500 });
    M.markView("custom");
    M.render();
    const ray = new M.THREE.Raycaster();
    [[0.5, 0.5], [0.15, 0.85], [0.85, 0.85], [0.15, 0.15], [0.85, 0.15]].forEach(([x, y]) => {
        const point = bl.clone().lerp(br, x).add(tl.clone().sub(bl).multiplyScalar(y));
        ok(inWindow(M.toScreen(point)), "in the window (" + x + ", " + y + ")");
        ray.set(M.camera.position, point.clone().sub(M.camera.position).normalize());
        const first = ray.intersectObjects(Object.keys(M.parts).map((name) => M.parts[name]), true)[0];
        ok(first.object === cover, "the cover is what is seen there (" + x + ", " + y + ")");
        near(first.point.distanceTo(point), 0, 1, "at that point of it");
        eq(M.hitAt(M.toScreen(point).x, M.toScreen(point).y), { part: "turntable", code: null }, "and it is part of the record player");
    });
    // from behind the row it is not: the other records are
    M.applyPose({ target: tl.clone().lerp(br, 0.5), theta: 2.2, phi: 1.2, radius: 2500 });
    M.render();
    ray.set(M.camera.position, tl.clone().lerp(br, 0.5).sub(M.camera.position).normalize());
    ok(ray.intersectObjects([M.parts.turntable], true)[0].object !== cover, "from the other side the row hides it");
});

test("turntable: a double click on it zooms in on the player, with the record, the arm and the knob at hand", () => {
    const M = w.Monitor3D, T = w.Turntable;
    const stage = w.document.getElementById("stage3d");
    const u = player();
    ok(!w.document.getElementById("view-turntable"), "no button of the menu for it");
    // seen from the middle of the room
    const deck = boxOf(u.deck);
    M.applyPose({ target: deck.getCenter(vec()), theta: 1.2, phi: 1.2, radius: 5000 });
    M.markView("custom");
    M.render();
    const far = M.camera.position.distanceTo(deck.getCenter(vec()));
    const onRecord = () => M.toScreen(u.platter.localToWorld(vec(8, 1.5, 0)));
    eq(M.hitAt(onRecord().x, onRecord().y), { part: "turntable", code: null }, "the record is in sight");
    dblclickAt(onRecord());
    eq(M.view, "turntable", "double click on the record");
    eq(pressed(), [], "none of the menu's views");
    const view = M.poseOf("turntable");
    near(pose().radius, view.radius, 1e-3, "at its view's distance");
    near(pose().target.distanceTo(view.target), 0, 1e-3, "around the player (within what the camera may roam)");
    ok(M.camera.position.distanceTo(deck.getCenter(vec())) < far, "nearer than before");
    ok(M.camera.position.x > deck.max.x && M.camera.position.y > deck.max.y, "from the room, and from above");

    // the whole record, the arm and the knob are in the window, and nothing stands in front of them
    const record = u.platter.getWorldPosition(vec()).setY(boxOf(u.record).max.y);
    for (let a = 0; a < 8; a++) {
        const rim = record.clone().add(vec(Math.cos(a * Math.PI / 4), 0, Math.sin(a * Math.PI / 4)).multiplyScalar(14.8 * TT_CM));
        ok(inWindow(M.toScreen(rim)), "the record's rim is in the window: " + JSON.stringify(M.toScreen(rim)));
    }
    eq(firstSeen(record.clone().add(vec(8 * TT_CM, 0, 0))), "turntable", "the record is seen");
    const arm = M.toScreen(armSpot()), knob = knobPoint(), needle = M.toScreen(needleAt());
    ok(inWindow(arm) && inWindow(knob) && inWindow(needle), "arm, needle and knob are in the window");
    eq(M.turntableAt(arm.x, arm.y).control, "arm");
    eq(M.turntableAt(knob.x, knob.y).control, "knob");
    const top = boxOf(u.lid);
    ok(inWindow(M.toScreen(vec(top.min.x, top.max.y, (top.min.z + top.max.z) / 2))), "and so is the top of the open dust cover");

    // the wheel may come closer, but the orbit stays out of the player
    eq(M.controls.minDistance, view.min, "the view sets how close the camera may orbit");
    ok(view.min < view.radius, "room to come closer");
    for (let theta = -Math.PI; theta < Math.PI; theta += Math.PI / 4) {
        M.applyPose({ target: view.target, theta, phi: 1.2, radius: view.min });
        ok(!deck.containsPoint(M.camera.position), "the camera stays out of it (theta " + theta.toFixed(2) + ")");
    }

    // a double click on the arm zooms too (taking it twice moves nothing); from another item as well
    M.setView("turntable");
    wheel(stage, 300, M.toScreen(record));
    eq(M.view, "custom");
    dblclickAt(M.toScreen(armSpot()));
    eq(M.view, "turntable", "double click on the arm");
    eq([T.arm, T.held, T.isOn], [0, false, false], "which moved nothing");
    M.setView("free");
    eq(M.controls.minDistance, M.poseOf("free").min, "a named view puts the limit back");
});

// ----------------------------------------------------------------- guitar

/** The pieces of the guitar (see buildGuitar in monitor3d.js). */
const guitar = () => {
    w.Monitor3D.scene.updateMatrixWorld();
    return w.Monitor3D.parts.guitar.userData;
};
const STRINGS = [0, 1, 2, 3, 4, 5]; // (0 = the 6th, the lowest, on the left; 5 = the 1st)
/**
 * A spot of a string (scene point) where it lies when still, at a share of its sounding
 * length from the saddle (0) to the nut (1): by default over the soundhole. `aside`: so
 * many strings further right (0.5 = half way to the next one).
 */
const stringSpot = (string, share, aside) => {
    const at = (i) => {
        const s = guitar().strings[i];
        return s.localToWorld(vec(0, s.userData.length * (share === undefined ? 0.25 : share), 0));
    };
    return at(string).addScaledVector(at(1).sub(at(0)), aside || 0);
};
/** The same as a point of the page. */
const stringPoint = (string, share, aside) => w.Monitor3D.toScreen(stringSpot(string, share, aside));
/** How far the string's geometry is bowed to the side at its widest (cm), and at its two ends. */
const bowOf = (string) => {
    const s = guitar().strings[string], p = s.geometry.attributes.position;
    let middle = 0, ends = 0;
    for (let v = 0; v < p.count; v++) {
        const atEnd = p.getY(v) < 1e-6 || p.getY(v) > s.userData.length - 1e-6;
        if (atEnd) ends = Math.max(ends, Math.abs(p.getX(v)));
        else middle = Math.max(middle, Math.abs(p.getX(v)));
    }
    return { middle, ends };
};
/** Which strings the sounds of the fake audio context are of, in the order they were started. */
const plucked = (ctx) => ctx.sources.map((s) => w.Guitar.tones.indexOf(s.buffer));
/** How much of a pitch (Hz) there is in samples between two moments (s): the amplitude of that partial. */
const partialOf = (samples, rate, hz, from, to) => {
    const a = Math.round(from * rate), b = Math.round(to * rate);
    let re = 0, im = 0;
    for (let i = a; i < b; i++) {
        const window = 0.5 - 0.5 * Math.cos(2 * Math.PI * (i - a) / (b - a));
        re += window * samples[i] * Math.cos(2 * Math.PI * hz * i / rate);
        im += window * samples[i] * Math.sin(2 * Math.PI * hz * i / rate);
    }
    return 4 * Math.hypot(re, im) / (b - a);
};

test("guitar: six strings run from the saddle to the nut, the low ones wound, tuned E A D G B E", () => {
    const M = w.Monitor3D, G = w.Guitar;
    const u = guitar();
    eq(u.strings.length, 6, "six strings");
    eq(G.STRINGS.map((s) => s.note), ["E2", "A2", "D3", "G3", "B3", "E4"], "from the 6th to the 1st");
    near(G.STRINGS[1].hz, 110, 1e-9, "the A is an A");
    const steps = G.STRINGS.slice(1).map((s, i) => 12 * Math.log2(s.hz / G.STRINGS[i].hz));
    eq(steps.map(Math.round), [5, 5, 5, 4, 5], "a fourth from one to the next, but for the third between the 3rd and the 2nd");
    steps.forEach((step) => near(step, Math.round(step), 0.01, "in tune"));

    const body = boxOf(M.parts.guitar);
    const saddle = STRINGS.map((i) => stringSpot(i, 0)), nut = STRINGS.map((i) => stringSpot(i, 1));
    for (const i of STRINGS) {
        const s = u.strings[i];
        ok(s.isMesh && s.parent === M.parts.guitar, "string " + i + " is a piece of the guitar, of its own");
        near(s.userData.length, 65, 0.5, "65 cm sound, from the saddle to the nut");
        ok(nut[i].y > saddle[i].y + 60 * TT_CM, "upright, the nut at the top");
        ok(saddle[i].y > body.min.y && nut[i].y < body.max.y - 10 * TT_CM, "on the body and the neck, short of the head");
        ok(!s.castShadow, "too thin for a shadow that would have to follow it");
        eq(bowOf(i).middle <= s.geometry.parameters.radiusTop + 1e-6, true, "straight");
        if (!i) continue;
        ok(saddle[i].x > saddle[i - 1].x && nut[i].x > nut[i - 1].x, "from left to right");
        ok(saddle[i].x - saddle[i - 1].x > nut[i].x - nut[i - 1].x, "further apart at the bridge than at the nut");
        ok(nut[i].x - nut[i - 1].x > 0.7 * TT_CM, "a finger's room between two");
    }
    const thick = STRINGS.map((i) => u.strings[i].geometry.parameters.radiusTop);
    ok(thick[0] > thick[1] && thick[1] > thick[2] && thick[3] > thick[4] && thick[4] > thick[5], "each kind thinner the higher it sounds: " + thick);
    ok(thick.every((r) => r > 0.03 && r < 0.07), "about a millimetre across");
    ok(u.strings[0].material === u.strings[2].material && u.strings[3].material === u.strings[5].material, "three of a kind, twice");
    ok(u.strings[2].material !== u.strings[3].material, "wound ones and plain ones");

    // nobody has touched it: still and silent
    eq([G.swing, G.ringing()], [[0, 0, 0, 0, 0, 0], false]);
    eq(u.strings.map((s) => s.userData.bent), [0, 0, 0, 0, 0, 0]);
    eq([sound.made.length, sound.asked.length], [0, 0]);
});

test("guitar: a click on a string plucks it: its note sounds, and the string swings until it comes to rest", async () => {
    const M = w.Monitor3D, G = w.Guitar, S = w.Speaker;
    const stage = w.document.getElementById("stage3d");
    const shadows = M.webgl.shadowMap;
    const u = guitar();
    M.setView("guitar");
    const start = pose();

    // every string is found where it is drawn, all along its sounding length
    for (const i of STRINGS) {
        for (const share of [0.03, 0.25, 0.6, 0.97]) {
            const pt = stringPoint(i, share);
            ok(inWindow(pt), "string " + i + " is in the window at " + share);
            eq(M.stringAt(pt.x, pt.y), i, "string " + i + " at " + share + " of its length");
            eq(M.hitAt(pt.x, pt.y), { part: "guitar", code: null });
        }
    }
    // a string is a hair's breadth: beside it, it is still the nearest one, up to half way to the next
    const at = (string, share, aside) => {
        const pt = stringPoint(string, share, aside);
        return M.stringAt(pt.x, pt.y);
    };
    eq([at(2, 0.25, 0.4), at(2, 0.25, 0.6), at(2, 0.25, -0.4)], [2, 3, 2], "between two strings");
    eq([at(0, 0.25, -0.4), at(5, 0.25, 0.4)], [0, 5], "just outside the outer ones");
    eq([at(0, 0.25, -0.7), at(5, 0.25, 0.7), at(0, 0.25, -6)], [null, null, null], "further out it is the soundboard");
    eq(M.hitAt(stringPoint(0, 0.25, -6).x, stringPoint(0, 0.25, -6).y), { part: "guitar", code: null }, "(of the guitar)");
    eq([at(2, 1.04), at(2, -0.01)], [null, null], "past the nut and behind the saddle no string sounds");
    // the pointer shows where a click plays
    pointerAt("pointermove", stringPoint(3));
    ok(stage.classList.contains("is-over-string"), "over a string");
    pointerAt("pointermove", stringPoint(0, 0.25, -6));
    ok(!stage.classList.contains("is-over-string"), "not over the soundboard");

    // a click on the 5th string, the A
    M.render();
    const pt = stringPoint(1);
    pointerAt("pointerdown", pt);
    eq(sound.made.length, 1, "the click is what lets the page sound");
    const ctx = sound.made[0];
    eq(sound.asked.length, 0, "and nothing is fetched for it: its tone is worked out here, and the record's song is none of its business");
    eq(ctx.sources.length, 1, "one sound starts");
    const first = ctx.sources[0];
    ok(first.buffer === G.tones[1] && !first.loop, "that string's tone, once");
    eq(first.started, { when: 0, offset: 0 }, "from its start, now");
    ok(first.to[0].gain.value === G.VOLUME && first.to[0].to[0] === S.out && S.out.to[0] === ctx.destination, "out through the page's audio context");
    eq(first.buffer.getChannelData(0).length, G.tone(1, ctx.sampleRate).length, "(made for that context)");
    eq(G.tones.filter(Boolean).length, 1, "only the tone that was needed is made");
    // and it swings: pulled to one side and let go
    eq([G.swing, G.ringing()], [[0, 1, 0, 0, 0, 0], true]);
    const pulled = u.strings[1].userData.bent, thick = u.strings[1].geometry.parameters.radiusTop;
    ok(Math.abs(pulled) > 0.15 && Math.abs(pulled) < 0.4, "bowed to one side, less than half way to the next string: " + pulled);
    near(bowOf(1).middle, Math.abs(pulled) + thick, thick / 4, "its middle is where it is furthest");
    ok(bowOf(1).ends <= thick + 1e-6, "its ends stay at the saddle and the nut");
    eq(STRINGS.map((i) => u.strings[i].userData.bent !== 0), [false, true, false, false, false, false], "the others lie still");
    ok(M.needsRender, "the scene is drawn again");
    ok(!shadows.needsUpdate, "but no shadow is worked out again for it");
    pointerAt("pointerup", pt);
    ok(!stage.classList.contains("is-strumming"), "let go");

    // time goes by: it swings to both sides, less and less
    const sides = new Set();
    let widest = 1;
    for (let ms = 0; ms < 400; ms += 5) {
        G.pass(5);
        near(u.strings[1].userData.bent / pulled, G.sway(1), 1e-9, "the model's string is where the guitar says");
        sides.add(Math.sign(u.strings[1].userData.bent));
        ok(G.swing[1] < widest, "less and less");
        widest = G.swing[1];
    }
    ok(sides.has(1) && sides.has(-1), "to both sides");
    near(G.swing[1], Math.exp(-400 / G.RING), 1e-9, "dying away");
    near(G.age[1], 400, 1e-9);
    G.pass(5000);
    eq([G.swing, G.ringing(), u.strings[1].userData.bent], [[0, 0, 0, 0, 0, 0], false, 0], "then it lies still");
    ok(bowOf(1).middle <= thick + 1e-6, "straight again");

    // each frame makes it swing for as long as the last one took, and asks for the next while it swings
    pointerAt("pointerdown", pt);
    pointerAt("pointerup", pt);
    M.render();
    M.rangAt = 0;
    M.ring(1000);
    ok(!M.needsRender && G.age[1] === 0, "(the first frame only starts the clock)");
    M.ring(1016);
    eq(G.age[1], 16, "a frame of 16 ms");
    ok(M.needsRender && !shadows.needsUpdate, "a swinging string asks for the next frame");
    M.ring(9000);
    ok(!G.ringing(), "at rest");
    M.render();
    M.ring(9016);
    ok(!M.needsRender, "and a guitar at rest asks for nothing");

    // plucked again while it still sounds: what was left of the note stops, as under the finger
    ctx.currentTime = 2;
    pointerAt("pointerdown", pt);
    pointerAt("pointerup", pt);
    eq(ctx.sources.length, 3);
    const [, second, third] = ctx.sources;
    ok(first.stopped > 0 && first.stopped < 0.2, "(the first note was stopped by the second: " + first.stopped + ")");
    ok(second.stopped > 2 && second.stopped < 2.2, "the second note was stopped by the third: " + second.stopped);
    ok(third.buffer === first.buffer && third.started.when === 2 && third.stopped === null, "the same tone, anew");
    eq(lastEvent(second.to[0].gain).slice(0, 3), ["target", 0, 2], "(faded quickly rather than cut: no click)");
    // another string leaves it ringing
    const other = stringPoint(4, 0.5);
    pointerAt("pointerdown", other);
    pointerAt("pointerup", other);
    eq(plucked(ctx), [1, 1, 1, 4], "the 2nd string");
    ok(ctx.sources[3].buffer !== first.buffer && third.stopped === null, "its own tone, and the 5th goes on sounding");
    eq([G.swing[1], G.swing[4]], [1, 1]);

    // none of it is a drag of the scene, or anything typed
    near(pose().theta, start.theta, 1e-9, "the camera did not turn");
    near(pose().target.distanceTo(start.target), 0, 1e-9, "nor move");
    eq(M.view, "guitar");
    eq(line(), "|");

    // two clicks on a string are two notes: seen from as near as this, the camera stays where it is
    wheel(stage, -200, { x: Math.round(pt.x), y: Math.round(pt.y) });
    eq(M.view, "custom");
    const closer = stringPoint(1);
    eq(M.stringAt(closer.x, closer.y), 1);
    dblclickAt(closer);
    eq(M.view, "custom", "a double click on a string leaves the camera alone");
    dblclickAt(stringPoint(0, 0.1, -5));
    eq(M.view, "guitar", "one on the soundboard goes to the guitar's view, as before");
    // from across the room, where the strings cannot be told apart, it does zoom in
    M.setView("room");
    const far = stringPoint(2, 0.2);
    ok(M.stringAt(far.x, far.y) !== null, "a string from the room view");
    dblclickAt(far);
    eq(M.view, "guitar", "a double click on the strings from afar zooms in on the guitar");

    // it only exists in the 3D scene, and is not left swinging there
    const there = stringPoint(1);
    eq(M.stringAt(there.x, there.y), 1);
    const before = ctx.sources.length;
    G.pluck(3);
    await setViewport(400);
    try {
        eq(M.stringAt(there.x, there.y), null, "no guitar on the CSS monitor");
        eq([G.swing, G.ringing()], [[0, 0, 0, 0, 0, 0], false], "its strings are still");
        ok(ctx.sources.slice(before).every((s) => s.stopped !== null), "and silent");
    } finally {
        await setViewport(1000);
    }
    eq(guitar().strings.map((s) => s.userData.bent), [0, 0, 0, 0, 0, 0], "back in 3D they lie straight");
});

test("guitar: the pointer taken across the strings with its button down plucks each one it goes over", () => {
    const M = w.Monitor3D, G = w.Guitar;
    const stage = w.document.getElementById("stage3d");
    M.setView("guitar");
    const start = pose();

    // pressed on the soundboard, left of the strings: nothing sounds yet, and the scene is not taken hold of
    const left = stringPoint(0, 0.25, -2), right = stringPoint(5, 0.25, 2);
    eq([M.hitAt(left.x, left.y).part, M.stringAt(left.x, left.y)], ["guitar", null]);
    pointerAt("pointerdown", left);
    ok(stage.classList.contains("is-strumming"), "a strum begins");
    ok(!stage.classList.contains("is-dragging"), "not a drag of the scene");
    eq([sound.made.length, G.ringing()], [0, false], "no string was touched yet");
    // half way across: the three low ones, one after the other though the pointer went over them in one move
    pointerTo(stringPoint(2, 0.25, 0.5));
    const ctx = sound.made[0];
    eq(plucked(ctx), [0, 1, 2], "the 6th, the 5th and the 4th");
    ctx.sources.forEach((s, i) => near(s.started.when, i * 0.012, 1e-9, "a moment after the one before"));
    eq(G.swing, [1, 1, 1, 0, 0, 0], "and they swing");
    eq(guitar().strings.map((s) => s.userData.bent !== 0), [true, true, true, false, false, false]);
    // on to the other side: the other three
    pointerTo(right);
    eq(plucked(ctx), [0, 1, 2, 3, 4, 5], "all six, from the lowest up");
    // and back: the same strings the other way
    pointerTo(stringPoint(3, 0.25, 0.5));
    eq(plucked(ctx), [0, 1, 2, 3, 4, 5, 5, 4], "the 1st and the 2nd on the way back");
    // along the strings, between two of them, nothing is gone over
    pointerTo(stringPoint(3, 0.6, 0.5));
    pointerTo(stringPoint(3, 0.6, 0.1));
    eq(ctx.sources.length, 8, "none plucked by moving along them");
    pointerTo(stringPoint(3, 0.6, -0.1));
    eq(plucked(ctx).slice(8), [3], "until the next one is gone over");
    // past the nut the strings do not sound: coming back in elsewhere plucks nothing in between
    pointerTo(stringPoint(3, 1.1, -0.1));
    pointerTo(stringPoint(0, 1.1, -1));
    pointerTo(stringPoint(0, 0.9, -1));
    eq(ctx.sources.length, 9, "over the head, and back in beside the strings");
    pointerTo(stringPoint(0, 0.9, 0.5));
    eq(plucked(ctx).slice(9), [0], "then the 6th");
    // the pointer far off, where its ray hardly meets the strings' plane, is beside them all, no more
    pointerTo({ x: 5, y: stringPoint(0, 0.9).y });
    eq(plucked(ctx).slice(10), [0], "out to the left: over the 6th again");
    // let go: it plucks no more
    pointerTo(left, "pointerup");
    ok(!stage.classList.contains("is-strumming"), "let go");
    pointerTo(right);
    eq(ctx.sources.length, 11, "with the button up nothing is plucked");

    // pressed on a string (a little beside it): that one sounds at once, and is not gone over by leaving it
    pointerAt("pointerdown", stringPoint(2, 0.3, 0.3));
    eq(plucked(ctx).slice(11), [2], "the string under the press");
    pointerTo(stringPoint(2, 0.3, -0.3));
    pointerTo(stringPoint(2, 0.3, -0.45));
    eq(ctx.sources.length, 12, "to its other side: still the one pluck");
    // coming back over it is: then the ones after it
    pointerTo(stringPoint(4, 0.3, 0.2));
    eq(plucked(ctx).slice(12), [2, 3, 4], "back over it, and on over the next two");
    pointerTo(stringPoint(4, 0.3, 0.2), "pointerup");

    // the camera stayed where it was all along
    near(pose().theta, start.theta, 1e-9, "the camera did not turn");
    near(pose().target.distanceTo(start.target), 0, 1e-9, "nor move");
    eq(M.view, "guitar");
    eq(line(), "|");

    // the right button drags the scene, as anywhere, and plucks nothing
    const on = stringPoint(0, 0.25, -0.2);
    drag(w.document.elementFromPoint(on.x, on.y), 80, 0, on, 2);
    eq(ctx.sources.length, 15, "no string plucked with the right button");
    ok(pose().target.distanceTo(start.target) > 1, "the scene went with it");
    // and a drag that begins on the wall turns the camera, also when it goes over the strings
    M.setView("guitar");
    const wall = stringPoint(0, 0.25, -30);
    eq(M.hitAt(wall.x, wall.y).part, "room", "the wall beside the guitar");
    drag(w.document.elementFromPoint(wall.x, wall.y), stringPoint(5, 0.25, 3).x - wall.x, 0, wall);
    ok(Math.abs(pose().theta - start.theta) > 0.05, "the camera turned");
    eq(ctx.sources.length, 15, "and no string was plucked");
});

test("guitar: each string's tone is its own note, bright at first and dying away, worked out without any file", () => {
    const G = w.Guitar, S = w.Speaker;
    const rate = 22050;
    const rms = (x, from, to) => Math.sqrt(x.slice(Math.round(from * rate), Math.round(to * rate)).reduce((sum, v) => sum + v * v, 0) / Math.round((to - from) * rate));
    const lengths = [];
    for (const i of STRINGS) {
        const hz = G.STRINGS[i].hz, note = G.STRINGS[i].note;
        const x = G.tone(i, rate);
        const seconds = x.length / rate;
        lengths.push(seconds);
        ok(seconds > 2 && seconds <= G.TONE.seconds, note + " rings for some seconds: " + seconds);
        let peak = 0, step = 0;
        for (let n = 0; n < x.length; n++) {
            peak = Math.max(peak, Math.abs(x[n]));
            if (n) step = Math.max(step, Math.abs(x[n] - x[n - 1]));
        }
        near(peak, 1, 1e-6, note + " is as loud as a sound gets, no louder");
        eq([x[0], x[x.length - 1]], [0, 0], note + " starts from silence and ends in it");
        ok(step < 0.35, note + " has no click in it: " + step);
        // its pitch: the note, not the ones a semitone beside it
        const there = partialOf(x, rate, hz, 0.3, 1.3);
        ok(there > 0.02, note + " sounds at " + hz + " Hz: " + there);
        for (const beside of [-1, 1]) {
            const off = partialOf(x, rate, hz * Math.pow(2, beside / 12), 0.3, 1.3);
            ok(there > 20 * off, note + " is not the note beside it: " + there + " vs " + off);
        }
        // it dies away, and its upper partials sooner: bright when plucked, rounder after
        ok(rms(x, 0, 0.25) > 4 * rms(x, 1.75, 2), note + " dies away");
        const upper = (from, to) => partialOf(x, rate, 3 * hz, from, to) / partialOf(x, rate, hz, from, to);
        ok(upper(0, 0.25) > 0.05, note + " has overtones: " + upper(0, 0.25));
        ok(upper(1, 1.25) < 0.9 * upper(0, 0.25), note + " loses them first: " + upper(1, 1.25) + " after " + upper(0, 0.25));
        // the same every time
        eq([...G.tone(i, rate).slice(0, 200)], [...x.slice(0, 200)], note + " is the same at every pluck");
    }
    ok(lengths.every((s, i) => !i || s <= lengths[i - 1]) && lengths[5] < lengths[0], "the low strings ring longer: " + lengths);
    // whatever the rate of the audio context: nothing higher than it can carry
    const coarse = G.tone(5, 8000);
    ok(coarse.every((v) => Math.abs(v) <= 1 + 1e-6) && partialOf(coarse, 8000, G.STRINGS[5].hz, 0.3, 1.3) > 0.02, "at 8 kHz too");

    // where the browser has no sound, a string still swings when plucked
    S.Context = null;
    G.pluck(2);
    eq([G.swing[2], sound.made.length, !!G.voices[2]], [1, 0, false], "in silence");
    G.pass(10000);
    ok(!G.ringing());
    // and what is not a string is not plucked
    G.pluck(6);
    G.pluck(-1);
    eq(G.swing, [0, 0, 0, 0, 0, 0]);
});

// ------------------------------------------------- dust cover, blind, lamp, door

/**
 * A click at a page point, on something that leaves a drag to the camera (the
 * blind's slats): the pointer's button pressed and let go there, the camera controls getting both (a
 * scripted pointer cannot be captured, so that is taken out of their way).
 */
const tapAt = (pt) => {
    const stage = w.Monitor3D.stage();
    stage.setPointerCapture = stage.releasePointerCapture = () => {};
    pressAt(pt);
};
/** The right button pressed and let go at a page point. */
const rightPressAt = (pt) => {
    const stage = w.Monitor3D.stage();
    stage.setPointerCapture = stage.releasePointerCapture = () => {};
    w.document.elementFromPoint(pt.x, pt.y).dispatchEvent(new w.PointerEvent("pointerdown", {
        bubbles: true, cancelable: true, pointerId: 1, pointerType: "mouse", isPrimary: true, button: 2, buttons: 2, clientX: pt.x, clientY: pt.y,
    }));
    pointerAt("pointerup", pt);
    for (let i = 0; i < 300; i++) w.Monitor3D.controls.update();
};
/** Page points on the record player's dust cover: the middle of its top, and where that spot is with the cover at a share of its way up. */
const lidPoint = () => w.Monitor3D.toScreen(player().lid.localToWorld(vec(0, 5.2, 16)));
const lidSpotAt = (share) => {
    const M = w.Monitor3D, u = player();
    const open = new M.THREE.Matrix4().makeRotationX(-LID_OPEN * share);
    return M.toScreen(u.deck.localToWorld(vec(0, 5.2, 16).applyMatrix4(open).add(u.lid.position)));
};
let LID_OPEN = 0; // (how far it turns to stand open, rad: read from the model as the page starts)

test("lid: the record player's dust cover starts open; pulled down with the pointer it shuts over the record and the arm, and a click does nothing", () => {
    const M = w.Monitor3D, L = w.Lid, T = w.Turntable, u = player();
    const stage = w.document.getElementById("stage3d");
    const shadows = M.webgl.shadowMap;
    stage.setPointerCapture = stage.releasePointerCapture = () => {};
    M.setView("turntable");
    eq([L.isOpen, L.up, L.place(), L.held, L.moving()], [true, 1, 1, false, false], "the page starts with it open");
    const open = u.lid.rotation.x;
    LID_OPEN = -open;
    ok(open < -1.2, "standing on its hinges: " + open);
    const record = boxOf(u.record), stood = boxOf(u.lid);
    ok(stood.max.y > record.max.y + 20 * TT_CM, "high over the record");
    ok(u.lid.userData.lid === true && u.lid.material.transparent, "the clear cover is what is taken");
    const start = pose();

    // over it, the pointer shows it can be taken; a click does nothing
    const from = whole(lidPoint());
    ok(M.lidAt(from.x, from.y), "the dust cover is what is drawn there");
    pointerAt("pointermove", from);
    ok(stage.classList.contains("is-over-lid"), "the pointer is over it");
    eq(w.getComputedStyle(w.document.elementFromPoint(from.x, from.y)).cursor, "move");
    M.render();
    pressAt(from);
    eq([L.isOpen, L.up, L.held, L.moving()], [true, 1, false, false], "a click leaves it open");
    eq(u.lid.rotation.x, open);

    // taken, it comes down with the pointer
    pointerAt("pointerdown", from);
    eq([L.held, L.up], [true, 1], "in the hand, where it was");
    ok(stage.classList.contains("is-holding-lid"));
    heldMove(lidSpotAt(0.5));
    near(L.place(), 0.5, 0.03, "half way down with the pointer");
    near(u.lid.rotation.x, open * L.place(), 1e-9, "the model follows");
    near(lidPoint().y, lidSpotAt(0.5).y, 3, "the spot it was taken by is under the pointer");
    ok(!shadows.needsUpdate, "(it casts no shadow)");
    ok(!L.moving(), "it does nothing by itself in the hand");
    L.pass(2000);
    near(L.place(), 0.5, 0.03);
    heldMove(lidSpotAt(0.8));
    near(L.place(), 0.8, 0.03, "up a little again");
    heldMove(lidSpotAt(0.1));
    near(L.place(), 0.1, 0.03, "nearly shut");
    // and no further than shut
    heldMove({ x: lidSpotAt(0).x, y: stage.clientHeight - 4 });
    eq([L.place(), L.up], [0, 0], "pulled past the player: shut, and no further");
    near(u.lid.rotation.x, 0, 1e-9, "lying on the player");
    pointerAt("pointerup", { x: lidSpotAt(0).x, y: stage.clientHeight - 4 });
    eq([L.held, L.isOpen, L.up, L.moving()], [false, false, 0, false], "let go: shut");
    ok(!stage.classList.contains("is-holding-lid"));
    for (let i = 0; i < 300; i++) M.controls.update();
    near(pose().theta, start.theta, 1e-9, "the camera did not turn");
    near(pose().phi, start.phi, 1e-9);
    eq(M.view, "turntable");

    // shut, it is over the record and the arm, close above them
    const shut = boxOf(u.lid), arm = boxOf(u.arm);
    ok(shut.containsBox(record), "over the whole record");
    ok(shut.containsBox(arm), "and over the arm: " + JSON.stringify([shut, arm]));
    ok(shut.max.y < arm.max.y + 3 * TT_CM && shut.max.y < stood.max.y - 20 * TT_CM, "lying low");
    const deck = boxOf(u.deck);
    ok(shut.min.x >= deck.min.x && shut.max.x <= deck.max.x && shut.min.z >= deck.min.z && shut.max.z <= deck.max.z, "on the player, not past its edges");
    // so the arm is out of reach, but the knob, on the front, is not
    const armPt = M.toScreen(armSpot());
    eq(M.turntableAt(armPt.x, armPt.y), null, "the arm is under it");
    ok(M.lidAt(armPt.x, armPt.y), "the cover is what is met there");
    eq(M.turntableAt(knobPoint().x, knobPoint().y).control, "knob", "the knob is still at hand");
    // and a record plays on under it
    pressAt(knobPoint());
    needleTo(0.7);
    ok(T.isOn && T.playing(), "playing with the lid shut");
    const angle = T.angle;
    T.turn(500);
    ok(T.angle > angle, "the record turns");
    pressAt(whole(lidPoint()));
    eq([L.isOpen, L.up, L.moving()], [false, 0, false], "a click leaves it shut");

    // let go on the way, it does not stay there: it falls shut, or goes back up, whichever is nearer
    pointerAt("pointerdown", whole(lidPoint()));
    heldMove(lidSpotAt(0.3));
    near(L.place(), 0.3, 0.03, "lifted a little");
    const low = L.up;
    pointerAt("pointerup", whole(lidSpotAt(0.3)));
    eq([L.held, L.isOpen, L.moving()], [false, false, true], "let go low: it falls");
    eq(L.up, low, "(from where it was)");
    L.pass(L.SWING * 0.1);
    near(L.up, low - 0.1, 1e-9);
    ok(u.lid.rotation.x > open * L.place() - 1e-9 && u.lid.rotation.x < 0, "the model with it");
    L.pass(L.SWING);
    eq([L.up, L.moving()], [0, false], "shut");
    pointerAt("pointerdown", whole(lidPoint()));
    heldMove(lidSpotAt(0.7));
    near(L.place(), 0.7, 0.03, "lifted most of the way");
    const high = L.up;
    pointerAt("pointerup", whole(lidSpotAt(0.7)));
    eq([L.held, L.isOpen, L.moving()], [false, true, true], "let go high: it goes on up");
    // taken again on its way, it stops in the hand
    L.pass(L.SWING * 0.05);
    near(L.up, high + 0.05, 1e-9);
    const there = u.lid.rotation.x;
    const on = whole(lidPoint());
    ok(M.lidAt(on.x, on.y), "the lid, where it is by now");
    pointerAt("pointerdown", on);
    eq([L.held, L.moving()], [true, false], "taken on its way");
    L.pass(1000);
    eq(u.lid.rotation.x, there, "it stops where it is");
    pointerAt("pointerup", on);
    L.pass(L.SWING);
    eq([L.isOpen, L.up, L.moving()], [true, 1, false], "open again");
    near(u.lid.rotation.x, open, 1e-9);
    const armNow = M.toScreen(armSpot()); // (it lies on the record by now)
    eq(M.turntableAt(armNow.x, armNow.y).control, "arm", "and the arm is at hand again");
    ok(T.playing(), "the record played on all the while");

    // by itself (what the pointer does to it)
    L.moveTo(0.2);
    eq(L.up, 1, "nothing moves it that does not hold it");
    T.take();
    eq(L.take(), false, "not with the arm in the hand");
    eq(L.held, false);
    T.release();
    eq(L.take(), true);
    L.moveTo(0.25);
    near(L.place(), 0.25, 1e-9);
    L.moveTo(-2);
    eq(L.place(), 0);
    L.moveTo(5);
    eq(L.place(), 1);
    L.moveTo(NaN);
    eq(L.place(), 1);
    L.moveTo(0.5);
    L.release();
    eq(L.isOpen, false, "right in the middle, it falls");
    L.release();
    L.reset();
    eq([L.isOpen, L.up, L.held, u.lid.rotation.x], [true, 1, false, open], "reset: open at once");
});

test("lid: the right button and a double click are not for the dust cover; it goes on shutting when the 3D scene comes back", async () => {
    const M = w.Monitor3D, L = w.Lid, u = player();
    const stage = w.document.getElementById("stage3d");
    stage.setPointerCapture = stage.releasePointerCapture = () => {};
    M.setView("turntable");
    const open = u.lid.rotation.x;

    // the right button is the camera's
    rightPressAt(lidPoint());
    eq([L.isOpen, L.held, L.moving()], [true, false, false], "the right button does not take it");
    // a double click on it is the way to the player, like anywhere else on it: nothing was done to the lid
    const deck = boxOf(u.deck);
    M.applyPose({ target: deck.getCenter(vec()), theta: 1.2, phi: 1.2, radius: 5000 });
    M.markView("custom");
    M.render();
    const far = whole(lidPoint());
    ok(M.lidAt(far.x, far.y), "the dust cover, seen from afar");
    pressAt(far);
    pressAt(far);
    dblclickAt(far);
    eq(M.view, "turntable", "a double click on it zooms in on the player");
    eq([L.isOpen, L.up, L.held], [true, 1, false], "and it is as it was");

    // the CSS monitor has no record player: the lid is left as it is, and is the same when the scene is back
    L.take();
    L.moveTo(0.4);
    L.release();
    L.pass(L.SWING * 0.1);
    const up = L.up;
    try {
        await setViewport(600);
        ok(!M.enabled);
        eq([L.isOpen, L.up, L.moving()], [false, up, true], "as it was: falling");
    } finally {
        await setViewport(1000);
    }
    ok(M.enabled);
    near(u.lid.rotation.x, open * L.place(), 1e-9, "and drawn so again");
    M.hinge(1000);
    M.hinge(1000 + 3 * L.SWING); // (too long a frame)
    ok(L.moving(), "a frame that took too long counts for a tenth of a second");
    for (let now = 5000; L.moving() && now < 9000; now += 16) M.hinge(now);
    eq([L.up, L.moving()], [0, false], "it gets there once frames come again");
    near(u.lid.rotation.x, 0, 1e-9);
});

const blind = () => {
    w.Monitor3D.scene.updateMatrixWorld();
    return w.Monitor3D.parts.blind.userData;
};
/** Page points on the blind's wand, on the tassel of its cord, on the room's side of a slat (0 = the top one) and on its bottom rail. */
const wandPoint = () => w.Monitor3D.toScreen(blind().wand.getWorldPosition(vec()).add(vec(0, -800, 0)));
const cordPoint = () => w.Monitor3D.toScreen(blind().tassel.getWorldPosition(vec()).add(vec(0, -40, 0)));
const slatPoint = (i) => w.Monitor3D.toScreen(blind().slats[i].getWorldPosition(vec()).add(vec(-80, 0, -900)));
const railPoint = () => w.Monitor3D.toScreen(blind().rail.getWorldPosition(vec()).add(vec(-30, 0, -900)));
const slatHeights = () => blind().slats.map((slat) => slat.position.y);
/**
 * How much of the window is seen through from inside the room: the share of the lines
 * of sight, straight out through it between the top slat's place and the bottom rail's
 * with the blind down, that get to the garden.
 */
let windowSpan = null;
const seenThrough = () => {
    const M = w.Monitor3D, u = blind();
    const slat = boxOf(u.slats[0]);
    if (!windowSpan) windowSpan = { top: u.slats[0].position.y, bottom: u.rail.position.y };
    const ray = new M.THREE.Raycaster();
    let all = 0, out = 0;
    for (let z = slat.min.z + 150; z < slat.max.z - 150; z += 173) {
        for (let y = windowSpan.bottom + 40; y < windowSpan.top; y += 31) {
            ray.set(vec(slat.min.x - 3000, y, z), vec(1, 0, 0));
            const hit = ray.intersectObjects([M.parts.room, M.parts.blind], true).filter((h) => h.object.visible)[0];
            all++;
            if (hit.point.x > slat.max.x + 100) out++;
        }
    }
    return out / all;
};

test("blind: a venetian blind hangs in the window, down, with its slats open; a wand and a cord hang at its end", () => {
    const M = w.Monitor3D, B = w.Blind, u = blind();
    const walls = roomWalls();
    eq([B.isDown, B.down, B.lowered(), B.isShut, B.shut, B.turned(), B.moving()], [true, 1, 1, false, 0, 0, false], "the page starts with it down, its slats open");
    near(B.light(), B.GAPS, 1e-12, "what gets in is what gets between the slats");
    ok(B.GAPS > 0.2 && B.GAPS < 0.6);

    const box = boxOf(M.parts.blind);
    ok(box.max.x < walls.right && box.min.x > walls.right - 400, "it hangs on the right wall");
    ok(box.min.z > walls.back && box.max.z < walls.back + 200 * TT_CM, "in the window, near the back wall");
    ok(u.slats.length > 15, "slats: " + u.slats.length);
    const ys = slatHeights(), pitch = ys[0] - ys[1], tilt = u.slats[0].rotation.z;
    const width = u.slats[0].geometry.parameters.width;
    ok(tilt > 0.3 && tilt < 0.7, "tilted, the outer edge up: " + tilt);
    u.slats.forEach((slat, i) => {
        if (i) near(ys[i - 1] - ys[i], pitch, 1e-6, "evenly spaced");
        eq(slat.rotation.z, tilt, "all tilted alike");
        eq(slat.userData.blind, "turn", "a click on a slat that hangs turns them");
        ok(!slat.castShadow, "no shadow, like the room");
    });
    ok(width * Math.sin(tilt) < pitch, "open: one sees out between them");
    ok(width > pitch, "wide enough to shut");
    ok(u.rail.position.y < ys[ys.length - 1] && u.rail.position.y > ys[ys.length - 1] - pitch, "the bottom rail hangs under the last one");
    eq(u.rail.userData.blind, "pull", "a click on the bottom rail pulls the blind");
    M.parts.blind.traverse((o) => { if (o.isMesh) ok(!o.castShadow, "nothing of it casts a shadow"); });

    // the wand and the cord: in front of the slats, at the end nearer to the room
    const slats = boxOf(u.slats[0]), wand = boxOf(u.wand), tassel = boxOf(u.tassel);
    const middle = (slats.min.z + slats.max.z) / 2;
    for (const [name, thing] of [["wand", wand], ["tassel", tassel]]) {
        ok(thing.max.x < u.slats[0].position.x - width * Math.cos(tilt) / 2, "the " + name + " hangs in front of the slats");
        ok(thing.min.z > middle && thing.max.z < slats.max.z, "the " + name + " is at the end of the blind towards the room");
        ok(thing.max.y < ys[0] + 200 && thing.min.y > u.rail.position.y, "the " + name + " hangs beside the slats");
    }
    ok(wand.max.y - wand.min.y > 50 * TT_CM, "a long wand");
    ok(Math.abs((wand.min.z + wand.max.z) / 2 - (tassel.min.z + tassel.max.z) / 2) > 150, "wand and cord are well apart");
    eq([u.wand.userData.blind, u.tassel.userData.blind], ["turn", "pull"]);
    // too thin to be hit: each has room around it that is not drawn
    ok(!u.zones.turn.visible && !u.zones.pull.visible, "the room around them is not drawn");
    ok(boxOf(u.zones.turn).containsBox(wand), "around the wand");
    ok(boxOf(u.zones.pull).containsBox(tassel), "around the cord and its tassel");
    eq([u.zones.turn.userData.blind, u.zones.pull.userData.blind], ["turn", "pull"]);
    M.setView("blind");
    const beside = M.toScreen(u.wand.getWorldPosition(vec()).add(vec(0, -800, 60)));
    ok(M.cast(beside.x, beside.y).object === u.zones.turn, "beside the wand, the pointer still has it");
    const by = M.toScreen(u.tassel.getWorldPosition(vec()).add(vec(0, 300, 55)));
    ok(M.cast(by.x, by.y).object === u.zones.pull, "and beside the cord, the cord");

    // one sees out between the slats, and the sun gets in between them
    const through = seenThrough();
    ok(through > 0.2 && through < 0.7, "the garden shows between the slats: " + through);
    const sun = M.parts.room.userData.sun.uniforms;
    ok(sun.uGap.value > 0.3 && sun.uGap.value < 0.7, "strips of sunlight: " + sun.uGap.value);
    near(sun.uRail.value, boxOf(u.rail).min.y, 1e-6, "down to the bottom rail");
    near(M.light(), 1, 1e-12, "the room is as light as it starts");
});

test("blind: the wand turns its slats shut, and open again; shut, they let no daylight in", () => {
    const M = w.Monitor3D, B = w.Blind, u = blind();
    const sun = M.parts.room.userData.sun.uniforms;
    M.setView("blind");
    const ys = slatHeights(), pitch = ys[0] - ys[1], width = u.slats[0].geometry.parameters.width;
    const open = u.slats[0].rotation.z, gap = sun.uGap.value, through = seenThrough();

    let pt = wandPoint();
    eq(M.tapAt(pt.x, pt.y), "turn", "the wand is what is drawn there");
    tapAt(pt);
    eq([B.isShut, B.shut, B.moving()], [true, 0, true], "the slats start turning");
    eq(M.view, "blind", "the camera stayed");
    B.pass(B.TURN / 2);
    near(B.shut, 0.5, 1e-9);
    const half = u.slats[0].rotation.z;
    ok(half > open + 0.2, "the slats turn: " + half);
    u.slats.forEach((slat) => near(slat.rotation.z, half, 1e-9, "all alike"));
    ok(u.wand.rotation.y !== 0, "the wand turns around itself");
    near(sun.uGap.value, gap / 2, 1e-9, "the strips of sunlight get thinner");
    ok(M.level < 1 && M.level > 1 - M.LIGHT.day * B.GAPS, "and the room darker: " + M.level);
    B.pass(B.TURN);
    eq([B.shut, B.turned(), B.moving()], [1, 1, false], "shut");
    const shut = u.slats[0].rotation.z;
    ok(width * Math.sin(shut) > pitch + 5, "each slat reaches over the next");
    ok(shut < Math.PI / 2, "(none turned over)");
    eq(slatHeights(), ys, "they hang where they hung");
    eq(seenThrough(), 0, "nothing of the garden is seen");
    eq(sun.uGap.value, 0, "and no sunlight gets in");
    eq(B.light(), 0);
    near(M.level, 1 - M.LIGHT.day * B.GAPS, 1e-9, "the room has the lamp's light alone");
    near(M.lights.key.intensity, M.LIGHT.key * M.level, 1e-9);
    near(M.lights.fill.intensity, M.LIGHT.fill * M.level, 1e-9);
    B.pass(5000);
    eq(B.shut, 1, "and they stay shut");

    // a click on a slat does what the wand does; one while they turn turns them back
    pt = slatPoint(8);
    eq(M.tapAt(pt.x, pt.y), "turn", "a slat");
    tapAt(pt);
    eq([B.isShut, B.moving()], [false, true], "opening");
    B.pass(B.TURN * 0.3);
    near(B.shut, 0.7, 1e-9);
    const there = u.slats[0].rotation.z;
    tapAt(wandPoint());
    eq(B.isShut, true, "they turn back");
    eq(u.slats[0].rotation.z, there, "(not jumping anywhere)");
    B.pass(B.TURN * 0.1);
    near(B.shut, 0.8, 1e-9);
    tapAt(wandPoint());
    B.pass(B.TURN);
    eq([B.isShut, B.shut, B.moving()], [false, 0, false], "open again");
    near(u.slats[0].rotation.z, open, 1e-9);
    near(seenThrough(), through, 1e-9, "the garden is back");
    near(sun.uGap.value, gap, 1e-9);
    near(M.level, 1, 1e-9, "and the room as light as before");
    eq(B.isDown, true, "the wand does not pull the blind");
});

test("blind: the cord pulls it up, the slats gathering on the bottom rail, and lets it down again", () => {
    const M = w.Monitor3D, B = w.Blind, u = blind();
    const sun = M.parts.room.userData.sun.uniforms;
    M.setView("blind");
    const ys = slatHeights(), tilt = u.slats[0].rotation.z, pitch = ys[0] - ys[1];
    const rail = u.rail.position.y, tassel = u.tassel.position.y, through = seenThrough(), under = sun.uRail.value;

    let pt = cordPoint();
    eq(M.tapAt(pt.x, pt.y), "pull", "the cord's tassel is what is drawn there");
    tapAt(pt);
    eq([B.isDown, B.down, B.moving()], [false, 1, true], "the blind starts going up");
    eq(M.view, "blind", "the camera stayed");
    B.pass(B.DRAW / 2);
    near(B.down, 0.5, 1e-9);
    near(B.lowered(), 0.5, 1e-9);

    // half way: the slats the rail has got to lie on it, flat; the others hang as they did
    const now = slatHeights();
    ok(u.rail.position.y > rail + 5 * pitch, "the bottom rail is on its way up: " + (u.rail.position.y - rail));
    const hanging = u.slats.filter((slat, i) => now[i] === ys[i]), gathered = u.slats.filter((slat, i) => now[i] > ys[i]);
    ok(hanging.length > 5 && gathered.length > 5, "some hang, some are gathered: " + hanging.length + " + " + gathered.length);
    ok(u.slats.indexOf(gathered[0]) > u.slats.indexOf(hanging[hanging.length - 1]), "the lower ones are the gathered ones");
    ok(hanging.filter((slat) => slat.rotation.z === tilt && slat.userData.blind === "turn").length >= hanging.length - 1, "those that hang are tilted as before");
    gathered.forEach((slat, i) => {
        eq(slat.rotation.z, 0, "a gathered slat lies flat");
        eq(slat.userData.blind, "pull", "and a click on it pulls the blind");
        ok(slat.position.y > u.rail.position.y, "on the rail");
        if (i) ok(gathered[i - 1].position.y - slat.position.y > 5 && gathered[i - 1].position.y - slat.position.y < 15, "one on the other");
    });
    ok(gathered[0].position.y - u.rail.position.y < pitch + gathered.length * 15, "a thin bundle");
    near(sun.uRail.value, boxOf(u.rail).min.y, 1e-6, "the sun gets in under the blind");
    ok(sun.uRail.value > under + 5 * pitch);
    ok(sun.uStack.value >= gathered[0].position.y && sun.uStack.value < gathered[0].position.y + pitch, "not through the bundle");
    ok(B.light() > B.GAPS && B.light() < 1, "more daylight: " + B.light());
    ok(M.level > 1, "the room gets brighter than it starts: " + M.level);
    ok(seenThrough() > through + 0.15, "more of the garden is seen: " + seenThrough());
    ok(u.tassel.position.y < tassel - 10 * TT_CM, "the cord has come out: its tassel hangs lower");
    pt = M.toScreen(gathered[2].getWorldPosition(vec()).add(vec(-86, 0, -900)));
    eq(M.tapAt(pt.x, pt.y), "pull", "the bundle is the blind's to pull");

    B.pass(B.DRAW);
    eq([B.down, B.lowered(), B.moving()], [0, 0, false], "all the way up");
    const up = slatHeights();
    eq(up[0], ys[0], "the top slat is where it was");
    ok(up[0] - up[up.length - 1] < 2 * pitch, "all the slats in a bundle under the head rail: " + (up[0] - up[up.length - 1]));
    u.slats.forEach((slat) => eq(slat.rotation.z, 0, "flat"));
    ok(u.rail.position.y < up[up.length - 1] && u.rail.position.y > up[0] - 2 * pitch, "on the bottom rail");
    eq(B.light(), 1, "all the daylight");
    near(M.level, 1 + M.LIGHT.day * (1 - B.GAPS), 1e-9, "the room at its brightest");
    near(M.lights.key.intensity, M.LIGHT.key * M.level, 1e-9);
    ok(seenThrough() > 0.8, "the window is clear: " + seenThrough());
    near(sun.uGap.value > 0 ? 1 : 0, 1, 0, "(the slats are still open)");
    B.pass(5000);
    eq(B.down, 0, "and it stays up");
    // the wand still turns them, in the bundle: seen once the blind is down again
    tapAt(wandPoint());
    B.pass(B.TURN);
    eq(B.isShut, true);
    u.slats.forEach((slat) => eq(slat.rotation.z, 0, "still flat in the bundle"));
    eq(B.light(), 1, "which shuts nothing while the blind is up");
    tapAt(wandPoint());
    B.pass(B.TURN);

    // a click on the bundle or the rail lets it down; one on the way turns it round
    pt = railPoint();
    eq(M.tapAt(pt.x, pt.y), "pull", "the bottom rail");
    tapAt(pt);
    eq([B.isDown, B.moving()], [true, true], "coming down");
    B.pass(B.DRAW * 0.25);
    near(B.down, 0.25, 1e-9);
    const there = u.rail.position.y;
    tapAt(cordPoint());
    eq(B.isDown, false, "it turns round");
    eq(u.rail.position.y, there, "(not jumping anywhere)");
    B.pass(B.DRAW * 0.1);
    near(B.down, 0.15, 1e-9);
    ok(u.rail.position.y > there, "and goes back up from there");
    tapAt(cordPoint());
    B.pass(B.DRAW);
    eq([B.isDown, B.down, B.moving()], [true, 1, false], "down again");
    slatHeights().forEach((y, i) => near(y, ys[i], 1e-9, "every slat where it hung"));
    u.slats.forEach((slat) => near(slat.rotation.z, tilt, 1e-9, "tilted as before"));
    near(u.rail.position.y, rail, 1e-9);
    near(u.tassel.position.y, tassel, 1e-9, "the cord back up");
    near(seenThrough(), through, 1e-9);
    near(M.level, 1, 1e-9, "and the room as light as it started");
    eq(B.isShut, false, "the cord does not turn the slats");
});

test("blind: a drag that starts on it turns the camera; a double click from afar zooms in on the window, with the wand and the cord at hand", async () => {
    const M = w.Monitor3D, B = w.Blind, u = blind();
    const stage = w.document.getElementById("stage3d");
    ok(!w.document.getElementById("view-blind"), "no button of the menu for it");
    M.setView("blind");
    eq(pressed(), [], "none of the menu's views");
    const view = M.poseOf("blind");
    const box = boxOf(M.parts.blind), centre = box.getCenter(vec());
    const r = drawnBox(boxCorners(box.min, box.max));
    ok(r.left > 0 && r.right < stage.clientWidth && r.top > 0 && r.bottom < stage.clientHeight, "all of it is in the window: " + JSON.stringify(r));
    ok(Math.max(r.right - r.left, r.bottom - r.top) > 0.5 * Math.min(stage.clientWidth, stage.clientHeight), "filling it");
    ok(M.camera.position.x < box.min.x - 1000, "seen from inside the room");
    ok(M.camera.position.z > centre.z, "and from the side its wand and cord hang at");
    ok(box.containsPoint(pose().target), "the camera turns around it");
    for (const [name, pt] of [["wand", wandPoint()], ["cord", cordPoint()]]) {
        ok(inWindow(pt) && M.stage().contains(w.document.elementFromPoint(pt.x, pt.y)), "the " + name + " is in the window, clear of the menu");
    }
    eq([M.tapAt(wandPoint().x, wandPoint().y), M.tapAt(cordPoint().x, cordPoint().y)], ["turn", "pull"], "both at hand");
    eq(M.controls.minDistance, view.min, "the view sets how close the camera may orbit");
    ok(view.min < view.radius, "room to come closer");

    // a drag from a slat turns the camera, and the blind is left alone
    const start = pose();
    drag(stage, 160, 40, slatPoint(8));
    for (let i = 0; i < 300; i++) M.controls.update();
    ok(Math.abs(pose().theta - start.theta) > 0.05, "the camera turned");
    eq(M.view, "custom");
    eq([B.isShut, B.isDown, B.moving()], [false, true, false], "and the blind was left alone");
    M.setView("blind");
    rightPressAt(slatPoint(8));
    rightPressAt(cordPoint());
    eq([B.isShut, B.isDown, B.moving()], [false, true, false], "the right button does not work it");

    // from as near as its view, a double click is two clicks and the camera stays
    M.setView("blind");
    for (const pt of [slatPoint(8), cordPoint(), wandPoint()]) {
        tapAt(pt);
        tapAt(pt);
        dblclickAt(pt);
        eq(M.view, "blind", "the camera stays where it is");
        eq([B.isShut, B.isDown, B.moving()], [false, true, false], "twice: as it was");
    }
    // from across the room it is also the way to the window
    M.applyPose({ target: centre, theta: -1, phi: 1.35, radius: 10000 });
    M.markView("custom");
    M.render();
    const far = slatPoint(4);
    ok(M.camera.position.distanceTo(view.target) > view.radius * 1.2, "(further away than its view)");
    eq(M.hitAt(far.x, far.y), { part: "blind", code: null }, "the blind, seen from afar");
    tapAt(far);
    tapAt(far);
    dblclickAt(far);
    eq(M.view, "blind", "a double click from afar zooms in on the window");
    near(pose().radius, view.radius, 1e-3);
    eq([B.isShut, B.isDown], [false, true]);

    // the CSS monitor has no window: the blind is left as it is, and is the same when the scene is back
    B.pull();
    B.turn();
    B.pass(B.TURN / 2);
    const state = [B.isDown, B.down, B.isShut, B.shut];
    try {
        await setViewport(600);
        ok(!M.enabled);
        eq([B.isDown, B.down, B.isShut, B.shut], state, "as it was");
    } finally {
        await setViewport(1000);
    }
    ok(M.enabled);
    const rail = u.rail.position.y;
    M.haul(1000);
    M.haul(1000 + 3 * B.DRAW); // (too long a frame)
    ok(B.moving(), "a frame that took too long counts for a tenth of a second");
    ok(u.rail.position.y > rail, "it goes on once frames come again");
    for (let now = 9000; B.moving() && now < 14000; now += 16) M.haul(now);
    eq([B.down, B.shut, B.moving()], [0, 1, false], "up, its slats turned");
    B.reset();
    eq([B.isDown, B.down, B.isShut, B.shut], [true, 1, false, 0], "reset: down and open at once");
});

const ceilingLamp = () => w.Monitor3D.parts.lamp.userData;
const door = () => {
    w.Monitor3D.scene.updateMatrixWorld();
    return w.Monitor3D.parts.door.userData;
};
/** Page point of the rocker of the lamp's switch. */
const switchPoint = () => w.Monitor3D.toScreen(door().rocker.getWorldPosition(vec()));
/** How the ceiling lamp looks: [the bulb shines, the inside of its shade shines, its glow, the pool of light under it]. */
const lampLooks = () => {
    const u = ceilingLamp();
    return [u.bulb.material.emissiveIntensity > 0, u.inside.material.emissiveIntensity > 0, u.halo.visible, u.pool.visible];
};
/**
 * Draws a frame and tells how bright it came out: `all` = the mean of every pixel
 * (0 to 255), and `at(point)` = that of the pixels around a point of the scene.
 */
const drawn = () => {
    const M = w.Monitor3D;
    const gl = M.webgl.getContext(), canvas = M.webgl.domElement;
    const pixels = new Uint8Array(canvas.width * canvas.height * 4);
    M.render();
    gl.readPixels(0, 0, canvas.width, canvas.height, gl.RGBA, gl.UNSIGNED_BYTE, pixels); // (in the same task as the frame: it is still there)
    const mean = (x0, y0, x1, y1) => {
        let sum = 0, n = 0;
        for (let y = Math.max(y0, 0); y < Math.min(y1, canvas.height); y++) {
            for (let x = Math.max(x0, 0); x < Math.min(x1, canvas.width); x++) {
                const i = (y * canvas.width + x) * 4;
                sum += pixels[i] + pixels[i + 1] + pixels[i + 2];
                n++;
            }
        }
        return sum / (3 * n);
    };
    const scale = canvas.width / M.stage().clientWidth;
    return {
        all: mean(0, 0, canvas.width, canvas.height),
        at: (point) => {
            const pt = M.toScreen(point);
            const x = Math.round(pt.x * scale), y = Math.round(canvas.height - pt.y * scale);
            return mean(x - 4, y - 4, x + 5, y + 5);
        },
    };
};

test("lamp: a lamp hangs from the middle of the ceiling, lit, and its switch is on the wall by the door", () => {
    const M = w.Monitor3D, L = w.Lamp, u = ceilingLamp(), d = door();
    const walls = roomWalls();
    M.scene.updateMatrixWorld();
    eq(L.isOn, true, "the page starts with it on");
    const shade = boxOf(u.shade), bulb = boxOf(u.bulb);
    near((shade.min.x + shade.max.x) / 2, (walls.left + walls.right) / 2, 5, "in the middle of the room, from side to side");
    near((shade.min.z + shade.max.z) / 2, (walls.back + walls.front) / 2, 5, "and from back to front");
    ok(shade.max.y < walls.ceiling - 20 * TT_CM, "hanging down from the ceiling");
    ok(shade.min.y > walls.floor + 195 * TT_CM, "over head height: " + (shade.min.y - walls.floor) / TT_CM);
    let top = -Infinity;
    M.parts.lamp.traverse((o) => {
        if (!o.isMesh) return;
        ok(!o.castShadow, "it casts no shadow");
        if (o !== u.pool) top = Math.max(top, boxOf(o).max.y);
    });
    near(top, walls.ceiling, 3, "by a cord from a rose on the ceiling");
    ok(shade.containsBox(bulb), "the bulb is inside the shade");
    eq(lampLooks(), [true, true, true, true], "lit: bulb, shade, glow and the pool of light under it");
    const pool = boxOf(u.pool);
    ok(pool.min.y > walls.floor && pool.max.y < walls.floor + 30, "the pool lies on the floor");
    near((pool.min.x + pool.max.x) / 2, (shade.min.x + shade.max.x) / 2, 1, "right under the lamp");
    ok(pool.max.x - pool.min.x > 2 * (shade.max.x - shade.min.x), "wider than the shade");

    // the switch: a plate with a rocker, on the front wall beside the door's handle, at the height of a hand
    const plate = boxOf(d.plate), rocker = boxOf(d.rocker), leaf = boxOf(d.leaf), handle = boxOf(d.handle);
    near(plate.max.z, walls.front, 2, "on the front wall");
    const high = ((plate.min.y + plate.max.y) / 2 - walls.floor) / TT_CM;
    ok(high > 95 && high < 125, "at the height of a hand: " + high);
    ok(plate.max.x < leaf.min.x, "beside the door");
    ok(leaf.min.x - plate.max.x < 30 * TT_CM, "within reach of it: " + (leaf.min.x - plate.max.x) / TT_CM);
    ok((handle.min.x + handle.max.x) / 2 < (leaf.min.x + leaf.max.x) / 2, "on the side of its handle");
    ok(plate.min.x < rocker.min.x && plate.max.x > rocker.max.x && plate.min.y < rocker.min.y && plate.max.y > rocker.max.y, "the rocker is in the middle of the plate");
    ok(rocker.min.z < plate.min.z, "standing out of it");
    ok(d.plate.userData.switch === true && d.rocker.userData.switch === true, "both are the switch");
    ok(d.rocker.rotation.x < 0, "tipped to on");

    // the room's lights, as the page starts
    near(M.light(), 1, 1e-12, "as light as it starts");
    eq(M.level, M.light());
    near(M.lights.key.intensity, M.LIGHT.key, 1e-12);
    near(M.lights.fill.intensity, M.LIGHT.fill, 1e-12);
    near(M.scene.environmentIntensity, M.LIGHT.around, 1e-12);
    eq(M.lights.dusk.intensity, 0, "no need of the light of the dark");
    ok(M.LIGHT.day > 0.5 && M.LIGHT.day * w.Blind.GAPS < 0.5, "the lamp gives most of it, the blinded window the rest");

    // a double click on it: the whole room
    M.applyPose({ target: vec((shade.min.x + shade.max.x) / 2, shade.min.y, (shade.min.z + shade.max.z) / 2), theta: 0.4, phi: 1.5, radius: 3000 });
    M.markView("custom");
    M.render();
    const pt = M.toScreen(vec((shade.min.x + shade.max.x) / 2, (shade.min.y + shade.max.y) / 2, (shade.min.z + shade.max.z) / 2));
    eq(M.hitAt(pt.x, pt.y), { part: "lamp", code: null }, "the lamp is in sight");
    dblclickAt(pt);
    eq(M.view, "room", "a double click on the lamp shows the room");
});

test("lamp: a press on its switch turns it off, and another on again", () => {
    const M = w.Monitor3D, L = w.Lamp, B = w.Blind, d = door();
    const stage = w.document.getElementById("stage3d");
    const shadows = M.webgl.shadowMap;
    M.setView("door");
    M.render();
    let pt = switchPoint();
    ok(inWindow(pt), "the switch is in the door's view");
    ok(M.switchAt(pt.x, pt.y), "the switch is what is drawn there");
    eq(M.hitAt(pt.x, pt.y), { part: "door", code: null });
    const on = d.rocker.rotation.x;

    pressAt(pt);
    eq(L.isOn, false, "off");
    eq(lampLooks(), [false, false, false, false], "the lamp is dark: bulb, shade, glow, and no pool of light");
    ok(d.rocker.rotation.x > 0 && d.rocker.rotation.x === -on, "the rocker tipped over");
    near(M.light(), M.LIGHT.day * B.GAPS, 1e-12, "the room has the daylight that gets through the blind");
    eq(M.level, M.light());
    near(M.lights.key.intensity, M.LIGHT.key * M.level, 1e-12);
    near(M.lights.fill.intensity, M.LIGHT.fill * M.level, 1e-12);
    near(M.scene.environmentIntensity, M.LIGHT.around * M.level, 1e-12);
    ok(M.lights.dusk.intensity > 0, "and a little of the light of the dark");
    ok(!shadows.needsUpdate, "the shadows stay as they are");
    eq(M.view, "door", "the camera stayed");

    pt = switchPoint();
    ok(M.switchAt(pt.x, pt.y), "the rocker, tipped, is still there");
    pressAt(pt);
    eq(L.isOn, true, "on again");
    eq(lampLooks(), [true, true, true, true]);
    eq(d.rocker.rotation.x, on);
    near(M.level, 1, 1e-12, "the room as light as it started");
    // the plate around the rocker is the switch too
    const plate = boxOf(d.plate);
    const edge = M.toScreen(vec((plate.min.x + plate.max.x) / 2, plate.max.y - 0.7 * TT_CM, plate.min.z));
    ok(M.switchAt(edge.x, edge.y) && M.cast(edge.x, edge.y).object === d.plate, "the plate");
    pressAt(edge);
    eq(L.isOn, false, "a press on the plate works it as well");
    pressAt(edge);

    // a press that drags on turns no camera, and counts once
    const start = pose();
    drag(stage, 160, 40, switchPoint());
    for (let i = 0; i < 300; i++) M.controls.update();
    near(pose().theta, start.theta, 1e-9, "the camera did not turn");
    near(pose().phi, start.phi, 1e-9);
    eq(M.view, "door");
    eq(L.isOn, false, "one press: off");
    // the right button is the camera's
    M.setView("door");
    rightPressAt(switchPoint());
    eq(L.isOn, false, "the right button does not work it");
    // two presses are two presses: off and on, no change of view
    M.setView("door");
    M.zoomAt(switchPoint().x, switchPoint().y, 0.5);
    M.render();
    eq(M.view, "custom");
    const near1 = switchPoint();
    ok(M.switchAt(near1.x, near1.y));
    pressAt(near1);
    pressAt(near1);
    dblclickAt(near1);
    eq(M.view, "custom", "a double click on the switch leaves the camera where it is");
    eq(L.isOn, false, "on and off again");
    const leaf = boxOf(d.leaf);
    const onLeaf = M.toScreen(vec(leaf.min.x + 5 * TT_CM, (plate.min.y + plate.max.y) / 2, leaf.min.z));
    eq(M.hitAt(onLeaf.x, onLeaf.y), { part: "door", code: null });
    dblclickAt(onLeaf);
    eq(M.view, "door", "on the door beside it, it zooms in on the door");
    L.reset();
    eq([L.isOn, d.rocker.rotation.x], [true, on], "reset: on");
});

test("room light: the lamp off and the blind shut leave the room dark, but for the poster's lamp and the lamp on the shelves", () => {
    const M = w.Monitor3D, L = w.Lamp, B = w.Blind, K = M.LIGHT;
    const V = M.THREE.Vector3;
    M.setView("room");
    const spot = M.parts.poster.userData.lamp, cage = M.parts.shelf.userData.lamp;
    const print = M.parts.poster.userData.print.getWorldPosition(new V());
    const guitar = boxOf(M.parts.guitar), shelf = boxOf(M.parts.shelf);
    // (a bare stretch of the back wall, right of the guitar and above the plant)
    const wall = new V(guitar.max.x + 500, guitar.max.y, boxOf(M.parts.poster).min.z);
    eq(M.hitAt(M.toScreen(wall).x, M.toScreen(wall).y), { part: "room", code: null }, "(a bare stretch of wall)");
    const lit = drawn();
    ok(lit.all > 40, "a light room: " + lit.all);

    // the lamp off: the room has the daylight that gets between the slats
    L.toggle();
    near(M.level, K.day * B.GAPS, 1e-12);
    const dim = drawn();
    ok(dim.all < lit.all * 0.8 && dim.all > lit.all * 0.15, "dimmer: " + dim.all + " of " + lit.all);
    // and the blind shut: dark
    B.turn();
    B.pass(B.TURN);
    near(M.level, 0, 1e-12, "no light from the lamp or the window");
    eq([M.lights.key.intensity, M.lights.fill.intensity, M.scene.environmentIntensity], [0, 0, 0], "the room's lights are out, and nothing glints");
    eq(M.lights.dusk.intensity, K.dark, "only the faint light of the dark");
    ok(K.dark > 0 && K.dark < 0.3);
    const dark = drawn();
    ok(dark.all < lit.all * 0.2, "the room is dark: " + dark.all + " of " + lit.all);
    ok(dark.at(wall) < 12 && dark.at(wall) < lit.at(wall) * 0.25, "the wall is dark: " + dark.at(wall) + " of " + lit.at(wall));

    // what is left: the poster under its lamp, and the shelves by theirs
    ok(spot.isSpotLight && spot.visible && spot.intensity > 0, "the poster's lamp is on");
    ok(cage.isPointLight && cage.visible && cage.intensity > 0, "the lamp on the shelves gives light");
    const cageAt = cage.getWorldPosition(new V());
    ok(shelf.containsPoint(cageAt), "from where it stands on them");
    ok(cageAt.distanceTo(print) > cage.distance * 0.9 || cage.decay > 0, "a small light: it fades with the distance");
    ok(dark.at(print) > 60, "the poster is lit: " + dark.at(print));
    ok(dark.at(print) > 5 * dark.at(wall), "far brighter than the wall beside it");
    const board = cageAt.clone().add(new V(-380, -200, 60)); // (the board the lamp stands on, beside it)
    eq(M.hitAt(M.toScreen(board).x, M.toScreen(board).y), { part: "shelf", code: null }, "(the board by the lamp)");
    ok(dark.at(board) > 40 && dark.at(board) > 4 * dark.at(wall), "the shelves are lit by their lamp: " + dark.at(board));
    ok(M.leds.pc.userData.halo.visible, "and the computer's light is still on");
    // what is drawn without lights goes dark with them
    eq(M.screenMesh.material.uniforms.uRoom.value, 0, "nothing shines in the screen's glass");
    ok(M.parts.mug.userData.steam.material.uniforms.uColor.value.r < 0.15, "the steam is not seen in the dark");
    eq(M.parts.turntable.userData.shine.material.opacity, 0, "nor a shine on the record");
    eq(M.parts.room.userData.sun.uniforms.uGap.value, 0, "nor sunlight on the wall");

    // the blind up with the lamp off: daylight; and with it on: the brightest
    B.turn();
    B.pull();
    B.pass(B.DRAW);
    near(M.level, K.day, 1e-12, "daylight alone");
    eq(M.lights.dusk.intensity, K.dark * (1 - K.day));
    const day = drawn();
    ok(day.all > dim.all && day.all > 3 * dark.all, "the window lights the room: " + day.all);
    L.toggle();
    near(M.level, 1 + K.day * (1 - B.GAPS), 1e-12, "lamp and daylight");
    eq(M.screenMesh.material.uniforms.uRoom.value, 1, "(the glare on the glass is at its most by then)");
    const bright = drawn();
    ok(bright.all > lit.all, "brighter than the page starts: " + bright.all + " over " + lit.all);
    ok(bright.all < 200, "but not washed out");

    // and back as the page starts
    B.pull();
    B.pass(B.DRAW);
    near(M.level, 1, 1e-12);
    const again = drawn();
    near(again.all, lit.all, 0.5, "as light as before");
    near(M.parts.mug.userData.steam.material.uniforms.uColor.value.r, new M.THREE.Color(0xf1f1f4).r, 1e-6, "the steam as white as before");
    eq(M.parts.turntable.userData.shine.material.opacity, 1);
});

test("door: a door stands shut in the wall opposite the desk; from behind that wall it is not there", () => {
    const M = w.Monitor3D, d = door();
    const stage = w.document.getElementById("stage3d");
    const walls = roomWalls();
    ok(!w.document.getElementById("view-door"), "no button of the menu for it");
    const leaf = boxOf(d.leaf), casing = boxOf(d.casing), handle = boxOf(d.handle), hinges = boxOf(d.hinges), desk = boxOf(M.parts.desk);
    near(casing.max.z, walls.front, 2, "in the front wall");
    ok(walls.front - desk.max.z > 200 * TT_CM, "across the room from the desk");
    ok(leaf.min.y > walls.floor && leaf.min.y < walls.floor + 2 * TT_CM, "down to the floor");
    near((leaf.max.y - leaf.min.y) / TT_CM, 202, 3, "as high as a door");
    near((leaf.max.x - leaf.min.x) / TT_CM, 81, 3, "and as wide");
    ok(casing.min.x < leaf.min.x && casing.max.x > leaf.max.x && casing.max.y > leaf.max.y, "in its casing");
    ok(casing.min.x > walls.left + 100 * TT_CM && casing.max.x < walls.right - 30 * TT_CM, "clear of the corners");
    ok(leaf.min.z < casing.min.z + 2 * TT_CM && leaf.max.z <= casing.max.z, "shut: the leaf is in the casing");
    // a handle at the height of a hand, on the side away from the hinges
    const middle = (leaf.min.x + leaf.max.x) / 2;
    const high = ((handle.min.y + handle.max.y) / 2 - walls.floor) / TT_CM;
    ok(high > 85 && high < 110, "the handle at the height of a hand: " + high);
    ok(handle.min.x > leaf.min.x && handle.max.x < middle, "on one side of the leaf");
    ok(hinges.min.x > middle && hinges.max.y - hinges.min.y > 150 * TT_CM, "the hinges down the other");
    ok(handle.min.z < leaf.min.z, "standing out of it");
    M.parts.door.traverse((o) => { if (o.isMesh) ok(!o.castShadow, "it casts no shadow, like the room"); });
    // the skirting board stops at it
    const ray = new M.THREE.Raycaster();
    ray.set(vec(middle, walls.floor + 4 * TT_CM, walls.front - 2000), vec(0, 0, 1));
    ok(ray.intersectObjects([M.parts.room, M.parts.door], true)[0].object === d.leaf, "no skirting board across the door");
    ray.set(vec(casing.max.x + 300, walls.floor + 4 * TT_CM, walls.front - 2000), vec(0, 0, 1));
    ok(ray.intersectObjects([M.parts.room, M.parts.door], true)[0].point.z < walls.front - 10, "but beside it");

    // a double click on it: its view, straight on from the back wall, with the switch
    M.applyPose({ target: vec(middle, walls.floor + 110 * TT_CM, walls.front), theta: Math.PI - 0.5, phi: 1.35, radius: 6000 });
    M.markView("custom");
    M.render();
    const onLeaf = M.toScreen(vec(middle + 27 * TT_CM, walls.floor + 150 * TT_CM, leaf.min.z));
    eq(M.hitAt(onLeaf.x, onLeaf.y), { part: "door", code: null }, "the door is in sight");
    dblclickAt(onLeaf);
    eq(M.view, "door", "double click on the door");
    eq(pressed(), [], "none of the menu's views");
    const view = M.poseOf("door");
    near(pose().radius, view.radius, 1e-3, "at its view's distance");
    near(Math.abs(pose().theta), Math.PI, 1e-6, "from right in front");
    ok(M.camera.position.z > walls.back + 10 * TT_CM, "from inside the room: " + (M.camera.position.z - walls.back) / TT_CM);
    const all = boxOf(M.parts.door);
    const r = drawnBox(boxCorners(all.min, all.max));
    ok(r.left > 0 && r.right < stage.clientWidth, "door and switch are in the window, side to side: " + JSON.stringify(r));
    ok(r.top > -0.03 * stage.clientHeight && r.bottom < 1.03 * stage.clientHeight, "and all but all of its height: " + JSON.stringify(r));
    ok(r.bottom - r.top > 0.9 * stage.clientHeight, "filling the window");
    ok(inWindow(switchPoint()) && M.switchAt(switchPoint().x, switchPoint().y), "the switch is at hand");
    // nothing stands between the camera and that wall
    for (let i = 1; i < 8; i++) {
        for (let j = 1; j < 8; j++) {
            const pt = { x: Math.round(stage.clientWidth * i / 8), y: Math.round(stage.clientHeight * j / 8) };
            const hit = M.hitAt(pt.x, pt.y);
            ok(hit && ["door", "pennants", "room"].includes(hit.part), "only the door, what hangs on it and the wall are seen: " + JSON.stringify([pt, hit]));
        }
    }
    eq(M.controls.minDistance, view.min, "the view sets how close the camera may orbit");
    ok(view.min < view.radius, "room to come closer");

    // from behind its wall the door is not there: the room is seen through the wall, as through the others
    ok(M.parts.door.visible, "there, seen from the room");
    const inside = vec((walls.left + walls.right) / 2, walls.floor + 110 * TT_CM, (walls.back + walls.front) / 2);
    M.applyPose({ target: inside, theta: 0.35, phi: 1.4, radius: (walls.front - inside.z) * 2 });
    M.markView("custom");
    M.render();
    ok(M.camera.position.z > walls.front, "the camera is behind the front wall");
    ok(!M.parts.door.visible && !M.parts.pennants.visible, "the door is not drawn, nor what hangs on it");
    const through = M.toScreen(vec(middle, walls.floor + 110 * TT_CM, leaf.min.z));
    ok(inWindow(through), "(where it would be)");
    const seen = M.hitAt(through.x, through.y);
    ok(seen && !["door", "pennants"].includes(seen.part), "and what is in the room is seen through its place: " + JSON.stringify(seen));
    ok(!M.switchAt(M.toScreen(d.rocker.getWorldPosition(vec())).x, M.toScreen(d.rocker.getWorldPosition(vec())).y), "nor is the switch worked from out there");
    M.setView("free");
    M.render();
    ok(M.parts.door.visible && M.parts.pennants.visible, "back in the room, it is there again");
});

// ------------------------------------------------------------------- pennants

/** The two pennants on the door (0 = Guarani, 1 = Flamengo): their groups, whose origin is where the cord lies on the hook. */
const pennants = () => {
    w.Monitor3D.scene.updateMatrixWorld();
    return w.Monitor3D.parts.pennants.userData.each;
};
/** Page point of a spot of a pennant's middle line, `down` cm under its hook, with the pennant hanging at an angle (as Pennants.angle). */
const pennantPoint = (i, down, angle = 0) => w.Monitor3D.toScreen(pennants()[i].localToWorld(vec(down * Math.sin(angle), -down * Math.cos(angle), 1.4)));

test("pennants: Guarani's and Flamengo's hang on the door, one under the other, each by its cord from a hook", async () => {
    const M = w.Monitor3D, d = door(), each = pennants();
    const stage = w.document.getElementById("stage3d");
    await waitFor(() => M.parts.pennants.userData.loaded, 20000, "the prints");
    eq(each.map((p) => p.userData.name), ["guarani", "flamengo"], "Guarani above, Flamengo below");
    const leaf = boxOf(d.leaf), handle = boxOf(d.handle), casing = boxOf(d.casing);
    const middle = (leaf.min.x + leaf.max.x) / 2;
    const boxes = each.map((p) => ({ cloth: boxOf(p.userData.cloth), trim: boxOf(p.userData.trim), hook: boxOf(p.userData.hook) }));
    boxes.forEach(({ cloth, trim, hook }, i) => {
        near((cloth.min.x + cloth.max.x) / 2, middle, 1, "in the middle of the door (" + i + ")");
        ok(trim.min.x > leaf.min.x && trim.max.x < leaf.max.x && trim.min.y > leaf.min.y && hook.max.y < leaf.max.y, "on its leaf (" + i + ")");
        near((cloth.max.x - cloth.min.x) / TT_CM, 30, 1.5, "30 cm wide (" + i + ")");
        ok((cloth.max.y - cloth.min.y) / TT_CM > 38 && (cloth.max.y - cloth.min.y) / TT_CM < 46, "and higher than wide (" + i + ")");
        // braid, fringe and tassels go around the cloth, at the sides and below; the cord goes up to the hook
        ok(trim.min.x < cloth.min.x - 2 * TT_CM && trim.max.x > cloth.max.x + 2 * TT_CM, "a fringe at its sides (" + i + ")");
        ok(trim.min.y < cloth.min.y - 3 * TT_CM && trim.min.y > cloth.min.y - 6 * TT_CM, "and under its tip (" + i + ")");
        ok(trim.max.y > cloth.max.y + 8 * TT_CM && trim.max.y < hook.max.y && trim.max.y > hook.min.y, "its cord goes up to the hook (" + i + ")");
        // before the door, behind the lever of its handle: it can swing past under it
        ok(hook.max.z > leaf.min.z - 1 && hook.min.z < trim.max.z, "the hook stands out of the door (" + i + ")");
        ok(trim.max.z < leaf.min.z, "it hangs clear of the door (" + i + ")");
        ok(cloth.min.z > handle.min.z, "nearer to it than the handle's lever (" + i + ")");
        const pos = each[i].userData.trim.geometry.attributes.position.array, normal = each[i].userData.trim.geometry.attributes.normal.array;
        ok(pos.every(isFinite) && normal.every(isFinite), "a sound geometry (" + i + ")");
    });
    ok(boxes[0].trim.min.y > boxes[1].hook.max.y, "the upper one ends over the hook of the lower one");
    ok(boxes[1].trim.min.x > handle.max.x, "the lower one is clear of the handle");
    ok(casing.max.y > boxes[0].hook.max.y, "under the top of the casing");
    // (the light that casts the room's shadows does not shine on this wall: theirs are painted)
    M.parts.pennants.traverse((o) => { if (o.isMesh) ok(!o.castShadow, "no shadow to be worked out"); });

    // the prints: one picture, of which each cloth shows its own half the right way up
    const map = each[0].userData.cloth.material.map;
    ok(each[1].userData.cloth.material.map === map, "one picture for both");
    eq([map.image.width, map.image.height], [2180, 1556]);
    const canvas = w.document.createElement("canvas");
    canvas.width = map.image.width;
    canvas.height = map.image.height;
    const ctx = canvas.getContext("2d");
    ctx.drawImage(map.image, 0, 0);
    /** The colour printed on a pennant at a place of it (cm from the middle of the top edge of its cloth, y up). */
    const colour = (i, x, y) => {
        const { cloth } = each[i].userData, pos = cloth.geometry.attributes.position, uv = cloth.geometry.attributes.uv;
        const top = i ? -13.5 : -14.8;
        let best = 0, far = Infinity;
        for (let k = 0; k < pos.count; k++) {
            const off = Math.hypot(pos.getX(k) - x, pos.getY(k) - top - y);
            if (off < far) [best, far] = [k, off];
        }
        ok(far < 1, "(there is cloth there)");
        const [r, g, b] = ctx.getImageData(Math.round(uv.getX(best) * canvas.width), Math.round((1 - uv.getY(best)) * canvas.height), 1, 1).data;
        return r > 150 && g > 150 && b > 150 ? "white" : r > 130 && g < 80 ? "red" : b > 90 && r < 60 ? "blue" : r < 60 && g < 60 && b < 60 ? "black" : [r, g, b].join();
    };
    eq([colour(0, 13, -2), colour(0, 0, -32.5), colour(0, 8, -13), colour(0, -10, -13)], ["white", "blue", "blue", "blue"], "Guarani: white cloth, blue shield");
    eq([colour(1, 13, -6), colour(1, 13, -14), colour(1, 13, -22), colour(1, 13, -28), colour(1, 0, -38)], ["black", "red", "black", "red", "black"], "Flamengo: red and black stripes");

    // each has a view of its own, which a double click on it goes to; from the door's view both are in sight
    M.setView("door");
    M.render();
    for (const i of [0, 1]) {
        M.setView("door");
        M.render();
        const pt = pennantPoint(i, 35);
        eq(M.hitAt(pt.x, pt.y), { part: "pennants", code: null });
        eq(M.pennantAt(pt.x, pt.y), i);
        dblclickAt(pt);
        const name = each[i].userData.name;
        eq(M.view, name, "a double click on it zooms in on it");
        const r = drawnBox(boxCorners(boxes[i].trim.min, boxes[i].hook.max));
        ok(r.top > 0 && r.bottom < stage.clientHeight && r.left > 0 && r.right < stage.clientWidth, name + " is whole in the window: " + JSON.stringify(r));
        ok(r.bottom - r.top > 0.75 * stage.clientHeight, "and fills it: " + JSON.stringify(r));
        ok(M.poseOf(name).min < M.poseOf(name).radius, "room to come closer");
        const now = pennantPoint(i, 35);
        eq([M.pennantAt(now.x, now.y), w.Pennants.angle[i]], [i, 0], "and it has not moved");
    }
});

test("pennants: either can be pulled aside, and let go it swings until it hangs straight again; the other stays still", async () => {
    const M = w.Monitor3D, N = w.Pennants, each = pennants();
    const stage = w.document.getElementById("stage3d");
    const shadows = M.webgl.shadowMap;
    stage.setPointerCapture = stage.releasePointerCapture = () => {};
    for (const i of [0, 1]) {
        const other = 1 - i, { hang, cloth, hook } = each[i].userData, reach = N.EACH[i].reach;
        M.setView("door");
        M.render();
        const camera = pose(), fixed = boxOf(hook);
        const middle = () => {
            M.scene.updateMatrixWorld();
            return hang.localToWorld(vec(0, -35, 0));
        };
        const rest = middle();

        // the pointer shows that it can be taken: the cloth, its fringe, its cord; not the door beside it
        pointerAt("pointermove", pennantPoint(i, 35));
        ok(stage.classList.contains("is-over-pennant"), "over its cloth");
        const size = boxOf(cloth);
        const onFringe = M.toScreen(each[i].localToWorld(vec((size.max.x - size.min.x) / 2 / TT_CM + 1.8, -30, 1.4)));
        pointerAt("pointermove", onFringe);
        ok(stage.classList.contains("is-over-pennant"), "over its fringe");
        const onCord = M.toScreen(each[i].localToWorld(vec(8, -7, 0)));
        eq(M.pennantAt(onCord.x, onCord.y), i, "its cord is part of it");
        const beside = M.toScreen(each[i].localToWorld(vec(-27, -20, 0)));
        pointerAt("pointermove", beside);
        ok(!stage.classList.contains("is-over-pennant"), "not over the door beside it");
        eq(M.hitAt(beside.x, beside.y), { part: "door", code: null });

        // taken, and pulled to the right: further left along the wall's x, as this wall is seen from the room
        pointerAt("pointerdown", pennantPoint(i, 35));
        eq([N.held, N.angle[i]], [i, 0], "in the hand, where it hung");
        ok(stage.classList.contains("is-holding-pennant"), "held");
        shadows.needsUpdate = M.needsRender = false;
        const aside = 0.8 * reach;
        heldMove(pennantPoint(i, 35, aside));
        near(N.angle[i], aside, 0.01, "as far aside as the pointer went around its hook");
        near(hang.rotation.z, N.angle[i], 1e-9, "and so the model");
        ok(M.toScreen(middle()).x > M.toScreen(rest).x + 20 && middle().y > rest.y, "to the right in the window, and a little up");
        near(middle().z, rest.z, 1e-6, "along the door");
        near(middle().distanceTo(each[i].getWorldPosition(vec())), 35 * TT_CM, 0.01, "as far from its hook as ever");
        eq(boxOf(hook), fixed, "the hook stays");
        ok(M.needsRender && !shadows.needsUpdate, "drawn again, without working out the shadows");
        heldMove(pennantPoint(i, 35, -aside));
        near(N.angle[i], -aside, 0.01, "to the left");
        heldMove(pennantPoint(i, 35, 1.4));
        eq(N.angle[i], reach, "no further than it may go");
        N.pass(500);
        eq([N.angle[i], N.speed[i]], [reach, 0], "in the hand it does not swing");
        eq([N.angle[other], N.speed[other]], [0, 0], "the other one stays still");
        eq(pose(), camera, "and so does the camera");

        // let go: to and fro, less and less, until it is still
        pointerAt("pointerup", pennantPoint(i, 35, reach));
        eq([N.held, N.swinging(i), N.swinging(other), N.swinging()], [-1, true, false, true], "let go");
        ok(!stage.classList.contains("is-holding-pennant"));
        const turns = [], passes = [];
        let last = N.angle[i], rising = false, ms = 0;
        for (; ms < 40000 && N.swinging(); ms += 5) {
            N.pass(5);
            if (last * N.angle[i] < 0) passes.push(ms);
            if (N.swinging() && N.angle[i] !== last && (N.angle[i] > last) !== rising) {
                turns.push(last);
                rising = !rising;
            }
            last = N.angle[i];
        }
        ok(turns.length > 8, "to and fro many times: " + turns.length);
        turns.forEach((turn, k) => {
            ok(Math.abs(turn) < Math.abs(k ? turns[k - 1] : reach) + 1e-9, "less far each time (" + k + "): " + turn);
            if (k) ok(turn * turns[k - 1] < 0, "from one side to the other (" + k + ")");
        });
        const half = Math.PI * Math.sqrt(N.EACH[i].length / N.GRAVITY) * 1000;
        near(passes[passes.length - 1] - passes[passes.length - 2], half, 30, "as fast as a pendulum of its length");
        ok(ms > 4000 && ms < 20000, "it takes some seconds to come to rest: " + ms);
        eq([N.angle[i], N.speed[i], hang.rotation.z], [0, 0, 0], "hanging straight");
        near(middle().distanceTo(rest), 0, 1e-6, "where it hung before");
        eq(N.angle[other], 0);
    }
    eq(sound.made.length, 0, "they make no sound");

    // both at once, and the loop is what makes time go by
    for (const i of [0, 1]) {
        N.take(i);
        N.moveTo(i ? -0.3 : 0.5);
        M.sway(5000);
        eq(N.angle[i], i ? -0.3 : 0.5, "(in the hand no frame moves it)");
        N.release();
        M.sway(5000);
    }
    eq(N.angle, [0.5, -0.3], "(no time has gone by)");
    M.needsRender = false;
    M.sway(5016);
    ok(N.angle[0] < 0.5 && N.angle[0] > 0.45 && N.angle[1] > -0.3 && N.angle[1] < -0.25, "both on their way: " + N.angle);
    ok(M.needsRender, "and the scene is drawn again");
    M.sway(65016);
    ok(N.swinging(0) && N.swinging(1), "a frame that took too long counts as a short one");
    // one caught as it swings stays where it was caught, in the hand
    const caught = N.angle[0];
    N.take(0);
    N.pass(50);
    eq([N.angle[0], N.swinging(0), N.swinging(1)], [caught, false, true], "caught");
    N.release();

    // the CSS monitor has no door: they are put to rest
    try {
        await setViewport(600);
        eq([N.angle, N.speed, N.held], [[0, 0], [0, 0], -1], "at rest without the 3D scene");
    } finally {
        await setViewport(1000);
    }
});

test("pennants: pulled as far aside as it goes, the lower one stays clear of the door's handle", () => {
    const M = w.Monitor3D, N = w.Pennants, d = door();
    const handle = boxOf(d.handle), leaf = boxOf(d.leaf);
    N.take(1);
    N.moveTo(9);
    const { trim } = pennants()[1].userData;
    const at = trim.geometry.attributes.position, p = vec();
    // (what of the handle stands between the pennant and the door: the shaft of its lever, its rose and the keyhole's)
    const shaft = { x: (handle.min.x + 2.7 * TT_CM), y: roomWalls().floor + 101 * TT_CM };
    let nearest = Infinity, deep = Infinity;
    for (let i = 0; i < at.count; i++) {
        trim.localToWorld(p.fromBufferAttribute(at, i));
        nearest = Math.min(nearest, Math.hypot(p.x - shaft.x, p.y - shaft.y), Math.hypot(p.x - shaft.x, p.y - shaft.y + 11 * TT_CM));
        if (Math.abs(p.y - shaft.y) < 1.5 * TT_CM) deep = Math.min(deep, p.z);
    }
    ok(nearest > 2.7 * TT_CM, "clear of its rose and of the keyhole: " + nearest / TT_CM);
    ok(deep > handle.min.z + 1.7 * TT_CM, "and behind its lever: " + (deep - handle.min.z) / TT_CM);
    ok(deep < leaf.min.z, "before the door");
    N.release();
});

test("blind: the cord in the hand pulls it up as far as the pointer takes the tassel, and it stays where it is let go", () => {
    const M = w.Monitor3D, B = w.Blind, u = blind();
    const stage = w.document.getElementById("stage3d");
    const sun = M.parts.room.userData.sun.uniforms;
    stage.setPointerCapture = stage.releasePointerCapture = () => {};
    M.setView("blind");
    const start = pose(), rail = u.rail.position.y;

    // over the cord, the pointer shows which way it goes
    const from = whole(cordPoint());
    eq(M.cast(from.x, from.y).object.userData.grip, "cord", "the cord is what is drawn there, to be taken");
    eq([u.tassel.userData.grip, u.zones.pull.userData.grip, u.wand.userData.grip, u.zones.turn.userData.grip], ["cord", "cord", "wand", "wand"]);
    ok(!u.rail.userData.grip && !u.slats[3].userData.grip, "the rail and the slats are only clicked");
    pointerAt("pointermove", from);
    ok(stage.classList.contains("is-over-cord") && !stage.classList.contains("is-over-blind"), "the pointer is over the cord");
    const cursorAt = (pt) => w.getComputedStyle(w.document.elementFromPoint(pt.x, pt.y)).cursor;
    eq(cursorAt(from), "ns-resize", "up and down");

    // a press alone, or one that hardly moves, takes nothing
    pointerAt("pointerdown", from);
    eq(B.held, null, "pressed: not in the hand yet");
    heldMove({ x: from.x, y: from.y + 2 });
    eq([B.held, B.lowered()], [null, 1]);
    // moved, the cord is in the hand, as it is
    heldMove({ x: from.x, y: from.y + 6 });
    eq([B.held, B.lowered(), B.moving()], ["cord", 1, false], "in the hand");
    ok(stage.classList.contains("is-holding-cord"));
    eq(cursorAt(from), "ns-resize");
    // pulled down, the tassel goes with the pointer and the blind comes up
    heldMove({ x: from.x, y: from.y + 66 });
    near(cordPoint().y, from.y + 60, 2, "the tassel went down with the pointer");
    const some = B.lowered();
    ok(some < 0.95 && some > 0.4, "the blind has come up some of the way: " + some);
    ok(u.rail.position.y > rail + 100, "the bottom rail with it");
    near(sun.uRail.value, boxOf(u.rail).min.y, 1e-6, "and the sun gets in under it");
    near(B.light(), 1 - some + some * B.GAPS, 1e-9, "that much more daylight");
    ok(M.level > 1, "the room is brighter");
    heldMove({ x: from.x + 40, y: from.y + 126 });
    near(cordPoint().y, from.y + 120, 2, "further down (sideways makes no difference)");
    ok(B.lowered() < some - 0.1, "further up: " + B.lowered());
    eq([B.isDown, B.moving()], [true, false], "(it is not going anywhere by itself)");
    // past the end of the cord: all the way up, and no further
    heldMove({ x: from.x, y: from.y + 2000 });
    eq([B.lowered(), B.down], [0, 0], "all the way up");
    ok(u.slats[0].position.y - u.slats[u.slats.length - 1].position.y < 400, "the slats in their bundle");
    const low = cordPoint();
    // let up again to where it is 40% down
    let lo = low.y - 400, hi = low.y;
    for (let i = 0; i < 30; i++) { // (the pointer's height at which the blind is 40% down)
        const mid = (lo + hi) / 2;
        heldMove({ x: from.x, y: mid });
        if (B.lowered() > 0.4) lo = mid; else hi = mid;
    }
    near(B.lowered(), 0.4, 1e-3, "let up to where it is wanted");
    const there = u.rail.position.y;
    pointerAt("pointerup", { x: from.x, y: Math.round(hi) });
    eq(B.held, null, "let go");
    ok(!stage.classList.contains("is-holding-cord"));
    near(B.lowered(), 0.4, 1e-3);
    eq([B.moving(), B.isDown], [false, false], "it stays, more up than down");
    B.pass(5000);
    eq(u.rail.position.y, there, "and goes on staying");
    near(B.light(), 0.6 + 0.4 * B.GAPS, 1e-3);
    // the camera had nothing of it
    for (let i = 0; i < 300; i++) M.controls.update();
    near(pose().theta, start.theta, 1e-9, "the camera did not turn");
    near(pose().phi, start.phi, 1e-9);
    eq(M.view, "blind");

    // a click on the cord still sends it all the way: down, as it was more up than down
    tapAt(cordPoint());
    eq([B.isDown, B.moving(), B.held], [true, true, null], "a click: on its way down");
    B.pass(B.DRAW * 0.2);
    // and taken on its way, it stops in the hand
    const mid = B.lowered(), on = whole(cordPoint());
    ok(mid > 0.4 && mid < 1);
    pointerAt("pointerdown", on);
    heldMove({ x: on.x, y: on.y - 8 });
    eq(B.held, "cord");
    near(B.lowered(), mid, 1e-9, "taken where it was");
    B.pass(1000);
    near(B.lowered(), mid, 1e-9, "it no longer goes by itself");
    heldMove({ x: on.x, y: on.y - 2000 });
    eq(B.lowered(), 1, "let all the way up: the blind is down, and no further");
    near(u.rail.position.y, rail, 1e-9);
    heldMove({ x: on.x, y: 5 }); // (back in the window, still past the end)
    pointerAt("pointerup", { x: on.x, y: 5 });
    eq([B.held, B.lowered(), B.isDown, B.moving()], [null, 1, true, false]);

    // by itself (what the pointer does to it)
    B.take("rail");
    eq(B.held, null, "only the cord and the wand are taken");
    B.moveTo(0.2);
    eq(B.lowered(), 1, "nothing moves it that does not hold it");
    B.take("cord");
    B.pull();
    eq([B.isDown, B.moving()], [true, false], "no click on a cord that is in the hand");
    B.moveTo(0.25);
    near(B.lowered(), 0.25, 1e-9);
    B.moveTo(-3);
    eq(B.lowered(), 0);
    B.moveTo(7);
    eq(B.lowered(), 1);
    B.moveTo(NaN);
    eq(B.lowered(), 1);
    B.turn();
    eq(B.isShut, true, "the wand is free meanwhile");
    B.release();
    B.release();
    eq(B.held, null);
});

test("blind: the wand in the hand turns the slats by as much as the pointer goes sideways, and they stay as they are let go", () => {
    const M = w.Monitor3D, B = w.Blind, u = blind();
    const stage = w.document.getElementById("stage3d");
    const sun = M.parts.room.userData.sun.uniforms;
    stage.setPointerCapture = stage.releasePointerCapture = () => {};
    M.setView("blind");
    const start = pose(), open = u.slats[0].rotation.z, gap = sun.uGap.value, ys = slatHeights();
    const W = M.WAND_DRAG;
    ok(W > 60 && W < 400, "a hand's width of the window: " + W);

    const from = whole(wandPoint());
    eq(M.cast(from.x, from.y).object.userData.grip, "wand", "the wand is what is drawn there, to be taken");
    pointerAt("pointermove", from);
    ok(stage.classList.contains("is-over-wand") && !stage.classList.contains("is-over-blind") && !stage.classList.contains("is-over-cord"), "the pointer is over the wand");
    eq(w.getComputedStyle(w.document.elementFromPoint(from.x, from.y)).cursor, "ew-resize", "from side to side");
    pointerAt("pointermove", whole(slatPoint(8)));
    ok(stage.classList.contains("is-over-blind") && !stage.classList.contains("is-over-wand"), "(a slat is only clicked)");

    pointerAt("pointerdown", from);
    heldMove({ x: from.x - 3, y: from.y });
    eq([B.held, B.turned()], [null, 0], "a press that hardly moves takes nothing");
    const x0 = from.x - 10;
    heldMove({ x: x0, y: from.y });
    eq([B.held, B.turned()], ["wand", 0], "moved: in the hand, the slats as they were");
    ok(stage.classList.contains("is-holding-wand"));
    // to the left, they shut: by as much as the pointer went
    heldMove({ x: x0 - W / 2, y: from.y });
    near(B.turned(), 0.5, 1e-9, "half the way: half shut");
    const half = u.slats[0].rotation.z;
    ok(half > open + 0.2, "the slats have turned: " + half);
    u.slats.forEach((slat) => near(slat.rotation.z, half, 1e-9, "all alike"));
    near(sun.uGap.value, gap / 2, 1e-9, "half the sunlight between them");
    near(B.light(), B.GAPS / 2, 1e-9);
    near(M.level, 1 - M.LIGHT.day * B.GAPS / 2, 1e-9, "the room that much darker");
    eq([B.isShut, B.moving()], [false, false], "(they are not turning by themselves)");
    heldMove({ x: x0 - W * 0.75, y: from.y + 90 });
    near(B.turned(), 0.75, 1e-9, "further left, further shut (up and down makes no difference)");
    // back to the right, they open again
    heldMove({ x: x0 - W * 0.25, y: from.y });
    near(B.turned(), 0.25, 1e-9, "to the right: more light");
    ok(u.slats[0].rotation.z < half);
    // and no further than shut, or open
    heldMove({ x: x0 - 3 * W, y: from.y });
    eq([B.turned(), B.shut, B.light()], [1, 1, 0], "shut, and no further");
    eq(sun.uGap.value, 0);
    heldMove({ x: x0 + 3 * W, y: from.y });
    eq([B.turned(), B.shut], [0, 0], "open, and no further");
    near(u.slats[0].rotation.z, open, 1e-9);
    eq(slatHeights(), ys, "the blind itself stays where it hangs");

    heldMove({ x: x0 - W * 0.7, y: from.y });
    near(B.turned(), 0.7, 1e-9);
    const there = u.slats[0].rotation.z;
    pointerAt("pointerup", { x: x0 - W * 0.7, y: from.y });
    eq(B.held, null, "let go");
    ok(!stage.classList.contains("is-holding-wand"));
    eq([B.moving(), B.isShut], [false, true], "they stay, more shut than open");
    B.pass(5000);
    eq(u.slats[0].rotation.z, there, "and go on staying");
    near(B.light(), B.GAPS * 0.3, 1e-9, "a little light still gets between them");
    for (let i = 0; i < 300; i++) M.controls.update();
    near(pose().theta, start.theta, 1e-9, "the camera did not turn");
    near(pose().phi, start.phi, 1e-9);
    eq(M.view, "blind");

    // a click on the wand still turns them all the way: open, as they were more shut than open
    tapAt(wandPoint());
    eq([B.isShut, B.moving()], [false, true], "a click: opening");
    B.pass(B.TURN);
    eq([B.turned(), B.moving()], [0, false]);
    // and with the blind half up, the wand turns the slats that still hang
    B.take("cord");
    B.moveTo(0.5);
    B.release();
    B.take("wand");
    B.turn();
    eq(B.isShut, false, "no click on a wand that is in the hand");
    B.moveTo(1);
    B.release();
    const hanging = u.slats.filter((slat) => slat.userData.blind === "turn" && slat.rotation.z > 1.3);
    ok(hanging.length > 5 && hanging.length < u.slats.length - 5, "those that hang are shut, the bundle lies flat: " + hanging.length);
    near(B.light(), 0.5, 1e-9, "light gets in under the blind only");
});

test("lamp: its switch is found in the dark: it glows, and a small light in its rocker is on while the lamp is off", () => {
    const M = w.Monitor3D, L = w.Lamp, B = w.Blind, d = door();
    const walls = roomWalls();
    M.setView("door");
    const plastic = d.plate.material, halo = d.pilot.children[0];
    ok(d.rocker.material === plastic, "plate and rocker are of one plastic");
    ok(d.pilot.parent === d.rocker && d.pilot.userData.switch === true, "a small light in the rocker, part of the switch");
    // (the light itself, without the glow around it)
    d.pilot.geometry.computeBoundingBox();
    const pilot = d.pilot.geometry.boundingBox.clone().applyMatrix4(d.pilot.matrixWorld);
    const rocker = boxOf(d.rocker), plate = boxOf(d.plate);
    ok(pilot.max.y - pilot.min.y < 1.5 * TT_CM && pilot.max.x - pilot.min.x < 3 * TT_CM, "small");
    eq([plastic.emissiveIntensity, halo.visible], [0, false], "with the lamp on in a light room: no glow, and its light is off");
    // (a spot of the plate over the rocker, the light in the rocker, and the bare wall beside the switch)
    const onPlate = vec((plate.min.x + plate.max.x) / 2, plate.max.y - 0.8 * TT_CM, plate.min.z);
    const onPilot = d.pilot.getWorldPosition(vec());
    const wall = vec(plate.min.x - 25 * TT_CM, onPlate.y, walls.front);
    ok(M.cast(M.toScreen(onPlate).x, M.toScreen(onPlate).y).object === d.plate, "(the plate)");
    eq(M.hitAt(M.toScreen(wall).x, M.toScreen(wall).y), { part: "room", code: null }, "(the wall)");

    // the lamp off: the light in the rocker comes on
    L.toggle();
    ok(halo.visible, "its light is on");
    const lit = d.pilot.material.color.clone();
    ok(lit.r > 0.8 && lit.r > 2 * lit.b, "orange: " + lit.getHexString());
    ok(plastic.emissiveIntensity < 0.25, "by day the plastic hardly glows: " + plastic.emissiveIntensity);
    const byDay = plastic.emissiveIntensity;
    // and in the dark the whole switch glows
    B.turn();
    B.pass(B.TURN);
    near(M.level, 0, 1e-12);
    ok(plastic.emissiveIntensity > 0.25 && plastic.emissiveIntensity > 2 * byDay, "it glows: " + plastic.emissiveIntensity);
    ok(plastic.emissive.g > plastic.emissive.r && plastic.emissive.g > plastic.emissive.b, "green, like what glows in the dark");
    const dark = drawn();
    ok(dark.at(wall) < 10, "the wall around it is dark: " + dark.at(wall));
    ok(dark.at(onPlate) > 80 && dark.at(onPlate) > 10 * dark.at(wall), "the switch is seen: " + dark.at(onPlate));
    ok(dark.at(onPilot) > 120, "and its light: " + dark.at(onPilot));
    const pt = switchPoint();
    ok(M.switchAt(pt.x, pt.y), "to be found and pressed");
    pressAt(pt);
    eq(L.isOn, true, "the lamp is on again");
    eq(halo.visible, false, "and the switch's light off");
    ok(d.pilot.material.color.r < lit.r / 2, "dark");
    ok(plastic.emissiveIntensity < 0.05, "in the lamp's light it no longer glows: " + plastic.emissiveIntensity);
    B.turn();
    B.pass(B.TURN);
    eq(plastic.emissiveIntensity, 0, "nor in the room as it starts");
    // a press on the light itself works the switch too
    const onLight = M.toScreen(onPilot.clone().setZ(pilot.min.z));
    ok(M.cast(onLight.x, onLight.y).object === d.pilot && M.switchAt(onLight.x, onLight.y), "the light in the rocker");
    pressAt(onLight);
    eq(L.isOn, false);
    ok(rocker.containsBox(pilot) || plate.containsBox(pilot), "(it sits in the rocker)");
});
