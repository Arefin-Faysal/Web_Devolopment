
const $ = id => document.getElementById(id);

let currentCipher = "hill";
let lastSteps = [];

const descriptions = {
    hill: "Matrix-based polygraphic substitution cipher.",
    affine: "Mathematical substitution using multiplication and addition.",
    playfair: "Digraph substitution cipher using a 5×5 key matrix."
};

const helpText = {
    hill: "Enter four numbers for the 2×2 Hill matrix (e.g. 3,3,2,5).",
    affine: "Enter two numbers: a,b (e.g. 5,8). a must be coprime with 26.",
    playfair: "Enter a keyword (e.g. MONARCHY)."
};

function addStep(title, content) {
    lastSteps.push({ title, content });
}

function showSteps() {
    $("steps").innerHTML = lastSteps.map((step, i) => `
        <div class="step-card">
            <h4>STEP ${i + 1}: ${escapeHTML(step.title)}</h4>
            <p>${escapeHTML(step.content)}</p>
        </div>
    `).join("");
}

function escapeHTML(str) {
    return String(str).replace(/[&<>"']/g, c => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;"
    })[c]);
}

function cleanText(text) {
    return text.toUpperCase().replace(/[^A-Z]/g, "");
}

function mod(n, m) {
    return ((n % m) + m) % m;
}

function gcd(a, b) {
    while (b) {
        [a, b] = [b, a % b];
    }
    return Math.abs(a);
}

function modInverse(a, m) {
    a = mod(a, m);

    for (let x = 1; x < m; x++) {
        if (mod(a * x, m) === 1) return x;
    }

    throw new Error("The modular inverse does not exist.");
}

// -------------------------------
// CIPHER TAB SWITCHING
// -------------------------------

document.querySelectorAll(".tab").forEach(tab => {
    tab.addEventListener("click", () => {
        currentCipher = tab.dataset.cipher;

        document.querySelectorAll(".tab").forEach(t =>
            t.classList.remove("active")
        );

        tab.classList.add("active");

        $("cipherTitle").textContent =
            currentCipher.charAt(0).toUpperCase() +
            currentCipher.slice(1) + " Cipher";

        $("cipherDescription").textContent =
            descriptions[currentCipher];

        $("keyHelp").textContent = helpText[currentCipher];

        $("matrixArea").classList.toggle(
            "hidden", currentCipher !== "hill"
        );

        $("playfairArea").classList.toggle(
            "hidden", currentCipher !== "playfair"
        );

        $("key").value = {
            hill: "3,3,2,5",
            affine: "5,8",
            playfair: "MONARCHY"
        }[currentCipher];

        $("output").textContent = "Your result will appear here...";
        $("steps").innerHTML = `
            <div class="empty-state">
                Enter a message and click Encrypt or Decrypt.
            </div>
        `;

        if (currentCipher === "playfair") {
            updatePlayfairMatrix();
        } else if (currentCipher === "hill") {
            updateHillMatrix();
        }
    });
});

// -------------------------------
// HILL CIPHER
// 2 x 2 matrix, modulo 26
// -------------------------------

function getHillKey() {
    const nums = $("key").value.split(",").map(x => x.trim());

    if (nums.length !== 4 || nums.some(x => !/^-?\d+$/.test(x))) {
        throw new Error("Enter exactly four integer values: a,b,c,d");
    }

    const [a, b, c, d] = nums.map(Number);
    const determinant = a * d - b * c;

    if (gcd(mod(determinant, 26), 26) !== 1) {
        throw new Error(
            "Invalid Hill key. The matrix determinant must be coprime with 26."
        );
    }

    return [[mod(a, 26), mod(b, 26)],
            [mod(c, 26), mod(d, 26)]];
}

function updateHillMatrix() {
    try {
        const m = getHillKey();

        $("matrixDisplay").innerHTML = m.flat()
            .map(n => `<span>${n}</span>`).join("");
    } catch {
        $("matrixDisplay").innerHTML =
            "<span>?</span><span>?</span><span>?</span><span>?</span>";
    }
}

function hillEncrypt(text, key) {
    let clean = cleanText(text);

    if (!clean.length) {
        throw new Error("Enter at least one English letter.");
    }

    if (clean.length % 2 !== 0) clean += "X";

    addStep("Preprocessing",
        `Plaintext converted to A=0, B=1, ..., Z=25. Odd length padded with X if needed: ${clean}`);

    let result = "";

    for (let i = 0; i < clean.length; i += 2) {
        const x = clean.charCodeAt(i) - 65;
        const y = clean.charCodeAt(i + 1) - 65;

        const r1 = mod(key[0][0] * x + key[0][1] * y, 26);
        const r2 = mod(key[1][0] * x + key[1][1] * y, 26);

        result += String.fromCharCode(r1 + 65, r2 + 65);

        addStep(
            `Block ${i / 2 + 1}: ${clean.slice(i, i + 2)}`,
            `[${x}, ${y}] → [${key[0][0]}×${x} + ${key[0][1]}×${y}, ${key[1][0]}×${x} + ${key[1][1]}×${y}] mod 26 = [${r1}, ${r2}] → ${String.fromCharCode(r1 + 65, r2 + 65)}`
        );
    }

    return result;
}

