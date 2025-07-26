import { ToolHelpers } from '../utils/ToolHelpers';

export class MarkdownFormatter {
    
    static formatIssuesList(
        issues: Array<{
            key: string;
            title: string;
            status: string;
            assignee?: string;
            updated: string;
            url: string;
            priority?: string;
        }>,
        searchTerm: string,
        serviceName: string
    ): string {
        if (!issues || issues.length === 0) {
            return ToolHelpers.createNoResultsMessage(searchTerm, serviceName);
        }

        let result = `Found ${issues.length} ${serviceName.toLowerCase()} issue${issues.length === 1 ? '' : 's'} matching "${ToolHelpers.escapeMarkdown(searchTerm)}":\n\n`;
        
        for (const issue of issues) {
            const truncatedTitle = ToolHelpers.truncateText(issue.title, 100);
            result += `**${ToolHelpers.buildMarkdownLink(issue.key, issue.url)}**: ${ToolHelpers.escapeMarkdown(truncatedTitle)}\n`;
            result += `Status: ${issue.status}`;
            
            if (issue.assignee) {
                result += ` | Assignee: ${issue.assignee}`;
            }
            
            if (issue.priority) {
                result += ` | Priority: ${issue.priority}`;
            }
            
            result += ` | Updated: ${ToolHelpers.formatRelativeDate(issue.updated)}\n\n`;
        }

        return result.trim();
    }

    static formatProjectsList(
        projects: Array<{
            name: string;
            description?: string;
            url: string;
            language?: string;
            stars?: number;
            lastActivity: string;
        }>,
        searchTerm: string,
        serviceName: string
    ): string {
        if (!projects || projects.length === 0) {
            return ToolHelpers.createNoResultsMessage(searchTerm, serviceName);
        }

        let result = `Found ${projects.length} ${serviceName.toLowerCase()} project${projects.length === 1 ? '' : 's'} matching "${ToolHelpers.escapeMarkdown(searchTerm)}":\n\n`;
        
        for (const project of projects) {
            const projectName = ToolHelpers.escapeMarkdown(project.name);
            result += `**${ToolHelpers.buildMarkdownLink(projectName, project.url)}**\n`;
            
            if (project.description) {
                const truncatedDesc = ToolHelpers.truncateText(project.description, 150);
                result += `${ToolHelpers.escapeMarkdown(truncatedDesc)}\n`;
            }
            
            const metadata: string[] = [];
            if (project.language) metadata.push(`Language: ${project.language}`);
            if (project.stars !== undefined) metadata.push(`Stars: ${project.stars}`);
            metadata.push(`Activity: ${ToolHelpers.formatRelativeDate(project.lastActivity)}`);
            
            result += `${metadata.join(' | ')}\n\n`;
        }

        return result.trim();
    }

