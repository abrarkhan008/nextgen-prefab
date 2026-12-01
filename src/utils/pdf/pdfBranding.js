import { PAGE_WIDTH, MARGIN, CONTENT_WIDTH } from "./common";
import watermarkImage from "../../assets/watermark-logo.png";
import { SIGNATURE_DATA_URL } from "../assets";

export function drawLogo(pdf, company) {
  const logo = company?.logoDataUrl;

  if (!logo) {
    console.log("Company logo is missing");
    return;
  }

  try {
    // Logo on the LEFT side
    pdf.addImage(logo, "PNG", MARGIN, 6, 40, 26);
  } catch (e) {
    console.error("Logo error:", e);
  }
}

export function drawSignatureStamp(pdf, sigY, company, opts = {}) {
  const signature = company?.signatureDataUrl || SIGNATURE_DATA_URL;

  if (!signature) return;

  const w = opts.width || 80;
  const h = opts.height || w * (169 / 550);

  const rightBlockCenterX = opts.centerX ?? MARGIN + (CONTENT_WIDTH * 3) / 4;

  const x = rightBlockCenterX - w / 2;
  const y = sigY - h - 3;

  try {
    pdf.addImage(signature, "PNG", x, y, w, h, undefined, "FAST");
  } catch (e) {
    console.warn("drawSignatureStamp failed:", e);
  }
}

let cachedProps = null;

export function drawWatermark(pdf) {
  try {
    // Read the image size only once, not on every page
    if (!cachedProps) cachedProps = pdf.getImageProperties(watermarkImage);
    const props = cachedProps;

    const imageWidth = props.width;
    const imageHeight = props.height;

    // Maximum watermark size on A4
    const maxWidth = 180;
    const maxHeight = 180;

    // Keep the original image ratio
    const ratio = imageHeight / imageWidth;

    let w = maxWidth;
    let h = w * ratio;

    // If height is too large, calculate from height instead
    if (h > maxHeight) {
      h = maxHeight;
      w = h / ratio;
    }

    // Center the watermark on A4
    const x = (PAGE_WIDTH - w) / 2;
    const y = (297 - h) / 2;

    pdf.saveGraphicsState();

    pdf.setGState(
      new pdf.GState({
        opacity: 0.08,
      }),
    );

    pdf.addImage(watermarkImage, "PNG", x, y, w, h, undefined, "FAST");

    pdf.restoreGraphicsState();
  } catch (e) {
    console.warn("Watermark error:", e);
  }
}
// Draws the watermark on top of every page (after all tables/boxes are drawn)
export function drawWatermarkAllPages(pdf) {
  const total = pdf.getNumberOfPages();
  for (let i = 1; i <= total; i++) {
    pdf.setPage(i);
    drawWatermark(pdf);
  }
  pdf.setPage(total);
}
