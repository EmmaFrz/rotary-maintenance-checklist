import { mkdirSync, writeFileSync } from "node:fs";
import { generateReportPdf } from "@/lib/pdf/generate";
import { SAMPLE_FORM, maxLengthForm, signaturePng } from "../tests/fixtures/pdf-samples";

// Writes PDFs to tmp/ for a visual review against the paper form (SPEC 10.4).

async function main() {
  mkdirSync("tmp", { recursive: true });
  const signatures = {
    inspectorSignature: signaturePng(),
    customerSignature: signaturePng(500, 200, 2),
  };
  writeFileSync(
    "tmp/sample.pdf",
    await generateReportPdf({ formNumber: 291052, formData: SAMPLE_FORM, ...signatures }),
  );
  writeFileSync(
    "tmp/sample-max.pdf",
    await generateReportPdf({ formNumber: 9999999, formData: maxLengthForm(), ...signatures }),
  );
  console.log("Wrote tmp/sample.pdf and tmp/sample-max.pdf");
}

main();
