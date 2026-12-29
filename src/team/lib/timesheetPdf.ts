import jsPDF from "jspdf";
import logoColor from "@/assets/logo-color.png";

/** Branded timesheet export. Logo only. No profile photo and no pay rate. */
export async function downloadTimesheet(opts: { entries: any[]; status?: string; name?: string }) {
  const doc = new jsPDF({ unit: "pt", format: "letter" });
  try {
    const res = await fetch(logoColor);
    const blob = await res.blob();
    const raw = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result || ""));
      reader.onerror = () => reject(reader.error);
      reader.readAsDataURL(blob);
    });
    doc.addImage(raw, "PNG", 40, 32, 36, 36);
  } catch { /* logo is optional if the image cannot load */ }
  doc.setFont("helvetica", "bold");
  doc.setFontSize(14);
  doc.text("RHOZELAND", 86, 48);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(10);
  doc.text("Timesheet", 86, 62);
  doc.text(opts.name || "Team member", 40, 88);
  doc.text(opts.status || "draft", 500, 88);
  let y = 112;
  doc.setFont("helvetica", "bold");
  doc.text("Work", 40, y);
  doc.text("Hours", 500, y);
  y += 16;
  doc.setFont("helvetica", "normal");
  (opts.entries || []).forEach((entry) => {
    const line = doc.splitTextToSize(entry.deliverable || "Work block", 430);
    doc.text(line, 40, y);
    doc.text(String(Number(entry.hours) || 0), 500, y);
    y += Math.max(16, line.length * 12);
  });
  doc.save("rhozeland-timesheet.pdf");
}
