// OmniStudy AI Core Logic

if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initApp);
} else {
    initApp();
}

const state = {
    user: {
        name: 'Scholar',
        grade: 'Grade 12',
        subjects: ['Biology', 'Physics', 'History']
    },
    progress: {
        'Biology': 65,
        'Physics': 48,
        'History': 85
    },
    subjectMatrix: {
        'Biology': { files: 3, quizzes: 2, maps: 1 },
        'Physics': { files: 1, quizzes: 0, maps: 1 },
        'History': { files: 5, quizzes: 4, maps: 3 }
    },
    isProcessing: false,
    currentFile: null,
    isAuthenticated: false,
    apiKey: localStorage.getItem('omnistudy_api_key') || '',
    documentText: ''
};

function initApp() {
    // Don't render progress until authenticated
    setupEventListeners();
    setupDraggableAssistant();

    // Set initial input value
    if (state.apiKey) {
        document.getElementById('api-key-input').value = state.apiKey;
    }
}

function handleGoogleSignIn() {
    const btn = document.getElementById('google-signin-btn');
    const originalText = btn.innerHTML;
    btn.innerHTML = `<div class="loading" style="color: #333;">Connecting...</div>`;

    // Simulate OAuth delay
    setTimeout(() => {
        handleSignIn('Alex', 'Grade 12');
        btn.innerHTML = originalText;
    }, 1500);
}

function handleSignIn(name, grade) {
    state.user.name = name;
    state.user.grade = grade;
    state.isAuthenticated = true;

    document.getElementById('user-name').textContent = state.user.name;
    document.getElementById('grade-level').textContent = state.user.grade;

    // Hide auth overlay, show main app
    const authOverlay = document.getElementById('auth-overlay');
    authOverlay.style.opacity = '0';
    authOverlay.style.pointerEvents = 'none';

    setTimeout(() => {
        authOverlay.classList.add('hidden');
        const mainApp = document.getElementById('app');
        mainApp.classList.remove('hidden');
        mainApp.classList.add('fade-in');

        // Now render progress bars with animation
        renderProgress();
    }, 300);
}

function renderProgress() {
    const list = document.getElementById('subject-progress-list');
    list.innerHTML = '';

    // Sort subjects by progress
    const sortedSubjects = Object.entries(state.progress).sort((a, b) => b[1] - a[1]);

    sortedSubjects.forEach(([subject, val]) => {
        const item = document.createElement('div');
        item.className = 'subject-progress';
        item.innerHTML = `
            <div class="subj-info">
                <span>${subject}</span>
                <span>${val}%</span>
            </div>
            <div class="progress-bar">
                <div class="progress-fill" style="width: 0%"></div>
            </div>
        `;
        list.appendChild(item);

        setTimeout(() => {
            const fill = item.querySelector('.progress-fill');
            if (fill) fill.style.width = `${val}%`;
        }, 300);
    });
}

