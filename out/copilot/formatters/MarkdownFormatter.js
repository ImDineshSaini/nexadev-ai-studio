"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.MarkdownFormatter = void 0;
const ToolHelpers_1 = require("../utils/ToolHelpers");
class MarkdownFormatter {
    static formatIssuesList(issues, searchTerm, serviceName) {
        if (!issues || issues.length === 0) {
            return ToolHelpers_1.ToolHelpers.createNoResultsMessage(searchTerm, serviceName);
        }
        let result = `Found ${issues.length} ${serviceName.toLowerCase()} issue${issues.length === 1 ? '' : 's'} matching "${ToolHelpers_1.ToolHelpers.escapeMarkdown(searchTerm)}":\n\n`;
        for (const issue of issues) {
            const truncatedTitle = ToolHelpers_1.ToolHelpers.truncateText(issue.title, 100);
            result += `**${ToolHelpers_1.ToolHelpers.buildMarkdownLink(issue.key, issue.url)}**: ${ToolHelpers_1.ToolHelpers.escapeMarkdown(truncatedTitle)}\n`;
            result += `Status: ${issue.status}`;
            if (issue.assignee) {
                result += ` | Assignee: ${issue.assignee}`;
            }
            if (issue.priority) {
                result += ` | Priority: ${issue.priority}`;
            }
            result += ` | Updated: ${ToolHelpers_1.ToolHelpers.formatRelativeDate(issue.updated)}\n\n`;
        }
        return result.trim();
    }
    static formatProjectsList(projects, searchTerm, serviceName) {
        if (!projects || projects.length === 0) {
            return ToolHelpers_1.ToolHelpers.createNoResultsMessage(searchTerm, serviceName);
        }
        let result = `Found ${projects.length} ${serviceName.toLowerCase()} project${projects.length === 1 ? '' : 's'} matching "${ToolHelpers_1.ToolHelpers.escapeMarkdown(searchTerm)}":\n\n`;
        for (const project of projects) {
            const projectName = ToolHelpers_1.ToolHelpers.escapeMarkdown(project.name);
            result += `**${ToolHelpers_1.ToolHelpers.buildMarkdownLink(projectName, project.url)}**\n`;
            if (project.description) {
                const truncatedDesc = ToolHelpers_1.ToolHelpers.truncateText(project.description, 150);
                result += `${ToolHelpers_1.ToolHelpers.escapeMarkdown(truncatedDesc)}\n`;
            }
            const metadata = [];
            if (project.language)
                metadata.push(`Language: ${project.language}`);
            if (project.stars !== undefined)
                metadata.push(`Stars: ${project.stars}`);
            metadata.push(`Activity: ${ToolHelpers_1.ToolHelpers.formatRelativeDate(project.lastActivity)}`);
            result += `${metadata.join(' | ')}\n\n`;
        }
        return result.trim();
    }
    static formatPagesList(pages, searchTerm, spaceName) {
        if (!pages || pages.length === 0) {
            const spaceFilter = spaceName ? ` in space "${spaceName}"` : '';
            return ToolHelpers_1.ToolHelpers.createNoResultsMessage(`${searchTerm}${spaceFilter}`, 'Confluence');
        }
        const spaceFilter = spaceName ? ` in space "${spaceName}"` : '';
        let result = `Found ${pages.length} Confluence page${pages.length === 1 ? '' : 's'} matching "${ToolHelpers_1.ToolHelpers.escapeMarkdown(searchTerm)}"${spaceFilter}:\n\n`;
        for (const page of pages) {
            const truncatedTitle = ToolHelpers_1.ToolHelpers.truncateText(page.title, 80);
            result += `**${ToolHelpers_1.ToolHelpers.buildMarkdownLink(truncatedTitle, page.url)}**\n`;
            const metadata = [];
            if (page.space)
                metadata.push(`Space: ${page.space}`);
            metadata.push(`Type: ${page.type}`);
            metadata.push(`Modified: ${ToolHelpers_1.ToolHelpers.formatRelativeDate(page.lastModified)}`);
            result += `${metadata.join(' | ')}\n\n`;
        }
        return result.trim();
    }
    static formatDetailedIssue(issue) {
        const description = issue.description ? ToolHelpers_1.ToolHelpers.truncateText(issue.description, 500) : 'No description available';
        let result = `**${issue.key}: ${ToolHelpers_1.ToolHelpers.escapeMarkdown(issue.title)}**\n\n`;
        // Status and priority
        result += `**Status:** ${issue.status}`;
        if (issue.priority) {
            result += ` | **Priority:** ${issue.priority}`;
        }
        result += '\n\n';
        // People
        const people = [];
        if (issue.assignee)
            people.push(`**Assignee:** ${issue.assignee}`);
        if (issue.reporter)
            people.push(`**Reporter:** ${issue.reporter}`);
        if (people.length > 0) {
            result += `${people.join(' | ')}\n\n`;
        }
        // Metadata
        result += `**Project:** ${issue.project || 'Unknown'}\n`;
        result += `**Created:** ${ToolHelpers_1.ToolHelpers.formatRelativeDate(issue.created)}\n`;
        result += `**Updated:** ${ToolHelpers_1.ToolHelpers.formatRelativeDate(issue.updated)}\n\n`;
        // Labels and components
        if (issue.labels && issue.labels.length > 0) {
            const labels = issue.labels.slice(0, 10).map(label => ToolHelpers_1.ToolHelpers.escapeMarkdown(label)).join(', ');
            result += `**Labels:** ${labels}\n`;
        }
        if (issue.components && issue.components.length > 0) {
            const components = issue.components.slice(0, 5).map(comp => ToolHelpers_1.ToolHelpers.escapeMarkdown(comp)).join(', ');
            result += `**Components:** ${components}\n`;
        }
        if (issue.labels || issue.components) {
            result += '\n';
        }
        // Description
        result += `**Description:**\n${ToolHelpers_1.ToolHelpers.escapeMarkdown(description)}\n\n`;
        // Link
        result += `**Link:** ${ToolHelpers_1.ToolHelpers.buildMarkdownLink(issue.key, issue.url)}`;
        return result;
    }
    static formatDetailedPage(page) {
        const contentPreview = ToolHelpers_1.ToolHelpers.truncateText(page.content, 800);
        let result = `**${ToolHelpers_1.ToolHelpers.escapeMarkdown(page.title)}**\n\n`;
        // Metadata
        const metadata = [];
        if (page.space)
            metadata.push(`**Space:** ${page.space}`);
        metadata.push(`**Type:** ${page.type}`);
        if (page.version)
            metadata.push(`**Version:** ${page.version}`);
        metadata.push(`**Modified:** ${ToolHelpers_1.ToolHelpers.formatRelativeDate(page.lastModified)}`);
        result += `${metadata.join(' | ')}\n\n`;
        // Content
        result += `**Content Preview:**\n${ToolHelpers_1.ToolHelpers.escapeMarkdown(contentPreview)}\n\n`;
        // Link
        result += `**Link:** ${ToolHelpers_1.ToolHelpers.buildMarkdownLink(page.title, page.url)}`;
        return result;
    }
    static formatTable(headers, rows, maxCellWidth = 50) {
        if (rows.length === 0) {
            return '*No data to display*';
        }
        // Truncate and escape content
        const processedHeaders = headers.map(h => ToolHelpers_1.ToolHelpers.truncateText(ToolHelpers_1.ToolHelpers.escapeMarkdown(h), maxCellWidth));
        const processedRows = rows.map(row => row.map(cell => ToolHelpers_1.ToolHelpers.truncateText(ToolHelpers_1.ToolHelpers.escapeMarkdown(String(cell || '')), maxCellWidth)));
        // Build table
        let table = '| ' + processedHeaders.join(' | ') + ' |\n';
        table += '| ' + processedHeaders.map(() => '---').join(' | ') + ' |\n';
        for (const row of processedRows) {
            table += '| ' + row.join(' | ') + ' |\n';
        }
        return table;
    }
    static formatCodeBlock(content, language = '') {
        const escapedContent = content.replace(/```/g, '\\`\\`\\`');
        return `\`\`\`${language}\n${escapedContent}\n\`\`\``;
    }
    static formatQuote(content) {
        return content
            .split('\n')
            .map(line => `> ${line}`)
            .join('\n');
    }
    static formatCollapsibleSection(title, content) {
        return `<details>\n<summary>${ToolHelpers_1.ToolHelpers.escapeMarkdown(title)}</summary>\n\n${content}\n\n</details>`;
    }
    static formatWarning(message) {
        return `⚠️ **Warning:** ${ToolHelpers_1.ToolHelpers.escapeMarkdown(message)}`;
    }
    static formatError(message, details) {
        let result = `❌ **Error:** ${ToolHelpers_1.ToolHelpers.escapeMarkdown(message)}`;
        if (details) {
            result += `\n\n*Details:* ${ToolHelpers_1.ToolHelpers.escapeMarkdown(details)}`;
        }
        return result;
    }
    static formatSuccess(message) {
        return `✅ **Success:** ${ToolHelpers_1.ToolHelpers.escapeMarkdown(message)}`;
    }
    static formatInfo(message) {
        return `ℹ️ **Info:** ${ToolHelpers_1.ToolHelpers.escapeMarkdown(message)}`;
    }
    static formatBadge(text, color = 'blue') {
        // Use HTML for colored badges since markdown doesn't support colors natively
        const colorMap = {
            green: '#28a745',
            blue: '#007bff',
            orange: '#fd7e14',
            red: '#dc3545',
            gray: '#6c757d'
        };
        return `<span style="background-color: ${colorMap[color]}; color: white; padding: 2px 6px; border-radius: 3px; font-size: 12px;">${ToolHelpers_1.ToolHelpers.escapeMarkdown(text)}</span>`;
    }
}
exports.MarkdownFormatter = MarkdownFormatter;
//# sourceMappingURL=MarkdownFormatter.js.map