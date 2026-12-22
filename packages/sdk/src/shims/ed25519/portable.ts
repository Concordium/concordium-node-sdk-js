// Supply SHA-512 for hosts whose Web Crypto cannot digest Noble's ArrayBuffer.
import * as ed from '@noble/ed25519';
import { sha512 } from '@noble/hashes/sha512';

ed.etc.sha512Async = (...m) => Promise.resolve(sha512(ed.etc.concatBytes(...m)));

export * from '@noble/ed25519';
