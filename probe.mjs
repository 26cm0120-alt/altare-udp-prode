// Altare 外向きUDP 検証用プローブ（依存なし・Node標準のみ）
// 公開STUNサーバーへ STUN Binding Request（UDP）を送り、応答が返るかを確認する。
// 応答が返れば「外向きUDP＋NAT越え」が成立している＝Discordボイスも通る見込みが高い。
import dgram from 'node:dgram';
import crypto from 'node:crypto';

const SERVERS = [
  ['stun.l.google.com', 19302],
  ['stun1.l.google.com', 19302],
  ['stun.cloudflare.com', 3478],
  ['global.stun.twilio.com', 3478],
];

function stunProbe(host, port, timeoutMs = 4000) {
  return new Promise((resolve) => {
    const sock = dgram.createSocket('udp4');
    const txid = crypto.randomBytes(12);
    const msg = Buffer.alloc(20);
    msg.writeUInt16BE(0x0001, 0); // Binding Request
    msg.writeUInt16BE(0x0000, 2); // メッセージ長
    msg.writeUInt32BE(0x2112a442, 4); // マジッククッキー
    txid.copy(msg, 8);
    const timer = setTimeout(() => {
      try { sock.close(); } catch {}
      resolve({ host, port, ok: false, why: 'timeout（応答なし）' });
    }, timeoutMs);
    sock.on('message', (resp) => {
      clearTimeout(timer);
      const type = resp.readUInt16BE(0);
      try { sock.close(); } catch {}
      resolve({ host, port, ok: type === 0x0101, why: `応答タイプ 0x${type.toString(16)}` });
    });
    sock.on('error', (e) => {
      clearTimeout(timer);
      resolve({ host, port, ok: false, why: String(e) });
    });
    sock.send(msg, port, host, (e) => {
      if (e) {
        clearTimeout(timer);
        resolve({ host, port, ok: false, why: String(e) });
      }
    });
  });
}

async function run() {
  console.log(`[probe] ${new Date().toISOString()} STUNプローブ開始`);
  for (const [h, p] of SERVERS) {
    const r = await stunProbe(h, p);
    console.log(`[probe] ${r.host}:${r.port} -> ${r.ok ? 'RESPONSE OK（外向きUDPが通る）' : 'FAIL: ' + r.why}`);
  }
  console.log('[probe] 完了');
}

await run();
setInterval(run, 5 * 60 * 1000);
