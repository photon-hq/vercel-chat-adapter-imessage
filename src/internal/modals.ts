import type { ModalPollMeta } from "../types";

const DEFAULT_MAX_MODALS = 512;

export interface ResolvedVote {
  meta: ModalPollMeta;
  value: string;
}

/**
 * Tracks Chat SDK modals that were rendered as iMessage native polls and maps
 * inbound votes back to them.
 *
 * Native votes carry the poll message GUID, which is the modal's `viewId`, and
 * no title. Votes without a GUID fall back to `${chatGuid}::${pollTitle}`. The
 * Chat SDK option `value` is recovered from the stored option list.
 *
 * Entries are retained (not deleted on the first vote) so multi-participant
 * polls keep resolving, and bounded with FIFO eviction so the map cannot grow
 * without bound over the adapter's lifetime.
 */
export class ModalPollRegistry {
  private readonly byTitle = new Map<string, ModalPollMeta>();
  private readonly byViewId = new Map<string, ModalPollMeta>();
  private readonly maxEntries: number;

  constructor(maxEntries = DEFAULT_MAX_MODALS) {
    this.maxEntries = maxEntries;
  }

  register(chatGuid: string, title: string, meta: ModalPollMeta): void {
    this.remember(this.byTitle, titleKey(chatGuid, title), meta);
    this.remember(this.byViewId, meta.viewId, meta);
  }

  resolveVote(
    chatGuid: string,
    poll: { pollMessageGuid?: string; title?: string },
    optionTitle: string
  ): ResolvedVote | undefined {
    const meta = this.findPoll(chatGuid, poll);
    if (!meta) {
      return;
    }
    const option = meta.options.find((o) => o.label === optionTitle);
    if (!option) {
      // Unknown option label — don't fabricate an unregistered submit value.
      return;
    }
    return { meta, value: option.value };
  }

  private remember(
    polls: Map<string, ModalPollMeta>,
    key: string,
    meta: ModalPollMeta
  ): void {
    // Re-registering moves the key to the most-recent position.
    polls.delete(key);
    polls.set(key, meta);
    if (polls.size > this.maxEntries) {
      const oldest = polls.keys().next().value;
      if (oldest !== undefined) {
        polls.delete(oldest);
      }
    }
  }

  private findPoll(
    chatGuid: string,
    poll: { pollMessageGuid?: string; title?: string }
  ): ModalPollMeta | undefined {
    if (poll.pollMessageGuid) {
      return this.byViewId.get(poll.pollMessageGuid);
    }
    return poll.title
      ? this.byTitle.get(titleKey(chatGuid, poll.title))
      : undefined;
  }
}

function titleKey(chatGuid: string, title: string): string {
  return `${chatGuid}::${title}`;
}
