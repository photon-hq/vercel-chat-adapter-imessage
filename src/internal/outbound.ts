import {
  attachment,
  type ContentBuilder,
  type ContentInput,
  type SendOptions,
  type Message as SpectrumMessage,
  type Space as SpectrumSpace,
} from "@spectrum-ts/core";
import type { FileUpload } from "chat";
import { lookup as lookupMimeType } from "mime-types";

/** Convert a Chat SDK file upload into a spectrum-ts attachment content builder. */
export async function fileToAttachment(
  file: FileUpload
): Promise<ContentBuilder> {
  const data = file.data;
  let buffer: Buffer;
  if (Buffer.isBuffer(data)) {
    buffer = data;
  } else if (data instanceof Blob) {
    buffer = Buffer.from(await data.arrayBuffer());
  } else {
    buffer = Buffer.from(data as ArrayBuffer);
  }

  const name = file.filename || "attachment";
  // Always resolve an explicit MIME type: spectrum's attachment() throws if it
  // can't infer one from `name` (no octet-stream fallback, and dotted-but-
  // unknown extensions still miss). Use the upload's type, else infer from the
  // extension, else a generic binary type.
  const mimeType =
    file.mimeType || lookupMimeType(name) || "application/octet-stream";

  return attachment(buffer, { name, mimeType });
}

export const sendContent = (
  space: SpectrumSpace,
  content: ContentInput,
  options?: SendOptions
): Promise<SpectrumMessage | undefined> =>
  options ? space.send(content, options) : space.send(content);

/** One key identifies one iMessage, so later parts need their own stable key. */
export const partSendOptions = (
  options: SendOptions | undefined,
  index: number
): SendOptions | undefined =>
  options?.clientMessageId && index > 0
    ? { ...options, clientMessageId: `${options.clientMessageId}:${index}` }
    : options;

export const isDuplicateMessageError = (error: unknown): boolean =>
  error instanceof Error &&
  (error as { code?: unknown }).code === "duplicateMessage";
