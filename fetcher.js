require('dotenv').config();
const Parser = require('rss-parser');
const axios = require('axios');
const fs = require('fs');
const path = require('path');

const parser = new Parser({
    customFields: {
        item: ['creator', 'content', 'pubDate'],
    }
});

const DATA_DIR = path.join(__dirname, 'data');
if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR);
}

const SOURCES = {
    // 核心科技新闻源 
    TechCrunch: { url: 'https://techcrunch.com/feed/', type: 'rss', domain: 'Tech/Startup' },
    TheVerge: { url: 'https://www.theverge.com/rss/index.xml', type: 'rss', domain: 'Tech/Gadgets' },
    ArsTechnica: { url: 'https://feeds.arstechnica.com/arstechnica/technology-lab', type: 'rss', domain: 'IT/Science' },
    HackerNewsAPI: { url: 'https://hacker-news.firebaseio.com/v0/topstories.json', type: 'hn_api', domain: 'Tech/Community' },
    MITTechReview: { url: 'https://www.technologyreview.com/feed/', type: 'rss', domain: 'Tech/Science' },
    ZDNet: { url: 'https://www.zdnet.com/news/rss.xml', type: 'rss', domain: 'Enterprise IT' },
    TechMeme: { url: 'https://www.techmeme.com/feed.xml', type: 'rss', domain: 'Tech Aggregator' },
    Engadget: { url: 'https://www.engadget.com/rss.xml', type: 'rss', domain: 'Consumer Tech' },
    FastCompany: { url: 'https://feeds.feedburner.com/fastcompany/headlines', type: 'rss', domain: 'Business/Tech' },

    // AI 和机器学习专题源
    PapersWithCode: { url: 'https://paperswithcode.com/rss/feeds', type: 'rss', domain: 'AI/Research' },
    ImportAI: { url: 'https://importai.substack.com/feed', type: 'rss', domain: 'AI/News' },
    AINewsDaily: { url: 'https://www.ainewsdaily.com/feed/', type: 'rss', domain: 'AI/News' },
    TowardsDataScience: { url: 'https://towardsdatascience.com/feed', type: 'rss', domain: 'AI/DataScience' },
    OpenAI: { url: 'https://openai.com/blog/rss.xml', type: 'rss', domain: 'AI Company' },
    HuggingFace: { url: 'https://huggingface.co/blog/feed.xml', type: 'rss', domain: 'AI Company' },
    DeepMind: { url: 'https://deepmind.google/blog/rss.xml', type: 'rss', domain: 'AI Company' },

    // 网络安全专题源
    KrebsSecurity: { url: 'https://krebsonsecurity.com/feed/', type: 'rss', domain: 'CyberSecurity' },
    TheHackerNews: { url: 'https://feeds.feedburner.com/TheHackersNews', type: 'rss', domain: 'CyberSecurity' },
    DarkReading: { url: 'https://www.darkreading.com/rss.xml', type: 'rss', domain: 'CyberSecurity' },
    SchneierOnSecurity: { url: 'https://www.schneier.com/feed/', type: 'rss', domain: 'CyberSecurity' },

    // 创业和投融资专题源
    YCombinatorLaunches: { url: 'https://hnrss.org/launches', type: 'rss', domain: 'Startups/VC' },
    AngelList: { url: 'https://angel.co/feed', type: 'rss', domain: 'Startups/VC' },
    LAVCA: { url: 'https://lavca.org/feed/', type: 'rss', domain: 'Startups/VC/LATAM' },
    Contxto: { url: 'https://contxto.com/feed/', type: 'rss', domain: 'Startups/VC/LATAM' },
    Inc42: { url: 'https://inc42.com/feed/', type: 'rss', domain: 'Startups/VC/India' },
    YourStory: { url: 'https://yourstory.com/feed', type: 'rss', domain: 'Startups/VC/Asia' },

    // 开发者社区源
    Lobsters: { url: 'https://lobste.rs/rss', type: 'rss', domain: 'Dev Community' },
    Changelog: { url: 'https://changelog.com/feed', type: 'rss', domain: 'Dev Community' },
    ShowHN: { url: 'https://hnrss.org/show', type: 'rss', domain: 'Dev Community' },
    DevEvents: { url: 'https://dev.events/rss.xml', type: 'rss', domain: 'Dev Community' }
};

async function fetchRSS(sourceName, sourceInfo) {
    try {
        console.log(`[Fetching RSS] ${sourceName} from ${sourceInfo.url}`);
        const feed = await parser.parseURL(sourceInfo.url);

        let items = feed.items.slice(0, 10).map(item => ({
            title: item.title,
            link: item.link,
            pubDate: item.pubDate,
            source: sourceName,
            domain: sourceInfo.domain,
            score: 5 // Default base score for mainstream media
        }));

        return items;
    } catch (error) {
        console.error(`[Error] Failed to fetch ${sourceName}:`, error.message);
        return [];
    }
}

