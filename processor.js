const fs = require('fs');
const path = require('path');

const DATA_DIR = path.join(__dirname, 'data');

const { getDailyOutputPath } = require('./fetcher');

// Uses the centralized rolling window path logic
function findLatestRawFile() {
    const outputPath = getDailyOutputPath();
    if (fs.existsSync(outputPath)) {
        return outputPath;
    }
    return null;
}

function preparePromptForAntigravity(rawDataPath) {
    try {
        const rawNews = JSON.parse(fs.readFileSync(rawDataPath, 'utf-8'));
        console.log(`[Processing Prep] Loaded ${rawNews.length} raw news items.`);

        // Sort by score descending and take the top 100 for the agent to read
        const itemsToProcess = rawNews.sort((a, b) => b.score - a.score).slice(0, 100).map(item => ({
            id: item.link,
            title: item.title,
            source: item.source,
            score: item.score
        }));

        const promptPath = path.join(DATA_DIR, `antigravity_prompt.txt`);

        let promptContent = `
You are an expert Tech News Editor and Translator. 
Please read the following JSON list of raw tech news headlines collected today.

Your tasks:
0. Selection: You MUST select exactly the top 20 most impactful and important "Story Events" from the provided list. Do not output more or less than 20 events.
1. Deduplicate & Merge: Group similar news items into a single "Story Event".
2. Categorize: Assign each "Story Event" to a broad domain (e.g., "AI & LLMs", "Hardware & Semiconductors", "Startups & Funding", "Consumer Tech").
3. Identify Companies: List the main companies involved (e.g., "OpenAI", "Nvidia", "Apple", "Google").
4. Translate & Summarize: Write a punchy, 1-2 sentence summary for the Story Event. You MUST write the summary and the cluster_title in **SIMPLIFIED CHINESE** (简体中文). 
5. Score/Rank: Assign a heat_score (1 to 10) to the Story Event based on how many sources covered it and its perceived impact.

OUTPUT FORMAT REQUIREMENT:
You MUST output ONLY valid JSON in the exact format below, with NO markdown formatting (no \`\`\`json) around it. It must be an array of objects:
[
    {
        "cluster_title": "简短抓人眼球的中文标题",
        "domain": "AI 大模型动态",
        "companies": ["Company1"],
        "summary": "1到2句话的中文摘要，提取最核心的新闻点...",
        "heat_score": 8,
        "sources_links": ["link1", "link2"]
    }
]

Raw News Data:
${JSON.stringify(itemsToProcess, null, 2)}
`;

        fs.writeFileSync(promptPath, promptContent);
        console.log(`✅ Prepared prompt for Antigravity at: ${promptPath}`);
        return promptPath;

    } catch (error) {
        console.error("❌ Error preparing prompt:", error.message);
        return null;
    }
}

if (require.main === module) {
    const latestRaw = findLatestRawFile();
    if (latestRaw) {
        preparePromptForAntigravity(latestRaw);
    } else {
        console.log("No raw data found. Please run fetcher.js first.");
    }
}

module.exports = { preparePromptForAntigravity, findLatestRawFile };
