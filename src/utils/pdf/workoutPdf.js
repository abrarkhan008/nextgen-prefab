import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";
import {
  MARGIN,
  drawCompanyHeader,
  drawFooterNote,
  up,
} from "./common";
import { drawWatermarkAllPages } from "./pdfBranding";
import { computeWorkout, fmtWorkoutNum } from "../estimationWorkout";

function fmtDashDate(d) {
  if (!d) return "";
  if (typeof d === "string" && /^\d{4}-\d{2}-\d{2}$/.test(d.trim())) {
    const [yyyy, mm, dd] = d.trim().split("-");
    return `${dd}-${mm}-${yyyy}`;
  }
  const dt = typeof d === "string" ? new Date(d) : d;
  if (isNaN(dt)) return String(d);
  const dd = String(dt.getDate()).padStart(2, "0");
  const mm = String(dt.getMonth() + 1).padStart(2, "0");
  const yyyy = dt.getFullYear();
  return `${dd}-${mm}-${yyyy}`;
}

export function generateWorkoutPdf(doc_, company, gstPercent = 18) {
  const pdf = new jsPDF({ unit: "mm", format: "a4" });
  const w = doc_.workout || {};
  const calc = computeWorkout(w, gstPercent);

  const unitLine =
    company.showUnitLine !== false ? company.unitLineText || "" : "";
  const headerBottomY = drawCompanyHeader(
    pdf,
    company,
    "",
    unitLine || undefined,
  );
  // drawCompanyHeader reserves extra space for a standalone title; pull up slightly
  // so the boxed ESTIMATION banner sits cleanly just below the header divider.
  let y = Math.max(headerBottomY - 10, 42);

  const dateText = `DATE : ${fmtDashDate(doc_.date)}`;
  const clientLines = [
    up(doc_.client?.name || ""),
    ...(doc_.client?.address?.trim()
      ? up(doc_.client.address)
          .split("\n")
          .map((l) => l.trim())
          .filter(Boolean)
      : []),
  ]
    .filter(Boolean)
    .join("\n");

  const borderColor = [30, 41, 59];

  // ---------- Boxed Header Block (ESTIMATION / TO / CLIENT / WORK) ----------
  autoTable(pdf, {
    startY: y,
    body: [
      [
        {
          content: "ESTIMATION",
          styles: {
            fillColor: [169, 200, 228],
            textColor: [15, 23, 42],
            fontStyle: "bold",
            fontSize: 12,
            halign: "center",
            valign: "middle",
            cellPadding: { top: 1.8, bottom: 1.8, left: 2, right: 2 },
          },
        },
      ],
      [
        {
          content: "TO",
          styles: {
            fontStyle: "bold",
            fontSize: 9,
            halign: "left",
            valign: "middle",
          },
        },
      ],
      [
        {
          content: clientLines || " ",
          styles: {
            fontStyle: "bold",
            fontSize: 9.5,
            halign: "left",
            valign: "middle",
          },
        },
      ],
      [
        {
          content: `WORK : ${up(w.work || "")}`,
          styles: {
            fontStyle: "bold",
            fontSize: 9.5,
            halign: "left",
            valign: "middle",
          },
        },
      ],
    ],
    theme: "grid",
    styles: {
      font: "helvetica",
      fontSize: 9,
      cellPadding: 1.6,
      textColor: [15, 23, 42],
      lineColor: borderColor,
      lineWidth: 0.25,
      fillColor: [255, 255, 255],
    },
    margin: { left: MARGIN, right: MARGIN },
    didDrawCell: (data) => {
      if (data.section === "body" && data.row.index === 1) {
        pdf.setFont("helvetica", "bold");
        pdf.setFontSize(9);
        pdf.setTextColor(15, 23, 42);
        const textY =
          data.cell.y + data.cell.height / 2 + pdf.getFontSize() * 0.12;
        pdf.text(dateText, data.cell.x + data.cell.width - 2, textY, {
          align: "right",
        });
      }
    },
  });

  y = pdf.lastAutoTable.finalY;

  // ---------- Main Items Table ----------
  const body = [];
  calc.items.forEach((it, idx) => {
    const slNo = idx + 1;
    const sizes = it.sizes || [];
    const span = sizes.length || 1;

    if (it.isCombined) {
      sizes.forEach((s, si) => {
        const qtyStr =
          s.effectiveQty > 0 || (s.qty !== "" && s.qty != null)
            ? fmtWorkoutNum(s.effectiveQty)
            : "";
        const unitStr = qtyStr ? up(s.unit || "") : "";
        const wInKgStr = s.hasWeight ? fmtWorkoutNum(s.weightPerUnit) : "";

        const row = [];
        if (si === 0) {
          row.push({
            content: slNo,
            rowSpan: span,
            styles: { halign: "center", valign: "middle" },
          });
          row.push({
            content: up(it.description),
            rowSpan: span,
            styles: { halign: "left", valign: "middle" },
          });
        }
        row.push({
          content: up(s.size || ""),
          styles: { halign: "left", valign: "middle" },
        });
        row.push({
          content: qtyStr,
          styles: { halign: "right", valign: "middle" },
        });
        row.push({
          content: unitStr,
          styles: { halign: "left", valign: "middle" },
        });
        row.push({
          content: wInKgStr,
          styles: { halign: "right", valign: "middle" },
        });
        if (si === 0) {
          row.push({
            content:
              it.combinedTotalWeight > 0
                ? fmtWorkoutNum(it.combinedTotalWeight)
                : "",
            rowSpan: span,
            styles: { halign: "right", valign: "middle" },
          });
          row.push({
            content:
              it.combinedCostValue > 0
                ? fmtWorkoutNum(it.combinedCostValue)
                : "",
            rowSpan: span,
            styles: { halign: "right", valign: "middle" },
          });
          row.push({
            content:
              it.combinedTotalCost > 0
                ? fmtWorkoutNum(it.combinedTotalCost)
                : "",
            rowSpan: span,
            styles: { halign: "right", valign: "middle" },
          });
        }
        body.push(row);
      });
      return;
    }

    sizes.forEach((s, si) => {
      const qtyStr =
        s.effectiveQty > 0 || (s.qty !== "" && s.qty != null)
          ? fmtWorkoutNum(s.effectiveQty)
          : "";
      const unitStr = qtyStr ? up(s.unit || "") : "";
      const wInKgStr = s.hasWeight ? fmtWorkoutNum(s.weightPerUnit) : "";
      const totalWStr = s.hasWeight ? fmtWorkoutNum(s.totalWeight) : "";
      const costStr = s.effectiveCost > 0 ? fmtWorkoutNum(s.effectiveCost) : "";
      const totalCostStr = s.totalCost > 0 ? fmtWorkoutNum(s.totalCost) : "";

      const row = [];
      if (si === 0) {
        row.push({
          content: slNo,
          rowSpan: span,
          styles: { halign: "center", valign: "middle" },
        });
        row.push({
          content: up(it.description),
          rowSpan: span,
          styles: { halign: "left", valign: "middle" },
        });
      }
      row.push({
        content: up(s.size || ""),
        styles: { halign: "left", valign: "middle" },
      });
      row.push({
        content: qtyStr,
        styles: { halign: "right", valign: "middle" },
      });
      row.push({
        content: unitStr,
        styles: { halign: "left", valign: "middle" },
      });
      row.push({
        content: wInKgStr,
        styles: { halign: "right", valign: "middle" },
      });
      row.push({
        content: totalWStr,
        styles: { halign: "right", valign: "middle" },
      });
      row.push({
        content: costStr,
        styles: { halign: "right", valign: "middle" },
      });
      row.push({
        content: totalCostStr,
        styles: { halign: "right", valign: "middle" },
      });
      body.push(row);
    });
  });

  const footRow = (label, value) => [
    { content: "", styles: { halign: "center" } },
    {
      content: label,
      colSpan: 7,
      styles: { halign: "right", fontStyle: "bold" },
    },
    {
      content: fmtWorkoutNum(value),
      styles: { halign: "right", fontStyle: "bold" },
    },
  ];

  const foot = [
    footRow("SUB TOTAL COST", calc.subTotalCost),
    footRow(`PROFIT ${calc.profitPercent}%`, calc.profitAmount),
  ];
  if (w.gst) {
    foot.push(footRow(`GST ${gstPercent}%`, calc.gstAmount));
  }
  foot.push(footRow("GRAND TOTAL", calc.grandTotal));

  autoTable(pdf, {
    startY: y,
    head: [
      [
        { content: "SL NO", styles: { halign: "center", valign: "middle" } },
        {
          content: "DESCRIPTION",
          styles: { halign: "center", valign: "middle" },
        },
        { content: "SIZES", styles: { halign: "center", valign: "middle" } },
        {
          content: "QUANTITY",
          colSpan: 2,
          styles: { halign: "center", valign: "middle" },
        },
        {
          content: "WEIGHT\nIN KG",
          styles: { halign: "center", valign: "middle" },
        },
        {
          content: "TOTAL\nWEIGHT",
          styles: { halign: "center", valign: "middle" },
        },
        { content: "COST", styles: { halign: "center", valign: "middle" } },
        {
          content: "TOTAL COST",
          styles: { halign: "center", valign: "middle" },
        },
      ],
    ],
    body,
    foot,
    showFoot: "lastPage",
    theme: "grid",
    styles: {
      font: "helvetica",
      fontSize: 8.5,
      cellPadding: 1.5,
      textColor: [15, 23, 42],
      lineColor: borderColor,
      lineWidth: 0.25,
      fillColor: [255, 255, 255],
      overflow: "linebreak",
    },
    headStyles: {
      fillColor: [255, 255, 255],
      textColor: [15, 23, 42],
      fontStyle: "bold",
      fontSize: 8.5,
      halign: "center",
      valign: "middle",
      lineColor: borderColor,
      lineWidth: 0.25,
    },
    footStyles: {
      fillColor: [255, 255, 255],
      textColor: [15, 23, 42],
      fontStyle: "bold",
      fontSize: 8.5,
      lineColor: borderColor,
      lineWidth: 0.25,
    },
    columnStyles: {
      0: { cellWidth: 12, halign: "center" },
      1: { cellWidth: 40, halign: "left" },
      2: { cellWidth: 28, halign: "left" },
      3: { cellWidth: 15, halign: "right" },
      4: { cellWidth: 12, halign: "left" },
      5: { cellWidth: 18, halign: "right" },
      6: { cellWidth: 20, halign: "right" },
      7: { cellWidth: 17, halign: "right" },
      8: { cellWidth: 24, halign: "right" },
    },
    margin: { left: MARGIN, right: MARGIN },
  });

  y = pdf.lastAutoTable.finalY + 7;

  // ---------- Extra Items Below Table (e.g. 1 OLD STRUCTURE REMOVING  65000) ----------
  const extras = (w.extraItems || []).filter(
    (ex) => (ex.description || "").trim() || Number(ex.amount) > 0,
  );
  if (extras.length > 0) {
    pdf.setFont("helvetica", "normal");
    pdf.setFontSize(9);
    pdf.setTextColor(15, 23, 42);
    extras.forEach((ex, i) => {
      if (y > 276) {
        pdf.addPage();
        y = 20;
      }
      const desc = `${i + 1}   ${up(ex.description || "")}`;
      pdf.text(desc, MARGIN + 6, y);
      if (ex.amount !== "" && ex.amount != null && Number(ex.amount) > 0) {
        pdf.text(fmtWorkoutNum(ex.amount), MARGIN + 96, y, { align: "right" });
      }
      y += 5;
    });
  }

  if (company.showJurisdiction !== false && company.jurisdiction) {
    drawFooterNote(pdf, 289, up(company.jurisdiction));
  }

  drawWatermarkAllPages(pdf);
  return pdf;
}
