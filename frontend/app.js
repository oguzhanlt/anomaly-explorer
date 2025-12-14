// --- DOM elements ---
const analyzeBtn = document.getElementById("analyzeBtn");
const fileInput = document.getElementById("fileInput");
const anomalyOutput = document.getElementById("anomalyOutput");
const featureSelect = document.getElementById("featureSelect");
const plotBadge = document.getElementById("plotBadge");

// Store last API result so we can redraw when user changes feature
let lastResult = null;

// --- Analyze click handler ---
if (analyzeBtn) {
    analyzeBtn.addEventListener("click", async () => {
        if (!fileInput || !anomalyOutput) return;

        if (fileInput.files.length === 0) {
            anomalyOutput.innerHTML = "<p>Please choose a CSV file first.</p>";
            return;
        }

        const formData = new FormData();
        formData.append("file", fileInput.files[0]);

        try {
            const response = await fetch("http://127.0.0.1:8000/analyze", {
                method: "POST",
                body: formData
            });

            const result = await response.json();
            lastResult = result;

            // Fill dropdown with available numeric features
            populateFeatureSelect(result.data);

            // Draw currently selected feature (or default)
            drawSelectedFeature();

            // Render anomaly tables
            renderAnomalies(result.anomalies, anomalyOutput);

        } catch (error) {
            console.error(error);
            anomalyOutput.innerHTML = "<p>Error contacting backend. Is it running?</p>";
        }
    });
}

// --- Update plot when feature changes ---
if (featureSelect) {
    featureSelect.addEventListener("change", () => {
        drawSelectedFeature();
    });
}

// --- Render anomalies (tables) ---
function renderAnomalies(anomalies, container) {
    if (!anomalies) {
        container.innerHTML = "<p>No anomalies field in response.</p>";
        return;
    }

    let html = "";

    for (const colName in anomalies) {
        const list = anomalies[colName] || [];
        html += `<h4>${colName} - ${list.length} anomaly/anomalies</h4>`;

        if (list.length === 0) {
            html += "<p>No anomalies detected in this feature.</p>";
            continue;
        }

        html += `
            <table>
                <thead>
                    <tr>
                        <th>Index</th>
                        <th>Value</th>
                        <th>z-score</th>
                        <th>Mean</th>
                        <th>Std</th>
                    </tr>
                </thead>
                <tbody>
        `;

        list.forEach(a => {
            html += `
                <tr>
                    <td>${a.index}</td>
                    <td>${a.value}</td>
                    <td>${a.z_score}</td>
                    <td>${a.mean}</td>
                    <td>${a.std}</td>
                </tr>
            `;
        });

        html += `
                </tbody>
            </table>
        `;
    }

    container.innerHTML = html || "<p>No numeric features detected.</p>";
}

// --- Chart.js handling ---
let chartInstance = null;

function renderChart(dataRows, anomalies, canvasId, featureName) {
    const canvas = document.getElementById(canvasId);
    if (!canvas || !dataRows || dataRows.length === 0) return;
    if (!featureName) return;

    const ctx = canvas.getContext("2d");

    // Extract series (ensure numeric)
    const signal = dataRows.map(row => row[featureName]).map(v => (typeof v === "number" ? v : Number(v)));
    const labels = signal.map((_, idx) => idx);

    // Build anomaly series: null everywhere except at anomaly indices
    const anomalySeries = signal.map(() => null);
    const anomalyList = anomalies && anomalies[featureName] ? anomalies[featureName] : [];

    anomalyList.forEach(a => {
        const idx = a.index;
        if (idx >= 0 && idx < anomalySeries.length) {
            anomalySeries[idx] = a.value;
        }
    });

    if (chartInstance) {
        chartInstance.destroy();
    }

    chartInstance = new Chart(ctx, {
        type: "line",
        data: {
            labels: labels,
            datasets: [
                {
                    label: featureName + " signal",
                    data: signal,
                    borderWidth: 1,
                    pointRadius: 0
                },
                {
                    label: "Anomalies",
                    data: anomalySeries,
                    borderWidth: 0,
                    pointRadius: 5,
                    showLine: false
                }
            ]
        },
        options: {
            responsive: true,
            scales: {
                x: {
                    title: { display: true, text: "Index" }
                },
                y: {
                    title: { display: true, text: "Value" }
                }
            }
        }
    });
}

// Populate dropdown with numeric columns only
function populateFeatureSelect(dataRows) {
    if (!featureSelect || !dataRows || dataRows.length === 0) return;

    const firstRow = dataRows[0] || {};
    const keys = Object.keys(firstRow).filter(k => typeof firstRow[k] === "number" && Number.isFinite(firstRow[k]));

    featureSelect.innerHTML = "";

    if (keys.length === 0) {
        featureSelect.disabled = true;
        if (plotBadge) plotBadge.textContent = "–";
        return;
    }

    keys.forEach(k => {
        const opt = document.createElement("option");
        opt.value = k;
        opt.textContent = k;
        featureSelect.appendChild(opt);
    });

    // Default to first numeric feature
    featureSelect.value = keys[0];
    featureSelect.disabled = keys.length <= 1;

    if (plotBadge) plotBadge.textContent = featureSelect.value;
}

// Draw the selected feature using lastResult
function drawSelectedFeature() {
    if (!lastResult) return;

    const selected = featureSelect ? featureSelect.value : null;
    if (plotBadge) plotBadge.textContent = selected || "–";

    renderChart(lastResult.data, lastResult.anomalies, "chartFeature1", selected);
}