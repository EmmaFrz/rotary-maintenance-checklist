// Business constants shared by the browser and the server (SPEC 15.3).
// Values marked PROVISIONAL are pending client confirmation (SPEC 19).

export const OIL_FILTER_LIMIT_PSI = 25;
export const SEPARATOR_LIMIT_PSI = 9; // PROVISIONAL (P1): paper says "9-12"
export const SHOW_CHANGE_IN_PDF = false; // PROVISIONAL (P2)

export const RETENTION_DAYS = 90;

export const SESSION_HOURS = 24;
export const LOGIN_MAX_ATTEMPTS = 5;
export const LOGIN_LOCK_MINUTES = 15;

export const APP_TIMEZONE = "America/New_York";

export const COMPANY_NAME = "Compressed Air Equipment and Parts, Inc.";
export const COMPANY_CITY = "Boca Raton, FL";
export const COMPANY_PHONE = "561-213-7679";
export const COMPANY_WEBSITE = "www.caepinc.com";
export const COMPANY_CONTACT = `Ph. ${COMPANY_PHONE} · ${COMPANY_WEBSITE}`;
export const PDF_FOOTER = `By: Compressed Air Equipment and Parts Inc, Boca Raton Fl, ${COMPANY_CONTACT}`;

// PDF (SPEC 10)
export const PDF_VALUE_COLOR = "#1F3A93"; // PROVISIONAL: values in dark blue, like handwriting
export const PDF_NUMBER_COLOR = "#C00000"; // form number in red, as on paper
