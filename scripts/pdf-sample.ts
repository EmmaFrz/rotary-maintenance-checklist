import { mkdirSync, writeFileSync } from "node:fs";
import { generateReportPdf } from "@/lib/pdf/generate";
import type { FormData } from "@/lib/form-schema";

// Writes PDFs to tmp/ for a visual review against the paper form (SPEC 10.4).

const sample: FormData = {
  inspectionDate: "2026-12-02",
  customerName: "Sunshine Plastics LLC",
  customerAddress: "1200 NW 1st Avenue, Suite 4, Boca Raton, FL 33432",
  contactPerson: "María Gómez",
  brandModel: "Atlas Copco GA37",
  serialNo: "API123456",
  totalRunningHours: "23,415",
  pressOffLine: "125",
  pressOnLine: "110",
  airendDischargeTemp: "185 °F",
  oilFilterPressDrop: "12",
  separatorPressDrop: "6.5",
  inletAirFilter: "Replaced",
  coolantLevel: "OK",
  cleanScavengeOrificeScreen: "Done",
  roomAmbientTemp: "88 °F",
  motorGrease: "Done",
  cleanOilAirRadiator: "Done",
  powerInput: "460V 3PH",
  voltageFullLoad: "458 V",
  motorAmp: "52 A",
  coolantType: "Roto-Inject Fluid",
  dewpoint: "38 °F",
  blowOutCondenserCoils: "Yes",
  dryerDrain: "OK",
  inlineFilterConditions: "Good",
  inlineFilterDrain: "OK",
  comments:
    "Unit running normally. Replaced inlet air filter and checked all belts. Recommend separator change at next visit.",
  inspectedBy: "John Smith",
};

async function main() {
  mkdirSync("tmp", { recursive: true });
  writeFileSync(
    "tmp/sample.pdf",
    await generateReportPdf({ formNumber: 291052, formData: sample }),
  );
  console.log("Wrote tmp/sample.pdf");
}

main();
