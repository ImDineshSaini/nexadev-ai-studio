export interface RedisKeyInfo {
    key: string;
    originalKey: string;
    type: string;
    ttl: number | null;
}
export interface RedisKeyValue {
    key: string;
    originalKey: string;
    type: string;
    value: any;
    ttl: number | null;
    exists: boolean;
}
export interface RedisStats {
    version: string;
    uptime: number;
    connectedClients: number;
    usedMemory: string;
    totalKeys: number;
    keyspaceHits: number;
    keyspaceMisses: number;
    role: string;
}
//# sourceMappingURL=RedisTypes.d.ts.map