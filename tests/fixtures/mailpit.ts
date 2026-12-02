// Reads the local Mailpit inbox (docker-compose) through its HTTP API.

const API = "http://localhost:8025/api/v1";

interface Address {
  Name: string;
  Address: string;
}

export interface MailpitMessage {
  ID: string;
  From: Address;
  To: Address[];
  Cc: Address[];
  ReplyTo: Address[];
  Subject: string;
  Text: string;
  HTML: string;
  Attachments: { FileName: string; ContentType: string; PartID: string; Size: number }[];
}

export async function clearMailbox() {
  await fetch(`${API}/messages`, { method: "DELETE" });
}

/** Waits until the inbox holds `count` messages and returns them in full, newest first. */
export async function waitForMessages(
  count: number,
  timeoutMs = 10_000,
): Promise<MailpitMessage[]> {
  const deadline = Date.now() + timeoutMs;
  for (;;) {
    const list = (await (await fetch(`${API}/messages`)).json()) as { messages: { ID: string }[] };
    if (list.messages.length >= count) {
      return Promise.all(
        list.messages.map(async (m) => (await fetch(`${API}/message/${m.ID}`)).json()),
      );
    }
    if (Date.now() > deadline)
      throw new Error(`Expected ${count} emails, got ${list.messages.length}`);
    await new Promise((r) => setTimeout(r, 200));
  }
}

/** Waits for `count` emails addressed to `address` and returns them in full, newest first. */
export async function waitForMessagesTo(
  address: string,
  count = 1,
  timeoutMs = 15_000,
): Promise<MailpitMessage[]> {
  const deadline = Date.now() + timeoutMs;
  for (;;) {
    const query = encodeURIComponent(`to:"${address}"`);
    const found = (await (await fetch(`${API}/search?query=${query}`)).json()) as {
      messages: { ID: string }[];
    };
    if (found.messages.length >= count) {
      return Promise.all(
        found.messages.map(async (m) => (await fetch(`${API}/message/${m.ID}`)).json()),
      );
    }
    if (Date.now() > deadline) {
      throw new Error(`Expected ${count} emails to ${address}, got ${found.messages.length}`);
    }
    await new Promise((r) => setTimeout(r, 250));
  }
}

export async function messageCount(): Promise<number> {
  const list = (await (await fetch(`${API}/messages`)).json()) as { messages: unknown[] };
  return list.messages.length;
}

export async function downloadAttachment(message: MailpitMessage, index = 0): Promise<Buffer> {
  const part = message.Attachments[index].PartID;
  return Buffer.from(
    await (await fetch(`${API}/message/${message.ID}/part/${part}`)).arrayBuffer(),
  );
}
