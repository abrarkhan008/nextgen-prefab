import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";
import {
  PAGE_WIDTH,
  MARGIN,
  drawCompanyHeader,
  fmtMoney,
  fmtDate,
  up,
} from "./common";
import { rowCalc, rowLabel, CATEGORY_MAP, MODE } from "../materials";
import { drawWatermarkAllPages } from "./pdfBranding";

const detailOf = (r) => {
  const cat = CATEGORY_MAP[r.cat];
  if (!cat) return "";
  if (cat.mode === MODE.SECTION)
    return `${r.nos || 0} nos x ${r.len || 0} m @ ${r.kgm || 0} kg/m`;
  if (cat.mode === MODE.PLATE)
    return `${r.L || 0} x ${r.W || 0} x ${r.T || 0} mm, ${r.nos || 0} nos`;
  if (cat.mode === MODE.BOLT)
    return `M${r.dia || 0} x ${r.len || 0} mm, ${r.nos || 0} nos`;
  return `${r.nos || 0} ${r.unit || ""}`;
};

export function generateWorkoutPdf(doc_, company, gstPercent = 18) {
  const pdf = new jsPDF({ unit: "mm", format: "a4" });
  const w = doc_.workout || { rows: [], profit: 0, gst: false };
  const rows = w.rows || [];
  const profit = Number(w.profit) || 0;

  let y = drawCompanyHeader(pdf, company, "WORKOUT SHEET");

  pdf.setFont("helvetica", "normal");
  pdf.setFontSize(9.5);
  pdf.setTextColor(20, 30, 40);
  pdf.text(`CLIENT : ${up(doc_.client?.name || "-")}`, MARGIN, y);
  pdf.text(`DATE : ${fmtDate(doc_.date)}`, PAGE_WIDTH - MARGIN, y, {
    align: "right",
  });
  y += 6;

  let cost = 0;
  const body = rows.map((r, i) => {
    const c = rowCalc(r);
    cost += c.amount;
    const perKg = CATEGORY_MAP[r.cat]?.mode !== MODE.UNIT;
    return [
      i + 1,
      up(rowLabel(r)),
      up(detailOf(r)),
      `${c.qty} ${up(c.unit)}`,
      fmtMoney(r.rate),
      fmtMoney(c.amount),
      perKg ? "" : "",
    ].slice(0, 6);
  });

  autoTable(pdf, {
    startY: y,
    head: [
      ["SL", "MATERIAL", "DETAILS", "QTY / WEIGHT", "COST RATE", "AMOUNT"],
    ],
    body,
    theme: "grid",
    styles: {
      font: "helvetica",
      fontSize: 8.5,
      cellPadding: 2,
      textColor: [20, 30, 40],
      lineColor: [150, 160, 170],
      lineWidth: 0.2,
      overflow: "linebreak",
    },
    headStyles: {
      fillColor: [226, 232, 240],
      textColor: 51,
      fontStyle: "bold",
      halign: "center",
    },
    columnStyles: {
      0: { cellWidth: 10, halign: "center" },
      1: { cellWidth: 52 },
      2: { cellWidth: "auto" },
      3: { cellWidth: 26, halign: "right" },
      4: { cellWidth: 22, halign: "right" },
      5: { cellWidth: 28, halign: "right" },
    },
    margin: { left: MARGIN, right: MARGIN },
  });
  y = pdf.lastAutoTable.finalY + 6;

  // totals box
  const profitAmt = (cost * profit) / 100;
  const sub = cost + profitAmt;
  const gstAmt = w.gst ? (sub * gstPercent) / 100 : 0;
  const total = sub + gstAmt;

  const line = (a, b, bold) => [
    { content: a, styles: { fontStyle: bold ? "bold" : "normal" } },
    {
      content: fmtMoney(b),
      styles: { halign: "right", fontStyle: bold ? "bold" : "normal" },
    },
  ];
  const totals = [
    line("MATERIAL COST", cost),
    line(`PROFIT ${profit}%`, profitAmt),
  ];
  if (w.gst) totals.push(line(`GST ${gstPercent}%`, gstAmt));
  totals.push(line("TOTAL", total, true));

  if (y > 250) {
    pdf.addPage();
    y = 20;
  }
  autoTable(pdf, {
    startY: y,
    body: totals,
    theme: "grid",
    styles: {
      font: "helvetica",
      fontSize: 9,
      cellPadding: 2.5,
      lineColor: [150, 160, 170],
      lineWidth: 0.2,
      textColor: [20, 30, 40],
    },
    columnStyles: { 0: { cellWidth: 45 }, 1: { cellWidth: 35 } },
    margin: { left: PAGE_WIDTH - MARGIN - 80, right: MARGIN },
  });

  drawWatermarkAllPages(pdf);
  return pdf;
}
