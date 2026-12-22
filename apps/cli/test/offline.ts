/** Loaded before the command line starts: answers its requests from a recorded read instead of the network. */
import { loadRead, replay } from '../../../packages/analyzer/test/replay.ts';

const read = loadRead(process.env.KEYHOLDER_TEST_READ!);
Date.now = () => read.recordedAt;
globalThis.fetch = replay(read);