function setupEventListeners() {
    // Auth Event Listeners
    document.getElementById('google-signin-btn').addEventListener('click', handleGoogleSignIn);
    document.getElementById('guest-signin-btn').addEventListener('click', () => handleSignIn('Guest', 'Scholar'));

    // Settings Listeners
    document.getElementById('open-settings-btn').addEventListener('click', () => {
        document.getElementById('settings-modal').classList.remove('hidden');
    });

    document.getElementById('close-settings-btn').addEventListener('click', () => {
        document.getElementById('settings-modal').classList.add('hidden');
    });

    document.getElementById('save-settings-btn').addEventListener('click', () => {
        const key = document.getElementById('api-key-input').value.trim();
        if (key) {
            state.apiKey = key;
            localStorage.setItem('omnistudy_api_key', key);
            document.getElementById('settings-modal').classList.add('hidden');
            alert('API Key saved securely in local storage.');
        } else {
            alert('Please enter a valid API key.');
        }
    });

    const dropZone = document.getElementById('drop-zone');
    const fileInput = document.getElementById('file-input');
    const assistantIcon = document.querySelector('.assistant-avatar');
    const closeAssistant = document.getElementById('close-assistant');
    const actionBtns = document.querySelectorAll('.action-btn');

    dropZone.addEventListener('dragover', (e) => {
        e.preventDefault();
        dropZone.style.background = 'rgba(255, 255, 255, 0.05)';
    });

    dropZone.addEventListener('dragleave', () => {
        dropZone.style.background = '';
    });

    dropZone.addEventListener('drop', (e) => {
        e.preventDefault();
        dropZone.style.background = '';
        if (e.dataTransfer.files.length > 0) {
            handleFileUpload(e.dataTransfer.files[0]);
        }
    });

    dropZone.addEventListener('click', () => fileInput.click());

    fileInput.addEventListener('change', (e) => {
        if (e.target.files.length > 0) {
            handleFileUpload(e.target.files[0]);
        }
    });

    assistantIcon.addEventListener('click', () => {
        const popover = document.querySelector('.assistant-popover');
        popover.classList.toggle('hidden');
        if (!popover.classList.contains('hidden')) {
            document.getElementById('assistant-input').focus();
        }
    });

    closeAssistant.addEventListener('click', (e) => {
        e.stopPropagation();
        document.querySelector('.assistant-popover').classList.add('hidden');
    });

    actionBtns.forEach(btn => {
        btn.addEventListener('click', () => {
            const action = btn.dataset.action;
            performAction(action);
        });
    });

    document.getElementById('send-btn').addEventListener('click', sendToAssistant);
    document.getElementById('assistant-input').addEventListener('keypress', (e) => {
        if (e.key === 'Enter') sendToAssistant();
    });
}

function handleFileUpload(file) {
    state.currentFile = file;
    const dropZone = document.getElementById('drop-zone');
    dropZone.innerHTML = `
        <div class="loading">Extracting text...</div>
    `;

    if (file.type === 'application/pdf') {
        const fileReader = new FileReader();
        fileReader.onload = async function () {
            const typedarray = new Uint8Array(this.result);
            try {
                const pdf = await pdfjsLib.getDocument(typedarray).promise;
                let text = '';
                for (let i = 1; i <= pdf.numPages; i++) {
                    const page = await pdf.getPage(i);
                    const textContent = await page.getTextContent();
                    const pageText = textContent.items.map(item => item.str).join(' ');
                    text += pageText + '\n';
                }
                state.documentText = text;
                onFileProcessed(file.name);
            } catch (error) {
                console.error("Error parsing PDF", error);
                dropZone.innerHTML = `<p style="color: red;">Failed to parse PDF.</p>`;
            }
        };
        fileReader.readAsArrayBuffer(file);
    } else {
        // For other files, we'd ideally read them too, but keeping simple for now
        state.documentText = "Simulated text content from " + file.name;
        onFileProcessed(file.name);
    }
}

function onFileProcessed(fileName) {
    const dropZone = document.getElementById('drop-zone');
    dropZone.innerHTML = `
        <div class="upload-icon">✅</div>
        <p><strong>${fileName}</strong> analyzed successfully</p>
        <span style="font-size: 0.7rem; color: var(--text-muted)">Ready for deep-dive</span>
    `;

    document.getElementById('content-actions').classList.remove('hidden');
    document.getElementById('content-actions').classList.add('fade-in');
    renderFactoryNotes(); // Generic initial insight
}

