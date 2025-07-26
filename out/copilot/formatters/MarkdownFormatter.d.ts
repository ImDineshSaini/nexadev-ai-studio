export declare class MarkdownFormatter {
    static formatIssuesList(issues: Array<{
        key: string;
        title: string;
        status: string;
        assignee?: string;
        updated: string;
        url: string;
        priority?: string;
    }>, searchTerm: string, serviceName: string): string;
    static formatProjectsList(projects: Array<{
        name: string;
        description?: string;
        url: string;
        language?: string;
        stars?: number;
        lastActivity: string;
    }>, searchTerm: string, serviceName: string): string;
    static formatPagesList(pages: Array<{
        title: string;
        url: string;
        space?: string;
        type: string;
        lastModified: string;
    }>, searchTerm: string, spaceName?: string): string;
    static formatDetailedIssue(issue: {
        key: string;
        title: string;
        description?: string;
        status: string;
        priority?: string;
        assignee?: string;
        reporter?: string;
        project?: string;
        created: string;
        updated: string;
        url: string;
        labels?: string[];
        components?: string[];
    }): string;
    static formatDetailedPage(page: {
        title: string;
        content: string;
        space?: string;
        type: string;
        version?: number;
        lastModified: string;
        url: string;
    }): string;
    static formatTable(headers: string[], rows: string[][], maxCellWidth?: number): string;
    static formatCodeBlock(content: string, language?: string): string;
    static formatQuote(content: string): string;
    static formatCollapsibleSection(title: string, content: string): string;
    static formatWarning(message: string): string;
    static formatError(message: string, details?: string): string;
    static formatSuccess(message: string): string;
    static formatInfo(message: string): string;
    static formatBadge(text: string, color?: 'green' | 'blue' | 'orange' | 'red' | 'gray'): string;
}
//# sourceMappingURL=MarkdownFormatter.d.ts.map