    static formatPagesList(
        pages: Array<{
            title: string;
            url: string;
            space?: string;
            type: string;
            lastModified: string;
        }>,
        searchTerm: string,
        spaceName?: string
    ): string {
        if (!pages || pages.length === 0) {
            const spaceFilter = spaceName ? ` in space "${spaceName}"` : '';
            return ToolHelpers.createNoResultsMessage(`${searchTerm}${spaceFilter}`, 'Confluence');
        }

        const spaceFilter = spaceName ? ` in space "${spaceName}"` : '';
        let result = `Found ${pages.length} Confluence page${pages.length === 1 ? '' : 's'} matching "${ToolHelpers.escapeMarkdown(searchTerm)}"${spaceFilter}:\n\n`;
        
        for (const page of pages) {
            const truncatedTitle = ToolHelpers.truncateText(page.title, 80);
            result += `**${ToolHelpers.buildMarkdownLink(truncatedTitle, page.url)}**\n`;
            
            const metadata: string[] = [];
            if (page.space) metadata.push(`Space: ${page.space}`);
            metadata.push(`Type: ${page.type}`);
            metadata.push(`Modified: ${ToolHelpers.formatRelativeDate(page.lastModified)}`);
            
            result += `${metadata.join(' | ')}\n\n`;
        }

        return result.trim();
    }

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
    }): string {
        const description = issue.description ? ToolHelpers.truncateText(issue.description, 500) : 'No description available';
        
        let result = `**${issue.key}: ${ToolHelpers.escapeMarkdown(issue.title)}**\n\n`;
        
        // Status and priority
        result += `**Status:** ${issue.status}`;
        if (issue.priority) {
            result += ` | **Priority:** ${issue.priority}`;
        }
        result += '\n\n';
        
        // People
        const people: string[] = [];
        if (issue.assignee) people.push(`**Assignee:** ${issue.assignee}`);
        if (issue.reporter) people.push(`**Reporter:** ${issue.reporter}`);
        if (people.length > 0) {
            result += `${people.join(' | ')}\n\n`;
        }
        
        // Metadata
        result += `**Project:** ${issue.project || 'Unknown'}\n`;
        result += `**Created:** ${ToolHelpers.formatRelativeDate(issue.created)}\n`;
        result += `**Updated:** ${ToolHelpers.formatRelativeDate(issue.updated)}\n\n`;
        
        // Labels and components
        if (issue.labels && issue.labels.length > 0) {
            const labels = issue.labels.slice(0, 10).map(label => ToolHelpers.escapeMarkdown(label)).join(', ');
            result += `**Labels:** ${labels}\n`;
        }
        
        if (issue.components && issue.components.length > 0) {
            const components = issue.components.slice(0, 5).map(comp => ToolHelpers.escapeMarkdown(comp)).join(', ');
            result += `**Components:** ${components}\n`;
        }
        
        if (issue.labels || issue.components) {
            result += '\n';
        }
        
        // Description
        result += `**Description:**\n${ToolHelpers.escapeMarkdown(description)}\n\n`;
        
        // Link
        result += `**Link:** ${ToolHelpers.buildMarkdownLink(issue.key, issue.url)}`;
        
        return result;
    }

    static formatDetailedPage(page: {
        title: string;
        content: string;
        space?: string;
        type: string;
        version?: number;
        lastModified: string;
        url: string;
    }): string {
        const contentPreview = ToolHelpers.truncateText(page.content, 800);
        
        let result = `**${ToolHelpers.escapeMarkdown(page.title)}**\n\n`;
        
        // Metadata
        const metadata: string[] = [];
        if (page.space) metadata.push(`**Space:** ${page.space}`);
        metadata.push(`**Type:** ${page.type}`);
        if (page.version) metadata.push(`**Version:** ${page.version}`);
        metadata.push(`**Modified:** ${ToolHelpers.formatRelativeDate(page.lastModified)}`);
        
        result += `${metadata.join(' | ')}\n\n`;
        
        // Content
        result += `**Content Preview:**\n${ToolHelpers.escapeMarkdown(contentPreview)}\n\n`;
        
        // Link
        result += `**Link:** ${ToolHelpers.buildMarkdownLink(page.title, page.url)}`;
        
        return result;
    }

    static formatTable(
        headers: string[],
        rows: string[][],
        maxCellWidth: number = 50
    ): string {
        if (rows.length === 0) {
            return '*No data to display*';
        }

        // Truncate and escape content
        const processedHeaders = headers.map(h => ToolHelpers.truncateText(ToolHelpers.escapeMarkdown(h), maxCellWidth));
        const processedRows = rows.map(row => 
            row.map(cell => ToolHelpers.truncateText(ToolHelpers.escapeMarkdown(String(cell || '')), maxCellWidth))
        );

        // Build table
        let table = '| ' + processedHeaders.join(' | ') + ' |\n';
        table += '| ' + processedHeaders.map(() => '---').join(' | ') + ' |\n';
        
        for (const row of processedRows) {
            table += '| ' + row.join(' | ') + ' |\n';
        }

        return table;
    }

    static formatCodeBlock(content: string, language: string = ''): string {
        const escapedContent = content.replace(/```/g, '\\`\\`\\`');
        return `\`\`\`${language}\n${escapedContent}\n\`\`\``;
    }

    static formatQuote(content: string): string {
        return content
            .split('\n')
            .map(line => `> ${line}`)
            .join('\n');
    }

    static formatCollapsibleSection(title: string, content: string): string {
        return `<details>\n<summary>${ToolHelpers.escapeMarkdown(title)}</summary>\n\n${content}\n\n</details>`;
    }

    static formatWarning(message: string): string {
        return `⚠️ **Warning:** ${ToolHelpers.escapeMarkdown(message)}`;
    }

    static formatError(message: string, details?: string): string {
        let result = `❌ **Error:** ${ToolHelpers.escapeMarkdown(message)}`;
        if (details) {
            result += `\n\n*Details:* ${ToolHelpers.escapeMarkdown(details)}`;
        }
        return result;
    }

    static formatSuccess(message: string): string {
        return `✅ **Success:** ${ToolHelpers.escapeMarkdown(message)}`;
    }

    static formatInfo(message: string): string {
        return `ℹ️ **Info:** ${ToolHelpers.escapeMarkdown(message)}`;
    }

    static formatBadge(text: string, color: 'green' | 'blue' | 'orange' | 'red' | 'gray' = 'blue'): string {
        // Use HTML for colored badges since markdown doesn't support colors natively
        const colorMap = {
            green: '#28a745',
            blue: '#007bff',
            orange: '#fd7e14',
            red: '#dc3545',
            gray: '#6c757d'
        };
        
        return `<span style="background-color: ${colorMap[color]}; color: white; padding: 2px 6px; border-radius: 3px; font-size: 12px;">${ToolHelpers.escapeMarkdown(text)}</span>`;
    }
}