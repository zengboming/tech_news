const { collectAllNews } = require('./fetcher');
const { processNewsWithLLM, findLatestRawFile } = require('./processor');
const { generateMarkdownReport } = require('./reporter');

async function runAggregatorWorkflow() {
    console.log("🚀 Starting Daily AI News Aggregator Workflow...");

    // 1. Fetch Data
    console.log("\n--- Step 1: Fetching Raw News Data ---");
    const rawData = await collectAllNews();
    if (!rawData || rawData.length === 0) {
        console.error("❌ No data collected. Aborting workflow.");
        return;
    }

    // 2. Process Data with LLM
    console.log("\n--- Step 2: Processing and Clarifying with LLM ---");
    const latestRawUserFile = findLatestRawFile();
    if (!latestRawUserFile) {
        console.error("❌ Cannot find the raw data file we just saved.");
        return;
    }
    const processedEvents = await processNewsWithLLM(latestRawUserFile);
    if (!processedEvents) {
        console.error("❌ LLM Processing failed or returned empty. Aborting report generation.");
        return;
    }

    // 3. Generate Report
    console.log("\n--- Step 3: Generating Markdown Briefing ---");
    // require('./processor').findLatestProcessedFile() - we can just pass the path but reporter will find it automatically if we call it directly like this:
    const { execSync } = require('child_process');
    try {
        execSync('node reporter.js', { stdio: 'inherit' });
        console.log("\n🎉 Workflow Completed Successfully!");
    } catch (e) {
        console.error("❌ Failed to generate report:", e.message);
    }
}

if (require.main === module) {
    runAggregatorWorkflow();
}