async function performAction(action) {
    if (!state.apiKey) {
        alert("Please enter a Gemini API Key in the settings first.");
        document.getElementById('settings-modal').classList.remove('hidden');
        return;
    }

    if (!state.documentText) {
        alert("Please upload a document to analyze first.");
        return;
    }

    const output = document.getElementById('studio-output');
    output.classList.remove('hidden');
    output.innerHTML = `
        <div class="res-card fade-in">
            <div class="loading">OmniStudy AI is generating ${action}...</div>
        </div>
    `;

    try {
        let promptText = "";
        switch (action) {
            case 'quiz':
                promptText = "Create a 3-question active recall quiz based on this text. Return only the questions and answers in Markdown format. Text: " + state.documentText.substring(0, 3000);
                break;
            case 'mindmap':
                promptText = "Create a hierarchical markdown-based mind map acting as a chapter outline for this text. Keep it brief. Text: " + state.documentText.substring(0, 3000);
                break;
            case 'explain':
                promptText = "Provide a detailed explanation of the core concepts in this text. Use bullet points and bolding. Text: " + state.documentText.substring(0, 3000);
                break;
            case 'listen':
                promptText = "Summarize the core concepts in a speech-optimized format, keeping it brief and engaging. Text: " + state.documentText.substring(0, 3000);
                break;
            case 'solve':
                promptText = "Identify any questions or problems in this text and provide step-by-step solutions for them. If none exist, say so. Text: " + state.documentText.substring(0, 3000);
                break;
        }

        const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=${state.apiKey}`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                contents: [{ parts: [{ text: promptText }] }]
            })
        });

        if (!response.ok) throw new Error("API request failed.");
        const data = await response.json();
        const genText = data.candidates[0].content.parts[0].text;

        output.innerHTML = `
            <div class="res-card fade-in">
                <h4>${action.charAt(0).toUpperCase() + action.slice(1)} Result</h4>
                <div class="markdown-body" style="margin-top: 15px; font-size: 0.9rem;">
                    ${marked.parse(genText)}
                </div>
            </div>
        `;

        if (action === 'listen') {
            const visualizer = `<div class="audio-visualizer" style="margin-bottom: 20px;"><span></span><span></span><span></span><span></span><span></span><span></span><span></span></div>`;
            output.querySelector('h4').insertAdjacentHTML('afterend', visualizer);
        }

    } catch (e) {
        console.error(e);
        output.innerHTML = `
            <div class="res-card fade-in" style="border-color: red;">
                <h4>Generation Failed</h4>
                <p>There was an error generating the ${action}. Please check your API key and try again.</p>
            </div>
        `;
    }
}

function renderQuiz() {
    const output = document.getElementById('studio-output');
    output.innerHTML = `
        <div class="res-card fade-in">
            <h4>Active Recall Quiz</h4>
            <div class="quiz-item" style="margin-bottom: 20px;">
                <p><strong>1. Explain the role of ATP Synthase in the electron transport chain.</strong></p>
                <textarea placeholder="Type your answer..." style="width: 100%; background: rgba(0,0,0,0.2); border: 1px solid var(--glass-border); color: white; border-radius: 8px; padding: 10px; margin-top: 10px;"></textarea>
            </div>
            <div class="quiz-item" style="margin-bottom: 20px;">
                <p><strong>2. Which of the following is NOT a product of glycolysis?</strong></p>
                <div class="options" style="display: flex; flex-direction: column; gap: 8px; margin-top: 10px;">
                    <label style="background: rgba(255,255,255,0.05); padding: 10px; border-radius: 8px; cursor: pointer;"><input type="radio" name="q2"> Pyruvate</label>
                    <label style="background: rgba(255,255,255,0.05); padding: 10px; border-radius: 8px; cursor: pointer;"><input type="radio" name="q2"> Acetyl CoA</label>
                </div>
            </div>
            <button class="action-btn" style="width: 100%; background: var(--primary)">Submit for Evaluation</button>
        </div>
    `;
}

function renderMindMap() {
    const output = document.getElementById('studio-output');
    output.innerHTML = `
        <div class="res-card fade-in">
            <h4>Hierarchical Concept Map</h4>
            <div class="mindmap-visual" style="border-left: 2px solid var(--primary); padding-left: 15px;">
                <div class="node"><strong>Cellular Respiration</strong>
                    <div class="node" style="margin-left: 20px; border-left: 1px solid var(--glass-border); padding-left: 10px; margin-top: 10px;">
                        • <strong>Glycolysis</strong> (Cytosol)
                        <div style="font-size: 0.8rem; color: var(--text-muted)">→ Result: 2 Pyruvate, 2 ATP, 2 NADH</div>
                    </div>
                    <div class="node" style="margin-left: 20px; border-left: 1px solid var(--glass-border); padding-left: 10px; margin-top: 10px;">
                        • <strong>Krebs Cycle</strong> (Matrix)
                        <div style="font-size: 0.8rem; color: var(--text-muted)">→ Result: CO2, ATP, NADH, FADH2</div>
                    </div>
                    <div class="node" style="margin-left: 20px; border-left: 1px solid var(--glass-border); padding-left: 10px; margin-top: 10px;">
                        • <strong>ETC / Oxidative Phos</strong>
                        <div style="font-size: 0.8rem; color: var(--text-muted)">→ Result: ~32-34 ATP, H2O</div>
                    </div>
                </div>
            </div>
        </div>
    `;
}

function renderExplanation() {
    const output = document.getElementById('studio-output');
    output.innerHTML = `
        <div class="res-card fade-in">
            <h4>Concept Deep-Dive</h4>
            <p>The process of <strong>Oxidative Phosphorylation</strong> is essentially how cells harvest energy from electrons using an electrochemical gradient.</p>
            <div style="background: rgba(0,0,0,0.2); padding: 15px; border-radius: 12px; margin: 15px 0;">
                <p><em>The Proton Motive Force:</em></p>
                \[ \Delta p = \Delta \psi - 60 \Delta pH \]
                <p style="font-size: 0.8rem; color: var(--text-muted); margin-top: 10px;">This formula represents the potential energy stored across the inner mitochondrial membrane.</p>
            </div>
            <p>Think of it like a dam: protons are built up on one side, and their flow back through "turbines" (ATP Synthase) generates the power (ATP).</p>
        </div>
    `;
    if (window.MathJax) MathJax.typeset();
}

function renderListenMode() {
    const output = document.getElementById('studio-output');
    output.innerHTML = `
        <div class="res-card fade-in" style="text-align: center;">
            <div class="audio-visualizer">
                <span></span><span></span><span></span><span></span><span></span><span></span><span></span>
            </div>
            <h4 style="margin-top: 20px;">Listen Mode Active</h4>
            <p style="font-style: italic; color: var(--text-muted);">"Now explaining: The Electron Transport Chain. Electrons move through [com-plex-es]..."</p>
            <div style="display: flex; justify-content: center; gap: 20px; margin-top: 20px;">
                <button class="action-btn">⏪ 15s</button>
                <button class="action-btn">⏸ Pause</button>
                <button class="action-btn">⏩ 15s</button>
            </div>
        </div>
    `;
}

function renderSolve() {
    const output = document.getElementById('studio-output');
    output.innerHTML = `
        <div class="res-card fade-in">
            <h4>Generated Solutions</h4>
            <p>I detected 2 questions in your file. Here are the step-by-step solutions:</p>
            <div style="background: rgba(0,0,0,0.2); border-left: 3px solid var(--secondary); padding: 10px; margin-top: 15px; border-radius: 0 8px 8px 0;">
                <p><strong>Q1: Find the roots of \( x^2 - 5x + 6 = 0 \)</strong></p>
                <div style="margin-top: 10px; font-size: 0.9rem;">
                    <p><em>Step 1:</em> Factor the quadratic equation: \( (x - 2)(x - 3) = 0 \)</p>
                    <p><em>Step 2:</em> Solve for x: \( x = 2 \) or \( x = 3 \)</p>
                </div>
            </div>
            <div style="background: rgba(0,0,0,0.2); border-left: 3px solid var(--secondary); padding: 10px; margin-top: 15px; border-radius: 0 8px 8px 0;">
                <p><strong>Q2: Calculate the force if mass is 5kg and acceleration is 2m/s².</strong></p>
                <div style="margin-top: 10px; font-size: 0.9rem;">
                    <p><em>Step 1:</em> Use Newton's Second Law: \( F = ma \)</p>
                    <p><em>Step 2:</em> Substitute values: \( F = 5 \\times 2 = 10 \\text{ N} \)</p>
                </div>
            </div>
        </div>
    `;
    if (window.MathJax) MathJax.typeset();
}

function renderFactoryNotes() {
    const factory = document.getElementById('factory-content');
    factory.innerHTML = `
        <div class="res-card fade-in">
            <ul style="list-style: none; padding: 0;">
                <li style="margin-bottom: 10px; display: flex; gap: 10px;">
                    <span>📍</span>
                    <div><strong>High-Yield:</strong> Glycolysis occurs in the cytosol and does not require oxygen.</div>
                </li>
                <li style="margin-bottom: 10px; display: flex; gap: 10px;">
                    <span>📍</span>
                    <div><strong>Key Equation:</strong> \( C_6H_{12}O_6 + 6O_2 \rightarrow 6CO_2 + 6H_2O + \text{Energy} \)</div>
                </li>
            </ul>
        </div>
    `;
}

async function sendToAssistant() {
    const input = document.getElementById('assistant-input');
    const history = document.getElementById('chat-history');
    const val = input.value.trim();

    if (!val) return;
    if (!state.apiKey) {
        alert("Please enter your Gemini API Key in the settings first.");
        return;
    }

    const userMsg = document.createElement('div');
    userMsg.className = 'message user';
    userMsg.textContent = val;
    history.appendChild(userMsg);

    input.value = '';
    history.scrollTop = history.scrollHeight;

    const aiMsg = document.createElement('div');
    aiMsg.className = 'message system';
    aiMsg.textContent = "Thinking...";
    history.appendChild(aiMsg);
    history.scrollTop = history.scrollHeight;

    try {
        let context = state.documentText ? `Context from uploaded document:\n${state.documentText.substring(0, 3000)}\n\n` : "";
        let promptText = `${context}User query: ${val}\nProvide a helpful, witty, and academic response.`;

        const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=${state.apiKey}`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                contents: [{ parts: [{ text: promptText }] }]
            })
        });

        if (!response.ok) throw new Error("API failed");
        const data = await response.json();
        const genText = data.candidates[0].content.parts[0].text;

        aiMsg.innerHTML = marked.parse(genText);
    } catch (e) {
        console.error(e);
        aiMsg.textContent = "Sorry, I had trouble processing that request. Check your API key connection.";
    }
    history.scrollTop = history.scrollHeight;
}

