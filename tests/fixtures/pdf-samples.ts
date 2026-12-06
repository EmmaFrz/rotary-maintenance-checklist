import { crc32, deflateSync } from "node:zlib";
import { FORM_FIELDS, type FormData } from "@/lib/form-schema";

/** A typical filled-in report. */
export const SAMPLE_FORM: FormData = {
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
  motorAmpL1: "52.1 A",
  motorAmpL2: "51.8 A",
  motorAmpL3: "52.4 A",
  coolantType: "Roto-Inject Fluid",
  dewpoint: "38 °F",
  blowOutCondenserCoils: "Yes",
  dryerDrain: "OK",
  inlineFilterConditions: "Good",
  inlineFilterDrain: "OK",
  comments:
    "Unit running normally. Replaced inlet air filter and checked all belts.\nRecommend separator change at next visit.",
  inspectedBy: "John Smith",
};

const FILLER =
  "Lorem ipsum dolor sit amet, consectetur adipiscing elit, sed do eiusmod tempor incididunt ut labore et dolore magna aliqua. ";

/** Every field at its maximum length (SPEC 10.4 sample-max). */
export function maxLengthForm(): FormData {
  return Object.fromEntries(
    FORM_FIELDS.map((f) => {
      if (f.type === "date") return [f.id, "2026-12-31"];
      if (f.type === "number") return [f.id, "999.99"];
      return [
        f.id,
        FILLER.repeat(Math.ceil(f.max / FILLER.length))
          .slice(0, f.max)
          .trimEnd()
          .padEnd(f.max, "x"),
      ];
    }),
  ) as FormData;
}

/** A transparent PNG with a black handwritten-like stroke, like the signature pad exports. */
export function signaturePng(width = 600, height = 180, phase = 0): Uint8Array {
  const rgba = Buffer.alloc(width * height * 4);
  for (let x = 20; x < width - 20; x++) {
    const cy = height / 2 + Math.sin(x / 25 + phase) * (height / 3.5) * Math.cos(x / 90);
    for (let dy = -2; dy <= 2; dy++) {
      const y = Math.round(cy + dy);
      if (y >= 0 && y < height) rgba.writeUInt32BE(0x000000ff, (y * width + x) * 4);
    }
  }
  const raw = Buffer.alloc((width * 4 + 1) * height);
  for (let y = 0; y < height; y++)
    rgba.copy(raw, y * (width * 4 + 1) + 1, y * width * 4, (y + 1) * width * 4);

  const chunk = (type: string, data: Buffer) => {
    const len = Buffer.alloc(4);
    len.writeUInt32BE(data.length);
    const body = Buffer.concat([Buffer.from(type, "ascii"), data]);
    const crc = Buffer.alloc(4);
    crc.writeUInt32BE(crc32(body));
    return Buffer.concat([len, body, crc]);
  };
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr.set([8, 6, 0, 0, 0], 8); // 8-bit RGBA
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk("IHDR", ihdr),
    chunk("IDAT", deflateSync(raw)),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}
