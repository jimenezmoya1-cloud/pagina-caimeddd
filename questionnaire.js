document.addEventListener('DOMContentLoaded', () => {
    let currentStep = 1;
    const totalSteps = 6;
    const form = document.getElementById('health-form');
    const steps = document.querySelectorAll('.step');
    const nextBtn = document.getElementById('next-btn');
    const prevBtn = document.getElementById('prev-btn');
    const submitBtn = document.getElementById('submit-btn');
    const progressFill = document.getElementById('progress-fill');
    const stepTitle = document.getElementById('step-title');
    const progressText = document.getElementById('progress-percentage');

    // IMC Logic
    const hInput = document.getElementById('height-input');
    const wInput = document.getElementById('weight-input');
    const imcDisplay = document.getElementById('imc-display');
    const imcClass = document.getElementById('imc-class');

    const updateIMC = () => {
        const h = parseFloat(hInput.value);
        const w = parseFloat(wInput.value);
        if (h > 0 && w > 0) {
            const imc = (w / (h * h)).toFixed(1);
            imcDisplay.textContent = imc;
            if (imc < 25) {
                imcClass.textContent = 'Peso Normal';
                imcClass.style.color = 'var(--success)';
            } else if (imc < 30) {
                imcClass.textContent = 'Sobrepeso';
                imcClass.style.color = 'var(--warning)';
            } else {
                imcClass.textContent = 'Obesidad';
                imcClass.style.color = 'var(--danger)';
            }
        }
    };
    hInput.addEventListener('input', updateIMC);
    wInput.addEventListener('input', updateIMC);

    // Activity Slider
    const activityRange = document.getElementById('activity-range');
    const activityDisplay = document.getElementById('activity-display');
    activityRange.addEventListener('input', () => {
        activityDisplay.textContent = `${activityRange.value} min`;
    });

    // Selectable Cards
    const cards = document.querySelectorAll('.selectable-card');
    cards.forEach(card => {
        card.addEventListener('click', () => {
            const group = card.dataset.group;
            document.querySelectorAll(`[data-group="${group}"]`).forEach(c => c.classList.remove('selected'));
            card.classList.add('selected');
            card.dataset.selected = 'true';
        });
    });

    // ARMS Questions
    const armsContainer = document.getElementById('arms-container');
    const armsQuestions = [
        "¿Olvida tomar sus medicinas?",
        "¿Decide no tomar sus medicinas?",
        "¿Olvida recoger de la farmacia las medicinas?",
        "¿Se queda sin medicinas?",
        "¿Se salta una dosis antes de ir al médico?",
        "¿Deja de tomar medicinas al sentirse mejor?",
        "¿Deja de tomar medicinas al sentirse mal?",
        "¿Deja de tomar medicinas por descuido?",
        "¿Adapta la dosis a sus necesidades?",
        "¿Olvida tomarlas más de una vez al día?",
        "¿Retrasa recogerlas por el costo?",
        "¿Planifica recogerlas antes de que acaben?"
    ];

    armsQuestions.forEach((q, i) => {
        const row = document.createElement('div');
        row.className = 'rating-row';
        row.innerHTML = `
            <div style="font-size: 14px; flex: 1;">${i + 1}. ${q}</div>
            <div class="rating-options" data-arms="${i}">
                <div class="rating-btn" data-val="1">1</div>
                <div class="rating-btn" data-val="2">2</div>
                <div class="rating-btn" data-val="3">3</div>
                <div class="rating-btn" data-val="4">4</div>
            </div>
        `;
        armsContainer.appendChild(row);
    });

    document.addEventListener('click', (e) => {
        if (e.target.classList.contains('rating-btn')) {
            const parent = e.target.parentElement;
            parent.querySelectorAll('.rating-btn').forEach(b => b.classList.remove('selected'));
            e.target.classList.add('selected');
        }
    });

    // Navigation Logic
    const updateUI = () => {
        steps.forEach(s => s.classList.remove('active'));
        document.querySelector(`.step[data-step="${currentStep}"]`).classList.add('active');

        const progress = ((currentStep - 1) / (totalSteps - 1) * 100).toFixed(0);
        progressFill.style.width = `${progress}%`;
        progressText.textContent = `${progress}%`;

        const titles = [
            'Paso 1 de 6 — Identificación',
            'Paso 2 de 6 — Medidas Corporales',
            'Paso 3 de 6 — Antecedentes',
            'Paso 4 de 6 — Adherencia ARMS',
            'Paso 5 de 6 — Estilo de Vida',
            'Paso 6 de 6 — Consentimiento'
        ];
        stepTitle.textContent = titles[currentStep - 1];

        prevBtn.style.visibility = (currentStep === 1) ? 'hidden' : 'visible';

        if (currentStep === totalSteps) {
            nextBtn.style.display = 'none';
            submitBtn.style.display = 'block';
        } else {
            nextBtn.style.display = 'block';
            submitBtn.style.display = 'none';
        }
    };

    nextBtn.addEventListener('click', () => {
        if (currentStep < totalSteps) {
            currentStep++;
            updateUI();
        }
    });

    prevBtn.addEventListener('click', () => {
        if (currentStep > 1) {
            currentStep--;
            updateUI();
        }
    });

    form.addEventListener('submit', (e) => {
        e.preventDefault();

        if (!document.getElementById('consent').checked) {
            alert('Por favor, acepta los términos para continuar.');
            return;
        }

        // Processing Animation
        const processing = document.getElementById('processing');
        const loadingBar = document.getElementById('loading-bar');
        const loadingText = document.getElementById('loading-text');
        processing.style.display = 'flex';

        const phases = [
            { text: "Analizando tus datos...", time: 1000 },
            { text: "Calculando tu CAIMED Score...", time: 1500 },
            { text: "Generando tu reporte personalizado...", time: 1500 },
            { text: "¡Listo!", time: 1000 }
        ];

        let totalTime = 0;
        phases.forEach((p, i) => {
            setTimeout(() => {
                loadingText.textContent = p.text;
                loadingBar.style.width = `${(i + 1) * 25}%`;
                if (i === phases.length - 1) {
                    setTimeout(redirectToApp, 800);
                }
            }, totalTime);
            totalTime += p.time;
        });
    });

    const redirectToApp = async () => {
        const formData = new FormData(form);
        const name = `${formData.get('firstName')} ${formData.get('lastName')}`;
        const doc = formData.get('docId');
        const email = formData.get('email');

        // Calculamos IMC para el campo "peso"
        const h = parseFloat(hInput.value);
        const w = parseFloat(wInput.value);
        const imc = (w / (h * h)).toFixed(1);

        const comorbidities = document.querySelector('[data-group="comorbidities"].selected')?.dataset.value === 'true';
        const access = formData.get('access');
        const sleep = formData.get('sleep');
        const nicotine = formData.get('smoking');
        const activity = activityRange.value;

        // ARMS Calculation
        let armsScore = 0;
        document.querySelectorAll('.rating-options').forEach(group => {
            const selected = group.querySelector('.rating-btn.selected');
            armsScore += selected ? parseInt(selected.dataset.val) : 1;
        });

        // Data object to save in Cloud
        const reportData = {
            nombre: name,
            doc: doc,
            email: email,
            peso: imc,
            comorbidities: comorbidities,
            dm2: comorbidities,
            acceso: access,
            adherencia: armsScore,
            nicotina: nicotine,
            actividad: activity,
            sueno: sleep
        };

        try {
            // Save to Cloud (Firebase)
            const reportId = await saveCaimedReport(reportData);

            // Redirect to report page using the ID and all parameters directly
            const params = new URLSearchParams({ ...reportData, id: reportId, autoUpload: "true", autoprint: "true" });
            window.location.href = `reporte.html?${params.toString()}`;
        } catch (error) {
            console.error("Failed to save to cloud, falling back to URL params", error);
            const params = new URLSearchParams({ ...reportData, autoprint: "true" });
            window.location.href = `reporte.html?${params.toString()}`;
        }
    };

    updateUI();
});
