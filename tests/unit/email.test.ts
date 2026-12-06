import { beforeEach, describe, expect, it } from "vitest";
import { describeEmailError, sendReportEmail } from "@/lib/email/send";
import { buildReportEmail } from "@/lib/email/template";
import { clearMailbox, downloadAttachment, waitForMessages } from "../fixtures/mailpit";

const report = {
  formNumber: 291052,
  formData: {
    customerName: "Sunshine Plastics LLC",
    inspectionDate: "2026-12-02",
    brandModel: "Atlas Copco GA37",
    serialNo: "API123456",
  },
  customerEmail: "customer@example.com",
  pdf: new TextEncoder().encode("%PDF-1.7 fake report"),
};

describe("buildReportEmail", () => {
  it("builds the SPEC 11 subject and body", () => {
    const { subject, text, html } = buildReportEmail({ formNumber: 7, ...report.formData });
    expect(subject).toBe("Maintenance Checklist #7 – Sunshine Plastics LLC");
    expect(text).toBe(
      [
        "Hello,",
        "",
        "Please find attached the maintenance checklist for the inspection performed on 12/02/2026",
        "(Atlas Copco GA37, S/N API123456).",
        "",
        "If you have any questions, reply to this email or call us at 561-213-7679.",
        "",
        "Thank you,",
        "Compressed Air Equipment and Parts, Inc.",
        "Boca Raton, FL",
      ].join("\n"),
    );
    expect(html).toContain("12/02/2026");
    expect(html).toContain("Atlas Copco GA37, S/N API123456");
  });

  it("escapes HTML in values", () => {
    const { html } = buildReportEmail({
      formNumber: 1,
      ...report.formData,
      brandModel: "<b>x</b>",
    });
    expect(html).not.toContain("<b>x</b>");
    expect(html).toContain("&#60;b&#62;x&#60;/b&#62;");
  });
});

describe("sendReportEmail (Mailpit)", () => {
  beforeEach(clearMailbox);

  it("sends to the customer, copies the company and attaches only the PDF", async () => {
    await sendReportEmail(report);
    const [message] = await waitForMessages(1);

    expect(message.From).toEqual({
      Name: "Compressed Air Equipment and Parts",
      Address: "service@example.com",
    });
    expect(message.To.map((a) => a.Address)).toEqual(["customer@example.com"]);
    expect(message.Cc.map((a) => a.Address)).toEqual(["service@example.com"]);
    expect(message.ReplyTo.map((a) => a.Address)).toEqual(["service@example.com"]);
    expect(message.Subject).toBe("Maintenance Checklist #291052 – Sunshine Plastics LLC");
    expect(message.Text).toContain(
      "Please find attached the maintenance checklist for the inspection performed on 12/02/2026",
    );
    expect(message.HTML).toContain("Thank you,");

    expect(message.Attachments).toHaveLength(1);
    expect(message.Attachments[0].FileName).toBe("Maintenance-Checklist-291052.pdf");
    expect(message.Attachments[0].ContentType).toBe("application/pdf");
    expect((await downloadAttachment(message)).toString()).toBe("%PDF-1.7 fake report");
  });
});

describe("describeEmailError", () => {
  it("keeps only technical codes, never the message text", () => {
    const error = Object.assign(new Error("550 customer@example.com mailbox unavailable"), {
      code: "EENVELOPE",
      responseCode: 550,
      command: "RCPT TO",
    });
    expect(describeEmailError(error)).toBe("EENVELOPE SMTP 550 RCPT TO");
    expect(describeEmailError(new Error("boom"))).toBe("Unknown error");
  });
});
