const fs = require('fs');
const path = require('path');

const IMG_DIR = path.join(__dirname, '../img');
const OUTPUT_FILE = path.join(IMG_DIR, 'asset_index.json');

// Helper to format keywords from filename
function generateKeywords(filename) {
    const name = path.parse(filename).name;
    return name
        .split(/[-_]/)
        .filter(word => word.length > 2)
        .map(word => word.toLowerCase());
}

// Helper to scan directory recursively
function scanDirectory(dir, relativePath = '') {
    let results = [];
    const list = fs.readdirSync(dir);

    list.forEach(file => {
        const fullPath = path.join(dir, file);
        const stat = fs.statSync(fullPath);
        const relPath = path.join(relativePath, file).replace(/\\/g, '/');

        if (stat && stat.isDirectory()) {
            results = results.concat(scanDirectory(fullPath, relPath));
        } else {
            if (file.toLowerCase().endsWith('.svg')) {
                // Check if we can preserve existing keywords? 
                // For now, let's generate fresh ones based on the requirement for "auto-detect"
                // Ideally, we could read the existing file and merge, but let's start simple.

                const keywords = generateKeywords(file);
                // Add category as keyword
                const category = relativePath.split(/[/\\]/)[0];
                if (category) keywords.push(category.toLowerCase());

                results.push({
                    path: relPath,
                    keywords: [...new Set(keywords)] // unique keywords
                });
            }
        }
    });

    return results;
}

try {
    console.log('Scanning for images...');

    // Ensure img directory exists
    if (!fs.existsSync(IMG_DIR)) {
        console.error(`Error: Image directory not found at ${IMG_DIR}`);
        process.exit(1);
    }

    // Read existing index to preserve manual keywords if needed
    let existingIndex = [];
    if (fs.existsSync(OUTPUT_FILE)) {
        try {
            existingIndex = JSON.parse(fs.readFileSync(OUTPUT_FILE, 'utf8'));
        } catch (e) {
            console.warn('Warning: Could not parse existing asset_index.json');
        }
    }

    const newFiles = scanDirectory(IMG_DIR);

    // Merge strategy: 
    // 1. If file exists in both, keep existing keywords (assuming manual edit) but ensure path is correct.
    // 2. If file is new, use generated keywords.
    // 3. If file is gone, remove it.

    const finalIndex = newFiles.map(newFile => {
        const existing = existingIndex.find(e => e.path === newFile.path);
        if (existing) {
            return existing;
        }
        return newFile;
    });

    fs.writeFileSync(OUTPUT_FILE, JSON.stringify(finalIndex, null, 4));
    console.log(`Successfully generated index with ${finalIndex.length} images.`);
    console.log(`Saved to ${OUTPUT_FILE}`);

} catch (error) {
    console.error('Error generating index:', error);
    process.exit(1);
}
