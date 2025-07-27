export interface PostgreSQLQueryResult {
    rows: any[];
    rowCount: number;
    command: string;
    fields: PostgreSQLField[];
    executionTime: number;
}
export interface PostgreSQLField {
    name: string;
    dataTypeID: number;
    format: string;
}
export interface PostgreSQLTableInfo {
    name: string;
    type: string;
    schema: string;
    size?: string;
    comment?: string;
}
export interface PostgreSQLColumnInfo {
    name: string;
    dataType: string;
    nullable: boolean;
    defaultValue?: string;
    maxLength?: number;
    precision?: number;
    scale?: number;
    isPrimaryKey: boolean;
    isForeignKey: boolean;
    isUnique: boolean;
}
export interface PostgreSQLSchemaInfo {
    tableName: string;
    schema: string;
    columns: PostgreSQLColumnInfo[];
}
//# sourceMappingURL=PostgreSQLTypes.d.ts.map