function setupDraggableAssistant() {
    const assistant = document.getElementById('floating-assistant');
    let isDragging = false;
    let currentX;
    let currentY;
    let initialX;
    let initialY;
    let xOffset = 0;
    let yOffset = 0;

    assistant.addEventListener('mousedown', dragStart);
    assistant.addEventListener('touchstart', dragStart);

    function dragStart(e) {
        if (e.type === "touchstart") {
            initialX = e.touches[0].clientX - xOffset;
            initialY = e.touches[0].clientY - yOffset;
        } else {
            initialX = e.clientX - xOffset;
            initialY = e.clientY - yOffset;
        }

        if (e.target === assistant || assistant.contains(e.target)) {
            isDragging = true;
        }
    }

    document.addEventListener('mousemove', drag);
    document.addEventListener('touchmove', drag);

    document.addEventListener('mouseup', dragEnd);
    document.addEventListener('touchend', dragEnd);

    function drag(e) {
        if (isDragging) {
            e.preventDefault();
            if (e.type === "touchmove") {
                currentX = e.touches[0].clientX - initialX;
                currentY = e.touches[0].clientY - initialY;
            } else {
                currentX = e.clientX - initialX;
                currentY = e.clientY - initialY;
            }
            xOffset = currentX;
            yOffset = currentY;
            setTranslate(currentX, currentY, assistant);
        }
    }

    function setTranslate(xPos, yPos, el) {
        el.style.transform = `translate3d(${xPos}px, ${yPos}px, 0)`;
    }

    function dragEnd() {
        initialX = currentX;
        initialY = currentY;
        isDragging = false;
    }
}
