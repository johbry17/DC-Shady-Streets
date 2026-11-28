const map = L.map("map", {
  zoomControl: true,
  preferCanvas: true,
}).setView([38.9072, -77.0369], 12);

L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
  maxZoom: 19,
}).addTo(map);

const dataUrl = "data/processed/shady_streets_blocks.geojson";
const summaryUrl = "data/processed/analysis_summary.json";

const quadrantColors = {
  "High PFI / High Canopy": "#1b7837",
  "High PFI / Low Canopy": "#5aa35a",
  "Low PFI / High Canopy": "#8c6d31",
  "Low PFI / Low Canopy": "#b2182b",
};

let pfiLayer;
let canopyLayer;
let quadrantLayer;
let legendControl;

function quantileBreaks(values, n = 5) {
  const sorted = values.filter(Number.isFinite).sort((a, b) => a - b);
  const breaks = [];
  for (let i = 1; i <= n; i += 1) {
    const idx = Math.min(sorted.length - 1, Math.floor((i / n) * sorted.length));
    breaks.push(sorted[idx]);
  }
  return breaks;
}

function colorByBreaks(value, breaks, palette) {
  if (!Number.isFinite(value)) return "#d1d5db";
  for (let i = 0; i < breaks.length; i += 1) {
    if (value <= breaks[i]) return palette[i];
  }
  return palette[palette.length - 1];
}

function formatNum(value, digits = 2) {
  return Number.isFinite(value) ? value.toFixed(digits) : "N/A";
}

function popupContent(props) {
  return `
    <strong>Block ID:</strong> ${props.GIS_ID}<br/>
    <strong>PFI score:</strong> ${formatNum(props.PFI_SCORE, 3)}<br/>
    <strong>PFI rank:</strong> ${Number.isFinite(props.RANK) ? Math.round(props.RANK) : "N/A"}<br/>
    <strong>Canopy (% land):</strong> ${formatNum(props.canopy_pct_land_est, 2)}<br/>
    <strong>Quadrant:</strong> ${props.quadrant_median}
  `;
}

function buildLegendHtml(title, rows) {
  return `
    <div class="legend">
      <strong>${title}</strong>
      ${rows
        .map(
          (row) =>
            `<div class="row"><i style="background:${row.color}"></i><span>${row.label}</span></div>`
        )
        .join("")}
    </div>
  `;
}

function setLegend(title, rows) {
  if (legendControl) {
    map.removeControl(legendControl);
  }
  legendControl = L.control({ position: "bottomright" });
  legendControl.onAdd = () => {
    const div = L.DomUtil.create("div");
    div.innerHTML = buildLegendHtml(title, rows);
    return div;
  };
  legendControl.addTo(map);
}

function applySummary(summary) {
  document.getElementById("block-count").textContent = summary.record_counts.processed_blocks;
  document.getElementById("pearson-r").textContent = summary.correlation.pearson_r.toFixed(3);
  document.getElementById("spearman-rho").textContent = summary.correlation.spearman_rho.toFixed(3);
}

Promise.all([fetch(dataUrl).then((r) => r.json()), fetch(summaryUrl).then((r) => r.json())])
  .then(([geojson, summary]) => {
    applySummary(summary);

    const pfiVals = geojson.features.map((f) => f.properties.PFI_SCORE);
    const canopyVals = geojson.features.map((f) => f.properties.canopy_pct_land_est);
    const pfiBreaks = quantileBreaks(pfiVals, 5);
    const canopyBreaks = quantileBreaks(canopyVals, 5);

    const pfiPalette = ["#eff3ff", "#bdd7e7", "#6baed6", "#3182bd", "#08519c"];
    const canopyPalette = ["#edf8e9", "#bae4b3", "#74c476", "#31a354", "#006d2c"];

    pfiLayer = L.geoJSON(geojson, {
      style: (feature) => ({
        color: "#7f8c8d",
        weight: 0.2,
        fillOpacity: 0.75,
        fillColor: colorByBreaks(feature.properties.PFI_SCORE, pfiBreaks, pfiPalette),
      }),
      onEachFeature: (feature, layer) => layer.bindPopup(popupContent(feature.properties)),
    });

    canopyLayer = L.geoJSON(geojson, {
      style: (feature) => ({
        color: "#7f8c8d",
        weight: 0.2,
        fillOpacity: 0.78,
        fillColor: colorByBreaks(feature.properties.canopy_pct_land_est, canopyBreaks, canopyPalette),
      }),
      onEachFeature: (feature, layer) => layer.bindPopup(popupContent(feature.properties)),
    });

    quadrantLayer = L.geoJSON(geojson, {
      style: (feature) => ({
        color: "#7f8c8d",
        weight: 0.2,
        fillOpacity: 0.8,
        fillColor: quadrantColors[feature.properties.quadrant_median] || "#bdbdbd",
      }),
      onEachFeature: (feature, layer) => layer.bindPopup(popupContent(feature.properties)),
    });

    const thematicLayers = {
      "Pedestrian Friendliness": pfiLayer,
      "Tree Canopy": canopyLayer,
      "Walkability / Canopy Comparison": quadrantLayer,
    };

    pfiLayer.addTo(map);
    L.control.layers(thematicLayers, null, { collapsed: false }).addTo(map);
    map.fitBounds(pfiLayer.getBounds(), { padding: [12, 12] });

    setLegend(
      "Pedestrian Friendliness (PFI)",
      pfiBreaks.map((b, i) => ({
        color: pfiPalette[i],
        label: `≤ ${b.toFixed(3)}`,
      }))
    );

    map.on("baselayerchange", (e) => {
      if (e.name === "Pedestrian Friendliness") {
        setLegend(
          "Pedestrian Friendliness (PFI)",
          pfiBreaks.map((b, i) => ({ color: pfiPalette[i], label: `≤ ${b.toFixed(3)}` }))
        );
      } else if (e.name === "Tree Canopy") {
        setLegend(
          "Tree canopy (% land area)",
          canopyBreaks.map((b, i) => ({ color: canopyPalette[i], label: `≤ ${b.toFixed(1)}%` }))
        );
      } else {
        setLegend(
          "Walkability / canopy quadrants",
          Object.entries(quadrantColors).map(([label, color]) => ({ label, color }))
        );
      }
    });
  })
  .catch((err) => {
    console.error("Failed to load map data:", err);
  });