function hillDecrypt(text, key) {
    const clean = cleanText(text);

    if (!clean.length || clean.length % 2 !== 0) {
        throw new Error("Hill ciphertext must contain an even number of letters.");
    }

    const a = key[0][0];
    const b = key[0][1];
    const c = key[1][0];
    const d = key[1][1];

    const det = mod(a * d - b * c, 26);
    const inv = modInverse(det, 26);

    const inverse = [
        [mod(inv * d, 26), mod(-inv * b, 26)],
        [mod(-inv * c, 26), mod(inv * a, 26)]
    ];

    addStep("Inverse matrix",
        `Determinant = ${det}. Modular inverse = ${inv}. Inverse matrix = [[${inverse[0]}], [${inverse[1]}]]`);

    let result = "";

    for (let i = 0; i < clean.length; i += 2) {
        const x = clean.charCodeAt(i) - 65;
        const y = clean.charCodeAt(i + 1) - 65;

        const r1 = mod(inverse[0][0] * x + inverse[0][1] * y, 26);
        const r2 = mod(inverse[1][0] * x + inverse[1][1] * y, 26);

        result += String.fromCharCode(r1 + 65, r2 + 65);

        addStep(
            `Block ${i / 2 + 1}: ${clean.slice(i, i + 2)}`,
            `[${x}, ${y}] → [${r1}, ${r2}] mod 26 → ${String.fromCharCode(r1 + 65, r2 + 65)}`
        );
    }

    addStep("Final result",
        "Remove any padding X manually if it was added during encryption.");

    return result;
}

// -------------------------------
// AFFINE CIPHER
// E(x) = (ax + b) mod 26
// D(y) = a^-1(y-b) mod 26
// -------------------------------

function getAffineKey() {
    const parts = $("key").value.split(",").map(x => x.trim());

    if (parts.length !== 2 ||
        parts.some(x => !/^-?\d+$/.test(x))) {
        throw new Error("Enter two integer keys: a,b (e.g. 5,8).");
    }

    const a = Number(parts[0]);
    const b = Number(parts[1]);

    if (gcd(mod(a, 26), 26) !== 1) {
        throw new Error("Key 'a' must be coprime with 26.");
    }

    return [mod(a, 26), mod(b, 26)];
}

function affineEncrypt(text, a, b) {
    const clean = cleanText(text);

    if (!clean.length) {
        throw new Error("Enter at least one English letter.");
    }

    addStep("Preprocessing", `Plaintext: ${clean}. A=0, B=1, ..., Z=25.`);

    let result = "";

    for (const ch of clean) {
        const x = ch.charCodeAt(0) - 65;
        const y = mod(a * x + b, 26);
        const out = String.fromCharCode(y + 65);

        result += out;

        addStep(
            `${ch} → ${out}`,
            `E(${x}) = (${a} × ${x} + ${b}) mod 26 = ${y}`
        );
    }

    return result;
}

function affineDecrypt(text, a, b) {
    const clean = cleanText(text);

    if (!clean.length) {
        throw new Error("Enter at least one English letter.");
    }

    const inverse = modInverse(a, 26);

    addStep("Modular inverse",
        `a = ${a}. Its modular inverse modulo 26 is ${inverse}.`);

    let result = "";

    for (const ch of clean) {
        const y = ch.charCodeAt(0) - 65;
        const x = mod(inverse * (y - b), 26);
        const out = String.fromCharCode(x + 65);

        result += out;

        addStep(
            `${ch} → ${out}`,
            `D(${y}) = ${inverse} × (${y} - ${b}) mod 26 = ${x}`
        );
    }

    return result;
}

// -------------------------------
// PLAYFAIR CIPHER
// I and J share one cell
// -------------------------------

function createPlayfairMatrix(keyword) {
    const key = keyword.toUpperCase()
        .replace(/J/g, "I")
        .replace(/[^A-Z]/g, "");

    if (!key.length) {
        throw new Error("Enter a valid Playfair keyword.");
    }

    const alphabet = "ABCDEFGHIKLMNOPQRSTUVWXYZ";
    const letters = [...new Set(key + alphabet)];

    return Array.from({ length: 5 }, (_, r) =>
        letters.slice(r * 5, r * 5 + 5)
    );
}

function updatePlayfairMatrix() {
    try {
        const matrix = createPlayfairMatrix($("key").value);

        $("playfairMatrix").innerHTML = matrix.flat()
            .map(ch => `<span>${ch}</span>`).join("");
    } catch {
        $("playfairMatrix").innerHTML = "";
    }
}

function getPosition(matrix, ch) {
    for (let r = 0; r < 5; r++) {
        for (let c = 0; c < 5; c++) {
            if (matrix[r][c] === ch) return [r, c];
        }
    }

    throw new Error("Character not found in Playfair matrix.");
}

