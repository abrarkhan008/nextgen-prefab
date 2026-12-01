import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";
import {
  PAGE_WIDTH,
  MARGIN,
  CONTENT_WIDTH,
  drawCompanyHeader,
  drawFooterNote,
  fmtMoney,
  fmtDate,
  up,
} from "./common";
import { sumItems, roundTotal, gstSummary } from "../calc";
import { drawWatermarkAllPages, drawSignatureStamp } from "./pdfBranding";

const PAGE_BOTTOM = 285;
const SIGN_BLOCK_NEEDED = 45;

export function generateEstimationPdf(doc_, company) {
  const pdf = new jsPDF({ unit: "mm", format: "a4" });
  const isQuote = doc_.docKind === "quotation";
  const noLabel = isQuote ? "QUT NO" : "EST NO";

  const unitLine =
    company.showUnitLine !== false ? company.unitLineText || "" : "";
  let y = drawCompanyHeader(
    pdf,
    company,
    isQuote ? "QUOTATION" : "ESTIMATION",
    unitLine || undefined,
  );

  const ensureSpace = (needed) => {
    if (y + needed > PAGE_BOTTOM) {
      pdf.addPage();
      y = 20;
    }
  };

  const gstPct =
    (Number(company.cgstPercent) || 0) + (Number(company.sgstPercent) || 0);

  // ---------- TO / number / date ----------
  pdf.setFont("helvetica", "normal");
  pdf.setFontSize(9.5);
  pdf.setTextColor(20, 30, 40);
  pdf.text("TO.", MARGIN, y);
  pdf.text(`${noLabel} : ${up(doc_.docNo)}`, PAGE_WIDTH - MARGIN, y, {
    align: "right",
  });
  y += 5;

  pdf.setFont("helvetica", "bold");
  pdf.text(up(doc_.client?.name), MARGIN, y);
  pdf.setFont("helvetica", "normal");
  pdf.text(`DATE : ${fmtDate(doc_.date)}`, PAGE_WIDTH - MARGIN, y, {
    align: "right",
  });
  y += 5;

  // address: keeps Enter-key line breaks and wraps long lines
  if (doc_.client?.address?.trim()) {
    const addrLines = up(doc_.client.address)
      .split("\n")
      .flatMap((l) => pdf.splitTextToSize(l.trim() || " ", 125));
    pdf.text(addrLines, MARGIN, y);
    y += addrLines.length * 4.6;
  }
  // GST goes LAST, after the address
  if (doc_.client?.showGstin && doc_.client?.gstin?.trim()) {
    pdf.text(`GSTIN : ${up(doc_.client.gstin)}`, MARGIN, y);
    y += 5;
  }
  y += 4;

  // ---------- one table ----------
  const drawTable = (items, designNote, heading) => {
    items = items || [];
    if (heading?.trim()) {
      ensureSpace(20);
      pdf.setFont("helvetica", "bold");
      pdf.setFontSize(10);
      pdf.setTextColor(20, 30, 40);
      pdf.text(up(heading), MARGIN, y);
      y += 3;
    }
    const g = gstSummary(items, company.cgstPercent, company.sgstPercent);
    const total = doc_.applyGst ? g.grandTotal : roundTotal(sumItems(items));

    // design note = plain (no border, no fill)
    const noteCell = (rows) => ({
      content: up(designNote),
      colSpan: 2,
      rowSpan: rows,
      styles: {
        fillColor: false,
        lineWidth: 0,
        fontStyle: "normal",
        halign: "left",
        valign: "top",
      },
    });
    const label = (t) => ({
      content: t,
      colSpan: 3,
      styles: { halign: "right" },
    });
    const amt = (v) => ({ content: fmtMoney(v), styles: { halign: "right" } });

    const foot = doc_.applyGst
      ? [
          [noteCell(4), label("SUB TOTAL"), amt(g.subTotal)],
          [label(`GST ${gstPct}%`), amt(g.cgst + g.sgst)],
          [label("R OFF (+/-)"), amt(g.roundOff)],
          [label("GRAND TOTAL"), amt(total)],
        ]
      : [[noteCell(1), label("TOTAL"), amt(total)]];

    autoTable(pdf, {
      startY: y,
      head: [
        [
          "SL NO",
          "CATEGORY (WITH MATERIAL)",
          "QTY (APROX)",
          "UNIT",
          "RATE",
          "AMOUNT",
        ],
      ],
      body: items.map((it, idx) => [
        idx + 1,
        up(it.category),
        it.qty,
        up(it.unit),
        fmtMoney(it.rate),
        fmtMoney(it.amount),
      ]),
      foot,
      showFoot: "lastPage",
      theme: "grid",
      styles: {
        font: "helvetica",
        fontSize: 9,
        cellPadding: 2.5,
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
        minCellHeight: 8,
      },
      footStyles: {
        fillColor: [235, 239, 243],
        textColor: [20, 30, 40],
        fontStyle: "bold",
        lineColor: [150, 160, 170],
        lineWidth: 0.2,
      },
      columnStyles: {
        0: { cellWidth: 16, halign: "center" },
        1: { cellWidth: "auto" },
        2: { cellWidth: 22, halign: "center" },
        3: { cellWidth: 16, halign: "center" },
        4: { cellWidth: 26, halign: "right" },
        5: { cellWidth: 30, halign: "right" },
      },
      margin: { left: MARGIN, right: MARGIN },
    });
    y = pdf.lastAutoTable.finalY + 8;
  };

  drawTable(doc_.items, doc_.designNote, doc_.title);
  if (doc_.table2?.enabled) {
    ensureSpace(40);
    drawTable(doc_.table2.items, doc_.table2.designNote, doc_.table2.title);
  }

  // ---------- material used ----------
  if (doc_.materialUsed) {
    pdf.setFont("helvetica", "normal");
    pdf.setFontSize(9);
    const lines = pdf.splitTextToSize(up(doc_.materialUsed), CONTENT_WIDTH);
    ensureSpace(lines.length * 4.4 + 12);
    pdf.setFont("helvetica", "bold");
    pdf.setTextColor(200, 0, 0);
    pdf.text("MATERIAL USED :", MARGIN, y);
    y += 4.6;
    pdf.setFont("helvetica", "normal");
    pdf.setTextColor(20, 30, 40);
    pdf.text(lines, MARGIN, y);
    y += lines.length * 4.4 + 5;
  }

  // ---------- notes (with highlight) ----------
  ensureSpace(15);
  pdf.setFont("helvetica", "bold");
  pdf.setFontSize(9);
  pdf.setTextColor(20, 30, 40);
  pdf.text("NOTE:", MARGIN, y);
  y += 4.6;

  (doc_.notes || [])
    .map((n) => (typeof n === "string" ? { text: n, hl: false } : n))
    .filter((n) => (n.text || "").trim() !== "")
    .filter((n) => !(doc_.applyGst && /gst/i.test(n.text)))
    .forEach((n, i) => {
      const lines = pdf.splitTextToSize(
        up(`${i + 1}.${n.text}`),
        CONTENT_WIDTH - 2,
      );
      const h = lines.length * 4.4;
      ensureSpace(h + 1);
      if (n.hl) {
        pdf.setFillColor(255, 236, 130);
        pdf.rect(MARGIN - 1, y - 3.4, CONTENT_WIDTH + 2, h + 0.8, "F");
        pdf.setFont("helvetica", "bold");
      } else {
        pdf.setFont("helvetica", "normal");
      }
      pdf.setTextColor(20, 30, 40);
      pdf.text(lines, MARGIN, y);
      y += h;
    });
  y += 8;

  // ---------- bank details + signature ----------
  ensureSpace(SIGN_BLOCK_NEEDED);
  const sigY = Math.max(y + 30, 250);
  const bankX = MARGIN;
  let bankY = sigY - 22;

  pdf.setFont("helvetica", "bold");
  pdf.setFontSize(9);
  pdf.setTextColor(20, 30, 40);
  pdf.text("COMPANY BANK DETAILS:", bankX, bankY);
  bankY += 5;
  pdf.setFont("helvetica", "normal");
  pdf.setFontSize(8.5);
  pdf.text(`BANK NAME : ${up(company.bankName)}`, bankX, bankY);
  bankY += 4.5;
  pdf.text(`ACCOUNT NO : ${up(company.bankAccountNo)}`, bankX, bankY);
  bankY += 4.5;
  pdf.text(`BRANCH / IFSC CODE : ${up(company.bankIfsc)}`, bankX, bankY);

  pdf.setFont("helvetica", "bold");
  pdf.setFontSize(9);
  pdf.text(
    `FOR ${up(company.name || "NextGen Prefab")}`,
    PAGE_WIDTH - MARGIN,
    sigY,
    { align: "right" },
  );
  drawSignatureStamp(pdf, sigY, company, {
    centerX: PAGE_WIDTH - MARGIN - 30,
    width: 55,
  });

  if (company.showJurisdiction !== false) {
    drawFooterNote(pdf, 289, up(company.jurisdiction));
  }

  drawWatermarkAllPages(pdf);
  return pdf;
}