async function fetchHN() {
    try {
        console.log(`[Fetching API] Hacker News Top Stories`);
        const { data: topIds } = await axios.get(SOURCES.HackerNewsAPI.url);

        // Fetch top 10 stories details
        const storyPromises = topIds.slice(0, 10).map(id =>
            axios.get(`https://hacker-news.firebaseio.com/v0/item/${id}.json`)
        );

        const storiesResponses = await Promise.all(storyPromises);

        return storiesResponses.map(res => {
            const story = res.data;
            return {
                title: story.title,
                link: story.url || `https://news.ycombinator.com/item?id=${story.id}`,
                pubDate: new Date(story.time * 1000).toISOString(),
                source: 'HackerNews',
                domain: SOURCES.HackerNewsAPI.domain,
                score: story.score || 0 // Use organic HN score
            };
        });
    } catch (error) {
        console.error(`[Error] Failed to fetch Hacker News:`, error.message);
        return [];
    }
}

// Helper to get the correct daily output path based on 18:00 cutoff
function getDailyOutputPath() {
    const now = new Date();
    // The "report date" is today if before 18:00, or tomorrow if after 18:00
    // Because the window is (yesterday 18:00 to today 18:00)
    let reportDate = new Date(now);
    if (now.getHours() >= 18) {
        reportDate.setDate(reportDate.getDate() + 1);
    }
    const timestamp = reportDate.toISOString().split('T')[0];
    return path.join(DATA_DIR, `raw_news_${timestamp}.json`);
}

// Helper to determine if an item is within the current 24-hr rolling window
function isWithinRollingWindow(pubDateString) {
    if (!pubDateString) return true; // Keep if no date available
    const pubDate = new Date(pubDateString);
    const now = new Date();

    // Calculate the most recent 18:00 cutoff (either today or yesterday)
    let cutoff = new Date(now);
    cutoff.setHours(18, 0, 0, 0);
    if (now.getHours() < 18) {
        cutoff.setDate(cutoff.getDate() - 1);
    }

    // Returns true if the article is newer than the cutoff
    return pubDate >= cutoff;
}

async function collectAllNews() {
    let newNews = [];

    for (const [name, info] of Object.entries(SOURCES)) {
        if (info.type === 'rss') {
            const feedItems = await fetchRSS(name, info);
            newNews = newNews.concat(feedItems);
        } else if (info.type === 'hn_api') {
            const hnItems = await fetchHN();
            newNews = newNews.concat(hnItems);
        }
    }

    // Load existing news for the current window if available
    const outputPath = getDailyOutputPath();
    let existingNews = [];
    if (fs.existsSync(outputPath)) {
        try {
            existingNews = JSON.parse(fs.readFileSync(outputPath, 'utf8'));
            console.log(`[Upsert] Loaded ${existingNews.length} existing items from ${path.basename(outputPath)}`);
        } catch (e) {
            console.warn(`[Upsert] Failed to read existing file: ${e.message}`);
        }
    }

    // Upsert Logic: Combine and dedup by URL
    const newsMap = new Map();
    // Add existing
    existingNews.forEach(item => newsMap.set(item.link, item));
    // Add/Update new
    newNews.forEach(item => {
        if (!newsMap.has(item.link)) {
            newsMap.set(item.link, item);
        } else {
            // If already exists, we might want to update score if it's dynamic like HN
            if (item.score > newsMap.get(item.link).score) {
                newsMap.set(item.link, item);
            }
        }
    });

    let allNews = Array.from(newsMap.values());

    // Clean up items that are older than the 18:00 cutoff window
    const initialCount = allNews.length;
    allNews = allNews.filter(item => isWithinRollingWindow(item.pubDate));
    console.log(`[Cleanup] Filtered out ${initialCount - allNews.length} stale items older than the 18:00 cutoff.`);

    // Sort by Date descending 
    allNews.sort((a, b) => new Date(b.pubDate) - new Date(a.pubDate));

    console.log(`\n✅ Total News Items in current pool: ${allNews.length}`);

    // Save accumulation dump
    fs.writeFileSync(outputPath, JSON.stringify(allNews, null, 2));
    console.log(`💾 Aggregated raw data saved to ${outputPath}`);

    return allNews;
}

// Allow to be runnable directly
if (require.main === module) {
    collectAllNews();
}

module.exports = { collectAllNews, getDailyOutputPath };