function preparePlayfair(text) {
    const clean = cleanText(text).replace(/J/g, "I");

    if (!clean.length) {
        throw new Error("Enter at least one English letter.");
    }

    const pairs = [];
    let i = 0;

    while (i < clean.length) {
        const a = clean[i];
        const b = clean[i + 1];

        if (!b) {
            pairs.push(a + (a === "X" ? "Q" : "X"));
            i++;
        } else if (a === b) {
            pairs.push(a + (a === "X" ? "Q" : "X"));
            i++;
        } else {
            pairs.push(a + b);
            i += 2;
        }
    }

    return pairs;
}

function playfairTransform(text, keyword, decrypt = false) {
    const matrix = createPlayfairMatrix(keyword);

    $("playfairMatrix").innerHTML = matrix.flat()
        .map(ch => `<span>${ch}</span>`).join("");

    let pairs;

    if (decrypt) {
        const clean = cleanText(text).replace(/J/g, "I");

        if (!clean.length || clean.length % 2 !== 0) {
            throw new Error("Playfair ciphertext must contain an even number of letters.");
        }

        pairs = clean.match(/.{2}/g);
    } else {
        pairs = preparePlayfair(text);
    }

    addStep("Key matrix",
        "The keyword generates a 5×5 matrix. I and J share a cell.");

    addStep("Prepared pairs",
        pairs.join(" | "));

    let result = "";

    for (const pair of pairs) {
        const [r1, c1] = getPosition(matrix, pair[0]);
        const [r2, c2] = getPosition(matrix, pair[1]);

        let out;

        if (r1 === r2) {
            const shift = decrypt ? 4 : 1;
            out = matrix[r1][(c1 + shift) % 5] +
                  matrix[r2][(c2 + shift) % 5];

            addStep(
                `${pair}: Same row`,
                `${decrypt ? "Move left" : "Move right"} one column → ${out}`
            );

        } else if (c1 === c2) {
            const shift = decrypt ? 4 : 1;
            out = matrix[(r1 + shift) % 5][c1] +
                  matrix[(r2 + shift) % 5][c2];

            addStep(
                `${pair}: Same column`,
                `${decrypt ? "Move up" : "Move down"} one row → ${out}`
            );

        } else {
            out = matrix[r1][c2] + matrix[r2][c1];

            addStep(
                `${pair}: Rectangle rule`,
                `Swap columns of the two letters → ${out}`
            );
        }

        result += out;
    }

    if (decrypt) {
        addStep("Final result",
            "Playfair filler letters may remain. Remove inserted X or Q manually where appropriate.");
    }

    return result;
}

// -------------------------------
// MAIN ENCRYPT / DECRYPT
// -------------------------------

function runCipher(action) {
    try {
        lastSteps = [];

        const message = $("message").value;
        const key = $("key").value.trim();

        let result;

        if (!message.trim()) {
            throw new Error("Please enter a message first.");
        }

        if (!key) {
            throw new Error("Please enter a cipher key.");
        }

        if (currentCipher === "hill") {
            const matrix = getHillKey();

            updateHillMatrix();

            result = action === "encrypt"
                ? hillEncrypt(message, matrix)
                : hillDecrypt(message, matrix);

        } else if (currentCipher === "affine") {
            const [a, b] = getAffineKey();

            result = action === "encrypt"
                ? affineEncrypt(message, a, b)
                : affineDecrypt(message, a, b);

        } else {
            result = playfairTransform(
                message,
                key,
                action === "decrypt"
            );
        }

        $("output").textContent = result;
        showSteps();

    } catch (error) {
        $("output").textContent = "Error: " + error.message;

        $("steps").innerHTML = `
            <div class="empty-state">
                ${escapeHTML(error.message)}
            </div>
        `;
    }
}

// -------------------------------
// BUTTON EVENTS
// -------------------------------

$("encryptBtn").addEventListener("click", () => {
    runCipher("encrypt");
});

$("decryptBtn").addEventListener("click", () => {
    runCipher("decrypt");
});

$("resetBtn").addEventListener("click", () => {
    $("message").value = "";
    $("output").textContent = "Your result will appear here...";
    $("steps").innerHTML = `
        <div class="empty-state">
            Enter a message and click Encrypt or Decrypt.
        </div>
    `;
    lastSteps = [];
});

$("copyBtn").addEventListener("click", async () => {
    const result = $("output").textContent;

    if (!result || result.startsWith("Your result") ||
        result.startsWith("Error:")) {
        return;
    }

    try {
        await navigator.clipboard.writeText(result);
        $("copyBtn").textContent = "Copied!";
        setTimeout(() => $("copyBtn").textContent = "Copy", 1500);
    } catch {
        $("copyBtn").textContent = "Copy failed";
    }
});

// Live key matrix previews
$("key").addEventListener("input", () => {
    if (currentCipher === "hill") updateHillMatrix();
    if (currentCipher === "playfair") updatePlayfairMatrix();
});

// Initial visualizations
updateHillMatrix();
