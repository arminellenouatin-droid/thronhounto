import crypto from "crypto";

/**
 * Générateur pur Node.js de jetons Agora RTC AccessToken (version 006)
 * Conforme au protocole officiel Agora RtcTokenBuilder sans dépendance externe.
 */

const VERSION = "006";

export const AGORA_ROLE_PUBLISHER = 1;
export const AGORA_ROLE_SUBSCRIBER = 2;

const PRIVILEGE_JOIN_CHANNEL = 1;
const PRIVILEGE_PUBLISH_AUDIO = 2;
const PRIVILEGE_PUBLISH_VIDEO = 3;
const PRIVILEGE_PUBLISH_DATA = 4;

function crc32(str: string): number {
  const buf = Buffer.from(str, "utf8");
  let crc = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    crc ^= buf[i];
    for (let j = 0; j < 8; j++) {
      crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0);
    }
  }
  return (crc ^ 0xffffffff) >>> 0;
}

class ByteBuf {
  private chunks: Buffer[] = [];

  putUint16(v: number) {
    const b = Buffer.alloc(2);
    b.writeUInt16LE(v & 0xffff, 0);
    this.chunks.push(b);
    return this;
  }

  putUint32(v: number) {
    const b = Buffer.alloc(4);
    b.writeUInt32LE(v >>> 0, 0);
    this.chunks.push(b);
    return this;
  }

  putBytes(bytes: Buffer) {
    this.putUint16(bytes.length);
    this.chunks.push(bytes);
    return this;
  }

  putTreeMapUInt32(map: Map<number, number>) {
    this.putUint16(map.size);
    const sortedKeys = Array.from(map.keys()).sort((a, b) => a - b);
    for (const k of sortedKeys) {
      this.putUint16(k);
      this.putUint32(map.get(k) || 0);
    }
    return this;
  }

  pack(): Buffer {
    return Buffer.concat(this.chunks);
  }
}

export function buildAgoraRtcToken({
  appId,
  appCertificate,
  channelName,
  uid,
  role,
  expireSeconds = 3600,
}: {
  appId: string;
  appCertificate: string;
  channelName: string;
  uid: string | number;
  role: number;
  expireSeconds?: number;
}): string {
  const now = Math.floor(Date.now() / 1000);
  const privilegeExpiredTs = now + expireSeconds;
  const uidStr = uid === 0 || uid === "0" ? "" : String(uid);

  const salt = crypto.randomBytes(4).readUInt32LE(0);
  const ts = now + 24 * 3600;

  const privileges = new Map<number, number>();
  privileges.set(PRIVILEGE_JOIN_CHANNEL, privilegeExpiredTs);
  if (role === AGORA_ROLE_PUBLISHER) {
    privileges.set(PRIVILEGE_PUBLISH_AUDIO, privilegeExpiredTs);
    privileges.set(PRIVILEGE_PUBLISH_VIDEO, privilegeExpiredTs);
    privileges.set(PRIVILEGE_PUBLISH_DATA, privilegeExpiredTs);
  }

  const msgBuf = new ByteBuf()
    .putUint32(salt)
    .putUint32(ts)
    .putTreeMapUInt32(privileges)
    .pack();

  const toSign = Buffer.concat([
    Buffer.from(appId, "utf8"),
    Buffer.from(channelName, "utf8"),
    Buffer.from(uidStr, "utf8"),
    msgBuf,
  ]);

  const signature = crypto
    .createHmac("sha256", Buffer.from(appCertificate, "utf8"))
    .update(toSign)
    .digest();

  const crcChannel = crc32(channelName);
  const crcUid = crc32(uidStr);

  const content = new ByteBuf()
    .putBytes(signature)
    .putUint32(crcChannel)
    .putUint32(crcUid)
    .putBytes(msgBuf)
    .pack();

  return `${VERSION}${appId}${content.toString("base64")}`;
}
