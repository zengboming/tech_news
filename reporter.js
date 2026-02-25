const fs = require('fs');
const path = require('path');

const DATA_DIR = path.join(__dirname, 'data');
const OUT_DIR = path.join(__dirname, 'output');

if (!fs.existsSync(OUT_DIR)) {
    fs.mkdirSync(OUT_DIR);
}

function generateStars(score) {
    if (typeof score !== 'number' || score < 1) score = 1;
    if (score > 10) score = 10;

    // Assuming score is 1-10. We'll show 1 to 5 stars max (score / 2)
    const normalizedScore = Math.ceil(score / 2);
    const fullStars = '★'.repeat(normalizedScore);
    const emptyStars = '☆'.repeat(5 - normalizedScore);
    return `${fullStars}${emptyStars} (${score}/10)`;
}

function generateMarkdownReport(processedDataPath) {
    try {
        const events = JSON.parse(fs.readFileSync(processedDataPath, 'utf-8'));

        if (!events || events.length === 0) {
            console.log("No events to report.");
            return;
        }

        const dateStr = new Date().toISOString().split('T')[0];
        const reportPath = path.join(OUT_DIR, `Tech_Briefing_${dateStr}.md`);

        let md = `# 📅 每日黑客科技简报 | Tech Briefing\n`;
        md += `**Date**: ${dateStr}\n`;
        md += `**Total Events Analyzed**: ${events.length}\n\n`;
        md += `---\n\n`;

        // Group by Domain
        const groupedEvents = events.reduce((acc, event) => {
            const domain = event.domain || "Other Tech";
            if (!acc[domain]) acc[domain] = [];
            acc[domain].push(event);
            return acc;
        }, {});

        for (const [domain, domainEvents] of Object.entries(groupedEvents)) {
            md += `## 🏷️ ${domain}\n\n`;

            domainEvents.forEach(event => {
                const companies = Array.isArray(event.companies) && event.companies.length > 0
                    ? `**涉及公司:** \`${event.companies.join('`, `')}\``
                    : "";

                md += `### 📌 ${event.cluster_title}\n`;
                md += `> **热度**: ${generateStars(event.heat_score)}\n>\n`;
                if (companies) md += `> ${companies}\n>\n`;
                md += `> **摘要**: ${event.summary}\n\n`;

                md += `🔗 **来源报道**: \n`;
                const links = event.sources_links || [];
                links.forEach(link => {
                    md += `- <${link}>\n`;
                });
                md += `\n`;
            });
            md += `---\n\n`;
        }

        fs.writeFileSync(reportPath, md);
        console.log(`✅ Markdown Report generated at: ${reportPath}`);

    } catch (e) {
        console.error("❌ Failed to generate report:", e.message);
    }
}

// Automatically pick the latest processed file
function findLatestProcessedFile() {
    if (!fs.existsSync(DATA_DIR)) return null;
    const files = fs.readdirSync(DATA_DIR)
        .filter(f => f.startsWith('processed_news_') && f.endsWith('.json'))
        .sort((a, b) => b.localeCompare(a)); // Descending
    return files.length > 0 ? path.join(DATA_DIR, files[0]) : null;
}

if (require.main === module) {
    const latestFile = findLatestProcessedFile();
    if (latestFile) {
        generateMarkdownReport(latestFile);
    } else {
        console.log("No processed data found. Please run processor.js first.");
    }
}

module.exports = { generateMarkdownReport };
