export interface WireGuardOutbound {
  type: "wireguard";
  tag: string;
  server: string;
  server_port: number;
  local_address: string[];
  private_key: string;
  peer_public_key: string;
  pre_shared_key?: string;
  mtu?: number;
  reserved?: number[];
}

export interface OpenVpnSummary {
  protocol: "openvpn";
  remoteHost: string;
  remotePort: number;
  transport: string;
  dev: string;
  cipher?: string;
  hasInlineCerts: boolean;
  singBoxCompatible: false;
  note: string;
}

function splitHostPort(endpoint: string): { host: string; port: number } {
  const trimmed = endpoint.trim();
  const ipv6Match = trimmed.match(/^\[([^\]]+)\]:(\d+)$/);
  if (ipv6Match) {
    return { host: ipv6Match[1], port: Number(ipv6Match[2]) };
  }
  const idx = trimmed.lastIndexOf(":");
  if (idx <= 0) {
    throw new Error(`Invalid WireGuard Endpoint: "${endpoint}"`);
  }
  const host = trimmed.slice(0, idx).trim();
  const port = Number(trimmed.slice(idx + 1).trim());
  if (!host || !Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error(`Invalid WireGuard Endpoint port in "${endpoint}"`);
  }
  return { host, port };
}

/**
 * Convert a WireGuard `.conf` file into a sing-box WireGuard outbound object
 * compatible with Diehao's cross-platform sing-box proxy pool (Desktop + Android/iOS).
 */
export function parseWireGuardToSingBox(configText: string, tag = "wg-imported"): WireGuardOutbound {
  const text = String(configText ?? "").trim();
  if (!/\[Interface\]/i.test(text) || !/\[Peer\]/i.test(text)) {
    throw new Error("Invalid WireGuard (.conf): missing [Interface] or [Peer] section");
  }

  let section = "";
  const iface: Record<string, string> = {};
  const peer: Record<string, string> = {};

  for (const rawLine of text.split(/\r?\n/)) {
    const line = rawLine.replace(/#.*$/, "").trim();
    if (!line) continue;
    if (/^\[(.+)\]$/.test(line)) {
      section = line.slice(1, -1).trim().toLowerCase();
      continue;
    }
    const eq = line.indexOf("=");
    if (eq === -1) continue;
    const key = line.slice(0, eq).trim().toLowerCase();
    const val = line.slice(eq + 1).trim();
    if (section === "interface") iface[key] = val;
    if (section === "peer") peer[key] = val;
  }

  if (!iface.privatekey) {
    throw new Error("Invalid WireGuard (.conf): missing PrivateKey in [Interface]");
  }
  if (!peer.publickey) {
    throw new Error("Invalid WireGuard (.conf): missing PublicKey in [Peer]");
  }
  if (!peer.endpoint) {
    throw new Error("Invalid WireGuard (.conf): missing Endpoint in [Peer]");
  }

  const { host, port } = splitHostPort(peer.endpoint);
  const localAddress = (iface.address || "10.0.0.2/32")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);

  const outbound: WireGuardOutbound = {
    type: "wireguard",
    tag: tag.trim() || "wg-imported",
    server: host,
    server_port: port,
    local_address: localAddress,
    private_key: iface.privatekey,
    peer_public_key: peer.publickey,
  };

  if (peer.presharedkey) {
    outbound.pre_shared_key = peer.presharedkey;
  }
  if (iface.mtu) {
    const mtu = Number(iface.mtu);
    if (Number.isInteger(mtu) && mtu >= 576 && mtu <= 9000) {
      outbound.mtu = mtu;
    }
  }
  if (peer.reserved) {
    const nums = peer.reserved
      .split(",")
      .map((s) => Number(s.trim()))
      .filter((n) => Number.isInteger(n) && n >= 0 && n <= 255);
    if (nums.length === 3) {
      outbound.reserved = nums;
    }
  }

  return outbound;
}

/**
 * Validate and summarize an OpenVPN `.ovpn` profile.
 * Note: sing-box does not execute OpenVPN tunnels natively; OpenVPN profiles
 * must be imported into a dedicated OpenVPN client or system VPN profile.
 */
export function parseOpenVpnSummary(configText: string): OpenVpnSummary {
  const text = String(configText ?? "").trim();
  const remoteMatch = text.match(/^\s*remote\s+(\S+)(?:\s+(\d+))?(?:\s+(udp|tcp\S*))?/im);
  if (!remoteMatch) {
    throw new Error("Invalid OpenVPN (.ovpn): missing remote directive");
  }
  const protoMatch = text.match(/^\s*proto\s+(\S+)/im);
  const devMatch = text.match(/^\s*dev\s+(\S+)/im);
  const cipherMatch = text.match(/^\s*(?:data-ciphers|cipher)\s+(\S+)/im);
  const port = remoteMatch[2] ? Number(remoteMatch[2]) : 1194;
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error(`Invalid OpenVPN remote port: "${remoteMatch[2]}"`);
  }

  return {
    protocol: "openvpn",
    remoteHost: remoteMatch[1],
    remotePort: port,
    transport: (protoMatch?.[1] || remoteMatch[3] || "udp").toLowerCase(),
    dev: devMatch?.[1] || "tun",
    ...(cipherMatch ? { cipher: cipherMatch[1] } : {}),
    hasInlineCerts: /<ca>/i.test(text) || /<cert>/i.test(text),
    singBoxCompatible: false,
    note: "Validated OpenVPN profile. sing-box runs WireGuard natively; run OpenVPN profiles via OpenVPN Connect or system VPN.",
  };
}
